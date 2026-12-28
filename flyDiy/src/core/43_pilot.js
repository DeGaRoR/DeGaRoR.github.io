// ============================================================
// THE PILOT (G202, 2026-09-06). The third pilot, and the one the garage
// flies now. The user's brief: "The current autopilot has issues ... easily
// misses the glide slope, starts going around for no reason, doesn't deploy
// the flaps before landing, has no idea how to control the glideslope, does
// not rotate on take off for tricycles, overshoots its control points in the
// ground circuit, misses key steps and keeps in a flight phase forever ... no
// one has ever been able to properly land, turn around and take off again.
// It gets confused with the track direction. Robustness and precision, and
// clear feedback are the keys." And, mid-session: "write core functions
// typical from autopilots, Vs, fpm, altitude heading, gps, etc. The whole
// garmin thing."
//
// THREE LAYERS, like the box in a real panel:
//
//   THE SERVOS   holdPitch, airLateral, speedThrottle, holdVS, groundSteer,
//                the taxi governor, the path follower — the test pilot's
//                (41_test_pilot.js), carried VERBATIM. genTuneAP sizes their
//                gains per aeroplane; the G201 pass proved them on 25
//                archetypes. Nothing here re-tunes them.
//   THE AFCS     the modes a flight-control computer offers, each one a
//                function of a selected target (ap.afcs):
//                  lateral   HDG (hold a heading) · TRK (fly to a point) ·
//                            NAV (a leg, cross-track corrected, turn
//                            anticipation) · LOC (the runway centreline of
//                            the landing frame) · RWY (the centreline on the
//                            wheels) · TAXI (the ground path) · DECRAB
//                  vertical  ALT (hold an altitude) · VS (hold a vertical
//                            speed) · FLC (hold an airspeed with pitch) ·
//                            GS (fly the glideslope) · PITCH (an attitude) ·
//                            DE (a raw elevator)
//                  thrust    SPD (hold an airspeed with the throttle) · FULL ·
//                            IDLE · SET (a value) · TAXI (a ground speed)
//                The flight director (ap.afcs.fd) is the commanded pitch and
//                bank the servos are flying to.
//   THE PILOT    the phase machine: it only SELECTS modes and targets, plans
//                the ground route and the arrival, judges the take-off, and
//                says what it is doing (ap.status). Every phase is bounded.
//
// WHAT IS NEW AGAINST THE TEST PILOT.
//   1. A RECTANGULAR CIRCUIT flown as NAV legs (crosswind, downwind, base,
//      final) that lands in the direction it took off — into wind when
//      there is one. The old pilots flew out and back and landed downwind on
//      every windy day.
//   2. THE ARRIVAL IS PLANNED: an initial fix (IAF) on the extended
//      centreline at circuit height, a level segment, the slope captured
//      FROM BELOW, flaps down at the start of final, and a go-around only
//      when the landing is genuinely unrecoverable — far above the slope
//      inside 600 m, off the centreline on short final, floating with no
//      runway left, terrain under the approach.
//   3. EVERY AEROPLANE ROTATES — a tricycle at Vr like a taildragger (the old
//      ROLL held a fixed elevator on trikes until the wing floated them off).
//   4. THE ACCELERATE-STOP CALL: on the roll the pilot knows the runway left
//      and its stopping distance and rejects the moment it could no longer
//      stop before the end; it rejects EARLY when the measured acceleration
//      cannot reach Vr in what is left, or when a set fraction of the strip
//      is used without Vr. The same arithmetic decides, before the roll,
//      whether the run ahead of a stopped aeroplane is enough.
//   5. LAND, TURN AROUND, TAKE OFF AGAIN: the departure planner reads the
//      pose it is given (any point of the strip, any heading), picks the
//      take-off direction (into wind; else the run ahead if it fits; else
//      the nearer end), and when the route's first leg is behind the nose it
//      inserts a U-turn at the pose so the follower never spins on a point.
//   6. NO PHASE IS UNBOUNDED: a timeout and a fallback each; the go-around
//      count capped at two (then the landing is committed); the watchdog
//      budget still says 'gave-up'.
//   7. THE STATUS: ap.status = { phase, label, goal, conds[], afcs } — what
//      it is doing and exactly what it is waiting for, live, for the rail.
//   8. STYLES: makePilot(sim, def, world, { style }) — 'cautious' | 'normal'
//      | 'brisk' scale the margins.
//
// THE REPORT contract is the test pilot's, unchanged: ap.report =
// { verdicts: [{t, code, note}], outcome, landing, card?, phases[], abort? }.
// outcome ∈ completed | rejected-takeoff | gave-up (| sim-diverged / broke-up / crashed by a runner, G1800).
// Units are SI throughout; PILOT_UNITS converts for a panel that wants kt,
// fpm and ft.
// G381 (2026-09-13, the user: "the new autopilot flying the circuit is a
// brute ... it turns really low and slow, it does not seem to follow the
// glideslope that well, he is bad at anticipating turns according to speed
// and turn radius, and most importantly, he slams planes real hard on the
// ground, and real quick when landing. It's like it does not even flare.
// On the runway, he tends to amplify tail oscillations"). Measured on the
// cub archetype's own circuit before this: the base-to-final turn crossed
// the centreline by 147 m (FINAL capped the bank at 10 deg while the turn
// was planned at 23), the level segment before the slope sagged 25 m (its
// ALT target was re-read from the aeroplane every tick), every leg was
// joined 13 s late (the pursuit tapers the bank as the error shrinks), the
// flare rotated 2.7 deg in 3 s and touched at 1.37 Vs with 1.1 m/s, and on
// two taildraggers the heading swung 60-70 deg as the tail came down at
// 17 m/s with the rudder on its stop (the tail-down steer gains never eased
// with speed; the tail-up ones do). What changed:
//   1. THE ARC TURN: a leg change is flown as a constant-bank turn at the
//      bank the arc was planned with, until the nose is within 11 deg of
//      the new course; only then does the pursuit take over. The fly-by
//      distance uses the GROUND speed and a roll-in allowance.
//   2. The crosswind turn at 0.6 of the circuit height (was 0.35), a
//      climbing turn banked at most 20 deg, the crosswind leg planned to
//      begin where the arc ends.
//   3. FINAL: the level altitude is latched once; the bank limit is the
//      planned one until established on the centreline.
//   4. THE FLARE IS A HOLD-OFF: the sink is flown to -max(0.35, agl/tau)
//      with a pitch law of its own (P + I on the sink error), capped at the
//      three-point attitude on a taildragger and thMax on a tricycle, so
//      the speed bleeds and the wheels arrive at ~0.35 m/s. The old attitude
//      ramp stays under flareMode 'ramp'.
//   5. A three-point touchdown pins the tail from the first frame; the
//      tail-down steer gains ease as (VTailUp/V)^2 like the trike's.
//   6. The speed hold's throttle gets a term on the measured acceleration.
// ============================================================
// (rejectFrac, G3900: the user 2 Nov ~21:10 "You can set the abort rule to 80% runway" - normal 0.60 -> 0.80; cautious
// 0.50 -> 0.70 and brisk 0.70 -> 0.85, the steps kept but the brisk one short of the end: a run judged at 0.85 still has
// the strip's last 15 % to stop in, the planner's stop checks above it unchanged)
const PILOT_STYLES = {
  cautious: { name: 'cautious', rejectFrac: 0.70, bank: 0.80, VapprK: 1.06, gaHigh: 40,
              gaXT: 10, taxiK: 0.80, hTurnK: 1.30, reserve: 120, patW: 3.0, needK: 1.3 },
  normal:   { name: 'normal',   rejectFrac: 0.80, bank: 1.00, VapprK: 1.00, gaHigh: 60,
              gaXT: 15, taxiK: 1.00, hTurnK: 1.00, reserve: 80,  patW: 2.6, needK: 1.0 },
  brisk:    { name: 'brisk',    rejectFrac: 0.85, bank: 1.15, VapprK: 0.97, gaHigh: 80,
              gaXT: 20, taxiK: 1.25, hTurnK: 0.75, reserve: 50,  patW: 2.3, needK: 0.9 },
};
// G2460 (PERSONA-2): THE STABILISED APPROACH - the criteria every person flies FINAL by (Flight Safety Foundation, ALAR
// Tool Kit Briefing Note 7.1 'Stabilized Approach'; FAA AC 120-71B, its stabilized-approach criteria): by the gate the
// aeroplane is on the correct flight path, at a speed not under Vref nor more than Vref + 20 kt, sinking no more than
// 1000 fpm, in the landing configuration; "an approach that becomes unstabilized below [the gate] requires an
// immediate go-around". Scaled to a light aeroplane's visual circuit:
//   gateFt / gateK   the gate: FSF's VMC 500 ft is a transport's (a third of its 1500 ft pattern); a light aeroplane's is
//                    300 ft, never above 0.6 of this circuit's own height (the Cub's 115 m circuit: 69 m)
//   vLo / vHi        the speed band about the approach speed asked (Vref + the gust's half): -5 kt / +10 kt (FSF's
//                    +20 kt on a 140 kt Vref is +14 %; +10 kt on a 50-60 kt light aeroplane is +17-20 %)
//   devDeg / devMin  the path: off the slope by more than 0.7 deg seen from the aim (a PAPI's full deflection; the
//                    ILS's 'one dot' is 0.35 deg on a 0.7 deg half-scale), never tighter than the capture's 4 m
//   sinkK / sinkAdd  the sink: FSF's 1000 fpm is 1.35 x a transport's 3 deg sink at 140 kt; here 1.5 x the slope's own
//   / sinkMax        rate (the ground speed x the slope) or that rate + 1 m/s, whichever larger, never over 1000 fpm
//   xtDeg            the centreline: off it by more than 2 deg seen from the aim (the style's gaXT closer in)
//   dwell            s of instability (accumulated, leaking at half the rate while stable) before the decision - x the
//                    person's `decisionK` (PILOT_PROFILE_KNOBS: a student goes round sooner, a ham-fist late)
//   tau              s, the filter on the speed and the sink (a gust is not an unstable approach)
const PILOT_STAB = { gateFt: 300, gateK: 0.6, vLo: 2.6, vHi: 5.1, devDeg: 0.7, devMin: 4, sinkK: 1.5, sinkAdd: 1.0, sinkMax: 5.08,
                     xtDeg: 2, dwell: 2, tau: 1 };
// the rail's labels and the tick each phase sits under (app.js reads this)
// WS-088 (28 Nov, the user's register: "Lazair and Chinook are certified despite flying extremely badly"): THE TEST
// FLIGHT'S OWN MEASURE. The bench's flight row certified on ARRIVAL alone (bench.js judge: ok = arrived) - a circuit
// flown with the nose swinging 15 deg, the wings rocking 18 deg and the speed under the stall still "FLEW THE CIRCUIT".
// The pilot now measures the flight as it flies it (fqStep, read-only: nothing it does changes a control) and the
// report carries the verdict (ap.report.quality: { v, level, rows }), which the bench's judge reads. The bounds, each
// [warn, fail] - set on the validated fleet's own circuits, calm and in 6 m/s with 30 % gusts (the evidence:
// reports/WS-088-FLIGHT-CRITERIA.md), with room between the worst good aeroplane and the first bad one:
//   pitchDev  the nose's largest swing about its own 3 s mean on the settled leg (the downwind, else the cruise), deg -
//             porpoising, a pitch oscillation the pilot cannot damp. The fleet: 1.4-3.1 calm
//   bankDev   the same for the wings, deg - wing rock, a dutch roll. The fleet: 2.7-6.6 calm (the leg's own corrections)
//   vsRms     the vertical speed's scatter about its mean on that leg, m/s - a phugoid, a height not held. Fleet 0.18-0.34
//   bankMax   the steepest bank anywhere airborne, deg (the circuit asks 25-30)
//   pitchUp / pitchDn  the attitude's limits airborne, deg
//   vStall    the slowest airspeed airborne over the stall speed at the flap set (Vs to Vs0 by the flap), x - the
//             circuit flown at or under the stall. The fleet: 1.06-1.30
//   stopFrac / stopRun  a control (elevator, aileron, rudder) on its stop: the share of the airborne time, and the
//             longest spell, s - an aeroplane flown at the end of its authority. The fleet: none
// Not counted: the take-off roll and lift-off, the flare and roll-out, under 10 m (the ground's business), and a leg
// shorter than legMin s (no settled leg flown: said, not judged).
const PILOT_FQ = { v: 1, tau: 3, skip: 15, legMin: 20, pitchDev: [5, 8], bankDev: [10, 15], vsRms: [0.6, 1.0], bankMax: [35, 45],
  pitchUp: [25, 30], pitchDn: [-15, -20], vStall: [1.05, 1.0], stopFrac: [0.03, 0.10], stopRun: [2, 5] };
const PILOT_FQ_LEG = { DOWNWIND: 1, ENROUTE: 1, ROUTE: 1, INBOUND: 1 };
const PILOT_FQ_OFF = { DEPART: 1, TAXI: 1, LINEUP: 1, STOP: 1, HOLD: 1, ROLL: 1, ABORT: 1, LIFTOFF: 1, PUTDOWN: 1, FLARE: 1, ROLLOUT: 1, STOPPED: 1 };
// the summary off the recorder's state (pure: GATE FLIGHTQ feeds it scripted states)
function pilotFqSummary(q) {
  const B = PILOT_FQ, rows = [];
  const lv = (x, b, up) => (up ? (x > b[1] ? 'fail' : x > b[0] ? 'warn' : 'pass') : (x < b[1] ? 'fail' : x < b[0] ? 'warn' : 'pass'));
  const r1 = x => Math.round(x * 10) / 10, r2 = x => Math.round(x * 100) / 100;
  if (q.airT > 0) {
    if (q.legT >= B.legMin) {
      const vr = Math.sqrt(q.vS2 / q.legT);
      rows.push({ id: 'fq.pitch', label: 'Pitch held on the settled leg', value: r1(q.pDev), unit: 'deg', level: lv(q.pDev, B.pitchDev, true),
        limit: 'the nose within ' + B.pitchDev[0] + ' deg of its own trend (fails past ' + B.pitchDev[1] + ')', why: 'a pitch oscillation: porpoising the pilot cannot damp - pitch stability or damping (the tail, the CG)' });
      rows.push({ id: 'fq.bank', label: 'Wings held on the settled leg', value: r1(q.bDev), unit: 'deg', level: lv(q.bDev, B.bankDev, true),
        limit: 'the wings within ' + B.bankDev[0] + ' deg of their own trend (fails past ' + B.bankDev[1] + ')', why: 'wing rock or a dutch roll - the fin, the dihedral, the aileron' });
      rows.push({ id: 'fq.vs', label: 'Height held on the settled leg', value: r2(vr), unit: 'm/s', level: lv(vr, B.vsRms, true),
        limit: 'vertical speed scatter under ' + B.vsRms[0] + ' m/s RMS (fails past ' + B.vsRms[1] + ')', why: 'a phugoid, or a height the aeroplane cannot be held at' });
    } else rows.push({ id: 'fq.leg', label: 'A settled leg flown', value: r1(q.legT), unit: 's', level: 'warn',
      limit: 'at least ' + B.legMin + ' s of a settled leg to judge the pitch, the wings and the height', why: 'not measured: no settled leg' });
    const att = Math.max(q.bankMax > B.bankMax[1] || q.pMax > B.pitchUp[1] || q.pMin < B.pitchDn[1] ? 2 : 0, q.bankMax > B.bankMax[0] || q.pMax > B.pitchUp[0] || q.pMin < B.pitchDn[0] ? 1 : 0);
    rows.push({ id: 'fq.att', label: 'Attitude in the circuit', value: Math.round(q.bankMax) + ' / ' + Math.round(q.pMax) + ' / ' + Math.round(q.pMin), unit: 'deg bank / up / down',
      level: ['pass', 'warn', 'fail'][att], limit: 'bank under ' + B.bankMax[0] + ' deg, pitch between ' + B.pitchDn[0] + ' and +' + B.pitchUp[0] + ' (fails past ' + B.bankMax[1] + ', ' + B.pitchDn[1] + ' / +' + B.pitchUp[1] + ')',
      why: 'an attitude no circuit asks for: control lost, or a divergence' });
    if (isFinite(q.vRatio)) rows.push({ id: 'fq.speed', label: 'Speed above the stall', value: r2(q.vRatio), unit: 'x Vs', level: lv(q.vRatio, B.vStall, false),
      limit: 'never under ' + B.vStall[0] + ' x the stall speed at the flap set (fails under ' + B.vStall[1] + ')', why: 'flown at or under its stall: too little power, too much drag, or a wing that stalls early' });
    const sf = q.stopT / q.airT;
    rows.push({ id: 'fq.stops', label: 'Controls off their stops', value: Math.round(sf * 1000) / 10 + ' % / ' + r1(q.stopRunMax) + ' s', unit: '',
      level: sf > B.stopFrac[1] || q.stopRunMax > B.stopRun[1] ? 'fail' : sf > B.stopFrac[0] || q.stopRunMax > B.stopRun[0] ? 'warn' : 'pass',
      limit: 'elevator, aileron and rudder on a stop under ' + Math.round(B.stopFrac[0] * 100) + ' % of the flight, ' + B.stopRun[0] + ' s at a time (fails past ' + Math.round(B.stopFrac[1] * 100) + ' %, ' + B.stopRun[1] + ' s)',
      why: 'flown at the end of its control authority: too little elevator, aileron or rudder' + (q.stopWhich ? ' (' + q.stopWhich + ')' : '') });
  }
  const level = rows.some(r => r.level === 'fail') ? 'fail' : rows.some(r => r.level === 'warn') ? 'warn' : rows.length ? 'pass' : null;
  return { v: B.v, level, rows, airS: r1(q.airT), legS: r1(q.legT) };
}
const PILOT_PHASES = {
  DEPART: ['DEPART', 'DEPART'], TAXI: ['TAXI', 'TAXI'], LINEUP: ['LINE UP', 'LINEUP'],
  STOP: ['STOP', 'LINEUP'], HOLD: ['HOLD', 'LINEUP'], ROLL: ['TAKEOFF ROLL', 'ROLL'],
  ABORT: ['ABORT', 'ROLL'], LIFTOFF: ['LIFT-OFF', 'LIFTOFF'], PUTDOWN: ['PUT DOWN', 'LIFTOFF'],
  CLIMB: ['CLIMB', 'CLIMB'], CROSSWIND: ['CROSSWIND', 'CRUISE'], DOWNWIND: ['DOWNWIND', 'CRUISE'],
  BASE: ['BASE', 'TURNBACK'], ENROUTE: ['ENROUTE', 'ENROUTE'], INBOUND: ['INBOUND', 'INBOUND'],
  FINAL: ['FINAL', 'APPROACH'], GOAROUND: ['GO-AROUND', 'APPROACH'], GLIDE: ['GLIDE', 'APPROACH'], FLARE: ['FLARE', 'FLARE'],
  ROLLOUT: ['ROLLOUT', 'ROLLOUT'], STOPPED: ['STOPPED', 'STOPPED'],
  BOX: ['AP BOX', 'CRUISE'],
  ROUTE: ['ROUTE', 'ENROUTE'], LOITER: ['HOLDING', 'ENROUTE'],   // G2120 ROUTE-DRAW: the drawn route, its hold at the end
};
// G2520 ALTIPORT-ARRIVAL: THE FLARE NEVER ARMS MORE THAN THIS OVER THE AIM'S GROUND (m; FINAL's sanity guard, nor ever
// under the strip). The arming height is (A.flareArmK 1.0; 1.3 before G2813, and still A.flareK 1.3 on a forced landing's
// glide) x A.flareAgl x the person's flareK + an altiport's grade x V:
// the validated aeroplanes' flareAgl (genAP: 3.2 s of the approach's sink) - the Cub 3.94, the Jodel 4.74, the twin
// on floats 4.86, the metal Cessna 7.56, the Cessna on floats 8.27 m - arm at 3.9 / 4.7 / 4.9 / 7.6 / 8.3 m (expert),
// 18.0 m at the most (the floats with the custom person's top flareK 1.3 and Skyline Altiport's 10 % at 1.3 VAppr);
// genAP's own ceiling (flareAgl 12 m) x 1.3 x 1.3 is 20.3 m. 25 m clears all of it; a flare armed higher is a
// misreading of the height (a ridge before the threshold), not a flare
const FLARE_ARM_MAX = 25;
const PILOT_UNITS = {
  kt: v => v * 1.943844, fpm: v => v * 196.8504, ft: h => h * 3.28084, kmh: v => v * 3.6,
  deg: r => ((r * 180 / Math.PI) % 360 + 360) % 360,
};

// G1943 (PILOT-ONE): THE PERSONALITIES - one parameter set on the one pilot (futureDesigns/PILOT-PERSONALITY-
// 2026-10-05.md). A downgrade is a PROFILE, never a fork. 'expert' is today's pilot to the bit (every hook is
// bypassed: PILOT_PROFILES.expert.active is false). Fields (any may be left out: the expert's value):
//   skill      reaction  s of delay on the stick, pedals (a pure delay line, per physics step)
//              smooth    x the servo slew (< 1 smoother and slower, > 1 snatchier)
//              hamFist   the rms of a deterministic disturbance on de / da / dr (stick units)
//   quirks     overRotate  rad added to the rotation's attitude target
//              flareK      x the flare height (< 1: a late flare)
//              decisionK   x the go-around's dwell (G2460: the stabilised approach's and 'high on the slope'; < 1 decides
//                          sooner - goes round more; > 1 late)
//   limits     bankK     x the circuit's bank limit (on top of the style's)
//              comfortG  the load factor the pilot will pull in a turn (caps the bank: acos(1 / g))
//   technique  field     null (the pilot's choice) | 'short' | 'normal' - the approach technique forced
//              slip      true: the forward slip on ANY final high on energy at idle (the expert: short ones only)
//              stepHold  true: the step-attitude hold on the water (39b servoStepHold)
// G2510 (train 41, the PILOT COORDINATOR): THE STUDENT'S REACTION 0.45 -> 0.35 s. DMG-DAMP G1885 made the deformation
// damper honest (it no longer damps the rigid rotation); the student's delayed loop had leaned on that artificial damping:
// on the Cub at HOME, calm, 8 seeds, 5 of 8 flights gave up after go-arounds, the final's speed rms 0.26-0.40 m/s (master
// 0.14-0.17), seed 1935 ground-looped on the roll-out. At 0.35 s (the auto grip 0.25 -> 0.30): 8 of 8 completed, rms
// 0.14-0.18; 0.40 s left it 0.20-0.27, a grip of 0.3 at 0.45 s still gave up once. Still slower than the club (0.25 s),
// the same over-rotation, late flare, gentle turns and loose hands.
const PILOT_PROFILES = {
  expert:  { name: 'expert', label: 'Expert', desc: 'the pilot as tuned: no delay, steady hands, the technique each strip asks',
             active: false },
  club:    { name: 'club pilot', label: 'Club', desc: 'a weekend pilot: a beat late, gentle hands, shallow turns, a slightly late flare',
             active: true, skill: { reaction: 0.25, smooth: 0.8, hamFist: 0.005 }, quirks: { flareK: 0.95, gearForget: 0.01 }, limits: { bankK: 0.9, comfortG: 1.3 }, technique: { stol: false, glider: false } },
  student: { name: 'student', label: 'Student', desc: 'twenty hours in: slow to react, gentle turns, over-rotates, flares late, a normal approach everywhere',
             active: true, skill: { reaction: 0.35, smooth: 0.7, hamFist: 0.015 }, quirks: { overRotate: 0.035, flareK: 0.8, decisionK: 0.5, gearForget: 0.02 }, limits: { bankK: 0.7, comfortG: 1.15 }, technique: { field: 'normal', stol: false, glider: false } },
  bush:    { name: 'bush pilot', label: 'Bush', desc: 'lands in clearings: quick, steeper turns, the short-field technique and a slip on every final',
             active: true, skill: { reaction: 0.15, smooth: 1.1, hamFist: 0.003 }, quirks: { gearForget: 0.005 }, limits: { bankK: 1.15, comfortG: 1.6 }, technique: { field: 'short', slip: true } },
  hamfist: { name: 'ham-fist', label: 'Ham-fist', desc: 'big snatchy inputs: the stick never still, a little over-rotation - safe, never smooth',
             active: true, skill: { reaction: 0.2, smooth: 1.6, hamFist: 0.05 }, quirks: { overRotate: 0.02, decisionK: 2, gearForget: 0.01 }, technique: { stol: false, glider: false } },
};
// G2085 (PILOT-PERSONA): THE CUSTOM PERSON'S KNOBS - every hook as a slider (the menu's advanced fold, a saved player's
// `pilot.custom`), with the range a person can be set to. pilotProfile CLAMPS an object profile to these, so a saved
// document (or a link) can never hand the pilot a NaN or a 5 s reaction. `kind`: 'range' (lo..hi, step) | 'pick' (opts)
// | 'bool'. `show`/`read`: the menu's unit (degrees for the over-rotation). The ranges are the design's §2 envelope widened
// to where the battery still lands a validated aeroplane (HANDOVER G2085: the sweep).
const PILOT_PROFILE_KNOBS = [
  { sec: 'skill', k: 'reaction', label: 'reaction', unit: 's', kind: 'range', lo: 0, hi: 0.6, step: 0.05, d: 0, desc: 'the delay between seeing and moving the stick' },
  { sec: 'skill', k: 'smooth', label: 'hands', unit: '×', kind: 'range', lo: 0.5, hi: 2, step: 0.05, d: 1, desc: 'the stick\'s speed: under 1 smooth and slow, over 1 snatchy' },
  { sec: 'skill', k: 'hamFist', label: 'unsteadiness', unit: '', kind: 'range', lo: 0, hi: 0.08, step: 0.005, d: 0, desc: 'the stick\'s wander, rms (a steady hand is 0)' },
  { sec: 'skill', k: 'gain', label: 'grip', unit: '×', kind: 'range', lo: 0.3, hi: 1.5, step: 0.05, d: null, nullLabel: 'auto', desc: 'how hard the pilot answers an error (auto: eased to suit the reaction; over 1 over-controls)' },
  { sec: 'quirks', k: 'overRotate', label: 'over-rotation', unit: '°', kind: 'range', lo: 0, hi: 0.07, step: 0.0035, d: 0, toUi: r => r * 180 / Math.PI, desc: 'degrees of extra nose-up at the rotation' },
  { sec: 'quirks', k: 'flareK', label: 'flare height', unit: '×', kind: 'range', lo: 0.6, hi: 1.3, step: 0.05, d: 1, desc: 'under 1 a late flare, over 1 an early one' },
  // RETRACT-1 (the user, 3 Nov: "hired pilots might, even though unlikely"): THE GEAR FORGOTTEN - the chance, per approach,
  // that the person never lowers a retractable gear (no GUMPS check either: the horn sounds and goes unheard, the belly
  // lands). The expert never forgets; the persons a percent or two (the drawn person's, from a fixed seed: deterministic)
  { sec: 'quirks', k: 'gearForget', label: 'forgets the gear', unit: '', kind: 'range', lo: 0, hi: 0.05, step: 0.005, d: 0, desc: 'the chance, per approach, of never lowering a retractable gear' },
  { sec: 'quirks', k: 'decisionK', label: 'decisions', unit: '×', kind: 'range', lo: 0.5, hi: 3, step: 0.1, d: 1, desc: 'how long an unstable approach is put up with before going round: under 1 sooner, over 1 late' },
  { sec: 'limits', k: 'bankK', label: 'bank', unit: '×', kind: 'range', lo: 0.5, hi: 1.3, step: 0.05, d: 1, desc: 'the circuit\'s bank against the expert\'s' },
  { sec: 'limits', k: 'comfortG', label: 'comfort g', unit: 'g', kind: 'range', lo: 1.05, hi: 2, step: 0.05, d: null, desc: 'the load factor the pilot will pull in a turn (off: the bank limit alone)' },
  { sec: 'technique', k: 'field', label: 'field technique', kind: 'pick', opts: [null, 'normal', 'short'], d: null, desc: 'the approach flown everywhere (own: the strip decides)' },
  { sec: 'technique', k: 'slip', label: 'slips', kind: 'bool', d: false, desc: 'the forward slip on any final high at idle' },
  { sec: 'technique', k: 'stepHold', label: 'step hold', kind: 'bool', d: false, desc: 'holds the step attitude on the water' },
  // STOL-PILOT (the user, 27 Oct: "this set of technique should be reserved to pilots with the STOL qualification - the bush
  // pilot, and the expert autopilot, the one that engages instead of the player"): the qualification. `d` is the expert's
  // (every knob's default is the expert's value); the club pilot, the student and the ham-fist are not qualified, the bush
  // pilot is; a hired pilot earns it growing toward a qualified ceiling (76_pilots: a bool takes the ceiling's at half way)
  { sec: 'technique', k: 'stol', label: 'STOL qualified', kind: 'bool', d: true, desc: 'flies a STOL wing\'s own technique (the slow steep approach, the flare on power, the brakes at once)' },
  // PILOT-UNIFY (the user, 12 Nov: "one coherent pilot ... declined into the pilots of the story, their skills decide who can
  // do what"): THE GLIDER RATING. A glider's flight (no engine, or every key off by choice) is normal flight to its goal for
  // a rated person; for anyone else an unpowered aeroplane is an EMERGENCY (the nearest field the glide reaches). The
  // expert and the bush pilot are rated; the club pilot, the student and the ham-fist are not (a hired pilot earns it
  // growing toward a rated ceiling, as the STOL qualification)
  { sec: 'technique', k: 'glider', label: 'glider rated', kind: 'bool', d: true, desc: 'flies a glider to its goal (unrated: any flight without power is an emergency landing)' },
];
// RETRACT-1: THE FORGOTTEN GEAR'S DIE - approach k of the person drawn from `seed` (makePilot's opts.seed, 1935 unset):
// a hash in [0, 1), pure and deterministic (every flight of a profile is the same flight; GATE RETRACT reads it)
function pilotGearDice(seed, k) {
  let h = (seed | 0) ^ Math.imul(k + 1, 0x9E3779B1);
  h = Math.imul(h ^ (h >>> 16), 0x85EBCA6B); h = Math.imul(h ^ (h >>> 13), 0xC2B2AE35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function pilotProfile(p) {
  const base = PILOT_PROFILES.expert;
  if (!p) return base;
  const P = typeof p === 'string' ? (PILOT_PROFILES[p] || base) : Object.assign({ name: 'custom', active: true }, p);
  const g = (sec, k, d) => (P[sec] && P[sec][k] != null) ? P[sec][k] : d;
  const R = { name: P.name, active: !!P.active,
           reaction: g('skill', 'reaction', 0), smooth: g('skill', 'smooth', 1), hamFist: g('skill', 'hamFist', 0), gain: g('skill', 'gain', null),
           overRotate: g('quirks', 'overRotate', 0), flareK: g('quirks', 'flareK', 1), decisionK: g('quirks', 'decisionK', 1),
           gearForget: g('quirks', 'gearForget', 0),
           bankK: g('limits', 'bankK', 1), comfortG: g('limits', 'comfortG', null),
           field: g('technique', 'field', null), slip: !!g('technique', 'slip', false), stepHold: !!g('technique', 'stepHold', false),
           stol: !!g('technique', 'stol', true), glider: !!g('technique', 'glider', true) };
  // G2085: an OBJECT profile (the custom person, a saved player, a link) is clamped to the knobs' ranges - a named
  // profile is the table's own and passes as written (the expert's bypass is untouched)
  if (typeof p !== 'string') {
    for (const K of PILOT_PROFILE_KNOBS) {
      const v = R[K.k];
      if (K.kind === 'range') {
        if (K.d === null && (v === null || v === undefined || v === false)) { R[K.k] = null; continue; }
        const x = +v;
        R[K.k] = Number.isFinite(x) ? Math.max(K.lo, Math.min(K.hi, x)) : K.d;
      } else if (K.kind === 'pick') R[K.k] = K.opts.indexOf(v) >= 0 ? v : K.d;
    }
  }
  return R;
}
// G2085: the custom person as the menu and the player document hold it ({ skill, quirks, limits, technique }, only the
// knobs that differ from the expert's) - from a resolved profile (pilotProfile's shape) or a named one
function pilotProfileSpec(p) {
  const R = typeof p === 'string' || !p || p.reaction === undefined ? pilotProfile(p) : p;
  const o = {};
  for (const K of PILOT_PROFILE_KNOBS) {
    const v = R[K.k];
    if (v === K.d || (K.d === null && v == null) || (K.d === false && !v)) continue;
    (o[K.sec] || (o[K.sec] = {}))[K.k] = v;
  }
  return o;
}
// G3760 (HIRE, Game's seam): CAN THIS PILOT TAKE THIS AEROPLANE INTO THIS STRIP? Pure, for the hire card (what a pilot
// can fly) and routeSign (no crew for a leg they would not fly) - the AP's own laws, so a refusal at dispatch is the
// one the pilot would make on the way:
//   gear       stripAllows (G1375): floats on water only, wheels never on it, skis on snow and grass
//   land       G2450: the sheet's landing run (LDGrun, the stop from 1.15 Vs0) longer than the strip - every pilot,
//              the expert too (makePilot's departFrom / setDest say 'strip-too-short' and do not go)
//   technique  a person whose profile flies the NORMAL approach everywhere (the student: technique.field 'normal' -
//              makePilot keeps it on every strip, G1943) lands 1.3 Vs0 on the 12 % mark (60 m in at least; 40 m on
//              a strip of 700 m and more) and floats 3 s: refused when the stop from the touch does not fit past
//              that. No margin on top (the user 25 Oct: "try if there's a reasonable chance, not too conservative")
// THE WIND: only a one-way strip's (an altiport's `landHdg`, landed that way whatever the wind) - the component behind
// the landing adds to the touch over the ground (G2530's law); a headwind is not credited; a two-way strip is landed
// into the wind. No crosswind law: the AP has none, so none is made up here (a person's wind limit is 76_pilots'
// trait refusal, pilotsRefusal 'weather'). Water lanes have no run laws (the AP's: shortOfRun skips them).
//   profile  a PILOT_PROFILES name, an object profile (76_pilots' pilotsProfile) or a resolved one (pilotProfile's)
//   def      the built aeroplane; its sheet is machineSheet with no shakedown (the landing run and Vs0 are the build's own
//            numbers, the same the flying pilot reads), memoised per def - opts.sheet passes one
//   strip    an aerodrome record (len, surface/water, altiport, landHdg) or a CONTRACT_FIELDS row (len, surf, alti)
//   wind     null | [wx, wz] | { x, z }: the wind's velocity (m/s, where it blows to) - the climate's own sense
//   opts     { who: the person's name, plane: the aeroplane's, sheet }
// -> { ok, why, kind: null | 'gear' | 'land' | 'technique', len, need } - `why` is the card's one line
const PILOT_CANFLY_SHEETS = typeof WeakMap === 'function' ? new WeakMap() : null;
function pilotCanFly(profile, def, strip, wind, opts) {
  opts = opts || {};
  const P = profile && typeof profile === 'object' && profile.reaction !== undefined ? profile : pilotProfile(profile);
  const who = opts.who || 'The pilot', plane = opts.plane || (def && def.spec && def.spec.name) || 'the aeroplane';
  const name = (strip && strip.name) || (strip && strip.id) || 'the strip', len = strip && strip.len > 0 ? strip.len : 0;
  const no = (kind, line, need) => ({ ok: false, kind, why: who + ' won\'t take the ' + plane + ' into ' + name + ': ' + line, len: Math.round(len), need: Math.round(need || 0) });
  const yes = need => ({ ok: true, kind: null, why: '', len: Math.round(len), need: need != null ? Math.round(need) : null });
  if (!strip) return yes(null);
  // the strip as 25_airfield's rule reads it: a CONTRACT_FIELDS row carries its surface as a word
  const key = typeof strip.surf === 'string' ? strip.surf : null;
  const wet = key === 'water' || strip.water || strip.kind === 'water' || +strip.surface === 4;
  const rec = key ? (wet ? { kind: 'water' } : key === 'snow' ? { snow: true } : { surface: STRIP_ENUM_SURF.indexOf(key) >= 0 ? STRIP_ENUM_SURF.indexOf(key) : (STRIP_SURFACES[key] && STRIP_SURFACES[key].cls === 'hard' ? 5 : 0) }) : strip;
  if (typeof stripAllows === 'function') {
    const G = stripAllows(stripGear(def), rec);
    if (!G.ok) return no('gear', G.why, 0);
  }
  if (wet || !(len > 0)) return yes(null);
  let S = opts.sheet || (PILOT_CANFLY_SHEETS && def && typeof def === 'object' ? PILOT_CANFLY_SHEETS.get(def) : null);
  if (!S && def && typeof machineSheet === 'function') { S = machineSheet(def); if (S && PILOT_CANFLY_SHEETS) PILOT_CANFLY_SHEETS.set(def, S); }
  const run = S && S.LDGrun, Vs0 = S && S.Vs0;
  if (!(run > 0)) return yes(null);
  // the touch over the ground: a one-way strip's wind behind the landing (never a headwind's credit)
  let tail = 0;
  if ((strip.altiport || strip.alti) && typeof strip.landHdg === 'number' && wind) {
    const wx = Array.isArray(wind) ? wind[0] : wind.x, wz = Array.isArray(wind) ? wind[1] : wind.z;
    if (Number.isFinite(wx) && Number.isFinite(wz)) tail = Math.max(0, wx * CORE_MATH.cos(strip.landHdg) + wz * CORE_MATH.sin(strip.landHdg));
  }
  const Vtd = Vs0 > 0 ? 1.15 * Vs0 : null;
  // the sheet's stop law (LDGrun = Vtd^2 / 2a + Vtd): its deceleration, so a faster touch is stopped the same way
  const aS = Vtd && run > Vtd ? Vtd * Vtd / (2 * (run - Vtd)) : null;
  const stop = v => aS ? v * v / (2 * aS) + v : run;
  const behind = tail > 0.5 ? ' with ' + tail.toFixed(1) + ' m/s behind' : '';
  const needL = Vtd ? stop(Vtd + tail) : run;
  if (needL > len) return no('land', Math.round(len) + ' m of strip for a ' + Math.round(needL) + ' m landing run' + behind, needL);
  if (P.active && P.field === 'normal' && Vtd) {
    const aim = len < 700 ? Math.max(60, 0.12 * len) : 40, Vg = Vtd + tail, needT = aim + 3 * Vg + stop(Vg);
    if (needT > len) return no('technique', 'the normal approach (' + Math.round(aim) + ' m in, the float, the stop' + behind + ') needs ' + Math.round(needT) + ' m of ' + Math.round(len), needT);
    return yes(needT);
  }
  return yes(needL);
}

function makePilot(sim, def, world, opts) {
  // (SNOW-MUD LADDER, 15 Nov: an aerodrome's weather look (codes 20-22) is planned on its rung NOW - the world's soil - as
  // its wheels will feel it; a fixed code is itself)
  const surfNow = c => (world && typeof world.surfaceNow === 'function' ? world.surfaceNow(+c) : c);
  opts = opts || {};
  const A = def.params.ap;
  const ST = PILOT_STYLES[opts.style] || PILOT_STYLES.normal;
  // G1943: the personality (opts.profile: a PILOT_PROFILES name or an object); 'expert' bypasses every hook
  const PRF = pilotProfile(opts.profile);
  const PRA = PRF.active;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const WATER_LEAD = 0.5, WATER_BAND = 0.05;   // G2470: the water's pull leads the nose (ROLL)
  // P0.4 (PILOT-ROADMAP §6.3 rule 5): THE MACHINE SHEET — built lazily (the
  // shakedown behind it costs ~2 s; the garage memoises one, a gate may pass
  // one, `opts.shakedown` is a value or a getter). `opts.sheet` (the flag)
  // makes the pilot fly the sheet's ladder — Vref = 1.30 Vs0 for the
  // approach, 1.20 Vs0 short-field — instead of genAP's 1.42 Vs; off until
  // the matrix says it wins (the ramp-flare precedent). Either way the sheet
  // is published as `ap.sheet` for the panel and the planner to come.
  // G1302 (GARAGE-LAG-2): ...AND READ LAZILY. The pilot took the sheet at construction (SH0, the speed ladder, the
  // approach's limits), so every setAircraft ran the shakedown behind it - in the garage, on the tank row's release
  // (an energy commit rebuilds the aeroplane), 0.4-0.7 s inside the change for a pilot that is not flying. Every read
  // below is a call to this memo now, so the sheet is built the first time the pilot needs it - the same sheet, off
  // the same shakedown (machineSheet is a pure function of the def and its getter), only later; and a memo of the
  // value rather than of its truth, so a page with no machineSheet asks once
  let sheetV = null, sheetDone = false;
  // THE SHEET AT THE WEIGHT ON BOARD (REAL-FIGURES, 10 Nov; the user: "the T/O and landing on land numbers feel like the
  // pilot's fault"). The sheet is measured once, at the def's own load; a pilot flies Vref for the LANDING weight. The
  // Super Petrel's sheet stood at 617 kg: one pilot and half fuel (503 kg, stall 67 km/h) flew a 98 km/h approach and
  // touched at 93 (1.4 Vs) for a 359 m roll. Off the sheet's mass by more than 2 % (freight strapped in, a light load,
  // a long flight's burn), the stall-scaled speeds go as sqrt(m / m_sheet) and the runs as m / m_sheet; within it, the
  // sheet as measured (every gate that flies its def's own load: to the bit)
  let sheetW = null;
  // WS-088: THE TEST FLIGHT'S OWN MEASURE (PILOT_FQ above) - the recorder's state; fqStep reads, never writes a control
  const FQ = { ph: null, phT: 0, pE: null, bE: null, vE: null, pDev: 0, bDev: 0, vS2: 0, legT: 0, airT: 0, bankMax: 0, pMax: -90, pMin: 90,
               vRatio: Infinity, stopT: 0, stopRun: 0, stopRunMax: 0, stopWhich: '', nextT: 0 };
  const fqStep = (dt, onG, agl, vcg, xA, zR) => {
    const ph = ap.phase;
    if (ph !== FQ.ph) { FQ.ph = ph; FQ.phT = 0; FQ.pE = FQ.bE = FQ.vE = null; } else FQ.phT += dt;
    if (onG > 0 || agl < 10 || PILOT_FQ_OFF[ph]) { FQ.stopRun = 0; return; }
    const pitch = -Math.asin(clamp(xA[1], -1, 1)) * 57.29578, bank = Math.asin(clamp(zR[1], -1, 1)) * 57.29578;
    const V = sim.out && sim.out.V > 0 ? sim.out.V : Math.hypot(vcg[0], vcg[1], vcg[2]), c = sim.ctl;   // (the AIRSPEED: in a wind the ground speed is no stall margin)
    FQ.airT += dt;
    FQ.bankMax = Math.max(FQ.bankMax, Math.abs(bank)); FQ.pMax = Math.max(FQ.pMax, pitch); FQ.pMin = Math.min(FQ.pMin, pitch);
    const SH0 = sheetOf();
    if (SH0 && SH0.Vs > 0) {
      const vs0 = SH0.Vs0 > 0 ? SH0.Vs0 : SH0.Vs, fl = clamp(+c.flap || 0, 0, 1);
      FQ.vRatio = Math.min(FQ.vRatio, V / (SH0.Vs + (vs0 - SH0.Vs) * fl));
    }
    const sd = Math.abs(c.de) >= 0.95 ? 'elevator' : Math.abs(c.da) >= 0.95 ? 'aileron' : Math.abs(c.dr) >= 0.95 ? 'rudder' : '';
    if (sd) { FQ.stopT += dt; FQ.stopRun += dt; if (FQ.stopRun > FQ.stopRunMax) { FQ.stopRunMax = FQ.stopRun; FQ.stopWhich = sd; } } else FQ.stopRun = 0;
    if (PILOT_FQ_LEG[ph] && FQ.phT >= PILOT_FQ.skip) {
      const k = Math.min(1, dt / PILOT_FQ.tau);
      if (FQ.pE === null) { FQ.pE = pitch; FQ.bE = bank; FQ.vE = vcg[1]; }
      FQ.pE += (pitch - FQ.pE) * k; FQ.bE += (bank - FQ.bE) * k; FQ.vE += (vcg[1] - FQ.vE) * k;
      FQ.pDev = Math.max(FQ.pDev, Math.abs(pitch - FQ.pE)); FQ.bDev = Math.max(FQ.bDev, Math.abs(bank - FQ.bE));
      FQ.vS2 += (vcg[1] - FQ.vE) * (vcg[1] - FQ.vE) * dt; FQ.legT += dt;
    }
  };
  const sheetOf = () => {
    if (!sheetDone) { sheetV = (typeof machineSheet === 'function' ? machineSheet(def, { shakedown: opts.shakedown }) : null); sheetDone = true; }
    const m0 = sheetV && sheetV.mass, m = sim.totalM;
    if (!(m0 > 0) || !(m > 0) || Math.abs(m / m0 - 1) <= 0.02) return sheetV;
    const r = Math.round(m / m0 * 200) / 200;                 // a fresh copy per half-percent of weight, not per frame
    if (sheetW && sheetW.r === r) return sheetW.S;
    const k = Math.sqrt(r), S = Object.assign({}, sheetV);
    for (const f of ['Vs', 'Vs0', 'Vref', 'Vrot', 'Vy', 'Vx', 'Vbg', 'Vms', 'Vtd', 'sinkBg', 'sinkMin']) if (typeof S[f] === 'number') S[f] *= k;
    for (const f of ['TORun', 'LDGrun', 'wingLoad']) if (typeof S[f] === 'number') S[f] *= r;
    if (typeof S.W === 'number') S.W *= r;
    S.mass = m0 * r; S.weightK = k;
    sheetW = { r, S };
    return S;
  };
  // G399.7 (P0.7): the sheet's ladder, TECS and the path ARE the pilot — the
  // flags that kept the old modes selectable (G399.2-G399.5) are retired,
  // the full matrix having judged every archetype under them
  const snap = v => Math.abs(v) < 1e-9 ? 0 : v;
  // ---- the aeroplane's ground facts (41_test_pilot.js, verbatim) ------------
  const GP = (typeof genGroundPowerCap === 'function')
    ? genGroundPowerCap(def, sim.thrustAt(0), sim.totalM * 9.81) : { cap: 1 };
  // G435: THE THRUST LINE'S HEIGHT OVER THE CG, a ground fact of the
  // aeroplane as built (the rest nodes, mass-weighted). A pusher on its boom
  // pulls the nose DOWN with the throttle: the user's birdman (0.59 m over
  // the CG, 985 N) lifted off at 24 m/s and sank back at 28 with the stick
  // at the servo's 0.20 - the same story G396.2 met on the water, where the
  // integrator's 0.15 ceiling could not hold the attitude against the
  // thrust line. A nose mount reads ~0 here and changes nothing.
  const THRUST_ARM = (() => {
    const N = def.nodes, E = def.refs && def.refs.engine;
    if (!E || !E.length) return 0;
    let M = 0, cy = 0;
    for (const nd of N) { M += nd.m; cy += nd.m * nd.p[1]; }
    const ey = E.reduce((s, i) => s + N[i].p[1], 0) / E.length;
    return M > 0 ? ey - cy / M : 0;
  })();
  // G455: ...AND NOT ON THE WATER. The float card's wing-pod engines sit
  // 0.548 m over the CG, so this rule held the stick back from t = 0 on
  // GATE SEAPLANE's crosswind run and the aeroplane WATER-LOOPED at 4 s
  // (hdg -20 deg at 3.0 s, -176 at 4.0, V 7.2 -> 2.5 m/s, water rudder on
  // its stop). Bisected on the built cores: 38.7 deg through the G438
  // build, the loop from the G439 build (G435 the only core change);
  // reverting these three uses on that core restores 38.7 exactly, the
  // shapeMatch re-centring changes nothing. On the water the hydro rules
  // (G396.4: neutral through the hump, the 0.15 ceiling) already say what
  // the stick does; the thrust line is theirs to hold, not this rule's.
  const highThrust = !sim.hydro && THRUST_ARM > (A.highThrustArm ?? 0.30);
  // G1880 (DMG-FLOATTO): THE THRUST COUPLE'S LEVER - THRUST_ARM x the static thrust over the weight (m): how far
  // forward full power moves the CG, in effect. The user's twin on floats 0.27 (two 582s 0.54 m over the CG, T/W 0.51),
  // the Cessna on floats 0.003, the Cub -0.006, the Jodel 0.017. Its water take-off's porpoise law (39b S.porpoise)
  // arms on it
  const THRUST_LEVER = (() => {
    const PP = POWERPLANTS[def.params.powerplant], PR = def.params.prop || (PP && PP.prop);
    let M = 0;
    for (const nd of def.nodes) M += nd.m;
    return PR && M > 0 ? THRUST_ARM * PR.Tstatic * (def.params.nEngines || 1) / (M * 9.81) : 0;
  })();
  // G2829 (STOL-WING-2, for PILOT's review): THE STATIC THRUST OVER THE WEIGHT - the ROLL's line-up rule below arms on
  // it. The user's Cub 0.27, the Jodel 0.23 (taildraggers under the rule's 0.30); the Cessnas 0.35 / 0.32 are tricycles,
  // the float builds on the water: no validated aeroplane arms it
  const STATIC_TW = (() => {
    const PP = POWERPLANTS[def.params.powerplant], PR = def.params.prop || (PP && PP.prop);
    let M = 0;
    for (const nd of def.nodes) M += nd.m;
    return PR && M > 0 ? PR.Tstatic * (def.params.nEngines || 1) / (M * 9.81) : 0;
  })();
  const TW = (() => {
    const N = def.nodes, R = def.refs;
    let Lwb = 4.0;
    if (R && R.mains && R.mains.length && R.tw != null && R.tw >= 0) {
      const mx = R.mains.reduce((s, i) => s + N[i].p[0], 0) / R.mains.length;
      Lwb = Math.max(0.5, Math.abs(N[R.tw].p[0] - mx));
    }
    // STEER-2: under ?steer=new the full-pedal angle at a ground speed (steerAt, 39_ground_path steerMax) for the feed-forward
    // and the servos' bandwidth; live, no steerAt - every reader takes TW.steer as before
    const T = { Lwb, steer: Math.abs(def.params.twSteer || 0.5) };
    if (typeof steerNewOn === 'function' && steerNewOn()) T.steerAt = v => steerMax(def, v);
    return T;
  })();
  const trike = A.rolloutMode === 'trike' || (def.params.twSteer || 0.5) < 0;
  // G435: ...AND A HIGH THRUST LINE ROLLS THREE-POINT. The tail-up schedule
  // eases the stick to lift the tail at 3 m/s; on the user's pusher the
  // thrust line lifts it by itself and kept going - the nose reached -14 deg
  // with the servo at 0.20 and the keel touched at 15 m/s (the birth spec
  // rolled, the game's joined spec did not: a knife edge, 1320 N.m of thrust
  // moment against 1330 of weight). Held three-point, the stick stays back
  // until Vr and the tail rides where the thrust line puts it.
  const threePoint = !trike && (GP.cap < 1 || highThrust);
  // every taildragger rotates at Vr (G193); every TRICYCLE rotates too (G202)
  const rotateTD = !trike && (A.rotate != null ? !!A.rotate : true);
  // G3502 (DC3-BUILD, 2026-10-23): A HEAVY TAILDRAGGER IS PULLED OFF TOO. The rotate-pull below (G3077) was the tricycle's:
  // a taildragger's tail-up schedule never sat on the stop. The full-size DC-3 (11 t, a 3.4 m disc's thrust line well
  // below its CG) does: from Vr the elevator rides the servo's 0.35 top with the nose under its lift-off attitude and
  // it runs on (DC3-STUDY §3: lift-off at 1.6 Vs, a porpoise, settled back). Above heavyTDKg (no taildragger the garage
  // had built weighs a third of it) the same rescue: past Vr, a second on the stop with the attitude under the
  // rotation target, the top opens to the stick's full travel until the wheels leave. Every lighter taildragger: unchanged
  const heavyTD = !trike && !sim.hydro && sim.totalM > (A.heavyTDKg ?? 3000);
  // G1570: THE SERVOS ARE ONE MODULE (39b_servos.js), shared with 40 and 41;
  // this pilot flies it with its own laws on (the calm-air course trim, P1.D's
  // ground steer, the aileron into wind, the water's branch and stick top)
  const restH0 = servoRestHeight(def);      // B5: the design pose's CG rest height over the ground
  // G3077 (TORQUE-RETUNE-66): THE NOSEWHEEL THAT WILL NOT LIFT - past Vr with the stick on the servo's 0.35 top for a second
  // and the nose not up, the pull goes on to the stick's full travel (ROLL, below); rotStuckT the time it has been so
  let rotPull = false, rotStuckT = 0;
  let humpBack = true, humpThPk = null, humpEase = 0;   // G3444: the back stick through the hump (ROLL, on the water), the nose's peak, the ease to neutral
  // WS-135: a tailwheel rod boom on a box (61_gen_frame's attAft rule: not a hung pod) eases its taxi curvature feed-forward (TAXI)
  const rodBoom = !trike && !!(def.spec && def.spec.fuselage && def.spec.fuselage.boom === 'rod' && !def.spec.fuselage.hang);
  const SV = makeServos(sim, def, { pilot: 'pilot', now: () => ap.t, trike, rotateTD, TW, features: {
    trimCalm: true, groundP1D: true, xwBank: true, water: true, porpoise: true,
    // G396.2 / G970: on the step the stick comes all the way back, through LIFTOFF
    deTop: (onG) => (sim.hydro && (onG > 0 || ap.phase === 'LIFTOFF')) ? (A.deWater ?? 0.70) : (rotPull && ap.phase === 'ROLL') ? (A.deRotateFull ?? 0.70)
      : (ap.phase === 'FLARE' || ap.phase === 'ROLLOUT') ? ((ap.stolFld || ap.feelFld || (ap.phase === 'ROLLOUT' && feelOn())) ? (A.deStol ?? 0.70) : (A.deFlare ?? 0.70)) : 0.35 } });   // STOL-PILOT + G2813 + the FEEL STOP (PILOT-UNIFY): the stick's full travel
  // PILOT-GONOGO: the static thrust over the weight (taxiFF's numbers), for the hold's go / no-go
  const T0W = (() => { try { const PP = POWERPLANTS[def.params.powerplant], PR = def.params.prop || PP.prop; return Math.max(1, PR.Tstatic * (def.params.nEngines || 1)) / (Math.max(1, sim.totalM) * 9.81); } catch (e) { return 0.25; } })();
  const taxiFF = (() => {
    const PP = POWERPLANTS[def.params.powerplant];
    const PR = def.params.prop || PP.prop;
    const T0 = Math.max(1, PR.Tstatic * (def.params.nEngines || 1));
    // the surface's rolling resistance and the slope's pull, both live (P0.8)
    return () => Math.min(0.5, (((gSurf && gSurf[0]) ?? CRR) + Math.max(0, -gGrade)) * sim.totalM * 9.81 / T0);
  })();
  // the stopping deceleration the accelerate-stop call plans with: the grass
  // datum's rolling + braking coefficients at the pilot's own brake limit,
  // taken at 80 % (a wet-side margin; the measured stop goes on the report)
  // P0.8 (PILOT-ROADMAP §0.2): THE GROUND IS NOT LEVEL GRASS. The stop
  // decelerates on the SURFACE under the wheels (GROUND_SURF's rolling and
  // braking coefficients per class — the solver's own table) and on the
  // GRADIENT along the run (g sin: uphill helps a stop, hurts a take-off);
  // both read live (`groundHere`), the grass datum as the fallback.
  let gSurf = null, gGrade = 0;                  // the surface row and the gradient under the aeroplane, per update
  const aStopOf = () => {
    const row = gSurf || (typeof GROUND_SURF === 'object' && GROUND_SURF[0]) || [CRR, MU_BRAKE, 0.8];
    return A.aStop || 9.81 * ((row[0] ?? CRR) + (A.brakeMax || 0.3) * brkMu(row[1] ?? MU_BRAKE)) * 0.8 + 9.81 * gGrade;
  };
  const stopDist = v => v * v / (2 * Math.max(0.5, aStopOf())) + v * 1.0;
  // G1936: THE SHORT FIELD'S STOP - the brakes to the short-field limit (ROLLOUT, below). MEASURED, not the friction
  // law: the user's Cub three-point from 19 m/s ran 152 m at the 0.3 brake and 128 m at full brake (0.84 x) - the
  // wing still carries the weight at that speed and the tyres have little to brake on; the friction law said 0.5 x
  const brakeShort = A.brakeShort ?? 1.0;
  // THE BRAKES' HOLD in the stop the pilot plans (GEN_BRAKES): the surface's brake friction or what the brakes hold on the
  // mains' share of the weight (0.9), the lesser; a build without brakes chosen plans as it always did
  const brkMu = mu => def.params.brakeN ? Math.min(mu, 2 * def.params.brakeN / (0.9 * Math.max(1, sim.totalM) * 9.81)) : mu;
  const stopDistShort = v => (A.stopShortK ?? 0.84) * stopDist(v);
  // THE RESERVE IS THE FIELD'S (G531): the style's 120/80/50 m past the Vr
  // point is a long runway's margin, and no strip under ~230 m could pass it
  // - on East Point's 150 m of gravel the cub was condemned at 6 m/s by a
  // run it makes (lift-off 104 m into 112 m ahead, measured with every rule
  // off). Under 300 m it falls with the square of the length: half the
  // strip, a quarter of the margin (150 m: 30 / 20 / 12.5 m, so the cautious
  // pilot still refuses a field at the aeroplane's limit). Every strip of
  // 300 m and more keeps the style's number to the bit.
  const reserveOf = () => {
    const L = ap.route.from.len || 1100;
    return L >= 300 ? ST.reserve : ST.reserve * (L / 300) * (L / 300);
  };
  // the run a take-off needs from a standstill: most of the sheet's roll
  // (Vr is reached before the sheet's lift-off point), the stop from Vr, the
  // reserve — the SAME arithmetic the roll rejects with, so the planner and
  // the judge never disagree
  const runNeeded = () => ST.needK * (0.85 * (A.TORun ?? 500) + stopDist(A.VRot || 18) + reserveOf());
  // LIFTOFF-HOLD / STOL-TO (28 Dec): THE TAKE-OFF RUN TO A SPEED, from (x, z) along tD with `left` m of strip ahead - the hold's own
  // arithmetic (PILOT-GONOGO): 0.85 of the sheet's run, the ground speed squared over the sheet's Vr, the surface under the strip and
  // the grade to the end of the run against the datum grass. One law for the roll's plan (toPlan), the hold's backtrack and the skip
  const toRunFn = (x, z, tD, left, hw, fr) => {
    const SH_ = sheetOf(), toRun = SH_ && SH_.TORun, vr0 = A.VRot || 18;
    const rowS = (typeof GROUND_SURF === 'object' && GROUND_SURF[surfNow(fr.surface)]) || null, crrS = rowS ? rowS[0] : CRR;
    const grS = left > 20 ? (groundH(x + tD[0] * left, z + tD[1] * left) - groundH(x, z)) / left : 0;
    // (kSq: the surface-and-grade factor at q x today's mass - the static thrust over weight falls as 1/q)
    const kSq = q => { const twS = 0.7 * T0W / q; return clamp((twS - CRR) / Math.max(0.02, twS - crrS - grS), 0.5, 4); };
    const kS = kSq(1);
    const f = V => (toRun > 0 ? 0.85 * toRun : 0) * clamp(((V - hw) / vr0) ** 2, 0.1, 6) * kS;
    // AT ANOTHER WEIGHT (A0 28 Dec: "too heavy by about 60 kg for this strip"): the sheet's own weight law (sheetOf: the run x q, the
    // speeds x sqrt q) and the factor above - the run to k x Vs (Vs at today's mass) at q x today's mass
    f.atQ = (q, k, vs) => (toRun > 0 ? 0.85 * toRun * q : 0) * clamp(((k * vs * Math.sqrt(q) - hw) / vr0) ** 2, 0.1, 6) * kSq(q);
    f.kS = kS; f.crrS = crrS; f.grS = grS;
    return f;
  };
  const vsAtFlap = f => { const FS_ = def.params.flaps; return VPROFILE.climbSpeeds(sheetOf(), A, { stallK: 1, flap: f, flapLdg: FS_ ? (FS_.ldg ?? 1) : 1 }).Vs; };
  // ...and A0's (28 Dec): "a short-field take-off starts at the very end of the strip, as any pilot would" - the normal take-off (1.25 Vs
  // in the take-off flap) fits the strip ahead less the field's reserve? No: the backtrack to the end (HOLD) and the skip's pose there
  // (lineupPose), nose wheels too. The wind along the run counts (sim.out's); the obstacles do not move the start
  const normalFits = (x, z, tD, left, fr) => {
    const FS_ = def.params.flaps, o = sim.out || {};
    const hw = -((o.windX || 0) * tD[0] + (o.windZ || 0) * tD[1]);
    return toRunFn(x, z, tD, left, hw, fr)(TO_K.normal * vsAtFlap(FS_ ? (FS_.to ?? 0) : 0)) <= left - (fr.altiport ? 0 : reserveOf());
  };
  // STOL-TO (A0 28 Dec: "does the STOL check try BOTH ends of a strip and take the one that fits (downhill, wind and obstacles counted)?
  // On a short, sloping strip a pilot would go downhill even with a light tailwind"): THE WAY THAT FITS. Each way is judged from its own
  // start end (the whole strip less the turn's spot - where a short take-off begins), with the slope, the surface and the wind along it:
  // 0 the normal take-off fits (less the field's reserve), 1 the STOL one does (and its tenth), 2 neither. Where the way the planner chose
  // (wind, slope, climb-out - dirAt) is 1 or 2 and the other way is strictly better, the other is taken (planDeparture, so the taxi, the
  // skip's pose and the hold all follow it) - and only over a climb-out today's planner calls clear (below; the plan's own climb-out bound is
  // under review and is not used here - A0: no verdict leans on it until it is understood). An altiport keeps its one way (downhill), the water its own
  const wayRank = (fr, tD) => {
    const spot = pivRoom(), L = fr.len - spot, sx = fr.x - tD[0] * (fr.len / 2 - spot), sz = fr.z - tD[1] * (fr.len / 2 - spot);
    const o = sim.out || {}, hw = -((o.windX || 0) * tD[0] + (o.windZ || 0) * tD[1]);
    const run = toRunFn(sx, sz, tD, L, hw, fr), FS_ = def.params.flaps, ldg = FS_ ? (FS_.ldg ?? 1) : 1, fT = FS_ ? (FS_.to ?? 0) : 0;
    const fS = FS_ ? (stolOn() ? Math.max(fT, (A.flapStolK ?? 0.5) * ldg) : ldg) : 0;
    if (run(TO_K.normal * vsAtFlap(fT)) <= L - (fr.altiport ? 0 : reserveOf())) return 0;
    if (run(TO_K.stol * vsAtFlap(fS)) * (1 + TO_STOL_RESV) <= L) return 1;
    return 2;
  };
  const wayTO = (t, fr) => {
    if (LIFTOFF_OLD || sim.hydro || !fr || fr.altiport || !(fr.len > 0) || fr.surface === 4) return t;
    const r0 = wayRank(fr, t);
    if (r0 === 0) return t;
    const tb = [-t[0], -t[1]], r1 = wayRank(fr, tb);
    if (r1 >= r0) return t;
    // ...AND ONLY OVER A CLIMB-OUT TODAY'S PLANNER CALLS CLEAR (A0 28 Dec: "choosing the far end without looking at what stands there could
    // send a plane into trees or a hill that today's planner avoids"): the runway model's own climb-out gradient that way (its cone past the
    // far end, siteScoreDirections' reqClimb) within the aeroplane's go-around climb (gammaGA, dirLim's) - the very test that picks the way
    // today. A strip with no runway model has no such test: its way is not changed
    const Mw = siteModelOf(fr), Dw = Mw && Mw.dir ? Mw.dir.find(D => D.u[0] * tb[0] + D.u[1] * tb[1] > 0) : null;
    if (!Dw || !(Dw.reqClimb <= gammaGA())) return t;
    if (!ap.waySaid) say('takeoff-way', 'the other way: ' + (r1 === 0 ? 'the normal take-off fits' : 'the short-field take-off fits') + ' from the far end (the slope and the wind along it, its climb-out clear), not the way chosen' + (r0 === 2 ? ' - nothing fits that way' : ''));
    ap.waySaid = true;
    return tb;
  };
  // STRIP-LANE: a strip whose aerodrome carries `micro` (chaos > 0, DIRT-STRIP's bumps and stones) - its turns are made on
  // the centreline, in the rolled band (planDeparture, TAXI's pivots, LINEUP)
  // ALTI-ROUGH (the user's bumps on tw_ski 0.2, afb-0220-b2, 17 Nov; A0: 'the turn on the spot on Skyline's apron is the user's own altiport
  // technique - must not stay broken'): AN ALTIPORT IS NEVER PLANNED AS A ROUGH STRIP. STRIP-LANE 2's rules (the centreline lane, the
  // turn on the centreline, the U-turn pads) keep a bush strip's wheels off the stones along its edges; an altiport is left and
  // turned the user's way - up to the flat top, the turn on its apron (ALTI-TOP, GTRAM) - whatever its surface's chaos
  const stripRoughOf = a => !!(a && a.micro && +a.micro.chaos > 0 && !a.altiport);

  // ---- frames -------------------------------------------------------------
  // The landing/departure frame is the test pilot's: origin td + 450 u so the
  // calibrated xAim (-520) is 70 m short of the touchdown target along the
  // landing direction u = (ux, uz). k = which of the pattern's two targets.
  const mkFrame = (a, sx, sz) => {
    let ux = snap(CORE_MATH.cos(a.hdg)), uz = snap(CORE_MATH.sin(a.hdg));
    if (sx !== undefined) {
      const d = ux * sx + uz * sz;
      if (d < 0) { ux = -ux; uz = -uz; }
    } else { ux = -ux; uz = -uz; }
    const k = (ux * CORE_MATH.cos(a.hdg) + uz * CORE_MATH.sin(a.hdg)) > 0 ? 1 : 0;
    const PT = ap.patOf(a);
    const td = (PT && PT.approaches && PT.approaches[k]) ? PT.approaches[k].td : a.tdz;
    return { ux, uz, ox: td[0] + 450 * ux, oz: td[1] + 450 * uz, k, td: [td[0], td[1]] };
  };
  const HOMEISH = { hdg: Math.PI, tdz: [-845, 0], elev: 0, len: 1100, x: -520, z: 0 };
  // the speed ladder: the sheet's when the flag is on and the stall is measured
  const sheetVAppr = () => { const S = sheetOf(); return S && S.src.Vs0 === 'measured' ? S.Vref : null; };
  const VApprShort = () => sheetVAppr() != null ? 1.20 * sheetOf().Vs0 : A.VApprShort;
  // STOL-PILOT (27 Oct; futureDesigns/STOL-PILOT-2026-10.md): THE SHEET THAT SAYS THE WING CAN. A build whose wing carries
  // a stall-angle device (a slot, a slat, VGs: def.strips[].stol, genStolHeld's own test) AND whose sheet Vs0 - the
  // elevator-held one when the tail cannot fly the slatted stall (G2826) - is under stolRatio (0.92) x the stall the SAME
  // wing would have without its devices (64_gen_build genStolGain). The showcase STOL Cub 0.85 (on); the kit Cub, whose
  // elevator holds 48.6 km/h for a 41.8 stall, 0.99 (off: its tail cannot use the slot, a short-field technique would ask
  // a flare it cannot fly); no device - every validated build - null, never probed. The water is not judged here: the
  // landing and the departure that read it are never planned on the water nor for a float build (planArrival's `water`,
  // the roll's `onWaterNow`: an amphibian flies the water's laws everywhere today), so the record is the wing's alone.
  // THE GAIN RIDES THE SHAKEDOWN (64_gen_build genShakedown -> the sheet's `stolGain`): the page builds that post-idle or
  // in the sheet worker, never at the roll's start; a sheet without it (no shakedown handed: the gates' fly(), a stored
  // shakedown older than this) probes it here once (two probe sims, ~0.1 s)
  let stolV;
  const stolDevice = () => !!(def.strips && def.strips.some(st => st.stol && (st.stol.dAs > 0 || st.stol.sa > 0)));
  const stolSheet = () => {
    if (stolV !== undefined) return stolV;
    stolV = null;
    if (!stolDevice() || typeof genStolGain !== 'function') return stolV;
    const S = sheetOf();
    const G = S && (S.stolGain || genStolGain(def));
    if (!G || !S || S.src.Vs0 !== 'measured' || !(S.Vs0 > 0)) return stolV;
    const ratio = S.Vs0 / G.VsPlain0;
    stolV = { on: ratio <= (A.stolRatio ?? 0.92), ratio: Math.round(ratio * 1000) / 1000, Vs0: Math.round(S.Vs0 * 100) / 100, VsPlain0: Math.round(G.VsPlain0 * 100) / 100 };
    return stolV;
  };
  // STOL-PILOT (the user, 27 Oct): ...AND FLOWN ONLY BY A PILOT WITH THE STOL QUALIFICATION - the expert (the autopilot that
  // flies in the player's place: always the most competent) and a profile carrying it (PILOT_PROFILE_KNOBS `stol`: the bush
  // pilot; not the club pilot, the student, the ham-fist). An unqualified pilot flies a STOL build as any other
  const stolQual = !PRA || !!PRF.stol;
  const gliderQual = !PRA || !!PRF.glider;   // PILOT-UNIFY: the glider rating (the expert's, the bush pilot's)
  const stolOn = () => stolQual && !!(stolSheet() && stolSheet().on);
  // THE FEEL STOP's gate: a taildragger on wheels, the short-field technique, the law asked for
  // PILOT-UNIFY: the feel stop follows the feel arrival (ap.feelFld, planned in planArrival); A.tailStop 'law' turns both off
  // FEEL PROOF FAILED (td_probe 13 Nov 01:08, HOME,tw_ski,HOME: the user's Cub and the archetype cub on 'feel' touched down
  // banked 28 / 25 deg and ground-looped, the roll 90 deg off the strip; on 'law' 0.8 deg, axis 7 deg, both legs clean):
  // the G1936 short law stays the default, 'feel' is asked for by name
  const feelLaw = () => (A.tailStop ?? 'law') === 'feel';
  const feelOn = () => feelLaw() && !!ap.feelFld && !trike && !sim.hydro && !!ap.appr && ap.appr.technique === 'short';
  let vAppr;                                  // G1302: the approach speed, the sheet's once first read
  const ap = {
    phase: 'ROLL', t: 0, hCruise: A.hCruise, VClimb: A.VClimb,
    VCruise: A.VCruise,
    get VAppr() { if (vAppr === undefined) vAppr = sheetVAppr() ?? A.VAppr; return vAppr; },
    set VAppr(v) { vAppr = v; },
    xTurn: A.xTurn, xAim: A.xAim, gs: A.gs,
    targetDir: [-1, 0, 0], trackHold: true, dirX: -1,
    restAlt: null, refAlt: null, altRef: 0, tdInfo: null, dbg: {},
    route: null, xc: false, frame: null, gaN: 0, gaWhy: null,
    report: { verdicts: [], outcome: null, landing: null, phases: [], style: ST.name },
    status: { phase: 'ROLL', label: 'TAKEOFF ROLL', goal: '', conds: [], since: 0 },
    afcs: { lat: 'RWY', vert: 'DE', thr: 'SET', sel: {}, fd: { pitch: 0, bank: 0 } },
    // G202.1: the AP box — the modes as a device the hand can share
    box: { on: false, lat: null, vert: null, thr: null, sel: {}, resume: null },
    nav: null,
    budget: 600, style: ST.name, legs: null, legI: 0, path: null, pathI: 0, plan: null,
    // THE SHEET, PUBLISHED (CLIMATE K3). The header has said since P0.4 that it
    // is "published as ap.sheet for the panel and the planner to come" and it
    // never was - the panel came (the netto variometer reads its polar), so it
    // is published now, lazily, through the same memo the pilot uses.
    get sheet() { return sheetOf(); },
    get stol() { return stolSheet(); },   // STOL-PILOT: the sheet's STOL record (null: no STOL device)
    // G710: THE PLAN, PUBLISHED (the Jolene playtest: "it's unclear to what altitude the autopilot
    // intends to go ... no waypoints on the map"). Written at the end of every update, one object
    // mutated in place (no garbage at 60 Hz): the phase, the legs and the active one, the point flown
    // to and the height asked there (MSL; `hField` over the field's datum altRef, `hGround` over the
    // ground under that point), the vertical speed asked and the TECS limits it is clamped to (the
    // ones the law used this step; the sheet's climbMax / idle sink otherwise), and the filleted air
    // path L1 follows (null on the ground and in the climb-out). The map, the HUD's plan line and
    // the 3-D legs read THIS - nothing re-derives the plan.
    intent: { phase: 'ROLL', legs: null, legI: 0, to: null, x: null, z: null, h: null, hField: null, hGround: null, vs: 0, vsCmd: null,
              vsUp: null, vsDn: null, climbMax: null, sinkIdle: null, path: null, pathI: 0, taxi: null, route: null },
  };
  // G1882: the water take-off law's throttle ceiling, readable (GATE DMGFLOATTO): a getter, never a store per frame -
  // measured, writing a double onto `ap` every update cost the pilot's update 4-8 % on the water
  Object.defineProperty(ap, 'thrCap', { get: () => SV.thrCap });   // (not enumerable: nothing that copies `ap` sees it)
  Object.defineProperty(ap, 'stolQual', { get: () => stolQual });   // STOL-PILOT: the pilot's STOL qualification (not enumerable, as thrCap)
  const say = (code, note) => {
    ap.report.verdicts.push({ t: Math.round(ap.t * 10) / 10, code, note });
  };
  let phaseT = 0;
  // G3077 (TORQUE-RETUNE-66): the water rudders held down through a crosswind run's hump (ROLL, below) - the handle given
  // back to the rule the moment the phase changes; wrUp: raised for good this run (the hull labours)
  let wrHold = false, wrUp = false, wrLanded = false;   // wrLanded: G3329, the blades lowered on this landing run
  const go = (ph) => {
    if (ph !== ap.phase) ap.report.phases.push({ t: Math.round(ap.t * 10) / 10, phase: ph });
    // PATIENCE FROM THE TAKE-OFF (Game, the HOME.2 page legs 13 Nov: list:50 w3>HOME taxied 227 s at w3, then 'gave-up,
    // still in ROLLOUT at t=685 s' 210 m short of its stand - departFrom's route budget had been spent on the ground): the
    // take-off roll gives the route its whole budget again, from now
    if (ph === 'ROLL' && ap.phase !== 'ROLL' && ap.route && ap.budget) ap.budget = Math.max(ap.budget, ap.t + routeBudget(ap.route.from, ap.route.to));
    ap.phase = ph; phaseT = 0;
    if (wrHold) { sim.ctl.wr = null; wrHold = false; }
    if (ph === 'ROLLOUT') wrLanded = false;
    piv = null; bsT = 0; bsN = 0;                // G1938: a pivot belongs to the phase that began it (G3480: and its count)
    { const S_ = ap.afcs.sel; S_.wK = S_.vFloor = S_.toCap = S_.thrFull = S_.flc = S_.thMin = S_.vsMin = S_.vS = null; if (flcOn) { flcOn = false; SV.IthGain = null; SV.pitchK = 1; } }   // G2125: the climb law's selections are the phase's that set them
  };
  const PATS = {};
  const patOpts = { half: (def.params.gen && def.params.gen.span > 0) ? def.params.gen.span / 2 : null };
  // TAXI-HOME (Pilot, 10 Nov; the user: "important to the story: we have taxi to the runway, but not from the runway"):
  // THE ARRIVAL'S OWN STAND. ap.setArriveSite(fieldId, site, plotId) - the page's, before departFrom, cleared (null) on
  // every new route: landed at fieldId and stopped on its strip, the pilot taxis the site's own way out BACKWARD (its
  // join on the strip, then its points, to the stand) and stops there (planTaxiIn, below). `site` is the plane's own
  // plot's (71_player_bases playerPlotSite(...).site) or null for the field's own (siteOf); the field's pattern is then
  // that site's (keyed fieldId|plotId), for the next departure off that stand too. Unset (every gate, every other
  // field): the stop on the strip and the patterns as before, to the bit
  ap.arrive = null;
  ap.setArriveSite = (fieldId, site, plotId) => { ap.arrive = fieldId ? { fieldId, site: site || null, plotId: plotId || null } : null; };
  ap.patOf = a => {
    if (!a) return null;
    const arr = ap.arrive && a.id && a.id === ap.arrive.fieldId && ap.arrive.site ? ap.arrive : null;
    const key = (a.id || 'HOME') + (arr ? '|' + (arr.plotId || 'site') : '');
    if (PATS[key] !== undefined) return PATS[key];
    let P = null;
    try {
      if (typeof sitePattern === 'function')
        P = sitePattern(a, arr ? arr.site : (typeof siteOf === 'function' ? siteOf(a.id) : null), patOpts);   // G710: the way out round the parked aeroplanes, for THIS span
    } catch (e) { P = null; }
    PATS[key] = P;
    return P;
  };
  // P0 (PILOT-ROADMAP): the watchdog's budget is the ROUTE's — 600 s was the
  // circuit's and a 10 km cross-country to A3 (300 s enroute for a cub, a
  // go-around, a second circuit) was "out of patience" at 600 s on the
  // matrix. The distance at the cruise speed, times 1.6 for the wind and the
  // circuit, on top of the circuit's own 600.
  const routeBudget = (from, to) => {
    const d = (from && to && from !== to) ? Math.hypot(to.x - from.x, to.z - from.z) : 0;
    return 600 + 1.6 * d / Math.max(15, ap.VCruise || A.VCruise || 30);
  };
  // G1375 STRIP-SURFACE: the gear this pilot lands on (25_airfield.js stripGear: the build's spec, else the sim's
  // floats) - no destination is planned on a surface it may not use (stripLandable: the circuit, else the fallback)
  const gearK = typeof stripGear === 'function' ? stripGear(def && def.spec && def.spec.gear ? def : sim) : 'wheels';
  ap.gear = gearK;
  // G2450: why `to` is no destination for this aeroplane (a land strip shorter than the sheet's landing run), or null
  const shortOfRun = (from, to) => {
    if (!to || to === from || to.surface === 4 || to.water || !(to.len > 0)) return null;
    const S = sheetOf(), run = S && S.LDGrun;
    return run > to.len ? (to.name || to.id) + ' has ' + Math.round(to.len) + ' m of strip for a ' + Math.round(run) + ' m landing run' + (S.TORun > to.len ? ' (and a ' + Math.round(S.TORun) + ' m take-off)' : '') + ' - not going there' : null;
  };
  const landable = (from, to) => {
    if (typeof stripLandable !== 'function') return to;
    const L = stripLandable(gearK, world && world.aerodromes, from, to);
    if (L.why) say('wrong-surface', L.why);
    return L.to;
  };
  const setRoute0 = (from, to) => {
    ap.route = { from, to };
    ap.xc = from !== to;
    ap.frame = mkFrame(from);
    ap.altRef = from.elev;
    ap.shortFld = false;
    ap.budget = Math.max(ap.budget, routeBudget(from, to));
  };
  ap.setRoute = (from, to) => setRoute0(from, landable(from, to));
  setRoute0(world ? world.aerodromes[0] : HOMEISH, world ? world.aerodromes[0] : HOMEISH);
  let holdN = 0, planN = 0;
  // G771: `opts.atHold` = the pose ap.lineupPose() gave, the aeroplane placed on it (placeAtLineup): DEPART
  // takes THAT direction and goes to STOP / HOLD with no route - the state the taxi ends in - instead of
  // planning afresh (planDeparture's own run test is the uncapped need, which a short strip's hold fails and
  // would send the aeroplane round a U-turn it has already been spared)
  ap.departFrom = (from, to, siteOrTaxiOut, opts) => {
    const site = (siteOrTaxiOut && !Array.isArray(siteOrTaxiOut)) ? siteOrTaxiOut : null;
    ap.site = site;
    ap.atHold = (opts && opts.atHold) || null;
    ap.path = null; ap.pathI = 0; ap.stopAfterLineup = false; ap.taxiIn = false; holdN = 0; planN = 0; ap.pivSpot = null; ap.pivSpotT = null; ap.pivSg = 0; ap.holdBack = false; ap.waySaid = false; ap.valleyHdg = null; ap.valleyChecked = false; ap.climbHold = null; ap.toWaitT = null; ap.flareGuard = null; ap.flareGuardN = 0;
    ap.taxiOut = Array.isArray(siteOrTaxiOut) && siteOrTaxiOut.length ? siteOrTaxiOut
               : (site && site.taxiOut) || null;
    to = landable(from, to);
    ap.route = { from, to };
    ap.xc = from !== to;
    ap.altRef = from.elev;
    ap.shortFld = false;
    ap.trackHold = false;
    ap.legs = null; ap.legI = 0; ap.plan = null;
    // REVIEW C: A NEW DEPARTURE IS A NEW FLIGHT — the balk count, the go-around
    // count and the committed flags of the last leg were carried into it (a
    // multi-hop's second take-off began two balks from ABORT, a second
    // arrival with no go-around left and 'committed' already said)
    rollN = 0; ap.gaN = 0; ap.gaWhy = null; committed = false; committedTO = false;
    ap.budget = Math.max(ap.budget, ap.t + routeBudget(from, to));
    // G2450 EAST-POINT-DEPART: A STRIP SHORTER THAN THE LANDING RUN IS NOT A DESTINATION. The machine sheet's landing run
    // (LDGrun: the touchdown speed's stop) over the strip's length: the Jodel (183 m) and the metal Cessna (249 m) sent to
    // East Point's 150 m went round twice there - the Jodel broke up on the second go-around, the Cessna diverted and
    // overran Tamgas Hill. The pilot says so and does not go (the outcome 'declined'; the player picks another To)
    const tooShort = shortOfRun(from, to);
    if (tooShort) { say('strip-too-short', tooShort); ap.report.outcome = ap.report.outcome || 'declined'; go('STOPPED'); return; }
    go('DEPART');
  };
  // G1945 DEST-TO: THE DESTINATION, CHANGED - like an autopilot's (38b_dest.js says what a flight's To is).
  // The From stays the field the aeroplane left; only the To moves, fitted to the gear (landable). What it
  // does depends on where the flight is:
  //   'kept'    on the ground before the take-off, the climb-out, the go-around, the AP box: the route is
  //             the new one and the arrival is planned from it when the climb hands over (planFromHere; after
  //             a go-around its first leg is re-planned as below)
  //   'replan'  on a leg of the arrival (CROSSWIND .. INBOUND, FINAL): the arrival is planned again FROM HERE
  //             at the next step - the first leg begins ahead on the track, the path filleted from the
  //             aeroplane, so the turn onto it is the path's (no heading step)
  //   'queued'  the landing is committed (FLARE, ROLLOUT, GLIDE) or done (STOPPED): nothing moves - FLARE and
  //             ROLLOUT read the runway they land on - and ap.nextTo holds it for the next departure (the
  //             page chains it from where the aeroplane stops: app.js nextLeg)
  //   'same'    the To it already has; 'none' nothing to go to
  ap.nextTo = null;
  let replanReq = false, replanning = false;
  const DEST_KEPT = ['DEPART', 'TAXI', 'LINEUP', 'STOP', 'HOLD', 'ROLL', 'ABORT', 'LIFTOFF', 'PUTDOWN', 'CLIMB', 'GOAROUND', 'BOX'];
  const DEST_REPLAN = ['CROSSWIND', 'DOWNWIND', 'BASE', 'ENROUTE', 'INBOUND', 'FINAL', 'ROUTE', 'LOITER'];   // G2120: off the drawn route too
  ap.setDest = (to) => {
    if (!to || !ap.route) return 'none';
    const from = ap.route.from;
    to = landable(from, to);
    { const tooShort = shortOfRun(from, to); if (tooShort) { say('strip-too-short', tooShort + ' - keeping ' + (ap.route.to.name || ap.route.to.id)); return 'none'; } }   // G2450
    const ph = ap.phase;
    if (!DEST_KEPT.includes(ph) && !DEST_REPLAN.includes(ph)) { ap.nextTo = to; return 'queued'; }
    ap.nextTo = null;
    if (to === ap.route.to) return 'same';
    // G3611: a drawn route being flown keeps flying - its end ('dest') reads the new To when it gets there
    if (ap.drawn && (ap.drawn.state === 'flying' || ap.drawn.state === 'hold')) {
      ap.route = { from, to }; ap.xc = from !== to;
      ap.budget = Math.max(ap.budget, ap.t + routeBudget(ap._m ? { x: ap._m.x, z: ap._m.z } : (from && from.x != null ? from : null), to));
      say('new-destination', 'the destination is now ' + (to.name || to.id) + ' - after the drawn route');
      return 'kept';
    }
    ap.route = { from, to };
    ap.xc = from !== to;
    ap.budget = Math.max(ap.budget, ap.t + routeBudget(ap._m ? { x: ap._m.x, z: ap._m.z } : (from && from.x != null ? from : null), to));   // the way left, from here
    say('new-destination', 'the destination is now ' + (to.name || to.id) + (DEST_REPLAN.includes(ph) ? ' - re-planning the arrival from here' : ''));
    if (DEST_REPLAN.includes(ph)) { replanReq = true; return 'replan'; }
    if (ph === 'GOAROUND') replanReq = true;   // the go-around climbs out first; its first leg is then re-planned the cross-country way
    return 'kept';
  };

  // G2120 ROUTE-DRAW: THE DRAWN ROUTE (38c_route.js), flown - the user: "can we now draw a trajectory (control points
  // + altitude) for the autopilots?". ap.flyRoute(record) takes a route record and returns where it stands:
  //   'armed'   on the ground, in the take-off or the climb-out, the box: the climb-out hands over to the ROUTE phase
  //             at the circuit's crosswind height instead of planning the arrival
  //   'now'     on a leg of the arrival, on a route, in its hold: the route begins at the next step, from here
  //   'queued'  the landing committed or done: armed for whoever departs next (the page chains it)
  //   'none'    no point to fly; ap.flyRoute(null) leaves a route being flown (the arrival planned from here)
  // ap.drawn is the state, published as ap.intent.route: { route, legs, state: armed | flying | hold | done | left, i,
  // cap[i] (the closest pass at each point: d m, dh m over the asked altitude, t s), hold, perf }. The ROUTE phase flies
  // its legs as the circuit's are flown (filleted at the turn radius - the fly-by - and followed by L1) and the
  // altitude as the profile has it (the gradient from point to point, read 5 s ahead: TECS's height gain is 0.2 /s,
  // so the lead IS the gradient's feed-forward), clamped by TECS's own limits; the end is the record's: 'hold'
  // (LOITER: an orbit through the last point at its altitude), 'home' (the field the flight left, the arrival and its
  // circuit planned from there), 'land' (the nearest strip this gear lands on with room)
  ap.drawn = null;
  let routeGo = false, routePerfV = null;
  const TO_SCREEN_K = 1.2;   // TAKEOFF-SCREEN: the floor under the 15 m screen, x the stall in the flap as set (the POH's 56 KIAS at 10 deg)
  // LIFTOFF-HOLD (the user via A0, 28 Dec, watching the C172 at w9: "it pushes the stick forward after just like 1 meter off ...
  // it bounces back. That's really bad ... if the Cessna lifts, it should hold the stick where it is"; and on the speeds: "on a
  // normal runway the normal numbers are 1.2 to 1.3 times the stall speed ... just take 1.25 for now and don't make it complex.
  // And 1.4 if we see that there is still plenty of runway"; 1.1 only in the STOL technique, the runway too short for the normal
  // one): THE ROTATION SPEED IS A FACTOR OF THE STALL IN THE TAKE-OFF FLAP, chosen once at the roll's start from the run (toPlan
  // below), and the lift-off holds its attitude and climbs - G2125's level run-up in ground effect is gone. Land aeroplanes only.
  // FLYDIY_LIFTOFF=old (node env, or a global) flies the old law, for comparisons only
  const TO_K = { normal: 1.25, plenty: 1.4, stol: 1.1 };
  const TO_STOL_RESV = 0.10;   // the STOL take-off's reserve, a share of its own run (A0 28 Dec; toPlan)
  // THE ONE FIGURE OF THE 80 % EXCEPTION (A0 28 Dec; the user's own 2 Nov "abort rule to 80% runway" is asked of them): a STOL take-off's
  // still-on-the-wheels reject comes at this multiple of its planned run (0.95 of the strip at most), never under the style's 80 %. 0 = the
  // user's 80 % for the STOL take-off too. Normal and long take-offs keep 80 % whatever this says
  const TO_STOL_REJK = 1.05;
  const TO_OBST_CLR = 5;   // the climb-out's clearance over what stands past the strip's end (terrain, trees, houses), m
  const LIFTOFF_OLD = typeof FLYDIY_LIFTOFF === 'string' ? FLYDIY_LIFTOFF === 'old'
                    : (typeof process !== 'undefined' && !!process.env && process.env.FLYDIY_LIFTOFF === 'old');
  ap.routePerf = () => routePerfV || (routePerfV = (typeof routePerf === 'function' ? routePerf(sheetOf(), A, bankLim) : null));
  // a drawn leg's speed: the point's own, inside the aeroplane's Vmin..Vmax; none, the cruise (the leg is flown AND
  // filleted at it - buildAirPath's speedOf)
  const routeVleg = (L) => { const PF = ap.routePerf(); return L.V != null ? Math.max(PF ? PF.Vmin : 0, Math.min(PF ? PF.Vmax : 200, L.V)) : ap.VCruise; };
  ap.flyRoute = (record) => {
    const ph = ap.phase;
    if (record == null) {
      const D = ap.drawn;
      if (!D) return 'none';
      if (D.state === 'flying' || D.state === 'hold') { D.state = 'left'; replanReq = true; say('route-left', 'off the drawn route - planning the arrival from here'); return 'left'; }
      ap.drawn = null; routeGo = false; return 'none';
    }
    const R = typeof routeNormalise === 'function' ? routeNormalise(record) : null;
    if (!R || !R.pts.length) return 'none';
    const legs = routeLegs(R, world);
    ap.drawn = { route: R, legs, state: 'armed', i: 0, n: legs.length, cap: legs.map(() => ({ d: Infinity, dh: null, t: null })), hold: null,
                 perf: ap.routePerf(), name: R.name, end: R.end };
    let len = 0; for (let k = 1; k < R.pts.length; k++) len += Math.hypot(R.pts[k].x - R.pts[k - 1].x, R.pts[k].z - R.pts[k - 1].z);
    ap.budget = Math.max(ap.budget, ap.t + 900 + 2 * len / Math.max(15, ap.VCruise || A.VCruise || 30));
    say('route', 'the drawn route ' + R.name + ': ' + R.pts.length + ' point' + (R.pts.length > 1 ? 's' : '') + ', then ' + R.end);
    if (DEST_REPLAN.includes(ph) && !ap.box.on) { routeGo = true; return 'now'; }
    if (DEST_KEPT.includes(ph)) return 'armed';
    return 'queued';
  };

  // ---- the servos' state lives in SV (39b_servos.js, G1570) -------------------
  let gaT = 0;
  // A9: THE TRIM THE PILOT HELD (41_test_pilot.js, verbatim in intent): the
  // slewed elevator on the settled downwind, time-weighted, published as
  // `report.trimDe` for the bench's trim advisor — the test flight is a real
  // flight on THIS pilot now, so the reading has to come from here
  let trimAcc = { n: 0, de: 0 };
  let thFlare0 = 0, thLift0 = 0, brakeRamp = 0;
  // THE FEEL STOP (the user, 9 Nov - the technique given to the first Cub, written down at last): a taildragger's short-field
  // roll-out flown by feel. A.tailStop 'feel' turns it on (the G1936 law stays the default until it is proven - branch
  // claude/practical-cerf-7fjpwp). The state: the stick and the brake as the hands hold them, the touchdown speed
  let feelS = null;
  // ROTATION AUTHORITY (2026-09-11). holdPitch's integrator is capped at
  // 0.15 for the air; on the ground a high thrust line (a pusher pod 0.6 m
  // above the CG) holds the nose down harder than P + 0.15 can lift it — the
  // user's pusher was asked to rotate at 18 m/s and floated off at 33 after
  // 25 s. While ROLL is asking for rotation and the wheels are down the cap
  // opens to `rotateIMax` (the servo's own de limit is 0.35); it closes
  // again at a rate, never in a step, so liftoff sees no jolt.
  // ...and the integrator WINDS FASTER there (`rotateI`): pitchI is 0.05,
  // 0.0075 rad/s at a 0.15 rad error — a pilot on the ground past Vr pulls
  // until the nose comes up, and unwinds as it does. Off the ground both go
  // back to the air's numbers. (SV.IthMax / SV.IthMaxT / SV.IthGain)
  // G381: the flare's own inner-loop gains (P up, rate damping down) — the
  // cruise loop moved 1 deg in 3 s at idle, which is no flare at all (SV.pitchK / SV.pitchDK)
  let lineHold = false, lineOkT = 0, lineThr = null;   // G2829: the ROLL's line-up hold (a high-thrust taildragger)
  let thRest = null, thrRoll = 0, taxiXT = 0, taxiSRem = 0, tailUpNow = false;
  // G630: AN ANGLE'S RATE IS THE RATE OF A WRAPPED DIFFERENCE. The heading
  // errors live in (-pi, pi]; differenced raw, an error that crosses +-pi
  // (the nose 180 deg from a target nobody refreshed) steps 2 pi in one
  // 1/60 s step, a 377 rad/s spike the 2 s washout then holds for seconds
  // — the downwind's rudder square wave on its +-0.25 stop, measured (now in SV.sense)
  let flatRoll = null;                       // G630.1: the level stretch of a sloped strip the rollout rolls on to
  const wrapPi = servoWrapPi;
  let pendReEng = false;
  let rollS0 = null, rollN = 0, thrRollW = 0, humpStuckT = 0;
  let capsized = false;   // G3328: the aeroplane has been on its back (the report's outcome says so, whatever came before)
  let humpR = 0, humpPk = 0, humpPast = false;   // G790: the hull's resistance / weight on the water run, filtered; its peak; past it
  let climbMode = true, ceilT = 0, ceilingSaid = false;
  // G2125 PILOT-PROFILE: the lift-off's level acceleration done; the height held in it; the climb-out corridor's tops
  // (sampled once a departure, VPROFILE.topAt); the enroute plan's reactive guard engaged / its count
  let liftTh = null, liftSlow = false, rollAirT = 0, stolSpool = 0;   // LIFTOFF-HOLD: the held attitude, the stall guard, ROLL's time off the wheels, the STOL spool-up
  let toAccelDone = false, toHoldH = null, depC = null, vpReact = false, toLowT = 0, flcI = 0, flcTh = null, flcVt = null, flcOn = false, flcSet = false, flcSetT = 0, flcRelax = 0;
  let slopeCaptured = false, finalT0 = 0, committed = false, cardAcc = null;
  let stabT = 0, stabVf = null, stabSf = 0, stabIn = false, stabAbP = null, stabLowT = 0, stabRegT = 1e9, stabSfP = null;   // (SLOPE-POWER: the height off the slope a step ago, the time low and not closing)   // G2460: the stabilised approach's dwell, its filters, past the gate
  let stabPk = 0, stabWhy = null;                              // G2460: this final's longest dwell and its reason (the tolerated, named)
  let starvedSaid = false, glideTo = null, glideHdg = 0;      // G435: the forced landing
  let gliderLD = null, gliderVbg = 0;
  // GLIDER-WATER (A0 via Game, 23 Dec): the mass the card's own speeds (A.VRot, A.VApprShort) and a shakedown's best glide were
  // measured at - a glider's water ballast dumped, the speeds go as sqrt(m / this)
  const mGlide0 = sim.totalM > 0 ? sim.totalM : 0;
  let waterSaid = false, waterOpen = false;   // GLIDER-FIELD: a glider's best L/D measured when the sheet has none (null: not yet)
  let gcirc = null, glideKind = null, unpowT = 0, powerT = 0;   // TOW-LAUNCH: the glider's circuit (GLIDE); the unpowered watch
  // G381: the arc turn in progress, the latched level altitude before the
  // slope, the flare's own integrator / cap / timescale, a three-point flag
  let finalLevel = null;
  let flThr0 = 0, flWI = 0, flDI = 0;   // G3079 (FLOATS-FIX, PERSONA-2 G2462's): the water flare's power - the approach throttle at the flare's start, its integrator; flDI: G2385, its drift integrator
  let flDbg = null;
  let flThPk = 0, flI = 0, flCap = 0, flTau = 3.2, flVsF = 0, tdThree = false, altG = 0, flH0 = 1;   // altG: GTRAM, the altiport's grade at the aim; flH0: STOL-PILOT, the flare's entry height
  // G381.1: the power assist on the approach (see apply)
  let pAsst = 0, flLeft = Infinity;
  // G1936: the forward slip on a short final (FINAL, below) - its amount 0..1, its side, said once
  let slipK = 0, slipSg = 1, slipSaid = false;
  // G3472 (T-P1 SLIP-BETA): the slip's rudder, this airframe's (eased off a sideslip past A.betaSlip); the last time it slipped
  let slipDr = null, slipLastT = -1e9, wlK = 1, wlSaid = false;
  // G3471 (T-P1 BOUNCE): the time off the ground in this hop of the roll-out, and the hop judged a bounce (flown, not rolled)
  let bounceT = 0, bounceOn = false;
  // FLARE-LOST (23 Nov): the time a flare has spent flown off the strip, out of a flare's reach (FLARE, below)
  let flLostT = 0;
  // G3473 (T-P1 PLAN-KEPT): the autopilot given back in the air (ap.reEngage) - the arrival judged from here once
  let reEngAir = false;
  // G1938: THE PIVOT (TAXI / LINEUP, below) - the tightest turn the wheels steer (39_ground_path groundRmin, at the
  // taxi's 0.85 of rudder) and the pivot in progress { hdg, j, thr, t0 }; a trike's nosewheel turns tight enough
  const RgMin = (typeof groundRmin === 'function') ? groundRmin(def, 0.85) : Infinity;
  // G3575 (DC3-2): A FULL-SWIVEL TAILWHEEL (30_solver twSwivel: steered by the rudder until the toe brake breaks it out)
  // is turned the way its crews turn it - ON THE SPOT, the inside brake (pivotFly): off the stand when the way out leaves
  // the nose well aside, and at a taxi corner tighter than the wheels steer (below). Every other aeroplane: none of it
  // G3800 (TAILWHEELS): the LOCKABLE tailwheel (params.twMode 2, the DC-3's - G3575's full swivel, which it replaced) is
  // that aeroplane now: unlocked to taxi (a free castor, steered by the brakes - 39b groundSteer), locked for the runway
  const SWIV = !!(def && def.params && def.params.twMode === 2) && !trike;
  const TWLK = SWIV;
  let piv = null, pivSaid = false, pivN = 0;
  // G3480 (DC-3 TAXI): the time the wheels have not held the route's turn, the turns on the spot it took, said once
  let bsT = 0, bsN = 0, bsSaid = false;
  // G2450: the room a turn on the spot asks from a strip's end - the half-span + 1.5 m (the wing sweeps round the CG),
  // 6 m at least (the tail's swing behind the mains)
  const pivRoom = () => Math.max(6, ((def.params.gen && def.params.gen.span > 0) ? def.params.gen.span / 2 : 5) + 1.5);
  // PILOT-REDS (22 Dec, GATE TAKEOFF 'turn-around (cub, East Point): never off the strip'): A TAILDRAGGER'S TURN AT THE END,
  // CENTRED ON THE STRIP. Its pivot is about the inside wheel (G1938: the inside brake locked), so the CG walks one track
  // toward the inside of the turn - the user's Cub (track 1.78 m) stopped on East Point's centreline 5.7 m from the closed
  // end, turned left and rolled from 1.9 m off it, on the gravel apron a43 that laps the 6 m strip's left flank there
  // (7.5 s off the strip's surface before the roll). The pilot sets the turn up as one does: the way round chosen first -
  // toward the side whose ground at the swing's end (1-2 half-tracks out) is the strip's own, then the side clearer of solid
  // things, else the shorter way - and the turn's spot moved a half-track to the other side, so the swing runs from one
  // half-track off the centreline to the other (0.89 m each side for the Cub) and the wheels stay inside the middle 3.6 m
  const halfTr = (() => {
    const R = def && def.refs, N = def && def.nodes;
    if (!R || !R.mains || !R.mains.length || !N) return 0;
    let lo = Infinity, hi = -Infinity;
    for (const i of R.mains) if (N[i]) { lo = Math.min(lo, N[i].p[2]); hi = Math.max(hi, N[i].p[2]); }
    return hi > lo ? (hi - lo) / 2 : 0;
  })();
  // the way round (+1 left, pivotFly's piv.sg) for a turn about the spot L (world x, z), the nose `nose`, toward `hdgT`
  const pivSide = (L, nose, from, hdgT) => {
    const lf = [-nose[1], nose[0]], own = surfNow(from && from.surface);
    const ownAt = sg => {
      if (!(world && typeof world.surface === 'function') || !(from && from.surface != null)) return 0;
      let n = 0;
      for (const k of [1, 1.5, 2]) if (world.surface(L[0] + lf[0] * sg * halfTr * k, L[1] + lf[1] * sg * halfTr * k) === own) n++;
      return n;
    };
    const a = ownAt(1), b = ownAt(-1);
    if (a !== b) return a > b ? 1 : -1;
    const sa = solidAt(L[0] + lf[0] * 3, L[1] + lf[1] * 3), sb = solidAt(L[0] - lf[0] * 3, L[1] - lf[1] * 3);
    if (Math.min(sa, sb) < 30 && Math.abs(sa - sb) > 0.5) return sa > sb ? 1 : -1;
    return wrapPi(hdgT - Math.atan2(nose[1], nose[0])) >= 0 ? 1 : -1;
  };
  // G1943: THE HUMAN IN THE LOOP (a profile's skill; the expert never enters it) - the reaction's delay line on the
  // stick and pedals, the ham-fist's disturbance (an Ornstein-Uhlenbeck sequence, 0.3 s, from a fixed seed: every
  // flight of a profile is the same flight, the gates stay deterministic)
  // (G2085: opts.seed - the same person on another day: the hand's sequence from another seed; 1935 when unset)
  const HUM = PRA ? { n: 0, buf: null, i: 0, x: [0, 0, 0], y: [0, 0, 0], ref: null, seed: Number.isFinite(opts.seed) ? opts.seed | 0 : 1935 } : null;
  if (PRA) SV.slewK = PRF.smooth;
  // RETRACT-1 (RETRACT-STUDY §3.1, §3.6): THE GEAR HANDLE - only on a retractable build (def.params.retract); nothing
  // below runs on any other. gearArm: the gear went up since the last approach (the next want-down is a new approach);
  // gearForgot: this approach's person forgot it (PRF.gearForget, a hash of the seed and the approach's number)
  const GEAR = !!(def.params && def.params.retract) && typeof sim.gear === 'function' && !!sim.gear();
  let gearArm = false, gearForgot = false, gearAppr = 0, gearWait = 0, gearEmSaid = false;   // (the gear starts down: an approach begins once it has been up)
  const gearDice = k => pilotGearDice(Number.isFinite(opts.seed) ? opts.seed | 0 : 1935, k);
  // SEAPLANES-LAND (A0 7 Nov: "an official plane capsizing on the autopilot's own water landing counts as a real
  // break"): AN AMPHIBIAN'S "DOWN" IS THE SURFACE'S. On a hull with a retracting tricycle (61_gen_frame's parts.amph) the
  // wheels the pilot wants down are wanted UP over water: in the air, the destination's surface (an aerodrome record's
  // water lane: surface 4 / water, stripAllows' own test); on the surface, the one under the aeroplane (the world's
  // water over its terrain). Every other build - a fixed gear, a land retract - is untouched (AMPHG false)
  const AMPHG = GEAR && !!(def.parts && def.parts.amph);
  const SKISEL = !!(def.parts && def.parts.ski && def.parts.ski.kind === 'retract' && sim.ctl && 'ski' in sim.ctl);
  // SKI-HOLD 5: deep snow under (x, z) - a GROUND_SOFT row that bulldozes (powder, wet): HOLD takes no backtrack there
  const deepAt = (x, z) => { if (typeof GROUND_SOFT === 'undefined' || !world || typeof world.surface !== 'function') return false;
    const r = GROUND_SOFT[world.surface(x, z)]; return !!(r && r.bull); };   // SKIS-PC6: a hydraulic wheel-ski
  // WS-247 REOPENED (the user 15 Dec: "the skis were also never retracting or extending"): the selector last WRITTEN by this
  // pilot - it writes ctl.ski only when its own choice changes (or nobody has chosen: a reset left null), so the player's
  // press under the autopilot (app.js skiKeyUnderAP, the key and the cockpit's selector) holds until the pilot's next decision
  let skiSet;
  // GEAR-LEVER: an amphibian on FLOATS (the take-off from the water waits for the wheels up; the hull amphibian keeps its
  // validated run)
  const AMPHF_TO = AMPHG && !!(def.spec && def.spec.gear && def.spec.gear.type === 'floats');
  // (no destination - a glide with nowhere picked: null, and the surface under the aeroplane decides)
  const gearWetDest = () => { const to = ap.route && ap.route.to; return to ? !!(to.surface === 4 || to.water || to.kind === 'water') : null; };
  const gearWetUnder = (x, z) => { try { return typeof world.waterH === 'function' && typeof world.terrainH === 'function' && world.waterH(x, z) > world.terrainH(x, z) + 0.2; } catch (e) { return false; } };
  ap.profile = PRF.name;   // G2085: who flies (the page's evidence, the gates): the profile's name, 'expert' for none
  const humRand = () => { HUM.seed = (HUM.seed + 0x6D2B79F5) | 0; let t = HUM.seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  // G2085 (PILOT-PERSONA): THE PERSON'S GAIN (McRuer's crossover model: a human in a loop sets their own gain so the
  // loop stays stable with their delay - a slow pilot is a LOOSE pilot, not an oscillating one). MEASURED FIRST: the
  // bare delay line drove the Jodel into a ground loop at 0.15 s (the heading +-25 deg, every club / student take-off
  // rejected) and the Cub's ailerons into a 1.5 Hz limit cycle on the club's downwind (90 reversals / min, the expert
  // 0.6). The person's command is the servo's HELD part (its 1 s average: the trim, the steady bank) plus `gain` x the
  // rest, delayed: steady tracking is the servo's, the quick corrections are the person's. `gain` null: from the delay,
  // 1 / (1 + reaction / 0.15 s) (the Cub club's pitch scan, 0.25 s: 0.5 cycled at 59 / min, 0.4 at 8, 0.3 at 3); a
  // number: the person's own (> 1 over-controls - the design's §4.3).
  // ON THE WHEELS: THE FEET ARE QUICK - the delay 0.10 s at most and the gain whole (the ground steer is the tightest
  // loop the pilot flies): 0.15 s at full gain ground-looped the Jodel, and the eased gain at 0.15 s let the Cub's
  // roll-out swing 37-62 deg; 0.10 s whole: the Jodel's roll 2.5 deg, the Cub's roll-out 0.9 deg
  const HUM_TG = 0.15, HUM_REF = 1.0, HUM_GCAP = 0.10, HUM_HOLD = 3.0;   // HUM_HOLD: G2463 (deDem, below)
  // THE FLARE IS THE PERSON'S QUICKEST MOMENT: a planned manoeuvre flown with full attention - their delay there is the
  // wheels' (0.10 s at most) and their gain whole (McRuer's easing is the error-correcting loop's). MEASURED over four
  // seeds (pilot_persona --seeds): eased in the flare the pull came out at a fraction (the Wipline C172's water landing
  // 2.99 m/s club / 3.42 student); whole at the full delay it cycled (the C172 ham-fist -5 -> +9 -> -8 deg pitch in
  // the flare, 3.69 m/s; the students 2.5-4.4 m/s on three aeroplanes); half the delay eased to 1 / (1 + rx / 0.4)
  // left the Jodel student's balloon-and-drop (2.6-2.9); the wheels' delay whole: the Jodel student 0.93-1.24, the
  // ham-fists 1.09-1.99 on every seed. The person still flares LATE (flareK) with their own hands (smooth, hamFist)
  const humGain = (rx, onG) => (onG > 0 || ap.phase === 'FLARE') ? 1 : PRF.gain != null ? PRF.gain : 1 / (1 + rx / HUM_TG);
  // G3077 (TORQUE-RETUNE-66): A PERSON TRIMS THE BALL AS SLOWLY AS THEY FLY. ENGINE-TORQUE's slip trim (39b rollTo: the slip's
  // integral, betaI 0.6 /s) is the expert's; behind a person's delay it closed a loop of its own - the student's final on the
  // Cub archetype weaved bank +-22 deg, heading +-35 deg on a 6 s cycle (the honest solver, DMG-DAMP G1885: no rigid-yaw
  // damper; with defDampMean it landed) and went round 'off the centreline by 15 m' (GATE PILOTMATRIX cub:HOME:calm:student
  // gave-up; betaI 0: landed 0.4 m off). The person's trim runs at their own grip (humGain in the air: the student's 0.30 ->
  // betaI 0.18: landed 0.0 m off, seed 1 0.7 m); the expert's is whole (bit-identical)
  if (PRA) SV.betaIK = humGain(PRF.reaction, 0);
  // G2463 (PERSONA-2): WHAT THE ELEVATOR'S STOP IS JUDGED ON - the machine's own adaptations (G975's landing flap
  // 'the elevator cannot hold it', G399.7's Vref raised 'the elevator cannot hold this speed') read the elevator to
  // find the AEROPLANE's authority. Under a person they read the person's HAND: the ham-fist's wander (0.05 rms) on
  // the Wipline C172's approach trim crossed 0.30 again and again, the flap came in 1.00 -> 0.25 in six steps and Vref
  // was raised - a flapless final 6-7 m/s fast, four seeds of four, the touchdowns 3.0-4.6 m/s. The servo's raw demand
  // was no better (it answers the hand's pitch: the flap still came in on every seed). A person is judged on the
  // demand's HELD part (deDem: the command before the person's delay, gain and hand, over HUM_HOLD - the trim the
  // aeroplane asks, not the hand's swing; over HUM_REF's 1 s the ham-fist's flap still came in on one seed of four and
  // the climb-out's speed was raised on three); the expert on the elevator, as before
  let deDem = null, thShortH = 0;
  const deHeld = () => PRA ? (deDem ?? SV.aDe) : SV.aDe;
  // G3307 (AP-ADAPT, the user 18 Oct: the autopilot "can't keep it straight" on Rufus B - under a person, 19 Oct): THE
  // LIFT-OFF IS FLOWN WITH FULL ATTENTION, as the wheels and the flare are. In the air a person flies the whole delay
  // (the student 0.35 s) at an eased gain about the command's 1 s running mean: ~70 % of every surface a 1 s lag plus the
  // delay, -82 deg of phase at the 4.5 s period the expert's heading / roll loops never had. Every build weaved right
  // after the lift-off under the student and the ham-fist - the heading 15-19 deg, the bank 7-12 deg, at 1-30 m (Rufus B
  // and the Cub alike; the expert 6-10). Through LIFTOFF, and CLIMB while under 30 m and 12 s after the lift-off, the
  // person flies the wheels' delay (HUM_GCAP) at the whole gain; out of it, both blend back to the person's own over 3 s.
  // The person's hands (slewK), over-rotation, wander and decisions are untouched; the expert never comes here.
  // The delay through the window and its blend reads a RING of the person's commands (written every step) at the
  // window's own delay, so neither the lift-off nor the blend restarts the delay line (a restart is a kick); the line
  // restarts at the next touch as it always did. `globalThis.FLYDIY_HUM_LIFT === 'B'` (a measurement's, not a setting):
  // the delay kept whole and the running mean's 1 s shortened to 0.3 s instead (the comparison, G3307's READY)
  const HUM_LIFT_AGL = 30, HUM_LIFT_S = 12, HUM_LIFT_BLEND = 3;
  const humanise = (dt, onG, agl) => {
    const c = sim.ctl;   // (the update's own `c` is not in scope here)
    if (onG > 0) { HUM.liftT = null; HUM.liftOut = null; }
    else if (ap.phase === 'LIFTOFF' && HUM.liftT == null) HUM.liftT = ap.t;
    const liftWin = onG === 0 && HUM.liftT != null && HUM.liftOut == null &&
                    (ap.phase === 'LIFTOFF' || (ap.phase === 'CLIMB' && agl < HUM_LIFT_AGL && ap.t - HUM.liftT < HUM_LIFT_S));
    if (!liftWin && onG === 0 && HUM.liftT != null && HUM.liftOut == null) HUM.liftOut = ap.t;
    const att = liftWin ? 1 : (HUM.liftOut != null ? Math.max(0, 1 - (ap.t - HUM.liftOut) / HUM_LIFT_BLEND) : 0);
    const modeB = typeof globalThis !== 'undefined' && globalThis.FLYDIY_HUM_LIFT === 'B';
    deDem = deDem == null ? c.de : deDem + (c.de - deDem) * Math.min(1, dt / HUM_HOLD);
    // ON THE WHEELS THE DELAY IS SHORT (G1943: the student's 0.45 s inside the ground steer swerved the stock build 31
    // deg on the roll, a rejected take-off every time; G2085: 0.15 s still ground-looped the Jodel) - a person on the
    // roll watches the centreline and the feet are quick; in the air the delay is whole
    // G2461 (PERSONA-2): ON THE WATER THERE IS NO DELAY. With ENGINE-TORQUE's standing rudder (G2080: the swirl at full
    // power held on the step) the wheels' 0.10 s inside the water run's steer water-looped the Wipline C172's student
    // at 10 m/s (the heading +-40 deg, the bank to 172 deg: capsized, 'rejected' at 22 s) and held the club on the hump
    // (880 m at 8.3 m/s, rejected) on every seed - the base tree's own, before any PERSONA-2 change. Measured (seed 1,
    // the take-off group's rudder reversals / min): 0.05 s lifted every person off once but dithered the rudder (bush
    // 286, ham-fist 391); none: student 19, club 6, bush 6, ham-fist 147 (his hand) - the person's gain, hands and
    // unsteadiness still fly the water, their delay does not
    let rx = (!!sim.hydro && onG > 0) ? 0 : (onG > 0 || ap.phase === 'FLARE') ? Math.min(PRF.reaction, HUM_GCAP) : PRF.reaction;
    let g = humGain(rx, onG), hRef = HUM_REF;
    if (att > 0) {   // G3307: the lift-off's attention, blended
      if (modeB) hRef = HUM_REF + (0.3 - HUM_REF) * att;
      else { rx = rx + (Math.min(PRF.reaction, HUM_GCAP) - rx) * att; g = g + (1 - g) * att; }
    }
    // G3323 (2) (the Pilot coordinator's floats-person, the same guard): while the person's gain is whole the held part
    // (HUM.ref) follows the command, so the first eased step after a whole spell (the wheels, the flare, the lift-off's
    // window) starts from the command, not from a stale one
    if (g === 1 && HUM.ref) { HUM.ref[0] = c.de; HUM.ref[1] = c.da; HUM.ref[2] = c.dr; }
    if (g !== 1) {
      const a = Math.min(1, dt / hRef);
      if (!HUM.ref) HUM.ref = [c.de, c.da, c.dr];
      const R = HUM.ref;
      R[0] += (c.de - R[0]) * a; R[1] += (c.da - R[1]) * a; R[2] += (c.dr - R[2]) * a;
      c.de = R[0] + g * (c.de - R[0]); c.da = R[1] + g * (c.da - R[1]); c.dr = R[2] + g * (c.dr - R[2]);
    }
    if (PRF.hamFist > 0) {
      // G2085: A HAND, NOT A BUZZ - the disturbance band-limited the way an arm is: an Ornstein-Uhlenbeck wander (0.5 s)
      // through the hand's own lag (0.12 s), rms-normalised; the first cut (0.3 s, unfiltered) read 400+ reversals /
      // min on the ham-fist - a vibration, not a coarse hand
      const a = Math.min(1, dt / 0.5), sq = Math.sqrt(2 * a), b = Math.min(1, dt / 0.12);
      for (let k = 0; k < 3; k++) {
        const w = Math.sqrt(-2 * Math.log(Math.max(1e-12, humRand()))) * CORE_MATH.cos(2 * Math.PI * humRand());
        HUM.x[k] += -a * HUM.x[k] + sq * w;
        HUM.y[k] += (HUM.x[k] - HUM.y[k]) * b;
      }
      // G2465 (PERSONA-2): THE LANDING IS THE PERSON'S STEADIEST MOMENT TOO (the delay and the gain are already the
      // wheels' there, G2085) - the hand's wander halved in the flare and the roll-out: whole, the ham-fist's water
      // flares met the surface at 2.48, 2.91 and 3.32 m/s (the Wipline C172, three seeds of four, a skip on each; the
      // 2.91 off a final the stabilised-approach rule had passed); halved in the flare: 0.72-1.55 on the four. The
      // roll-out: below (G2466)
      // G3077 (TORQUE-RETUNE-66): ...AND ON THE WATER, THE HULL WET - a planing hull at the hump is flown with the same attention as
      // a flare. Whole, the student's hand (with their slower hands, smooth 0.7) water-looped the Wipline C172 on the step on one
      // seed of four (seed 1: the bank 12.7 -> -58 -> -142 deg at 15-17 m/s, 'rejected-takeoff' - pilot_persona's one FINDING;
      // with the pre-G1885 damper, or the propeller's effects off, it flew); halved: the student and the ham-fist off the water
      // once on all four seeds
      const K = PRF.hamFist * 1.12 * ((ap.phase === 'FLARE' || ap.phase === 'ROLLOUT' || (sim.hydro && onG > 0)) ? 0.5 : 1);   // the lag's rms loss (sqrt(1 + 0.12 / 0.5)) given back
      // G2466 (PERSONA-2): A STICK HELD AGAINST ITS STOP IS NOT WANDERED - the taildragger's roll-out holds the stick
      // full back (0.35, the stop) and the ham-fist's wander there worked the tailwheel's load: the Cub's roll-out swung
      // to 28.9 deg at 0.3 Hz, the rudder on +-0.9 (GATE PILOTMATRIX's cub:HOME:calm:hamfist, baseline 2.8; the base tree
      // 52.3). Measured (seed 1935, the roll-out's worst heading): no rudder hand on the wheels 33.1; the slew whole
      // 32.9; no elevator hand on the wheels 6.5; THE STOP HOLDS THE STICK 7.5 (seed 1: 3.1); and the hand halved
      // through the roll-out (G2465) the Cub 5.0 / 3.1, the Jodel 3.3, the C172 3.9
      const deStop = (sim.hydro && onG > 0) ? (A.deWater ?? 0.70) : 0.35;
      if (c.de < deStop - 1e-3) c.de += K * HUM.y[0];
      c.da += K * HUM.y[1]; c.dr += K * HUM.y[2];
    }
    const drNow = c.dr;
    const N = Math.round(rx / Math.max(1e-3, dt));
    // G3307: the ring of the person's commands, every step (the lift-off's delay line)
    if (!HUM.ring) {
      HUM.rs = Math.round(Math.max(PRF.reaction, HUM_GCAP) / Math.max(1e-3, dt)) + 2; HUM.ring = new Float64Array(3 * HUM.rs); HUM.rw = 0;
      for (let k = 0; k < HUM.rs; k++) { HUM.ring[3 * k] = c.de; HUM.ring[3 * k + 1] = c.da; HUM.ring[3 * k + 2] = c.dr; }
    }
    const RG = HUM.ring, RS = HUM.rs, wNow = HUM.rw;
    RG[3 * wNow] = c.de; RG[3 * wNow + 1] = c.da; RG[3 * wNow + 2] = c.dr; HUM.rw = (wNow + 1) % RS;
    if (onG === 0 && HUM.liftT != null && !modeB) {
      // in the air after a lift-off: the ring at this step's delay (continuous through the window and the blend; past
      // the blend the same N steps the line held), and the line itself restarts at the next touch
      const r = (wNow - Math.min(N, RS - 1) + RS) % RS;
      c.de = RG[3 * r]; c.da = RG[3 * r + 1]; c.dr = RG[3 * r + 2];
      HUM.n = -1;
    } else if (N > 0) {
      if (!HUM.buf || HUM.n !== N) { HUM.n = N; HUM.buf = new Float64Array(3 * (N + 1)); for (let k = 0; k <= N; k++) { HUM.buf[3 * k] = c.de; HUM.buf[3 * k + 1] = c.da; HUM.buf[3 * k + 2] = c.dr; } HUM.i = 0; }
      const B = HUM.buf, w = HUM.i, r = (w + 1) % (N + 1);
      B[3 * w] = c.de; B[3 * w + 1] = c.da; B[3 * w + 2] = c.dr;
      c.de = B[3 * r]; c.da = B[3 * r + 1]; c.dr = B[3 * r + 2];
      HUM.i = r;
    }
    // G2464 (PERSONA-2): ON THE WHEELS THE FEET ARE NOT DELAYED - the rudder (and the steer it drives) is the one axis
    // the delay line does not hold there. The wheels' 0.10 s (G2085) left the roll-out rudder dithering under every
    // person (the club's landing group 60-70 reversals / min on the Cub, 110-120 on the Jodel at a 2.5 deg swing) and,
    // with ENGINE-TORQUE's ground trim in the loop, the Cub's roll-out ground-looped on the base tree (the student 64
    // deg off its heading and 11 m off the centreline, the ham-fist 52 deg). Measured (seed 1935, the landing group's
    // rudder / the roll-out's worst heading): 0.05 s for every axis - the Cub club 44, the Jodel 114 (no better); the
    // gain eased to 0.7 - the Cub's roll-out 40 deg; a pedal backlash of 0.015 - the Cub 24 deg; the feet undelayed -
    // the Cub club 8 / 0.6 deg, the Jodel club 30 / 4.2 deg, the Cub student 16 / 1.5 deg, the Cub ham-fist 50 / 22 deg
    // (from 52 deg). The stick keeps the person's delay on the wheels (the rotation, the hold-off's touch)
    if (onG > 0) c.dr = drNow;
  };
  let gearH = null, onGT = 0;             // P0.8: the CG's rest height above the terrain; the contact's duration
  // P0.5 (PILOT-ROADMAP §6.3 rule 1): TECS's own state — the throttle and the
  // balance integrators, the filtered rates, the speed weight
  // P0.6 (PILOT-ROADMAP §6.3 rules 1 and 3): THE PATH — the circuit as one
  // filleted geometry planned once, followed by one lateral law (L1) with
  // the arc's curvature fed forward; `path: false` keeps the pursuit + arc
  let holdOutLate = false;   // G2450 (ENROUTE's escape, below)
  let airPath = null, airPathI = 0, pathDbg = null, heldOut = false, pathFrom = null, escapeHdg = null, escapeCircle = false, terrainTurnSaid = false, tightSaid = false, vxHeld = false, vxSaid = false, lvCap = false;
  let tIthr = 0, tIpit = 0, tHdot = 0, tWk = 1, tOn = false, tecsDbg = null;
  // G399.7: the speed the ELEVATOR can hold — raised while it sits on its nose-up stop
  let tDeSatT = 0, tVAdapt = 0, tVAdaptSaid = false, tVOkT = 0;   // tVOkT: G3081, the time the elevator has had margin (floats)
  let tPinT = 0, tPinSaid = false;   // SLOPE-POWER (22 Nov): the time the final's elevator has sat on its stop under the attitude it asks
  // G2500 (CESSNA-VREF): the speed the elevator was found to hold kept past a go-around (ap.vHeld), re-seeded on the
  // next final (heldSeed); the landing that speed makes judged once a final (heldJudged: 'normal' -> 'short' -> refused)
  let heldSeed = false, heldJudged = null, heldTail = null;
  // G975: the landing flap the ELEVATOR can hold (FINAL, below) - a cap that only comes down, kept for the flight
  let fLandCap = 1, fCapT = 0, deF = 0, xwFlap = false;   // xwFlap: G2816, this approach's crosswind flap cap
  let abortV0 = null, abortS0 = null, committedTO = false;
  ap.reEngage = (o) => {
    pendReEng = true; reEngAir = true;
    if (o && typeof o.phase === 'string' && o.phase !== ap.phase) go(o.phase);
  };
  ap.taxiFF = taxiFF;
  Object.defineProperty(ap, 'sheet', { get: sheetOf, enumerable: false });
  ap.useSheet = ap.useTecs = ap.usePath = true;   // G399.7: no longer optional; kept for the trace tool's summary

  // ---- THE AP BOX (G202.1): the modes as a device -------------------------
  // engage({lat, vert, thr}, sel): a mode per axis (undefined = keep, null =
  // release that axis to the hand); the phase machine steps aside while the
  // box is on and the hand keeps whatever axis has no mode. select(sel)
  // moves the targets. disengage(resume) hands back to the pilot, which
  // re-latches its filters from the live state and resumes at `resume` (a
  // phase name) or where the aeroplane is ('auto': ROLLOUT on the wheels,
  // CLIMB in the air, which plans a circuit home). setNav(nav) gives the NAV
  // mode a navigator (38_nav.js) to follow. Targets: hdg (rad, the world's
  // atan2 angle), alt (m, absolute), vs (m/s), ias (m/s), trk ([x, z]),
  // pitch (rad), thr (0..1), gs (the slope, LOC + GS on the landing frame).
  ap.engage = (modes, sel) => {
    const B = ap.box;
    modes = modes || {};
    for (const k of ['lat', 'vert', 'thr']) if (modes[k] !== undefined) B[k] = modes[k];
    if (sel) Object.assign(B.sel, sel);
    if (!B.on) { B.on = true; B.resume = null; pendReEng = true; go('BOX'); }
    return ap;
  };
  ap.select = (sel) => { if (sel) Object.assign(ap.box.sel, sel); return ap; };
  ap.disengage = (resume) => {
    const B = ap.box;
    if (!B.on) return ap;
    B.on = false; B.lat = B.vert = B.thr = null; B.resume = resume || 'auto';
    pendReEng = true;
    return ap;
  };
  ap.setNav = (nav) => { ap.nav = nav || null; return ap; };
  // THE ONE READOUT for a panel (the PFD/MFD to come): what the last update
  // measured, the modes and targets engaged, the flight director, the
  // navigator's readouts. SI; PILOT_UNITS converts.
  ap.instruments = () => Object.assign({}, ap._m || {}, {
    phase: ap.phase, box: ap.box.on,
    modes: { lat: ap.afcs.lat, vert: ap.afcs.vert, thr: ap.afcs.thr },
    sel: Object.assign({}, ap.afcs.sel), fd: ap.afcs.fd,
    nav: ap.nav ? ap.nav.last : null,
  });

  // ---- the test card (41_test_pilot.js, verbatim) ----------------------------
  ap.setCard = (card) => {
    if (!card || (!isFinite(card.alt) && !isFinite(card.V))) return;
    const c = { alt: null, V: null, altCmd: null, VCmd: null, altFlown: null, VFlown: null };
    if (isFinite(card.alt) && card.alt > 0) {
      c.alt = card.alt;
      c.altCmd = clamp(card.alt, A.hSafe + 20, 2500);
      if (c.altCmd !== card.alt)
        say('card-clamped', 'altitude ' + Math.round(card.alt) + ' m asked, ' +
            Math.round(c.altCmd) + ' m flown — the pilot sets the floor and the ceiling');
      ap.hCruise = c.altCmd;
      hPatDone = true;   // G3914: an asked height is flown as asked, whatever it equals
      ap.budget = Math.max(ap.budget, 300 + c.altCmd * 1.5);
    }
    if (isFinite(card.V) && card.V > 0) {
      c.V = card.V;
      c.VCmd = clamp(card.V, A.VAppr || 15, 120);
      if (c.VCmd !== card.V)
        say('card-clamped', 'speed ' + card.V.toFixed(1) + ' m/s asked, ' +
            c.VCmd.toFixed(1) + ' m/s flown (' + Math.round(c.VCmd * 3.6) +
            ' km/h) — not slower than the approach, not absurd');
      ap.VCruise = c.VCmd;
    }
    ap.report.card = c;
    cardAcc = { n: 0, alt: 0, V: 0, saidV: false };
  };

  // ---- geometry -----------------------------------------------------------------
  const VTurn = A.VTurn || 0.5 * (A.VCruise + A.VAppr);
  // G1936 (PILOT-ONE): A SHORT FIELD IS FLOWN SLOW FROM THE BASE LEG. The base was flown at VTurn (the cub: 27.5 m/s)
  // and the final asked 1.2 Vs0 (19.2) on East Point's 6 deg slope: the energy came off as speed on the slope, never
  // as drag (25.4 m/s at the flare). A pilot slows on the base to 1.25 Vref with the first stage of flap
  const VTurnLeg = () => P3_ ? Math.min(VTurn, 1.15 * ap.VAppr) : ap.shortFld ? Math.min(VTurn, 1.25 * ap.VAppr) : VTurn;
  // G3914 (PILOT-1 P2): THE PATTERN SPEED. The downwind was flown at the cruise (the Cub 31 m/s for a 21 m/s final, Rufus 33 for 19):
  // 1.3 Vref, never under the climb speed, never over the cruise - at it before the base turn (FAA-H-8083-3 ch. 9: the base about
  // 1.4 Vs0, which is VTurnLeg's 1.15 Vref)
  const VPatLeg = () => clamp(Math.max(1.3 * ap.VAppr, ap.VClimb || 0), 0, ap.VCruise);
  const bankLim = PRA
    ? clamp(Math.min((A.bankLim ?? 0.30) * ST.bank * PRF.bankK, PRF.comfortG ? Math.acos(1 / Math.max(1.02, PRF.comfortG)) : 9), 0.12, 0.55)
    : clamp((A.bankLim ?? 0.30) * ST.bank, 0.15, 0.55);
  const Rturn = VTurn * VTurn / (9.81 * Math.tan(bankLim));
  const lookC = A.lookCruise ?? 150, lookA = A.lookAppr ?? 100;
  // REDS 9 Dec (GATE ENGCONFIG 5, the quad): THE L1 PERIOD KEEPS CLEAR OF THE BANK'S OWN TIME. pathFollow's L1 law closes
  // with a period of pi sqrt2 L1 / V (Park), 17.8 s at the fleet's 4 s of ground speed - fine while the bank reverses
  // well inside it. The quad (four engines out on the wing, bankSlew 0.13 = 0.05 wRoll) needs 2 bankLim / bankSlew =
  // 6.15 s to reverse its bank: 2.9 of them a period, and it S-turned +-40 deg at the bank limit for the whole downwind
  // (L1 5-8 s levelled it at t+24-29 s, so did bankSlew x2). The period is held to at least 3.5 reversals: every file
  // in builds/ and tools/fixtures/ reverses in 5.06 s or less (the STOL C172 4.55) and keeps 4.0 exactly; the sesqui as
  // the game JOINS it takes 5.37 s, so 4.23 (20 Dec: w2 > w2 in calm and 8 kt, flown the same within noise). tau reads the
  // CARD's A.bankLim, not the flown bankLim (x ST.bank, PRF.bankK) - on purpose: conservative, and the fleet stays bit for
  // bit (an Expert's ST.bank would push a slow-rolling card past 4.0). Not the inner loop either: bankSlew 0.13 IS the
  // quad's roll inertia (* Pilot's review 9 Dec)
  const l1T = Math.max(4.0, 3.5 * (2 * (A.bankLim ?? 0.30) / (A.bankSlew ?? 0.18)) / (Math.PI * Math.SQRT2));
  const windAt = (a, h) => {
    if (!world || !world.wind) return [0, 0];
    const wv = world.wind(a.x, (a.elev || 0) + (h || 30), a.z, ap.t);
    return [wv[0], wv[2]];
  };
  // P1.A (PILOT-ROADMAP §4): THE RUNWAY MODEL — the strip and what stands
  // past its ends (25_airfield.js siteRunwayModel), read once per aerodrome
  // and kept; null where the core has no world to read
  const siteModels = {};
  const siteModelOf = (a) => {
    if (!a || typeof siteRunwayModel !== 'function' || !world || typeof world.terrainH !== 'function') return null;
    const k = a.id || (a.x + ',' + a.z);
    // G2125 PILOT-PROFILE: THE RUNWAY MODEL SEES WHAT STANDS THERE - the cone's canopy is the rough perception's
    // (44_vprofile.js obstAbove: the woodland, the island's canopy map outside the cleared fans, the houses and props, the
    // trunks the viewer drew), not the woodland's seeds alone; read once per aerodrome, like the model
    // WS-811 RWY-SOURCE (A0 28 Dec, the Plateau C172: on Gamer the 3080 left w15 EAST, 570 m of taxi and a crash; on Retro the 1060
    // left it WEST and flew the circuit - "the choice of a runway must never depend on the graphics setting"): THE MODEL READS THE
    // WORLD'S OWN RECORD ONLY. world.treeHits are the trunks the VIEWER draws (the forest fill at the preset's density, the cover's
    // rocks: TREE_HITS, cover_ring) and the viewer's premises / life stream their houses, masts and cars into world.obstacles as
    // they load - both follow the graphics preset and the moment the model is first read (it is read once and kept). Left out here:
    // the woodland's record (canopyH), the island, the terrain and the core's own buildings (tag 'settle', the same in the node and
    // the page) are what it weighs; the canopy those trunks stand in is the record's (A0: the record's tops cover the drawn ones -
    // shown per strip). FLYDIY_RWYSRC=old reads the live world as before (GATE RWYSRC's mutant)
    const rwyOld = (typeof process !== 'undefined' && process.env && process.env.FLYDIY_RWYSRC === 'old') || (typeof globalThis !== 'undefined' && globalThis.FLYDIY_RWYSRC === 'old');
    const O_ = world.obstacles;
    const oS = !O_ ? O_ : { get count() { return O_.count; }, get maxTop() { return O_.maxTop; }, near: (x, z, out) => O_.near(x, z, out),
                            get: id => { const R = O_.get(id); return R && R.tag === 'settle' ? R : null; } };
    const sv = rwyOld ? world : Object.create(world, { treeHits: { value: null }, obstacles: { value: oS } });
    const pw = (typeof VPROFILE === 'object') ? Object.create(sv, { canopyH: { value: (x, z, r) => VPROFILE.obstAbove(sv, x, z, r) } }) : sv;
    if (!(k in siteModels)) { try { siteModels[k] = siteRunwayModel(a, pw); } catch (e) { siteModels[k] = null; } }
    return siteModels[k];
  };
  // the aeroplane's own limits, off the sheet: the steepest approach it can
  // fly at idle in the landing configuration (1.4 / LDbest — the flaps and
  // the gear cost about 40 % of the clean glide; 6 deg without a sheet) and
  // the gradient a go-around may count on (0.8 of the measured Vy climb —
  // it begins at Vref, flaps down)
  const gsMax = () => { const S = sheetOf(); return S && S.LDbest ? clamp(1.4 / S.LDbest, 0.07, 0.16) : 0.105; };
  // G3490 (RUFUS-MINE; the user 25 Oct: "that thing needs to be STOL capable, so let's ensure it can land the mine easily"):
  // THE SLOPE A FLAPLESS AIRFRAME FLIES. 1.4 / LDbest is the flaps' and the gear's 40 %; with no landing flap there is the
  // slip's share only, as far as the aileron holds it (A.gsSlipK, 1.1): Rufus at idle on the mine's final, 19 m/s, sank 2.5
  // m/s - 0.13 over the ground in calm air, 0.145 slipping on the aileron's stop - under the 0.16 the cap asked, met the
  // slope from below 730 m out, 8 m high at 58 m, twice round and a divert. Behind A.gsFly (off until the user's OK)
  const gsFly = () => {
    const S = sheetOf(), FL = def.params.flaps, G_ = def.params.gen || {};
    const flapless = !FL || (FL.ldg ?? 1) <= 0 || !!G_.landsFlapless;
    return GSF_ && flapless && S && S.LDbest ? clamp((A.gsSlipK ?? 1.1) / S.LDbest, 0.07, 0.16) : gsMax();
  };
  // G3491 (REASONABLE-CHANCE; the user 25 Oct: "the autopilot should try if there's a reasonable chance ... if it crashes, it
  // crashes"): the stop a decision is judged on is the brakes' full 100 % (the planning keeps its 80 %): A.rc (off until
  // the user's OK on the 25 Oct table)
  const stopRC = v => (A.stopShortK ?? 0.84) * (0.8 * v * v / (2 * Math.max(0.5, aStopOf())) + v);
  // (the two knobs, per airframe in def.params.ap; their defaults are the table's decision)
  const RC_ = !!(A.rc ?? true), GSF_ = !!(A.gsFly ?? true);
  // G3914 (PILOT-1 P2-P4, the user: "we can't properly test the pilot if the flight plan sucks ... goes up and down ... much too short an
  // approach"; PILOT-1-RULES): THE CIRCUIT OF THE RULES, one knob. The circuit at 1,000 ft (AIM 4-3-3; 150 s of climb at most), level to abeam the
  // aim, the height then lost at a gradient the aeroplane makes with the power back (gDes) over the rest of the downwind and a descending
  // base, rolled out on the slope; the final's length is the type's, in time. Off: the plan as it was, to the bit
  const P3_ = !!(A.p3 ?? true);
  // G3914: A FLAPLESS AEROPLANE COMING DOWN CLOSES THE THROTTLE. Its idle floor costs as much slope as the whole slip: the Cub in still air at 19.2 m/s, flown steady,
  // 0.109 on the floor, 0.121 slipping at 0.8 of rudder; 0.119 and 0.130 closed. On the descending legs it also rolled in 12 m high without it
  let hPatDone = false, deFlap0 = null, p3Closed = false, slipAUT = 0, p3FlapOut = false, dragFlap = false, dragSaid = false;
  const gDes = () => { const S = sheetOf(); return S && S.LDbest ? clamp(0.8 / S.LDbest, 0.05, 0.10) : 0.07; };
  // the straight final: 45 s at Vref (60 s and 500 ft on a short field: FAA-H-8083-3 ch. 9, "at least 500 feet"), 400 ft at least (rolled
  // out and lined up over the 300 ft gate: under it the turn itself read as 65 m off the centreline, a go-around), a quarter mile at the very
  // least (AIM 4-3-3), and long enough that the height from the abeam point comes off at gDes over that same distance + the base - 150 s at most
  const p3Final = (gs, hC, W, V, short) => {
    const gD = gDes();
    return clamp(Math.max((short ? 60 : 45) * V, (short ? 152 : 122) / gs, (hC - gD * W) / (gs + gD)), 400, Math.max(400, 150 * V));
  };
  const gammaGA = () => { const S = sheetOf(); return S && S.gammaClimb ? 0.8 * S.gammaClimb : 0.08; };
  // PILOT-UNIFY: mode 'glide' (gliderCircuitPlan) - no go-around and no climb-out to weigh: the wind, the slope and the approach
  const dirLim = (mode) => ({ gs: A.gs, gsMax: gsMax(), gammaClimb: mode === 'glide' ? Infinity : gammaGA(), mode, LDGrun: sheetOf() && sheetOf().LDGrun ? sheetOf().LDGrun : null, TORun: sheetOf() && sheetOf().TORun ? sheetOf().TORun : null,
    finalReach: P3_ ? p3Final(A.gs, ap.hCruise, 0, ap.VAppr, true) : 0 });
  // the take-off / landing direction at an aerodrome: the runway model's two
  // directions SCORED (25_airfield.js siteScoreDirections: the wind, the
  // slope, the approach the obstacles allow, the climb-out) with the
  // preference as the tie-break; without a model, into wind when there is
  // one, else the runway direction nearest the preference (a unit vector).
  // `mode` 'land' (default) or 'takeoff' — a strip in a valley is landed
  // toward the hill and left away from it
  // G772: `taxiLen` [T0, T1] - the metres each take-off direction's way out is from where the aeroplane
  // stands (planDeparture, off the strip): a kilometre of taxiing weighs 1 point (a third of a metre per
  // second of headwind, 0.6 km of a 1 % uphill run). The wind still decides; in calm air the way out does,
  // not the nose - Jolene's calm day was settled by the stand's heading alone (0.12 points: a 0.4 % grade
  // against the nose), which sent the aeroplane on a 1.7 km taxi when 0.9 km went to the other end
  const TAXI_K = 1.0 / 1000;
  // LAB-NEAREST-END (A0 22 Dec, the Lab's test field, 2325 m): ...AND A BREATH OF AIR IS CALM. The wind is 3 points a m/s of
  // headwind, so between the two ways 6 x hw: the HP laptop's "calm" day (0.41 m/s from 131 deg) outweighed the 1 point of
  // a kilometre's taxi, and every Lab flight back-taxied the whole strip to take off from its far end (the flip at hw ~0.37
  // m/s on 2325 m). Leaving from off the strip, with the ways out measured, a wind under CALM_TO_W (Beaufort 0-1, calm and
  // light air) is not scored: the way out decides, then the slope and the climb-out as before. Planned once, at DEPART.
  // From CALM_TO_W up, and every landing, as before to the bit
  const CALM_TO_W = 1.5;
  // G2080 ENGINE-TORQUE: ON THE WATER THE TORQUE CHOOSES THE CROSSWIND'S SIDE. The propeller's reaction torque heels a
  // floatplane at full power (the Lycoming hand: left float down), and across the wind the downwind float is the one
  // that buries - the water-loop (FAA-H-8083-23: "right aileron control is usually required to offset the effect of
  // torque when full power is applied"; torque and crosswind "can either counteract or aggravate" each other). The
  // user's same-hand twin on floats, 5 m/s across from its right at full power, heeled onto the downwind float with
  // the aileron already at its stop and capsized at 3 s; from its left it lifts off at 7.3 s, 28 deg of swing. So a
  // take-off from the water scores the crosswind from the side the NET torque rolls toward: TQ_SIDE_K m/s of headwind
  // per m/s of such crosswind - a pure crosswind's tie goes that way, any real headwind still wins. A counter-rotating
  // pair (no net torque) and every land take-off: nothing
  const TQ_SIDE_K = 0.15;
  const tqHand = (() => { let s = 0; for (const e of (def.params.engines || [])) s += e.sense === -1 ? -1 : 1; return Math.sign(s); })();
  // the crosswind FROM THE LEFT of a direction u (m/s; + = from the left), wind velocity w = [x, z] (where it goes)
  const xwFromLeft = (u, w) => -(w[0] * u[1] - w[1] * u[0]);
  const tqBonus = (a, u, w, mode) => (mode === 'takeoff' && tqHand && (sim.hydro || a.surface === 4)) ? TQ_SIDE_K * tqHand * xwFromLeft(u, w) : 0;
  const dirAt = (a, px, pz, mode, taxiLen) => {
    const axx = snap(CORE_MATH.cos(a.hdg)), axz = snap(CORE_MATH.sin(a.hdg));
    const w = windAt(a, 30);
    const M = siteModelOf(a);
    if (M && typeof siteScoreDirections === 'function') {
      let pref = [px, pz];
      // G398.3: a ONE-WAY strip (a premises runway with `approach`) names its landing direction
      if (typeof a.landHdg === 'number') pref = [CORE_MATH.cos(a.landHdg), CORE_MATH.sin(a.landHdg)];
      // GTRAM: an ALTIPORT is landed uphill and LEFT DOWNHILL - its one way reverses for the take-off
      if (typeof a.landHdg === 'number' && a.altiport && mode === 'takeoff') pref = [-pref[0], -pref[1]];
      // G527.3: a strip that names its way out (runway `departure`) is left that way in calm air
      const tko = mode === 'takeoff' && typeof a.takeoffHdg === 'number';
      if (tko) pref = [CORE_MATH.cos(a.takeoffHdg), CORE_MATH.sin(a.takeoffHdg)];
      // G2450 EAST-POINT-DEPART: A NAMED WAY OUT IS THE SURVEYED ONE. The runway model's climb-out cone is crude (from the
      // far end, 31 m either side, the tallest tree within 20 m of each sample): at East Point the trees beside the sea
      // end read as a 92 % climb and refused the named way (-1000) - worse than the one-way rule's -500 - and the Cub was
      // turned round to roll the closed way, downwind, at the forest (TOUR-REAL in the game; ISLAND-TOUR-2's node to the
      // metre). The strip's author named it because its climb-out was surveyed (GATE TOUR's census: nothing through the
      // 1:15 surface); the cone does not refuse it. The wind on it is the roll's to judge (the go / no-go below)
      let Ms = M;
      if (tko) Ms = Object.assign({}, M, { dir: M.dir.map(D => (D.u[0] * pref[0] + D.u[1] * pref[1]) > 0 && D.reqClimb > 0 ? Object.assign({}, D, { reqClimb: 0 }) : D) });
      const calmTO = mode === 'takeoff' && !!taxiLen && taxiLen.some(L => isFinite(L)) && Math.hypot(w[0], w[1]) < CALM_TO_W
        && (a.len || 0) >= 2 * runNeeded();   // LAB-NEAREST-END (a strip with room: a short one keeps the breeze's say, the roll's go / no-go never waits on it)
      const sc = siteScoreDirections(Ms, calmTO ? null : w, dirLim(mode || 'land'), pref, typeof a.landHdg === 'number' || tko);
      if (calmTO) sc.why = sc.why.map(y => (y ? y + ', ' : '') + 'calm ' + Math.hypot(w[0], w[1]).toFixed(1) + ' m/s');
      // G2080: the torque's side, in the scorer's points (3 a m/s of headwind, G772's scale)
      const tq = M.dir.map(D => 3 * tqBonus(a, D.u, w, mode));
      if (tq[0] || tq[1]) { sc.score = sc.score.map((x, i) => x + tq[i]); sc.k = sc.score[0] >= sc.score[1] ? 0 : 1; }
      if (taxiLen && mode === 'takeoff') {
        const s2 = M.dir.map((D, i) => {
          const L = taxiLen[(D.u[0] * axx + D.u[1] * axz) >= 0 ? 0 : 1];
          return isFinite(L) ? sc.score[i] - TAXI_K * L : sc.score[i];
        });
        sc.k = s2[0] >= s2[1] ? 0 : 1;
        sc.why = sc.why.map((y, i) => { const L = taxiLen[(M.dir[i].u[0] * axx + M.dir[i].u[1] * axz) >= 0 ? 0 : 1]; return isFinite(L) ? (y ? y + ', ' : '') + 'taxi ' + Math.round(L) + ' m' : y; });
      }
      ap.dirWhy = sc.why[sc.k];
      return M.dir[sc.k].u.slice();
    }
    let dx = px, dz = pz;
    if (a.altiport && typeof a.landHdg === 'number') { const k = mode === 'takeoff' ? -1 : 1; dx = k * CORE_MATH.cos(a.landHdg); dz = k * CORE_MATH.sin(a.landHdg); }   // GTRAM: whatever the wind
    else if (Math.hypot(w[0], w[1]) > 0.7) {
      dx = -w[0]; dz = -w[1];
      // G2080: the headwind along each way, plus the torque's side on the water; the better way
      const hw = sg => -(w[0] * axx + w[1] * axz) * sg + tqBonus(a, [axx * sg, axz * sg], w, mode);
      if (tqBonus(a, [axx, axz], w, mode)) { const sg = hw(1) >= hw(-1) ? 1 : -1; dx = axx * sg; dz = axz * sg; }
    }
    else if (mode === 'takeoff' && typeof a.takeoffHdg === 'number') { dx = CORE_MATH.cos(a.takeoffHdg); dz = CORE_MATH.sin(a.takeoffHdg); }   // G527.3: the named way out, in calm air
    else if (typeof a.landHdg === 'number') { dx = CORE_MATH.cos(a.landHdg); dz = CORE_MATH.sin(a.landHdg); }
    const sg = (dx * axx + dz * axz) >= 0 ? 1 : -1;
    return [axx * sg, axz * sg];
  };
  // LAND-WAY (A0 27 Oct, STORY-SKIP consistency): THE LANDING WAY THIS PILOT WOULD PLAN arriving at `a` from (x, z), in
  // the wind of its own clock - the very call planFromHere's re-plan makes (dirAt, pref from there to the field, the
  // sheet's limits), for a caller that poses the aeroplane (the story's skip onto the final poses on the end returned):
  // { u: [ux, uz], way: +1 along a.hdg / -1 against it, why }. No side effect: ap.dirWhy is the pilot's and is put back
  ap.landWayFrom = (a, x, z, mode) => {
    if (!a || !Number.isFinite(x) || !Number.isFinite(z)) return null;
    const why0 = ap.dirWhy;
    try {
      const u = dirAt(a, a.x - x, a.z - z, mode), why = ap.dirWhy;
      return { u: [u[0], u[1]], way: u[0] * CORE_MATH.cos(a.hdg) + u[1] * CORE_MATH.sin(a.hdg) >= 0 ? 1 : -1, why: why == null ? null : why };
    } finally { ap.dirWhy = why0; }
  };
  // ...AND THE FINAL IT WOULD FLY (A0 27 Oct, slot A: the story's skip was posed off a.spawn - 225 m beside the line the
  // pilot lands on, 1.1 km short of its aim, on 6 % where the Cub flies 10 % - and every pilot rightly joined the circuit;
  // posed on the pilot's own final, master lands straight in 8/8): planArrival's own answer for that way, the line, the
  // aim and the slope - { u, way, why, aim: [x, z], aimY, gs, dIaf: the IAF's distance out } - with everything
  // planArrival writes on `ap` put back and anything it said taken back (it plans, it does not fly). The caller poses d m
  // before `aim` along u, d * gs over aimY
  // (the straight-in is taken from 300 m before the IAF: d >= dIaf + 300; slot A's 8/8 flew d = 3000)
  const PLAN_KEYS = ['frame', 'dirX', 'altRef', 'refAlt', 'appr', 'xAim', 'shortFld', 'stolFld', 'feelFld', 'VAppr', 'stripShortSaid', 'gs', 'siteDir', 'patGround', 'protocolSaid', 'plan'];
  ap.finalFrom = (a, x, z) => {
    const L = ap.landWayFrom(a, x, z);
    if (!L) return null;
    const S = {}, had = {}, nV = ap.report.verdicts.length;
    for (const k of PLAN_KEYS) { had[k] = Object.prototype.hasOwnProperty.call(ap, k); S[k] = ap[k]; }
    try {
      const P = planArrival(a, L.u, (ap.route && ap.route.from) || a);
      const aim = wp(P.F, P.sAim, 0);
      return { u: L.u, way: L.way, why: L.why, aim: [aim[0], aim[1]], aimY: aimAlt(), gs: ap.gs, dIaf: P.sAim - P.sIaf, bowl: P.bowl || null };
    } finally {
      for (const k of PLAN_KEYS) { if (had[k]) ap[k] = S[k]; else delete ap[k]; }
      ap.report.verdicts.length = nV;
    }
  };
  // P1.B: THE GUST, READ OFF THE DAY — the wind at the aerodrome sampled
  // over the next 30 s (the field is deterministic in t): the spread of
  // its speed. Half of it goes on Vref (the POH's rule); nothing asks the
  // world what it was set to
  const gustAt = (a) => {
    if (!world || !world.wind) return 0;
    let lo = Infinity, hi = -Infinity;
    for (let k = 0; k <= 60; k++) {
      const wv = world.wind(a.x, (a.elev || 0) + 30, a.z, ap.t + k * 0.5);
      const sp = Math.hypot(wv[0], wv[2]);
      lo = Math.min(lo, sp); hi = Math.max(hi, sp);
    }
    return Math.max(0, hi - lo);
  };
  // a point in a landing frame: s along u, c to the LEFT of u
  const wp = (F, s, c) => [F.ox + s * F.ux + c * F.uz, F.oz + s * F.uz - c * F.ux];
  // P0.8: the slope ends on the AIM POINT'S GROUND — the CG's rest altitude
  // there (terrain + gearH), not the flat datum; the runway's profile is
  // read straight off the terrain (the premises' `profile` grades it)
  // G418: THE GROUND IS THE SURFACE THE AEROPLANE RIDES ON — the terrain
  // or the water over it, whichever is higher. P0.8 read the TERRAIN, and
  // under the SEA lane the terrain is the sea floor: the slope ended 18 m
  // under the water at the aim, the floatplane met the surface 226 m short
  // of it (touch at 6 m of water where the gate wants the lane's 10+),
  // gearH was measured 16 m too tall at the spawn and aglG read negative on
  // the surface. One helper, every read the pilot makes of the ground.
  const groundH = (x, z) => {
    const t = world.terrainH(x, z);
    const w = (typeof world.waterH === 'function') ? world.waterH(x, z) : -Infinity;
    return w > t ? w : t;
  };
  // GTRAM: THE ALTIPORT'S SLOPE - the grade the aeroplane lands ONTO (uphill along the landing frame,
  // read off the ground 20 m either side of the aim) and the height above that slope's line; 0 and
  // aglG on every other strip, so nothing else flies differently
  // ...BOWL-LAND: BUT A STRIP THAT CLIMBS 10 % OR MORE AT THE AIM IS LANDED AS ONE WHATEVER ITS RECORD SAYS. Barely A (w17) is 16 % and no
  // altiport: the Cub flared for level ground, met the slope at 4.6 m/s across it and struck its propeller
  const altiGrade = () => {
    const to = ap.route && ap.route.to;
    if (!to || !world || typeof world.terrainH !== 'function' || !ap.frame) return 0;
    const P1 = wp(ap.frame, ap.xAim + 20, 0), P0 = wp(ap.frame, ap.xAim - 20, 0);
    const g = Math.max(0, (groundH(P1[0], P1[1]) - groundH(P0[0], P0[1])) / 40);
    return to.altiport || g >= (A.slopeFlare ?? 0.10) ? g : 0;
  };
  const aimAlt = () => {
    if (!world || typeof world.terrainH !== 'function' || !ap.frame) return ap.refAlt;
    const P0 = wp(ap.frame, ap.xAim, 0);
    return groundH(P0[0], P0[1]) + (gearH ?? restH0);
  };
  // G2520 ALTIPORT-ARRIVAL: THE STRIP'S OWN GROUND, for the flare's sanity guard (FINAL) - the aim's, and the lowest
  // from the threshold to the aim (an uphill strip's threshold is its lowest point). Read off the terrain (the water
  // over it), never the record's elevation: a guard that trusted the arrival's own numbers would share their error
  const stripGround = () => {
    if (!world || typeof world.terrainH !== 'function' || !ap.frame || !ap.route || !ap.route.to) return null;
    const to = ap.route.to, P0 = wp(ap.frame, ap.xAim, 0), aim = groundH(P0[0], P0[1]);
    const sThr = alongOf(ap.frame, [to.x, 0, to.z]) - to.len / 2;
    let lo = aim;
    for (let s = sThr; s < ap.xAim; s += 10) { const q = wp(ap.frame, s, 0); lo = Math.min(lo, groundH(q[0], q[1])); }
    return { lo, aim };
  };
  const leftOf = (F, cg) => (cg[0] - F.ox) * F.uz - (cg[2] - F.oz) * F.ux;
  // TOW-LAUNCH (12 Nov): THE GLIDER'S CIRCUIT, its plan. The arrival's own landing at `a` (planArrival: the way the wind and
  // the strip score, the aim, the circuit's side) and the glider's numbers: a downwind 0.6 the powered one's offset
  // (220-420 m: a glider flies a tight circuit), the glide ratio the circuit is judged on (0.6 the sheet's best: the turns,
  // the flap, a margin), the speeds. Its stages are flown in GLIDE (below)
  // the nearest field a glide of ratio E reaches from here (its height over that field, 30 m over), the gear's surfaces
  // only; `skip`, `skip2` ids not to take (the field out of reach; the one just left, when the flight was going elsewhere)
  const gliderPick = (E, skip, skip2) => {
    const cg = sim.cgPos();
    let best = null, bestD = Infinity;
    for (const a of (world && world.aerodromes) || []) {
      if (a.id === skip || a.id === skip2) continue;
      if (typeof stripAllows === 'function' && !stripAllows(gearK, a).ok) continue;
      const d = Math.hypot(a.x - cg[0], a.z - cg[2]);
      if (d > E * Math.max(0, cg[1] - (a.elev || 0) - 30)) continue;
      if (d < bestD) { bestD = d; best = a; }
    }
    return best;
  };
  const gliderCircuitPlan = (a) => {
    try {
      // PILOT-UNIFY (A0 13 Nov): A GLIDE LANDS INTO THE WIND UNLESS THE OTHER WAY IS BLOCKED - scored with no go-around (it
      // has none): a way refused only for its go-around climb is flown into the wind (Cannery's into-wind way stays refused:
      // its approach is steeper than the aeroplane's - blocked, so the wind behind is met below)
      const LW = ap.landWayFrom(a, sim.cgPos()[0], sim.cgPos()[2], 'glide'); if (!LW) return null;
      const P = planArrival(a, LW.u, a);
      // (a field other than the route's To is now where the flight ends: the To follows it - the landing is judged, the
      //  taxi-in planned and the arrival said at the field it lands on, not at one 24 km away)
      if (ap.route && ap.route.to && ap.route.to.id !== a.id) { say('glider-divert', 'landing at ' + (a.name || a.id) + ' instead of ' + (ap.route.to.name || ap.route.to.id)); ap.route.to = a; }
      // (GLIDER-AIRBRAKE 2: a glider's own measured polar when the sheet has none - gliderLD, as the field's pick uses - not the 12
      //  stand-in: the LS4 planned its circuit and its brakes on 12 where it flies 27)
      const S = sheetOf(), LD = S && S.LDbest > 0 ? S.LDbest : glideKind === 'glider' && gliderLD > 0 ? gliderLD : 12;
      const deg = Math.round(((Math.atan2(LW.u[0], -LW.u[1]) * 180 / Math.PI) + 360) % 360);
      // PILOT-UNIFY (A0 13 Nov, GATE UNIFY EMERG): A SHORT STRIP WITH THE WIND BEHIND IS GLIDED ONTO ITS THRESHOLD. Cannery's
      // into-wind way is blocked (its approach), so the game's day lands it 2.6 m/s downwind on 310 m: the expert touched 113 m
      // in, the student 205 m and overran by 90 m. On a short strip (under 450 m or 1.6 x the run) with more than 0.5 m/s
      // behind: the aim 10 m past the threshold, and the float the plan allows scaled by the ground speed the wind adds
      const wA = windAt(a, 30), tailA = wA[0] * LW.u[0] + wA[1] * LW.u[1], runA = (S && S.LDGrun) || 0;
      const tailShort = tailA > 0.5 && !(a.surface === 4) && (a.len < 450 || a.len < 1.6 * runA);
      const sThrA = alongOf(P.F, [a.x, 0, a.z]) - a.len / 2;
      const VapA = Math.max(ap.VAppr || 0, A.VAppr || 0, 18);
      // (GLIDER-AIRBRAKE, 23 Dec - Game's gliders-gear1: the LS4 floated over the whole of the Glider Field's 378 m - aimed 60 m in,
      //  a 10 s float allowed at 35 m/s, the airbrakes never touched. A GLIDER WITH AIRBRAKES aims where a glider pilot does on a
      //  field under 700 m: 15 m in (5 % of the field at most 35 m) - the brakes, not a float, take it there)
      const abkA = !!(sim.ctl && 'airbrake' in sim.ctl) && glideKind === 'glider';
      const sAimAb = abkA && a.len < 700 ? sThrA + clamp(0.05 * a.len, 15, 35) : Infinity;
      return { F: P.F, sAim: Math.min(tailShort ? Math.min(P.sAim, sThrA + 10) : P.sAim, sAimAb), abk: abkA, sThr: sThrA, len: a.len, ab: 0, abMax: 0, floatK: tailShort ? (VapA + tailA) / VapA : 1, tail: Math.round(tailA * 10) / 10,
               side: P.side || 1, W: clamp(0.6 * (P.W || 500), 220, 420), E: 0.6 * LD, LD, stage: 'key', t0: ap.t,
               id: a.id, name: a.name || a.id, way: 'heading ' + deg + ' deg', log: [] };
    } catch (e) { return null; }
  };
  const alongOf = (F, cg) => (cg[0] - F.ox) * F.ux + (cg[2] - F.oz) * F.uz;
  const legGeom = (L) => {
    const dx = L.B[0] - L.A[0], dz = L.B[1] - L.A[1], len = Math.hypot(dx, dz) || 1e-9;
    return { ux: dx / len, uz: dz / len, len };
  };
  // P1: THE GRADIENT THE GROUND AHEAD ASKS — the steepest (ground + clear -
  // alt) / distance over the same six samples: what the climb must beat
  // to fly that way from here (the runway model's cone, flown live)
  const gradAhead = (x, z, dx, dz, dist, alt, clear) => {
    if (!world || typeof world.terrainH !== 'function') return -1;
    let g = -1;
    const n = Math.max(6, Math.ceil(dist / 150));          // every 150 m: a ridge is narrower than a sixth of a leg
    const canopy = typeof world.canopyH === 'function';    // P1.C: the trees are what a climb-out clears
    for (let k = 1; k <= n; k++) {
      const d = dist * k / n, px = x + dx * d, pz = z + dz * d;
      g = Math.max(g, (groundH(px, pz) + (canopy ? world.canopyH(px, pz, 20) : 0) + clear - alt) / d);
    }
    return g;
  };
  const terrainAhead = (x, z, dx, dz, dist) => {
    if (!world || typeof world.terrainH !== 'function') return -1e9;
    let h = -1e9;
    for (let k = 0; k <= 6; k++) {
      const d = dist * k / 6;
      h = Math.max(h, groundH(x + dx * d, z + dz * d));   // G418: the surface, water included
    }
    return h;
  };
  // THE ARRIVAL PLAN: the landing frame at `to` along u; the aim; the slope
  // from the FAF; a level segment before it; the IAF at circuit height; the
  // pattern's width off the aeroplane's own turn radius.
  const planArrival = (to, u, from) => {
    const F = mkFrame(to, u[0], u[1]);
    ap.frame = F; ap.dirX = 1;
    ap.altRef = to.elev;
    ap.refAlt = (ap.restAlt == null ? 0 : ap.restAlt) + (to.elev - (from ? from.elev : to.elev));
    const sCen = alongOf(F, [to.x, 0, to.z]);
    const sThr = sCen - to.len / 2;
    // P1.B: THE APPROACH PLAN (PILOT-ROADMAP B.2-B.6) — what the runway, the
    // machine and the day ask, in one record the phases read:
    //   technique  'short' when the strip is under 450 m or under 1.6 x the
    //              sheet's landing run: Vref 1.2 Vs0, the aim 30 m past the
    //              threshold (8 % of the strip on a longer one), the brakes
    //              from the moment every wheel is down;
    //              'soft' when the surface rolls hard (a GROUND_SURF rolling
    //              resistance of 0.10: duff, sand, scree): no brakes until
    //              the aeroplane is walking, the nose held off;
    //              'normal' otherwise — 1.3 Vs0 on the 20 % mark (a strip
    //              under 700 m: 12 % in, 60 m at least)
    //   Vref       the technique's speed + half the gust (gustAt)
    //   aim        s along the frame; flap the build's landing setting
    // The record is on the report (`appr`) so the matrix can read what was
    // flown. The slope is the runway model's (below).
    {
      const row = (typeof GROUND_SURF === 'object' && GROUND_SURF[surfNow(to.surface)]) || null;
      const water = to.surface === 4 || !!sim.hydro;            // the water has its own laws (H4): no technique
      const soft = !water && !!row && row[0] >= 0.10;
      const runNeed = sheetOf() && sheetOf().LDGrun ? sheetOf().LDGrun : null;
      const short = !water && (to.len < 450 || (runNeed != null && to.len < 1.6 * runNeed));
      const gust = gustAt(to);
      // WS-112 ALTI-ENERGY (the user 30 Nov: "the technique for altiports is to land faster, and push the throttle directly when
      // touching down, sometimes max power. You can't let the plane slowdown, it's the energy you get into the landing and the
      // subsequent push that needs to be right"): AN UPHILL STRIP IS LANDED ON THE ENERGY ITS CLIMB TO THE TOP NEEDS. The rise
      // from the aim (the normal technique's: an upslope is never the short-field arrival) to the strip's highest ground and
      // the roll to it, read off the terrain; the touch speed that climbs it on full power (the static thrust's 70 %, as it
      // falls with speed, less 5 % of rolling drag) with 3 m/s left at the top; the approach flown at that over 0.95 (the
      // round-out onto the slope holds 0.95 VAppr on power), never under the strip's own speed nor over upApprMaxK (1.4) of
      // it - the aeroplane's limits. Null under a 2 m rise or a 3 % mean grade: every flat strip flies as before
      const upE = (() => {
        if (water || !to.len || !world || typeof world.terrainH !== 'function') return null;
        const gS = q => { const P = wp(F, q, 0); return groundH(P[0], P[1]); };
        const a0 = to.len < 700 ? sThr + Math.max(60, 0.12 * to.len) : Math.max(A.xAim, sThr + 40), h0 = gS(a0);
        let hTop = h0, sTop = a0;
        for (let q = a0; q <= sThr + to.len; q += 5) { const h = gS(q); if (h > hTop) { hTop = h; sTop = q; } }
        const H = hTop - h0, L = sTop - a0;
        if (H < 2 || H / Math.max(1, L) < 0.03) return null;
        // ...AND ONLY A HILL FULL POWER CANNOT START THE AEROPLANE UP FROM A STANDSTILL (the grade over its roll, below: static T/W over the
        // grade and 4 % of rolling drag, a 15 % margin - topAhead's own test). Elsewhere the roll up it (topAhead / flatRoll.climb)
        // takes it to the top on power whatever the arrival, and the plan's normal technique only cost the short field: the user's
        // Cub onto Skyline's 8 % (GATE ALTIPORT row 2) flew it high 7-8 m on the slope, went round twice and touched at 18.9 m/s
        // 210 m in, off the end (base: first time, 13 m/s; without the plan 12.9 m/s and rolled to the top). w4's 33 % keeps it
        // PILOT-REDS (22 Dec, GATE UNIFY - A0's call: "judge upE's stand-start test over the distance the wheels actually cover on
        // the roll, not the steepest 10 m. NEVER smooth the strip itself: the user wants 02/20 and the bush strips bumpy"): THE GRADE
        // OVER THE ROLL. Skyline's steepest 10 m read 19.2 % on its 8 % strip (the bumps), so the Cub's arrival (HOME > tw_ski)
        // was planned 'normal' and fast where the strip asks 'short'. A standstill start climbs what the wheels roll over: the
        // steepest mean grade over the landing roll's own length (the sheet's LDGrun - the Cub's 114 m -, 100 m without a sheet,
        // never under 20 m), the rise's whole mean where the rise is shorter than that
        const Wr = Math.max(20, runNeed != null ? runNeed : 100);
        let gMax = 0;
        if (L <= Wr) gMax = H / Math.max(1, L);
        else for (let q = a0; q + Wr <= sTop + 1e-6; q += 5) gMax = Math.max(gMax, (gS(q + Wr) - gS(q)) / Wr);
        // PILOT-REDS (22 Dec, GATE UNIFY TAIL; A0's rule above kept as it is): ...AND THE PLAN STAYS WHERE THE SHORT ARRIVAL'S
        // ROUND-OUT ASKS MORE CLIMB THAN THE AEROPLANE HAS. The round-out onto an uphill flies parallel to the slope (GTRAM: the
        // climb grade x the ground speed), from the short aim (10 m in) to the normal one. The user's Cessna (list:50) onto
        // Skyline: 14 % there (the threshold's ramp, 20-40 m in) x its short arrival (1.2 Vs0 = 26.2 m/s) asks 3.9 m/s of climb
        // against the 3.6 its sheet measured at sea level, less at 700 m. Planned short (once the stand-start test let it), it
        // floated 8.6 s on full power from 27 to 19.5 m/s, fell in at 7.95 m/s (yields, the propeller, a ground loop). The Cub
        // asks 2.5 of its 2.9 and lands short there (GATE UNIFY STRIP). The test: the steepest grade +-20 m (altiGrade's
        // window) between the short and the normal aims x VApprShort in true air (/ easK) against the sheet's climbMax x
        // easK^2 (the density ratio at the aeroplane, a first-order cut of the power). No sheet: A0's test alone
        let gRo = 0;
        for (let q = sThr + 10; q <= a0 + 1e-6; q += 5) gRo = Math.max(gRo, (gS(q + 20) - gS(q - 20)) / 40);
        const shS = sheetOf(), ek = (sim.out && sim.out.easK) || 1, vSh = VApprShort();
        const roundOK = !(shS && shS.climbMax > 0 && vSh > 0) || gRo * vSh / ek <= shS.climbMax * ek * ek;
        if (gMax + 0.04 <= 0.85 * T0W * Math.min(1, GP.cap) && roundOK) return null;
        const aPush = 9.81 * (0.70 * T0W * Math.min(1, GP.cap) - 0.05);
        const vT = Math.sqrt(Math.max(0, 2 * (9.81 * H - aPush * L)) + 9);
        return { H: Math.round(H * 10) / 10, L: Math.round(L), vT: Math.round(vT * 10) / 10, aim: a0, gMax: Math.round(gMax * 1000) / 1000, gRo: Math.round(gRo * 1000) / 1000, roundOK };
      })();
      // STOL-PILOT: A WING THE SHEET SAYS CAN (stolSheet) LANDS SHORT ON EVERY LAND STRIP THAT IS NOT SOFT - the short-field
      // technique below and its STOL parts (the steeper power-on slope, the aim at the threshold, the three-point touchdown on
      // the stick's whole travel, the brakes at once): the landing the devices were bought for. A profile's own field
      // technique still wins (the Student flies a normal approach everywhere, the STOL Cub included)
      // PILOT-UNIFY: THE STOL TECHNIQUE NEEDS POWER (the flare held on the throttle, the steep power-on slope): a landing without
      // it (the glide - an engine failure, the tanks dry, a glider: starvedSaid) is flown on the short law / the feel arrival.
      // GATE GLIDE's emergencies at Cannery (216 m) touched at 3.05-3.28 m/s on the strip-decides STOL plan with no engine
      const unpowL = !!starvedSaid;
      const stolL0 = !water && !soft && stolOn() && !unpowL;   // (the sheet's AND the pilot's qualification)
      let technique = upE ? 'normal' : (short || stolL0) ? 'short' : soft ? 'soft' : 'normal';   // WS-112: an upslope is landed fast
      // G1943: a profile's own field technique - a powered approach's habit. PILOT-UNIFY: with no engine on a short strip
      // every person lands short (GATE UNIFY's EMERG, list:50 at Cannery's 310 m: the student's normal approach touched
      // 150 m in and stopped 75 m past the end; the expert's short one 87 m in, 59 m left)
      if (PRA && PRF.field && !water && !(unpowL && short) && !upE) technique = PRF.field;   // (WS-112: an upslope's energy is every person's)
      const shortT = technique === 'short';
      // THE STRIP DECIDES (12 Nov, FIT-PROCEDURE; the user: "the pilot should be able to decide what technique to use, at
      // least for the expert and the STOL ... automatically switch into the technique or a normal easy landing technique
      // based on the length of the runway that they anticipate ... otherwise it's going to be again an option that we're
      // going to forget"): A SHORT FIELD FLOWN SHORT BY A STOL-QUALIFIED PILOT (the expert, the bush pilot - stolQual) IS
      // FLOWN WITH THE WHOLE STOL TECHNIQUE (the steep power-on slope the aeroplane's own gsMax allows, the aim 10 m in, the
      // stick's whole travel, the brakes at once), devices or none; a long strip gets the easy normal landing. A STOL-device
      // wing keeps STOL-PILOT's rule (short on every land strip that is not soft)
      // PILOT-UNIFY: ...ON A TRIKE ONLY. FIT-PROCEDURE's evidence (claude/fit-procedure-strip-evidence 25a25817, the game's flight,
      // HOME > tw_ski): the STOL technique on a no-device taildragger ground-looped the user's Cub (32.5 deg of bank before the touch,
      // axis error 50.9 deg) and the archetype Cub (89.9 deg) - REAL-FIGURES 57e18a499's Carbon Cub SS again. A no-device
      // taildragger flies the feel short field (feelT, below) or, A.tailStop 'law', G1936's short law - never this
      const stolL = stolL0 || (shortT && !water && !soft && stolQual && !unpowL && trike);
      // THE FEEL ARRIVAL (the user: "your approach in a three-point touchdown ... as slow as you can, obviously full flaps
      // down. You flare, you touch"): a taildragger flying the feel law on the short technique, its wing no STOL wing, flies
      // the HOLD-OFF (idle, the sink held while the speed bleeds) with the stick's whole travel, so the nose comes up to the
      // three-point attitude as the wing slows instead of stopping on the 0.35 top (the old short arrival: tail-high at
      // 1.3 Vs0). NOT the STOL flare's attitude ramp at idle (measured: the Cub floated 880 m from 50 ft, the SS went round
      // twice and ran out of time), and NOT its power: traced 9 Nov, the Carbon Cub SS at 614 kg flared from 4.6 m on power,
      // bled to 14.5 m/s, the throttle came to 0.56 to hold the sink and its torque rolled the slow wing 26 deg left against
      // the ailerons' stop - a 2.3 m/s touch at 26 deg of bank and a 100 deg ground loop the old record read as a 20 m stop.
      // A.tailArrive 'three' = this arrival alone (the A/B)
      // PILOT-UNIFY (12 Nov, A0 / the user's "one main autopilot"): THE PRECEDENCE - a STOL-device wing flies STOL-PILOT; a
      // no-device taildragger with the feel law on flies the FEEL ARRIVAL (the STOL flare's power rolled the slow Carbon Cub
      // SS into the 100 deg ground loop above); else the strip decides (stolL). With the feel law off (the default) this is
      // the strip-decides rule to the bit
      // PILOT-UNIFY: THE DEFAULT for that row, flown by a STOL-qualified person (an unqualified one keeps G1936's short law)
      const feelT = shortT && !stolL0 && !water && !trike && stolQual && (feelLaw() || A.tailArrive === 'three');
      const stolT = shortT && stolL && !feelT;
      const Vbase0 = shortT && VApprShort() ? VApprShort() : (sheetVAppr() ?? A.VAppr);
      const Vbase = upE ? clamp(upE.vT / 0.95, Vbase0, (A.upApprMaxK ?? 1.4) * Vbase0) : Vbase0;   // WS-112 ALTI-ENERGY
      // G1936 (PILOT-ONE, the user: "aim for touching down at the beginning of the strip"): the short aim is 10 m
      // in (6 % of a longer short strip) - the hold-off's float carries the wheels on from there; 30 m in left the
      // user's Cub 120 m of East Point's 150 for a 135 m landing run, and it touched 213 m in (below)
      // G1949 (PILOT-ONE-2): ...AND ROUND AGAIN AFTER A FLOAT IT AIMS EARLIER - by the float's shortfall measured at
      // the go-around + 10 m (ap.aimBack, this strip's only), never more than 10 m before the threshold. The Cub at East
      // Point floated with 122 m left for a 122 m stop; aimed 15 m earlier it touched 14 m in and stopped with 24 m left
      const back = (shortT && ap.aimBack && ap.aimBack.to === to) ? ap.aimBack.m : 0;
      // STOL-PILOT: the STOL aim is 10 m in on any strip (the ACS's short-field touchdown: 0 to +100 ft past the point
      // chosen; a STOL wing has no float to carry it on from there)
      const aim = shortT ? sThr + Math.max((stolT ? 10 : Math.max(10, 0.06 * to.len)) - back, -10)
                : to.len < 700 ? sThr + Math.max(60, 0.12 * to.len)
                : Math.max(A.xAim, sThr + 40);
      const FS0 = def.params.flaps;
      ap.appr = { technique, Vref: Math.round((Vbase + 0.5 * gust) * 10) / 10, Vbase: Math.round(Vbase * 10) / 10, gust: Math.round(gust * 10) / 10,
                  aimIn: Math.round(aim - sThr), flap: FS0 ? (FS0.ldg ?? 1) : 0, len: to.len, surface: to.surface,
                  runNeed: runNeed != null ? Math.round(runNeed) : null };
      if (stolT) ap.appr.stol = stolL0 ? Object.assign({}, stolSheet()) : { strip: true };   // STOL-PILOT: the sheet that engaged it, or the short strip (absent on every other plan)
      if (feelT) ap.appr.feel = true;
      if (upE) { ap.appr.up = Object.assign({ V0: Math.round(Vbase0 * 10) / 10 }, upE); ap.appr.up.short = upE.vT / 0.95 > (A.upApprMaxK ?? 1.4) * Vbase0; }   // WS-112: the uphill's energy plan (absent on every other plan)   // PILOT-UNIFY: the feel short field flown (absent on every other plan)
      ap.report.appr = ap.appr;
      ap.xAim = aim; ap.shortFld = technique === 'short'; ap.VAppr = Vbase + 0.5 * gust;
      if (stolT || ap.stolFld) ap.stolFld = stolT;
      ap.feelFld = feelT;
      if (runNeed != null && to.len < 1.15 * runNeed && !ap.stripShortSaid) { ap.stripShortSaid = true; say('strip-short', to.len + ' m of strip for a ' + Math.round(runNeed) + ' m landing run — landing short-field, no margin'); }
    }
    let hC = ap.hCruise;
    // P1.A: THE SLOPE THE OBSTACLES ASK. The runway model's record for this
    // direction: the approach is flown at the archetype's own slope, or the
    // slope the obstacle cone needs (+5 %) when that is steeper, never past
    // gsMax; the pattern is flown on the side the climb-out turns to (a
    // valley strip's departure and go-around turn the same way), else on
    // the side whose ground under the downwind + base is lower
    const M = siteModelOf(to);
    let D = M ? M.dir[(u[0] * M.dir[1].u[0] + u[1] * M.dir[1].u[1]) > 0 ? 1 : 0] : null;
    // G3914: only the ground under the final flown asks a slope (25_airfield reqTo), and a steeper slope flies a shorter final: the
    // least slope whose own final clears
    if (P3_ && D && M.reqTo) {
      let q = null;
      for (let g = A.gs, gT = Math.max(A.gs, gsMax()); ; g += 0.005) {
        q = M.reqTo(D.k, p3Final(g, hC, ST.patW * Rturn, ap.VAppr, ap.shortFld));
        if (1.05 * q.reqGs <= g || g >= gT) break;
      }
      D = Object.assign({}, D, q);
    }
    ap.gs = D ? clamp(Math.max(A.gs, 1.05 * D.reqGs), A.gs, Math.max(A.gs, gsMax())) : A.gs;
    // DESCENT (15 Nov): the slope's source, for the log (ap.appr.gsWhy): the type's, an obstacle's, the STOL slope, the airframe's own
    let gsWhy = ap.gs > A.gs + 1e-4 ? 'obstacle' : 'type';
    // STOL-PILOT: THE STOL APPROACH IS STEEPER AND FLOWN ON POWER (FAA-H-8083-3: full flap, the power holding the speed,
    // the pitch the path; 50 ft cleared and the touchdown 300-500 ft on is 6-9.5 deg): gsStol (0.12, 6.8 deg) at the
    // least, never past the sheet's own gsMax; an obstacle's steeper slope stands
    if (ap.stolFld) { const g0 = ap.gs; ap.gs = clamp(Math.max(ap.gs, A.gsStol ?? 0.12), ap.gs, Math.max(ap.gs, gsMax())); if (ap.gs > g0 + 1e-4) gsWhy = 'stol'; }
    ap.siteDir = D;
    // G2125 PILOT-PROFILE: AN APPROACH STILL UNDER ITS OBSTACLE AT THE STEEPEST SLOPE THE AEROPLANE FLIES (the cone's
    // binding tree or house) CROSSES THE THRESHOLD HIGHER: the aim moves down the strip until the slope from it clears that
    // obstacle by 15 m - when the strip left past the moved aim still holds 1.3 x the sheet's landing run; else the
    // direction scoring (the other end, refused past gsMax) and the go-around stand as before
    if (D && D.obst && D.reqGs > 1.0001 * ap.gs && ap.appr) {
      const sThr0 = alongOf(F, [to.x, 0, to.z]) - to.len / 2;
      const aimNeed = (D.obst.h - D.thrH + 15) / ap.gs - D.obst.d;              // metres past the threshold
      const runNeed = (sheetOf() && sheetOf().LDGrun) || 0;
      if (aimNeed > ap.xAim - sThr0 && to.len - aimNeed >= (RC_ ? 1.0 : 1.3) * runNeed) {   // (G3491: the sheet's run itself)
        ap.xAim = sThr0 + aimNeed; ap.appr.aimIn = Math.round(aimNeed); ap.appr.displaced = Math.round(aimNeed);
        say('aim-displaced', 'the approach to ' + (to.name || to.id) + ' needs ' + (Math.atan(D.reqGs) * 57.3).toFixed(1) + ' deg over the obstacle ' + D.obst.d + ' m out (' + Math.round(D.obst.h - D.thrH) + ' m); flying ' + (Math.atan(ap.gs) * 57.3).toFixed(1) + ' deg to an aim ' + Math.round(aimNeed) + ' m in');
      }
    }
    // G3490: A SLOPE THE AIRFRAME CANNOT FLY IS NOT PLANNED - the aim moves down the strip until the obstacle clears on the
    // slope it flies (G2125's own law), when the strip left past it still holds the landing run; else as before (the
    // planned slope stays the obstacle's: never a path under the cone)
    if (GSF_ && D && D.obst && ap.appr && !ap.appr.displaced && gsFly() < ap.gs - 1e-4) {
      const gF = gsFly(), sThr0 = alongOf(F, [to.x, 0, to.z]) - to.len / 2;
      const aimNeed = (D.obst.h - D.thrH + 15) / gF - D.obst.d;
      const runNeed = (sheetOf() && sheetOf().LDGrun) || 0;
      if (aimNeed > ap.xAim - sThr0 && to.len - aimNeed >= (RC_ ? 1.0 : 1.3) * runNeed) {
        ap.gs = gF; gsWhy = 'airframe'; ap.xAim = sThr0 + aimNeed; ap.appr.aimIn = Math.round(aimNeed); ap.appr.displaced = Math.round(aimNeed);
        say('aim-displaced', 'this airframe flies ' + (Math.atan(gF) * 57.3).toFixed(1) + ' deg at idle (no landing flap) - the approach to ' + (to.name || to.id) + ' aims ' + Math.round(aimNeed) + ' m in, over the obstacle ' + D.obst.d + ' m out (' + Math.round(D.obst.h - D.thrH) + ' m)');
      }
    }
    if (ap.appr) { ap.appr.gs = Math.round(ap.gs * 1000) / 1000; ap.appr.reqGs = D ? Math.round(D.reqGs * 1000) / 1000 : null; ap.appr.gsWhy = gsWhy;
                   ap.appr.obst = D && D.obst ? { d: Math.round(D.obst.d), h: Math.round((D.obst.h - (D.thrH ?? 0)) * 10) / 10 } : null; }   // G1936: the slope flown, the obstacles'
    // P1 (found on the dn4 fixture, flown uphill for the first time): the
    // slope ends on the AIM'S ground (aimAlt, P0.8) while the level before
    // the FAF is hC over the aerodrome's datum — the FAF is where the slope
    // reaches THAT level, not hC / gs from the aim: 37 m of ground under
    // the aim put the level 37 m above the slope at the FAF, never captured
    const hFaf = () => Math.max(60, ap.altRef + hC - aimAlt());   // the level's height over the aim
    let Dfaf = hFaf() / ap.gs;
    // G1936: A SHORT FIELD'S FINAL BEGINS FARTHER OUT (the user: "they should start from farther away") - 900 m or
    // 30 s at Vref of straight final before the slope, where a long strip's is 400 m: the speed and the flap are
    // set on the level before the slope is met, the slope is flown stabilized
    const iafRun = () => ap.shortFld ? Math.max(900, 30 * ap.VAppr) : Math.max(400, 10 * VTurn);
    let Diaf = Dfaf + iafRun();
    // P0.8: the crosswind leg carries TWO fillets, each of the radius the
    // aeroplane turns at the speed it flies there (the cruise speed plus the
    // wind, at the planned bank) — a width planned on VTurn alone put the
    // beaver's two 365 m fillets on a 565 m leg, patternPath halved them,
    // and the aeroplane crossed the downwind by 240 m at its bank limit
    const wv0 = windAt(to, 30), easK0 = (sim.out && sim.out.easK) || 1, RcW = (ap.VCruise / easK0 + Math.hypot(wv0[0], wv0[1])) ** 2 / (9.81 * Math.tan(bankLim)) * 1.05;   // P1.F: at the true airspeed
    const W = clamp(Math.max(ST.patW * Rturn, 2.2 * RcW), 300, 1800);
    const setFinal = () => {
      Dfaf = hFaf() / ap.gs; Diaf = Dfaf + iafRun();
      if (P3_) { Diaf = p3Final(ap.gs, hFaf(), W, ap.VAppr, ap.shortFld); Dfaf = Math.min(Dfaf, Diaf); }
    };
    setFinal();
    // the pattern's side: the TERRAIN under each side's downwind and base,
    // sampled (the trees do not move a circuit: the canopy counts for the
    // height below, not the side); the lower side when it is lower by a
    // quarter of the circuit height, else the left (side 1); forced when
    // the climb-out turns (climbTurn +1 about +y is side -1: wp's c is to
    // the LEFT of u) or when the other side stands more than half the
    // circuit height above the strip
    let side = 1, sideForced = false;
    if (M) {
      const gOf = (sd, fn) => {
        let g = -1e9;
        for (let s = ap.xAim + 300; s >= ap.xAim - Diaf; s -= 150) { const q = wp(F, s, sd * W); g = Math.max(g, fn(q[0], q[1])); }
        for (let c = 0; c <= W; c += 150) { const q = wp(F, ap.xAim - Diaf, sd * c); g = Math.max(g, fn(q[0], q[1])); }
        return g;
      };
      const tL = gOf(1, M.floor), tR = gOf(-1, M.floor), gStrip = M.hAt(0.5 * M.R.len);
      // G790: ON THE WATER THE CLIMB-OUT'S TURN DOES NOT CARRY THE PATTERN ONTO THE HILLS. The runway model scores a
      // 30 deg turn from 300 m past the end against 1.5 km of ground (25_airfield siteRunwayModel) - Jolene's lane
      // (Annette Dock) turns right past a 90 m point, and its sense forced the whole circuit onto the island's side:
      // 359-436 m of ground under the Cessna on floats' downwind and base against 39 m over the Sound, a circuit
      // planned at 482-562 m, flown by a 0.4 m/s climb (ceiling-accepted), the 180 hp build 1.9 m over the ridge at
      // 160 s (a 34 deg zoom, then a dive), the O-540 build never round (leg time-outs, a go-around, gave up). A water
      // lane's circuit is flown over the water when that side's ground under the pattern is lower by a quarter of the
      // circuit height (the rule below, as on land without a turn); the climb-out keeps its own turn. Land strips as before.
      const onWater = to.surface === 4 || !!to.water;
      const turnSide = D && D.climbTurn ? -D.climbTurn : 0;
      if (turnSide && !(onWater && (turnSide > 0 ? tL - tR : tR - tL) > 0.25 * hC)) { side = turnSide; sideForced = true; }
      else {
        side = tR < tL - 0.25 * hC ? -1 : 1;
        // G2125 PILOT-PROFILE: ...AND THE TURNS KEEP CLEAR OF WHAT STANDS TALL. A side whose obstacles (the houses, the
        // trees: M.ground, the rough perception) reach above half the circuit height over the strip where the other's do
        // not is left for the other (the terrain's own choice above is otherwise the rule)
        const oL = gOf(1, M.ground) - M.hAt(0.5 * M.R.len), oR = gOf(-1, M.ground) - M.hAt(0.5 * M.R.len);
        const tallL = oL > 0.5 * hC && oR < oL - 0.15 * hC, tallR = oR > 0.5 * hC && oL < oR - 0.15 * hC;
        if (side > 0 && tallL) side = -1; else if (side < 0 && tallR) side = 1;
      }
      if (Math.max(tL, tR) - gStrip > 0.5 * hC) sideForced = true;
      const gL = gOf(1, M.ground), gR = gOf(-1, M.ground);
      // THE CIRCUIT HEIGHT over a strip in a valley: the pattern flies at
      // least 0.7 hC over the ground (canopy included) under the chosen
      // side's downwind and base — the strip's own hC where the ground is
      // the strip's, higher where the ground rises under the pattern (the
      // per-leg terrain floor is the reactive guard; this is the plan, so
      // the slope from the FAF is planned from that height)
      const gSide = side > 0 ? gL : gR;
      // (G3914: the circuit at 1,000 ft keeps 500 ft of it over that ground, the rule's own minimum, not 700 ft)
      const overG = P3_ && !(ap.report.card && ap.report.card.alt) ? Math.max(152, 0.7 * A.hCruise) : 0.7 * hC;
      if (gSide - gStrip + overG > hC) { hC = gSide - gStrip + overG; setFinal(); }
      ap.patGround = { L: Math.round(gL), R: Math.round(gR), strip: Math.round(gStrip), hC: Math.round(hC) };
    }
    // P1.E: THE PROTOCOL (PILOT-ROADMAP §3.3, G.4) — a strip's DECLARED
    // circuit, `to.circuit` { hand: 'left' | 'right', height: m over the
    // strip, join: 'downwind' | 'straight' }: the hand names the side (a
    // left-hand circuit turns left: the downwind lies to the LEFT of the
    // landing direction, wp's c > 0, side 1), the height the least the
    // pattern flies (the terrain may ask more, never less), the join
    // whether a straight-in is allowed ('downwind': never — the aeroplane
    // joins the downwind at the entry). The terrain's FORCED side (a
    // climb-out that turns, a ridge over half the circuit height) wins
    // over the hand and is said once; a preference does not
    const PR = to.circuit && typeof to.circuit === 'object' ? to.circuit : null;
    let join = 'straight';
    if (PR) {
      const handSide = PR.hand === 'right' ? -1 : PR.hand === 'left' ? 1 : 0;
      if (handSide) {
        if (sideForced && side !== handSide) { if (!ap.protocolSaid) { ap.protocolSaid = true; say('protocol-overridden', 'the ' + PR.hand + '-hand circuit declared at ' + (to.name || 'the strip') + ' is flown ' + (side > 0 ? 'left' : 'right') + '-hand — the terrain on that side'); } }
        else { side = handSide; sideForced = true; }
      }
      if (PR.height > 0 && PR.height > hC) { hC = PR.height; setFinal(); }
      if (PR.join === 'downwind') join = 'downwind';
    }
    ap.plan = { F, sAim: ap.xAim, sFaf: ap.xAim - Dfaf, sIaf: ap.xAim - Diaf, W, hC, side, sideForced, join, protocol: PR };
    // BOWL-LAND: the final through the hill is not flown - a circle down inside the bowl onto the final that clears (bowlPlan, below)
    const BW = P3_ && !sim.hydro && !(to.fly && to.fly.appr) && !ap.report.card ? bowlPlan(F, Diaf, to) : null;
    if (BW) {
      ap.plan.bowl = BW; ap.plan.sIaf = ap.plan.sFaf = ap.xAim - BW.d; ap.plan.hC = hC = BW.hTop - ap.altRef;   // (over the rim beside the circle; the way there keeps its own height over the ground, legAlt)
      if (ap.appr) ap.appr.bowl = { d: BW.d, R: Math.round(BW.R), clear: Math.round(BW.clear), top: Math.round(BW.hTop - ap.altRef) };
    }
    // (G3914: the base ends under the slope by 8 s of it: rolled out high on a slope the aeroplane only just makes, it is never caught)
    if (P3_) { ap.plan.gD = gDes(); ap.plan.hIaf = BW ? BW.hJ - ap.altRef : Math.min(hC, aimAlt() + Math.max(0, Diaf - 8 * ap.VAppr) * ap.gs - ap.altRef); }
    ap.report.circuit = { hand: side > 0 ? 'left' : 'right', hC: Math.round(hC), join, declared: PR ? { hand: PR.hand || null, height: PR.height || null, join: PR.join || null } : null };
    return ap.plan;
  };
  // BOWL-LAND (A0 16 Dec; the user's own strip, w11: 330-450 m of hill 1.2 km out at both ends - the Cub circled down 2.6 km out and flew its
  // 6 deg final into the hill, 1.85 km short): A STRIP IN A BOWL IS REACHED FROM INSIDE IT. Asked only when the final as planned
  // goes into the ground or the trees: the longest final from the aim that clears them; beside it a circle tangent to the line at its
  // start, flown down as a spiral (BOWL_G of slope) whose last turn clears the ground and the trees all round - the side, the distance
  // and the radius (from the one this aeroplane turns at its slow approach speed, 1.25 x) that clear by the most. It arrives over the rim, circles
  // down inside and rolls out on the short final (flyBowl, below). Null: the final is clear, or nothing fits (flown as before)
  const BOWL_G = 0.10, BOWL_G2 = 0.10;   // the last turn's slope; the turns' above it (0.14 was more than the Cub holds at idle: 29 m/s and 100 m wide of the circle)
  // ...SLOW AND BANKED (A0 16 Dec: 8 m over the ground at w11 on the Cessna's 250 m circle is none in wind): the circle is flown at the approach
  // speed itself with the landing flap coming out, at 26 deg of bank (the stall 5 % up, the approach speed still 1.2 x it), on the radius that
  // speed turns WITH THE DAY'S WIND behind it. BOWL_CL is the room asked of a circle: one with less is taken only when none has it
  const BOWL_BANK = Math.max(bankLim, 0.45), BOWL_CL = 30;
  const bowlPlan = (F, Diaf, to) => {
    if (!world || typeof world.terrainH !== 'function') return null;
    const gear = (gearH ?? restH0) || 0, hAim = aimAlt();
    const top = (x, z) => groundH(x, z) + (world.canopyH ? world.canopyH(x, z, 8) : 0);
    let dMax = 0, through = false;
    for (let d = 100; d <= Diaf; d += 20) {
      let h = -1e9; for (const c of [-12, 0, 12]) { const q = wp(F, ap.xAim - d, c); h = Math.max(h, top(q[0], q[1])); }
      const cl = hAim - gear + d * ap.gs - h;
      if (!through && cl >= (d < 250 ? 2 : 8)) dMax = d; else through = true;
      if (cl < 2) break;
      if (d + 20 > Diaf) return null;                            // the whole final is over the ground
    }
    const wB = windAt(to, 100), vD = ap.VAppr * ST.VapprK + Math.hypot(wB[0], wB[1]), R0 = Math.max(120, 1.1 * vD * vD / (9.81 * Math.tan(BOWL_BANK)));
    let best = null;
    for (let d = Math.max(200, 10 * ap.VAppr); d <= dMax; d += 25) for (let k = 0; k < 4; k++) for (const sg of [1, -1]) {
      const R = R0 * (1 + 0.15 * k), P0 = wp(F, ap.xAim - d, 0), x0 = P0[0] - sg * R * F.uz, z0 = P0[1] + sg * R * F.ux, hJ = hAim + d * ap.gs;
      const a0 = Math.atan2(P0[1] - z0, P0[0] - x0);
      let cl = 1e9, rim = -1e9;
      for (let i = 0; i < 36; i++) { const a = a0 - sg * i * Math.PI / 18;   // i x 10 deg of turn still to fly
        for (const f of [0.85, 1, 1.15]) cl = Math.min(cl, hJ - gear + BOWL_G * R * i * Math.PI / 18 - top(x0 + R * f * CORE_MATH.cos(a), z0 + R * f * CORE_MATH.sin(a)));
        for (const f of [1.5, 2.2, 3.2]) rim = Math.max(rim, top(x0 + R * f * CORE_MATH.cos(a), z0 + R * f * CORE_MATH.sin(a))); }
      const v = (cl >= BOWL_CL + 2 ? 100 : 0) + Math.min(cl, BOWL_CL + 10) + 0.01 * d - 2 * k;     // over 40 m the longer final and the tighter (cheaper) circle
      if (!best || v > best.v) best = { v, d, R, sg, x: x0, z: z0, ix: P0[0], iz: P0[1], hJ, clear: cl, hTop: Math.max(rim + 60, hJ + BOWL_G * R * 2 * Math.PI) };
    }
    return best && best.clear > 5 ? best : null;
  };
  const patternLegs = (P, sJoin, side) => {
    const F = P.F, c = side * P.W;
    P.side = side;
    return [
      { name: 'DOWNWIND', A: wp(F, sJoin, c), B: wp(F, P.sIaf, c), h: P3_ && !ap.report.card ? Math.min(P.hC, P.hIaf + P.gD * P.W) : P.hC, V: P3_ && !ap.report.card ? 'pattern' : 'cruise', prof: P3_ && !ap.report.card, rest: P.W },   // (a test card asks the downwind's height and speed: flown level, as asked)
      { name: 'BASE', A: wp(F, P.sIaf, c), B: wp(F, P.sIaf, 0), h: P3_ ? P.hIaf : P.hC, V: 'turn', prof: P3_, rest: 0 },
      { name: 'FINAL', A: wp(F, P.sIaf, 0), B: wp(F, P.sAim, 0) },
    ];
  };
  // G710: EACH LEG'S HEIGHT AS IT WILL BE FLOWN, planned when the legs are: legAlt's rule (the leg's
  // height over the datum, raised to 2 hSafe (40 m at least) over the ground a 1.5 km look-ahead sees
  // anywhere along the leg - the union of every look-ahead from A to B), the enroute leg's cruise and
  // hClear; the FINAL from the slope's height at its start (never above the leg before it) down to
  // the ground at the aim. `hPlan` (MSL) at B, `hPlanA` at A, `gB` the ground under B. The live
  // target of the active leg (ap.intent.h) is the pilot's own, read every step.
  const planLegH = (legs) => {
    const hasT = !!(world && typeof world.terrainH === 'function');
    let prev = null;
    for (const L of legs) {
      if (!L.A || !L.B) continue;
      if (L.drawn) { prev = L.hPlan; continue; }   // G2120: a drawn leg's heights are the drawing's (routeStart)
      if (L.prof && ap.plan) {   // G3914: the height the leg's flown at, one rule (legAlt): never the ground 1.5 km past its end
        const P = ap.plan;
        L.gB = hasT ? Math.round(groundH(L.B[0], L.B[1])) : ap.altRef;
        L.hPlan = Math.round(ap.altRef + Math.min(P.hC, P.hIaf + P.gD * L.rest));
        L.hPlanA = prev != null ? prev : Math.round(ap.altRef + P.hC);
        L.dDes = P.gD > 0 ? Math.max(0, (L.hPlanA - L.hPlan) / P.gD) : 0;   // (the descent's length before B: the 3-D line draws it where it is flown)
        prev = L.hPlan;
        continue;
      }
      const dx = L.B[0] - L.A[0], dz = L.B[1] - L.A[1], len = Math.hypot(dx, dz) || 1e-9, ux = dx / len, uz = dz / len;
      L.gB = hasT ? Math.round(groundH(L.B[0], L.B[1])) : ap.altRef;
      if (L.name === 'FINAL') {
        L.hPlan = L.gB;
        L.hPlanA = Math.round(Math.min(prev != null ? prev : Infinity, L.gB + len * (ap.gs || 0.06)));
        continue;
      }
      // the highest ground from A to B + 1.5 km (every 150 m), and over B's own 1.5 km look-ahead
      let top = -1e9, topB = -1e9;
      if (hasT) {
        const reach = len + 1500, n = Math.max(6, Math.ceil(reach / 150));
        for (let k = 0; k <= n; k++) { const d = reach * k / n, h = groundH(L.A[0] + ux * d, L.A[1] + uz * d); top = Math.max(top, h); if (d >= len) topB = Math.max(topB, h); }
      }
      const base = ap.altRef + (L.h != null ? L.h : ap.hCruise);
      if (L.enroute) {
        // the enroute leg cruises (the departure's cruise height or the terrain's hClear) and arrives at
        // the circuit height at its end (ENROUTE's own descent, 800 m before the entry)
        L.hCruiseLeg = Math.round(Math.max(Math.max(ap.route.from.elev + A.hCruise, base), top + (A.hClear ?? 130)));
        L.hPlan = Math.round(Math.max(base, topB + (A.hClear ?? 130)));
        L.hPlanA = L.hCruiseLeg;
        // G2125 PILOT-PROFILE: THE TRIP'S VERTICAL PROFILE (44_vprofile.js), planned once for the leg - the climb from
        // here, a cruise that clears the whole leg's highest top (terrain, water, trees, houses) by hClear, the descent
        // onto the circuit height - and flown (ENROUTE below); the old look-ahead floor is the fallback without a world
        const vp = vpPlanLeg(L, base);
        if (vp) {
          Object.defineProperty(L, 'vp', { value: vp, enumerable: false, configurable: true, writable: true });   // (not cloned with the intent)
          L.vpSum = { cruise: vp.cruise, toc: vp.toc, tod: vp.tod, minClear: vp.minClear, climbLimited: vp.climbLimited, gClimb: vp.gClimb, endShort: vp.endShort };
          L.hCruiseLeg = vp.cruise; L.hPlanA = Math.round(vp.h[0]); L.hPlan = Math.round(vp.h[vp.n - 1]);
        }
      } else {
        L.hPlan = Math.round(Math.max(base, top + Math.max(2 * A.hSafe, 40)));
        L.hPlanA = prev != null ? prev : L.hPlan;
      }
      prev = L.hPlan;
    }
  };
  // G2125 PILOT-PROFILE: an enroute leg's profile (VPROFILE.plan, 'trip'): from the aeroplane's height now to the
  // circuit height `hEnd` at the leg's end; the cruise at least the departure's circuit height (A.hCruise over its
  // field, the old rule) and hClear (130 m) over the leg's highest top; the climb planned at 0.7 of the measured
  // gradient, the descent at 5 % (the old rule) - 2.5 x that at most, the hClear easing to the circuit's own
  // 2 hSafe (40 m at least) over the last 3 km
  const vpPlanLeg = (L, hEnd) => {
    if (typeof VPROFILE !== 'object' || !world || typeof world.terrainH !== 'function' || !L || !L.A || !L.B) return null;
    const S = sheetOf();
    try {
      return VPROFILE.plan(world, [{ name: L.name, A: L.A, B: L.B }],
        { h0: sim.cgPos()[1], hEnd, hMin: Math.max(ap.route.from.elev + A.hCruise, hEnd), margin: A.hClear ?? 130, marginEnd: Math.max(2 * A.hSafe, 40),
          gClimb: 0.7 * ((S && S.gammaClimb) || 0.08), gDesc: 0.05, gDescMax: 0.125,
          gClimbMax: gammaGA() },   // G2520: a field above is climbed to at what the aeroplane makes (the escape's 0.8 of the measured)
        { lookLast: 0, taper: 3000, endLevel: 800 });
    } catch (e) { return null; }
  };
  const startLegs = (legs) => { ap.legs = legs; ap.legI = 0; ap.trackHold = false; airPath = null; planLegH(legs); if (P3_) buildAirPath(legs, null); };   // (G3914: its fillets, L.rB, for the drawn line at once)
  // P0.6: THE CIRCUIT AS ONE PATH. The legs' corners become patternPath's
  // nodes with the fillet radius the aeroplane turns at each corner's speed
  // (the leg's own: cruise / turn / the approach speed on the last corner)
  // at the planned bank; the path is sampled at 5 m and followed by L1. The
  // first node is the aeroplane's own position when the first leg starts
  // there (the crosswind leg begins one radius ahead; the path's first
  // corner IS that turn). `airPathLegOf[k]` = the leg each corner ends.
  const buildAirPath = (legs, from) => {
    if (!legs || !legs.length || typeof patternPath !== 'function') return null;
    const bC = Math.min(bankLim, A.bankClimb ?? 0.35);
    const nodes = [], ids = [];
    const add = (x, z, r) => { const id = 'p' + nodes.length; nodes.push({ id, x, z, kind: 'air', r }); ids.push(id); };
    // G2120: a drawn leg's own speed - and a drawn leg with none is flown at the cruise (case 'ROUTE'), so it is filleted
    // at the cruise: it fell through to VAppr, and the metal Cessna (49.6 m/s, its turn ~590 m) chased a 178 m fillet
    // 36-46 deg behind it, the path's stepping target a rudder sawtooth (13.5 reversals / min on the route)
    const speedOf = L => L.drawn ? routeVleg(L) : typeof L.V === 'number' ? L.V : L.V === 'turn' ? VTurnLeg() : L.V === 'pattern' ? VPatLeg() : L.V === 'climb' ? ap.VClimb : L.V === 'cruise' ? ap.VCruise : ap.VAppr;
    // P0.8: the fillet is followed over the GROUND (L1 on the ground track),
    // so it is planned at the ground speed a turn can reach — the airspeed
    // plus the wind (the beaver / twin in 2 m/s across crossed the crosswind
    // leg by 190-240 m on a fillet planned in still air); a wider fillet is
    // always flyable, the aeroplane banks a little less
    const wv = windAt(ap.route.to || ap.route.from, 30), wMag = Math.hypot(wv[0], wv[1]);
    // P1.F: the turn is flown over the ground at the TRUE airspeed plus the
    // wind — the plan's speeds are indicated (EAS); on the hot day (35 C,
    // sigma 0.9) the true speed is 5 % higher and the radius 10 %
    const easK = (sim.out && sim.out.easK) || 1;
    const rOf = (Vl, climbing) => (Vl / easK + wMag) * (Vl / easK + wMag) / (9.81 * Math.tan(climbing ? bC : bankLim)) * 1.05;
    if (from) add(from[0], from[1], 0);
    for (let k = 0; k < legs.length; k++) {
      const L = legs[k], N = L.bowl ? null : legs[k + 1];         // (BOWL-LAND: the path ends at the circle, no corner onto the final)
      if (!L.A || !L.B) continue;
      // a leg's start that is not the previous leg's end is a corner too (the
      // crosswind leg's start, one radius ahead of the aeroplane): it fillets
      if (!nodes.length || Math.hypot(nodes[nodes.length - 1].x - L.A[0], nodes[nodes.length - 1].z - L.A[1]) > 1) add(L.A[0], L.A[1], nodes.length ? rOf(speedOf(L), k === 0 && climbMode) : 0);
      // the corner at B turns into N at the speed the SLOWER of the two legs asks
      const Vc = N ? Math.min(speedOf(L), speedOf(N)) : speedOf(L);
      // PILOT-REDS (A0's (a')): a drawn corner over 120 deg is flown over, not filleted (38c_route ROUTE_FLYOVER_T)
      const flyOver = !!(N && L.drawn && N.drawn && N.A && N.B && routeTurnOf(L.A, L.B, N.B) > ROUTE_FLYOVER_T);
      add(L.B[0], L.B[1], N && !flyOver ? rOf(Vc, k === 0 && climbMode) : 0);
      if (P3_) L.rB = N ? Math.round(rOf(Vc, k === 0 && climbMode)) : 0;   // G3914: the 3-D line's fillet, the path's own
      if (L.bowl) break;
    }
    if (nodes.length < 2) return null;
    let len = 0; for (let k = 1; k < nodes.length; k++) len += Math.hypot(nodes[k].x - nodes[k - 1].x, nodes[k].z - nodes[k - 1].z);
    return patternPath({ nodes, fillet: 0 }, ids, Math.max(5.0, len / 3500), null);   // GP_MAXPTS is 4000
  };

  // ---- the ground planner ---------------------------------------------------------
  // From the pose it is given: the take-off direction, then the route. Every
  // route ends on a hold; every route the follower is handed begins AHEAD of
  // the nose (a U-turn is inserted at the pose when it would not).
  const setTakeoffDir = (t) => {
    ap.frame = mkFrame(ap.route.from, -t[0], -t[1]);
    ap.dirX = -1;
    ap.takeoffDir = t;
  };
  // G2490 ALTIPORT-TAXI: THE TURN-AROUND KEEPS ITS WINGS OFF WHAT STANDS THERE. The game (8 Oct, the user's Cub): landed
  // uphill at the Skyline altiport, the slope roll-on stopped it on the level part 33 m from the top end - 6 m short of
  // the U-turn the pattern draws there (l1a, 27 m in) - and the route back down was joined from that pose: a 2.7 m fillet
  // at l1a and 6.5 m at l1b, for wheels that steer an 11.3 m circle. The follower ran 8 m wide of it and the CG went into
  // the tram station's corner 4.9 m off the strip's edge (a fus member broke, 13 s into the leg). Nothing measured the
  // turn against what stands there: the pattern's routes are held to the buildings by GATE TAXICLEAR's census on their
  // drawn centreline (the U-turn from 27 m in passes the station at 8.96 m, the Cub's need 8.35), never the join from
  // where a landing stopped, nor the swing of a bend tighter than the wheels. Here, at a turn-around on the strip, the
  // route is swept as the aeroplane will drive it - the CG's track +- the half-span + 3 m (the user's margin), + the
  // wheels' shortfall (RgMin - the bend's radius) about every bend tighter than they steer - against the solid things
  // the world holds (world.obstacles: what the page registered, every column whatever its height). Touching one, the turn
  // on the spot at the pose is weighed - the airframe's own reach about the CG + the CG's walk in it (the Cub's 2.6 m,
  // a tricycle's 4.5 m: G1938 / G1949's measures) + 3 m - then the centreline to the route's hold: the clearer of the two
  // is flown; neither clear is said (taxi-clearance). With nothing near, nothing changes (the route, to the bit)
  const TURN_MARGIN = 3.0, solidBuf = [];
  const solidAt = (x, z) => {
    const R = world && world.obstacles;
    if (!R || typeof R.near !== 'function' || typeof OBSTACLES === 'undefined' || !OBSTACLES.planDist) return Infinity;
    R.near(x, z, solidBuf);
    let m = Infinity;
    for (const id of solidBuf) {
      const r = R.get(id);
      if (!r || !r.shape || Math.hypot(r.x - x, r.z - z) - r.shape.xr > m) continue;
      const d = OBSTACLES.planDist(r, x, z); if (d < m) m = d;
    }
    return m;
  };
  // the least of (the solid thing's distance - the band) over a path's points: { d, x, z } (d < 0: inside the band)
  const sweepOf = (pts, band) => {
    let w = { d: Infinity, x: NaN, z: NaN };
    for (let k = 0; k < pts.length; k++) { const q = pts[k], d = solidAt(q.x, q.z) - band(k); if (d < w.d) w = { d, x: q.x, z: q.z }; }
    return w;
  };
  // the bends of a path the wheels cannot steer, and the band its swept wings take: the half-span + the margin, + the
  // wheels' shortfall over the stretch they run wide of such a bend (a radius before it, two after)
  const bandOf = (P, half) => {
    const tight = [];
    for (let k = 0; k < P.length; k++) if (Math.abs(P[k].kap) > 1 / RgMin) tight.push(k);
    return k => {
      let sw = 0;
      for (const j of tight) if (P[k].s >= P[j].s - RgMin && P[k].s <= P[j].s + 2 * RgMin) sw = Math.max(sw, RgMin - 1 / Math.abs(P[j].kap));
      return half + TURN_MARGIN + sw;
    };
  };
  // A TURN-AROUND is a route that comes back past 150 deg of the nose in its first 80 m (a U-turn at the pose, the
  // pattern's own U-turn joined from where the aeroplane stopped). Its alternatives, each swept the same way: the turn on
  // the spot HERE, or - its wings not clear here - at the first spot ahead along the centreline where they are (rolled
  // on to, straight, 3 m steps, short of the strip's end by the turn's own reach), then either straight on along the
  // centreline to the route's hold (when the hold faces the way the turn leaves the aeroplane) or the route's own nodes
  // after its reversal (the pose's U-turn corners dropped), joined from the spot. The clearest is flown; where several
  // clear, the turn here before a roll on, and the centreline before the route's nodes.
  // -> null (no turn-around, or the route clears), else { turn, first (the roll on, or null), then (the path after the
  // turn), at (the path handed to the follower now), hdg, route, pose, why }
  // PILOT-REDS (22 Dec, GATE TAXICLEAR 11a): THE PATTERN'S U-TURN AT AN END, MOVED IN OFF THE SOLID THINGS THERE. The lane
  // U-turn (25_airfield sitePattern: la / lb 27 kIn from the end, lc 51 kIn) is drawn from the strip alone; a solid thing ON
  // the strip's end is met by its footprint, never its centre (the user, 15 Dec: "leave the shed - the plane is wrong").
  // The metal Cessna on Cabin Lake Meadow (w11, 235 x 7 m) backtracked to end1 and turned 14.4 m from it, where the field
  // shed s82 covers the strip's last 5.88 m: drawn 3.09 m off the shed, the wheels' widening of a 2 m-wide U-turn 1.24 m
  // into it (all eight of its poses that ride that U-turn). Swept as turnAtPose sweeps a route (the half-span + the
  // margin + the wheels' shortfall, bandOf) and fouled there, the U-turn's three corners move in along the strip, 1 m
  // at a time, until the sweep clears - never past the next node in (d), never over 24 m; nothing near, nothing moves
  // (the route, to the bit). -> the pattern to build the path on (PN itself, or a copy with the corners moved)
  const uturnIn = (PN, ids, frm) => {
    const R = world && world.obstacles;
    if (!R || !(R.count > 0) || !isFinite(RgMin) || typeof patternPath !== 'function') return PN;
    const ia = ids.findIndex(id => /^l[01]a$/.test(id));
    if (ia < 0) return PN;
    const T = ids[ia][1], byId = {};
    for (const n of PN.nodes) byId[n.id] = n;
    const la = byId['l' + T + 'a'], lb = byId['l' + T + 'b'], lc = byId['l' + T + 'c'], dn = byId['d' + T];
    if (!la || !lb || !lc || !dn || ids[ia + 1] !== lb.id || ids[ia + 2] !== lc.id) return PN;
    const half = patOpts.half || 6, mk = nodes => { try { return patternPath(Object.assign({}, PN, { nodes }), ids, 1.0, frm); } catch (e) { return null; } };
    const p0 = mk(PN.nodes);
    if (!p0 || !p0.pts || sweepOf(p0.pts, bandOf(p0.pts, half)).d >= 0) return PN;
    const ix = dn.x - lc.x, iz = dn.z - lc.z, il = Math.hypot(ix, iz) || 1e-9, u = [ix / il, iz / il];
    for (let dd = 1; dd <= Math.min(24, il - 3); dd += 1) {
      const nodes = PN.nodes.map(n => (n === la || n === lb || n === lc) ? Object.assign({}, n, { x: n.x + u[0] * dd, z: n.z + u[1] * dd }) : n);
      const p = mk(nodes);
      if (p && p.pts && sweepOf(p.pts, bandOf(p.pts, half)).d >= 0) return Object.assign({}, PN, { nodes, uturnIn: dd });
    }
    return PN;
  };
  const turnAtPose = (cg, nose, from, route, PN, ids) => {
    const R = world && world.obstacles;
    if (!R || !(R.count > 0) || !route || !route.pts || route.pts.length < 2 || !isFinite(RgMin)) return null;
    const P = route.pts, half = patOpts.half || 6, nH = Math.atan2(nose[1], nose[0]);
    let kR = -1;
    for (let k = 0; k < P.length && P[k].s < 80; k++) if (Math.abs(wrapPi(P[k].hdg - nH)) > 2.62) { kR = k; break; }
    if (kR < 0) return null;
    const wR = sweepOf(P, bandOf(P, half));
    if (wR.d >= 0) return null;
    // the strip's axis the way back (the turn's heading), and how far the strip goes on ahead of the nose
    const ux = CORE_MATH.cos(from.hdg), uz = CORE_MATH.sin(from.hdg), sgN = (nose[0] * ux + nose[1] * uz) >= 0 ? 1 : -1;
    const back = [-sgN * ux, -sgN * uz], hB = Math.atan2(back[1], back[0]);
    const sNow = (cg[0] - from.x) * ux + (cg[2] - from.z) * uz;
    let reach = 0;
    for (let i = 0; i < sim.n; i++) reach = Math.max(reach, Math.hypot(sim.p[i * 3] - cg[0], sim.p[i * 3 + 2] - cg[2]));
    const disc = reach + (trike ? 4.5 : 2.6) + TURN_MARGIN;
    const toEnd = (from.len || 0) / 2 - sgN * sNow;
    // the route's nodes after the reversal: the first node whose path point lies past where the path heads straight back
    let kB = kR; while (kB < P.length - 1 && Math.abs(wrapPi(P[kB].hdg - (nH + Math.PI))) > 0.35) kB++;
    const byId = {}; for (const n of PN.nodes) byId[n.id] = n;
    let rest = null;
    { let j0 = 0; const at = [];
      for (const id of ids) { const n = byId[id]; if (!n) { at.push(-1); continue; } let bi = j0, bd = Infinity; for (let j = j0; j < P.length; j++) { const d = (P[j].x - n.x) ** 2 + (P[j].z - n.z) ** 2; if (d < bd) { bd = d; bi = j; } } at.push(bi); j0 = bi; }
      const i0 = at.findIndex((k, i) => k >= kB && ids[i][0] !== '@');
      if (i0 >= 0) rest = ids.slice(i0); }
    const end = P[P.length - 1], hold = byId[ids[ids.length - 1]];
    const holdH = hold && typeof hold.hdg === 'number' ? hold.hdg : route.holdHdg;
    const mk = (nodes, list, frm) => { try { return patternPath(Object.assign({}, PN, { nodes }), list, 1.0, frm); } catch (e) { return null; } };
    const straight = (A, B, hdg) => mk([{ id: '@p', x: A[0], z: A[1], kind: 'pose' }, { id: '@h', x: B[0], z: B[1], kind: 'hold', hdg }], ['@p', '@h'], null);
    const cands = [];
    const tryAt = (L, first) => {
      const wD = { d: solidAt(L[0], L[1]) - disc, x: L[0], z: L[1] };
      const w1 = first ? sweepOf(first.pts, () => half + TURN_MARGIN) : { d: Infinity };
      const add = (then, kind) => {
        if (!then || !then.pts || then.pts.length < 2) return;
        const w2 = sweepOf(then.pts, bandOf(then.pts, half));
        const w = [wD, w1, w2].reduce((m, q) => (q.d < m.d ? q : m));
        const h0 = then.pts[Math.min(3, then.pts.length - 1)];
        // THE WAY ROUND: the CG walks ~2.3 m toward the side the nose turns to (the Cub at the altiport: 2.3 m right in a
        // right turn; a tricycle's 6-7 m, G1949) - the turn goes to the clearer side, the walk away from the nearer thing
        const lf = [-nose[1], nose[0]], pr = 3;
        const sg = solidAt(L[0] + lf[0] * pr, L[1] + lf[1] * pr) >= solidAt(L[0] - lf[0] * pr, L[1] - lf[1] * pr) ? 1 : -1;
        cands.push({ w, first, then, hdg: Math.atan2(h0.z - L[1], h0.x - L[0]), sg, kind, rank: cands.length });
      };
      // straight on along the centreline to the hold, the way the turn leaves the aeroplane
      const sH = (end.x - L[0]) * back[0] + (end.z - L[1]) * back[1];
      if (sH > 5 && typeof holdH === 'number' && Math.abs(wrapPi(holdH - hB)) < 0.5) add(straight(L, [end.x, end.z], holdH), 'centreline');
      else if (sH <= 5 && typeof holdH === 'number' && Math.abs(wrapPi(holdH - hB)) < 0.5 && (from.len / 2 + sgN * ((L[0] - from.x) * ux + (L[1] - from.z) * uz)) >= runNeeded())
        add(straight(L, [L[0] + back[0] * 3, L[1] + back[1] * 3], hB), 'lined');
      if (rest && rest.length) add(mk(PN.nodes, rest, L), 'route');
    };
    tryAt([cg[0], cg[2]], null);
    if (!cands.some(q => q.w.d >= 0)) {
      // the first spot ahead where the turn clears (and the roll to it)
      for (let d = 3; d <= toEnd - reach - 1.5; d += 3) {
        const L = [cg[0] - back[0] * d, cg[2] - back[1] * d];
        if (solidAt(L[0], L[1]) - disc < 0) continue;
        const first = straight([cg[0], cg[2]], L, nH);
        if (first) tryAt(L, first);
        if (cands.some(q => q.w.d >= 0)) break;
      }
    }
    if (!cands.length) return null;
    // the clearest; among the clear ones the first found (here before a roll on; the centreline before the route's nodes)
    const ok = cands.filter(q => q.w.d >= 0), best = ok.length ? ok[0] : cands.reduce((m, q) => (q.w.d > m.w.d ? q : m));
    const r1_ = v => Math.round(v * 10) / 10;
    const turn = best.w.d > wR.d;
    return { turn, first: turn ? best.first : null, then: best.then, at: turn ? (best.first || best.then) : route, hdg: best.hdg, sg: best.sg, kind: best.kind,
             route: { d: r1_(wR.d), x: r1_(wR.x), z: r1_(wR.z) }, pose: { d: r1_(best.w.d), x: r1_(best.w.x), z: r1_(best.w.z), disc: r1_(disc), roll: best.first ? r1_(best.first.len) : 0 },
             why: (turn ? 'turning round ' + (best.first ? Math.round(best.first.len) + ' m on' : 'here') + ' (then ' + (best.kind === 'route' ? 'the route' : 'the centreline') + ')' : 'the turn-around by the route') +
                  ' - the route\'s swept wings ' + r1_(-wR.d) + ' m into the ' + TURN_MARGIN + ' m margin of a solid thing at (' + Math.round(wR.x) + ', ' + Math.round(wR.z) + '), ' +
                  (turn ? 'the turn ' : 'the best turn on the spot ') + (best.w.d >= 0 ? 'clear by ' + r1_(best.w.d) + ' m' : r1_(-best.w.d) + ' m into it at (' + Math.round(best.w.x) + ', ' + Math.round(best.w.z) + ')') };
  };
  // TAXI-HOME: THE WAY IN. The site's way out to its join on the strip (c0 on the centreline, c1 on the lane), walked
  // backward to the stand: of the two ways, the one whose join lies ahead of the nose (the nearer, both ahead); neither
  // ahead (stopped past both joins), the nearer - the follower turns at the hairpin (its pivot, G3800). False (no stand,
  // no pattern, on the water, off the strip): the stop stands where it is, as before
  const planTaxiIn = (cg, nose) => {
    const to = ap.route && ap.route.to;
    if (!to || !ap.arrive || to.id !== ap.arrive.fieldId || sim.hydro || typeof patternPath !== 'function') return false;
    const PAT = ap.patOf(to);
    if (!PAT || !PAT.routes || !PAT.routes.out) return false;
    const byId = {}; for (const n of PAT.nodes) byId[n.id] = n;
    let best = null;
    for (const T of [0, 1]) {
      const ids = PAT.routes.out[T], jc = 'c' + T;
      if (!ids || !ids.length || !byId[ids[0]] || byId[ids[0]].kind !== 'stand') continue;
      const j = ids.indexOf(jc);
      if (j < 1) continue;
      const J = byId[jc], dx = J.x - cg[0], dz = J.z - cg[2], d = Math.hypot(dx, dz) || 1e-9;
      const ahead = (dx * nose[0] + dz * nose[1]) / d > 0.2;
      const q = { ids: ids.slice(0, j + 1).reverse(), d, ahead };
      if (!best || (q.ahead && !best.ahead) || (q.ahead === best.ahead && q.d < best.d)) best = q;
    }
    if (!best) return false;
    ap.path = patternPath(PAT, best.ids, 1.0, [cg[0], cg[2]]);
    if (!ap.path || !ap.path.pts || ap.path.pts.length < 2) { ap.path = null; return false; }
    // TAXI-HOME STOP: THE STAND IS A STOP - patternPath gives sStop (pathSpeed's 0.5 m/s^2 slow-down to 1.5 m short of the
    // end, the hold's law) only to a path ending on a hold; the way in ends on the stand, and the Cub reached it at 5.4 m/s,
    // went STOPPED 0.65 m off and rolled 10.8 m past (Game, the page leg on 39d1fe646, 11 Nov 18:05)
    ap.path.sStop = ap.path.len;
    ap.pathI = 0; ap.pivAt = null; ap.stopAfterLineup = false; ap.taxiIn = true;
    ap.budget = Math.max(ap.budget || 0, ap.t + 120 + 2 * ap.path.len / Math.max(1, A.taxiV ?? 5));
    say('taxi-in', 'taxiing in to ' + (ap.arrive.plotId ? 'its own stand' : 'the stand') + ', ' + Math.round(ap.path.len) + ' m');
    return true;
  };
  const planDeparture = (cg, nose) => {
    ap.pivAt = null;
    const from = ap.route.from;
    const PAT = ap.patOf(from);
    const half = (from.wid || 30) / 2;
    const need = runNeeded();
    const d0 = [snap(CORE_MATH.cos(from.hdg)), snap(CORE_MATH.sin(from.hdg))];
    // LAB-BACKTRACK (A0 22 Dec, fix 2; the Lab's test field, 2325 m): A LONG STRIP IS NOT BACKTRACKED TO ITS END. The way out to
    // the far end (routes.out[T] = the way onto the strip, then routes.back[T]: along the lane, the U-turn 27 m from the end,
    // the hold 110 m in) taxied 2.2 km on the test field before every take-off into an east wind. The lane, the U-turn and the
    // hold come in TOGETHER (the pattern's own shape, slid along the strip) until the run ahead of the hold is twice the run
    // this aeroplane needs and at least LB_RUN m - never past the point LB_ROOM m short of the way on, and only when it saves
    // LB_MIN m or more of the lane (both ways: twice that of taxi). A strip without that room keeps its far end to the bit.
    // Off the strip only (the way out from the stand); the take-off direction's taxi length (G772) is the way flown
    const LB_RUN = 800, LB_ROOM = 60, LB_MIN = 200;
    const shortBack = (T) => {
      if (!PAT || !PAT.routes || from.altiport) return null;
      const ids = PAT.routes.out[T], bk = PAT.routes.back[T];
      if (!ids || !bk || !bk.length) return null;
      const k0 = ids.indexOf(bk[0]);
      if (k0 < 1 || ids.slice(k0).join() !== bk.join()) return null;
      const byId = {}; for (const n of PAT.nodes) byId[n.id] = n;
      const u = T === 0 ? d0 : [-d0[0], -d0[1]], hN = byId[bk[bk.length - 1]], aN = byId[bk[0]], eN = byId[ids[k0 - 1]];
      if (!hN || !aN || !eN) return null;
      const sOf = n => (n.x - from.x) * u[0] + (n.z - from.z) * u[1];   // along the take-off way (its start end at -len / 2)
      const want = Math.max(2 * need, LB_RUN);
      const dS = Math.min(from.len / 2 - sOf(hN) - want, sOf(eN) - LB_ROOM - sOf(aN));
      if (!(dS >= LB_MIN)) return null;
      const nodes = PAT.nodes.concat(bk.map(id => Object.assign({}, byId[id], { id: '@lb' + id, x: byId[id].x + u[0] * dS, z: byId[id].z + u[1] * dS })));
      return { nodes, ids: ids.slice(0, k0).concat(bk.map(id => '@lb' + id)), dS };
    };
    const rx = cg[0] - from.x, rz = cg[2] - from.z;
    const along = rx * d0[0] + rz * d0[1];
    const cross = -rx * d0[1] + rz * d0[0];
    const onStrip = Math.abs(cross) <= half + 2 && Math.abs(along) <= from.len / 2 + 2;
    const w = windAt(from, 30);
    let t;
    // P1.A: with a runway model the take-off direction is SCORED (the wind,
    // the slope, the climb-out) with the nose as the tie-break; without one,
    // into wind when there is one, else the way the nose points
    const sgN = (nose[0] * d0[0] + nose[1] * d0[1]) >= 0 ? 1 : -1;
    const ahead = from.len / 2 - sgN * along;
    const enough = !onStrip || ahead >= need;                     // the run ahead of the nose suffices
    if (from.altiport && typeof from.landHdg === 'number') t = [-snap(CORE_MATH.cos(from.landHdg)), -snap(CORE_MATH.sin(from.landHdg))];   // GTRAM: an altiport is left downhill, whatever the wind
    else if (siteModelOf(from)) {
      // G772: off the strip, each direction's way out is measured (its route from here, as it would be flown)
      let tl = null;
      if (!onStrip && PAT && PAT.routes && typeof patternPath === 'function') {
        tl = [0, 1].map(T => { const ids = PAT.routes.out[T] || PAT.routes.back[T];
          if (!ids || !ids.length) return NaN;
          const sb = shortBack(T);   // LAB-BACKTRACK: the way it would be flown
          try { return sb ? patternPath(Object.assign({}, PAT, { nodes: sb.nodes }), sb.ids, 2.0, [cg[0], cg[2]]).len : patternPath(PAT, ids, 2.0, [cg[0], cg[2]]).len; } catch (e) { return NaN; } });
      }
      t = dirAt(from, enough ? nose[0] : -nose[0], enough ? nose[1] : -nose[1], 'takeoff', tl);
    }
    else if (Math.hypot(w[0], w[1]) > 0.7) t = dirAt(from, nose[0], nose[1], 'takeoff');   // (G2080: a take-off - the torque's side on the water)
    else if (enough) t = [d0[0] * sgN, d0[1] * sgN];
    else t = [-d0[0] * sgN, -d0[1] * sgN];
    t = wayTO(t, from);   // STOL-TO: the way that fits (wayTO; the planner's choice where both or neither do)
    const T = (t[0] * d0[0] + t[1] * d0[1]) >= 0 ? 0 : 1;
    setTakeoffDir(t);
    const sPos = rx * t[0] + rz * t[1];
    const runAhead = from.len / 2 - sPos;
    const lined = Math.abs(cross) <= 8 && (nose[0] * t[0] + nose[1] * t[1]) > 0.9;
    if (onStrip && lined && runAhead >= need) {
      ap.path = null; ap.stopAfterLineup = true;
      return 'STOP';
    }
    // G1938: ON A SHORT STRIP THE TURN-AROUND IS WHERE THE AEROPLANE STOPPED. Landed toward a one-way strip's closed
    // end (East Point: in over the sea, out over the sea), the Cub stood 20 m from the end facing it; the route
    // ran a lane U-turn 9 m from the end and back to the hold a quarter in (G527) - 113 m of the 150 ahead, and
    // the roll was rightly rejected. Under 300 m, on the centreline with at least the hold's run ahead (3/4 of
    // the strip), a taildragger turns on the spot (LINEUP's pivot) and rolls from there
    // G1949 (PILOT-ONE-2): ...AND SO DOES A TRICYCLE (owed by G1938). Its turn on the spot (LINEUP's pivot, below) is
    // the nosewheel at full lock and the inside toe brake: the C172 turns 180 deg in ~15 s with the CG moving 4.3 m at
    // most (scratch trk: 0.6 throttle, the stick at its taxi elevator) - on the strip, where the lane U-turn beside
    // East Point took it 9.1 m off the centreline
    // G2811: ...WHEREVER IT STOPPED, FACING THE END. The 3/4-of-the-strip-ahead test predates G2450's roll on to the end:
    // a taildragger facing the end the run starts from rolls on there and pivots, so the whole strip is its run however
    // far short of the end it stopped. Without it, a stop under 3/4 fell through to the pattern's route and its lane U-turn
    // at the pose - on Jumbo Mine (250 m) the user's Cub, stopped 162 m from the end (88 m ahead, 187.5 needed; master's
    // stopped 61 m from it, 189 ahead: a 1.5 m margin), ran into an obstacle beside the strip 7.5 s into that U-turn
    // (10 g, 82 members broken). A tricycle pivots where it stands (G1949): it keeps the test
    const facingEnd = !trike && (nose[0] * t[0] + nose[1] * t[1]) < -0.2;
    // STRIP-LANE 2 (Pilot, 10 Nov SET2): A ROUGH STRIP TURNS ROUND LIKE A SHORT ONE, ON ITS CENTRELINE. The lane U-turn at
    // the pose swings out to the old lane (the C172 on w3: v 6.9 m) and back to the rough lane in a 300 m diagonal - its
    // propeller struck a stone at v 3.3 m, outside DIRT-STRIP's rolled band (3 m). On a strip carrying `micro` the turn is
    // the short strip's: on the spot where it stands, or on along the centreline to the end; over 300 m the run it needs
    // (not 3/4 of the strip) is the test and the roll on is only for a run ahead short of it. Under 300 m, to the bit
    const tightS = (from.len || 1100) < 300, roughS = stripRoughOf(from);
    if (onStrip && isFinite(RgMin) && (tightS || roughS) && Math.abs(cross) <= 4 &&
        (tightS ? (runAhead >= 0.75 * (from.len || 1100) || facingEnd) : (!trike && (runAhead >= need || facingEnd)))) {
      ap.path = null; ap.stopAfterLineup = true;
      // G2450 EAST-POINT-DEPART: ...BUT NOT SHORT OF THE END. A short strip is left from its very end (the user's Cub at
      // East Point stopped 37 m from the closed end in the game, turned there and rolled from 37.3 m in, downwind -
      // 'will not reach Vr', twice). Facing the end the run starts from, a taildragger rolls on along the centreline to
      // the turn's spot - its half-span + 1.5 m from the end (the wing's sweep stays over the strip) - and turns
      // there (LINEUP's creep, then the pivot); a tricycle has its own set-up (LINEUP, G1949: 8 m short)
      ap.pivSpot = null;
      if (!trike && (nose[0] * t[0] + nose[1] * t[1]) < -0.2 && (tightS || runAhead < need)) {
        const spot = pivRoom(), dEnd = sPos + from.len / 2;
        if (dEnd > spot + 3) ap.pivSpot = { x: from.x - t[0] * (from.len / 2 - spot), z: from.z - t[1] * (from.len / 2 - spot), spot, from: Math.round(dEnd) };
      }
      return 'LINEUP';
    }
    // G2811: ...AND FACING THE TAKE-OFF WAY WITH TOO LITTLE AHEAD: BACK ALONG THE CENTRELINE. A one-way short strip
    // landed and left the same way (Jumbo Mine, 250 m: in and out the same direction) leaves the aeroplane facing its
    // take-off with the start end behind it. Under 3/4 of the strip ahead, the pattern's route back begins with a lane
    // U-turn at the pose - the user's Cub on its 0.95 notch, stopped 161.7 m from the far end (88 m behind it), ran into
    // an obstacle beside the strip 7.5 s into it (10 g; master's, 189 m ahead, went from where it stood). A taildragger
    // turns on the spot instead (TAXI's G1938 pivot toward a point behind), taxis back along the centreline to the turn's
    // spot at the start end (its half-span + 1.5 m in) and turns there (LINEUP's roll on, then its pivot): the whole strip
    // (STRIP-LANE 2: ...and on a rough strip; over 300 m it turns where the run it needs + 30 m is ahead, not at the end:
    // w7's 1020 m at a rough strip's walking pace would outlast the taxi's own clock)
    if (!trike && onStrip && isFinite(RgMin) && (tightS || roughS) && Math.abs(cross) <= 4 && (nose[0] * t[0] + nose[1] * t[1]) > 0.2) {
      const spot = pivRoom(), sEnd = tightS ? -(from.len / 2) + spot : Math.max(-(from.len / 2) + spot, from.len / 2 - need - 30);
      if (sPos - sEnd > spot + 3) {
        ap.path = null; ap.taxiPath = null; ap.stopAfterLineup = true;
        ap.taxiTgt = [from.x + t[0] * sEnd, from.z + t[1] * sEnd];
        ap.pivSpot = { x: ap.taxiTgt[0], z: ap.taxiTgt[1], spot, from: Math.round(sPos - sEnd + spot) };
        return 'TAXI';
      }
    }
    if (PAT && PAT.routes && typeof patternPath === 'function') {
      let ids = null, nodes = PAT.nodes;
      if (!onStrip) ids = PAT.routes.out[T];
      const sb = !onStrip ? shortBack(T) : null;   // LAB-BACKTRACK: the lane, its U-turn and the hold brought in along a long strip
      if (!onStrip) ap.backCut = sb ? Math.round(sb.dS) : 0;   // (read by GATE LABEND: the metres the turn-round came in; no verdict - a plan, not an event)
      if (sb) { ids = sb.ids; nodes = sb.nodes; }
      if (!ids) ids = PAT.routes.back[T];
      if (ids && ids.length) {
        const byId = {}; for (const n of PAT.nodes) byId[n.id] = n;
        const n0 = byId[ids[0]];
        if (n0 && onStrip) {
          const vx = n0.x - cg[0], vz = n0.z - cg[2], vl = Math.hypot(vx, vz) || 1e-9;
          const cosA = (vx * nose[0] + vz * nose[1]) / vl;
          if (cosA < -0.2 && vl > 60) {
            // THE U-TURN AT THE POSE: out to the lane opposite the route's
            // first node, a half-circle of the lane's radius across the
            // strip, back along the node's own lane — the pattern's own
            // U-turn shape (25_airfield.js), drawn where the aeroplane is
            // STRIP-LANE 2: ON A ROUGH STRIP A TRICYCLE U-TURNS IN THE PAD AHEAD. Its wheel turn swings the CG 8.8 m and its
            // pivot 4.3 m (G1949) - neither fits the 3 m band; DIRT-STRIP's turnaround pads (each end to 66 kIn + 4 m in, the
            // whole width under the band's cap, their kIn: len < 300 ? max(0.3, len / 440) : 1) do. It rolls on along the
            // centreline to 27 kIn from the end ahead, turns there at the runway lane and is back on the route's own lane
            // 60 kIn from that end ('@ud', still in the pad) - not a diagonal down the strip (the C172 on w3 at v 3.3 m: a
            // stone). A taildragger here (it pivots, G1938, shortHere) keeps the rough lane. Elsewhere, to the bit
            const trikePad = trike && roughS && !tightS;
            const kInP = Math.max(0.3, Math.min(1, (from.len || 1100) / 440));
            const lane = (roughS && !trikePad) ? Math.min(GP_LANE_ROUGH, half - 2.5) : Math.min(12, half - 2.5);
            const nrm = [-t[1], t[0]];
            const latN0 = (n0.x - from.x) * nrm[0] + (n0.z - from.z) * nrm[1];
            const sideN0 = latN0 >= 0 ? 1 : -1;
            const cN = (rx * nrm[0] + rz * nrm[1]);
            const L1 = trikePad ? Math.max(12, (from.len || 1100) / 2 - 27 * kInP - (rx * nose[0] + rz * nose[1])) : 30;
            const ua = [cg[0] + nose[0] * L1 + nrm[0] * (-sideN0 * lane - cN),
                        cg[2] + nose[1] * L1 + nrm[1] * (-sideN0 * lane - cN)];
            const ub = [ua[0] + nrm[0] * 2 * sideN0 * lane, ua[1] + nrm[1] * 2 * sideN0 * lane];
            const uc = [ub[0] - nose[0] * 2 * lane, ub[1] - nose[1] * 2 * lane];
            nodes = PAT.nodes.concat([
              { id: '@ua', x: ua[0], z: ua[1], kind: 'taxi', r: lane },
              { id: '@ub', x: ub[0], z: ub[1], kind: 'taxi', r: lane },
              { id: '@uc', x: uc[0], z: uc[1], kind: 'taxi', r: 12 }]);
            ids = ['@ua', '@ub', '@uc'].concat(ids);
            if (trikePad) {
              const ud = [uc[0] - nose[0] * 33 * kInP + nrm[0] * (latN0 - sideN0 * lane), uc[1] - nose[1] * 33 * kInP + nrm[1] * (latN0 - sideN0 * lane)];
              nodes.push({ id: '@ud', x: ud[0], z: ud[1], kind: 'taxi', r: 12 });
              ids.splice(3, 0, '@ud');
              // ...and the roll on stays on the centreline to the pad's inner edge ('@u0', 60 kIn from the end): a straight
              // line to '@ua' drifted out to v -5 over the 70 m before the pad (the 10 Nov re-fly, w3)
              const L0 = L1 - 33 * kInP;
              if (L0 > 5) {
                nodes.push({ id: '@u0', x: cg[0] + nose[0] * L0 - nrm[0] * cN, z: cg[2] + nose[1] * L0 - nrm[1] * cN, kind: 'taxi', r: 12 });
                ids.unshift('@u0');
              }
            }
          }
        }
        const P2 = onStrip ? uturnIn(Object.assign({}, PAT, { nodes }), ids, [cg[0], cg[2]]) : Object.assign({}, PAT, { nodes });   // PILOT-REDS: uturnIn
        ap.path = patternPath(P2, ids, 1.0, [cg[0], cg[2]]);
        // G2490 ALTIPORT-TAXI: a turn-around on the strip swept against what stands there (turnAtPose, above)
        if (onStrip) { ap.pivAt = turnAtPose(cg, nose, from, ap.path, P2, ids); if (ap.pivAt) ap.path = ap.pivAt.at; }
        ap.pathI = 0; ap.stopAfterLineup = true;
        return 'TAXI';
      }
    }
    if (!onStrip && ap.taxiOut) {
      const path = ap.taxiOut.map(pp => [pp[0], pp[1]]);
      ap.taxiTgt = path.shift(); ap.taxiPath = path; ap.path = null;
      return 'TAXI';
    }
    const sStart = Math.max(-from.len / 2 + 25, from.len / 2 - need - 25);
    ap.taxiTgt = [from.x + t[0] * sStart, from.z + t[1] * sStart];
    ap.taxiPath = null; ap.path = null;
    return 'TAXI';
  };

  // G771: WHERE THE TAXI WOULD END. planDeparture run from the live pose (the stand, where the taxi
  // begins) exactly as DEPART runs it - the same take-off direction (the wind, the slope, the climb-out,
  // the nose as the tie-break) and the same route - and the route's END read off it: the hold the path
  // stops on, the centreline under the last taxi point (the legacy point list's rolling line-up), the
  // computed backtrack target, or the centreline under the aeroplane when it is already lined up. The
  // heading is the take-off direction, which is where HOLD hands the aeroplane to ROLL. The pilot's plan
  // is put back as it was: this asks, it does not fly. Needs ap.route (setRoute / departFrom first).
  ap.lineupPose = () => {
    const [xA] = sim.axes(), cg = sim.cgPos();
    const nl = Math.hypot(xA[0], xA[2]) || 1e-9, nose = [-xA[0] / nl, -xA[2] / nl];
    const keep = { frame: ap.frame, dirX: ap.dirX, takeoffDir: ap.takeoffDir, path: ap.path, pathI: ap.pathI,
                   stopAfterLineup: ap.stopAfterLineup, taxiTgt: ap.taxiTgt, taxiPath: ap.taxiPath };
    try {
      const from = ap.route.from;
      const ux = CORE_MATH.cos(from.hdg), uz = CORE_MATH.sin(from.hdg);
      const onC = (x, z) => { const s = (x - from.x) * ux + (z - from.z) * uz; return [from.x + ux * s, from.z + uz * s]; };
      // ALTI-LINEUP: where HOLD's backtrack takes a taildragger on an altiport under 300 m - the turn's spot at the upper end (8 m or more
      // of strip behind the pose): applied to EVERY answer below, so the skip is the taxi's end, never a different start (LINEUP w4)
      // LINEUP-SHORT (World, WS-541 zones: w17 / w24 given stands with a taxiOut; w18 red on master): ...AND EVERY SHORT STRIP, BY HOLD'S
      // OWN TEST. PILOT-UNIFY backtracks a taildragger under 300 m from the hold whose take-off does not fit ahead (0.85 of the sheet's
      // run + the reserve over the strip left) with 20 m or more to gain - the skip handed it the hold where the stand's route meets
      // the strip, and HOLD went straight back to TAXI ('straight onto the hold' and 'roll inside 8 s' red). The pose takes HOLD's
      // condition to the letter (an altiport's top always, with 8 m; not in deep snow when the run fits - A0-SKIS), so the skip lands
      // where the taxi ends
      const topQ = (q, how, tD) => {
        // (STOL-TO 28 Dec: ...and HOLD's new backtrack, any aeroplane on wheels on any strip whose normal take-off does not fit ahead)
        const btQ = !LIFTOFF_OLD && !sim.hydro && !!tD && !normalFits(q[0], q[1], tD, from.len - ((q[0] - from.x) * tD[0] + (q[1] - from.z) * tD[1] + from.len / 2), from);
        if (btQ || (!trike && !sim.hydro && (from.len || 1100) < 300 && tD)) {
          const spot = pivRoom(), behind = (q[0] - from.x) * tD[0] + (q[1] - from.z) * tD[1] + from.len / 2, left = from.len - behind;
          const fitTO = 0.85 * (A.TORun ?? 500) + reserveOf();
          const cS = world && world.surface ? world.surface(q[0], q[1]) : -1;
          const deepS = typeof GROUND_SOFT !== 'undefined' && GROUND_SOFT[cS] && GROUND_SOFT[cS].bull;
          if ((btQ || fitTO > left || (from.altiport && !deepS)) && behind - spot >= (from.altiport ? 8 : 20))
            return [[from.x - tD[0] * (from.len / 2 - spot), from.z - tD[1] * (from.len / 2 - spot)], 'backtrack'];
        }
        return [q, how];
      };
      // ALREADY ON THE LINE: a start on the spawn identity (a strip with no stand - the game rolls from it
      // with no taxi at all) is lined up along the nose with HOLD's own run ahead (the need, capped at 0.7
      // of the strip). planDeparture's uncapped need would send a 340 m strip's spawn round to the far
      // hold, which leaves less than HOLD accepts - the skip must never be a longer way than no skip
      {
        const sg = (nose[0] * ux + nose[1] * uz) >= 0 ? 1 : -1;
        const al = (cg[0] - from.x) * ux + (cg[2] - from.z) * uz, cr = -(cg[0] - from.x) * uz + (cg[2] - from.z) * ux;
        const ahead = (from.len || 0) / 2 - sg * al;
        if (Math.abs(cr) <= Math.min(8, (from.wid || 30) / 2 - 1) && Math.abs(al) <= (from.len || 0) / 2
            && sg * (nose[0] * ux + nose[1] * uz) > 0.9 && ahead >= Math.min(runNeeded(), 0.7 * (from.len || 1100))) {
          const [q, how] = topQ(onC(cg[0], cg[2]), 'lined', [sg * ux, sg * uz]);
          return { x: q[0], z: q[1], hdg: Math.atan2(sg * uz, sg * ux), from: from.id || 'HOME', how };
        }
      }
      const next = planDeparture(cg, nose);
      const t = ap.takeoffDir;
      let q, how;
      if (next === 'STOP') { q = onC(cg[0], cg[2]); how = 'lined'; }
      else if (ap.path && ap.path.pts && ap.path.pts.length) {
        const e = ap.path.pts[ap.path.pts.length - 1]; q = [e.x, e.z]; how = 'hold';
      }
      else {
        const tg = (ap.taxiPath && ap.taxiPath.length) ? ap.taxiPath[ap.taxiPath.length - 1] : ap.taxiTgt;
        q = onC(tg[0], tg[1]); how = ap.taxiPath ? 'taxiOut' : 'backtrack';
      }
      [q, how] = topQ(q, how, t);
      return { x: q[0], z: q[1], hdg: Math.atan2(t[1], t[0]), from: from.id || 'HOME', how };
    } finally { Object.assign(ap, keep); }
  };

  // ---- the status line ----------------------------------------------------------
  const cond = (what, have, want, ok, unit) => ({ what, have, want, ok: !!ok, unit: unit || '' });
  const setStatus = (goal, conds) => {
    const L = PILOT_PHASES[ap.phase] || [ap.phase, ap.phase];
    ap.status = { phase: ap.phase, label: L[0], goal, conds: conds || [], since: phaseT,
                  gaN: ap.gaN, style: ST.name, afcs: ap.afcs,
                  // SKY chantier: the day's night (civil twilight ended); absent without a day
                  night: !!(world && world.day && world.day.isNight) };
  };
  // THE LIGHTS A PILOT FLIES WITH (SKY chantier) were written here as ap.lights (nav and
  // beacon from sunset to sunrise); since G436.12 the rule is the cockpit's (cockpit.js
  // CK.lightsRule - it runs under a hand too, and knows the height and the speed for the
  // landing and taxi lights). The status line keeps its `night` for the rail.

  ap.update = (dt) => {
    ap.t += dt; phaseT += dt;
    let pubH = null, pubN = null, pubX = null, pubZ = null;   // G710: the height asked and the point flown to, this step (ap.intent)
    const [xA, yU, zR] = sim.axes();
    const cg = sim.cgPos(), vcg = sim.cgVel();
    const c = sim.ctl, onG = sim.wheelsOnGround();
    // B5: THE DATUMS ARE LATCHED ON THE GROUND. restAlt / refAlt (and gearH
    // below) were latched on the FIRST update, wherever the aeroplane was: a
    // flight begun by hand and handed to the pilot at 300 m took 300 m as the
    // field and the CG's height over the terrain as its gear, and flared 300 m
    // up. On the wheels nothing changes (bit-identical for a ground start); in
    // the air the datum is the departure field's elevation + the design pose's
    // rest height (restH0), and gearH waits for the wheels.
    // (G381: the attitude filters start FROM the attitude — SV.sense's first step)
    if (ap.restAlt === null) {
      const r0 = onG > 0 ? cg[1] : ((ap.route && ap.route.from && ap.route.from.elev) || 0) + restH0;
      ap.restAlt = r0; ap.refAlt = r0;
    }
    const agl = cg[1] - ap.refAlt;
    fqStep(dt, onG, agl, vcg, xA, zR);
    if (ap.t >= FQ.nextT || FQ.phT === 0) { FQ.nextT = ap.t + 1; ap.report.quality = pilotFqSummary(FQ); }
    const F = ap.frame;
    const rxF = cg[0] - F.ox, rzF = cg[2] - F.oz;
    // G3914: the circuit height, once the sheet can be read (setCard's own height stands)
    if (P3_ && !hPatDone) {
      hPatDone = true;
      const S = sheetOf();
      if (ap.hCruise === A.hCruise) ap.hCruise = Math.max(A.hCruise, Math.min(A.hPat ?? 305, 150 * (A.VClimb || 20) * ((S && S.gammaClimb) || 0.08)));
    }
    const sAl = rxF * F.ux + rzF * F.uz;
    const sCr = -rxF * F.uz + rzF * F.ux;
    const o_ = sim.out;
    const Vg = Math.hypot(vcg[0], vcg[1], vcg[2]);
    const Vt = Math.hypot(vcg[0] - (o_.windX || 0), vcg[1] - (o_.windY || 0), vcg[2] - (o_.windZ || 0));
    const V = Vt * (o_.easK || 1);
    const nose = [-xA[0], -xA[2]];
    const nL = Math.hypot(nose[0], nose[1]) || 1e-9;
    nose[0] /= nL; nose[1] /= nL;
    const terrainNow = (world && typeof world.terrainH === 'function') ? groundH(cg[0], cg[2]) : ap.refAlt;   // G418: the surface under the aeroplane, water included
    const aglT = cg[1] - terrainNow;
    // P0.8: THE HEIGHT ABOVE THE GROUND UNDER THE WHEELS — `agl` is the height
    // above one flat datum (the rest height at the spawn), and on a sloped
    // strip that datum meets the ground 770 m before the aim or 34 m above it
    // (G399.1's fixture). aglG subtracts the CG's rest height above the
    // terrain (gearH, measured once at rest) from aglT; without a world it
    // is agl. The flare, the screen height, the balk and the hold-off read it.
    if (gearH == null && onG > 0 && world && typeof world.terrainH === 'function') gearH = cg[1] - terrainNow;   // B5: on the wheels only
    const aglG = (world && typeof world.terrainH === 'function') ? aglT - (gearH ?? restH0) : agl;
    // the surface class and the gradient along the nose, read on the ground
    if (world && typeof world.surface === 'function' && typeof GROUND_SURF === 'object') {
      const sc = world.surface(cg[0], cg[2]); gSurf = GROUND_SURF[sc] || null;
    }
    if (world && typeof world.terrainH === 'function') {
      const nx0 = -xA[0], nz0 = -xA[2], nl0 = Math.hypot(nx0, nz0) || 1;
      gGrade = (groundH(cg[0] + nx0 / nl0 * 40, cg[2] + nz0 / nl0 * 40) - groundH(cg[0] - nx0 / nl0 * 40, cg[2] - nz0 / nl0 * 40)) / 80;   // G418: the surface's grade (level on water)
    }

    let tx = ap.targetDir[0], tz = ap.targetDir[2];
    if (ap.trackHold) {
      const L = ap.phase === 'ROLL' || ap.phase === 'ROLLOUT' || ap.phase === 'ABORT' ? (A.lookRoll ?? 25)
              : ap.phase === 'FINAL' || ap.phase === 'FLARE' ? lookA
              : (ap.phase === 'LINEUP' && (trike || (SKISEL && ap.stopAfterLineup)) && ap.route && ap.route.from && (ap.route.from.len || 1100) < 300) ? (ap.route.from.altiport ? (A.altiLook ?? 10) : 20)   // G1949: a tricycle's line-up after its turn on a short strip merges in metres (150 m of look: 2 deg toward a centreline 6 m away); ALTI-LINEUP: on an altiport in 10 (below)
              : (ap.phase === 'LINEUP' && SWIV) ? 60   // G3578: a full swivel's line-up merges on its own circle (the DC-3's 58 m at the line-up's rudder; 150 m crawled 5 m in 30 s)
              : lookC;
      const fx = ap.dirX * L, fz = -sCr;
      tx = fx * F.ux - fz * F.uz; tz = fx * F.uz + fz * F.ux;
      const l = Math.hypot(tx, tz); tx /= l; tz /= l;
    }
    const e = Math.atan2(tz * nose[0] - tx * nose[1], tx * nose[0] + tz * nose[1]);
    // G630: A TARGET THAT JUMPS IS NOT A RATE. A new target heading (a mode
    // change, a taxi point shifted, a look-ahead index stepping past a
    // corner) moves e in one step; no aeroplane's target turns 3 rad/s, so
    // a step past 0.05 rad is carried into the rate filters' memory (eP,
    // eAP) and they see only the continuous part — a bumpless transfer.
    // G780: ...UNLESS THE STEP IS A TURN SAMPLED. A target commanded a few
    // times a second (GATE SOAR's orbit law re-selects HDG every 0.25 s,
    // 0.11 rad a time at the circle's 0.45 rad/s) moves in steps that are
    // its RATE: carried into the memory, the rate filters saw the nose turn
    // and never the target, hdgD x eAR became -0.9 x 0.45 rad of bank against
    // the 0.72 asked, and the glider circled off the core (climb 0.59 ->
    // 0.21 m/s). A step is a jump only if no aeroplane could have turned it
    // since the target last moved (1 rad/s, over 0.5 s at most): a target
    // that moved one step ago (PATH's tangent, the look-ahead, the CROSSWIND
    // entry's -pi and its 0.3 rad/step sweep, FINAL's one-step 0.6 rad
    // glitch) is judged on 0.05 rad exactly as G630 wrote it (SV.sense)
    const tgtH = Math.atan2(tz, tx);
    let eA = e;
    const tl2 = Math.hypot(vcg[0], vcg[2]);
    if (tl2 > 5) {
      const tkx = vcg[0] / tl2, tkz = vcg[2] / tl2;
      eA = Math.atan2(tz * tkx - tx * tkz, tx * tkx + tz * tkz);
    }

    const thRaw = Math.asin(clamp(-xA[1], -1, 1));
    const phRaw = Math.atan2(-zR[1], yU[1]);
    const beta = (vcg[0]*zR[0] + vcg[1]*zR[1] + vcg[2]*zR[2]) / Math.max(Vt, 5);
    if (pendReEng) {
      pendReEng = false;
      SV.relatch();                           // every servo memory, from the live state (SV.sense)
      brakeRamp = 0;
      ap.budget = Math.max(ap.budget, ap.t + 400);
    }
    // THE SENSING (39b_servos.js): the attitude and rate filters, the bumpless
    // target, the wrapped rates, the slow roll / climb / acceleration filters
    SV.sense(dt, e, eA, tgtH, thRaw, phRaw, beta, V, Vg, vcg[1], onG);
    // STALL-GUARD (the Archaeopteryx, 23 Dec - Game's gliders-drive2: the self-launch's crosswind turn at 100 m, 1.37 Vs, the nose
    // raised to hold the climb, the wing at 135 % of its stall AoA, the low wing dropped to -63 deg, a tail brace broke): the servos
    // see the measured AoA against the clean wing's stall (64_gen_build: gen.aStall, a BODY angle, as out.alpha) - in the air,
    // over 20 m, outside the flare and the go-around's first seconds (the flare and the rotation ask a high AoA on purpose)
    { const aSt = def.params.gen && def.params.gen.aStall;
      const guard = !onG && aSt > 0.03 && sim.out && isFinite(sim.out.alpha) && aglG > 20 && !['FLARE', 'ROLLOUT', 'ROLL', 'LIFTOFF', 'STOPPED', 'TAXI'].includes(ap.phase);
      SV.aq = guard ? clamp(sim.out.alpha / aSt, -2, 3) : 0; SV.aSt = guard ? aSt : 0;
      if (guard && SV.aq > 0.95 && !ap.stallSaidT) { ap.stallSaidT = ap.t; say('stall-guard', 'the wing at ' + Math.round(100 * SV.aq) + ' % of its stall angle at ' + V.toFixed(1) + ' m/s - nose down, bank off'); }
      else if (ap.stallSaidT && ap.t - ap.stallSaidT > 30) ap.stallSaidT = 0; }
    const th = SV.th, ph = SV.ph, q = SV.q, p = SV.p, eR = SV.eR, accF = SV.accF, vsSlow = SV.vsSlow;
    const waterPull = (thTgt) => (A.deWater ?? 0.70) * clamp((thTgt - (th + q * WATER_LEAD)) / WATER_BAND, 0, 1);

    // P0.8: A BUMP IS NOT A TOUCHDOWN — the balk detector wants the wheels
    // on the ground for 0.3 s (a rough strip's contact flickers)
    onGT = onG > 0 ? onGT + dt : 0;
    if (onGT > 0.3 && aglG < A.aglGuard && V < A.VRot * 0.9
        && ['LIFTOFF', 'CLIMB'].includes(ap.phase)) {
      rollN++;
      if (rollN >= 3) {
        say('balked', 'settled back onto the wheels ' + rollN + ' times — keeping it on the ground');
        abortV0 = V; abortS0 = sAl;
        go('ABORT');
      } else {
        say('balked', 'settled back at V=' + V.toFixed(1) + ' — attempt ' + (rollN + 1));
        go('ROLL'); rollS0 = null;
      }
    }
    if (ap.budget && ap.t > ap.budget && !ap.report.outcome && ap.phase !== 'STOPPED') {
      ap.report.outcome = 'gave-up';
      say('gave-up', 'still in ' + ap.phase + ' at t=' + Math.round(ap.t) + ' s — out of patience, not out of sky');
    }
    // G3328 (CAPSIZE-VERDICT, 20 Oct - AP-ADAPT's water sweep: the float aeroplanes rolled over in the water roll-out after
    // a landing the report had already called 'completed', 9-12 times in 86 flights, and every gate that reads the outcome
    // passed them): ON ITS BACK IS NO ARRIVAL. Past 90 deg of bank, at any phase, on the water or the ground or in the air,
    // the outcome is 'capsized' - over 'completed' or any other - said once with where and when; the gates read it as a red
    if (!capsized && Math.abs(phRaw) > Math.PI / 2) {
      capsized = true;
      ap.report.capsized = { t: Math.round(ap.t * 10) / 10, phase: ap.phase, bank: Math.round(phRaw * 180 / Math.PI), V: Math.round(V * 10) / 10, onG, was: ap.report.outcome || null };
      ap.report.outcome = 'capsized';
      say('capsized', 'on its back in ' + ap.phase + ' at ' + V.toFixed(1) + ' m/s (bank ' + Math.round(phRaw * 180 / Math.PI) + ' deg)' + (ap.report.capsized.was ? ' - after "' + ap.report.capsized.was + '"' : ''));
    }

    // ---- THE SERVOS: one module, 39b_servos.js (G1570) ---------------------------
    const holdPitch = SV.holdPitch, rollTo = SV.rollTo;
    // ---- L1 OVER THE PATH (P0.6, PILOT-ROADMAP §6.1) --------------------------
    // Park, Deyst and How's nonlinear guidance (AIAA GNC 2004), the law
    // ArduPilot flies: a reference point on the path L1 ahead of the nearest
    // point, eta the angle from the ground-track vector to it, the lateral
    // acceleration 2 V^2 sin(eta) / L1 — one equation for a line and an arc
    // (on an arc it returns V^2 / R exactly), so the fly-by is a property of
    // the PATH (the fillet patternPath drew at the planned radius), not a
    // runtime heuristic. L1 = 4 V
    // (ArduPilot's period 17 s, damping 0.75: L1 = zeta T V / pi), floored
    // at 60 m. The bank goes to the roll servo; the yaw damper is unchanged.
    // Measured by the matrix (G399.3): the G381 arc, open-loop at a fixed
    // bank, crossed the downwind by 639 m on the C172 (its roll loop
    // limit-cycling 9-22 deg around 23) and 378-502 m on the stearman.
    const pathFollow = (bl) => {
      if (!airPath || !airPath.pts.length) return false;
      let L = pathLocate(airPath, airPathI, cg[0], cg[2]);
      const P = airPath.pts;
      const Vg2 = Math.max(o_.Vg ?? Vg, 8);
      const L1 = Math.max(60, l1T * Vg2);   // l1T: 4.0, longer only for a bank slower than the fleet's (above)
      // P1 (found on the A3 cross-countries: every archetype flew away
      // from the strip for 900 s): the locate window is 60 points (300 m)
      // about the last index — an aeroplane that left the path during the
      // climb-out hold was 4 km off it, the window held the path's START,
      // the reference sat BEHIND the aeroplane, sin(eta) ~ 0 and L1 asked
      // for nothing. Far off the path the whole path is searched, and the
      // capture is L1's own: the reference L1 ahead of the nearest point
      // with the range floored at L1 — |eta| past 90 deg is the bank limit
      // toward the path, the way Park's law captures from any side
      if (L.dist > 2 * L1) { L = pathLocate(airPath, airPathI, cg[0], cg[2], true); }
      airPathI = L.i;
      // G630: THE TARGET IS THE PATH'S TANGENT. PATH never wrote
      // ap.targetDir, so the yaw damper's eA (the track against the target)
      // was measured against the TAXI's last heading for the whole circuit:
      // on the downwind, 180 deg from the runway's, it sat on +-pi and the
      // damper rang the rudder stop to stop (6 s, the Jolene playtest). The
      // tangent is interpolated between the 5 m samples (a fillet's heading
      // steps 1-2 deg per sample, and the damper differentiates it)
      // PILOT-REDS (22 Dec, GATE ROUTE 'the hands': the metal Cessna 23.6 rudder reversals a minute, the Jodel 15.2, of 12):
      // ...BETWEEN THE TWO SAMPLES' OWN NORMALS. The fraction was the distance along the NEAREST sample's heading over the
      // spacing; off the path (the metal Cessna 24 deg into WP1's intercept) the nearest sample changes where that fraction
      // is not 0 or 1, so the target ran ahead within a sample and stepped back 0.43 deg at each new one - a sawtooth every
      // 10 m (0.18 s) that the damper's rate terms turned into a rudder kick of 0.03 each time: 116 reversals in 30 s, the
      // sideslip 0.04 deg. The fraction is now qa / (qa - qb), qa and qb the CG's distances along each sample's tangent
      // (from its normal line): 1 on one side of a sample's normal is 0 on the other - continuous across every sample
      const along = q => (cg[0] - q.x) * CORE_MATH.cos(q.hdg) + (cg[2] - q.z) * CORE_MATH.sin(q.hdg);
      const q0 = P[L.i], qd = along(q0);
      const qa = qd >= 0 ? q0 : P[Math.max(0, L.i - 1)], qb = qd >= 0 ? P[Math.min(P.length - 1, L.i + 1)] : q0;
      const dA = qa === q0 ? qd : along(qa), dB = qb === q0 ? qd : along(qb);
      const qf = (qb !== qa && dA - dB > 1e-9) ? clamp(dA / (dA - dB), 0, 1) : 0;
      const hT = qa.hdg + qf * wrapPi(qb.hdg - qa.hdg);
      ap.targetDir = [CORE_MATH.cos(hT), 0, CORE_MATH.sin(hT)];
      // PILOT-REDS (22 Dec, GATE APSMOOTH 'hands', Rufus HOME > w3: 27.5 aileron reversals a minute on the level legs, of 15):
      // ...AND THE REFERENCE L1 AHEAD IS INTERPOLATED TOO. It was the first SAMPLE L1 past the nearest sample's own s: on an
      // arc it jumped ahead a whole sample (5-7 m) each time the nearest sample changed - at Rufus's 23 m/s every 0.3 s - and
      // eta with it (spacing x curvature / 2: 1.5 deg of bank on L1's 92 m), a 3-sample sawtooth of +-0.04 aileron through the
      // roll loop. The CG's own place along the path (the fraction above) + L1, read between the two samples about it
      let j = L.i;
      const sR = qa.s + qf * (qb.s - qa.s) + L1;
      while (j < P.length - 1 && P[j].s < sR) j++;
      const pj = P[j], pk = P[Math.max(0, j - 1)];
      const fj = (j > 0 && pj.s > pk.s && pj.s >= sR) ? clamp((sR - pk.s) / (pj.s - pk.s), 0, 1) : 1;
      const rx = pk.x + fj * (pj.x - pk.x) - cg[0], rz = pk.z + fj * (pj.z - pk.z) - cg[2], rl = Math.hypot(rx, rz) || 1e-9;
      const tx = vcg[0] / Math.max(tl2, 1e-6), tz = vcg[2] / Math.max(tl2, 1e-6);
      const eta = tl2 > 3 ? clamp(Math.atan2(rz * tx - rx * tz, rx * tx + rz * tz), -1.5708, 1.5708) : 0;
      // on a circle of radius R the reference L1 ahead sits at sin(eta) =
      // L1 / 2R, so the law returns V^2 / R by itself: the arc's centripetal
      // acceleration is NOT added again (a first cut did, and the cub rolled
      // to its limit at the start of every fillet, turned inside the arc and
      // crossed the leg by 67 m on the far side)
      const aL1 = 2 * Vg2 * Vg2 * CORE_MATH.sin(eta) / clamp(rl, 20, L1);
      const phC = clamp(Math.atan(aL1 / 9.81), -bl, bl);
      rollTo(phC);
      pathDbg = { i: L.i, ey: L.ey, sRem: L.sRem, eta, kap: P[L.i].kap, phC };
      return true;
    };
    const airLateral = (bl = bankLim) => SV.airLateral(bl);
    const speedThrottle = SV.speedThrottle, holdVS = SV.holdVS;
    // ---- TECS (P0.5, PILOT-ROADMAP §6.1) — ONE LONGITUDINAL LAW ------------
    // Lambregts' Total Energy Control System (AIAA 1983), the form ArduPilot
    // and PX4 fly: the THROTTLE commands the rate of the aeroplane's total
    // specific energy (height + V^2/2g, in metres of climb per second), the
    // ELEVATOR commands how that energy is DISTRIBUTED between height and
    // speed. Climb, level, descent, the slope, the approach: one law, two
    // references (a height or a vertical speed, and an airspeed); when the
    // throttle saturates the speed weight moves to the elevator by itself,
    // which is what the FLC/ALT switching, the level latch and the power
    // assist were each doing by hand.
    //   STE' = h' + V V'/g            (measured; V' the 2 s acceleration filter)
    //   demand: h'c from the height error (a 5 s time constant) or given;
    //           V'c from the speed error (a 3 s time constant), both bounded
    //           by the SHEET's limits — climbMax at full throttle, the sink
    //           at idle from the glide (44_machine_sheet.js)
    //   throttle = feed-forward (the sheet: cruise throttle for level, 1 at
    //           climbMax, the floor at the idle sink) + P + I on the STE'
    //           error, the integrator held at the stops (G352's rule)
    //   pitch   = the trim attitude at this speed (a 1/V^2 fit through the
    //           two MEASURED trims, cruise and approach) + the demanded flight
    //           path angle from the energy BALANCE rate + P + I on its error;
    //           the existing pitch servo (holdPitch) flies it — the servo the
    //           G201 pass proved on 25 archetypes, unchanged
    //   speed weight wK: 1 balanced; toward 2 (speed on the elevator) as the
    //           throttle saturates or the speed falls under 1.1 Vs0; 0 would
    //           be height only (unused)
    // Gains are DIMENSIONLESS over the sheet (rule 8): the throttle P is half
    // the feed-forward slope, its I a quarter of that per second; the pitch P
    // and I are angles per unit flight-path error. Nothing per aeroplane.
    const SH = sheetOf();
    const tClimbMax = Math.max(0.5, SH && SH.climbMax != null ? SH.climbMax : (A.VClimb || 20) * 0.08);
    const tSinkIdle = Math.max(0.8, SH && SH.sinkBg != null ? SH.sinkBg : (A.VAppr || 20) * 0.09);
    const tThrCruise = A.thrCruise ?? 0.6, tThrFloor = p3Closed ? 0 : (A.thrFloor ?? 0.12);
    const tVs0 = SH && SH.Vs0 != null ? SH.Vs0 : (A.VRot || 18) / 0.99;
    // the trim attitude at speed V: alpha = a0 + k / V^2 through (Vcruise, alphaCruise) and (VAppr, alphaAppr)
    // G2811: ...IN THE CONFIGURATION FLOWN. (VAppr, alphaAppr) is the landing flap's approach; the clean wing's is
    // (gen.VApprClean, gen.alphaApprClean). ON THE DEPARTURE (ROLL, LIFTOFF, CLIMB) the approach point moves from the clean
    // one to the landing one as the flap goes past its take-off setting to the landing setting: the take-off and the climb
    // fly the clean point (as every flapless lander always has - the Jodel on its 0.7 notch read the landing point low and
    // hopped off three times). EVERY OTHER PHASE flies the landing point, the fit it always had: blended there too (the
    // flap under its landing setting through the circuit and the final's first seconds) it moved the user's Cub's whole
    // arrival - PILOTMATRIX 2 Nov, the Cub cells 60 s shorter, touching at the aim at 1.3-1.9 m/s (0.6 before), the
    // ham-fist's roll-out swinging 57.6 deg. The Cub's landing point IS its cruise attitude (-0.060 rad at 19.6 and at
    // 31.5 m/s: the Fowler flap's), its clean point +0.003 at 22.9: the blend raised every flapless leg 3-4 deg
    const TA_DEP = { ROLL: 1, LIFTOFF: 1, CLIMB: 1 };
    const tAlphaAt = (() => {
      const g = def.params.gen || {}, F = def.params.flaps;
      const V1 = A.VCruise || 30, a1 = g.alphaCruise ?? 0.05, VL = A.VAppr || 22, aL = g.alphaAppr ?? 0.12;
      const VC = g.VApprClean ?? VL, aC = g.alphaApprClean ?? aL;
      const fL = F ? (F.ldg ?? 1) : 0, fT = F ? Math.min(F.to ?? 0, fL) : 0;
      return Vv => {
        const w = (fL > fT && TA_DEP[ap.phase]) ? clamp(((sim.ctl.flap || 0) - fT) / (fL - fT), 0, 1) : 1;
        const V2 = VC + (VL - VC) * w, a2 = aC + (aL - aC) * w;
        const k = (a2 - a1) / (1 / (V2 * V2) - 1 / (V1 * V1) || 1e-9), a0 = a1 - k / (V1 * V1);
        return clamp(a0 + k / Math.max(Vv * Vv, 25), -0.05, (A.thMax ?? 0.2) + 0.05);
      };
    })();
    const tecs = (o) => {
      // o: { ias, alt | vs | gs (the slope from the aim), thMax, vsUp, vsDn }
      const g9 = 9.81;
      // G2125 PILOT-PROFILE: THE CLIMB ON SPEED (o.flc - the take-off's climb on land, LIFTOFF and CLIMB). Full power,
      // and the pitch whatever holds the climb speed: the trim attitude at this speed (the same 1/V^2 fit TECS flies) +
      // the climb angle the sheet measured + 1.4 deg per m/s of speed error + the acceleration (the phugoid's damper) + a slow
      // integrator for the fit's bias; capped (o.toCap: a full-power climb's attitude at the floor speed) and NEVER
      // nose-up under the floor (o.vFloor, 1.3 Vs as configured). TECS's own climb (a vs reference at the speed weight)
      // took the Jodel from a level acceleration at 24 m/s to the 17 deg cap and back under the floor: with the weight
      // on the speed it drops the flight-path term and its integrator (0.10 at most) has to find the 6 deg climb angle.
      // The TECS state is left to re-latch from the live state when TECS flies again (tOn)
      if (o.flc) {
        tOn = false;
        // the target speed and the attitude command both SLEWED (a climb is rotated into at 2.5 deg/s, a target moved
        // at 0.3 m/s per s: the cruise climb's Vy + 10 % over the screen height sagged the Jodel 1.5 m in a step)
        const VtA = Math.max(o.ias || 0, o.vFloor || 0);
        if (flcVt == null) flcVt = Math.max(VtA, Math.min(V, VtA + 2));
        flcVt += clamp(VtA - flcVt, -0.5 * dt, 0.3 * dt);
        const Vt = Math.max(flcVt, o.vFloor || 0);
        // (the climb angle FED FORWARD from the sheet - the measured full-power gradient - never read back off the flight
        // path: fed back, the path term drove the phugoid, the Jodel zoomed to 21 deg and 19 m/s)
        // (and from BELOW: the trim attitude at the TARGET speed + half that climb angle - the 1/V^2 fit of the level
        // trims read the Jodel's full-power climb 4.6 deg high, the integrator found it at its stop; a climb attitude
        // reached from under the speed's own correction never zooms. The integrator takes the rest, unhurried)
        const gam = Math.atan(SH && SH.gammaClimb ? SH.gammaClimb : 0.06);
        const thFF = tAlphaAt(Vt) + 0.5 * gam + (V > Vt ? 0.015 : 0.025) * (V - Vt) + 0.02 * accF;
        // (entered BUMPLESS: the integrator starts where the attitude held is - the fit's estimate of the climb attitude
        // was 4.6 deg high on the Jodel and low on the C172 archetype, whose nose fell to 4 deg at 10 m and it sank)
        if (flcTh == null) flcI = clamp(th - thFF, -0.12, 0.12);
        let thF = thFF + flcI;   // (a speed over the target raises the nose gently: the run's acceleration carries it past Vt)
        // THE CLIMB HAS SETTLED when the speed has been within 1 m/s of the target and the acceleration under 0.3 m/s^2 for
        // 3 s (the firmer attitude loop below is the transition's only); flcRelax counts the climb's seconds
        flcSetT = (Math.abs(V - Vt) < 1 && Math.abs(accF) < 0.3) ? flcSetT + dt : 0;
        flcRelax += dt;
        if (flcSetT > 3) flcSet = true;
        // (the transition's hold on the steady climb's estimated attitude is gone with the bumpless entry: the flight-path
        // limit below is what stops a zoom, whatever the estimate)
        thF = clamp(thF, A.vsFloor ?? -0.08, o.toCap ?? A.thMax);
        if (flcTh == null) flcTh = th;
        const slewing = Math.abs(thF - flcTh) > 0.01;
        flcTh += clamp(thF - flcTh, -0.07 * dt, 0.044 * dt);
        if (!slewing && (Math.abs(V - Vt) < 3 || flcRelax > 6)) flcI = clamp(flcI + 0.006 * (V - Vt) * dt, -0.12, 0.12);   // (the bias only, not the transient)
        thF = flcTh;
        // THE FLIGHT PATH IS LIMITED TO WHAT THE POWER SUSTAINS: a climb steeper than the sheet's full-power angle
        // (climbMax / Vt; the path led by the pitch rate) is a zoom - the speed it trades for height is the margin over the
        // stall. The Jodel leaving the ground effect 1.2 m/s over Vy rose on a 10 deg path for a 5.6 deg climb and lost 4
        // m/s; the nose comes down by the excess
        // (1.25 x it once the climb is 10 s old: the sheet's climbMax is measured at Vy and the Cub climbs 6 % better at 1.1 Vy)
        const gSS = (flcRelax < 10 ? 1 : 1.25) * Math.atan(tClimbMax / Math.max(Vt, 8));
        { const gAct = Math.atan2(vcg[1], Math.max(V, 8)) + 0.8 * q;
          if (gAct > gSS) thF = Math.min(thF, th - (gAct - gSS)); }
        // NEVER A SINK NEAR THE GROUND: under 2 hSafe with the floor speed in hand the climb does not descend (a law on the
        // speed alone trades height for it - the C172 archetype at 10 m)
        if (aglG < 2 * A.hSafe && (o.vFloor == null || V >= o.vFloor) && vcg[1] < 0.5) thF = Math.max(thF, th + 0.04 * (0.5 - vcg[1]));
        // THE TRIM MOVES UNDER A FULL-POWER CLIMB (the nose wants up as the speed comes off): the servo's integrator
        // winds at 0.25 /s here (the air's pitchI is 0.05: the Cub's nose ran 4 deg over the command with the stick
        // already forward and fell to 1.13 Vs)
        // (not while the command is still being rotated toward, nose-up: the lag behind a moving command wound it; a nose
        // ABOVE the command is always caught quickly)
        SV.IthGain = (!slewing || th > flcTh + 0.01) ? 0.25 : null; flcOn = true;
        // ...and until it has settled the attitude loop is FIRMER (P x 1.5, the flare's and the rotation's lever): out of
        // the ground effect under full power the Jodel is barely speed-stable and its cruise-tuned P (0.68) let the nose
        // run 5 deg over a held command with the elevator at its trim
        SV.pitchK = flcSet ? 1 : 1.5;
        if (o.vFloor != null && V < o.vFloor) thF = flcTh = Math.max(A.vsFloor ?? -0.08, Math.min(thF, th - 0.03 * (o.vFloor - V)));
        // LIFTOFF-HOLD (o.vsMin, a land take-off's CLIMB only): the path never flattens - under 15 m no sink while over 1.05 Vs (the floor
        // speed's push above may not take it down there), over it at least vsMin once the floor speed is in hand; capped as above
        if (o.vsMin != null) {
          const vsM = aglG < 15 ? (V > 1.05 * (o.vS || 0) ? 0 : null) : ((o.vFloor == null || V >= o.vFloor) ? o.vsMin : null);
          if (vsM != null && vcg[1] < vsM) thF = Math.max(thF, Math.min(o.toCap ?? A.thMax, th + 0.04 * (vsM - vcg[1])));
        }
        c.thr = 1;
        holdPitch(thF);
        // (published: the vertical speed this law lets the power give - up to the flight-path limit; GATE PLAN reads it
        // against the limits published with it)
        const fvUp = Math.tan(gSS) * Math.max(V, 8), fvDn = -Math.max(3.0, 1.5 * tSinkIdle);
        tecsDbg = { hdotC: clamp(vcg[1], fvDn, fvUp), Vc: Vt, STEr: 0, STErC: 0, ff: 1, thr: 1, wK: 2, thC: thF, eB: 0, vsUp: fvUp, vsDn: fvDn };
        return;
      }
      flcTh = flcVt = null;                                  // (G2125: the climb law re-enters from the live attitude)
      if (flcOn) { flcOn = false; SV.IthGain = null; SV.pitchK = 1; }
      if (!tOn) { tOn = true; tIthr = clamp(c.thr - tThrCruise, -0.3, 0.3); tIpit = 0; tHdot = vcg[1]; tWk = 1; }
      tHdot += 0.5 * (vcg[1] - tHdot);
      // G399.7: A SPEED THE ELEVATOR CANNOT HOLD IS RAISED, NOT CHASED. The
      // sheet's Vref (1.30 Vs0) is the textbook speed; an aeroplane whose
      // elevator runs out of nose-up authority at idle (the Caravan-alike:
      // de 0.30-0.35, V stuck at 31.8 against a 29.2 reference) carries a
      // permanent speed error, and in TECS a permanent speed error poisons
      // the ENERGY demand — the throttle sat at its floor 35 m below the
      // slope, asking to slow down more than to climb, and the aeroplane
      // went around for terrain every time. While the elevator sits on its
      // stop nose-up with the speed above the reference, the reference is
      // raised (0.5 m/s per second, at most a quarter of Vref) — the
      // approach the MACHINE can fly, said once on the record. The planner
      // will read this off the sheet (elevIdle) when the bench measures it.
      // G970: THE SERVO'S LIMIT IS THE ELEVATOR'S TOO. holdPitch's authority
      // is P + an integrator clamped at SV.IthMax: with 5 deg of attitude to go
      // it tops out near 0.26 and never reaches the 0.30 this read. The
      // Caravan-alike (drawn tail, half tanks) flew a 5 km final 12 m under
      // the slope, 2 m/s fast, thC on thMax (11.2 deg) and the nose at 6.1 on
      // 0.24 of elevator, the throttle on its floor - and went around twice
      // for the terrain. The integrator on its clamp with the attitude short
      // of the command is the same "cannot hold this speed"
      // G2463: under a person the attitude's shortfall is judged held too (HUM_HOLD) - the ham-fist's hand left the
      // integrator on its clamp with the nose short for a moment in the Wipline C172's climb-out (74 s), the speed was
      // raised there and stayed raised for the flight: every final 6-7 m/s fast
      thShortH += (SV.thCA - th - thShortH) * Math.min(1, dt / HUM_HOLD);
      // ...and only on the final (the approach this rule was written for: the Caravan-alike at idle): the servo winds up
      // behind a person's eased grip at any speed, and the climb-out's 'cannot hold 34.6 m/s' (73-75 s, three seeds of
      // four) raised every later speed of the flight
      // G3081 (FLOAT-AP, 18 Oct): ON FLOATS a cap still RAMPING (SV.IthMax < its target, IthMaxRate 0.10 /s) is not the
      // elevator's limit. The user's float Cessna (bugReports/cessnaFloatsWOrks.json, the game's flight, 8 kt) slowed from the
      // circuit's 52 m/s onto the final while the cap opened 0.15 -> 0.30: the integrator rode the moving clamp, 1.5 s read as
      // 'cannot hold', +25 % kept for the flight (34.4 -> 38 m/s on 0.21 of elevator against its 0.35 stop), the touch at
      // 1.56 Vs and six skips, the bank growing at each (the wing that catches in the game). And the raise RELAXES on floats
      // once the elevator has margin again (no saturation for 3 s, under 0.25 of its travel). Land aeroplanes as before
      // (CESSNA-VREF G2500 judges the metal Cessna on its raise - a generic change is train 66's)
      const capRamp = !!sim.hydro && SV.IthMax < SV.IthMaxT - 0.01;
      // G3470 (T-P1 RUFUS-250; the user 25 Oct: "Rufus is a super STOL, it should definitely not refuse 250m, not the expert
      // autopilot at least"): THE SLIP'S ELEVATOR IS THE SLIP'S. Crossed controls hold the nose up against the yaw's drop and
      // the drag the slip is for keeps the speed over the reference while it does - the elevator on its stop is the
      // technique, not the airframe's limit. Rufus into the mine (Jumbo Mine Street, 250 m): slip at 842 s, 'cannot hold
      // 17.6 m/s' at 847 s, the touch judged at 21.3 m/s and the 250 m strip refused (171 m needed = 171 m left) for strip 13.
      // Not judged while slipping nor for 2 s after it
      if (slipK > 0.02) slipLastT = ap.t;
      const eSat = (deHeld() > 0.30 || (!capRamp && SV.Ith >= SV.IthMax - 1e-3 && (PRA ? thShortH : SV.thCA - th) > 0.03)) && V > (o.ias || A.VAppr) + 0.5
                   && (!PRA || ap.phase === 'FINAL') && ap.t - slipLastT > 2
                   // G3914: a descending circuit's base turn pulls for the bank. The metal Cessna, 37 m/s and 23 deg on the base, read 'cannot hold 33.2' and came down its final at 37 (Vref 28.8), touching at 1.46 Vs
                   && (!P3_ || (ap.phase === 'FINAL' && Math.abs(SV.ph) < 0.17));
      tDeSatT = eSat ? tDeSatT + dt : Math.max(0, tDeSatT - dt);
      if (tDeSatT > 1.5) tVAdapt = Math.min(tVAdapt + 0.5 * dt, 0.25 * (o.ias || A.VAppr));
      if (sim.hydro && !eSat) { tVOkT += dt; if (tVOkT > 3 && SV.aDe < 0.25) tVAdapt = Math.max(0, tVAdapt - 0.25 * dt); } else tVOkT = 0;
      if (tVAdapt > 0.5 && !tVAdaptSaid) { tVAdaptSaid = true; say('vref-raised', 'the elevator cannot hold ' + (o.ias || A.VAppr).toFixed(1) + ' m/s at this power — flying the approach faster'); }
      // G2500 (CESSNA-VREF): THE SPEED THE ELEVATOR HOLDS IS THIS AEROPLANE'S, NOT THIS FINAL'S - kept for the flight (a
      // go-around zeroes tVAdapt; the next final starts at it, stabilised from its first metre) and on the record
      if (tVAdapt > 0.5 && ap.phase === 'FINAL') { ap.vHeld = Math.max(ap.vHeld || 0, (o.ias || A.VAppr) + tVAdapt); if (ap.appr) ap.appr.Vheld = Math.round(ap.vHeld * 10) / 10; }
      const Vc = Math.max((o.ias || A.VAppr) + tVAdapt, 1.05 * tVs0);
      // the demands
      const vsUp = o.vsUp ?? tClimbMax, vsDn = o.vsDn ?? -Math.max(3.0, 1.5 * tSinkIdle);
      let hdotC;
      if (o.vs != null) hdotC = o.vs;
      else if (o.gs != null) {
        const d = ap.xAim - sAl, hGS = aimAlt() + Math.max(0, d) * o.gs;
        // G3914: THE SLOPE'S SINK IS THE CLOSING SPEED'S. In the arc onto final the aeroplane moves mostly across the runway and the slope hardly falls: sinking at
        // the whole ground speed x gs took the Cessna from 2 m over the slope to 8 m under it in 9 s, then level on 0.48 throttle to meet it again
        let vClose = P3_ && ap.phase === 'FINAL' ? (o_.Vg ?? V) * clamp(nose[0] * F.ux + nose[1] * F.uz, 0, 1) : (o_.Vg ?? V);
        // WS-109 (the user 29 Nov: "it also tends to add throttle in the last turn before final, which puts it systematically on
        // top of its trajectory on final"): ...BUT ABOVE THE SLOPE THE ARC SINKS AT THE SLOPE'S WHOLE RATE. The closing speed's
        // smaller sink was asked of an aeroplane already over the slope too, and TECS answered the sink it was flying with
        // power: the C172 Student's arc onto HOME's final took the throttle 0.06 -> 0.32 at 17 deg of bank (the sink asked
        // -2.2 -> -1.0), and the final began 5 m high. Over the slope by 0-2 m the sink asked blends to the ground speed's
        if (P3_ && ap.phase === 'FINAL') vClose += clamp((cg[1] - hGS) / 2, 0, 1) * ((o_.Vg ?? V) - vClose);
        // WS-109: ...AND HIGH OVER THE STABILISED GATE THE HEIGHT COMES OFF FASTER: 0.3 /s of the error, not 0.2 (5 m high asked
        // only 1 m/s more than the slope - "does not accept to sink much more than -2.5/3"); under the gate, or within 2 m, 0.2
        const hiK = P3_ && ap.phase === 'FINAL' && cg[1] - hGS > 2
          && cg[1] - aimAlt() > Math.min(PILOT_STAB.gateFt * 0.3048, PILOT_STAB.gateK * ((ap.plan && ap.plan.hC) || ap.hCruise || 150)) ? 0.3 : 0.2;
        hdotC = -vClose * o.gs + hiK * (hGS - cg[1]);
      } else hdotC = 0.2 * ((o.alt ?? cg[1]) - cg[1]);
      hdotC = clamp(hdotC, vsDn, vsUp);
      const VdotC = clamp(0.33 * (Vc - V), -1.5, 1.5);
      // P1.B: THE SPEED TERM CANNOT CANCEL A SATURATED HEIGHT DEMAND. Asked
      // to slow 3 m/s while 170 m below its height (the CLIMB's Vy+ into
      // the route's Vy) the speed term (-3.2 m/s of energy rate) outweighed
      // the full-climb demand (+2.93) and the throttle sat at 0.4 with the
      // hill rising under the aeroplane (A3's departure). With the height
      // demand on its stop the speed term may take at most half of it: the
      // throttle stays near the stop and the excess speed is traded for
      // height by the elevator (the balance loop asks exactly that)
      let sKdot = V * VdotC / g9;
      if (hdotC >= 0.95 * vsUp) sKdot = Math.max(sKdot, -0.5 * hdotC);
      else if (hdotC <= 0.95 * vsDn) sKdot = Math.min(sKdot, -0.5 * hdotC);
      // SLOPE-POWER (A0 + FLAGSHIP 22 Nov; the user: "daring, not polite"): WHEN THE ELEVATOR CANNOT HOLD THE NOSE, POWER IS THE
      // LEVER. The twin-boom fixture with the user's E-811 at 53 kg (was 30) came down its final with the elevator on its 0.35 stop
      // for 5 s, the attitude asked +10.5 deg and flown -11, the speed 32 m/s for 27.8 - and the speed term (-4.7 of energy rate)
      // took the power OFF (0.25 -> 0.12) while the slope asked for height: 20 m under it, round twice (GATE TAILWHEEL E / I
      // 'down & out', red since L40h). On a slope's final with the stick on its stop for a second under the attitude it asks
      // and the path asking more height than the aeroplane makes, the speed term may not take power: the throttle flies the
      // height (its go-around climbed on the same stop once the power came in). ...AND THE APPROACH IS FLOWN FASTER, as the stick's
      // saturation already asks (eSat, above: tVAdapt) - but eSat waits for the wings level (G3914) and this final was lined up
      // at 12-17 deg of bank: the stop under the asked attitude is the elevator's limit whatever the bank. Its second final, flown
      // at the raised speed (ap.vHeld), came down the slope on 0.25 of power and 0.17 of stick; a throttle floor instead
      // ballooned it 15-20 m over the slope twice. Every final whose stick never sits on its stop: the old law to the bit
      if (o.gs != null && ap.phase === 'FINAL' && onG === 0 && deHeld() >= 0.34 && tecsDbg && th < tecsDbg.thC - 0.05) tPinT += dt;
      else tPinT = Math.max(0, tPinT - 2 * dt);
      if (tPinT > 1) tVAdapt = Math.min(tVAdapt + 0.5 * dt, 0.25 * (o.ias || A.VAppr));
      if (tPinT > 1 && hdotC > tHdot) {
        sKdot = Math.max(sKdot, 0);
        if (!tPinSaid) { tPinSaid = true; say('slope-power', 'the elevator cannot hold the nose on the slope - power on to regain it'); }
      }
      const STEr = tHdot + V * accF / g9, STErC = hdotC + sKdot;
      // the throttle: feed-forward from the sheet, P + I on the energy-rate error
      const ff = STErC >= 0 ? tThrCruise + STErC / tClimbMax * (1 - tThrCruise)
                            : tThrCruise + STErC / tSinkIdle * (tThrCruise - tThrFloor);
      const kP = 0.5 * (1 - tThrCruise) / tClimbMax, kI = 0.25 * kP;
      const eT = STErC - STEr;
      const raw = ff + kP * eT + tIthr;
      if ((raw > 1 && eT > 0) || (raw < tThrFloor && eT < 0)) { /* held at the stop */ }
      else tIthr = clamp(tIthr + kI * eT * dt, -0.4, 0.4);
      c.thr = o.thrFull ? 1 : clamp(ff + kP * eT + tIthr, tThrFloor, 1);   // G2125: the lift-off's level acceleration is flown on full power
      // the speed weight: toward the elevator as the throttle saturates or the speed is low
      // the weight when the throttle is on a stop: under 1.1 Vs0 the speed
      // is the elevator's whatever the reference; in a CLIMB (a vs reference,
      // full throttle by design) the speed is the elevator's too (Vy, the
      // climb rate is what the thrust allows); holding a HEIGHT or a SLOPE
      // with the throttle at its stop the height is the elevator's and the
      // speed settles where the thrust allows — GATE PILOT's FAST card (45
      // m/s the cub does not have) had it pitch down for a speed it could
      // never reach and fly the circuit into the ground
      const satHi = c.thr >= 0.99, satLo = c.thr <= tThrFloor + 0.005;
      let wKt = V < 1.1 * tVs0 ? 2
                : (o.vs != null && satHi && Vc - V > 1) ? 2
                : (satHi && Vc - V > 1) ? 0
                // G3914: at idle on a steep final the weight stepped 1 -> 2 at 1 m/s over and the slope's feed-forward (gammaC, below) dropped out at 1.99:
                // 7 deg of pitch at once, slow, back - sink 0.2-4.8 m/s, 8 s a cycle, on master's East Point too. Both now go by degrees
                : (P3_ && satLo && o.vs == null && o.spdPri && ap.phase === 'FINAL') ? 1 + clamp(V - Vc, 0, 1)
                : (satLo && V - Vc > 1 && o.vs == null) ? (o.spdPri && ap.phase === 'FINAL' ? 2 : 0.5)   // G1936: a short final holds its SPEED (the slip takes the height)
                : 1;
      // G2125 PILOT-PROFILE: a phase may set the weight outright (o.wK: the land lift-off's run-up flies the height, the
      // speed on the full throttle - o.thrFull). No other phase sets it: every other TECS flight is the old one to the bit
      if (o.wK != null) { wKt = o.wK; tWk = o.wK; }
      tWk += clamp(wKt - tWk, -0.5 * dt, 0.5 * dt);
      // the balance: pitch = trim(V) + gamma demanded + P + I on the balance-rate error
      const SEBr = (2 - tWk) * tHdot - tWk * V * accF / g9, SEBrC = (2 - tWk) * hdotC - tWk * V * VdotC / g9;
      const eB = (SEBrC - SEBr) / Math.max(V, 8);
      tIpit = clamp(tIpit + 0.15 * eB * dt, -0.10, 0.10);
      const gammaC = P3_ ? clamp(2 - tWk, 0, 1) * hdotC / Math.max(V, 8) : (tWk < 1.99 ? hdotC / Math.max(V, 8) : 0);
      let thC = clamp(tAlphaAt(V) + gammaC + 0.8 * eB + tIpit, A.vsFloor ?? -0.08, o.toCap ?? o.thMax ?? A.thMax);
      if (o.thMin != null && thC < o.thMin) thC = o.thMin;                 // G2125: the lift-off's nose lowered, not dropped
      holdPitch(thC);
      tecsDbg = { hdotC, Vc, STEr, STErC, ff, thr: c.thr, wK: tWk, thC, eB, vsUp, vsDn };
    };
    // G2125 PILOT-PROFILE: THE TAKE-OFF CLIMB'S SPEEDS (44_vprofile.js climbSpeeds, off the machine sheet): the stall in
    // the flap as set, the floor 1.3 x it, Vy / Vx raised to the floor, the attitude cap of a full-power climb at the floor
    // speed (a person's over-rotation on top: the expert's is 0)
    const climbKit = (stallK) => VPROFILE.climbSpeeds(SH, A, { stallK, flap: c.flap, flapLdg: FS ? (FS.ldg ?? 1) : 1, alphaAt: tAlphaAt, extra: PRA ? (PRF.overRotate || 0) : 0 });
    // ...AND WHAT STANDS AHEAD OF THE CLIMB-OUT: the corridor's tops (the terrain or water + trees, houses, the drawn
    // trunks: VPROFILE.topAt) every 50 m to 2 km along the take-off direction, sampled ONCE a departure and kept; the
    // steepest gradient they ask from where the aeroplane is now, `clear` metres over them
    const depNeed = (clear, reach) => {
      if (!world || typeof world.terrainH !== 'function') return -1;
      if (!depC) {
        const ux = F.ux * ap.dirX, uz = F.uz * ap.dirX, pts = [], hw = Math.max(15, ((ap.route.from && ap.route.from.wid) || 30) / 2);
        for (let d = 0; d <= 2000; d += 50) {
          let h = -Infinity;
          for (const k of [-1, 0, 1]) { const px = cg[0] + ux * d - uz * k * hw, pz = cg[2] + uz * d + ux * k * hw; h = Math.max(h, VPROFILE.topAt(world, px, pz, 20)); }
          pts.push(h);
        }
        depC = { x0: cg[0], z0: cg[2], ux, uz, pts };
      }
      const al = (cg[0] - depC.x0) * depC.ux + (cg[2] - depC.z0) * depC.uz;
      let g = -1;
      for (let k = 0; k < depC.pts.length; k++) { const d = k * 50 - al; if (d < 25 || d > reach) continue; g = Math.max(g, (depC.pts[k] + clear - cg[1]) / d); }
      return g;
    };
    // LIFTOFF-HOLD / STOL-TO (the user via A0, 28 Dec): THE TAKE-OFF PLAN, once at the roll's start, for a land aeroplane. The run to a
    // rotation speed V is the hold's own arithmetic (G2450 / PILOT-GONOGO: 0.85 of the sheet's run, scaled by the ground speed at the
    // rotation squared, ((V - headwind) / VRot)^2, and by the surface and the grade to the end) - so the hold and the roll never
    // disagree. What the run may use: the strip ahead less the field's reserve (none off an altiport), and the climb-out's bound - the
    // last lift-off point from which the sheet's go-around gradient (gammaGA) passes every top past the strip's end (the corridor
    // depNeed samples: terrain, trees, houses, to 1.5 km) by TO_OBST_CLR. Vs is always the stall in the flap the take-off is flown in.
    //   'plenty'  the 1.4 Vs run AND the whole 1.25 Vs run after it fit: rotation at 1.4 Vs (the user: "when we have a long runway, much
    //             more than we need, we even take off at 1.4 to be sure that we can climb safely")
    //   'normal'  the 1.25 Vs run fits: rotation at 1.25 Vs, the sheet's take-off flap
    //   'stol'    it does not: the STOL technique - the landing flap (the user: "flaps full on"; a STOL sheet keeps its own STOL flap),
    //             full power on the brakes until the engine is at its maximum, released, rotation at 1.1 Vs in that flap
    //   'refuse'  the STOL run does not fit the strip itself either: no roll, said with the metres missing (obstacles alone never
    //             refuse - DARE: it tries, the climb-out's own laws take the rest)
    const toPlan = (left, stolD) => {
      const fr = ap.route.from, ldg = FS ? (FS.ldg ?? 1) : 1;
      const vsF = vsAtFlap;
      const tD = ap.takeoffDir || [F.ux * ap.dirX, F.uz * ap.dirX];
      const hw = -((o_.windX || 0) * tD[0] + (o_.windZ || 0) * tD[1]);
      const run = toRunFn(cg[0], cg[2], tD, left, hw, fr);
      const room = left - (fr.altiport ? 0 : reserveOf());
      let obst = Infinity;
      depNeed(TO_OBST_CLR, 1500);
      if (depC) {
        const gam = gammaGA(), h0 = groundH(cg[0], cg[2]);
        for (let k = 0; k < depC.pts.length; k++) { const d = k * 50; if (d <= left || d > 1500) continue; obst = Math.min(obst, d - (depC.pts[k] + TO_OBST_CLR - h0) / gam); }
      }
      const allow = Math.min(room, obst);
      const fT = FS ? (FS.to ?? 0) : 0;
      const fS = FS ? (stolD ? Math.max(fT, (A.flapStolK ?? 0.5) * ldg) : ldg) : 0;
      const vsT = vsF(fT), vsS = vsF(fS);
      const n125 = run(TO_K.normal * vsT), n14 = run(TO_K.plenty * vsT), nS = run(TO_K.stol * vsS);
      const P = { left: Math.round(left), room: Math.round(room), obst: isFinite(obst) ? Math.round(obst) : null, hw: Math.round(hw * 10) / 10,
                  n125: Math.round(n125), n14: Math.round(n14), nStol: Math.round(nS), vsTO: Math.round(vsT * 10) / 10, vsStol: Math.round(vsS * 10) / 10,
                  kS: Math.round(run.kS * 1000) / 1000, crr: run.crrS, gradePct: Math.round(run.grS * 1000) / 10, toRun: Math.round((sheetOf() && sheetOf().TORun) || 0), mass: Math.round(sim.totalM) };
      if (!stolD && n14 + n125 <= allow) return Object.assign(P, { mode: 'plenty', k: TO_K.plenty, flap: fT, vr: TO_K.plenty * vsT });
      if (!stolD && n125 <= allow) return Object.assign(P, { mode: 'normal', k: TO_K.normal, flap: fT, vr: TO_K.normal * vsT });
      // THE STOL RESERVE (A0 28 Dec: "~200 m needed of 250 m is a take-off in my eyes, with a reserve of about 10 % of the run ...
      // no accelerate-stop margin in STOL; the check before the roll is the safety"): the STOL run and a tenth of it fit the strip
      // ahead - not the field's reserve (80 m from 300 m, falling with the square of the length: 55.6 m on 250 m), not the stop
      P.stolResv = Math.round(TO_STOL_RESV * nS);
      if (stolD || nS * (1 + TO_STOL_RESV) <= left) return Object.assign(P, { mode: 'stol', k: TO_K.stol, flap: fS, vr: TO_K.stol * vsS });
      // THE WEIGHT IT WOULD GO AT (A0 28 Dec: "'too heavy by about 60 kg for this strip' tells the player what to do"): the mass at which
      // the STOL run and its tenth fit, by the run's own weight law (run.atQ), bisected; none under half today's mass is "no sensible weight"
      let qLo = 0.5, qHi = 1;
      if (run.atQ(qLo, TO_K.stol, vsS) * (1 + TO_STOL_RESV) <= left) {
        for (let i = 0; i < 24; i++) { const q = 0.5 * (qLo + qHi); if (run.atQ(q, TO_K.stol, vsS) * (1 + TO_STOL_RESV) <= left) qLo = q; else qHi = q; }
        const m = sim.totalM; P.fitKg = Math.floor(m * qLo / 5) * 5; P.heavyBy = Math.max(5, Math.ceil(m * (1 - qLo) / 5) * 5);
      }
      return Object.assign(P, { mode: 'refuse', k: TO_K.stol, flap: fS, vr: TO_K.stol * vsS, missing: Math.round(nS * (1 + TO_STOL_RESV) - left) });
    };
    const steerK = SV.steerK, groundAil = SV.groundAil;
    const groundSteer = () => { tailUpNow = SV.groundSteer(thRest, F); };
    // G3077 (TORQUE-RETUNE-66): IN A TURN THE TAXI POWER IS HALF. Breakaway power (0.85) held through the turn out of a
    // stand put ENGINE-TORQUE's swirl into the turn: the metal Cessna, 35 deg off its way at HOME's stand, turned at 38
    // deg/s and overshot 10 deg, the pedals reversing behind it - GATE PILOTACT's taxi rudder on the honest damper 23.6
    // reversals a minute (the stock build 23.4, the C172 29; limit 20; master, no swirl, 16.2 / 17.5 / 17.5). A pilot
    // turning on the ground uses the power that keeps it rolling: while the heading is more than 0.10 rad off its way
    // the throttle is held to 0.5, never under the rolling resistance's share + 0.15 (a soft or uphill taxi still rolls)
    // ...AND ON THE WATER IT IS HALF ALWAYS (FAA-H-8083-23: the displacement taxi, idle to low power; never near the hump while
    // manoeuvring): the load door's float Cessna taxiing out of Metlakatla for the return leg took the governor's 0.85 to 5-7
    // m/s - the plough - and ENGINE-TORQUE's reaction torque heeled it 4.6 -> 17 -> 44 -> 130 deg: capsized, the propeller in the
    // water (GATE TOUR mk_sea > SEA, t 672.6; G3072 saw it at 680). Held to 0.5 it taxis at 3.5 m/s and flies the leg (lift-off
    // 174 m, the touch at SEA 0.63 m/s). The water's 0.5 is flat (the land's rolling share is not a hull's)
    const taxiCap = () => Math.min(A.taxiThrMax ?? 0.85, GP.cap, sim.hydro ? 0.5 : Math.abs(SV.e) > 0.10 ? Math.max(0.5, taxiFF() + 0.15) : 1);
    // PILOT-UNIFY (TOW-LAUNCH's slope reaction, 13 Nov): BREAK-AWAY POWER. With the slope at the wheels the Cub on East Point's
    // stand (14.5-15.5 % up on forest floor, Crr 0.10: ~0.25 W to climb) sat at 0.00 m/s under the governor's 0.85 (0.22 W),
    // re-planned three times and gave up ('taxi-lost'); measured from rest, 1.0 moves it 8 m in 10 s. A pilot asked to taxi who
    // has not moved in 2 s with the brakes off opens the throttle until it moves (FAA-H-8083-3C ch. 2: "more power may be
    // needed to start moving"), then comes back to taxi power: on the land, asked to roll (> 0.5 m/s), under 0.2 m/s for 2 s,
    // the brake off - the throttle ramps from the governor's at 0.25 / s toward full (never past the nose-over cap GP.cap)
    // until it rolls; the power that broke it away is held (the slope still pulls) until the taxi speed is reached, then the
    // governor's again
    const taxi = (Vtgt) => {
      const brk0 = c.brake || 0;
      SV.taxi(Vtgt, taxiFF(), taxiCap());
      if (sim.hydro || !(Vtgt > 0.5) || brk0 > 0.01 || (c.brake || 0) > 0.01 || SV.Vg >= Vtgt) { ap.breakAwayT = 0; ap.breakAwayThr = 0; return; }
      if (SV.Vg < 0.2) ap.breakAwayT = (ap.breakAwayT || 0) + dt;
      else if (SV.Vg > 0.5) ap.breakAwayT = 0;
      if (ap.breakAwayT > 2) ap.breakAwayThr = Math.max(ap.breakAwayThr || 0, Math.min(GP.cap, 1, taxiCap() + 0.25 * (ap.breakAwayT - 2)));
      if (ap.breakAwayThr) { c.thr = Math.max(c.thr, ap.breakAwayThr); ap.breakAwayMax = Math.max(ap.breakAwayMax || 0, ap.breakAwayThr); }
    };
    const vsAgl = v => aglG < A.hSafe ? Math.max(v, 1.0) : v;
    // STRIP-LANE (Pilot, 10 Nov; the DIRT-STRIP re-vet): ON A ROUGH STRIP, TAXI SLOWLY. The Jodel backtracked w3 (chaos 0.2)
    // at ~8 m/s (the long straight's taxiVFast) and a stone it met put the disc in the ground; a bush strip is taxied at a
    // walk (FAA-H-8083-3C ch. 2: taxi speed for the surface - "slowly" on rough ground, the tail held down). On a strip whose
    // aerodrome carries `micro` (chaos > 0), within its length + 40 m of the CG: x (1 - chaos), never under 0.5 (5 m/s ->
    // 4 at 0.2, 3 at 0.4, 2.5 from 0.5), and no long-straight fast taxi (stripRough, below). Elsewhere taxiV to the bit
    let stripRough = 0;
    for (const a of [ap.route.from, ap.route.to]) {
      const ch = a && a.micro ? +a.micro.chaos : 0;
      if (ch > 0 && a.len > 0 && Math.hypot(cg[0] - a.x, cg[2] - a.z) < 0.5 * a.len + 40) stripRough = Math.max(stripRough, ch);
    }
    const taxiV = (A.taxiV ?? 5.0) * ST.taxiK * (stripRough > 0 ? Math.max(0.5, 1 - stripRough) : 1);

    // ---- THE AFCS: modes and selected targets --------------------------------------
    // The phase below SELECTS; `apply` at the end flies. Lateral modes that
    // steer by the landing frame set trackHold for the next frame's error.
    const AF = ap.afcs;
    const SEL = AF.sel;
    const engage = (lat, vert, thr, sel) => {
      AF.lat = lat; AF.vert = vert; AF.thr = thr;
      if (sel) Object.assign(SEL, sel);
      ap.trackHold = (lat === 'LOC' || lat === 'RWY' || lat === 'DECRAB');
    };
    // NAV: pursuit along a leg with a lookahead; done at the turn-anticipation
    // distance before the corner into the next leg (R tan(dTheta/2))
    const navLeg = (L, look, nextL) => {
      const g = legGeom(L);
      const rx = cg[0] - L.A[0], rz = cg[2] - L.A[1];
      const s = rx * g.ux + rz * g.uz;
      const px = L.A[0] + g.ux * (s + look), pz = L.A[1] + g.uz * (s + look);
      const ddx = px - cg[0], ddz = pz - cg[2], dl = Math.hypot(ddx, ddz) || 1e-9;
      SEL.navDir = [ddx / dl, 0, ddz / dl];
      const rem = g.len - s;
      let ant = 0;
      if (nextL && nextL.A) {
        const g2 = legGeom(nextL);
        const dot = clamp(g.ux * g2.ux + g.uz * g2.uz, -1, 1);
        // G381: the fly-by distance from the GROUND speed at the bank the
        // arc will fly, plus half the roll-in (the bank reaches its limit
        // bankLim/bankSlew seconds after the switch)
        const bA = climbMode ? Math.min(bankLim, A.bankClimb ?? 0.35) : bankLim;
        const Rg = Math.max(Vg, 8) ** 2 / (9.81 * Math.tan(bA));
        ant = Rg * Math.tan(Math.min(Math.acos(dot), 2.6) / 2) + 0.5 * Vg * bA / (A.bankSlew ?? 0.18);
        // PILOT-REDS (22 Dec, A0's (a')): a drawn corner sharper than 120 deg is a FLY-OVER - the leg is flown to the point
        // and the turn begins there (38c_route ROUTE_FLYOVER_T, PANS-OPS' fly-by limit)
        if (L.drawn && nextL.drawn && Math.acos(dot) > ROUTE_FLYOVER_T) ant = 0;
      }
      return { done: rem <= ant, rem, xt: -rx * g.uz + rz * g.ux, s, len: g.len };
    };
    const apply = () => {
      // thrust
      switch (AF.thr) {
        case 'FULL': c.thr = 1; c.brake = 0; break;
        case 'IDLE': c.thr = SEL.idle ?? 0; break;
        case 'SET': c.thr = SEL.thr ?? 0; break;
        case 'SPD': speedThrottle(SEL.ias); break;
        case 'TAXI': taxi(SEL.gsp); break;
        default: break;
      }
      // vertical
      switch (AF.vert) {
        case 'ALT': holdVS(vsAgl(clamp((A.altVSGain ?? 0.08) * (SEL.alt - cg[1]), SEL.vsDn ?? -3.0, SEL.vsUp ?? 2.2))); break;
        case 'VS': holdVS(SEL.vs, SEL.thMax ?? 0.16); break;
        case 'FLC': holdPitch(clamp(A.climbThBase + A.climbThGain * (V - SEL.ias), 0.02, A.thMax)); break;
        case 'GS': {
          const d = ap.xAim - sAl;
          const hGS = aimAlt() + Math.max(0, d) * SEL.gs;
          holdVS(clamp(-(o_.Vg ?? V) * SEL.gs + 0.12 * (hGS - cg[1]), Math.min(-3.0, -1.6 * V * SEL.gs), 0.5));
          break;
        }
        case 'PITCH': holdPitch(SEL.pitch); break;
        case 'DE': c.de = SEL.de ?? 0; break;   // (an in-air reEngage's first update: the default afcs, no de selected yet)
        case 'TECS': tecs(SEL); break;                 // P0.5: the throttle is this law's too
        default: break;
      }
      if (AF.vert !== 'TECS') tOn = false;
      // G435 GLIDE: TECS winds its throttle to the stop asking an engine that
      // is dead (which is what puts the speed on the elevator); the lever the
      // cockpit shows stays closed
      if (SEL.deadThr) c.thr = 0;
      // lateral
      switch (AF.lat) {
        case 'HDG': ap.targetDir = [CORE_MATH.cos(SEL.hdg), 0, CORE_MATH.sin(SEL.hdg)]; airLateral(SEL.bank ?? bankLim); break;
        case 'TRK': {
          const ddx = SEL.trk[0] - cg[0], ddz = SEL.trk[1] - cg[2], dl = Math.hypot(ddx, ddz) || 1e-9;
          ap.targetDir = [ddx / dl, 0, ddz / dl]; airLateral(SEL.bank ?? bankLim); break;
        }
        case 'NAV': ap.targetDir = SEL.navDir || ap.targetDir; airLateral(SEL.bank ?? bankLim); break;
        case 'PATH': if (!pathFollow(SEL.bank ?? bankLim)) { ap.targetDir = SEL.navDir || ap.targetDir; airLateral(SEL.bank ?? bankLim); } break;   // P0.6
        case 'LOC': airLateral(SEL.bank ?? bankLim); break;
        case 'DECRAB':
          // G381 (the sign: -K x e, the ground's own) + G970 (the slow integral): 39b_servos.js
          SV.decrab(0.12);
          break;
        case 'RWY': groundSteer(); break;
        case 'TAXI': c.dr = SEL.dr;   // the follower's rudder (da from the governor)
          // G3800 (TAILWHEELS): A CASTORING TAILWHEEL (a lockable one unlocked to taxi, a steerable one broken out)
          // steers nothing: the follower's demand goes to the toe brakes too (brakeD > 0 yaws as dr > 0 does), as the
          // runway's law does (39b groundSteer) - WITH the heading's rate: the follower's law has none ("the wheel steers
          // the heading kinematically"), and a castoring taildragger's heading is a dynamic, unstable one (its CG behind
          // the mains): undamped, the DC-3 circled on its own stand. Not one line runs while the wheel steers
          { const tws = sim.out && sim.out.twState;
            // (GEAR-TAXI a7: and a LIGHT lockable's locked wheel too - the pin in, the corners are the brakes')
            if (tws && (tws[0] === 1 || tws[1] === 1 || (TWLK && (tws[0] === 2 || tws[1] === 2) && (sim.totalM || 0) <= (A.twLockHeavyM ?? 3000))) && !BX.on)
              c.brakeD = Math.max(-SERVO_GAINS.brakeCastMax, Math.min(SERVO_GAINS.brakeCastMax,
                SERVO_GAINS.brakeCastK * (SEL.dr - SERVO_GAINS.brakeCastD * SV.eR) / 0.85)); }
          break;
        case 'NONE': c.dr = 0; c.da = 0; break;
        default: break;
      }
      // G1936: THE SLIP'S RUDDER, mixed over the lateral law's (whose bank then holds the track)
      // G3472 (T-P1 SLIP-BETA; A0's read of the user's ultralight, 24 Oct: the fixed 0.80 of rudder put a 379 kg airframe 28-33
      // deg side-on in 2-4 s, the aileron on its cap, two incipient spirals): THE SLIP'S RUDDER IS WHAT THE AILERON CAN HOLD.
      // The bank that keeps the track is the aileron's; past its stop the rudder's roll wins and the aeroplane slides off the
      // line. Rufus on 0.80 (replay 25 Oct 07:45): 28 deg side-on, the aileron on its 0.30 stop from the first second, the bank
      // walked -3 -> +10 deg and the calm final ended 111 m off the centreline, twice round; in the day's wind 4.9 m/s down and
      // 5 m low, twice round. Two earlier cuts eased it on the SIDESLIP (15 deg: hunted 4 <-> 23 deg every 4 s, high 8 m) and
      // on the bank (never reached: the slide is in the track, not the bank). The rudder starts at drSlip (0.80) and is
      // eased (0.4 /s) while the aileron works past 90 % of its stop (or the bank past bankSlip 15 deg, the sideslip past
      // betaSlip 35 deg), given back (0.08 /s) only under 70 % with both well inside
      if (slipK > 0 && (AF.lat === 'LOC' || AF.lat === 'PATH')) {
        const dr0 = A.drSlip ?? 0.80, bCap = A.betaSlip ?? 0.61, phCap = A.bankSlip ?? 0.26, aU = Math.abs(c.da) / SERVO_GAINS.daMax;
        if (slipDr == null) slipDr = dr0;
        slipAUT = aU > (A.slipAU ?? 0.90) ? slipAUT + dt : 0;   // (G3914: a held aileron, not a burst)
        const spiral = (P3_ ? slipAUT > 1 : aU > (A.slipAU ?? 0.90)) || Math.abs(ph) > phCap || Math.abs(beta) > bCap;
        const calmS = aU < (A.slipAUlo ?? 0.70) && Math.abs(ph) < 0.66 * phCap && Math.abs(beta) < 0.86 * bCap;
        slipDr = clamp(slipDr + (spiral ? -0.4 : calmS ? (P3_ ? 0.25 : 0.08) : 0) * dt, 0.15, dr0);
        c.dr = (1 - slipK) * c.dr + slipK * slipSg * slipDr;
      } else if (slipK === 0) slipDr = null;
      ap.slip = slipK > 0 ? { k: slipK, sg: slipSg, dr: slipDr } : null;   // (the slip, published: flight_script's samples, the controls strip)
      // WINGS-LEVEL (A0 16 Nov): LOW ON THE FINAL AND IN THE FLARE THE RUDDER GIVES WAY TO THE WINGS. A sideslip rolls the aeroplane
      // by its dihedral effect (Clb); where that roll is more than the aileron holds - the stick on its stop against the bank, the
      // bank past 6 deg - a pilot takes the foot off and lets the nose weathercock into the air, the sideslip and its roll go with
      // it. The refit Cessna (Clb -0.075, Roskam's C172 about -0.09) went from 21 deg of bank on the aileron's stop to its back
      // in tw_ski's flare with the decrab's rudder held on -0.35 (-18 deg of sideslip). The rudder's share (wlK) is wound down at
      // 3 /s while the aileron is pinned so, given back at 1 /s once it has room; under wlAgl (30 m) in FINAL / FLARE, airborne
      if (P3_ && onG === 0 && (ap.phase === 'FINAL' || ap.phase === 'FLARE') && aglG < (A.wlAgl ?? 30)) {
        const aW = Math.abs(c.da) / SERVO_GAINS.daMax;
        const pinned = aW > 0.9 && c.da * ph < 0 && Math.abs(ph) > 0.10;
        wlK = clamp(wlK + (pinned ? -3 : aW < 0.7 ? 1 : 0) * dt, 0, 1);
        if (wlK < 1) { c.dr *= wlK; if (!wlSaid && wlK < 0.5) { wlSaid = true; say('wings-level', 'the rudder eased off: the aileron on its stop against ' + Math.round(Math.abs(ph) * 57.3) + ' deg of bank (' + Math.round(beta * 57.3) + ' deg of sideslip)'); } }
      } else { wlK = 1; if (ap.phase !== 'FINAL' && ap.phase !== 'FLARE') wlSaid = false; }
      // G381.1: POWER WHEN THE ELEVATOR RUNS OUT. On the approach and in the
      // flare, an aeroplane whose elevator sits on its nose-up stop cannot
      // hold the slope or the hold-off at idle — the drawn-tail Caravan-alike
      // fell 3 m/s below a 2.2 deg slope with de at 0.35 and went around
      // twice for the terrain; the C172-alike mushed on at 0.99 Vs with full
      // flap, de on its stop, at 1.9 m/s. What a pilot does is add power: the
      // slipstream gives the tail its authority back and the thrust carries
      // the sink. The assist winds up while the elevator is past 0.30
      // (0.35 is the stop), unwinds once it is back under 0.22, is capped at
      // `apAssistMax` (0.40) and is ADDED to whatever the thrust mode set —
      // the speed hold's floor, the flare's idle. It never fires when the
      // elevator has room, so every aeroplane that flies its approach at
      // idle is unchanged.
      // G970: ...AND THE FLOOR IS A SPEED. Past 0.30 of elevator the assist
      // came in the last half-second: the stick winds back over the whole
      // hold-off while the wing bleeds, and in ground effect (the ground's
      // image takes the tail's downwash away) the attitude falls short of what
      // the servo asks long before the stop - the C172-alike held 6.9 deg on
      // 0.25-0.29 of elevator from 3.5 m, bled 24 -> 22 m/s (1.07 Vs0) and
      // arrived at 2.0 m/s; the Stearman-alike held 11 deg from 2.2 m and
      // arrived at 1.5 at its tunnel's ground-effect limit, 1.14 Vs. Under
      // 1.15 Vs0 with the stick back the power comes in (0.5 a second), as a
      // pilot cushions a flare the elevator cannot finish, up to the assist's
      // own 0.40 (0.30 held the C172 in x2 to 1.04 Vs0); the hold-off asks a
      // firmer sink there (below). C172 2.10 -> 1.14 m/s at 1.09 Vs0 (x2:
      // 2.34 -> 1.21 at 1.07), Stearman 1.57 -> 1.17. The fast arrival's
      // trickle cap and the unwind are unchanged
      if (ap.phase === 'FLARE' && AF.thr === 'IDLE') {   // G399.7: FINAL's half retired — TECS carries its own saturation (the raised Vref)
        const slow = V < (A.flareFloorK ?? 1.15) * (sheetOf() && sheetOf().Vs0 ? sheetOf().Vs0 : (A.VRot || 18) / 0.99);
        const sat = SV.aDe > 0.30 || (slow && SV.aDe > 0), free = SV.aDe < 0.22 && !slow;
        // in the flare the assist depends on the SPEED: a slow arrival (the
        // C172-alike at 1.13 VRot, full flap) needs the power to finish its
        // hold-off (1.9 -> 1.0 m/s); a fast one (the Caravan-alike at 1.6
        // VRot, no flap, the tail out of authority) only floats on it — 836 m
        // of run, stopped 8 m from the end — so it gets a trickle (0.12: 0.59 m/s, 669 m; at 0.05 it arrived at 2.3 m/s)
        const fast = V > 1.35 * (A.VRot || 18);
        const cap0 = ap.phase === 'FLARE' ? (fast ? (A.apAssistFlareFast ?? 0.12) : slow ? (A.apAssistMax ?? 0.40) : (A.apAssistFlare ?? 0.30))
                  : (A.apAssistMax ?? 0.40);
        // G1949 (PILOT-ONE-2): WHERE THE STRIP IS TIGHT THE POWER ARRESTS A HARD ARRIVAL, IT DOES NOT HOLD THE AEROPLANE
        // OFF. Under 1.15 Vs0 the assist cushioned the Cub's hold-off at East Point (150 m) at 0.75 m/s of sink on 0.2-0.3
        // of throttle from 1 m: it touched 55 m in and rolled 23 m past the end (no assist at all: 39 m in, 2 m left - but
        // at Jumbo Mine's 8.5 deg slope the Cub then arrived at 2.9 m/s). So on a short field with less strip ahead than
        // the short stop + 40 m (flLeft, FLARE) it winds up only while the sink is over 1 m/s and comes off at once (1/s)
        // under 0.9: the landing is put on, firmly, not floated. With the room (Jumbo Mine: ~220 m ahead for ~130) the
        // cushion is the one every landing has
        // WS-109 (the user 29 Nov, the Chinook at 02/20: "almost no flaring, so quite a hard touchdown"): A HIGH THRUST LINE GETS
        // NO CUSHION. Its power pitches the nose DOWN: the Chinook (a pusher over the wing) held off to 0.83 m/s of sink at 2.5
        // m, the assist came in (0.09 -> 0.39), the nose fell +2 -> -2.3 deg and it touched at 1.68 m/s. highThrust: the hold-off
        // is the elevator's alone
        const cap = highThrust ? 0 : cap0;
        const tight = ap.shortFld && flLeft < stopDistShort(V) + 40, sinkNow = -vcg[1];
        // FLARE-RISE (Planes' reds-shapefit-1, 24 Dec: the Skymaster-alike's game birth, 1009 kg, Vs 27.1, a push-pull twin): THE
        // CUSHION NEVER HOLDS THE AEROPLANE UP. Its hold-off sat on 0.22-0.29 of elevator - neither past 0.30 nor under 0.22 - at
        // 31.4 m/s, on the 1.15 Vs0 floor, so the assist wound up to its 0.30 and nothing took it off: two IO-360s at 0.30 climbed
        // it +0.3 to +1.0 m/s from 1.4 m and it floated to 'go-around floating with 428 m left', twice. Rising in the flare the
        // assist comes off (1/s), as on a tight strip
        // (flr-2, the Push-pull starter's fitted birth - flap 0.85, 1001 kg, 25-29 m/s: the round-out ballooned to 6 m and the
        //  assist, under 1.15 Vs0 at 0.40, then HELD it level at 4-6 m for 15 s, sawing 0-0.40 on the rise alone - vs 0 +- 0.3,
        //  the hold-off asking -1.2: 'floating with 534 m left' again. The cushion is for a sink FASTER than the hold-off asks:
        //  sinking slower than that by 0.3 m/s, or rising, it comes off)
        // (flr-3 / flr-1, the gate table: the sink clause took the Cub's cushion away in its last metre at HOME - calm, sand, club,
        //  bush and A3: sink 0.73-0.87 -> 1.63-1.80 m/s, five PILOTMATRIX cells. The hold-off over the ground is the elevator's
        //  and the cushion's together; the HOVER it was for sat at 4-6 m. So the sink clause only from 2 m up: under that the
        //  cushion stays the one every landing had, and only a real rise takes it off)
        // FLARE-RISE 4 (the Pilot's reds: cub:HOME:calm:bush went true -> warn on FLARE-RISE 3 alone, sink 1.24 -> 1.57 m/s, aim
        // 33 -> -2 m): "SLOWER THAN ASKED" IS READ AGAINST THE HOLD-OFF'S OWN ASK, NOT THE SLOW ARRIVAL'S FLOOR. Under 1.15 Vs0 the
        // ask carries G970's 1.0 m/s floor, and that floor is already the answer to a float on the assist (its own words above).
        // Read against it, every slow cushioned hold-off looked like the hover: the bush Cub at 2.50 m, sinking 0.47 of the 1.00
        // asked (0.68 of it the law's, h / flTau), lost its cushion (0.32 -> 0.09), the sink rebuilt to 1.97 m/s, the assist wound
        // back to 0.40 in the last metre and it touched short at 1.57. Against the law's ask without the floor (vsE): 1.09 m/s,
        // aim 3; hamfist's balloon at 2.25 m (an ask of 0.98, all the law's) still takes it off at once (0.32 m/s, as FLARE-RISE
        // 3); and the Push-pull starter's hover at 4-6 m (an ask of 1.3-2.0, the law's) still lands (STOPPED 266 s)
        const slowSink = aglG > 2 && flDbg && Number.isFinite(flDbg.vsE) && vcg[1] > flDbg.vsE + 0.3;
        const rising = vcg[1] > 0.15 || slowSink;
        pAsst = clamp(pAsst + (rising ? -1.0 : sat && !(tight && sinkNow < 1.0) ? (A.apAssistRate ?? 0.50) : (tight && sinkNow < 0.9) ? -1.0 : free ? -0.25 : 0) * dt, 0, cap);
        if (pAsst > 0) c.thr = clamp(c.thr + pAsst, 0, 1);
      } else pAsst = 0;
      AF.fd = { pitch: SV.thCA, bank: SV.phCA };
    };

    // ---- the pilot's own helpers ---------------------------------------------------
    // climb-or-level on a leg: FLC + FULL until near the target, then ALT + SPD;
    // a ceiling that will not come is ACCEPTED, said once
    const altMode = (hTgtAbs, Vlevel, bl, nav) => {
      const dh = hTgtAbs - cg[1];
      // P0.5: ONE LAW — the height demand saturates at the sheet's climbMax
      // (full throttle) and the speed weight moves to the elevator by
      // itself; climbMode is kept as a REPORT (the ceiling check, the card)
      if (climbMode && dh < 8) climbMode = false; else if (!climbMode && dh > 40) climbMode = true;
      engage(nav, 'TECS', 'TECS', { alt: hTgtAbs, vs: null, gs: null, vsUp: null, vsDn: null, ias: climbMode ? ap.VClimb : Vlevel, bank: climbMode ? Math.min(bl, A.bankClimb ?? 0.35) : bl });
      if (climbMode) {
        ceilT += dt;
        const stalled = ceilT > 60 && vsSlow < 0.15, marginal = ceilT > 75 && vsSlow < 0.4;
        if ((stalled || marginal) && !ceilingSaid) {
          ceilingSaid = true;
          say(stalled ? 'wont-climb' : 'ceiling-accepted', (stalled ? 'no climb left (' : 'still climbing ') + vsSlow.toFixed(2) +
              (stalled ? ' m/s) — accepting ' : ' m/s — flying the circuit at ') + Math.round(cg[1] - ap.altRef) + ' m');
          ap.hCruise = Math.max(A.hSafe + 10, cg[1] - ap.altRef);
          if (ap.plan) ap.plan.hC = ap.hCruise;
          // B6: THE ACCEPTED CEILING IS THE CIRCUIT'S. Only hCruise came down;
          // every leg kept its planned L.h, legAlt asked it again the next step,
          // dh > 40 put climbMode back on and the aeroplane went on climbing for
          // the height it had just given up — the verdict was a word. The legs
          // above the ceiling come down to it, and their published heights
          // (hPlan, G710) are planned again.
          if (ap.legs) {
            for (const L of ap.legs) if (L.h != null && L.h > ap.hCruise) L.h = ap.hCruise;
            planLegH(ap.legs);
          }
          climbMode = false;
        }
      } else ceilT = 0;
    };
    // G3304 (AP-ADAPT, the user 18 Oct on the Mosquito: "it struggles a lot maintaining altitude"): THE GROUND THE
    // AEROPLANE WILL FLY OVER. The circuit legs' floor read the ground 1500 m ahead along the leg's own line whatever was
    // left of it; on the Mosquito's 41 m/s circuit at w3 the downwind's last kilometre looked past the base turn onto
    // ground it never flies over - the target climbed 178 -> 505 m, snapped back at BASE, and the final began 70 m high (a
    // go-around, the leg never finished). The 1500 m are now the PATH: this leg to its end plus one turn radius, then the
    // next leg's first stretch for what is left of the 1500 (the Pilot coordinator's form: the hill strips keep their
    // margin where the circuit turns toward the ground). A leg with 1500 m or more left looks as it did, seven samples
    // the same; the last leg of a list (no next) looks as it did
    const legAlt = (L) => {
      const g = legGeom(L);
      // G3914: THE CIRCUIT'S PROFILE IS FLOWN - level at the circuit height, then down at gD to the slope's height where the final begins, by
      // the path left to it (read 5 s ahead, as the enroute profile is). The ground is the exception, not the rule (the old floor below re-read
      // 1.5 km ahead every step, the circuit rose and fell with the hills): 2 hSafe under the leg still to fly, said once
      if (L.prof && ap.plan) {
        const P = ap.plan, rem = Math.max(0, (L.B[0] - cg[0]) * g.ux + (L.B[1] - cg[2]) * g.uz);
        const dRem = Math.max(0, rem + L.rest - 5 * Math.max(Vg, 10));
        const hP = ap.altRef + Math.min(P.hC, P.hIaf + P.gD * dRem);
        const react = terrainAhead(cg[0], cg[2], g.ux, g.uz, Math.min(1500, rem + Rturn)) + Math.max(2 * A.hSafe, 40);
        if (react > hP + 1) {
          if (!vpReact) { vpReact = true; ap.vpReact = (ap.vpReact || 0) + 1; say('terrain-react', 'the ground ahead stands within ' + Math.round(Math.max(2 * A.hSafe, 40)) + ' m of the plan on ' + L.name + ' - climbing to ' + Math.round(react) + ' m'); }
          return react;
        }
        if (react < hP - 20) vpReact = false;
        return hP;
      }
      const base = ap.altRef + (L.h != null ? L.h : ap.hCruise);
      // G3326: a designed approach's legs (fly.terrainOk) fly the designer's heights - the record vouches for the corridor
      if (L.designed && ap.route.to && ap.route.to.fly && ap.route.to.fly.terrainOk) return base;
      const rem = Math.max(0, (L.B[0] - cg[0]) * g.ux + (L.B[1] - cg[2]) * g.uz);
      const N = (ap.legs && L === ap.legs[ap.legI]) ? ap.legs[ap.legI + 1] : null;
      let gr;
      if (rem >= 1500 || !N || !N.A || !N.B) gr = terrainAhead(cg[0], cg[2], g.ux, g.uz, 1500);
      else {
        const gN = legGeom(N);
        gr = Math.max(terrainAhead(cg[0], cg[2], g.ux, g.uz, Math.min(1500, rem + Rturn)),
                      terrainAhead(N.A[0], N.A[1], gN.ux, gN.uz, 1500 - rem));
      }
      return Math.max(base, gr + Math.max(2 * A.hSafe, 40));
    };
    const legSpeed = (L) => L.V === 'turn' ? VTurnLeg() : L.V === 'pattern' ? VPatLeg() : L.V === 'climb' ? ap.VClimb : ap.VCruise;
    // G2500 (CESSNA-VREF): THE STRIP LEFT AHEAD of the aeroplane along the landing frame (the roll-out's own)
    const rollLeft = () => { const t_ = ap.route.to; return (t_.x + F.ux * t_.len / 2 - cg[0]) * F.ux + (t_.z + F.uz * t_.len / 2 - cg[2]) * F.uz; };
    // G2500 (CESSNA-VREF): THE LANDING THE AEROPLANE CAN MAKE. When the elevator cannot hold Vref (vref-raised: the load
    // door's metal Cessna, its engine at the drawn station, lands flapless and needs 0.41 of elevator at 28.9 m/s - the
    // servo stops at 0.35) the approach is flown at the speed it CAN hold, and the flare cannot bleed it either (the stop
    // from its first second): the touchdown is at that speed, not the sheet's 1.15 Vs0, and the technique was planned
    // on the sheet's run (249 m for 520: 'normal', the brakes at 22 m/s). Judged on the final, before the flare, on the
    // pilot's own stop law (the strip's surface, its grade along the landing, the brakes at brakeMax) from that speed,
    // with 3 s of float past the aim (the flare on the stop floated 0-80 m): room for it past the normal aim with 15 %
    // to spare -> nothing changes; else SHORT-FIELD (the aim at the short mark while 300 m remain to move it, the brakes
    // from the touch - G1936's technique); and if the short-field stop does not fit either, THE STRIP IS REFUSED: said
    // with the numbers, flown round and diverted to the nearest strip this gear lands on that has the room (else
    // committed, said). Only an approach whose reference was raised is judged: every other aeroplane flies as before.
    // -> true when the final ended here (a go-around)
    // G2530 (PILOT-44-REDS): ...AND OVER THE GROUND. The touch, the float and the stop are run over the ground: a TAILWIND
    // along the landing adds to the speed held. Skyline Altiport is landed one way (uphill) and the game's 8 kt / 250 deg
    // day blows 4.9 m/s down it: the load door's metal Cessna was judged on 33.3 m/s (short-field stop 238 m, 257 m left -
    // landed), touched 127 m in at 36.7 m/s over the ground, rolled off the top end at 8 m/s and broke up. The wind along
    // the landing is read once a final (the mean of five samples over the next 16 s at 10 m over the aim - not a gust);
    // a headwind is not credited (a strip that fits in calm air fits into the wind: every such judgement as before).
    // (climate.sample: the full field, never the solver's linearised cache - the flight it judges is not moved by it)
    const tailOf = (to) => {
      if (heldTail && heldTail.id === to.id) return heldTail.v;
      let v = 0;
      const CL = world && world.climate, wS = CL && typeof CL.sample === 'function' ? (x, y, z, t) => CL.sample(x, y, z, t) : null;
      if (wS) {
        const pA = wp(F, ap.xAim, 0), y = groundH(pA[0], pA[1]) + 10;
        for (let k = 0; k < 5; k++) { const w = wS(pA[0], y, pA[1], ap.t + 4 * k); v += (w[0] * F.ux + w[2] * F.uz) / 5; }
      }
      heldTail = { id: to.id, v: Math.max(0, v) };
      return heldTail.v;
    };
    const judgeHeld = (dAim) => {
      const to = ap.route.to;
      if (!to || to.surface === 4 || sim.hydro || !world || typeof world.terrainH !== 'function') return false;
      const Vtd = ap.VAppr * ST.VapprK + tVAdapt, tail = tailOf(to), Vg = Vtd + tail;
      const sEnd = (to.x - F.ox) * F.ux + (to.z - F.oz) * F.uz + to.len / 2, sThr0 = sEnd - to.len;
      const stopOn = (a, grade, v) => {
        const row = (typeof GROUND_SURF === 'object' && GROUND_SURF[surfNow(a.surface)]) || [CRR, MU_BRAKE, 0.8];
        const aS = A.aStop || 9.81 * ((row[0] ?? CRR) + (A.brakeMax || 0.3) * brkMu(row[1] ?? MU_BRAKE)) * 0.8 + 9.81 * grade;
        return v * v / (2 * Math.max(0.5, aS)) + v * 1.0;
      };
      const pT = wp(F, sThr0, 0), pE = wp(F, sEnd, 0);
      const grade = (groundH(pE[0], pE[1]) - groundH(pT[0], pT[1])) / Math.max(1, to.len);   // + uphill along the landing
      const need = stopOn(to, grade, Vg), needS = (A.stopShortK ?? 0.84) * need, fl = 3 * Vg;
      const r0 = v => Math.round(v);
      if (ap.appr) ap.appr.held = { Vtd: Math.round(Vtd * 10) / 10, tail: Math.round(tail * 10) / 10, need: r0(need), needShort: r0(needS), room: r0(sEnd - ap.xAim - fl), grade: Math.round(grade * 1000) / 1000 };
      const room0 = sEnd - ap.xAim - fl;
      if (!ap.shortFld && room0 < 1.15 * need && !(ap.appr && ap.appr.up)) {   // (WS-112: never on an uphill's energy plan - its roll is a climb)
        ap.shortFld = true;
        if (ap.appr) { ap.appr.technique = 'short'; ap.appr.heldShort = true; }
        const aimS = sThr0 + Math.max(10, 0.06 * to.len);
        // (never before an aim G2125 displaced down the strip for an obstacle - that aim is the approach's clearance)
        if (dAim > 300 && aimS < ap.xAim && !(ap.appr && ap.appr.displaced)) { ap.xAim = aimS; if (ap.appr) ap.appr.aimIn = r0(aimS - sThr0); }
        say('held-speed-short-field', (tVAdapt > 0.5 ? 'the elevator holds ' : 'the approach flies ') + Vtd.toFixed(1) + ' m/s on this final' + (tail > 0.5 ? ' (' + Vg.toFixed(1) + ' over the ground: ' + tail.toFixed(1) + ' m/s behind)' : '') + ': the stop from it needs ' + r0(need) + ' m, ' +
            r0(room0) + ' m of ' + (to.name || to.id) + ' are left past the aim and the float - landing short-field (aim ' + r0(ap.xAim - sThr0) + ' m in, the brakes from the touch)');
      }
      heldJudged = ap.shortFld ? 'short' : 'normal';
      const room = sEnd - ap.xAim - fl;
      if (heldJudged === 'short' && room < (RC_ ? (A.stopShortK ?? 0.84) * (0.8 * (need - Vg) + Vg) : needS) && dAim > 0) {   // (G3491: the stop at full brakes)
        // DARE (the user via A0, 17 Nov: 'The autopilot shouldn't decline too easily ... it can go and crash, but it shouldn't decline
        // too politely ... You don't refuse it'): THE SHORT FINAL IS FLOWN, NOT REFUSED. The held speed's stop not fitting the room past
        // the aim was a go-around and a diversion ('not landing there' - the Cub at East Point from HOME, 17.3 m/s with 5 m/s behind:
        // 187 m needed, 73 m left, to w8); now it is said with its numbers and landed short-field, the brakes from the touch. The
        // strip's end is the outcome. (The dispatch's strip-too-short - a destination never planned on a strip shorter than the
        // sheet's run - stays: A0's default (i))
        heldJudged = 'short';
        if (!ap.stripShortSaid) { ap.stripShortSaid = true; say('strip-short', (to.name || to.id) + ': ' + (tVAdapt > 0.5 ? 'the elevator holds ' : 'the approach flies ') + Vtd.toFixed(1) + ' m/s' + (tail > 0.5 ? ' (' + Vg.toFixed(1) + ' over the ground: ' + tail.toFixed(1) + ' m/s of wind behind on its one way in)' : '') + ', the short-field stop from it needs ' + r0(needS) +
            ' m, ' + r0(Math.max(0, room)) + ' m are left past the aim and the float - landing it short-field, no margin'); }   // (once an approach: the judge reads every step)
        committed = true;
        return false;
      }
      return false;
    };
    const goAround = why => {
      const fitLast = heldJudged === 'short' || heldJudged === 'normal';   // G3491: the last approach judged landable
      ap.gaN = (ap.gaN || 0) + 1; ap.gaWhy = why;
      say('go-around', why + ' (attempt ' + ap.gaN + ')');
      go('GOAROUND'); gaT = 0; SV.IthMaxT = 0.15; finalLevel = null; tVAdapt = 0; tDeSatT = 0; tPinT = 0; heldSeed = !!ap.vHeld; heldJudged = null; heldTail = null; ap.stripShortSaid = false;
      // G2460: A GO-AROUND IS ANOTHER CIRCUIT - the watchdog's patience with it (the Wipline C172's ham-fist went round
      // twice, unstabilised, and was 'out of patience' at 600 s in BASE of the third circuit it then landed from)
      ap.budget = Math.max(ap.budget, ap.t + 400);
      SV.thrC = A.thrCruise; thLift0 = th;
      // G1936: TWICE ROUND A SHORT FIELD IS A DIVERSION, NOT A COMMITTED THIRD TRY. The go-around count is capped
      // at two and the third arrival is committed - into the trees past East Point's end on the user's Cub (touched
      // 81 m in, stopped 74 m past it). A pilot diverts: the nearest strip this gear lands on with room for the
      // landing run (1.6 x the sheet's, 450 m at least), said, flown as a cross-country from here
      // (G3491: with A.rc, a strip the last approach was judged to fit is not diverted from - the third is committed)
      // DARE (the user, 17 Nov): ...AND TWICE ROUND IS NOT A DIVERSION. The third arrival is committed (canGA: two go-arounds), said
      // 'committed-unstable' if it is unstable - the Jodel's 'twice round Cabin Strip - diverting to New Community' was a polite decline.
      // G1936's diversion stays only behind ap's gaDivert (no card sets it)
      if (A.gaDivert === true && ap.shortFld && ap.gaN >= 2 && world && world.aerodromes && !(RC_ && fitLast)) {
        const need = Math.max(450, 1.6 * ((sheetOf() && sheetOf().LDGrun) || 0));
        let best = null, bd = Infinity;
        for (const a of world.aerodromes) {
          if (a === ap.route.to || !(a.len >= need)) continue;
          if (typeof stripAllows === 'function' && !stripAllows(gearK, a).ok) continue;
          const dd = Math.hypot(a.x - cg[0], a.z - cg[2]);
          if (dd < bd) { bd = dd; best = a; }
        }
        if (best) {
          say('divert', 'twice round ' + (ap.route.to.name || ap.route.to.id) + ' — diverting to ' + (best.name || best.id) + ' (' + Math.round(best.len) + ' m, ' + (bd / 1000).toFixed(1) + ' km)');
          ap.route = { from: ap.route.to, to: best }; ap.xc = true; ap.gaN = 0; committed = false; ap.diverting = true;
          ap.budget = Math.max(ap.budget, ap.t + routeBudget(ap.route.from, best));
        }
      }
    };
    // the arrival at the destination, planned from where the aeroplane is now
    const planFromHere = () => {
      const { from, to } = ap.route;
      ap.climbHold = null; ap.descHoldN = 0;   // G2450 / G2520: a new arrival plan ends a climb hold (DESCENT D3: and its count of descent holds)
      ap.fafCapped = false;  // DESCENT: set by a designed approach whose FAF was capped (below)
      const climbDir = [F.ux * ap.dirX, 0, F.uz * ap.dirX];
      let u;
      // G1945 DEST-TO: a re-plan in the air (ap.setDest) arrives the cross-country way, whatever the To
      if (ap.xc || replanning) u = dirAt(to, to.x - cg[0], to.z - cg[2]);
      // P1.A: the circuit lands the SCORED direction (the wind, the slope,
      // the obstacles) with the climb-out as the preference — on a flat strip
      // in calm air that is the way it took off; on a hillside the other way
      else if (siteModelOf(to)) u = dirAt(to, climbDir[0], climbDir[2], 'land');
      else u = ap.takeoffDir || [F.ux * ap.dirX, F.uz * ap.dirX];
      const P = planArrival(to, u, from);
      const FL = P.F;
      const sNow = alongOf(FL, cg), cNow = leftOf(FL, cg);
      // G3326 (CABIN-ARRIVAL, 20 Oct - the cabin probe: Rufus off the Cabin Strip planned a 512 m circuit on the side the
      // terrain chose, over the valley's ridges, and an 8.7 km final the 240 s rule went round from twice, then diverted):
      // A DESIGNED APPROACH IS FLOWN AS DESIGNED. A strip whose record draws its approach (fly.appr, ED-2's format: world
      // metres, outermost first, the last point the threshold) is joined at the drawing's first point: the slope begins
      // there (the FAF), the level run before it on the extended centreline, and the turn onto it a teardrop on the
      // record's side (fly.side) one turn-diameter beyond - the aeroplane leaving the tight zone is already on that line,
      // outbound. Every leg's height is the slope's at the FAF; with fly.terrainOk the legs' terrain floor is the
      // designer's (legAlt below). A strip without fly.appr: as before, to the bit
      const DA = !ap.xc && !replanning && to.fly && Array.isArray(to.fly.appr) && to.fly.appr.length >= 2 ? to.fly : null;
      if (DA) {
        const a0 = DA.appr[0], sFafD = alongOf(FL, [a0[0], 0, a0[1]]), dFaf = P.sAim - sFafD;
        if (dFaf > 500) {
          const sideD = DA.side === -1 ? -1 : DA.side === 1 ? 1 : P.side;
          P.side = sideD; P.sideForced = true; P.designed = true;
          P.sFaf = sFafD;
          // DESCENT (the user, 15 Nov: Rufus off Cabin Strip "unable to lose altitude fast enough", its log: ENROUTE and BASE
          // climbing to 989 m, the final begun 800 m over the strip): THE DRAWN FAF IS NOT CLIMBED TO ON A STEEPENED SLOPE. The
          // slope's height at the drawing's first point is the plan's on the type's own slope (A.gs; Cabin Strip's 4923 m: 326 m);
          // a steeper slope (an obstacle's reqGs, the STOL slope, up to gsMax 0.16: 788 m at that distance) is the slope near the
          // threshold, not out at the FAF - the legs keep the type's slope or the circuit height, whichever is higher, and the
          // final flies level from the FAF until the steep slope comes down to meet it (FINAL's latched level), then down it
          const hDesG = aimAlt() + ap.gs * dFaf - ap.altRef;
          // DESCENT D2 (16 Nov): THE CIRCUIT'S HEIGHT, NOT THE TYPE'S SLOPE. L40d's physics canon steepened Rufus's own slope 0.066 ->
          // ~0.10, and max(type slope, circuit) then put the drawn FAF at 494 m - the aeroplane climbed 306 -> 494 on its way in to come
          // down again (rufus_cabin_trees' top 506 -> 673 m). Never higher than the circuit: FINAL holds level under the slope (fafCapped)
          P.hC = Math.max(A.hSafe + 10, Math.min(hDesG, ap.hCruise));
          if (ap.appr) ap.appr.designed = { dFaf: Math.round(dFaf), hFaf: Math.round(P.hC), hSlope: Math.round(hDesG) };
          ap.fafCapped = P.hC < hDesG - 4;   // (FINAL: level under the steep slope until it comes down to meet the aeroplane)
          P.sIaf = P.sFaf - Math.max(400, 10 * VTurn);
          const R2 = 2 * Rturn, tlD = Math.hypot(vcg[0], vcg[2]);
          const RcD = 2 * (1.05 * Math.max(V, 8)) ** 2 / (9.81 * Math.tan(bankLim));
          const aheadD = tlD > 3 ? [cg[0] + vcg[0] / tlD * RcD, cg[2] + vcg[2] / tlD * RcD] : [cg[0], cg[2]];
          const outP = wp(FL, P.sIaf - R2, sideD * R2), iaf = wp(FL, P.sIaf, 0);
          startLegs([{ name: 'ENROUTE', A: aheadD, B: outP, h: P.hC, V: 'cruise', enroute: true, designed: true },
                     { name: 'BASE', A: outP, B: iaf, h: P.hC, V: 'turn', designed: true },
                     { name: 'FINAL', A: iaf, B: wp(FL, P.sAim, 0) }]);
          // (the flight's budget given the drawn approach's own length - at the approach speed, 1.6x, plus the roll: the probe's
          // game-day flight landed well on the first final and was called 'gave-up' in it at 600 s)
          { const lenD = Math.hypot(outP[0] - aheadD[0], outP[1] - aheadD[1]) + Math.hypot(iaf[0] - outP[0], iaf[1] - outP[1]) + (P.sAim - P.sIaf);
            ap.budget = Math.max(ap.budget || 0, ap.t + 1.6 * lenD / Math.max(10, ap.VAppr || A.VAppr || 20) + 120); }
          if (!ap.designedSaid) { ap.designedSaid = true; say('designed-approach', 'flying the approach drawn for ' + (to.name || to.id) + ': the slope from ' + Math.round(dFaf) + ' m out at ' + Math.round(P.hC) + ' m, turning in on the ' + (sideD > 0 ? 'left' : 'right')); }
          if (tlD > 3) pathFrom = [cg[0], cg[2]];
          ap.holdDir = climbDir;
          return ap.legs[0].name;
        }
      }
      // BOWL-LAND: over the rim straight to the circle's tangent point, the circle down, the short final (flyBowl)
      if (P.bowl) {
        const B = P.bowl, tl = Math.hypot(vcg[0], vcg[2]), Rc = 2 * (1.05 * Math.max(V, 8)) ** 2 / (9.81 * Math.tan(bankLim));
        const aheadB = tl > 3 ? [cg[0] + vcg[0] / tl * Rc, cg[2] + vcg[2] / tl * Rc] : [cg[0], cg[2]];
        // to the circle's centre, the last 2 km at the pattern's speed; the leg ends 3 radii from it (below) - the circle is joined from any side,
        // where the corner onto the final, near a reversal, has no fillet (the first flight went round the fix for 1850 s)
        const lenB = Math.hypot(B.x - aheadB[0], B.z - aheadB[1]), kS = lenB > 3500 ? 1 - 2000 / lenB : 0, mid = [aheadB[0] + (B.x - aheadB[0]) * kS, aheadB[1] + (B.z - aheadB[1]) * kS];
        const inB = { name: 'ENROUTE', A: kS ? mid : aheadB, B: [B.x, B.z], h: P.hC, V: 'pattern', enroute: true, bowl: B };
        startLegs((kS ? [{ name: 'ENROUTE', A: aheadB, B: mid, h: P.hC, V: 'cruise', enroute: true }] : []).concat([inB, { name: 'FINAL', A: [B.ix, B.iz], B: wp(FL, P.sAim, 0) }]));
        ap.budget = Math.max(ap.budget || 0, ap.t + 1.6 * lenB / Math.max(10, ap.VCruise) + 900);
        say('bowl', 'hills stand across the final to ' + (to.name || to.id) + ' - crossing them at ' + Math.round(B.hTop - ap.altRef) + ' m, circling down inside (' + Math.round(B.R) + ' m round) to a ' + Math.round(B.d) + ' m final');
        if (tl > 3) pathFrom = [cg[0], cg[2]];
        ap.holdDir = climbDir;
        return ap.legs[0].name;
      }
      // P1: the crosswind form is the CLIMB-OUT's — the aeroplane near the
      // extended centreline; resumed anywhere else (the AP box handed back
      // over the next valley) the arrival is joined the cross-country way
      if (!ap.xc && !replanning && Math.abs(cNow) < 0.5 * P.W) {
        // G381: the crosswind leg begins where the ARC ends — one turn
        // radius ahead at the climbing bank — and the arc is armed from the
        // climb-out direction, so the aeroplane rolls out ON the leg
        // instead of R inside it
        const bC = Math.min(bankLim, A.bankClimb ?? 0.35);
        const Rc = (1.05 * Math.max(V, 8)) ** 2 / (9.81 * Math.tan(bC)) + 0.5 * V * bC / (A.bankSlew ?? 0.18);
        // P1.A: "ahead" is along the climb-out — when the landing runs the
        // other way (s falls as the aeroplane flies) the crosswind leg sits
        // one radius DOWN the frame, and the downwind that follows is flown
        // the way the aeroplane already flies: a jog out to W, no reversal
        const dirS = (u[0] * climbDir[0] + u[1] * climbDir[2]) >= 0 ? 1 : -1;
        const sA = sNow + dirS * Rc;
        startLegs([{ name: 'CROSSWIND', A: wp(FL, sA, 0), B: wp(FL, sA, P.side * P.W), h: P.hC, V: P3_ ? 'pattern' : 'cruise' }]
          .concat(patternLegs(P, sA, P.side)));
        ap.holdDir = climbDir;                 // G2125: the escape fan's axis (the crosswind leg's, below)
        return 'CROSSWIND';
      }
      // G1949 (PILOT-ONE-2): A SHORT FIELD'S LONG FINAL DOES NOT TURN A STRAIGHT-IN INTO A CIRCUIT. Its IAF sits 900 m
      // before the slope (G1936) where a long strip's is 400 m; an arrival already lined up between the two read as
      // 'not past the IAF' and joined a circuit - the Cub from w3 into tw_ski (ISLAND-TOUR's one-way w3) then
      // orbited the downwind's start for 420 s (1390 s for a 480 s leg). Straight in, the inbound IS the long
      // aligned approach: when the straight-in fits the normal IAF and not the short one, the IAF is the normal one
      const sIafN = P3_ ? P.sAim - Math.max(400, 45 * ap.VAppr) : P.sFaf - Math.max(400, 10 * VTurn);
      const inBy = (sI) => { const t = wp(FL, sI, 0), dx = t[0] - cg[0], dz = t[1] - cg[2], dl = Math.hypot(dx, dz) || 1e-9;
        return P.join !== 'downwind' && sNow < sI - 300 && (dx * FL.ux + dz * FL.uz) / dl > 0.5; };   // P1.E: a 'downwind' protocol never straight-in
      if (ap.shortFld && P.sIaf < sIafN && !inBy(P.sIaf) && inBy(sIafN)) {
        P.sIaf = sIafN;
        if (P3_) { P.sFaf = Math.max(P.sFaf, sIafN); P.hIaf = Math.min(P.hC, aimAlt() + Math.max(0, P.sAim - sIafN - 8 * ap.VAppr) * ap.gs - ap.altRef); }
      }
      const toIaf = wp(FL, P.sIaf, 0);
      let straightIn = inBy(P.sIaf);
      // P1: the first leg begins two turn radii AHEAD along the track, the
      // path from the aeroplane — the turn onto the leg is a corner the
      // path fillets (a leg through the aeroplane's own position, flown at
      // 100 deg to it, read 300 m of overshoot on every cross-country)
      const tl0 = Math.hypot(vcg[0], vcg[2]);
      const Rc2 = 2 * (1.05 * Math.max(V, 8)) ** 2 / (9.81 * Math.tan(bankLim));
      const ahead = tl0 > 3 ? [cg[0] + vcg[0] / tl0 * Rc2, cg[2] + vcg[2] / tl0 * Rc2] : [cg[0], cg[2]];
      // G2450 EAST-POINT-DEPART: A STRAIGHT-IN THAT CANNOT GET DOWN IS NOT FLOWN. The INBOUND leg's own profile (vpPlanLeg,
      // the one planner) is asked first: when the ground under it (East Point: a 667 m ridge 3.9 km out of a 21 m strip)
      // holds its end more than 30 m over the circuit height at the IAF, the final would begin far above its slope (the
      // Cub's: 593 m at 1.7 km, a go-around every time). The circuit is joined instead - the height lost over the
      // downwind and the base, the final begun from the base on its slope (the user, 5 Oct: "start from farther away")
      if (straightIn) {
        const hIn = P3_ ? P.hIaf : P.hC;   // (G3914: the straight-in ends on the slope's height, where the final begins)
        const vpT = vpPlanLeg({ name: 'INBOUND', A: ahead, B: toIaf }, ap.altRef + hIn);
        const hEndT = vpT ? vpT.h[vpT.n - 1] : null;
        if (hEndT != null && hEndT > ap.altRef + hIn + 30) {
          straightIn = false;
          say('no-straight-in', 'the ground before ' + (to.name || to.id) + ' holds the straight-in ' + Math.round(hEndT - ap.altRef - hIn) + ' m over the circuit at the final\'s start - joining the circuit to come down');
        }
      }
      if (straightIn) {
        startLegs([{ name: 'INBOUND', A: ahead, B: toIaf, h: P3_ ? P.hIaf : P.hC, V: 'cruise', enroute: true },
                   { name: 'FINAL', A: toIaf, B: wp(FL, P.sAim, 0) }]);
      } else {
        // the join from the side the aeroplane arrives on, unless the plan's side is forced (P1.A)
        const side = P.sideForced ? P.side : Math.abs(cNow) < 100 ? P.side : (cNow > 0 ? 1 : -1);
        const sJoin = P.sAim + Math.max(400, 2 * Rturn);
        const entry = wp(FL, sJoin, side * P.W);
        // G3914: THE DOWNWIND IS JOINED AT 45 DEG FROM OUTSIDE (AC 90-66C). The circuit at 1,000 ft takes a longer climb-out, and an aeroplane
        // it carried past the entry came back at it head-on: a corner of nearly 180 deg, its fillet clamped to a cusp no aeroplane can follow - the
        // Cessna circled the entry for 300 s and the downwind for 300 s more. The turn onto the 45 deg line has its own fillet, on legs long enough
        const Rj = VPatLeg() * VPatLeg() / (9.81 * Math.tan(bankLim)) * 1.05;
        let dJ = Math.max(400, 2.5 * Rj), join45 = wp(FL, sJoin + dJ, side * (P.W + dJ));
        for (let k = 0; k < 3 && Math.hypot(join45[0] - ahead[0], join45[1] - ahead[1]) < 2.5 * Rj; k++) { dJ += 1.5 * Rj; join45 = wp(FL, sJoin + dJ, side * (P.W + dJ)); }
        const legsJ = patternLegs(P, sJoin, side);
        // PILOT-REDS (22 Dec, GATE DESTTO air:metal): A 45 DEG JOIN THE AEROPLANE IS ALREADY INSIDE IS NOT FLOWN BACK TO. The metal Cessna,
        // given w2 mid-way down its enroute leg, was already between the join point and the entry (343 m off that line, 21 deg
        // to it): the legs ran 750 m ahead, back 1.5 km to join45, then back again to the entry - two corners of ~165 deg, their
        // fillets clamped into a 339 deg loop of 227 m for a turn of 336 m; it circled the enroute leg 265 s, the downwind 300 s
        // and gave up (from 1.1 km further on, the same: an 80 deg corner out to join45, then 180 back). When the corner AT join45
        // (ahead > join45 > entry) turns more than 120 deg, the aeroplane is already inside the 45 deg line and the entry is joined
        // from the point ahead directly - unless that corner onto the downwind is itself nearly head-on (G3914's case, above),
        // where the 45 deg join stays
        const turnOf = (a, b, c) => { const ux = b[0] - a[0], uz = b[1] - a[1], vx = c[0] - b[0], vz = c[1] - b[1];
          return Math.acos(clamp((ux * vx + uz * vz) / ((Math.hypot(ux, uz) * Math.hypot(vx, vz)) || 1e-9), -1, 1)); };
        // PILOT-REDS (26 Dec, GATE DESTTO air:metal on recut-3): ...AND ONLY WHERE THE DIRECT JOIN DOES NOT BEGIN WITH A U-TURN. From
        // (267, 1308), flying west at 148 s, the entry lay back east: the corner at join45 passed the test, the legs ran ahead >
        // entry, and the corner AT AHEAD (the track onto the direct leg) was ~165 deg - its fillet clamped, the reference held
        // inside the turn circle: a steady 24 deg orbit of ~330 m round (900, -650), the enroute leg timed out at 282 s and the
        // downwind at 300 s, on w2 at 947 s. The 45 deg join flew it in 420 s. The shortcut is taken only where the aeroplane is
        // truly inside the 45 deg line: its own track turns less than 120 deg onto the direct leg
        const L0J = legsJ[0], joinBehind = P3_ && tl0 > 3 && L0J && L0J.B
          && turnOf(ahead, join45, entry) > 2.1 && turnOf(ahead, entry, L0J.B) < 2.1
          && turnOf([cg[0], cg[2]], ahead, entry) < 2.1;
        startLegs(P3_ && !joinBehind ? [{ name: 'ENROUTE', A: ahead, B: join45, h: P.hC, V: 'cruise', enroute: true },
                         { name: 'ENROUTE', A: join45, B: entry, h: P.hC, V: 'pattern', prof: true, rest: (sJoin - P.sIaf) + P.W }].concat(legsJ)
                      : [{ name: 'ENROUTE', A: ahead, B: entry, h: P.hC, V: 'cruise', enroute: true }].concat(legsJ));
      }
      if (tl0 > 3) pathFrom = [cg[0], cg[2]];
      ap.holdDir = climbDir;
      return ap.legs[0].name;
    };
    // G2120 ROUTE-DRAW: THE DRAWN ROUTE BEGINS HERE - its first leg two turn radii ahead on the track, the path from
    // the aeroplane (planFromHere's own join: the turn onto the route is a corner the path fillets), every leg's
    // altitude the drawing's (hA at its start - the aeroplane's own for the first -, hB at the point)
    const routeStart = () => {
      const D = ap.drawn;
      D.state = 'flying'; D.i = 0; D.hold = null;
      const legs = D.legs.map(L => Object.assign({}, L));
      const tl0 = Math.hypot(vcg[0], vcg[2]);
      const Rc2 = 2 * (1.05 * Math.max(V, 8)) ** 2 / (9.81 * Math.tan(bankLim));
      const ahead = tl0 > 3 ? [cg[0] + vcg[0] / tl0 * Rc2, cg[2] + vcg[2] / tl0 * Rc2] : [cg[0], cg[2]];
      // a first point inside the join (nearer than the point ahead) is joined straight from the aeroplane
      const B0 = legs[0].B;
      legs[0].A = Math.hypot(B0[0] - cg[0], B0[1] - cg[2]) > 1.5 * Rc2 ? ahead : [cg[0], cg[2]];
      for (let k = 0; k < legs.length; k++) {
        const L = legs[k];
        L.hA = k ? legs[k - 1].hB : cg[1];
        L.hPlan = Math.round(L.hB); L.hPlanA = Math.round(L.hA);
      }
      // G2125 / G2120: THE ROUTE'S VERTICAL PROFILE IS PILOT-PROFILE'S PLANNER (44_vprofile.js, 'drawn' mode), planned
      // ONCE here from the aeroplane's height with the strip's own numbers (38c_route.js routeVPerf): the drawing's ramp
      // raised to each leg's minimum en-route altitude, its climbs moved earlier, its descents held; each leg's hPlan the
      // height planned at its point (what the map and the plan line show is what is flown)
      // (D.vp not enumerable: the worker's snapshot mirrors ap.drawn, and the page's strip plans its own from the same numbers)
      let vp = null; vpReact = false;
      if (typeof VPROFILE === 'object' && typeof routeVPerf === 'function') {
        try { vp = VPROFILE.plan(world, legs.map(L => ({ name: L.name, A: L.A, B: L.B, hA: L.hA, hB: L.hB })), routeVPerf(D.route, ap.routePerf(), cg[1]), {}); } catch (e) { vp = null; }
      }
      Object.defineProperty(D, 'vp', { value: vp, enumerable: false, configurable: true, writable: true });
      if (D.vp) for (let k = 0; k < legs.length; k++) { legs[k].hPlan = Math.round(VPROFILE.at(D.vp, D.vp.legs[k].s1)); legs[k].hPlanA = Math.round(VPROFILE.at(D.vp, D.vp.legs[k].s0)); }
      ap.legs = legs; ap.legI = 0; ap.trackHold = false; airPath = null;
      pathFrom = tl0 > 3 ? [cg[0], cg[2]] : null;
      const tl = Math.hypot(vcg[0], vcg[2]);
      if (tl > 3) ap.holdDir = [vcg[0] / tl, 0, vcg[2] / tl];
      committed = false; slopeCaptured = false; finalLevel = null; heldOut = false; escapeHdg = null;
      say('route-start', 'flying the drawn route ' + D.name + ' from here: ' + legs.map(L => L.name + ' ' + L.hPlan + ' m').join(', '));
      return 'ROUTE';
    };
    // ...AND ENDS AS ITS RECORD SAYS
    const routeEnd = () => {
      const D = ap.drawn, Lz = ap.legs[ap.legs.length - 1];
      say('route-done', 'the drawn route flown' + (D.end === 'hold' ? ' - holding over ' + Lz.name : D.end === 'home' ? ' - home' : D.end === 'dest' ? ' - on to the destination' : ' - to the nearest strip'));
      const tl = Math.hypot(vcg[0], vcg[2]) || 1, ux = vcg[0] / tl, uz = vcg[2] / tl;
      if (D.end === 'hold') {
        // the orbit through the last point, tangent to the track there (no reversal), turning the way the route's last
        // corner turned (+1: the world angle increasing)
        const Rh = Math.max(300, 1.4 * (1.05 * Math.max(V, 8)) ** 2 / (9.81 * Math.tan(bankLim)));
        const Ly = ap.legs[ap.legs.length - 2];
        const g1 = Ly ? legGeom(Ly) : null, g2 = legGeom(Lz);
        const sg = (g1 && g1.ux * g2.uz - g1.uz * g2.ux < 0) ? -1 : 1;
        const cx = Lz.B[0] - sg * Rh * uz, cz = Lz.B[1] + sg * Rh * ux;
        D.hold = { x: cx, z: cz, R: Rh, h: Lz.hB, sg, name: Lz.name };
        D.state = 'hold'; airPath = null;
        return 'LOITER';
      }
      D.state = 'done';
      // (G3611: 'dest' - on to the flight's own destination, a contract's stop: the drawn route is the way there)
      let to = ap.route && (D.end === 'dest' ? ap.route.to : ap.route.from);
      if (D.end === 'land' && world && world.aerodromes) {
        const need = Math.max(350, 1.4 * ((sheetOf() && sheetOf().LDGrun) || 0));
        let best = null, bd = Infinity;
        for (const a of world.aerodromes) {
          if (a.kind === 'meadow' || !(a.len >= need)) continue;
          if (typeof stripAllows === 'function' && !stripAllows(gearK, a).ok) continue;
          const dd = Math.hypot(a.x - cg[0], a.z - cg[2]);
          if (dd < bd) { bd = dd; best = a; }
        }
        if (best) to = best;
      }
      if (!to) to = ap.route.to;
      ap.route = { from: ap.route.from, to };
      ap.xc = true; airPath = null;
      ap.budget = Math.max(ap.budget, ap.t + routeBudget({ x: cg[0], z: cg[2] }, to));
      say('route-arrival', 'arriving at ' + (to.name || to.id));
      replanning = true;
      let first;
      try { first = planFromHere(); } finally { replanning = false; }
      ap.holdDir = [ux, 0, uz];
      committed = false; slopeCaptured = false; finalLevel = null; heldOut = false; escapeHdg = null;
      return first;
    };
    // the far end of the strip along the take-off direction, from the record
    const runwayLeft = () => {
      const from = ap.route.from;
      const t = ap.takeoffDir || [F.ux * ap.dirX, F.uz * ap.dirX];
      const ex = from.x + t[0] * from.len / 2, ez = from.z + t[1] * from.len / 2;
      return (ex - cg[0]) * t[0] + (ez - cg[2]) * t[1];
    };
    // G630.1: the nearest LEVEL ground on the strip still ahead of a rollout
    // stopped on a grade (grade over +-20 m under 1 %, 25 m short of the end,
    // 400 m at most), or null — none needed, none there, no terrain
    const flatAhead = () => {
      const to = ap.route && ap.route.to;
      if (!to || !to.len || !world || typeof world.terrainH !== 'function' || sim.hydro || to.surface === 4 || Math.abs(gGrade) < 0.015) return null;
      const ux = ap.dirX * F.ux, uz = ap.dirX * F.uz;
      const rem = (to.x + ux * to.len / 2 - cg[0]) * ux + (to.z + uz * to.len / 2 - cg[2]) * uz;
      const gAt = d => (groundH(cg[0] + ux * (d + 20), cg[2] + uz * (d + 20)) - groundH(cg[0] + ux * (d - 20), cg[2] + uz * (d - 20))) / 40;
      for (let d = 10; d <= Math.min(rem - 25, 400); d += 10)
        if (Math.abs(gAt(d)) < 0.01) return { x: cg[0] + ux * d, z: cg[2] + uz * d, ux, uz, d, t0: ap.t };
      return null;
    };
    // WS-112 (the user 29 Nov, the Jodel at Mountainside Strip: "it stopped mid-way, then rolled down and crashed. The pilot
    // should have held the throttle to not go below a certain ground speed when the slope was not flat"): THE TOP OF AN
    // UPHILL STRIP, for a roll-out still moving up it - the first ground ahead under 2 % (over +-10 m) that stands at least
    // a metre over the aeroplane, up to 3 m short of the strip's end; none, and the end itself 2 m+ higher: 5 m short of the
    // end. flatAhead's 1 % and its 25 m short of the end never found w4's top (its last 20 m still 4-8 %, level only past
    // the end), and the Jodel stopped at 30 % with 0.25 of brake. Null when the grade under the wheels is under 3 %
    const topAhead = () => {
      const to = ap.route && ap.route.to;
      // (GLIDER-AIRBRAKE 2, gliders-ab1: a GLIDER has no power to push up a grade - the LS4 touched on w23's 10 % at 28 m/s, the push
      //  read its swing as a ground loop and parked it in STOPPED at 26 m/s: it rolls out on its brakes like any landing)
      if (glideKind === 'glider') return null;
      if (!to || !to.len || !world || typeof world.terrainH !== 'function' || sim.hydro || to.surface === 4 || gGrade < 0.03) return null;
      const ux = ap.dirX * F.ux, uz = ap.dirX * F.uz;
      const rem = (to.x + ux * to.len / 2 - cg[0]) * ux + (to.z + uz * to.len / 2 - cg[2]) * uz;
      const gH = d => groundH(cg[0] + ux * d, cg[2] + uz * d), h0 = gH(0);
      // the steepest 10 m on the way up, and whether full power could start the aeroplane up it from a standstill (static
      // T/W over that grade and 4 % of rolling drag, with a 15 % margin): if not, the top is reached only on the landing's speed
      const withG = r => { let g = 0; for (let d = 0; d < r.d; d += 5) g = Math.max(g, (gH(d + 5) - gH(d - 5)) / 10); r.gMax = g; r.steep = g + 0.04 > 0.85 * T0W * Math.min(1, GP.cap); return r; };
      for (let d = 10; d <= rem - 3; d += 5)
        if (Math.abs((gH(d + 10) - gH(d - 10)) / 20) < 0.02 && gH(d) > h0 + 1) return withG({ x: cg[0] + ux * d, z: cg[2] + uz * d, ux, uz, d, hTop: gH(d), t0: ap.t, climb: true });
      if (rem > 15 && gH(rem - 5) > h0 + 2) return withG({ x: cg[0] + ux * (rem - 5), z: cg[2] + uz * (rem - 5), ux, uz, d: rem - 5, hTop: gH(rem - 5), t0: ap.t, climb: true });
      return null;
    };
    const FS = def.params.flaps;
    const flapsTo = (tgt) => {
      if (!FS) return;
      const rr = (FS.rate ?? 0.15) * dt;
      c.flap = clamp(c.flap + clamp(tgt - c.flap, -rr, rr), 0, 1);
    };
    let flapTgt = 0;
    // G2816 (FLARE-NOPUSH's crosswind): A TAILWHEEL AEROPLANE IN A CROSSWIND LANDS ON ITS TAKE-OFF FLAP AT MOST (FAA-H-8083-3C
    // ch. 9: "To maintain control during an approach in turbulent air with gusty crosswind, the pilot should use partial wing
    // flaps ... touchdown at a higher airspeed to ensure more positive control"; the degree of flap varies with the wind).
    // The landing notch (G2811) brought the card Cub down at 1.08 Vs on 0.60 of flap, and in 4 m/s across HOME its roll-out
    // weathervaned 46 deg (master, flapless: 9.3; the notch with the old flare 20): capped here 15 deg, and in 2 m/s 5.9
    // (2.9 / 7.1). Decided on the pattern (downwind, base, the inbound leg) and on a final only while the flap is not yet
    // past the take-off setting - never a retraction on short final (the same chapter: "Retracting the flaps ... creates an
    // unnecessary risk"); held for the approach, cleared by the next departure. Over xwFlapK x VAppr across the runway's
    // frame; not a tricycle (no weathervane on the roll), not on the water (a float's own landing).
    // G2816b (TOUR, 9 Nov - the user's Cub w3 > tw_ski, the game's 8 kt day: on take-off flap it came in high, slipped, landed
    // 1.87 m/s 140 m into the 380 m altiport and ground-looped): NEVER ON A SHORT-FIELD APPROACH (ap.shortFld) - the short
    // field's landing is full flap at the lowest safe speed (FAA-H-8083-3C ch. 9, short-field approaches and landings), the
    // field's length governs and the approach was planned on that flap; and only over a REAL crosswind, xwFlapK 0.15 x VAppr
    // (~2.7 m/s on the Cub; 0.10 before, 1.8 m/s, a breath of wind): the chapter's partial flap is for "gusty crosswind" -
    // the card Cub's 2 m/s across HOME rolled out fine on its notch (7.1 deg), its 4 m/s needed the cap (46 -> 15 deg)
    if (FS && !trike && !sim.hydro) {
      if (ap.phase === 'ROLL' || ap.phase === 'LIFTOFF' || ap.phase === 'CLIMB') xwFlap = false;
      else if (!xwFlap && F && !ap.shortFld && (ap.phase === 'DOWNWIND' || ap.phase === 'BASE' || ap.phase === 'INBOUND' || (ap.phase === 'FINAL' && c.flap <= (FS.to ?? 0) + 0.01))
               && Math.abs(SV.crossWind(F)) > (A.xwFlapK ?? 0.15) * (A.VAppr || 18)) xwFlap = true;
    }
    const fTO = FS ? (FS.to ?? 0) : 0, fLDG = FS ? Math.min(FS.ldg ?? 1, fLandCap, xwFlap ? (FS.to ?? 0) : 1) : 0;
    // STOL-PILOT: A STOL DEPARTURE TAKES HALF THE LANDING FLAP (flapStolK 0.5) when that is more than the sheet's take-off
    // setting (the PA-18 Information Manual: "half or full flap can be applied to reduce takeoff run ... the best angle of
    // climb is attained with full flap"). Measured on the showcase Cub off HOME: the sheet's 0.25 lifted off in 47 m and met
    // 15 m 155 m from the brakes (the climb still accelerating, 21.6 m/s); 0.5: 43 m / 134 m; 1.0: 45 m / 120 m
    // (LIFTOFF-HOLD / STOL-TO: the roll's plan sets it - the sheet's take-off flap, or the STOL technique's: toPlan)
    const fTOd = (ap.dep && ap.dep.flapSet != null && FS) ? ap.dep.flapSet
               : (ap.dep && ap.dep.stol && FS) ? Math.max(fTO, (A.flapStolK ?? 0.5) * (FS.ldg ?? 1)) : fTO;

    // THE AP BOX flies instead of the phases while it is on; a disengage
    // resumes the pilot at a phase that fits where the aeroplane is
    const BX = ap.box;
    if (!BX.on && BX.resume) {
      const r = BX.resume; BX.resume = null;
      go(r === 'auto' ? (onG > 0 ? 'ROLLOUT' : 'CLIMB') : r);
      if (ap.phase === 'CLIMB') { climbMode = true; ceilT = 0; }
    }
    const boxFly = () => {
      if (ap.nav) ap.nav.update(cg[0], cg[2], vcg[0], vcg[2], Rturn);
      AF.lat = BX.lat || 'OFF'; AF.vert = BX.vert || 'OFF'; AF.thr = BX.thr || 'OFF';
      Object.assign(SEL, BX.sel);
      ap.trackHold = (AF.lat === 'LOC' || AF.lat === 'RWY');
      if (AF.lat === 'NAV') {
        const Lg = ap.nav && ap.nav.leg();
        if (Lg) navLeg({ A: Lg.A, B: Lg.B }, lookC, null); else AF.lat = 'OFF';
      }
      if (AF.lat === 'TRK' && !SEL.trk) AF.lat = 'OFF';
      apply();
      ap.budget = Math.max(ap.budget, ap.t + 300);
      const R = ap.nav && ap.nav.last;
      const hdgNow = PILOT_UNITS.deg(Math.atan2(nose[1], nose[0]));
      const conds = [];
      if (AF.vert === 'ALT') conds.push(cond('altitude', Math.round(cg[1]), Math.round(SEL.alt), Math.abs(cg[1] - SEL.alt) < 8, 'm'));
      else if (AF.vert === 'VS') conds.push(cond('vs', vcg[1], SEL.vs, Math.abs(vcg[1] - SEL.vs) < 0.4, 'm/s'));
      else if (AF.vert === 'FLC') conds.push(cond('airspeed', V, SEL.ias, Math.abs(V - SEL.ias) < 2, 'm/s'));
      if (AF.lat === 'HDG') conds.push(cond('heading', Math.round(hdgNow), Math.round(PILOT_UNITS.deg(SEL.hdg)), Math.abs(navDiff(hdgNow, PILOT_UNITS.deg(SEL.hdg))) < 3, 'deg'));
      else if (AF.lat === 'NAV' && R) conds.push(cond('xtk', Math.round(R.xtk), 50, Math.abs(R.xtk) < 50, 'm'));
      if (AF.thr === 'SPD') conds.push(cond('airspeed', V, SEL.ias, Math.abs(V - SEL.ias) < 2, 'm/s'));
      setStatus('AP box: ' + AF.lat + ' ' + AF.vert + ' ' + AF.thr, conds);
    };
    // G435: OUT OF ENERGY, SAID AND FLOWN. The user's 2 kWh trainer ran its
    // pack down on the downwind leg and this pilot held the throttle at
    // 1.00 into a spiral and the sea, its only word "no climb left". The
    // solver now says `starved` (30_solver.js, the tanks or the pack
    // stopping every engine); airborne, the pilot says it and glides for a
    // FORCED LANDING - the nearest strip when it is inside the glide cone,
    // straight ahead otherwise - through the flare it already knows. A
    // starvation in the flare or on the wheels changes nothing but the note.
    // The emergency's finer judgement (a field chosen, a turn back, the
    // wind) is the pilot track's (PLAYTEST-TRIAGE A8); this is the floor.
    // TOW-LAUNCH (12 Nov; the user: "the autopilot should be able to fly everything"): A GLIDER - every engine switched
    // off by its key (a motor glider flown as one, the tow's motor off) or no engine at all - is flown as the starved one
    // is, from the moment it is in the air: the glide toward the nearest field inside its cone, the flare it knows; said
    // as a glide, and no forced landing stamped on it (a glider's every landing is without power, by design)
    // TOW-LAUNCH (12 Nov; the user: "it should auto-apply when a plane is losing power ... It should detect anything which
    // is unpowered for any reason at any time in the flight and swap to this kind of thing ... if this is not planned to be
    // an unpowered flight, the autopilot should directly look for the closest airport to land"): UNPOWERED FLIGHT, ONE
    // RULE FOR EVERY CAUSE. In the air, no engine running for 2 s (a failure, a seizure, a drowned or a starved engine, a
    // key off) - or the tanks dry, or no engine at all - and the pilot GLIDES:
    //   a GLIDER (every key off by choice: the motor glider flown as one, a tow's motor; or no engine) goes where it was
    //     sent - the route's To when its cone reaches it, else the nearest field that does;
    //   any other aeroplane has an EMERGENCY - the NEAREST field its glide reaches, whatever the plan, and no turning back
    //     under 150 m (the field more than 90 deg off the nose: ahead instead, the forced landing straight on);
    // both flown in the glider's circuit (gliderCircuitPlan) when a field is in reach, the straight glide otherwise. The
    // cone is the sheet's L/D (else 15 for a glider, 8 for an aeroplane) over the height ABOVE THE FIELD; the circuit is
    // judged on the glide flown. The person's margin: the expert 20 m over the glide, every other person 30. Power back
    // (an engine running 3 s; not a glider's) ends it: the pilot plans on from here
    const engs = sim.eng || [], starved = !!(sim.fuel && sim.fuel.starved);
    const noRun = !engs.length || engs.every(e => !e.running), keyedOff = !engs.length || engs.every(e => e.key === 'off');
    unpowT = onG === 0 && noRun ? unpowT + dt : 0;
    powerT = engs.some(e => e.running) ? powerT + dt : 0;
    const glider = onG === 0 && keyedOff && !starved && gliderQual;   // (PILOT-UNIFY: an unrated person's glide is an emergency)
    if (starvedSaid && glideKind === 'emergency' && ap.phase === 'GLIDE' && powerT > 3 && !starved) {
      starvedSaid = false; gcirc = null; glideTo = null; glideKind = null; committed = false;
      say('power-back', 'power back at t=' + Math.round(ap.t) + ' s, ' + Math.round(aglG) + ' m up - flying on');
      ap.report.outcome = null; go('CLIMB');
    }
    if ((starved || glider || unpowT > 2) && onG === 0 && !starvedSaid) {
      starvedSaid = true;
      glideKind = glider ? 'glider' : 'emergency';
      const why = engs.find(e => e.seized) ? 'the engine seized' : engs.find(e => e.drown) ? 'the engine drowned' : starved ? (sim.fuel.kind === 'battery' ? 'out of charge' : 'out of fuel') : engs.length && !keyedOff ? 'the engine stopped' : null;
      const what = glider ? 'gliding (no engine running)' : (why || 'no power');
      const landingPh = ap.phase === 'FLARE' || ap.phase === 'ROLLOUT' || ap.phase === 'STOPPED' || ap.phase === 'ABORT' || ap.phase === 'PUTDOWN';
      if (!landingPh && !BX.on) {
        // (GLIDER-FIELD, 23 Dec - Game's gliders-fix5: the LS4 released at 370 m over HOME chose 02/20 and landed off it, the Glider Field
        //  8.2 km away out of reach on the 15:1 stand-in - its pilot was made without a shakedown, so the sheet had no LDbest. A glider's
        //  own polar is measured when the sheet has none: genShakedown's best L/D, once)
        if (glider && !(SH && SH.LDbest > 0) && gliderLD == null) { gliderLD = 0; try { const shk = typeof genShakedown === 'function' ? genShakedown(def) : null; if (shk && shk.LDbest > 0) gliderLD = shk.LDbest; if (shk && shk.VbestLD > 0) gliderVbg = shk.VbestLD; } catch (e) {} }
        const ld = (SH && SH.LDbest > 0) ? SH.LDbest : glider && gliderLD > 0 ? gliderLD : glider ? 15 : 8;
        const ok = a => a && !(typeof stripAllows === 'function' && !stripAllows(gearK, a).ok);   // G1375: never on the wrong surface
        const cone = (a, k) => Math.hypot(a.x - cg[0], a.z - cg[2]) < k * ld * Math.max(0, cg[1] - (a.elev || 0));
        const to = ap.route && ap.route.to, from = ap.route && ap.route.from;
        let best = null;
        if (glider) {
          // (the To on 0.9 of the cone - set off for the goal, the glide checked as it is flown; the rest on 0.7: off Skyline
          //  Altiport 0.7 x 15 kept the pilot from Jolene's 12:1, which the motorglider's flown 14.5 makes)
          best = ok(to) && cone(to, 0.9) ? to : gliderPick(ld * 0.7, to && to.id, from && to && from.id !== to.id ? from.id : null);
        } else {
          best = gliderPick(ld * 0.7, null, null);
          // no turning back low: under 150 m a field behind the wing (90 deg off the nose) is not tried
          if (best && aglG < 150) { const bx = best.x - cg[0], bz = best.z - cg[2], bl = Math.hypot(bx, bz) || 1;
            if ((bx * nose[0] + bz * nose[1]) / bl < 0) { say('no-turn-back', Math.round(aglG) + ' m up: ' + (best.name || best.id) + ' lies behind - the forced landing ahead'); best = null; } }
        }
        glideTo = best || null;
        glideHdg = Math.atan2(nose[1], nose[0]);
        gcirc = glideTo ? gliderCircuitPlan(glideTo) : null;
        if (gcirc) gcirc.margin = PRF && PRF.name && PRF.name !== 'expert' ? 30 : 20;
        const bestD = glideTo ? Math.hypot(glideTo.x - cg[0], glideTo.z - cg[2]) : 0;
        say('out-of-energy', what + ' at t=' + Math.round(ap.t) + ' s, ' + Math.round(aglG) + ' m up — ' + (glider ? 'gliding ' : 'an emergency: gliding ') +
            (glideTo ? 'to ' + (glideTo.name || glideTo.id) + ', ' + Math.round(bestD) + ' m away' + (gcirc ? ' - a glider\'s circuit, ' + (gcirc.side > 0 ? 'left' : 'right') + '-hand, landing ' + gcirc.way : '') : 'straight ahead for a forced landing'));
        if (!glider) ap.report.outcome = ap.report.outcome || 'forced-landing';
        sim.ctl.thr = 0;
        committed = true;
        go('GLIDE');
      } else say('out-of-energy', what + ' at t=' + Math.round(ap.t) + ' s — engines stopped');
    }
    // ...and UNDER THE WATER the flight is over (30_solver.js out.submerged)
    if (o_.submerged && ap.phase !== 'STOPPED') {
      say('in-the-water', 'under the water at t=' + Math.round(ap.t) + ' s — the flight is over');
      ap.report.outcome = ap.report.outcome || 'in-the-water';
      go('STOPPED');
    }
    // G1945 DEST-TO: a To changed on a leg of the arrival is re-planned here, from the aeroplane's own
    // position and track (ap.setDest); the box flies on until it hands back (CLIMB plans then)
    // G2120: a route drawn in the air begins from here (ap.flyRoute 'now'), the To's re-plan below then leaves it
    if (routeGo && !BX.on && onG === 0 && DEST_REPLAN.includes(ap.phase) && ap.drawn && !replanReq) { routeGo = false; go(routeStart()); }
    // G3473 (T-P1 PLAN-KEPT; the user's story flight 24 Oct, A0's read: Rufus flown by hand 60 s off the Cabin Strip's
    // designed approach, given back - reEngage kept the phase and the OLD legs, BASE ended at once and the FINAL began 4.4 km
    // out at 665 m): THE PLAN KEPT IS THE DESTINATION, NOT THE LEGS. Given back in the air on a leg of the arrival, the
    // arrival at the SAME To is planned again from where the hand left the aeroplane (the To's own re-plan, G1945); on the
    // slope of the final it was flying (60 m of the line, 30 m of the slope) it flies on; a drawn route still being flown
    // resumes as drawn (its follower judges 'left' itself). On the ground: as before
    if (reEngAir) {
      reEngAir = false;
      if (onG === 0 && !BX.on && DEST_REPLAN.includes(ap.phase) && ap.route && ap.route.to && !(ap.drawn && (ap.drawn.state === 'flying' || ap.drawn.state === 'hold'))) {
        const dF = ap.xAim != null ? ap.xAim - sAl : -1;
        const onSlope = ap.phase === 'FINAL' && dF > 0 && Math.abs(sCr) < 60 && Math.abs(cg[1] - (aimAlt() + dF * ap.gs)) < 30;
        if (!onSlope) { replanReq = true; say('replan', 'back on the autopilot - planning the arrival at ' + (ap.route.to.name || ap.route.to.id) + ' from here'); }
      }
    }
    if (replanReq && !BX.on && onG === 0 && DEST_REPLAN.includes(ap.phase)) {
      replanReq = false; replanning = true; routeGo = false;
      if (ap.drawn && (ap.drawn.state === 'flying' || ap.drawn.state === 'hold')) ap.drawn.state = 'left';
      try { go(planFromHere()); } finally { replanning = false; }
      const tl = Math.hypot(vcg[0], vcg[2]);
      if (tl > 3) ap.holdDir = [vcg[0] / tl, 0, vcg[2] / tl];   // the escape fan is about the track flown, not a climb-out
      committed = false; slopeCaptured = false; finalLevel = null; heldOut = false; escapeHdg = null;
    }
    const phRun = ap.phase, legRun = ap.legI;   // G710: the phase and leg this step flies (ap.intent names them, not the next)
    const legsRun = ap.legs;                    // G2120: ...and the legs (the step that ends a drawn route plans the arrival's)
    if (ap.phase !== 'FINAL') { slipK = 0; p3Closed = false; p3FlapOut = false; dragFlap = false; dragSaid = false; }   // G1936: the slip is the short final's only
    if (!BX.on && c.brakeD) c.brakeD = 0;    // G1938: the differential brake is the pivot's only
    // G3800 (TAILWHEELS): THE TAILWHEEL LOCK (a lockable wheel's; FAA-H-8083-3 and the DC-3's own checklist: unlocked to
    // taxi, locked for the take-off and the landing). In for the runway and the air, out on the taxiways, the stand and
    // the line-up's turn; the pin drops in once the castoring wheel trails straight (30_solver twLine)
    // GEAR-TAXI a7: ...ON A LIGHT AEROPLANE, LOCKED TO TAXI TOO. The STOL Chinook (350 kg, lockable) taxied unlocked from
    // its first metre: a free castor on a light tail, the brakes its only steer at walking speed - it pivoted in place,
    // the fork at +-77..90 deg, castoring 231 s of 243 (FLAGSHIP's node proof, 29 Nov). Unlocked only for the corners,
    // it never locked again (the fork of a pivoting tail never trails within the pin's 7 deg): under twLockHeavyM the pin
    // stays in for the whole taxi and comes out only for a pivot (BX), back in once the follower's rudder has stayed
    // under twRelockDr for 1 s; the corners are the toe brakes' (the TAXI law below). The DC-3 class keeps its crews'
    // checklist (unlocked on the taxiways)
    if (TWLK) {
      const taxiPh = ap.phase === 'DEPART' || ap.phase === 'TAXI' || ap.phase === 'LINEUP' || ap.phase === 'STOP'
                     || ap.phase === 'HOLD' || ap.phase === 'STOPPED';
      if (!taxiPh) { c.twLock = 1; ap.twUnl = false; ap.twOkT = 0; }
      else if ((sim.totalM || 0) > (A.twLockHeavyM ?? 3000)) c.twLock = 0;
      else {
        const dem = Math.abs((AF.sel && AF.sel.dr) || 0);
        if (BX.on) { ap.twUnl = true; ap.twOkT = 0; }
        else if (ap.twUnl) { ap.twOkT = dem < (A.twRelockDr ?? 0.2) ? (ap.twOkT || 0) + dt : 0; if (ap.twOkT > 1) ap.twUnl = false; }
        c.twLock = ap.twUnl ? 0 : 1;
      }
    }
    // G1938 (PILOT-ONE, the user: "No autopilot manages to turn sharp for a 180 degrees. Most planes should allow
    // for almost static turn, which is required for small landing strips ... turning at the end of a 1 way strip").
    // THE PIVOT: what a taildragger pilot does where the wheels cannot steer the turn - stopped, full rudder toward
    // the turn, the INSIDE BRAKE locked (sim.ctl.brakeD, G1938's differential brake), a burst of power on the
    // rudder and the outside wheel, the stick neutral so the tail is light, power off as the nose comes round,
    // both brakes to stop it on the heading. Measured on the user's Cub (scratch pivot): the tailwheel's steering
    // alone turns it on a 9.4 m radius (19 m across, East Point is 12 m wide); stick back pins the tail and it
    // barely turns (16 deg in 30 s at 0.3 throttle); stick neutral at 0.7 it turns 180 deg in 8.6 s on 2.6 m.
    // pivotFly(hdg) flies one step toward the world heading `hdg` (rad, atan2(z, x)); true once on it and still.
    // THE WAY ROUND IS CHOSEN ONCE (piv.sg: +1 left, the path's own turn or the shorter way at the start): a target
    // 180 deg behind the nose is "left" or "right" by a degree of wobble, and re-deciding every step rocked the
    // Cub +-4 deg on the spot for 60 s (scratch turnaround, the first cut)
    const pivotFly = (hdgT) => {
      const err0 = wrapPi(hdgT - Math.atan2(nose[1], nose[0]));   // > 0: the target LEFT of the nose (e's sign)
      if (!piv.sg) piv.sg = err0 >= 0 ? 1 : -1;
      // the angle still to turn the chosen way, (-0.6, 2 pi - 0.6]: a small overshoot reads negative, not a full turn
      let rem = piv.sg * err0; if (rem < -0.6) rem += 2 * Math.PI;
      const err = piv.sg * rem, sg = rem >= 0 ? piv.sg : -piv.sg, r = Math.abs(SV.eR);
      if (!piv.thr) piv.thr = A.pivotThr0 ?? 0.35;
      ap.targetDir = [CORE_MATH.cos(hdgT), 0, CORE_MATH.sin(hdgT)];
      // on the heading within ~9 deg and not swinging fast: the taxi's own steering takes the rest rolling
      // (a TRICYCLE walks round its turn at ~1-1.5 m/s on the nosewheel - G1949: holding it to 1.0 m/s here kept the
      // C172's pivot 'not done' while its own power rolled it 20 m along East Point, 8 m off the centreline, for 40 s)
      // G3578: ...A FULL SWIVEL'S LINE-UP ONLY ONCE ITS SWING HAS STOPPED (under 3 deg/s, the brakes holding it there,
      // below): its wheel castors after the pivot and re-locks only on a straight track, so the 11 deg/s it was let go at
      // carried the 8-bay DC-3 on round past the take-off heading at HOME's hold and circled it 37 m off the centreline.
      // (Not the taxi's pivots: held there, the swing's end moved HOME's 49 deg corner exit and the tail met a billboard)
      if (Math.abs(err) < 0.15 && r < (SWIV && ap.phase === 'LINEUP' ? 0.05 : 0.20) && Vg < (trike ? 1.8 : 1.0)) { c.brakeD = 0; return true; }
      const slow = Vg < (A.pivotVg ?? 1.2);
      const near = Math.abs(err) < 0.45;                           // ~25 deg: the power off, the turn coasts in
      // the throttle walks up until the nose turns at ~20 deg/s, back down if the aeroplane starts to roll away
      // (the last 25 deg at ~7 deg/s: a fixed 60 % there crawled the Cub's last 20 deg for 27 s)
      const rT = near ? 0.12 : 0.35;
      // (a tricycle's at 0.6 at most: at 0.75 the C172 swung 5.4 m, at 0.6 4.3 m - scratch trk)
      // (G3480: an airframe whose wheels steer past 13 m - the 8.5 t DC-3 turned 36 deg in 30 s on 0.75 - to full power)
      if (slow) piv.thr = clamp(piv.thr + (r < rT ? 0.15 : -0.30) * dt, 0.15, A.pivotThrMax ?? (trike ? 0.60 : RgMin > (A.taxiBsRg ?? 13) ? 1.0 : 0.75));
      // PILOT-REDS (22 Dec, GATE RADIALDIV "mosquito: FLIGHT airborne inside 300 s"): A TAILDRAGGER IS NOT PUT ON ITS NOSE BY ITS OWN PIVOT.
      // The user's Mosquito (a nose-heavy radial taildragger) left HOME's stand at 4.1 m/s; the planned turn on the spot took it at that speed
      // with the brakes at 0.6 to stop it and the stick let go to neutral - the tail rose 0.09 -> 4 m in 2 s, the propeller struck, the engine
      // stopped and it sat on its nose to the 300 s (master the same). Two things a pilot does: the stick held back while the brakes stop a
      // taildragger (the taxi's own taxiDe - the pivot proper, slow, keeps its neutral stick), and the brakes eased the moment the tail comes
      // up. The tail's guard reads the attitude the pivot began from, on its wheels, until ROLL latches thRest (it was null before a first
      // take-off, so it never acted on a turn off a stand)
      if (piv.th0 == null) piv.th0 = th;
      const noseDown = th < (thRest != null ? thRest : piv.th0) - 0.10;      // the tail coming up: no power, no brake
      const deP = trike || !slow ? (A.taxiDe ?? 0.30) : 0;
      // G1949: ON THE HEADING (within the 9 deg the end asks) the power stays off and the brakes stop it - a burst
      // there kept the Cub creeping at 1.2 m/s, never 'done', 6 m along a teardrop's diagonal (ISLAND-TOUR, Jumbo Mine)
      if (Math.abs(err) < 0.15) { engage('TAXI', 'DE', 'SET', { dr: 0, de: deP, thr: 0 }); c.brakeD = 0; c.brake = noseDown ? 0 : 0.6; c.da = groundAil(0, 0.25); return false; }
      // near the heading the power comes off while the nose still swings, and back on (60 %) if it has stopped short
      const thr = (!slow || noseDown || (near && r > rT)) ? 0 : piv.thr;
      // the last 25 deg proportional (bang-bang there hunted +-4 deg about the heading for 60 s)
      const k = near ? clamp(Math.abs(err) / 0.45, 0.25, 1) : 1;
      // the SIGN: e > 0 (the target at a larger atan2(z, x) angle) is turned by NEGATIVE rudder - groundSteer's
      // own -kP x e - and the differential brake turns the aeroplane the way the rudder of its sign does (G1938)
      engage('TAXI', 'DE', 'SET', { dr: -sg * k, de: deP, thr });
      c.brakeD = slow && !noseDown ? -sg * k : 0;
      c.brake = noseDown ? 0 : slow ? (near && r > 0.15 ? 0.3 : 0) : 0.6;
      c.da = groundAil(0, 0.25);
      return false;
    };
    // G2450 (EAST-POINT-DEPART, reused) / G2520 (ALTIPORT-ARRIVAL): THE CLIMB HOLD - an aeroplane under the height its
    // final starts from climbs in circles, full power on the climb speed, no flap, to within 20 m of that height
    // (600 s at most). Armed by the leg that hands over to the final ending under it (below): G2520 - a HOLDING
    // PATTERN AT THE FIX, the orbit (`orb`) through the leg's end tangent there to the final's course, on the side
    // whose ground is lower (LOITER's law: the radial error turned in); at the height it leaves the orbit where it
    // passes the fix on the final's course and the final follows - G2450's free circle re-planned the arrival from
    // wherever the wind had carried it, and from beside the fix that is a circuit: the user's Cub then flew a
    // 464 s downwind at Skyline Altiport (gave-up, a go-around). Armed by FINAL's flare guard (an approach found under
    // its strip): the free climbing turn (the heading 50 deg ahead of the track) and the arrival planned again.
    // Returns true when the orbit hands over to the final (the leg ends: the caller's own hand-over)
    // BOWL-LAND: THE CIRCLE DOWN INSIDE THE BOWL. A spiral, not a drop: the height asked is the spiral's at the turn left to the tangent point
    // (BOWL_G x the arc of the last turn, BOWL_G2 over the turns above it), read 4 s ahead, so every turn is over the ground the plan
    // cleared; level until it is on the circle. At the tangent point on the line and the slope's height: the final, committed (a go-around
    // straight ahead is the hill). Not there: another turn
    const flyBowl = () => {
      const B = ap.plan.bowl, vD = ap.VAppr * ST.VapprK * (B.n > 1 ? 1.1 : 1), rx0 = cg[0] - B.x, rz0 = cg[2] - B.z, rr = Math.hypot(rx0, rz0) || 1e-9;
      const a = Math.atan2(rz0, rx0), aT = Math.atan2(B.iz - B.z, B.ix - B.x), tau = 2 * Math.PI;
      const left = (((aT - a) * B.sg) % tau + tau) % tau;         // the turn left to the tangent point
      const hAt = (n, l) => B.hJ + BOWL_G * B.R * (n > 0 ? tau : l) + (n > 0 ? BOWL_G2 * B.R * ((n - 1) * tau + l) : 0);
      const on = Math.abs(rr - B.R) < 0.2 * B.R;
      if (B.n == null) { B.hold = Math.max(cg[1], B.hTop); B.t0 = ap.t; if (on) { B.n = 0; while (B.n < 30 && hAt(B.n + 1, left) <= cg[1]) B.n++; } }
      else if (left > B.left + 3) {                               // the tangent point passed: one turn less
        if (B.n > 0) B.n--; else if (cg[1] > hAt(0, left)) while (B.n < 30 && hAt(B.n + 1, left) <= cg[1]) B.n++;
      }
      B.left = left;
      const lead = 4 * Math.max(Vg, 8) / B.R;
      const hT = B.n == null ? B.hold : left > lead ? hAt(B.n, left - lead) : B.n > 0 ? hAt(B.n - 1, left - lead + tau) : B.hJ;
      engage('HDG', 'TECS', 'TECS', { alt: hT, vs: null, gs: null, vsUp: 1.5, vsDn: -Math.max(1.5, 1.4 * BOWL_G * Math.max(V, 10)), ias: B.n == null ? VTurnLeg() : vD, bank: BOWL_BANK });
      const phA = a + B.sg * 2 * Math.max(Vg, 8) / B.R, ux = CORE_MATH.cos(phA), uz = CORE_MATH.sin(phA), kR = clamp(3 * (rr - B.R) / B.R, -1, 1);
      // ...THE NOSE INTO THE WIND by the drift it has (the track less the nose): the circle is the TRACK's. Held by the nose alone, the 8 kt at
      // w11 carried the Cub 44 m wide of a circle the plan had only read 18 m wide
      const dr = Math.atan2(vcg[2], vcg[0]) - Math.atan2(nose[1], nose[0]), drift = V > 8 ? clamp(Math.atan2(Math.sin(dr), Math.cos(dr)), -0.6, 0.6) : 0;
      SEL.hdg = Math.atan2(ux * B.sg - kR * uz, -uz * B.sg - kR * ux) - drift;
      flapTgt = B.n != null && FS && V < 1.3 * vD ? (B.n > 1 ? (FS.to ?? 0) : Math.max(FS.to ?? 0, 0.6 * (FS.ldg ?? 1))) : 0;
      ap.budget = Math.max(ap.budget, ap.t + 300);
      pubH = hT; pubN = 'BOWL'; pubX = B.ix; pubZ = B.iz;
      setStatus('circling down inside the hills to the short final', [
        cond('height', Math.round(cg[1] - ap.altRef), Math.round(B.hJ - ap.altRef), cg[1] - B.hJ < 15, 'm'),
        cond('turns left', Math.round(((B.n || 0) + left / tau) * 10) / 10, 0, B.n === 0 && left < 0.3, '')]);
      const tl = Math.hypot(vcg[0], vcg[2]) || 1e-9, sx = (cg[0] - B.ix) * F.ux + (cg[2] - B.iz) * F.uz, cx = -(cg[0] - B.ix) * F.uz + (cg[2] - B.iz) * F.ux;
      if (B.n === 0 && Math.abs(cg[1] - B.hJ) < 15 && Math.abs(sx) < 0.5 * B.R && Math.abs(cx) < 0.15 * B.R && (vcg[0] * F.ux + vcg[2] * F.uz) / tl > 0.94) {
        B.done = true; committed = true; finalT0 = ap.t; finalLevel = null; slopeCaptured = false;
        // the route ended at the circle: gone here. The final lets go of it only with the NOSE within 11 deg of the strip, and 8 kt across asks 14 of
        // crab: the Cub at w11 banked back after the old route, 51 m off the line, touched 3 m off and left the strip
        airPath = null;
        say('bowl-final', Math.round(ap.xAim - alongOf(F, cg)) + ' m out, ' + Math.round(cg[1] - ap.altRef) + ' m over ' + (ap.route.to.name || ap.route.to.id) + ' - the short final, committed');
      }
    };
    const flyClimbHold = () => {
      const Hd = ap.climbHold, O = Hd.orb;
      // DESCENT D3: the same hold DOWN (Hd.down) - idle on the slow approach speed (Hd.v), the steep sink allowed, the take-off flap as drag
      if (Hd.down) engage('HDG', 'TECS', 'TECS', { alt: Hd.h, vs: null, gs: null, vsUp: 1.5, vsDn: -(A.descHoldVs ?? 6), ias: Hd.v, bank: bankLim });
      else altMode(Hd.h, ap.VClimb || VTurnLeg(), bankLim, 'HDG');
      let rr = 0;
      if (O) {
        rr = Math.hypot(cg[0] - O.x, cg[2] - O.z) || 1e-9;
        const phA = Math.atan2(cg[2] - O.z, cg[0] - O.x) + Hd.sg * 2 * Math.max(Vg, 8) / O.R;
        const rx = CORE_MATH.cos(phA), rz = CORE_MATH.sin(phA), kR = clamp(3 * (rr - O.R) / O.R, -1, 1);
        SEL.hdg = Math.atan2(rx * Hd.sg - kR * rz, -rz * Hd.sg - kR * rx);
      } else SEL.hdg = Math.atan2(vcg[2], vcg[0]) + Hd.sg * 0.87;
      flapTgt = (Hd.down && FS && V < 1.3 * Hd.v) ? (FS.to ?? 0) : 0;
      ap.budget = Math.max(ap.budget, ap.t + 300);
      pubH = Hd.h; pubN = Hd.down ? 'DESCENT HOLD' : 'CLIMB HOLD'; pubX = O ? O.ix : null; pubZ = O ? O.iz : null;
      const up = Hd.down ? cg[1] - Hd.h < 20 : Hd.h - cg[1] < 20;
      setStatus(Hd.down ? 'circling down on the final to the slope\'s height' : O ? 'holding at the approach fix, climbing to the final\'s height' : 'circling to climb before the approach', [cond('height', Math.round(cg[1] - ap.altRef), Math.round(Hd.h - ap.altRef), up, 'm')]);
      if (O && up) {
        const tl = Math.hypot(vcg[0], vcg[2]) || 1e-9;
        if (Math.hypot(cg[0] - O.ix, cg[2] - O.iz) < 0.35 * O.R && (vcg[0] * O.ux + vcg[2] * O.uz) / tl > 0.87) {
          if (Hd.down) { finalT0 += ap.t - Hd.t0; finalLevel = null; slopeCaptured = false; }   // D3: the circle's time is not the final's
          ap.climbHold = null; return true;
        }
      }
      if ((!O && up) || ap.t - Hd.t0 > 600) { ap.climbHold = null; go(planFromHere()); }
      return false;
    };
    // SKIS-PC6 (15 Nov): THE WHEEL-SKIS' SELECTOR, as the amphibian's wheels (SEAPLANES-LAND): in the air, from the inbound
    // (within 6 km) and the circuit on, SET FOR THE DESTINATION'S GROUND - a SNOW-MUD row a ski belongs on (GROUND_SOFT[code]
    // .skis): skis down; any other: up, on the wheels - long before the flare (the kit's hydraulic cycle, ~15 s); in a
    // glide the ground under it. On the ground, the lift-off and the climb-out: unset (the solver's own: the surface under
    // the mains). The Ardent test (tools/_skis_ardent.js) touched down with the skis 42 % down: the solver's rule alone
    // lowers them only over the snow. Nothing without a hydraulic wheel-ski (no ctl.ski key)
    if (SKISEL) {
      const ph = ap.phase, to = ap.route && ap.route.to;
      const skiOn = (x, z) => { const c = world && world.surface ? world.surface(x, z) : -1;
        return typeof GROUND_SOFT !== 'undefined' && GROUND_SOFT[c] && GROUND_SOFT[c].skis ? 1 : 0; };
      // ON THE GROUND (A0 15 Nov, the Ardent stand turned to the take-off: the PC-6 broke its tail pivoting ON ITS SKIS - no
      // brakes, 2.9 m soles across the turn - where on its wheels it pivots clean): A WHEEL-SKI TAXIS AND LINES UP ON ITS
      // WHEELS (the brakes, the pivot; at taxi speed a tyre crosses even the deep snow - SNOW-MUD's bulldozing stops it at
      // the take-off's speeds, GATE SNOWFLY) and AT THE HOLD sets the skis for the strip it rolls on, and waits for the
      // cycle (the HOLD below) - the roll and the lift-off keep that. (Lowered as it reached the Ardent powder, mid-turn,
      // it could not finish its line-up turn on them.)
      const fr = ap.route && ap.route.from;
      let want = null;
      if (ph === 'DEPART' || ph === 'TAXI' || ph === 'STOP' || ph === 'LINEUP') want = 0;
      // SKI-HOLD (skis-4, 24 Dec: the PC-6 at Ardent's packed hold, 5 m off the centreline, lowered its skis, waited the cycle,
      // was not lined up - LINEUP, on its wheels: the skis up - HOLD: down again ... four times in 150 s, never rolled): AT THE
      // HOLD THE SKIS COME DOWN ONLY FOR THE ROLL - once the hold has judged the line-up and the run good (ap.skiHold, set by
      // the HOLD and kept till the aeroplane leaves the hold for a line-up or a taxi); before that it holds on its wheels
      if (ph === 'DEPART' || ph === 'TAXI' || ph === 'STOP' || ph === 'LINEUP') ap.skiHold = false;
      else if (((ph === 'HOLD' && ap.skiHold) || ph === 'ROLL' || ph === 'LIFTOFF') && fr && Number.isFinite(fr.x)) want = skiOn(fr.x, fr.z);
      else if (ph === 'HOLD') want = 0;
      else if (ph === 'GLIDE' && agl < 150) want = skiOn(cg[0], cg[2]);
      else if (to && Number.isFinite(to.x) && (ph === 'DOWNWIND' || ph === 'BASE' || ph === 'FINAL' || ph === 'CROSSWIND' ||
               ph === 'FLARE' || (ph === 'INBOUND' && Math.hypot(to.x - cg[0], to.z - cg[2]) < 6000))) want = skiOn(to.x, to.z);
      // (WS-247: it wrote want EVERY step, the nulls too - the player's press lasted one step under the autopilot, the
      // player's mode by default; the gear writes only a choice. An autopilot-only flight writes the same values as before)
      if (want !== skiSet || (sim.ctl.ski == null && want != null)) { sim.ctl.ski = want; skiSet = want; }
    }
    // RETRACT-1: THE GEAR, by the phase (RETRACT-STUDY §3.6). UP after a positive climb (15 m over the field, climbing at
    // 1 m/s) in the climb-out and the go-around, and anywhere en route; DOWN for the circuit (downwind, base, final), on an
    // inbound within 4 km of the field, in a glide under 150 m, and on the ground. A pilot who finds it not coming down
    // with the handle down (the pump dead) pulls the emergency extension. GUMPS: on final under 60 m and not down and
    // locked - around (twice at the most: a third is landed as it is). A forgotten approach does none of it.
    if (GEAR) {
      const g = sim.gear(), ph = ap.phase;
      let want = null;
      if (ph === 'CLIMB' || ph === 'GOAROUND') { if (!g.wow && agl > 15 && vcg[1] > 1) want = 0; }
      else if (ph === 'CROSSWIND' || ph === 'ENROUTE' || ph === 'ROUTE' || ph === 'LOITER') { if (!g.wow && agl > 15) want = 0; }
      else if (ph === 'INBOUND') {
        const to = ap.route && ap.route.to;
        const dTo = to && Number.isFinite(to.x) ? Math.hypot(to.x - cg[0], to.z - cg[2]) : 0;
        want = dTo < 4000 ? 1 : (!g.wow && agl > 15 ? 0 : null);
      }
      else if (ph === 'GLIDE') want = agl < 150 ? 1 : null;
      else if (ph === 'LIFTOFF' || ph === 'PUTDOWN') want = null;   // the handle stays where it is through the lift-off
      else if (!BX.on) want = 1;
      // SEAPLANES-LAND: the amphibian's wanted state - in the air the destination's surface, on it the one under it
      // (Pilot's review: a GLIDE under 150 m comes down where it is - the surface under it, not the destination's)
      const wetTo = AMPHG && onG === 0 && !g.wow && !(ph === 'GLIDE' && agl < 150) ? gearWetDest() : null;
      const downOK = !AMPHG || !(wetTo !== null ? wetTo : gearWetUnder(cg[0], cg[2]));
      if (want === 1 && !downOK) want = 0;
      if (want === 0) gearArm = true;
      if (want === 1 && gearArm && !g.wow) { gearArm = false; gearForgot = PRA && PRF.gearForget > 0 && gearDice(gearAppr++) < PRF.gearForget;
        if (gearForgot) say('gear-forgotten', 'the gear was never lowered for this approach'); }
      if (want === 1 && gearForgot && !g.wow) want = null;
      if (want !== null) sim.ctl.gear = want;
      gearWait = sim.ctl.gear === 1 && !g.locked && !g.emerg ? gearWait + dt : 0;
      if (gearWait > 1.5 * g.time + 2) { sim.gearEmergency(); if (!gearEmSaid) say('gear-emergency', 'the gear did not come down: the emergency extension'); gearEmSaid = true; }
      if (want === 0) gearEmSaid = false;
      // GUMPS against the WANTED state (SEAPLANES-LAND): down and locked for land, up and stowed for an amphibian's water
      if (ph === 'FINAL' && !gearForgot && (downOK ? !g.locked : !g.up) && agl < 60 && agl > 5 && (ap.gaN || 0) < 2)
        goAround(downOK ? 'the gear is not down and locked' : 'the wheels are not up for the water');
      // A BELLY LANDING ENDS: no wheel ever touches to take the flare to the roll-out, so a final or a flare at a
      // standstill on the ground with the gear not down is the end of it (not on an amphibian's water: the hull is its gear)
      if (downOK && (ph === 'FLARE' || ph === 'FINAL') && !g.locked && agl < 4 && V < 3) { say('gear-up-landing', 'on the belly: the gear was not down'); go('STOPPED'); }
    }
    if (BX.on) boxFly(); else
    switch (ap.phase) {
      case 'GLIDE': {
        // best glide toward the strip or the heading held, no power, flaps
        // as for the landing once low; the hold-off flare from FINAL's height
        // TECS, not FLC: FLC's pitch floor (+0.02 rad) is a climb's and held
        // the nose up with no power - the first cut mushed on at 1.01 Vs and
        // 6 m/s of sink. TECS asked for the sheet's idle sink at Vbg puts the
        // speed on the elevator once the (dead) throttle saturates.
        // (GLIDER-FIELD 2, 23 Dec - Game's gliders-p1: the LS4 glided at its approach speed, 33.5 m/s = 1.49 Vs, its best L/D at 28.4: the
        //  floor A.VAppr is an emergency's (a powered aeroplane's best glide sits under its approach speed only by a little). A GLIDER
        //  flies its own best glide, measured, to the field - never under 1.2 Vs; the circuit's legs fly their own speeds below)
        // GLIDER-WATER (A0 via Game, 23 Dec; gliders-wing1: the LS4 flew 268 kg + 80 kg pilot + 170 kg of WATER BALLAST and landed with
        // it - Vs 22.7 where dry it is ~18.5, and the float carried it over the Glider Field): A GLIDER GOING DOWN TO LAND DUMPS ITS
        // WATER, as a pilot does before the circuit - the valve opened as the glide to the field begins (long before the downwind),
        // shut once the tanks are dry. The speeds the circuit flies from the card's own figures follow the mass (sqrt(m / m0))
        const kMg = glider && mGlide0 > 0 && sim.totalM > 0 ? clamp(Math.sqrt(sim.totalM / mGlide0), 0.6, 1.2) : 1;
        if (glider && gcirc && sim.ctl && 'dump' in sim.ctl) {
          const wkg = sim.water ? sim.water.kg : 0;
          sim.ctl.dump = wkg > 0.5 ? 1 : 0; waterOpen = sim.ctl.dump === 1;
          if (wkg > 0.5 && !waterSaid) { waterSaid = true; say('water-dump', 'dumping the water ballast for the landing: ' + Math.round(wkg) + ' kg, ' + Math.round(sim.totalM) + ' kg aboard'); }
          ap.report.water = { kg0: sim.water ? Math.round(sim.water.kg0) : 0, kg: Math.round(wkg), mass: Math.round(sim.totalM), stage: gcirc.stage };
        }
        const vbgM = (SH && SH.Vbg > 0) ? SH.Vbg : glider && gliderVbg > 0 ? gliderVbg * kMg : 0;
        const vsG = (SH && SH.Vs > 0) ? SH.Vs : (def.params.gen && def.params.gen.Vs) || 0;
        const vbg = glider && vbgM > 0 ? Math.max(vbgM, 1.2 * vsG) : Math.max(A.VAppr || 18, vbgM) || 20;
        const tec = { vs: -tSinkIdle, alt: null, gs: null, vsUp: null, vsDn: null, ias: vbg, deadThr: true };
        if (gcirc) {
          // TOW-LAUNCH: THE GLIDER'S CIRCUIT, flown on energy - no throttle to hold a height, so the PATH is what the height
          // buys: every stage asks whether the height over the aim covers the way still to fly at the circuit's glide
          // ratio (G.E) and a margin (30 m: the turns, the flare), and moves the turn that ends it.
          //   key       to the HIGH KEY - the downwind's start, abeam 0.8 W upwind of the aim, W out on the circuit's side;
          //             too low to make it (the way to it and the circuit's least after) - DIRECT to a short final
          //   burn      over the key with height to spare: circles there (the circuit's hand) down to the key's height
          //   downwind  back along the strip, W out; BASE is turned where the height left just covers the base and the
          //             final (at the latest 1.5 km past the aim)
          //   base      square to the centreline; FINAL once within the turn's radius of it
          //   final     the centreline at the approach speed, the landing flap while high over the glide still to fly
          //   (the flare is FLARE's, from its height, as for any landing)
          const G = gcirc, F = G.F, sN = alongOf(F, cg), cN = leftOf(F, cg);
          const aim = wp(F, G.sAim, 0), h = cg[1] - groundH(aim[0], aim[1]);
          // (GLIDER-FIELD 3, 23 Dec - gliders-p1: the LS4 flew its final at the card's VAppr, 35.1 m/s = 1.43 Vs - a powered aeroplane's
          //  margin for an approach flown on power - and with no airbrakes to kill the float touched at 32.4 m/s, rolled 40 s and left 02/20.
          //  A GLIDER's final is flown at the short-field speed (VApprShort, else 1.25 Vs from VRot), never under 1.2 Vs: the energy the
          //  flare has to bleed is what the strip pays for. The forced landing of a powered aeroplane as before)
          const vsF = (A.VRot || 18) / 0.99 * kMg;   // (GLIDER-WATER: the card's figure at the mass flown)
          const Vap = glideKind === 'glider' ? Math.max(A.VApprShort ? A.VApprShort * kMg : 1.25 * vsF, 1.2 * vsF) : Math.max(ap.VAppr || 0, A.VAppr || 0, 1.25 * vsF);
          // THE TURN ONTO THE FINAL IS BANKED AS THE DOWNWIND'S DISTANCE ASKS (PHYSICS-AUDIT 1d, 23 Nov 2026; GATE GLIDE
          // FAIL300). Half a circle at 26 deg is two radii wide - 460 m for the C172-alike at 33 m/s. Its downwind at Cannery
          // was 330 m out: it swung 113 m through the centreline, flew 480 m more than the plan counted and, with the dead
          // propeller's drag (step 4: 8.2:1 flown where it was 9.5), had no height left to pay for it - 110 m short. The
          // base and the final are now turned at the bank whose half circle fits the downwind's distance (G.bk, set where
          // the base is turned: 26 deg as before when two radii fit, 40 deg at the most), and the way left is counted on it.
          const bkT = (gcirc.stage === 'base' || gcirc.stage === 'final') && gcirc.bk > 0.45 ? gcirc.bk : 0.45;
          const Rt = (Math.max(V, 15) ** 2) / (9.81 * Math.tan(bkT));
          // (the glide ratio the circuit is judged on is the one FLOWN: the sheet's best is a still-air polar, and a card
          //  without one fell back on 12 - the motorglider, flatter than that, came over the fence 160 m high and landed
          //  2.2 km in. Measured over 6 s - the ground speed over the sink - and 0.9 of it with 20 m over: a margin for the turns
          //  and the air; 0.8 and 30 m landed it 860 m past the aim)
          // (the sink is the ENERGY's - the height's plus the speed's, V V'/g: an engine stopped at cruise slows to the glide
          //  speed, trading its speed for height, and the height's sink alone read the C172-alike's glide as 15 where it
          //  flies 9 - the 300 m failure came in 25 m short)
          const Vh = Math.hypot(vcg[0], vcg[2]), Vt = Math.hypot(vcg[0], vcg[1], vcg[2]);
          const Vd = G.Vt == null || !(dt > 0) ? 0 : (Vt - G.Vt) / dt; G.Vt = Vt;
          G.Vd = G.Vd == null ? Vd : G.Vd + (Vd - G.Vd) * Math.min(1, dt / 1.5);
          const sink = Math.max(0.3, -vcg[1] - Vt * G.Vd / 9.81);
          G.Em = G.Em == null ? Math.min(G.LD, Vh / sink) : G.Em + (Vh / sink - G.Em) * Math.min(1, dt / 6);
          G.E = clamp(0.9 * G.Em, 4, 35);
          // (...and the FLOAT: a clean glider holds off in the ground effect for its approach speed x ~10 s past where its
          //  glide meets the ground - the way the height must cover ends that far short of the aim: 534 m long without it)
          //  - a clean glider's: the float bleeds the approach speed at g/E, so a draggy one floats less: x E/14, the
          //  motorglider's ratio; the C172-alike gliding at 6.5 floated 280 m in the plan and came in 16 m short)
          const floatD = G.abk ? 3 * Vap * (G.floatK || 1) : 10 * Math.max(ap.VAppr || 0, A.VAppr || 0, 18) * clamp(G.E / 14, 0.3, 1) * (G.floatK || 1);
          // (GLIDER-AIRBRAKE: the ratio with the handle full out, for the path the brakes can still take down - a quarter of the
          //  clean polar's best, the LS4's ~27 down to ~7, the sailplane's full-brake approach of 7-8 deg)
          const Ecl = 0.9 * (G.LD || 12), Efull = Math.max(4, Ecl / 4);
          const need = d => Math.max(0, d - floatD) / G.E + (G.margin || 20);
          const sKey = G.sAim + 0.8 * G.W, cD = G.side * G.W, dMin = 0.8 * G.W + G.W + 2 * Rt;
          const next = st => { if (st !== G.stage) { G.log.push({ t: +ap.t.toFixed(1), stage: st, h: Math.round(h) }); G.stage = st; say('glider-circuit', st + ' at ' + Math.round(h) + ' m over the aim'); } };
          let trk = null, hdg = null, ias = vbg, flap = 0;
          // THE FINAL GLIDE, CHECKED AS FLOWN (gliderDivert): from 12 s in, before the key, the field is still reached
          // when the height over its aim covers the way to it at the ratio flown; when not, the nearest the flown ratio
          // reaches is taken (said), else the straight glide of a forced landing
          if (G.stage === 'key' && ap.t - G.t0 > 12 && h < need(Math.hypot(G.sAim - sN, cN)) - 20) {
            const alt = gliderPick(G.E, G.id, ap.route && ap.route.from && ap.route.to && ap.route.from.id !== ap.route.to.id ? ap.route.from.id : null);
            if (alt) { say('glider-divert', G.name + ' is out of reach at the ratio flown (' + G.E.toFixed(1) + ') - diverting to ' + (alt.name || alt.id)); const g2 = gliderCircuitPlan(alt); if (g2) { g2.log = G.log.concat([{ t: +ap.t.toFixed(1), stage: 'divert ' + (alt.name || alt.id), h: Math.round(h) }]); g2.Em = G.Em; gcirc = g2; glideTo = alt; } }
            else { say('glider-divert', G.name + ' is out of reach and no field is in reach - a forced landing ahead'); gcirc = null; glideTo = null; glideHdg = Math.atan2(vcg[2], vcg[0]); }
            break;
          }
          if (G.stage === 'key') {
            const K = wp(F, sKey, cD), dK = Math.hypot(K[0] - cg[0], K[1] - cg[2]);
            if (ap.t - G.t0 > 12 && h < need(dK + dMin) - 40 && h < need(Math.hypot(G.sAim - sN, cN) + Rt)) next('direct');   // (once the glide is measured)
            else if (dK < Rt + 120) next(h > need(dMin) + 120 ? 'burn' : 'downwind');
            else trk = K;
          }
          if (G.stage === 'burn') {
            // the orbit about a centre beyond the key, outboard: the tangent read 2 s ahead, the radial error turned in
            const ox = wp(F, sKey, G.side * (G.W + Rt)), rr = Math.hypot(cg[0] - ox[0], cg[2] - ox[1]) || 1e-9, sg = -G.side;
            const phA = Math.atan2(cg[2] - ox[1], cg[0] - ox[0]) + sg * 2 * Math.max(Vg, 8) / Rt, rx = CORE_MATH.cos(phA), rz = CORE_MATH.sin(phA), kR = clamp(3 * (rr - Rt) / Rt, -1, 1);
            hdg = Math.atan2(rx * sg - kR * rz, -rz * sg - kR * rx);
            // (out of the orbit the turn onto the downwind is up to half a circle more: pi Rt at the ratio - 22 m for the
            //  motorglider, 100 m for the C172-alike, which left its burn at 898 m over Cannery and arrived 15 m short)
            if (h <= need(dMin + Math.PI * Rt) + 60) next('downwind');
          }
          // GLIDER-AIRBRAKE 2 (gliders-ab1): A GLIDER ARRIVING FROM BEYOND THE FIELD FLIES A LOW CIRCUIT, NOT A TURN BACK. The LS4's
          // car-tow arrival came 'direct' from past the far end, crossed the field at 60 m, entered the final flying the wrong way
          // and turned back onto it at 26 deg with the brakes out - stalled at 26 m and spun in (gear1, without brakes: the same
          // turn, touched 260 m past the far end). Flying against the landing way near the field, more than 40 m up, it is on its
          // downwind: the circuit's downwind, base and final from there (a glider's; a powered forced landing as before)
          const caF = Math.hypot(vcg[0], vcg[2]) > 1 ? (vcg[0] * F.ux + vcg[2] * F.uz) / Math.hypot(vcg[0], vcg[2]) : 1;
          if ((G.stage === 'direct' || G.stage === 'final') && glideKind === 'glider' && caF < -0.3 && h > 40
              && Math.abs(cN) < 2 * Rt + 150 && sN < G.sAim + 800 && sN > G.sAim - 600) next('downwind');
          if (G.stage === 'downwind') {
            trk = wp(F, sN - 500, cD);   // (the downwind line, 500 m ahead - the pursuit holds W out)
            // (two radii fit: the square corner's way, as before. They do not: the half circle |cN| wide at the bank that
            //  flies it - or the widest it can be flown at 40 deg - and the 2 s the roll into it takes)
            const tight = Math.abs(cN) < 2 * Rt;
            const bkB = tight ? clamp(Math.atan(2 * Math.max(V, 15) ** 2 / (9.81 * Math.max(1, Math.abs(cN)))), 0.45, 0.70) : 0.45;
            const RtB = (Math.max(V, 15) ** 2) / (9.81 * Math.tan(bkB));
            const dLeft = tight ? Math.max(0, G.sAim - sN) + Math.PI * RtB + Math.abs(Math.abs(cN) - 2 * RtB) + 2 * V : Math.abs(cN) + Math.max(0, G.sAim - sN) + Rt;
            if ((sN < G.sAim - 150 && h <= need(dLeft) + 15) || sN < G.sAim - 1500) { G.sB = sN; G.bk = bkB; next('base'); }
          }
          if (G.stage === 'base') {
            trk = wp(F, G.sB + 0.3 * Rt, 0);
            if (Math.abs(cN) < 1.1 * Rt) next('final');
          }
          if (G.stage === 'direct') {
            // too low for the circuit: onto the centreline 300 m short of the aim (or here, past it), then the final - back
            // to the key when the glide turns out better than feared (80 m over what the circuit asks)
            { const K = wp(F, sKey, cD); if (h > need(Math.hypot(K[0] - cg[0], K[1] - cg[2]) + dMin) + 80) next('key'); }
          }
          if (G.stage === 'direct') {
            const sJ = Math.max(G.sAim - 300, Math.min(sN + 2 * Rt, G.sAim + 200));
            trk = wp(F, sJ, 0);
            if (Math.abs(cN) < 1.1 * Rt && sN < sJ) next('final');
          }
          // (a final far too high - 100 m over the glide still to fly, 400 m out at least: no airbrakes to lose it - goes
          //  round the circuit again from the key; off Skyline Altiport a direct arrival came over Jolene 156 m high and
          //  rolled 775 m past the end)
          if (G.stage === 'final' && sN < G.sAim - 400 && (G.abk ? h > 2 + (G.sAim - sN) / Efull + 60 : h > need(G.sAim - sN) + 100)) next('key');
          if (G.stage === 'final') {
            // (the centreline pursued 3 s ahead, 150 m at the least: 600 m ahead the C172-alike - 30 m/s, a 400 m final -
            //  was still 45 m off it at the touchdown)
            // (GLIDER-LINEUP, gliders-ab1: the LS4's winch final touched 14 m off w23's 5 m strip - 150 m ahead the pursuit asked 5 deg
            //  for 14 m and the height's bank cap let it have 4-6. A glider's final is short and its strip narrow: under 40 m the point
            //  pursued comes in to 2.5 s ahead (70 m at the least), so the same offset asks twice the heading)
            //  GLIDER-LINEUP 2 (gliders-ab3: the LS4 dry, 25 m/s - its car-tow final begun 44 m up out of a 27 deg turn, the 150 m point
            //  asked 8 deg for the offset left and it touched 4.9 m off the 2.5 m half-width): a glider's point is 3 s ahead, 100 m at
            //  the least, over 40 m, and 2 s / 50 m low down
            const Lpur = glideKind === 'glider' ? Math.max(100, 3 * V) : Math.max(150, 3 * V), Lpur0 = glideKind === 'glider' ? Math.max(50, 2 * V) : Math.max(70, 2.5 * V);
            trk = wp(F, Math.max(sN, G.sAim - 300) + (glideKind === 'glider' ? Lpur0 + (Lpur - Lpur0) * clamp(aglG / 40, 0, 1) : Lpur), 0);
            ias = G.abk ? Vap * (1 + 0.06 * G.ab) : Vap;   // (GLIDER-AIRBRAKE 2: the brakes spoil the lift on their span - the speed a little up with the handle)
            const dAim = G.sAim - sN;
            // (the landing flap once the aim is made WITH it - the glide at 0.6 of the ratio: flown from 60 m whatever the
            //  height, it cut the C172-alike's glide 500 m out and it came down 127 m short; taken only in the last 25 m,
            //  the flare met it and it touched at 3.7 m/s)
            flap = (fLDG > 0 && h > Math.max(0, dAim - floatD) / (0.6 * G.E) + 5) ? fLDG : 0;
            // GLIDER-AIRBRAKE: THE AIRBRAKES FLY THE PATH ON THE FINAL. The height over what a clean glide to the aim asks (2 m
            // for the round-out, the flare's 3 s of float) is taken off by the handle: out by the share of what the full brakes
            // could add over the way left, 0.6 a second each way. In the flare it is HELD (a glider pilot does not move the
            // handle in the hold-off); on the ground FULL out - it dumps the lift and works the wheel drum (GEN_BRAKES sailplane)
            if (G.abk) {
              const dEff = Math.max(0, dAim - floatD), hCl = 2 + dEff / Ecl;
              const room = Math.max(5, dEff * (1 / Efull - 1 / Ecl));
              const abT = clamp((h - hCl) / room, 0, 1);
              G.ab = clamp(G.ab + clamp(abT - G.ab, -0.6 * dt, 0.6 * dt), 0, 1); G.abMax = Math.max(G.abMax, G.ab);
            }
          }
          // (GLIDER-FIELD 4, 23 Dec - gliders-p3: the LS4's car-tow arrival came 'direct' onto the final at 65 m, still 100+ m off the
          //  line, and the pursuit held 9-12 deg of bank down to 3 m - it touched banked 7 deg at 6.2 g where the winch's square circuit
          //  touched wings level at 1.6 g. On the final the bank is the height's: the circuit's 26 deg from 40 m, a third of it at 13 m,
          //  ~3 deg in the flare's last metres - the line is met high, and low the wings stay level)
          // (GLIDER-TURNIN, glrdy-1 GLIDE TOFIRST: the motorglider off Skyline, its low circuit at Jolene from the downwind at
          //  125 m, began its final at 31 m still ~90 m off the line and square to it - the height's cap gave the 90 deg turn-in
          //  ~0.35 of a radian and less as it sank, and it touched 103 m off the centreline. The cap is the LINE-UP's: while the
          //  final's heading is still more than ~30 deg off the landing way, over 15 m, the turn onto it is the circuit's bank)
          const bkUse = G.stage === 'final' ? (caF < 0.85 && aglG > 15 ? bkT : bkT * clamp(aglG / 40, 0.1, 1)) : bkT;
          if (trk) engage('TRK', 'TECS', 'TECS', Object.assign(tec, { trk, ias, bank: bkUse }));
          else engage('HDG', 'TECS', 'TECS', Object.assign(tec, { hdg, ias, bank: bkT }));
          flapTgt = flap;
          pubN = 'GLIDER ' + G.stage.toUpperCase(); pubX = aim[0]; pubZ = aim[1];
          if (G.abk) { if (G.stage !== 'final') G.ab = clamp(G.ab - 0.6 * dt, 0, 1); sim.ctl.airbrake = G.ab; }
          ap.report.glider = { field: G.name, way: G.way, side: G.side > 0 ? 'left' : 'right', W: Math.round(G.W), E: +G.E.toFixed(1), Em: +G.Em.toFixed(1), stages: G.log };
          if (G.abk) { ap.report.glider.aim = Math.round(G.sAim - G.sThr); ap.report.glider.abMax = +G.abMax.toFixed(2); }
          setStatus('glider circuit at ' + G.name + ': ' + G.stage, [
            cond('height over the aim', Math.round(h), Math.round(need(Math.hypot(G.sAim - sN, cN))), h > 0, 'm'),
            cond('airspeed', V, ias, Math.abs(V - ias) < 2, 'm/s')]);
        } else {
        if (glideTo) engage('TRK', 'TECS', 'TECS', Object.assign(tec, { trk: [glideTo.x, glideTo.z], bank: 0.35 }));
        else engage('HDG', 'TECS', 'TECS', Object.assign(tec, { hdg: glideHdg, bank: 0.25 }));
        flapTgt = aglG < 60 ? fLDG : 0;
        setStatus('gliding for a forced landing', [
          cond('height', Math.round(aglG), 0, aglG > 0, 'm'),
          cond('airspeed', V, vbg, Math.abs(V - vbg) < 2, 'm/s')]);
        }
        if (aglG < (A.flareK ?? 1.3) * A.flareAgl) {
          go('FLARE'); thFlare0 = th; SEL.deadThr = false; altG = 0;
          flTau = clamp(A.flareAgl / Math.max(0.5, -vcg[1]), 2.0, 4.5); flThPk = th;
          flCap = trike ? A.thMax
                : Math.min(A.thMax, (thRest != null ? thRest : A.liftoffTh) + (A.flareOverRest ?? 0.035));
          flCap = Math.max(flCap, thFlare0 + 0.03);
          flI = 0; flVsF = vcg[1]; flH0 = Math.max(0.5, aglG);
        }
        break;
      }
      case 'DEPART': {
        // the panel arc: the pilot runs the checklist — mags on, engine
        // running — writing exactly what the cockpit key writes, so a key
        // the hand turned off comes back on when the pilot takes over
        if (sim.setEngine && sim.eng)
          for (let i = 0; i < sim.eng.length; i++) sim.setEngine(i, { key: 'both', running: true });
        let next;
        if (ap.atHold) {
          const H = ap.atHold; ap.atHold = null;
          setTakeoffDir([snap(CORE_MATH.cos(H.hdg)), snap(CORE_MATH.sin(H.hdg))]);
          ap.path = null; ap.stopAfterLineup = true; next = 'STOP';
        } else next = planDeparture(cg, nose);
        engage('NONE', 'DE', 'SET', { de: A.taxiDe ?? 0.30, thr: 0 });
        go(next === 'STOP' ? (Vg < 0.3 ? 'HOLD' : 'STOP') : next === 'LINEUP' ? 'LINEUP' : 'TAXI');   // G1938: the short strip's turn on the spot
        setStatus('planning the departure', []);
        break;
      }

      case 'TAXI': {
        // G2490 ALTIPORT-TAXI: the turn-around planDeparture weighed (turnAtPose): said once; the turn on the spot first
        // (a roll on to the spot first: the turn where that path ends, below)
        if (ap.pivAt && ap.pivAt.at === ap.path) {
          const TP = ap.pivAt;
          if (!TP.said) { TP.said = true; say(TP.turn && TP.pose.d >= 0 ? 'pivot' : 'taxi-clearance', TP.why); }
          if (!TP.turn || !TP.first) ap.pivAt = null;
          if (TP.turn && !TP.first && !piv) { piv = { hdg: TP.hdg, j: 0, t0: ap.t, thr: 0, sg: TP.sg }; pivN++; pivSaid = true; }
        }
        // G3575: A FULL SWIVEL OFF THE STAND - the way out's first 10 m more than 45 deg off the nose: the pivot onto it
        // first (the steered DC-3 arced 30 m wide through the parked row turning onto HOME's east lane)
        if (SWIV && ap.path && !piv && ap.swStart !== ap.path && ap.pathI === 0 && Vg < 1.0) {
          ap.swStart = ap.path;
          const P = ap.path.pts; let j = 0; while (j < P.length - 1 && P[j].s < 10) j++;
          const hW = Math.atan2(P[j].z - cg[2], P[j].x - cg[0]);
          if (Math.abs(wrapPi(hW - Math.atan2(nose[1], nose[0]))) > 0.8) {
            piv = { hdg: hW, j, t0: ap.t, thr: 0, sg: 0 }; pivN++;
            say('pivot', 'the way out leaves ' + Math.round(Math.abs(wrapPi(hW - Math.atan2(nose[1], nose[0]))) * 57.3) + ' deg off the nose - turning on the spot first (the inside brake: the tailwheel swivels)');
          }
        }
        if (ap.path && piv) {
          setStatus('turning on the spot (the inside brake, full rudder)', [cond('heading to go', Math.round(Math.abs(wrapPi(piv.hdg - Math.atan2(nose[1], nose[0]))) * 57.3), 6, false, 'deg')]);
          if (pivotFly(piv.hdg) || ap.t - piv.t0 > 40) { ap.pathI = piv.j; if (piv.corner) ap.swPast = { path: ap.path, j: piv.j }; piv = null; SV.relatch(); }
          break;
        }
        if (ap.path) {
          const L = pathLocate(ap.path, ap.pathI, cg[0], cg[2]);
          // G3800 (TAILWHEELS): A CORNER THE LOCKABLE WHEEL'S PIVOT HAS TURNED STAYS TURNED - pathLocate looks 5 samples back,
          // and the castoring DC-3 ends its pivot a few metres short of where the steered one did: re-located before the
          // planner's own cusp at HOME's works stand (a 180 deg doubling back, a curvature of 2e15 at a doubled point) the
          // speed governor read the cusp ahead and held 0 m/s for good (stuck 9.7 m off the line at 55 s)
          if (SWIV && ap.swPast && ap.swPast.path === ap.path && L.i < ap.swPast.j) L.i = ap.swPast.j;
          ap.pathI = L.i; taxiXT = L.ey; taxiSRem = L.sRem;
          // G3800 (TAILWHEELS): ...AND A CUSP IN THE ROUTE (the planner's own doubling back: a curvature spike at a doubled
          // point) is a turn on the spot for the lockable wheel: within 8 m, pivot to the heading the path leaves it on and
          // take the path up after it - its curvature had read as a speed limit of 0 m/s
          if (SWIV && !piv) {
            const P = ap.path.pts; let kc = -1;
            for (let k = L.i; k < P.length - 1 && P[k].s - P[L.i].s < 8; k++) if (Math.abs(P[k].kap) > 5) { kc = k; break; }
            if (kc >= 0 && ap.swCusp !== P[kc]) {
              let k2 = kc; while (k2 < P.length - 1 && (Math.abs(P[k2].kap) > 0.05 || P[k2 + 1].s - P[k2].s < 0.05)) k2++;
              ap.swCusp = P[kc];
              piv = { hdg: P[k2].hdg, j: k2, t0: ap.t, thr: 0, sg: 0, corner: true }; pivN++;
              say('pivot', 'the route doubles back - turning on the spot (the tailwheel castors)');
              pivotFly(piv.hdg);
              break;
            }
          }
          // G1938: A HAIRPIN THE WHEELS CANNOT STEER is turned on the spot: a bend ahead tighter than 1 / (1.1 RgMin)
          // turning more than 150 deg in all (a U-turn) - stop at its entry, pivot to the heading the path leaves it on, carry on
          // from there (the lane beside is joined on the follower's own cross-track law)
          // ...AND ON A SHORT STRIP (under 300 m) EVERY AEROPLANE PIVOTS AT A HAIRPIN: the site's lane U-turn is a
          // 12 m arc 15 m from the end (G527), and the C172 (a nosewheel that turns on 4.4 m) swung it 7.7 m past
          // Jumbo Mine's end, 10.7 s off the strip - a pilot there turns on a toe brake instead
          // ...ONLY ON A STRIP UNDER 300 m: on a long one the site's lane U-turn fits, and the follower's own wide
          // turn is the base's to the bit (pivoting at Jolene HOME's lane U-turn, a fillet a hair under the Cub's
          // 9.4 m, cost GATE LINEUP 26 s and a roll 12.7 m off the skip's pose)
          const fHere = ap.taxiIn && ap.route.to ? ap.route.to : ap.route.from;   // (TAXI-HOME: the way in is the To's)
          const shortHere = (fHere.len || 1100) < 300 || stripRoughOf(fHere);   // (STRIP-LANE 2: and a rough strip)
          const Rpiv = Math.max(RgMin, 13);
          // G3575: A FULL SWIVEL AT A CORNER the wheels cannot steer (tighter than 1 / (1.1 Rpiv), turning more than 45 deg
          // in all): rolled on to the corner's middle (half its turn), turned on the spot to the heading the path leaves it
          // on, the path taken up again there - the steered DC-3 swept the turn's 25 m circle instead
          if (SWIV && isFinite(Rpiv) && !piv) {
            const P = ap.path.pts, hi = k => Math.abs(P[k].kap) > 1 / (1.1 * Rpiv);
            let b0 = -1;
            for (let k = L.i; k < P.length && P[k].s - P[L.i].s < 12; k++) if (hi(k)) { b0 = k; break; }
            if (b0 >= 0) {
              while (b0 > 0 && hi(b0 - 1)) b0--;                     // the corner's own start (the aeroplane may be in it)
              let b1 = b0, turn = 0;
              while (b1 + 1 < P.length && hi(b1 + 1)) { turn += wrapPi(P[b1 + 1].hdg - P[b1].hdg); b1++; }
              if (Math.abs(turn) > 0.8 && ap.swCorner !== P[b0]) {
                let bm = b0, acc = 0; while (bm < b1 && Math.abs(acc) < Math.abs(turn) / 2) { acc += wrapPi(P[bm + 1].hdg - P[bm].hdg); bm++; }
                if (P[bm].s - P[L.i].s < 1.5) {
                  ap.swCorner = P[b0];
                  piv = { hdg: P[b1].hdg, j: b1, t0: ap.t, thr: 0, sg: turn >= 0 ? 1 : -1, corner: true }; pivN++;
                  if (!pivSaid) { pivSaid = true; say('pivot', 'a ' + Math.round(Math.abs(turn) * 57.3) + ' deg corner tighter than the wheels steer (' + RgMin.toFixed(1) + ' m) - turning on the spot (the tailwheel swivels)'); }
                  pivotFly(piv.hdg);
                  break;
                }
              }
            }
          }
          // (a TAILDRAGGER's: the C172's nosewheel pivot at East Point's lane U-turn looped its replanning and never
          // rolled - a tricycle steers the U-turn as before; its wide swing at Jumbo Mine's end is OWED, G1938)
          if (shortHere && isFinite(Rpiv) && !trike) {
            const P = ap.path.pts, s0 = P[L.i].s;
            let b0 = -1;
            for (let k = L.i; k < P.length && P[k].s - s0 < 3 + 1.5 * Vg; k++) if (Math.abs(P[k].kap) > 1 / (1.1 * Rpiv)) { b0 = k; break; }
            if (b0 >= 0) {
              let b1 = b0, turn = 0;
              while (b1 + 1 < P.length && P[b1 + 1].s - P[b0].s < 6 * Rpiv) {
                turn += wrapPi(P[b1 + 1].hdg - P[b1].hdg); b1++;
                if (Math.abs(P[b1].kap) < 0.5 / Rpiv && Math.abs(turn) > 0.5) {
                  let k2 = b1; while (k2 + 1 < P.length && P[k2 + 1].s - P[b1].s < 4 && Math.abs(P[k2 + 1].kap) < 0.5 / Rpiv) k2++;
                  if (P[k2].s - P[b1].s >= 3.5 || k2 === P.length - 1) break;
                }
              }
              // A HAIRPIN IS A U-TURN (150 deg and more): a 90 deg taxi corner tighter than the wheels steer is steered
              // round as it always was - pivoting there beat the stock's taxi rudder to 62 reversals a minute (GATE
              // PILOTACT) and swung the Cub's wing within 5 m of Jolene's apron fence (GATE LINEUP)
              // G1949 (PILOT-ONE-2): ...AND ONLY ONE ENTERED ON THE STRIP'S CENTRELINE (within 2 m), as at East Point's lane
              // U-turn after a landing. An AUTHORED TEARDROP (MILL-TAXI's at Jumbo Mine, rMin 8 m) swings its lobe off the
              // centreline first: pivoting where its tight part began (4.4 m off, the CG 3 m from the clinic) put the Cub's
              // wing into the clinic and left it stuck 6 m off the centreline - the follower flies the teardrop clean, as before
              const fr = ap.route.from, fh = fr.hdg || 0;
              const crB0 = -(P[b0].x - fr.x) * CORE_MATH.sin(fh) + (P[b0].z - fr.z) * CORE_MATH.cos(fh);
              if (Math.abs(turn) > 2.6 && Math.abs(crB0) <= 2) {   // (Rpiv: 13 m at least - the site's lane U-turn is a 12 m arc)
                // G1949: WHERE THE TURN COMES BACK BY THE AEROPLANE, the pivot resumes there. A teardrop (MILL-TAXI's at
                // Jumbo Mine: out 6 m one side, round 13 m the other, back on a diagonal) ends its tight part on the far
                // lobe - resumed at b1, 11 m west of where the Cub had turned, the follower drove it across into the
                // clinic (ISLAND-TOUR, the chained leg mn_strip > w2: crashed 48 s in). The resume point is the first
                // one past b1, within 80 m of path, heading straight back (15 deg of the way it came: the diagonal
                // back at 30 deg, resumed, walked the Cub 6 m off on it) and within 12 m of the aeroplane; none (East
                // Point's lane U-turn beside the strip): b1, as before
                let kR = b1;
                const hBack = P[b0].hdg + Math.PI;
                for (let j = b1; j < P.length && P[j].s - P[b1].s < 80; j++)
                  if (Math.abs(wrapPi(P[j].hdg - hBack)) <= 0.26 && Math.hypot(P[j].x - cg[0], P[j].z - cg[2]) < 12) { kR = j; break; }
                piv = { hdg: P[kR].hdg, j: kR, t0: ap.t, thr: 0, sg: turn >= 0 ? 1 : -1 }; pivN++;
                if (!pivSaid) { pivSaid = true; say('pivot', 'a ' + Math.round(Math.abs(turn) * 57.3) + ' deg turn tighter than the wheels steer (' + RgMin.toFixed(1) + ' m) — turning on the spot'); }
                pivotFly(piv.hdg);
                break;
              }
            }
          }
          const K = pathLook(ap.path, L.i, Vg);
          const eXT = clamp(Math.atan2(0.9 * L.ey, Vg + 1.0), -0.6, 0.6);
          const hT = K.hdgL - eXT;
          // G630: THE LOOK-AHEAD TARGET, FILTERED (0.4 s). hdgL is a sample's
          // heading a look-ahead away, and it STEPS as the index passes each
          // sample of a bend (and as the look-ahead shrinks with the speed):
          // the rudder differentiated every step into a kick
          const hF = SV.taxiHeading(hT);
          ap.targetDir = [CORE_MATH.cos(hF), 0, CORE_MATH.sin(hF)];
          { const pe = ap.path.pts[ap.path.pts.length - 1]; if (pe) { pubN = 'HOLD'; pubX = pe.x; pubZ = pe.z; } }
          // WS-135 (L40S's GATE TAKEOFF, ul1 from the stand in 2 m/s across: the stab rolled 2.504 deg against the mains,
          // bound 2.5): A ROD BOOM'S PEDALS EASE OUT OF A BEND. kapL is ONE sample's curvature a look-ahead away, so the
          // feed-forward STEPS as the look point leaves a bend (as hdgL did before G630's filter): at 20.2 s the pedals went
          // 0.84 -> 0.36 at 1.8/s with the heading error flat at -0.087, the tail's side push twisted the tube and the stab
          // rolled 2.50 (held on 0.85 it sits at 0.7). On a tailwheel rod boom (61_gen_frame's attAft rule: not a hung pod;
          // a nosewheel and every other airframe the bytes they were) the curvature is the mean over +-taxiKapWin m round the look point
          // (39_ground_path pathKapMean): the step becomes a ramp CENTRED on it - no lag. Measured on ul1 (-z / calm / +z,
          // max stab roll; the taxi line 2.18 / 2.20 / 2.22 m and 0 pivots throughout): master 2.50 / 2.43 / 2.45 deg;
          // +-1.5 m 2.42 / 2.32 / 2.35; +-2.5 m 2.27 / 2.00 / 1.95; +-4 m 2.11 / 1.79 / 1.55. A cap on the pedals' rate
          // instead (or on the feed-forward's, or a longer taxiRudTau) LAGS the heading loop: the S-turn off the stand
          // overshot to 0.72 rad and the ultralight pivoted on the spot once or twice (the taxi 40 -> 43-48 s)
          const drFF = -Math.atan(TW.Lwb * (rodBoom ? pathKapMean(ap.path, K.jL, A.taxiKapWin ?? 4) : K.kapL)) / Math.max(0.05, TW.steerAt ? TW.steerAt(Vg) : TW.steer);
          const drMaxG = 0.85 - 0.40 * clamp((Vg - 6) / 4, 0, 1);
          // a long straight (a backtrack) is taxied faster; the bend ahead
          // and the stop still govern through pathSpeed
          const vMax = !(stripRough > 0) && L.sRem > 150 && Math.abs(L.ey) < 2 ? Math.min(A.taxiVFast ?? 8, 1.6 * taxiV) : taxiV;   // (STRIP-LANE: not on a rough strip)
          // G630: groundSteer's gain schedule (speed, mass), and NO rate
          // term: at taxi speed the wheel steers the heading kinematically on
          // either gear, and the rate term only differentiated the contact's
          // yaw jitter (the rudder lane's 2.5-4 Hz chatter, 76-290 reversals
          // a minute on the stock, the C172 and the aluminium C172)
          // G3480 (DC-3 TAXI; the user's DC-3 replayed out of the HOME stand 25 Oct: the rudder on its stop for 15 s at 3.3 m/s,
          // swung 30 m wide of the taxi route, into the parked aircraft beside the stand at 20 s, the taxi timed out at 327 s):
          // AN AIRFRAME WHOSE WHEELS CANNOT STEER THE SITE'S OWN LANE TURN TURNS ON THE SPOT. Its wheels steer past 13 m (RgMin,
          // the pivot's Rpiv: the DC-3 29.2 m on its tailwheel - the Cub 11.3, Rufus 9.6, the Jodel 9.2, the C172 5.3 never meet
          // it); the rudder on its stop with the nose 20 deg and more off the way for 0.5 s: stop and pivot to the way (G1938's
          // pivot - the inside brake, full rudder, a burst of power), then the follower from where it stood; while it rolls the
          // turns are walked at 1.5 m/s. (The first cut, for every airframe, moved the Cub's Jolene stand-to-roll 190 -> 234 s;
          // the second, the inside brake at 1.5 m/s with no stop, still turned the DC-3 on ~25 m into a parked wing at 46 s)
          // G3800 (TAILWHEELS, the brief: "remove the RgMin > 13 m limit for every taildragger"): the turn on the spot
          // where the wheels cannot hold the route is every taildragger's now (pivG); the walked turns stay the big
          // airframe's (bigG)
          // (A.taxiPivAll false: an instrument's - the route pivot the big airframe's alone, as before G3800; GATE TAXICLEAR's
          // blind-pilot calibration flies the path it was calibrated on)
          const eH = wrapPi(hT - Math.atan2(nose[1], nose[0])), bigG = RgMin > (A.taxiBsRg ?? 13), pivG = bigG || (!trike && A.taxiPivAll !== false);
          const drC = SV.taxiRudder(drFF, drMaxG);
          // (...a small one when the turn truly refuses: 0.6 rad held 1.5 s on the stop - at the big airframe's 0.35 / 0.5 s
          // the ultralight pivoted in an ordinary turn off its stand, 2.6-2.9 m off the line against GATE TAKEOFF's 2.5)
          bsT = pivG && Math.abs(drC) > 0.95 * drMaxG && Math.abs(eH) > (bigG ? 0.35 : 0.6) ? bsT + dt : 0;
          if (bsT > (bigG ? 0.5 : 1.5) && bsN < 6) {
            bsT = 0; bsN++;
            piv = { hdg: hT, j: L.i, t0: ap.t, thr: 0, sg: eH >= 0 ? 1 : -1 }; pivN++;
            if (!bsSaid) { bsSaid = true; say('pivot', 'a turn of ' + Math.round(Math.abs(eH) * 57.3) + ' deg that the wheels (' + RgMin.toFixed(1) + ' m) cannot steer on the route - turning on the spot'); }
            pivotFly(piv.hdg);
            break;
          }
          let gsp = pathSpeed(ap.path, L.i, Vg, vMax, L.sRem);
          if (bigG && Math.abs(eH) > 0.2) gsp = Math.min(gsp, A.taxiVTurn ?? 1.5);
          engage('TAXI', 'DE', 'TAXI', { dr: drC, de: A.taxiDe ?? 0.30, gsp });
          // (G3480: the big airframe's turns walked and its turns on the spot are its route's time too - the DC-3 timed out at 327 s)
          const tMax = (40 + 1.6 * ap.path.len / taxiV) * (bigG ? 2 : 1) + 45 * bsN;
          setStatus('following the taxi route to the hold', [
            cond('to the hold', Math.round(L.sRem), 2, L.sRem < 2, 'm'),
            cond('off the line', Math.abs(L.ey), 2.5, Math.abs(L.ey) < 2.5, 'm')]);
          if (L.sRem < 2.0 || (L.sRem < 6 && Vg < 0.6)) {
            // G2490: the roll on to the turn's spot done - the turn on the spot, then the path after it
            if (ap.pivAt && ap.pivAt.first === ap.path) { const TP = ap.pivAt; ap.pivAt = null; ap.path = TP.then; ap.pathI = 0; piv = { hdg: TP.hdg, j: 0, t0: ap.t, thr: 0, sg: TP.sg }; pivN++; pivSaid = true; break; }
            // TAXI-HOME: at the stand. TAXI-HOME STOP: braked to rest there first (the way out's STOP law: power off, brake
            // 0.7, until under 0.3 m/s) - STOPPED holds 0.25 of brake, and from taxi speed that coasted 10.8 m past the stand
            if (ap.taxiIn && Vg >= 0.3 && phaseT <= tMax + 30) {
              engage('TAXI', 'DE', 'SET', { dr: drC, de: A.taxiDe ?? 0.30, thr: 0 });
              c.brake = 0.7; c.da = groundAil(0, 0.25);
              setStatus('braking to a standstill at the stand', [cond('ground speed', Vg, 0.3, Vg < 0.3, 'm/s')]);
              break;
            }
            if (ap.taxiIn) { ap.taxiIn = false; ap.path = null; go('STOPPED'); break; }
            go('STOP');
          }
          else if (phaseT > tMax) { say('taxi-timeout', 'the route took ' + Math.round(phaseT) + ' s — stopping where it is'); if (ap.taxiIn) { ap.taxiIn = false; ap.path = null; go('STOPPED'); break; } go('STOP'); }
          break;
        }
        const ddx = ap.taxiTgt[0] - cg[0], ddz = ap.taxiTgt[1] - cg[2];
        const dist = Math.hypot(ddx, ddz) || 1e-9;
        pubN = 'TAXI POINT'; pubX = ap.taxiTgt[0]; pubZ = ap.taxiTgt[1];
        // G1938: the point BEHIND the aeroplane (a backtrack from where the landing stopped) is turned to on the spot
        if ((!trike || ap.holdBack) && isFinite(RgMin) && ((ap.route.from.len || 1100) < 300 || stripRoughOf(ap.route.from) || ap.holdBack) && (piv || (Math.abs(e) > 1.4 && Vg < 3 && dist > 3 * RgMin))) {
          if (!piv) { piv = { hdg: Math.atan2(ddz, ddx), j: 0, t0: ap.t, thr: 0 }; if (!pivSaid) { pivSaid = true; say('pivot', 'the taxi point is behind — turning on the spot'); } }
          setStatus('turning on the spot (the inside brake, full rudder)', [cond('heading to go', Math.round(Math.abs(e) * 57.3), 6, false, 'deg')]);
          if (pivotFly(piv.hdg) || ap.t - piv.t0 > 40) { piv = null; SV.relatch(); }
          break;
        }
        ap.targetDir = [ddx / dist, 0, ddz / dist];
        engage('TAXI', 'DE', 'TAXI', { dr: SV.taxiRudder(0, 0.45), de: A.taxiDe ?? 0.30,
                                        gsp: Math.abs(e) > 0.6 ? 2.5 : taxiV });
        const lastLeg = !(ap.taxiPath && ap.taxiPath.length);
        setStatus('taxiing to the next point', [cond('to the point', Math.round(dist), lastLeg ? 22 : 10, false, 'm')]);
        if (dist < (lastLeg ? 22 : 10) || phaseT > 120) {
          if (lastLeg) go('LINEUP');
          else { ap.taxiTgt = ap.taxiPath.shift(); phaseT = 0; }
        }
        break;
      }

      case 'LINEUP': {
        const alig = -(nose[0] * F.ux + nose[1] * F.uz);
        // G1938: facing more than ~100 deg away from the take-off direction (a one-way strip's far end), the line-up
        // is a turn on the spot, not a circle round the strip's edge
        // G1949: a TRICYCLE on a strip under 300 m pivots whenever it faces away - its nosewheel's own circle (R 4.4 m,
        // 8.8 m of CG excursion) does not fit a narrow strip's half-width, its pivot (4.3 m) does
        const trikePiv = trike && ((ap.route.from.len || 1100) < 300 || !!ap.holdBack);   // (STOL-TO 28 Dec: and the backtrack to any strip's end)
        // G2450: THE ROLL ON TO THE END before the turn (planDeparture's ap.pivSpot): along the centreline at a walking
        // pace that falls to 1 m/s over the last metres, then the pivot below
        if (!piv && ap.pivSpot) {
          const P = ap.pivSpot, dx = P.x - cg[0], dz = P.z - cg[2], dl = Math.hypot(dx, dz) || 1e-9;
          if (ap.pivSpotT == null && !trike && halfTr > 0 && !P.sg) {
            // PILOT-REDS (pivSide, above): the way round first, then the spot a half-track to the other side of the centreline
            const lf = [-nose[1], nose[0]];
            P.sg = ap.pivSg = pivSide([P.x, P.z], nose, ap.route.from, Math.atan2(-F.uz, -F.ux));
            P.x -= lf[0] * P.sg * halfTr; P.z -= lf[1] * P.sg * halfTr;
          }
          if (ap.pivSpotT == null) { ap.pivSpotT = ap.t; say('backtrack', 'rolling on to the end of the strip (' + P.from + ' m from it) to turn round ' + Math.round(P.spot) + ' m from it - the whole strip for the take-off'); }
          if ((dx * nose[0] + dz * nose[1]) > 1.0 && ap.t - ap.pivSpotT < 90) {
            ap.targetDir = [dx / dl, 0, dz / dl]; ap.trackHold = false;
            engage('TAXI', 'DE', 'TAXI', { dr: SV.taxiRudder(0, 0.45), de: A.taxiDe ?? 0.30, gsp: clamp(0.35 * dl, 1.0, 3.0) });
            setStatus('rolling on to the end of the strip to turn round', [cond('to go', Math.round(dl), 1.0, false, 'm')]);
            break;
          }
          ap.pivSpot = null; ap.pivSpotT = null;
        }
        // G3578 (DC3-2): A FULL SWIVEL LINES UP ON THE SPOT. Stopped at the hold more than 40 deg off the take-off heading,
        // it turns on the toe brake (the pivot below) to an intercept of the centreline - the take-off heading turned toward
        // it by atan(off / 60 m), 45 deg at most - and merges on its 60 m look (above). Steered on the wheel, the 8-bay DC-3
        // (a 58 m circle at the line-up's rudder) arced from HOME's hold 71 deg off across the centreline to 30 m beyond it,
        // crawled back for the rest of the 60 s, and the hold replanned the departure (G3577's, 23 deg off, lined up in 10 s)
        if (SWIV && !piv && phaseT < 0.5 && alig < 0.766 && Vg < 1.5 && isFinite(sCr)) {
          // the centreline lies at -sCr (-uz, ux) (G1949, above); the take-off heading is -u
          const a = Math.min(0.785, Math.atan(Math.abs(sCr) / 60)), s = -Math.sign(sCr) || 0;
          const dx = -F.ux * CORE_MATH.cos(a) + s * -F.uz * CORE_MATH.sin(a), dz = -F.uz * CORE_MATH.cos(a) + s * F.ux * CORE_MATH.sin(a);
          piv = { hdg: Math.atan2(dz, dx), j: 0, t0: ap.t, thr: 0 };
          say('pivot', 'lined up ' + Math.round(Math.acos(clamp(alig, -1, 1)) * 57.3) + ' deg off the take-off heading, ' + Math.abs(sCr).toFixed(1) +
              ' m off the centreline - turning on the spot onto a ' + Math.round(a * 57.3) + ' deg intercept (the tailwheel swivels)');
        }
        // (STRIP-LANE 2: a taildragger on a rough strip pivots facing away whatever the strip's width - the band is 3 m)
        if ((!trike || trikePiv) && isFinite(RgMin) && (piv || (alig < -0.2 && Vg < 3 && (trikePiv || (!trike && stripRoughOf(ap.route.from)) || RgMin > 0.5 * (ap.route.from.wid || 30) - Math.abs(sCr))))) {
          // G1949: A TRICYCLE SETS ITS TURN UP FIRST. Its turn swings the CG ~6.5 m to the inside (above), so turned on the
          // centreline it ends at the strip's edge and walks 30 m of the strip back to the middle (East Point: then 98 m
          // ahead, too few for the hold). A pilot uses the width: eases over to the far side near the closed end (4 m
          // off at most, 2 m inside the edge, 8 m short of it, walking pace) and turns back across the centreline
          if (!piv && trikePiv && !ap.trkSet) {
            const fr = ap.route.from, ux = F.ux, uz = F.uz, ln = fr.len || 1100;
            const sg0 = Math.abs(sCr) > 0.5 ? (-Math.sign(sCr * (nose[0] * ux + nose[1] * uz)) || 1) : 1;
            // the end the nose faces (+u: alig < 0), 8 m short of it, 3.2 m off on the side away from the swing
            const sE = (nose[0] * ux + nose[1] * uz) >= 0 ? 1 : -1;
            const off = Math.max(0, Math.min(4.0, 0.5 * (fr.wid || 30) - 2));   // (the C172's swing measured 8 m: +4 -> -4)
            const px = fr.x + sE * ux * (ln / 2 - 8) - sg0 * off * sE * (-uz), pz = fr.z + sE * uz * (ln / 2 - 8) - sg0 * off * sE * ux;
            const dx = px - cg[0], dz = pz - cg[2], dAl = sE * (dx * ux + dz * uz);
            if (ap.trkSetT == null) ap.trkSetT = ap.t;
            if (dAl > 1.5 && Math.hypot(dx, dz) > 1.5 && ap.t - ap.trkSetT < 30) {
              const dl = Math.hypot(dx, dz);
              ap.targetDir = [dx / dl, 0, dz / dl]; ap.trackHold = false;
              engage('TAXI', 'DE', 'TAXI', { dr: SV.taxiRudder(0, 0.45), de: A.taxiDe ?? 0.30, gsp: 1.5 });
              setStatus('easing over to the strip\'s edge for the turn', [cond('to go', Math.round(dl), 1.5, false, 'm')]);
              break;
            }
            ap.trkSet = { sg: sg0 };
          }
          if (!piv) {
            piv = { hdg: Math.atan2(-F.uz, -F.ux), j: 0, t0: ap.t, thr: 0 };
            if (ap.trkSet) piv.sg = ap.trkSet.sg;
            else if (!trike && ap.pivSg) piv.sg = ap.pivSg;   // PILOT-REDS: the way round the roll on set the spot for
            // G1949: a TRICYCLE's turn swings its CG ~6-7 m toward the inside of the turn (East Point's gravel: the
            // locked main slides - scratch trk2, the C172 at any throttle); stopped off the centreline it turns the way
            // that swings it back across (sg > 0 turns the nose toward (-nz, nx); the centreline lies at -sCr (-uz, ux))
            else if (trike && Math.abs(sCr) > 0.5) piv.sg = -Math.sign(sCr * (nose[0] * F.ux + nose[1] * F.uz)) || 1;
            if (!pivSaid) { pivSaid = true; say('pivot', 'lined up the wrong way on a strip narrower than the turn — turning on the spot'); }
          }
          setStatus('turning on the spot (the inside brake, full rudder)', [cond('aligned', Math.round(Math.acos(clamp(alig, -1, 1)) * 57.3), 9, false, 'deg')]);
          if (pivotFly(piv.hdg) || ap.t - piv.t0 > 40) { piv = null; SV.relatch(); }
          break;
        }
        const trikeMerge = trikePiv && ap.stopAfterLineup;   // G1949: (below)
        // SKI-HOLD 3 (brutus-1's packed take-off at Ardent): A WHEEL-SKI LINES UP ON ITS WHEELS ONTO THE CENTRELINE, as the
        // tricycle's merge (G1949). Content within 8 m, its line-up stopped 5.3 m off the 12 m strip, the HOLD (onStrip: 5 m)
        // could not roll, lined up again - already aligned, done at once - and replanned; then 11.2 m off. It walks on
        // (2.4 m/s, 1.2 on an altiport, the short strip's look) and stops lined up as HOLD wants it - the tricycle's own test
        // (SKI-HOLD 4: stopped within half the width - 1.5 m, brutus's powder roll ran 2.8 m off and struck: 18 yields)
        // SKI-HOLD 5 (skihold-3's B4: brutus's packed take-off never lifted off in 150 s): the walk only where the HOLD
        // will roll from where it stops - deep snow, where it takes no backtrack (A0-SKIS). Elsewhere (packed, an
        // altiport's top) the backtrack follows and its pivot at the end lines it up; walked there, the PC-6 crept 48 m
        // down Ardent's slope at 1.2 m/s for 40 s and was committed at 148 s. There it lines up within half the width
        // - 1.5 m, at the usual pace (SKI-HOLD 3)
        const skiMerge = !trikeMerge && SKISEL && ap.stopAfterLineup && deepAt(cg[0], cg[2]);
        const skiEdge = !trikeMerge && !skiMerge && SKISEL && ap.stopAfterLineup;
        // ALTI-LINEUP (SKYLINE-RESORT via A0, 16 Nov: "lines up 30-47 m below the top end"): ON AN ALTIPORT THE MERGE IS WALKED.
        // The C172 on Skyline's 190 x 9 m strip (d48b4501a) set its turn up 6.2 m from the upper end, swung 3.8 m off the
        // centreline in the pivot and walked back to it at 2.4 m/s on a 20 m look - downhill, 18 m of the flat top gone and
        // the hold 29.5 m down. On an altiport the walk is 1.2 m/s on a 10 m look (ap's altiLook): every metre there is the
        // flat run before the slope
        // SKI-HOLD 7 (skihold-3's H6/B6: the backtrack straight from the hold, 41 deg off, turned off the strip's edge and down the
        // side slope - SKI-HOLD 6 withdrawn): a wheel-ski's line-up from the HOLD walks on the short strip's look on EVERY snow
        // (SKI-HOLD 3: brutus's packed take-off off in 52 m, master's rows the same); only the test it stops on depends on the
        // snow - lined up as HOLD wants it in deep snow, where the HOLD rolls from where it stops (SKI-HOLD 4: brutus's powder),
        // within half the width - 1.5 m elsewhere, where the backtrack's pivot lines it up (SKI-HOLD 5: the tight test crept
        // 48 m down the packed slope; the merge at the usual pace and look, SKI-HOLD 5, ran 143 m down it)
        const skiWalk = skiMerge || skiEdge;
        const altiM = (trikeMerge || skiWalk) && !!ap.route.from.altiport;
        engage('TAXI', 'DE', 'TAXI', { dr: SV.taxiRudder(0, 0.45), de: A.taxiDe ?? 0.30,
                                        gsp: alig > 0.5 && !trikeMerge && !skiWalk && !(!trike && stripRoughOf(ap.route.from)) ? 4.5 : altiM ? (A.altiWalk ?? 1.2) : 2.4 });   // (TAIL-DOWN: a taildragger lines up on a rough strip at a walk, not 4.5 m/s - East Point's Cub)
        ap.trackHold = true;
        setStatus('lining up on the centreline', [
          cond('off centre', Math.abs(sCr), 8, Math.abs(sCr) < 8, 'm'),
          cond('aligned', Math.round(Math.acos(clamp(alig, -1, 1)) * 57.3), 9, alig > 0.988, 'deg')]);
        // G1949: A TRICYCLE THAT TURNED ON A SHORT STRIP walks on along it back to the centreline (2.4 m/s, a 20 m look)
        // and stops lined up as HOLD wants it (within 2 m and 6 deg): stopped where LINEUP was content (6.8 m off, then
        // 2 m off at 6 deg) the C172's replanning at East Point taxied a full circle round the strip's end, twice
        if ((trikeMerge || skiMerge) ? (alig > 0.9945 && Math.abs(sCr) < 2.0 && Math.abs(eR) < 0.10)
                       : (alig > 0.988 && Math.abs(sCr) < (skiEdge ? Math.min(8, (ap.route.from.wid || 30) / 2 - 1.5) : 8) && Math.abs(eR) < 0.15)) {
          if (ap.stopAfterLineup) { go('STOP'); break; }
          go('ROLL'); ap.t = Math.max(ap.t, 1); rollS0 = null;
        } else if (phaseT > (RgMin > (A.taxiBsRg ?? 13) ? 120 : 60)) { say('lineup-timeout', 'could not line up in ' + Math.round(phaseT) + ' s — stopping to replan'); go('STOP'); }   // (G3480: a big airframe's turn on the spot, 120 s)
        break;
      }

      case 'STOP': {
        let dr = 0;
        if (ap.path && Vg > 1.0) {
          const L = pathLocate(ap.path, ap.pathI, cg[0], cg[2]);
          ap.pathI = L.i; taxiXT = L.ey; taxiSRem = L.sRem;
          const K = pathLook(ap.path, L.i, Vg);
          const hT = K.hdgL;
          const hF = SV.taxiHeading(hT);
          ap.targetDir = [CORE_MATH.cos(hF), 0, CORE_MATH.sin(hF)];
          dr = SV.taxiRudder(0, 0.85);
        }
        // TAIL-DOWN BRAKING (DIRT-STRIP's bump matrix, 17 Nov: the user's Cub on East Point at 0.4 chaos rolled LINEUP at 4.7 m/s with
        // its tail coming up - pitch +8 -> -5 deg - and STOP's 0.7 of brake from there nosed it over, -23 deg in a second, the propeller
        // into the ground): A TAILDRAGGER BRAKES WITH THE STICK BACK, AND EASES THE BRAKES WHILE ITS TAIL IS UP. Its three-point taxi
        // attitude is +7 to +9 deg; under tailUpTh (+1.7 deg) the tail is rising: the stick full back (deBack), the brakes at 0.15
        // until the tail is down again - a normal stop never reaches it
        const tailUpB = !trike && th < (A.tailUpTh ?? 0.03);
        engage('TAXI', 'DE', 'SET', { dr, de: tailUpB ? (A.deBack ?? 0.8) : (A.taxiDe ?? 0.30), thr: 0 });
        c.brake = tailUpB ? 0.15 : 0.7; c.da = groundAil(0, 0.25);
        setStatus(tailUpB ? 'easing the brakes: the tail is up - stick back' : 'braking to a standstill', [cond('ground speed', Vg, 0.3, Vg < 0.3, 'm/s')]);
        if (Vg < 0.3 || phaseT > 30) go('HOLD');
        break;
      }
      case 'HOLD': {
        engage('NONE', 'DE', 'SET', { de: A.taxiDe ?? 0.30, thr: 0.3 * taxiFF() });
        // HOLD-GRADE (LINEUP w17, 25 Dec): HELD ON A GRADE IS HELD ON THE BRAKES - STOPPED's own law (WS-112). Barely A's spawn
        // sits on its bowl's 27-32 % end, nose up the strip: half the brakes let the Cub roll back 1.2 m/s in HOLD's 2 s (the
        // CG falling 0.39 m/s down the grade, GATE LINEUP's 'no drop'). Over 2 % the brakes are full; on the level the old 0.5
        c.brake = Math.abs(gGrade) > 0.02 ? 1 : 0.5;
        const alig = -(nose[0] * F.ux + nose[1] * F.uz);
        const lined = alig > 0.9945 && Math.abs(sCr) < 2.5;
        const left = runwayLeft();
        // the run it wants; on a short field, most of the field is the most
        // it can have, and the roll's own accelerate-stop call judges the rest
        const need = Math.min(runNeeded(), 0.7 * (ap.route.from.len || 1100));
        setStatus('holding: checking the line-up and the run ahead', [
          cond('off centre', Math.abs(sCr), 2.5, Math.abs(sCr) < 2.5, 'm'),
          cond('aligned', Math.round(Math.acos(clamp(alig, -1, 1)) * 57.3), 6, alig > 0.9945, 'deg'),
          cond('runway ahead', Math.round(left), Math.round(need), left >= need, 'm')]);
        if (phaseT >= (A.holdS ?? 2.0)) {
          const half = (ap.route.from.wid || 30) / 2;
          const onStrip = Math.abs(sCr) <= half - 1;
          // G2450 EAST-POINT-DEPART: THE GO / NO-GO AT THE HOLD. The sheet's take-off distance (genTORunAt: measured, to
          // 2.5 m, in calm air) put on the wind along the run as a pilot's chart puts it - the ground speed at the rotation
          // squared, ((Vr - headwind) / Vr)^2 - against the strip ahead. Not fitting WITH A TAILWIND, the aeroplane waits at the hold for the
          // wind (60 s, read again every step) and then declines the take-off, said with its numbers (the player sees why;
          // the outcome 'declined'). Rolled into instead, it was the roll's call - 'will not reach Vr', the abort past the
          // end. (Not on the water, not off an altiport: those runs are judged on their own laws.)
          let noFit = null;
          {
            const SH_ = sheetOf(), toRun = SH_ && SH_.TORun, fr = ap.route.from;
            // DARE (the user via A0, 17 Nov: "The autopilot shouldn't decline too easily ... it can go and crash, but it shouldn't
            // decline too politely ... You come at the border of the steep hill, and then you go ... You don't refuse it"): AN
            // ALTIPORT IS NEVER DECLINED HERE. Lined up at the top (ALTI-TOP, 25_airfield sitePattern), it goes; the roll's own
            // law (the reject when Vr is out of reach, GTRAM: no reserve, the low end falls away) is a pilot doing its best
            if (toRun > 0 && !sim.hydro && fr.surface !== 4 && !fr.altiport) {
              const tD = ap.takeoffDir || [F.ux * ap.dirX, F.uz * ap.dirX];
              const hw = -((o_.windX || 0) * tD[0] + (o_.windZ || 0) * tD[1]), vr0 = A.VRot || 18;
              // (0.85 of it: the rotation comes before the sheet's 2.5 m point - runNeeded's and the roll's own arithmetic, so
              // the hold and the roll never disagree; the whole 2.5 m distance refused the Cub East Point in calm air, where
              // it lifts off 104 m into the 112 m ahead - G1938, GATE TAKEOFF's turn-around)
              // PILOT-GONOGO (A0 13 Nov, the user's Jumbo Mine ruling: the Cessna need not take off there, but says so): THE SURFACE AND
              // THE SLOPE TOO. The sheet's run is on the datum grass (CRR) on the level; the roll's acceleration is the mean thrust (0.7 of
              // the static: the propeller's thrust falls with speed) less the rolling resistance less the grade, so the run scales with
              // (tw - CRR) / (tw - crr - grade) - the surface under the strip (GROUND_SURF) and the grade to the end of the run
              const rowS = (typeof GROUND_SURF === 'object' && GROUND_SURF[fr.surface]) || null, crrS = rowS ? rowS[0] : CRR;
              const grS = left > 20 ? (groundH(cg[0] + tD[0] * left, cg[2] + tD[1] * left) - groundH(cg[0], cg[2])) / left : 0;
              const twS = 0.7 * T0W;
              const kS = clamp((twS - CRR) / Math.max(0.02, twS - crrS - grS), 0.5, 4);
              const needW = 0.85 * toRun * clamp(((vr0 - hw) / vr0) ** 2, 0.3, 4) * kS;
              // the run it will have: a taildragger on a strip under 300 m backtracks to the end first (below) - the strip behind it too
              const behS = (cg[0] - fr.x) * tD[0] + (cg[2] - fr.z) * tD[1] + (fr.len || 0) / 2, spS = pivRoom();
              const runS = left + ((!trike && (fr.len || 1100) < 300 && behS - spS >= 20) ? behS - spS : 0);
              // (only a TAILWIND makes it a no-go here: in calm air or into wind the roll's own call judges, as before -
              // the sheet's run is a chart's, conservative against the roll it measures: GATE LINEUP's East Point skip)
              // DARE (the user, 17 Nov; A0's default at 09:00 on refusals (ii)/(iii), the user not answering): THE HOLD DOES NOT DECLINE.
              // A tailwind's wait-then-decline and the 1.3x 'clearly out of reach' decline (the C172 at Jumbo Mine) are behind ap's holdDecline
              // (no card sets it): it rolls, and the roll's own law (the reject when Vr is out of reach) is a pilot doing its best
              if (A.holdDecline === true && needW > left && hw < -0.5) noFit = { needW, hw, toRun };
              // ...AND A RUN CLEARLY OUT OF REACH IN ANY WIND IS DECLINED AT ONCE, SAID: over 1.3 x the run it will have (the Cub at East
              // Point, 131 m of chart for 112 ahead - 1.17 - lifts off 104 m in: the roll judges that; F-HCSN at Jumbo Mine, 328 for 200
              // - 1.64 - aborted at 78 s, 'will not reach Vr'). Waiting changes nothing but a tailwind: declined now, with its numbers
              else if (A.holdDecline === true && needW > 1.3 * runS) noFit = { needW, hw, toRun, hard: true, kS, grS, crrS, runS };
            }
          }
          if ((lined || (holdN >= 2 && onStrip && alig > 0.95)) && noFit && noFit.hard) {
            say('takeoff-declined', 'not taking off from ' + (ap.route.from.name || ap.route.from.id) + ': the take-off run needs ' + Math.round(noFit.needW) + ' m, ' + Math.round(noFit.runS) + ' m of strip' +
                (noFit.grS > 0.005 ? ', ' + (noFit.grS * 100).toFixed(1) + ' % uphill' : noFit.grS < -0.005 ? ', ' + (-noFit.grS * 100).toFixed(1) + ' % downhill' : '') + (noFit.crrS > CRR + 0.005 ? ', a soft surface' : '') + (noFit.hw < -0.5 ? ', ' + (-noFit.hw).toFixed(1) + ' m/s of tailwind' : '') + ' - too short for this aeroplane');
            ap.report.outcome = ap.report.outcome || 'declined';
            go('STOPPED');
            break;
          }
          if ((lined || (holdN >= 2 && onStrip && alig > 0.95)) && left >= need && noFit) {
            if (ap.toWaitT == null) { ap.toWaitT = ap.t; say('takeoff-wait', 'the take-off run needs ' + Math.round(noFit.needW) + ' m ' + (noFit.hw < 0 ? 'with ' + (-noFit.hw).toFixed(1) + ' m/s of tailwind' : 'in ' + noFit.hw.toFixed(1) + ' m/s of headwind') + ' (' + Math.round(0.85 * noFit.toRun) + ' m in calm air), ' + Math.round(left) + ' m ahead - waiting for the wind'); }
            if (ap.t - ap.toWaitT > 60) {
              say('takeoff-declined', 'not taking off from ' + (ap.route.from.name || ap.route.from.id) + ': ' + Math.round(noFit.needW) + ' m needed, ' + Math.round(left) + ' m of strip ahead' + (noFit.hw < -0.5 ? ', ' + (-noFit.hw).toFixed(1) + ' m/s of tailwind on the only way out' : ''));
              ap.report.outcome = ap.report.outcome || 'declined';
              go('STOPPED');
            }
            break;
          }
          // PILOT-UNIFY (the user, 13 Nov: "the CUB must be able to do it, and the JODEL must be able to do it" - Jumbo Mine):
          // A SHORT STRIP IS LEFT FROM ITS END, FROM THE HOLD TOO. G2811 backtracks an aeroplane that landed; one that taxied
          // out from a stand rolled from the hold where the route meets the strip - the Jodel at Jumbo Mine (250 m) 50 m in,
          // 200 m ahead for a run whose 0.85 of the sheet (211 m) and the field's reserve (55 m) want 234: committed at 13 m/s,
          // then 'out of runway' with Vr 47 m off and 103 m left (master the same, to the metre). Under 300 m, a taildragger
          // lined up at the hold whose take-off does not fit ahead (0.85 of the sheet's run + the reserve: the roll's own
          // arithmetic) and with 20 m or more to gain taxis back along the centreline to the turn's spot at the end (G2811's
          // taxi point and pivot spot) and lines up there: the whole strip. Once a departure; the Cub (185 of 200) is unchanged
          // ALTI-LINEUP (SKYLINE-RESORT via A0, 16 Nov): ...AND AN ALTIPORT'S TOP IS ALWAYS TAKEN. Its first metres are the flat
          // top (Skyline: ~60 m at ~1 %, then 9-10 %): a run begun at the taxi graph's hold 47 m down began on the slope. Under
          // 300 m, a taildragger at an altiport's hold with 8 m or more of strip behind it to gain backtracks to the upper end
          // whatever its run needs (lineupPose, the skip, places it there too). A tricycle cannot turn toward a point behind it
          // on a strip this narrow (TAXI's pivot is a taildragger's): its hold stays the graph's - OWED
          // STOL-TO (A0 28 Dec: "a short-field take-off starts at the very end of the strip, as any pilot would ... for nose wheels too ...
          // same rule on every strip"): WHERE THE NORMAL TAKE-OFF (1.25 Vs, normalFits) DOES NOT FIT AHEAD OF THE HOLD, ANY AEROPLANE ON
          // WHEELS BACKTRACKS TO THE END, on any strip - a tricycle turning on the spot (TAXI's pivot, G1949's at the far end: its own
          // 4.3 m swing, trikePiv) as a taildragger does
          const btNew = !LIFTOFF_OLD && !ap.holdBack && onStrip && alig > 0.95 && isFinite(RgMin) && !sim.hydro && !!ap.takeoffDir &&
                        !normalFits(cg[0], cg[2], ap.takeoffDir, left, ap.route.from);
          if (btNew || (!trike && !ap.holdBack && onStrip && alig > 0.95 && isFinite(RgMin) && !sim.hydro &&
              (ap.route.from.len || 1100) < 300 && ap.takeoffDir)) {
            const fr = ap.route.from, tD = ap.takeoffDir, spot = pivRoom();
            const behind = (cg[0] - fr.x) * tD[0] + (cg[2] - fr.z) * tD[1] + fr.len / 2;   // the strip behind the aeroplane
            const fitTO = 0.85 * (A.TORun ?? 500) + reserveOf();
            // A0-SKIS (22 Dec, GATE SKISARDENT's powder take-off, red since this rule came after it): ...BUT NOT TO TURN ON THE
            // SPOT IN DEEP SNOW FOR A RUN THAT FITS AHEAD. On SNOW-MUD's virgin layer (a row with `bull`: powder, wet) a tyre
            // bulldozes to a stop (the user, 15 Nov: "I would expect this to fail without skis. That's the whole point") - the
            // PC-6 at Ardent, 167 m ahead for its 115, backtracked 34 m up the powder and pivoted at the top on its wheels: stuck
            // at 0.5 m/s with its tail off the strip's edge, 34 member yields, never rolled in 150 s. A pilot there takes the run
            // ahead; the backtrack stays where the run does not fit (fitTO > left) and on every firm or packed top
            const cS = world && world.surface ? world.surface(cg[0], cg[2]) : -1;
            const deepS = typeof GROUND_SOFT !== 'undefined' && GROUND_SOFT[cS] && GROUND_SOFT[cS].bull;
            if ((btNew || fitTO > left || (fr.altiport && !deepS)) && behind - spot >= (fr.altiport ? 8 : 20)) {
              ap.holdBack = true; ap.path = null; ap.taxiPath = null; ap.stopAfterLineup = true; holdN = 0;
              const sEnd = fr.len / 2 - spot;
              ap.taxiTgt = [fr.x - tD[0] * sEnd, fr.z - tD[1] * sEnd];
              ap.pivSpot = { x: ap.taxiTgt[0], z: ap.taxiTgt[1], spot, from: Math.round(behind) };
              say('backtrack', (btNew ? 'the normal take-off does not fit the ' + Math.round(left) + ' m ahead of the hold'
                                      : 'the run needs ' + Math.round(fitTO) + ' m, ' + Math.round(left) + ' m ahead of the hold') + ' - back along the strip to its end (' + Math.round(behind - spot) + ' m more): the whole strip');
              go('TAXI');
              break;
            }
          }
          // SKIS-PC6-2: a wheel-ski rolls only with its skis where the hold set them (the kit's ~15 s cycle: the selector's
          // own position, out.ski) - none: the line as it was
          // SKI-HOLD: the roll is judged on the wheels; judged good, the skis come down (the selector, next step) and the hold
          // waits out their cycle - lined up when they started, it rolls when they are set even if the soles let it slew a
          // little (no brakes on skis): still on the strip, within 18 deg (0.95), the run still ahead
          const rollOK = (lined || (holdN >= 2 && onStrip && alig > 0.95)) && left >= need;
          if (SKISEL && rollOK) ap.skiHold = true;
          if (SKISEL && ap.skiHold) {   // (the selector writes the choice on the next step: until then, wait)
            const fr2 = ap.route.from, cW = world && world.surface ? world.surface(fr2.x, fr2.z) : -1;
            const wantS = typeof GROUND_SOFT !== 'undefined' && GROUND_SOFT[cW] && GROUND_SOFT[cW].skis ? 1 : 0;
            if (sim.ctl.ski !== wantS) { setStatus('holding: lined up - the wheel-skis ' + (wantS ? 'coming down for the snow' : 'going up for the wheels'), []); break; }
          }
          if (SKISEL && sim.ctl.ski != null && Math.abs((sim.out.ski != null ? sim.out.ski : sim.ctl.ski) - sim.ctl.ski) > 0.02) {
            setStatus('holding: the wheel-skis ' + (sim.ctl.ski ? 'coming down for the snow' : 'going up for the wheels'), []);
            break;
          }
          if (rollOK || (SKISEL && ap.skiHold && onStrip && alig > 0.95 && left >= need)) {
            go('ROLL'); ap.t = Math.max(ap.t, 1);
            ap.trackHold = true; thrRoll = GP.cap; thRest = null; rollS0 = null;
          // SKI-HOLD 2 (skihold-1: master's PC-6 at Ardent's packed hold, 5.3 m off the centreline of a 12 m strip - onStrip asks
          // half - 1 = 5 m - could neither line up nor roll and replanned to the same hold; on master the skis lowered at the hold
          // let it creep inside 5 m by luck, braked on its wheels it never did): A HOLD AT THE STRIP'S EDGE LINES UP. Within the
          // strip's half-width + 3 m the line-up turn (on its wheels) brings it onto the centreline
          } else if (holdN < 2 && (onStrip || (SKISEL && Math.abs(sCr) <= half + 3)) && left >= need) {
            holdN++;
            ap.stopAfterLineup = true; ap.trackHold = true;
            go('LINEUP');
          } else if (planN < 3) {
            planN++; holdN = 0;
            say('replan', 'not lined up with a run ahead (' + Math.round(left) + ' m, ' +
                Math.abs(sCr).toFixed(1) + ' m off) — planning the departure again');
            go('DEPART');
          } else {
            say('taxi-lost', 'could not reach a lined-up hold in ' + planN + ' plans — giving up on the ground');
            ap.report.outcome = ap.report.outcome || 'gave-up';
            go('STOPPED');
          }
        }
        break;
      }

      case 'ROLL': {
        {
          let capT = V < (A.VTailUp ?? 0) ? GP.cap : 1;
          // G2829 (STOL-WING-2, for PILOT's review): ON A HIGH-THRUST TAILDRAGGER THE POWER COMES IN LINED UP. A roll can
          // begin off its line: the mine strip's (Copperhead, 250 m) spawn stands 18.5 m off the centreline, a 43 deg
          // intercept for the 25 m look of the track hold; Jolene's HOME spawn faces 85 deg off the run. The user's Cub
          // (static T/W 0.27) swings onto the line at full power and leaves; the same Cub with a 141 hp Rotax 915 (0.40)
          // or a 150 hp O-320 accelerates through the swing into a ground loop (heading error -43 -> +87 deg in 3.5 s
          // against full rudder, V back to 2 m/s, the take-off rejected) - the STOL Cub showcase's failure there (PILOT's
          // legs). A capped throttle (T/W 0.30) only moved the loop: the swing still overshot +58 / -52 deg. A pilot
          // taxis onto the line and opens the throttle there: while the tail is down and the line is more than 15 deg
          // off, the power is held to taxi thrust (T/W lineTaxiTW) until the nose has stayed within 5 deg of it for
          // 1 s, and the roll's clock (the accelerate-stop's filter and its rules) starts there. Only a taildragger on
          // wheels over static T/W lineupTW (0.30) arms it: the user's Cub 0.27, the Jodel 0.23; the Cessnas are
          // tricycles, the float builds on the water - no validated aeroplane
          // G3914: ...AND OPENS IT SMOOTHLY. A step to full power from rest swings a taildragger of this class past its tailwheel's arc (G3800): the radial card at full tanks broke
          // out 0.8 s into the roll, castoring it steers nothing, and it never left ROLL (900 s, gave up). Over the same 2 s as a profile's ramp the wheel holds and it lifts off at
          // 15 s (13.9 before G3800). (P1.C's short-field brake hold through the ramp never held - overwritten by the roll's c.brake = 0 - and is gone, 28 Dec; the STOL technique's hold, STOL-TO, is the one)
          const capR = (!trike && !sim.hydro && STATIC_TW > (A.lineupTW ?? 0.30) && V < (A.VTailUp ?? 0)) ? Math.min(GP.cap, 0.3) : GP.cap;
          if (rollS0 === null) { lineHold = false; lineOkT = 0; thrRoll = Math.min(thrRoll, capR); }
          // GEAR-TAXI a1: ...EVERY TAILDRAGGER ON WHEELS, NOT ONLY OVER T/W 0.30. The Chinook (under it) began its roll at
          // Jolene's HOME 84 deg off the line and made the turn at FULL power: a braked pivot, the tailwheel broke out at
          // 1.4 s and the castoring swings (-84 -> +43 -> -25 deg) rejected the Student's take-off (A0-GEAR's trace, 29 Nov)
          // (armed from a near-stop only, under lineArmV: the Student Chinook's lagged rudder let the nose swing 34 deg at
          // 10 m/s, the hold re-armed there and cut the power - and with it the wash the rudder needed: it broke out.
          // The high-thrust ones above lineupTW keep G2829's arming anywhere under VTailUp)
          // (and only a tail wheel that STEERS - the Scott steerable or a lockable: the motor gliders' monowheel on its skid,
          // a fixed wheel, cannot make a taxi-speed turn - the Archaeopteryx and the LS4 stood and rejected (GATE ARCHETYPES))
          const hiTW = STATIC_TW > (A.lineupTW ?? 0.30);
          const twSteers = def.refs && def.refs.tw >= 0 && (def.params.twSteer || 0) > 0 && (def.params.twMode || 1) <= 2;
          if (!trike && !sim.hydro && V < (A.VTailUp ?? 0)) {
            if (!lineHold && Math.abs(e) > 0.26 && (hiTW || (twSteers && Vg < (A.lineArmV ?? 3)))) { lineHold = true; lineOkT = 0; lineThr = null; }
            if (lineHold) {
              lineOkT = Math.abs(e) < 0.09 ? lineOkT + dt : 0;
              if (lineOkT > 1) lineHold = false;
            }
          } else lineHold = false;
          // (...and for those, AT TAXI SPEED: lineTaxiTW over a low T/W is no taxi power - the Chinook held 0.59 and ran to
          // 7 m/s still turning, where the Student's lag looped it; and a fixed setting does not move a ski in powder (GATE
          // SKIS' Carbon Cub stood 25 s). The throttle governs the ground speed to lineHoldV, from the old setting up)
          // (G2829's high-thrust hold keeps its fixed setting - but A HOLD THAT CANNOT MOVE THE AEROPLANE CANNOT LINE IT UP: the
          // ski Carbon Cub, 17 deg off in powder at 0.35, stood at 0.09 m/s for 25 s, the tail ski unable to turn it unmoving
          // (GATE SKIS, 1 Dec). Stuck under lineStuckV, the setting rises at lineStuckK a second until it moves; on a hard
          // field the aeroplane passes lineStuckV in a fraction of a second and the setting is G2829's)
          if (lineHold && hiTW) {
            if (lineThr === null) lineThr = Math.max(0.2, (A.lineTaxiTW ?? 0.15) / STATIC_TW);
            if (Vg < (A.lineStuckV ?? 0.5)) lineThr = Math.min(GP.cap, lineThr + (A.lineStuckK ?? 0.1) * dt);
            capT = Math.min(capT, lineThr);
          }
          else if (lineHold) {
            if (lineThr === null) lineThr = Math.min(GP.cap, Math.max(0.2, (A.lineTaxiTW ?? 0.15) / Math.max(0.05, STATIC_TW)));
            lineThr = clamp(lineThr + (A.lineHoldK ?? 0.3) * ((A.lineHoldV ?? 2.5) - Vg) * dt, 0.1, GP.cap);
            capT = Math.min(capT, lineThr);
          }
          if (lineHold) phaseT = 0;
          thrRoll = capR < 1
            ? Math.min(capT, Math.max(thrRoll, capR) + (1 - capR) / (A.thrRampS ?? 2) * dt)
            : capT;
          // G1937 (PILOT-ONE, the user: the take-off "pulls on the stick much too fast, and hops" - on the WATER).
          // ON THE WATER THE POWER COMES IN OVER SECONDS. The throttle went from 0 to full in one step at 0.5 s:
          // on the v7 twin on floats (two 582s over the CG, undersized floats) the bow dug in at 2 m/s - the trim
          // -68 deg at 2.7 s, near capsize - and on the ultralight the hull porpoised -6 <-> +8 deg through the
          // hump. A seaplane pilot opens the throttle smoothly with the bow up; measured (pilot_one_trace, scratch
          // water_exp): a 4 s ramp keeps the twin's trim at +1.4..+13.7 deg and it leaves the water once at 28.1 m/s
          // (base: never airborne in 150 s); the ultralight's porpoise is gone (trim from +0.1, lift-off unchanged at
          // 20.9 m/s), the Wipline C172 unchanged (27.7 m/s, 345 m). Back stick through the hump changed nothing
          // (G396.4 measured why it is neutral)
          if (sim.hydro) { if (rollS0 === null) thrRollW = 0; thrRollW = Math.min(capT, thrRollW + dt / (A.waterThrRampS ?? 4)); thrRoll = thrRollW; }
          // GEAR-LEVER (AMPH-FLOATS): AN AMPHIBIAN'S FLOATS TAKE OFF FROM THE WATER WHEELS UP - the checklist's "gear UP for
          // water" before the power (Wipline's advisory says it): the run waits at idle, its clock held, until the wheels
          // are stowed (the gear block above has asked for them). Every other build: nothing here
          if (AMPHF_TO && sim.hydro.floats.some(fx => fx.wet > 0.05) && !(sim.gear() && sim.gear().up)) { thrRoll = 0; thrRollW = 0; phaseT = 0; }
        }
        if (thRest === null) thRest = th;
        if (rollS0 === null) {
          rollS0 = sAl; committedTO = false; humpR = humpPk = 0; humpPast = false; wrUp = false; rotPull = false; rotStuckT = 0; humpBack = true; humpThPk = null; humpEase = 0;
          depC = null; ap.valleyHdg = null; ap.valleyChecked = false; toAccelDone = false; toHoldH = null; toLowT = 0; flcI = 0; flcTh = flcVt = null; flcSet = false; flcSetT = 0; flcRelax = 0;   // G2125: a new run, a new climb-out
          // P1.C: THE DEPARTURE PLAN (PILOT-ROADMAP C.3-C.4), the approach
          // plan's twin: 'short' when the strip is under 2 x the sheet's
          // take-off run (an accelerate-stop wants about two runs) — the
          // brakes held until the power is up, the take-off asked to FIT
          // rather than the stop, the climb
          // at Vx while anything ahead stands above the aeroplane; 'soft'
          // when the surface rolls hard (GROUND_SURF 0.10) — the tail kept
          // down (a trike's nose light), unstuck early at 0.95 Vr, held in
          // ground effect until Vy before climbing; 'normal' otherwise.
          // Every departure climbs at Vx until the ground ahead is below it
          // (C.3, the obstacle-clearance climb), then Vy.
          const from0 = ap.route.from;
          // ON THE WATER neither applies (GATE SEAPLANE, found by the vehicles
          // session): the water's 0.35 rolling row read as "soft", the stick
          // went to the tail-down schedule and the hump law (H4) lost the
          // floatplane 780 m off its lane — the water has its own laws
          const onWaterNow = !!sim.hydro || from0.surface === 4;
          const row = (typeof GROUND_SURF === 'object' && GROUND_SURF[surfNow(from0.surface)]) || null;
          const soft = !onWaterNow && !!row && row[0] >= 0.10;
          const runNeed = sheetOf() && sheetOf().TORun ? sheetOf().TORun : null;
          const short = !onWaterNow && runNeed != null && (from0.len || 1100) < 2.0 * runNeed;   // an accelerate-stop wants about two runs
          // STOL-PILOT: a STOL sheet departs short from every land strip that is not soft (the brakes held to full power, the
          // climb at Vx over the 15 m screen - CLIMB); a profile with its own field technique flies that one's departure
          const stolD = !onWaterNow && !soft && stolOn() && !(PRA && PRF.field && PRF.field !== 'short');   // (a qualified person's 'normal everywhere' departs normal)
          ap.dep = { technique: (short || stolD) ? 'short' : soft ? 'soft' : 'normal', Vx: sheetOf() && sheetOf().Vx ? Math.round(sheetOf().Vx * 10) / 10 : null,
                     runNeed: runNeed != null ? Math.round(runNeed) : null, len: from0.len || null, surface: from0.surface };
          if (stolD) ap.dep.stol = true;
          ap.report.dep = ap.dep;
          // LIFTOFF-HOLD / STOL-TO: the rotation speed and the technique from the run (toPlan), land aeroplanes only
          liftTh = null; liftSlow = false; rollAirT = 0; stolSpool = 0; ap.flapUp = null;
          if (!LIFTOFF_OLD && !onWaterNow) {
            const TP = toPlan(runwayLeft(), stolD);
            ap.dep.plan = TP; ap.dep.k = TP.k; ap.dep.vr = Math.round(TP.vr * 10) / 10; ap.dep.flapSet = TP.flap; ap.dep.mode = TP.mode;
            if (TP.mode === 'stol') { ap.dep.technique = 'short'; ap.dep.stol = true; }
            if (TP.mode === 'refuse') {
              say('takeoff-declined', 'not taking off from ' + (from0.name || from0.id) + ': even the short-field take-off (full flap, full power on the brakes, off at ' +
                  TP.vr.toFixed(1) + ' m/s) needs ' + TP.nStol + ' m of run and ' + TP.stolResv + ' m to spare, the strip gives ' + TP.left + ' m - ' + TP.missing + ' m missing; ' +
                  (TP.heavyBy ? 'too heavy by about ' + TP.heavyBy + ' kg for this strip (at ' + TP.fitKg + ' kg it would go: less fuel, fewer people or bags aboard)'
                              : 'not at any sensible weight (half of today\'s ' + Math.round(sim.totalM) + ' kg still would not fit)'));
              ap.report.outcome = ap.report.outcome || 'declined';
              go('STOPPED');
              break;
            }
            if (TP.mode === 'stol') say('stol-takeoff', 'short-field take-off: the normal run (' + TP.n125 + ' m at 1.25 Vs) does not fit the ' + Math.min(TP.room, TP.obst ?? Infinity) +
                ' m it may use - full flap, full power on the brakes, off at ' + TP.vr.toFixed(1) + ' m/s (1.1 Vs), ' + TP.nStol + ' m of run');
          }
        }
        flapTgt = fTOd;
        const runUsed = Math.abs(sAl - rollS0);
        const left = runwayLeft();
        const vr = (ap.dep && ap.dep.vr) || A.VRot || 18;   // LIFTOFF-HOLD: the plan's k x Vs in the take-off flap (land); the water's VRot
        const avail = ap.route.from.len || 1100;
        // G2450 EAST-POINT-DEPART: THE STOP AND THE RUN ARE OVER THE GROUND. Both were planned on the airspeed: with a
        // tailwind along the run the wheels roll faster than the air says (East Point's 4.4 m/s) - the stop that 'fitted'
        // ran 6.8 m off the far end and the metres to Vr were short by the wind's share. The wind along the run (+ from
        // behind) is added to every speed the call turns into metres (calm: unchanged to the bit)
        const tRun = ap.takeoffDir || [F.ux * ap.dirX, F.uz * ap.dirX];
        const twRun = (o_.windX || 0) * tRun[0] + (o_.windZ || 0) * tRun[1];
        const gsOf = v => Math.max(0, v + twRun);
        // G531: the field's reserve. STOL-TO (A0 28 Dec): a STOL take-off's is a tenth of its own run (toPlan's stolResv) - the check
        // before the roll is the safety; the reject that sees Vr out of reach while a stop still fits stays (DARE)
        const stolRun = !!(ap.dep && ap.dep.mode === 'stol' && ap.dep.plan && ap.dep.plan.nStol > 0);
        const sd = stopDist(gsOf(V)), resv = stolRun ? ap.dep.plan.stolResv : reserveOf();
        // THE ACCELERATE-STOP CALL, and V1. While a stop on the strip is still
        // possible (left − sd ≥ reserve) any of five rules rejects, each said
        // with its numbers: the measured acceleration cannot reach Vr in what
        // is left; a set fraction of the strip used without Vr; not
        // accelerating; ON THE WHEELS WELL PAST Vr (rotated and not unsticking
        // — measured in the game on a 703 kg A-65 build: Vr at 22, rolling at
        // 25 with the tail up, off the end of the strip with every rule quiet
        // because every rule asked V < Vr first). Past that point the take-off
        // is COMMITTED like a real one past V1 — except that a strip which
        // ends under an aeroplane still rolling is a rejection with the fence
        // in it, said as such.
        let reject = null;
        const canStopHere = left - sd >= resv;
        // G396.4: THE HUMP IS NOT A FAILED RUN. A seaplane at the hump reads
        // 0.1 m/s^2 for twenty seconds and then planes (the single 582:
        // 8.5 m/s from t 10 to 22, on the step at 24, unstuck at 35); the
        // accelerate-stop planner condemned it at 13 s. In the displacement
        // regime (the afterbody wet) the planner waits; on the step it judges.
        // G790: ...AND THE HUMP IS THE PEAK OF THE HULL'S RESISTANCE, not a wet afterbody alone. The user's
        // Cessna on floats (IO-360, 6.3 m hulls) ventilates its step at 6.9 m/s - the afterbody dry, the planing
        // lift over the buoyancy - and then ploughs on at 12-15 deg of trim, R/W 0.19-0.24, 0.15-0.3 m/s^2, for
        // 25 s until the resistance falls away at 11-13 m/s; it unsticks at 54 s in 690 m of the 1 500 m lane
        // (the sheet says 1 160). Judged at 9.9 s on the hump's acceleration it was condemned ("0.23 m/s^2 needs
        // 1 201 m more") on the game's SEA lane, every flight. The hull is past the hump once its resistance
        // (the floats' hydro force against the motion, over the weight, a 1 s filter) has fallen under
        // `humpOff` of the run's peak, and stays past it; until then the planner waits, as G396.4 wanted. A
        // hull that never gets over it still meets the user's rule below (the fraction of the run used).
        if (sim.hydro) {
          const vn = Math.max(0.5, Math.hypot(vcg[0], vcg[2]));
          let R = 0;
          for (const fx of sim.hydro.floats) if (fx.out && fx.out.F) R -= (fx.out.F[0] * vcg[0] + fx.out.F[2] * vcg[2]) / vn;
          humpR += Math.min(1, dt / 1.0) * (R / (sim.totalM * 9.81) - humpR);
          humpPk = Math.max(humpPk, humpR);
          if (humpPk > 0.05 && humpR < (A.humpOff ?? 0.6) * humpPk) humpPast = true;
        }
        const atHump = !!(sim.hydro && (sim.hydro.floats.some(fx => fx.out && fx.out.wetA > 0.2) || !humpPast));
        // G3077 (TORQUE-RETUNE-66): IN A CROSSWIND THE WATER RUDDERS STAY DOWN THROUGH THE HUMP (FAA-H-8083-23: the water
        // rudders help hold the heading early in a crosswind run; 32_hydro G451: "a crosswind seaplane keeps its water
        // rudders down until it is nearly on the step"). The rule raises them at take-off power from 0.6 WR_UP_V (7.2 m/s),
        // and from there the user's twin on floats in GATE SEAPLANE's 5 m/s across (0.30 Vs0: 24 deg of sideslip on the fin
        // at 11 m/s) weathercocked with the air rudder on its stop - with the solver's old rigid-yaw damper (DMG-DAMP G1885's
        // control, defDampMean) the swing levelled at 15 deg; without it the yaw ran on, the hull skipped off at 0.9 Vs and
        // touched again 30-60 deg crabbed: master 1 of 5 winds 4.6-5.4 m/s (5.0 alone, by 18 deg), the torque bundle 0 of 5
        // (64.7 deg at 5.0). Held to the hump's end: 7 of 7 winds 3.3-6 m/s, the swing 4-15 deg, 0.7 m off the lane. But
        // their drag (G396.4: 0.02 W at the hump) is more than a labouring hull can spare - held on the Cessna on floats
        // (R/W 0.19-0.24 at the hump) it never got over it - so the moment the run's acceleration falls under 0.1 g they
        // come up for good: the Cessna raises them at 8-10 m/s and lifts off as before (21.9-24.1 s); the twin, accelerating
        // over 0.1 g to the step, never does. ONLY PAST THE TYPE'S DEMONSTRATED CROSSWIND (FAR 23.233: 0.2 Vs0): held in the game's
        // 8 kt day the load door's float Cessna (its cross component 0.13 Vs0) ploughed at 8-10 deg of trim with the blades deep,
        // heeled 4 -> 20 deg and capsized at 9.7 s (GATE TOUR SEA > mk_sea); under 0.2 Vs0 the type holds its run on its air
        // rudder as it always did (the Cessna's own 3-5 m/s runs, swing 1.5-3.5 deg) and the rule raises them. Over it: the
        // twin's 3.3-6 m/s (0.20-0.36 Vs0), the Cessna's 7-8 m/s (swing 3.8 / 4.5 deg, raised at the hump). On the wheels: untouched
        if (sim.hydro && rollS0 !== null) {
          if (!wrUp && V > 0.6 * (typeof WR_UP_V === 'number' ? WR_UP_V : 12) && SV.accF < 0.1 * 9.81) wrUp = true;
          const vs0W = sheetOf() && sheetOf().Vs0 ? sheetOf().Vs0 : (A.VRot || 18) / 0.99;
          const wr = Math.abs(SV.crossWind(F)) > 0.2 * vs0W && !humpPast && !wrUp;
          if (wr) { c.wr = 1; wrHold = true; } else if (wrHold) { c.wr = null; wrHold = false; }
        }
        if (canStopHere) {
          // the prediction waits for the 2 s acceleration filter to settle
          // (three time constants after the throttle opens): at 3 s a slow
          // build read a third of its true acceleration and was condemned —
          // the Tiger Moth-alike on a hot day, 0.10 m/s^2 against 0.3 real
          // G2450 EAST-POINT-DEPART: THE LAST POINT A STOP FITS IS A DECISION POINT. The 'will not reach Vr' rule waited
          // for its 2 s filter (7 s): on a short strip the stop could be gone by then and the call came past it (East Point,
          // downwind: the abort ran 6.8 m off the far end). A short-field run that is within 0.6 s of losing its stop is
          // judged THERE, on the run's own average acceleration over the ground when the filter has not settled
          const shortT0 = (ap.dep && ap.dep.technique === 'short') && !ap.route.from.altiport;
          const lastChance = shortT0 && phaseT > 2 && runUsed > 5 && left - sd - resv < Math.max(2, 0.6 * gsOf(V));
          const vgRun = Math.max(0, vcg[0] * tRun[0] + vcg[2] * tRun[1]);
          if (V < vr && !atHump && ((phaseT > 7 && accF > 0.02) || lastChance)) {
            const accF = (phaseT > 7 && SV.accF > 0.02) ? SV.accF : Math.max(0.02, vgRun * vgRun / (2 * Math.max(1, runUsed)));   // (the run's average when the filter is not settled)
            // GTRAM: LEFT DOWNHILL, THE SLOPE STILL TO COME PULLS TOO - off an altiport's flat top the measured
            // acceleration is the top's; the grade of the run that is left (less the grade already under the
            // wheels, which accF has) adds g x grade (the C172 was condemned at 12 m/s on the flat with the 10 %
            // ahead of it). Every other strip: 0
            let accX = 0;
            if (ap.route.from.altiport && ap.takeoffDir && world && typeof world.terrainH === 'function') {
              const T = ap.takeoffDir, ex = cg[0] + T[0] * left, ez = cg[2] + T[1] * left;
              const gAhead = (groundH(cg[0], cg[2]) - groundH(ex, ez)) / Math.max(20, left);
              accX = 9.81 * Math.max(0, gAhead + gGrade);
            }
            const dVr = (gsOf(vr) ** 2 - gsOf(V) ** 2) / (2 * (accF + accX));   // (G2450: over the ground)
            // P1.C short: the take-off must FIT, the stop is not asked (the
            // accelerate-stop is the long strip's luxury; on 340 m of gravel
            // the cub rejected at 7 s a run the sheet says it makes)
            // GTRAM: an ALTIPORT's departure is committed at brake release (the stop after Vr is asked on no slope:
            // on 10 % of downhill grass it is longer than the strip, and the cub was condemned needing 33 m of 227)
            const shortT = (ap.dep && ap.dep.technique === 'short') || !!ap.route.from.altiport;
            // GTRAM: an altiport's low end is the mountain falling away, not a fence - the run may use it all
            if (dVr > left - (shortT ? 0 : stopDist(gsOf(vr))) - (ap.route.from.altiport ? 0 : resv))
              reject = 'will not reach Vr: ' + accF.toFixed(2) + ' m/s^2 needs ' +
                       Math.round(dVr) + ' m more, ' + Math.round(left) + ' m left';
          }
          // THE USER'S RULE, whatever the speed: "if the lift has not been
          // achieved within a certain point, let's just drop it". A speed
          // rule ("on the wheels well past Vr") was tried and condemned the
          // stock build: Vr is the DERIVED rotation (0.99 Vs, G159) and the
          // aeroplane unsticks at 1.4-1.5 Vr, 4-8 s later, on every build.
          // ...of the run AVAILABLE from where the roll began (a hold sits
          // 110 m in), not of the strip: measured, the 60 % of the strip came
          // 5 m AFTER the point of no stopping on a 990 m run
          // (STOL-TO: its run is planned to 1/1.1 of the strip - 91 %: the fraction is the plan's, with half the tenth to spare)
          const rejF = (stolRun && TO_STOL_REJK > 0) ? Math.max(ST.rejectFrac, Math.min(0.95, TO_STOL_REJK * ap.dep.plan.nStol / Math.max(1, runUsed + left))) : ST.rejectFrac;
          if (!reject && runUsed > rejF * (runUsed + left)) {
            // G3900 (A0 2 Nov, FLAGSHIP's twin 4-up on the SEA lane): SAY WHY - the lift-off (~1.4 Vr, the comment above) at
            // the acceleration measured, against what is left: more power or less weight
            const dLo = accF > 0.02 ? Math.max(0, (gsOf(1.4 * vr) ** 2 - gsOf(V) ** 2) / (2 * accF)) : Infinity;
            reject = 'will not reach lift-off in the ' + (sim.hydro ? 'lane' : 'strip') + ': ' + Math.round(runUsed) + ' m used (' + Math.round(rejF * 100) +
                     ' % of the run) still on the ' + (sim.hydro ? 'water' : 'wheels') + ' at V=' + V.toFixed(1) + (V >= vr ? ' past Vr=' + vr.toFixed(1) : ' of Vr=' + vr.toFixed(1)) +
                     ', ' + accF.toFixed(2) + ' m/s^2 - lift-off ~' + (isFinite(dLo) ? Math.round(dLo) + ' m' : 'never') + ' further, ' + Math.round(left) + ' m left' +
                     ' (the sheet says ' + Math.round(A.TORun ?? 0) + ' m) — more power or less weight; dropping it';
          }
          // G435: A NOSE-OVER IS SAID AS ONE. The user's pusher (985 N on a
          // boom-mounted engine) was thrown onto its nose in two seconds and
          // the verdict read "thrust is going nowhere" - true and useless.
          // Pitched past 12 deg nose-down on the wheels and not accelerating
          // there is no run to judge; the keel is on the ground. (A tail-high
          // roll on a high thrust line reads -8 deg at 9 m/s and is fine.)
          if (!reject && phaseT > 1 && onG > 0 && th < -0.21 && accF < 0.5 && !sim.hydro)
            reject = 'nose-over: ' + Math.round(-th * 180 / Math.PI) + ' deg nose-down on the wheels at V=' + V.toFixed(1) +
                     ' — the thrust line is pushing the nose into the ground (a high pusher, the mains under the CG)';
          if (!reject && phaseT > 8 && accF < 0.08 && V < 0.8 * vr && !atHump)
            reject = 'not accelerating (' + accF.toFixed(2) + ' m/s^2 at V=' + V.toFixed(1) + ') — thrust is going nowhere';
          // G1937: STUCK ON THE HUMP IS A REJECTION TOO. G396.4 / G790 taught the planner to wait through the hump
          // (0.15-0.3 m/s^2 for 25 s is a hull that gets over it); the user's Cessna 172 on floats (1135 kg, 2198 N
          // static: T/W 0.20) sat at 5.73 m/s with 0.00 m/s^2 for the whole run and the pilot ploughed on for
          // minutes. Twenty seconds at the hump with no acceleration at all (< 0.03 m/s^2), past the first 20 s, is
          // a hull the thrust cannot get over: said with its numbers
          humpStuckT = (sim.hydro && atHump && phaseT > 20 && accF < 0.03 && V < 0.6 * vr) ? humpStuckT + dt : 0;
          if (!reject && humpStuckT > 20)
            reject = 'stuck on the hump at V=' + V.toFixed(1) + ' (' + accF.toFixed(2) + ' m/s^2 for ' + Math.round(humpStuckT) + ' s) — the thrust cannot push the hull onto the step (lighter, more power, bigger floats)';
        } else if (V < vr) {
          // P1.C: PAST THE POINT OF STOPPING THE QUESTION IS WHETHER VR
          // COMES BEFORE THE FENCE, not whether a stop still fits (it does
          // not, by definition): the cub on 340 m of gravel was rejected at
          // 17.3 of 18.7 m/s with 217 m left, the C172 at 19.3 of 20.4 with
          // 249 m — both a second from flying
          let dVr = accF > 0.02 ? (gsOf(vr) ** 2 - gsOf(V) ** 2) / (2 * accF) : Infinity;   // (G2450: over the ground)
          // LIFTOFF-PLENTY (GATE LIFTOFF, liftoff-5: the DC-3 planned 1.4 Vs at w9 and w20, 'plenty', and REJECTED the take-off on long
          // strips): THE 1.4 IS A LUXURY OF ROOM, NEVER A REASON TO STOP. The user: "1.4 if we see that there is still plenty of runway over
          // our 1.25". Where the roll's own figures say 1.4 Vs does not come before the stop point, the rotation comes at the normal 1.25 Vs
          // (said once) and the take-off goes on; only if that does not fit either is it rejected, as before
          const PL_ = ap.dep && ap.dep.plan;
          if (!LIFTOFF_OLD && PL_ && PL_.mode === 'plenty' && PL_.k > 0 && dVr > left - (ap.route.from.altiport ? 0 : resv)) {
            const vrN = Math.round(TO_K.normal * PL_.vr / PL_.k * 10) / 10;
            const dN = accF > 0.02 ? (gsOf(vrN) ** 2 - gsOf(V) ** 2) / (2 * accF) : Infinity;
            if (V < vrN && dN <= left - (ap.route.from.altiport ? 0 : resv)) {
              PL_.mode = 'normal'; PL_.k = TO_K.normal; PL_.vr = vrN; PL_.fromPlenty = true; ap.dep.k = TO_K.normal; ap.dep.vr = vrN; ap.dep.mode = 'normal';
              say('takeoff-normal', 'not the room for 1.4 x the stall speed after all (' + Math.round(dVr) + ' m to it, ' + Math.round(left) + ' m left) - rotating at the normal ' + vrN.toFixed(1) + ' m/s');
              dVr = dN;
            }
          }
          // COMMITTED IS COMMITTED (DIRT-STRIP's bump matrix, 17 Nov: the refit C172 on w6 said 'committed-takeoff' at 10.6 s, then 0.6 s
          // later 'rejected-takeoff: out of runway, 183 m left' and aborted - two calls that contradict). Past the point of stopping the
          // reject stops nothing; once the commit is said, a later Vr estimate (a bumpy strip's acceleration is noisy) never rejects - the
          // user's DARE (17 Nov): it goes, and the end of the strip is the outcome
          // ...BUT A STOP THAT STILL FITS IS A PILOT DOING ITS BEST (the user, 17 Nov: "Rejected take-offs mid-roll are fine when the pilot sees
          // it can't reach Vr"): after the commit, the reject stays open while the stop from here fits in the strip ahead (DIRT-STRIP 17 Nov:
          // with the commit closing it, TAXICLEAR 11c's C172 on Skyline's 280 m ran on off the low end and crashed instead of stopping)
          if ((!committedTO || stopDist(gsOf(V)) <= left) && dVr > left - (ap.route.from.altiport ? 0 : resv))   // GTRAM: an altiport's low end falls away (the rule above)
            reject = 'out of runway: ' + Math.round(left) + ' m left, Vr in ' + (isFinite(dVr) ? Math.round(dVr) + ' m' : 'no distance (not accelerating)') +
                     ', V=' + V.toFixed(1) + ' of ' + vr.toFixed(1) + ' needed';
          else if (!committedTO) {
            committedTO = true;
            say('committed-takeoff', 'past the point of stopping at V=' + V.toFixed(1) + ' with ' + Math.round(left) + ' m left — Vr in ' + Math.round(dVr) + ' m, continuing');
          }
        } else if (left < 0 && !(ap.route.from.altiport && V >= vr)) {   // GTRAM: past an altiport's end at Vr the ground falls away under a flying aeroplane
          reject = 'ran off the end at V=' + V.toFixed(1) + ' still on the wheels — will not unstick';
        } else if (!committedTO) {
          committedTO = true;
          say('committed-takeoff', 'past the point of stopping at V=' + V.toFixed(1) + ' with ' + Math.round(left) + ' m left — continuing');
        }
        setStatus('accelerating to rotation speed', [
          cond('airspeed', V, vr, V >= vr, 'm/s'),
          cond('runway left', Math.round(left), Math.round(sd + resv), left - sd >= resv, 'm'),
          cond('accel', accF, 0.08, accF >= 0.08, 'm/s²')]);
        if (reject) {
          say('rejected-takeoff', reject);
          abortV0 = V; abortS0 = sAl;
          go('ABORT');
          break;
        }
        // the rotation: a taildragger's tail-up / three-point schedule, a
        // tricycle's nosewheel up at Vr — every aeroplane rotates
        let vert = 'DE', pitch = 0, deRoll = A.rollDe;
        const softTO = ap.dep && ap.dep.technique === 'soft';
        const vrT = softTO ? 0.95 * vr : vr;                   // P1.C soft: unstuck early, into ground effect
        if (rotateTD) {
          vert = 'PITCH';
          pitch = V > vrT ? (A.thRotate ?? A.liftoffTh) + (PRA ? PRF.overRotate : 0)
                : (threePoint || softTO || V < (A.VTailUp ?? 0)) ? ((threePoint || softTO) ? Math.min(thRest, A.liftoffTh) : (A.thTailUp ?? 0.02))
                : (A.thTailUp ?? 0.02);
        } else if (V > vrT) { vert = 'PITCH'; pitch = (A.thRotate ?? A.liftoffTh) + (PRA ? PRF.overRotate : 0); }
        // G3077 (TORQUE-RETUNE-66): A NOSEWHEEL THAT WILL NOT LIFT IS PULLED HARDER. The servo's elevator top on the wheels is
        // 0.35 (the cruise's stop); with ENGINE-TORQUE's propeller on the honest solver the metal Cessna at Jumbo Mine (the load
        // door's forward CG, the mill's 250 m) held 0.35 from 24 to 30 m/s with the nose at -0.1 deg and ran off the end ('will
        // not unstick' - GATE TAXICLEAR 9; with the four effects off it rotated at Vr). A pilot whose nose will not come up
        // past Vr comes back to the stop: on a tricycle, past Vr, after a second on the 0.35 top with the attitude still within
        // 2 deg of the rest attitude, the top opens to the stick's full travel (deRotateFull, the water's 0.70) until the wheels
        // leave; the attitude servo still flies the rotation to its target from there
        if (trike && !sim.hydro && V > vrT && thRest != null) {
          rotStuckT = (SV.aDe >= 0.34 && th < thRest + 0.035) ? rotStuckT + dt : 0;
          if (!rotPull && rotStuckT > 1.0) { rotPull = true; say('rotate-pull', 'the nose will not come up at ' + V.toFixed(1) + ' m/s on the stop - full back stick'); }
        }
        else if (softTO) deRoll = 0.20;                        // P1.C soft, a trike: the nosewheel light through the roll
        if (heavyTD && V > vrT && vert === 'PITCH') {        // G3502: a heavy taildragger on the stop past Vr
          rotStuckT = (SV.aDe >= 0.34 && th < pitch - 0.035) ? rotStuckT + dt : 0;
          if (!rotPull && rotStuckT > 1.0) { rotPull = true; say('rotate-pull', 'the tail will not come down to the lift-off attitude at ' + V.toFixed(1) + ' m/s on the stop - full back stick'); }
        }
        // G970: ON THE WATER THE RUN ATTITUDE IS NOT A WHEEL'S. G431's tail-up
        // attitude (liftoffTh - 0.05, the J-3's run a few degrees under its
        // fly-off one) reached the float card too, and G431 measured it there
        // (the crosswind run 35.8 deg); through the hump the attitude servo
        // pulled 0.47-0.66 of stick at 3-4 m/s, the hull porpoised -9 <-> +13
        // deg on a 1.5 s cycle, skipped off at 14.6 m/s, came back bow-down
        // and water-looped (78 deg, capsized - GATE SEAPLANE's crosswind,
        // first bad aa8b8a59). The water keeps the 0.02 it ran on before
        // (G396.4's stick law on top of it, unchanged): lift-off 7.8 s, 27.8
        // deg - G426's 27.7, the last good
        if (sim.hydro && vert === 'PITCH' && V <= vrT) pitch = 0.02;
        // G1937: THE STEP-ATTITUDE HOLD, a technique the pilot can fly (39b servoStepHold) - off by default (measured
        // no better with today's solver, see 39b); `A.stepHold` turns it on from stepV on the step to the pull
        if (sim.hydro && (A.stepHold || (PRA && PRF.stepHold)) && onG > 0 && onG <= 2 && V >= SERVO_GAINS.stepV && V <= (A.vWaterStick ?? 1.12) * vr) {
          vert = 'DE'; deRoll = servoStepHold(th * 180 / Math.PI, q * 180 / Math.PI, A.stepGains || null);
        }
        const rotating = vert === 'PITCH' && V > vrT && onG > 0;
        SV.IthMaxT = rotating ? (A.rotateIMax ?? 0.30) : 0.15;
        SV.IthGain = rotating ? (A.rotateI ?? 0.8) : null;
        engage('RWY', vert, 'SET', { pitch, de: deRoll, thr: ap.t > 0.5 ? thrRoll : 0 });
        // STOL-TO (the user via A0, 28 Dec: "flaps full on, launch full power with full brakes, wait for the engine to be at max, release
        // the brakes"): THE BRAKES HOLD IN THE STOL TECHNIQUE UNTIL THE FLAP IS SET AND THE ENGINE HAS SPOOLED (1.5 s at the power's top). The roll's
        // clock waits with it (the rejects' filters judge the run, not the brakes). Applied after the roll's c.brake = 0 below. (P1.C's
        // short-field hold stood above this and was overwritten there, so it never held: taken out 28 Dec on A0's word - dead code misleads)
        let stolHold = false;
        if (ap.dep && ap.dep.mode === 'stol' && V < 1.5 && rollAirT === 0 && stolSpool >= 0) {
          const pTop = thrRoll >= Math.min(0.98, (V < (A.VTailUp ?? 0) ? GP.cap : 1) - 0.02);
          stolSpool = pTop ? stolSpool + dt : 0;
          stolHold = !pTop || stolSpool < 1.5 || Math.abs(c.flap - fTOd) > 0.02;
          if (stolHold) phaseT = 0; else stolSpool = -1;   // released once, for good
        }
        // G396.2: ON THE WATER, FULL BACK STICK THROUGH THE HUMP AND OFF THE
        // STEP. The attitude servo asks for the lift-off pitch and its gains
        // (an air loop) reach 0.38 of stick, which a planing float ignores:
        // the card rode the step nose-low to a 145 km/h lift-off (Vs 66).
        // A seaplane pilot holds the stick back from the hump until the hull
        // lets go; the servo eases it from there. Measured: 102 km/h.
        // G396.4: THE STICK ON THE WATER, in three parts. Through the hump and
        // onto the step the elevator is NEUTRAL — never forward: the
        // taildragger's tail-up law pushed 0.15-0.21 of forward stick on the
        // single 582, the hull planed nose-low at 14 m/s and porpoised to
        // 33 deg (a real float's lower trim limit); and never back either,
        // which buried the sterns and sank it back into the hump. From ON
        // THE STEP, at Vr (0.8 Vr ballooned the single 582 to 31 deg at 14 m/s and it fell back), the stick comes all the way back to unstick.
        // G451.2: ...at 1.12 Vr, not Vr. Vr is 0.99 Vs (GEN_VRATIO): a hull
        // that ventilates its step (G451.1) leaves the water on its own
        // around Vs, and a full pull there skipped the ultralight off at
        // 15 m/s in a 5 m/s crosswind, ballooned it, dropped it back crabbed
        // at 12.5 m/s and water-looped it 140 deg. Pulled at 1.12 Vr it
        // touches once and climbs away (max swing 21 deg).
        // G2470 (JODEL-PITCH): ...AND IT LEADS THE NOSE. The full stick was a FLOOR held whatever the nose did until the
        // hull let go - so the elevator sat at 0.70 the instant the floats unstuck and the aeroplane over-rotated. On the
        // sea lane (world +z) the Munk body couple's old arm was the rings' VERTICAL offset, ~10x the true couple once
        // pitched up on the step: that fictitious nose-up couple unstuck the Wipline C172 at 27.7 m/s, 0.1 under the
        // 1.12 Vr where this pull arms, and it never met the full stick. With the true couple it reaches 1.12 Vr wet,
        // took the step to 0.69 in 0.4 s and pitched 20.1 deg/s (GATE TAKEOFF's 12). A seaplane pilot eases the back
        // pressure as the nose comes up to the lift-off attitude: the pull is full while the attitude, LED by its rate
        // (WATER_LEAD s), is short of the lift-off attitude, and eases to nothing over its last WATER_BAND - the
        // attitude servo (the rotation's integrator) holds it from there. 10.2 deg/s, 28.4 m/s (1.16 Vs); a hull that
        // never reaches the attitude (the twin's) keeps the full stick as before
        // G3444 (HYDRO-TRIM, the user's ruling 25 Oct): ...AND THROUGH THE HUMP THE STICK IS BACK, as the floatplane
        // supplement and FAA-H-8083-23 fly it: full power, the stick back to raise the bow and keep the spray off the
        // propeller, and once the nose stops rising (the hull on its hump) eased to the planing attitude. G396.4's
        // "never back" was a cure for the H0 wake, under which a raised bow dried the afterbody and nothing held it
        // (the sterns "buried" because the trim ran away); with the measured wake (32_hydro G3440) the afterbody holds
        // the bow, and the neutral stick left the float Cessna at 5.4 deg through its hump (DMGPLOUGH's floor 6, the tank
        // band 8-12) where the stick back gives 8.5-9. The pull (deHump, 0.45: GATE FLOATS' and the G3390 rig's) holds from
        // the throttle-up until the pitch has come off its peak (from 3 m/s) by half a degree, the hump's resistance has
        // fallen away (humpPast), or half of Vr; then it eases to neutral over humpEaseS (2 s) and stays off for the run
        if (sim.hydro && onG > 0) {
          if (humpBack) {
            // (the peak is the hump's: tracked from 3 m/s - the throttle's ramp bobs the bow 2 deg at the start)
            if (V > 3) humpThPk = humpThPk == null ? th : Math.max(humpThPk, th);
            if ((humpThPk != null && th < humpThPk - 0.5 * Math.PI / 180) || humpPast || V > 0.5 * vr) humpBack = false;
          } else humpEase = Math.min(1, humpEase + dt / (A.humpEaseS ?? 2));
          const deHump = (A.deHump ?? 0.45) * (1 - humpEase);
          SV.deFloor = V > (A.vWaterStick ?? 1.12) * vr ? Math.max(0.02, waterPull(A.thRotate ?? A.liftoffTh)) : Math.max(0.02, deHump);
        }
        c.brake = stolHold ? A.brakeMax : 0;
        // LIFTOFF-HOLD (the user via A0: "a plane that flies itself off before the chosen speed isn't pushed down; it's let go and
        // climbs"): off the wheels for half a second over the stall in the flap as set is a lift-off too, whatever the plan's speed
        rollAirT = onG === 0 ? rollAirT + dt : 0;
        const selfOff = !LIFTOFF_OLD && !sim.hydro && rollAirT > 0.5 && V > climbKit(1).Vs;
        if (onG === 0 && (V > vr || selfOff)) {
          go('LIFTOFF'); thLift0 = th; SV.IthMaxT = 0.15; SV.IthGain = null;
          // G2125 PILOT-PROFILE: THE PULL COMES OFF AS THE WHEELS LEAVE. A taildragger rotates against its tailwheel (the
          // Jodel's deck is 9.6 deg, its rotation target 13.1): the pitch integrator wound to the ground's 0.30 and, the
          // wheels gone, the nose went on to 23 deg and the speed to 16.7 m/s (0.89 Vs, alpha 15 deg) - the user's "it will
          // try and climb so hard that it will almost stall". On land the integrator is the air's at once (the water's and
          // the high thrust line's lift-offs keep their own, G396 / G435). Clamped to the air's 0.15 it still held the
          // Jodel's nose at 13 deg against a 1.5 deg command (P 0.68 x 12 deg of error = the 0.15 it was cancelling):
          // the climb trims at -0.03 of elevator, the 0.15 was the tailwheel's - the wound part is let go
          // (a TAILDRAGGER's: a tricycle's rotation integrator is what holds its nose up through the lift-off - let go,
          // the C172 archetype's nose fell from 11 deg to the nosewheel and the take-off was rejected)
          if (!sim.hydro && !highThrust && !trike) { SV.IthMax = 0.15; SV.Ith = Math.min(SV.Ith, 0); }
        }
        break;
      }

      case 'ABORT': {
        SV.IthMaxT = 0.15; SV.IthGain = null;
        // PILOT-REDS (the Pilot coordinator's order, 22 Dec): A REJECTED TAILDRAGGER IS NOT PULLED WHERE ITS WING CAN STILL FLY IT.
        // The back stick's test was the landing roll's tail pin, VTailDown - 99 on every flapped taildragger (62_gen_aero: the
        // PA-18's cure, the tail pinned from the touch of a 1.1 Vs arrival) - so a rejected take-off held 0.35 back at ANY speed:
        // the twin-boom pusher on its inverted-V tip wheels (TAILWHEEL I 'down & out') rejected at 40.9 m/s, the throttle
        // closed took the thrust line's nose-down couple away, the 0.35 rotated it into a 42 m zoom, the stall and an 18 m/s
        // impact. The roll-out's own bound (G381: the stick back only under 1.15 VRot - "full back stick at 1.35 Vs lifted the
        // cub off for six seconds"): over it the stick is slightly forward and the wheels stay down; under it, as before
        engage('RWY', 'DE', 'SET', { thr: 0, de: trike ? 0.15 : (V > (A.VTailDown ?? A.VTailUp) || V > 1.15 * (A.VRot || 18) ? -0.05 : 0.35) });
        brakeRamp = Math.min(brakeRamp + A.brakeRampRate * dt, A.brakeMax);
        c.brake = brakeRamp * Math.min(1, Math.max(0, (Vg - A.VBrakeRelease) / 2.0));
        const left = runwayLeft();
        setStatus('rejected: braking on the strip', [
          cond('ground speed', Vg, A.VStop, Vg < A.VStop, 'm/s'),
          cond('runway left', Math.round(left), 0, left > 0, 'm')]);
        if (Vg < A.VStop || phaseT > 90) {
          ap.report.outcome = ap.report.outcome || 'rejected-takeoff';
          if (abortV0 != null) ap.report.abort = {
            V0: Math.round(abortV0 * 10) / 10, run: Math.round(Math.abs(sAl - abortS0)),
            left: Math.round(left), onStrip: left > 0 && Math.abs(sCr) < (ap.route.from.wid || 30) / 2 };
          go('STOPPED');
        }
        break;
      }

      case 'LIFTOFF': {
        // G208.3: above the screen height the lift-off attitude is capped by
        // CLIMB's speed-seeking law, so a slow climber lowers its nose for
        // VClimb instead of climbing for ever 0.5 m/s under VClimbMin (the
        // default garage build did exactly that; see 41_test_pilot.js)
        let thT = Math.min(thLift0 + (A.liftoffRamp ?? 9) * phaseT, A.liftoffTh);
        // G396.2: a seaplane's lift-off is TRIMMED, not held — the thrust line
        // over the CG asks ~0.5 of stick to hold the attitude at 27 m/s, the
        // integrator's 0.15 could not, the nose fell, the floats touched
        // again and it skimmed the step to 145 km/h. The water's own
        // integrator ceiling and gain, until CLIMB.
        // G396.3: ON THE WATER THE HEIGHT IS OVER THE WATER. P0.8's aglG
        // reads the terrain under the CG and the SEA lane's floor runs 15 to
        // 95 m deep along it: a seaplane on the step read 10 m "up" and this
        // phase handed over to CLIMB with the floats wet (the card skimmed to
        // 135 km/h). The sea is the flat datum `agl` was built on.
        const aglL = sim.hydro ? agl : aglG;
        // G435: ...and a HIGH THRUST LINE on land asks the same stick (THRUST_ARM above)
        if ((sim.hydro || highThrust) && aglL < 2 * A.hSafe) { SV.IthMaxT = A.liftoffIWater ?? 0.35; SV.IthGain = A.rotateI ?? 0.8; }
        // G396.4: THE HOLD-OFF ON THE WATER. LIFTOFF eased the stick to the
        // servo's 0.22 the moment the hull let go, the floats touched again
        // and the card skimmed the step 2 s to 115 km/h where full stick
        // unsticks it at 96: the stick stays back while a float is still
        // wet, and the servo takes over once the aeroplane is clear.
        if (sim.hydro && onG > 0) SV.deFloor = Math.max(0.02, waterPull(A.liftoffTh));
        if (aglL > A.hSafe || (ap.dep && ap.dep.technique === 'soft'))   // P1.C soft: the attitude for speed from the first metre — level in ground effect until Vy
          thT = Math.min(thT, clamp(A.climbThBase + A.climbThGain * (V - ap.VClimb), 0.02, A.thMax));
        engage('LOC', 'PITCH', 'FULL', { pitch: thT, bank: 0.15 });
        // G2125 PILOT-PROFILE: ON LAND THE CLIMB IS FLOWN ON SPEED, NOT ON AN ATTITUDE. Off the wheels near Vr (0.99 Vs)
        // the aeroplane is held LEVEL in ground effect (the height it has + 1 m, the speed on the full throttle) until it
        // reaches the floor (1.3 Vs in the take-off flap), then climbs at Vy - Vx while the climb-out corridor's tops
        // (sampled once: the terrain, the trees, the houses) stand above it - with the pitch whatever holds that speed,
        // capped at a full-power climb's attitude at the floor speed, and never nose-up under the floor (TECS vFloor).
        // The water's and the high thrust line's lift-offs keep the attitude law above (G396, G435)
        if (!sim.hydro && !highThrust) {
          const K0 = climbKit();
          // PILOT-UNIFY (the user, 13 Nov: the Jodel must take off from Jumbo Mine): THE VALLEY DEPARTURE. Past Jumbo Mine's far end
          // the ground on the runway line rises 24 m at 300 m, 98 at 400, 139 at 500 (a mountain); 20-40 deg off it falls into a
          // valley. The Jodel lifted off 52 m before the end, ran on level in ground effect to Vx (10 s, 230 m) and met the
          // slope at 12 m (capsized); the CLIMB's terrain turn waits for hSafe + 10 (27 m), never reached. A pilot leaving a
          // strip toward rising ground turns into the valley as soon as the wing allows: off the wheels, if the straight
          // climb-out asks more than the go-around gradient (gammaGA, 15 m clear over 1.5 km), the smallest turn off the line
          // (15, 30, 45 deg, either side) whose way the climb makes - else the way that asks least - is flown, at Vx from
          // the floor speed (no level run-up), the bank 0.05 rad + 0.04 a metre up to 0.26 (15 deg); CLIMB holds it (below).
          // Only when the straight way out is too steep for the aeroplane: every other departure is the old one to the bit.
          // THE GROUND, NOT THE TREES: read with the canopy, the trees just past HOME's end (150 m on, 15 m clear, from the
          // lift-off's 2 m) asked more than the C172's 8 % and turned it off the line into an en-route join (GATE PLAN 3) -
          // the Vx climb (depNeed) clears trees; a valley is the TERRAIN's: the ground alone, 15 m clear, every 150 m to 750 m.
          // AND THE NEAR GROUND ONLY: HOME's rise 1-1.5 km out (10 % from the lift-off, the C172's 7) is CLIMB's terrain turn's,
          // from hSafe + 10 (~340 m of an 8 % climb) - the valley departure is for ground nearer than that turn can be flown
          const gTerr = (dx, dz) => { let g = -1; for (let k = 1; k <= 5; k++) { const d = 150 * k; g = Math.max(g, (groundH(cg[0] + dx * d, cg[2] + dz * d) + 15 - cg[1]) / d); } return g; };
          // (NO WORLD, NO VALLEY: a pilot made without a world - tools/test_stress.js, GATE STRESS - reads no ground here and departs as before)
          if (!ap.valleyChecked && onG === 0 && world && typeof world.terrainH === 'function') {
            ap.valleyChecked = true;
            const tdV = [F.ux * ap.dirX, F.uz * ap.dirX], gG = gammaGA();
            const n0 = gTerr(tdV[0], tdV[1]);
            // (CLEARLY BEYOND THE CLIMB: 1.5 x the sheet's full climb gradient, gG / 0.8 - HOME's 10 % from the lift-off is a climb the C172
            //  makes on Vx and CLIMB's turn, Jumbo Mine's mountain way 27 % is not)
            if (n0 > 1.5 * gG / 0.8) {
              let best = null;
              for (const deg of [15, -15, 30, -30, 45, -45]) {
                const r = deg * Math.PI / 180, dx = tdV[0] * CORE_MATH.cos(r) - tdV[1] * CORE_MATH.sin(r), dz = tdV[0] * CORE_MATH.sin(r) + tdV[1] * CORE_MATH.cos(r);
                const n = gTerr(dx, dz);
                if (!best || (best.n > gG && n < best.n) || (best.n <= gG && n <= gG && Math.abs(deg) === Math.abs(best.deg) && n < best.n)) best = { deg, n, h: Math.atan2(dz, dx) };
              }
              if (best && best.n < n0) {
                ap.valleyHdg = best.h;
                say('valley-departure', 'the ground ahead asks ' + Math.round(n0 * 100) + ' % (the climb makes ' + Math.round(gG * 100) + ') - turning ' + Math.abs(best.deg) + ' deg off the runway line into the lower ground (' + Math.round(best.n * 100) + ' %) off the wheels');
              }
            }
          }
          const valley = ap.valleyHdg != null;
          const vBank = clamp(0.05 + 0.04 * aglL, 0.05, 0.26);
          // TAKEOFF-SCREEN (A0 + FLAGSHIP 22 Nov, L40J: GATE TAKEOFF's C172 to 15 m in 794 m against the POH's 514): THE 15 M SCREEN
          // IS CLIMBED AT Vx, AS THE HANDBOOK FLIES IT. The run-up accelerated to Vy + 0.5 at 2 m (the C172 refit 28.3 -> 36.8 m/s,
          // 12 s and 400 m in ground effect at 0.6 m/s2: Vs 25.7, Clb -0.075, the stab chord 0.87) and only then climbed. The C172S
          // POH's take-off distances fly Vr 51 KIAS and 56 KIAS to the 50 ft screen with 10 deg of flap - 1.2 Vs in that flap - and
          // Vy above it. So under the screen (this phase: CLIMB takes over at hSafe) every land departure's run-up is to Vx, and
          // the floor is 1.2 Vs in the flap as set (TO_SCREEN_K; Vx is still 7 % over it and never under the sheet's own Vx).
          // CLIMB keeps the 1.3 Vs floor and Vy, so the speed is gained once the screen is cleared. Measured (pilot_one_trace,
          // L40J base): the C172 refit 794 -> 674 m (band 308-720), the Cub 300 -> 284, the Jodel 539 -> 431, the lift-offs as before.
          // The valley departure keeps its own floor (its turn is flown at it).
          // TAKEOFF-SCREEN-2 (A0 23 Nov, L40J's GATE PROFILE: the climb from 15 m never under 1.3 Vs in the flap flown - the Jodel
          // 1.28, the C172 1.23 once its flap came up): the screen's speeds are the RUN-UP's only. From the climb's start
          // (toAccelDone) the 1.3 Vs kit is flown again, so the speed is built over the climb to the screen, not after it
          const K = (valley || toAccelDone) ? K0 : Object.assign({}, K0, (({ Vfloor, Vx }) => ({ Vfloor, Vx }))(climbKit(TO_SCREEN_K)));
          const Vt = valley ? K.Vfloor : K.Vx;   // STOL-PILOT: a STOL departure accelerates to Vx only
          // (to the climb speed itself: the ground effect is where the speed is cheap - and where a rotation from 4 to 16
          // deg at the floor speed sent the Jodel back under it)
          const obstTO = Vt === K.Vx && K.Vx < K.Vy;
          if (!LIFTOFF_OLD) {
            // LIFTOFF-HOLD (the user via A0, 28 Dec: "it holds the stick and climbs, and that's about it ... the ground-effect run-up goes
            // out altogether"): OFF THE WHEELS THE ATTITUDE IT LIFTED OFF WITH IS HELD, on full power, to hSafe (CLIMB's speed law from
            // there). A tail wheel's lift-off attitude can stand over a full-power climb's at the floor speed: held at that cap (K.cap,
            // the climb kit's; eased down at 2 deg/s). The physics' only exception: under 1.05 Vs in the flap as set (back over it at
            // 1.10) the nose comes down to the level attitude at this speed (tAlphaAt), never under it - a level stretch, no descent
            toAccelDone = true;
            const KS = climbKit(1);
            liftSlow = V < (liftSlow ? 1.10 : 1.05) * KS.Vs;
            // LIFTOFF-CLIMB (GATE LIFTOFF, liftoff-5's cloud round: held at its LIFT-OFF attitude the C172 took 1100 m to 15 m at w9, the DC-3
            // 1060 at w14 - the attitude it left the ground at is the one that flies level there, so the power went to the speed and the climb
            // came late, low over the ground: the user's 'hovering 1 or 2 metres' again): THE PILOT RAISES THE NOSE TO THE CLIMB ATTITUDE. The
            // trim attitude at the climb speed (Vy; Vx in the short-field take-off) plus the climb's own path angle (the sheet's gradient),
            // never under the lift-off attitude, never over the kit's cap; reached at the slew below (2 deg/s). Held there at full power the
            // aeroplane settles at that speed, climbing - "it holds the stick and climbs"
            const SH_C = sheetOf(), gC = SH_C && SH_C.gammaClimb > 0 ? SH_C.gammaClimb : 0.08;
            const vC = (ap.dep && ap.dep.mode === 'stol') ? K0.Vx : K0.Vy;
            const thHold = Math.min(K0.cap, Math.max(thLift0, tAlphaAt(vC) + Math.atan(gC)));
            const tgtL = liftSlow ? Math.min(thHold, tAlphaAt(V)) : thHold;
            if (liftTh == null) liftTh = th;
            liftTh += clamp(tgtL - liftTh, -0.035 * dt, 0.035 * dt);
            engage(valley ? 'HDG' : 'LOC', 'PITCH', 'FULL', { pitch: liftTh, bank: valley ? vBank : 0.15, ...(valley ? { hdg: ap.valleyHdg } : {}) });
          } else {
          if (!toAccelDone && (V >= (obstTO ? Vt : Vt + 0.5) || aglL > A.hSafe)) {
            toAccelDone = true;
            // (the level run in ground effect wound the servo's integrator to ITS trim, +0.10 of up elevator on the Jodel;
            // out of the ground effect that is a nose-up kick - the climb finds its own trim from none)
            SV.Ith = Math.min(SV.Ith, 0);
          }
          if (!toAccelDone) {
            // THE RUN-UP: TECS on a height - 2 m over the lift-off point, level to the floor speed (rising 0.25 m/s with
            // obstacles ahead: the Cub out of Jumbo Mine crossed the mine's houses under 30 m), then rising at 0.5 of the
            // sheet's climb rate (0.6 with obstacles), blended in over the first 1 m/s above the floor - the speed on
            // the full throttle; the nose lowered off the lift-off attitude at 2 deg/s at most, and only from 1.5 m up (the
            // trim fit under-reads the attitude near Vs: lowered at once the C172 archetype's nosewheel came back to the
            // strip). Flown on a vertical speed instead (the VS servo) the Jodel's soft outer loop let it out of the ground
            // effect at 2.6 m/s and 1.22 Vs; a height that followed the climb let the Cub out at 1.23 Vs
            const rampV = (obstTO ? 0.25 : 0) + Math.max(0, (obstTO ? 0.6 : 0.5) * tClimbMax - (obstTO ? 0.25 : 0)) * clamp(V - K.Vfloor, 0, 1);
            toHoldH = toHoldH == null ? cg[1] + 2.0 : toHoldH + rampV * dt;
            if (aglG >= 1.5) toLowT += dt;
            engage(valley ? 'HDG' : 'LOC', 'TECS', 'TECS', { alt: toHoldH, vs: null, gs: null, vsUp: 0.6 + rampV, vsDn: -0.4, ias: Vt, wK: 0, vFloor: null, toCap: K.cap, thrFull: true,
                                            thMin: Math.min(K.cap, thLift0) - 0.035 * toLowT, flc: null, bank: valley ? vBank : 0.15, ...(valley ? { hdg: ap.valleyHdg } : {}) });
          } else engage(valley ? 'HDG' : 'LOC', 'TECS', 'TECS', { vs: tClimbMax, alt: null, gs: null, vsUp: null, vsDn: null, ias: valley ? Math.max(K.Vx, K.Vfloor) : Vt, wK: null, vFloor: K.Vfloor, toCap: K.cap, thrFull: null, thMin: null, thMax: null, flc: true, bank: valley ? vBank : 0.15, ...(valley ? { hdg: ap.valleyHdg } : {}) });
          }   // (LIFTOFF_OLD)
          ap.climbKit = K;
        }
        flapTgt = fTOd;
        const left = runwayLeft();
        setStatus('climbing out of ground effect', [
          cond('height', aglG, A.hSafe, aglG > A.hSafe, 'm'),
          cond('airspeed', V, A.VClimbMin, V > A.VClimbMin, 'm/s')]);
        // THE PUT-DOWN, and V1. A hover in ground effect goes back on the
        // wheels after 25 s (the HOVER fixture) — or at once, while a stop on
        // the strip is STILL POSSIBLE, when it is not climbing and the strip
        // is running out. Past the point of stopping the aeroplane is
        // COMMITTED to the climb, the way a real one is past V1: measured in
        // the game on a marginal build (a 53 s roll to Vr, airborne with
        // 150 m left), the old rule dropped it three seconds after lift-off
        // into the last of the grass, which is the worse of the two ends.
        // (G2125: on land an aeroplane at its floor speed, or still accelerating to it, is not stuck: the climb law has it -
        // the rule dropped the C172 archetype from 10 m at 5.9 m/s when its climb began with a sink)
        const lowStuck = aglL < A.hSafe * 0.6 && !(!sim.hydro && !highThrust && ap.climbKit && (accF > 0.2 || V >= ap.climbKit.Vfloor));
        const canStop = left > stopDist(V) + 40;
        // G2450: PILOT-PROFILE's level run in ground effect (toAccelDone false: held 2 m over the lift-off point until the
        // climb speed) is not climbing BY DESIGN - read as stuck, it put the Cub back down off Tamgas Hill 3 s after the
        // lift-off ('still at 9.6 m with 334 m left', the land tour's second leg). There, stuck is also the speed not building
        const levelRun = !toAccelDone && accF > 0.15;
        if ((phaseT > 25 && lowStuck) || (lowStuck && vsSlow < 0.3 && !levelRun && canStop && left - stopDist(V) < 160 && phaseT > 3)) {
          say('wont-climb', 'airborne ' + Math.round(phaseT) + ' s and still at ' + agl.toFixed(1) +
              ' m with ' + Math.round(left) + ' m of strip left — cannot climb out, putting it back down');
          go('PUTDOWN');
          break;
        }
        if (lowStuck && !canStop && !committedTO) {
          committedTO = true;
          say('committed-takeoff', 'airborne with ' + Math.round(left) + ' m of strip left, past the point of stopping — continuing');
        }
        // ...and clearly away (twice the screen height) goes to CLIMB whatever
        // its speed — CLIMB's law finishes the acceleration (G208.3)
        if (aglL > A.hSafe && (V > A.VClimbMin || aglL > 2 * A.hSafe)) {
          go('CLIMB'); climbMode = true; ceilT = 0;
          // G396.2: the water's integrator stays on the water (left in, it
          // hunted the whole circuit: 240 s on final, never down). WATER
          // ONLY: a tricycle's rotation integrator (G250) rides into CLIMB
          // and its approach is tuned with it — reset there, the trike went
          // around "high on the slope" and never landed (GATE PILOT).
          if (sim.hydro || highThrust) { SV.IthMaxT = 0.15; SV.IthGain = null; }
        }
        break;
      }

      case 'PUTDOWN':
        engage('LOC', 'PITCH', 'IDLE', { pitch: Math.min(th + 0.02, A.flareThMax ?? A.thMax), bank: 0.10, idle: 0 });
        setStatus('putting it back on the wheels', [cond('wheels down', onG, 1, onG > 0, '')]);
        if (onG > 0 || phaseT > 30) {
          ap.report.outcome = ap.report.outcome || 'rejected-takeoff';
          abortV0 = V; abortS0 = sAl;
          go('ABORT');
        }
        break;

      case 'CLIMB': {
        // straight ahead on the runway heading; the circuit turns at hTurn,
        // a cross-country climbs to its cruise height first (W10 rule 3)
        // G381: a CRUISE CLIMB once clear of the screen height — Vy plus a
        // tenth, the nose a little lower — instead of the best-rate attitude
        // held all the way to the circuit (the user: "it climbs like at max
        // speed"); the flaps come up at the same height
        // P1.C (C.3): Vx — the sheet's best angle — while the ground within
        // 1.5 km along the climb-out (canopy included, 15 m clear) stands
        // above the aeroplane; Vy / the cruise-climb once it is below
        const climbDir0 = ap.valleyHdg != null ? [CORE_MATH.cos(ap.valleyHdg), CORE_MATH.sin(ap.valleyHdg)] : [F.ux * ap.dirX, F.uz * ap.dirX];
        // G2125 PILOT-PROFILE: what stands ahead is the climb-out corridor's (the trees and the houses too, sampled once
        // a departure - depNeed), Vx is never under the floor (the sheet's 0.87 Vy is 1.2 Vs), the floor and the
        // attitude cap ride the climb (TECS vFloor / toCap); on the water and with a high thrust line, as before
        const landTO = !sim.hydro && !highThrust;
        const K = landTO ? climbKit() : null;
        // STOL-PILOT: a STOL departure climbs at Vx to the 15 m (50 ft) screen whatever stands ahead (the short-field
        // take-off's obstacle climb, FAA-H-8083-3), then as before
        const obstAhead = !!(sheetOf() && sheetOf().Vx) && ((landTO && ap.valleyHdg == null ? depNeed(15, 1500) > 0 : gradAhead(cg[0], cg[2], climbDir0[0], climbDir0[1], 1500, cg[1], 15) > 0)
                          || (!!(ap.dep && ap.dep.stol) && agl < 15));
        const VxF = K ? K.Vx : sheetOf() && sheetOf().Vx;
        if (obstAhead !== vxHeld) { vxHeld = obstAhead; if (obstAhead && !vxSaid) { vxSaid = true; say('vx-climb', 'ground ahead above the aeroplane — climbing at Vx ' + VxF.toFixed(1) + ' m/s until clear'); } }
        const iasC = obstAhead ? VxF : agl > 2 * A.hSafe ? Math.min(ap.VCruise, ap.VClimb * (A.climbCruiseK ?? 1.10)) : ap.VClimb;
        // LIFTOFF-HOLD (A0 28 Dec, the C172 at w9 and Pacific: "at ~50 m the climb stops for 5-6 s ... it levels off to speed up"; the
        // user: "speed comes from power and a shallow steady climb"): ON A LAND TAKE-OFF'S CLIMB THE FLIGHT PATH NEVER FLATTENS - never
        // a sink under 15 m (over 1.05 Vs), and over it at least half the sheet's climb rate once the floor speed is in hand (tecs flc
        // vsMin), to the crosswind turn's height
        const vsMinC = (!LIFTOFF_OLD && landTO && K) ? 0.5 * tClimbMax : null;
        engage(ap.valleyHdg != null ? 'HDG' : 'LOC', 'TECS', 'TECS', { vs: tClimbMax, alt: null, gs: null, vsUp: null, vsDn: null, ias: K ? Math.max(iasC, K.Vfloor) : iasC, bank: ap.valleyHdg != null ? Math.min(bankLim, 0.35) : bankLim,
                                        ...(ap.valleyHdg != null ? { hdg: ap.valleyHdg } : {}), vFloor: K ? K.Vfloor : null, toCap: K ? K.cap : null, wK: null, thMax: null, flc: K ? true : null,
                                        vsMin: vsMinC, vS: K ? K.Vs : null });   // P0.5: full climb = the sheet's climbMax
        // G3332 LEVEL-OFF: THE CAPTURE STARTS WHERE THE HEIGHT LAW ASKS THE CLIMB ALREADY FLOWN. The climb above flies the
        // sheet's climbMax to hCruise - 8 (the cross-country's hand-over), where TECS's height law (0.2 /s) asked 1.6 m/s of
        // the 7.6 flown: the metal Cessna ballooned 15.7 m past the plan on HOME -> w3 (APSMOOTH, 21 Oct; the circuit's
        // CROSSWIND, on the height law from the ground up, captures within 1.3 m). Inside 5 s of the climb under the cruise
        // height the climb is flown on the height law itself (vsUp the same climbMax), at the climb's speed: the vertical
        // speed asked is the one flown at the zone's edge and the capture is the law's own exponential; the ground
        // (obstAhead, the Vx climb) keeps the full climb. LATCHED: on the exponential the gap stays 5 s of the climb, so the
        // zone is held until the gap opens 30 m past it (a new climb from below)
        const capH = ap.refAlt + ap.hCruise, capE = capH - cg[1];
        // NOT ON FLOATS (22 Oct, TOUR): the float Cessna's return to SEA lands at 31-34 m/s, skips and ends on a known prop-strike
        // (G3079's KNOWN); any change to its climb out of mk_sea moves that landing (with this: a ground-loop, capsized at 16 m/s).
        // Its climb stays master's until the float landing is fixed (the user's float-fix choice); the land aeroplanes get the capture
        lvCap = !sim.hydro && !obstAhead && agl > 2 * A.hSafe && (lvCap ? capE < 5 * Math.max(vcg[1], 0) + 30 : vcg[1] > 0.5 && capE < 5 * vcg[1]);
        if (lvCap)
          engage('LOC', 'TECS', 'TECS', { alt: capH, vs: null, gs: null, vsUp: null, vsDn: null, ias: K ? Math.max(iasC, K.Vfloor) : iasC, bank: bankLim,
                                          vFloor: K ? K.Vfloor : null, toCap: K ? K.cap : null, wK: null, thMax: null, flc: null });
        if (K) ap.climbKit = K;
        // LIFTOFF-HOLD / STOL-TO: THE FLAPS COME UP AS THE SPEED ALLOWS, never all at once (the C172's flap to 0 at 2 hSafe with the cruise
        // climb's +10 % of speed in the same instant levelled it 5-6 s at 50 m): from the height (a STOL take-off's from the 15 m screen,
        // the user's "decrease the flaps quickly once the altitude is sufficient"; else 2 hSafe as before) the flap is the least that keeps
        // the speed flown over 1.3 Vs in it (the sheet's clean and landing stalls, interpolated - climbSpeeds' own law), never let down again
        if (!LIFTOFF_OLD && landTO && FS && SH && SH.Vs > 0) {
          const fUpH = ap.dep && ap.dep.stol ? 15 : 2 * A.hSafe, Vs1 = SH.Vs, Vs0 = SH.Vs0 || Vs1, ldgF = FS.ldg ?? 1;
          const fNeed = Vs0 < Vs1 ? clamp((Vs1 - V / 1.3) * ldgF / (Vs1 - Vs0), 0, 1) : 0;
          if (ap.flapUp == null) ap.flapUp = fTOd;
          if (agl > fUpH) ap.flapUp = Math.min(ap.flapUp, fNeed);
          flapTgt = ap.flapUp;
        } else
        flapTgt = agl > 2 * A.hSafe ? 0 : fTOd;
        // G381: the crosswind turn at 0.6 of the circuit height (was 0.35 —
        // 45 m on the cub, "it turns really low"), never above hCruise - 15
        const routeArmed = !!(ap.drawn && ap.drawn.state === 'armed');   // G2120: the drawn route takes over at the crosswind turn's height
        // PILOT-UNIFY (CANON-C172, GATE TOUR on list:50 13 Nov): A DESTINATION BEHIND THE CLIMB-OUT IS TURNED FOR AT THE
        // CIRCUIT'S HEIGHT. w2 > HOME (HOME 1 km behind the take-off from 773 m down 02/20): the cross-country climb held the
        // runway heading to the cruise height, 4 km away from HOME, over the valley to the ridge, and broke up on it turning
        // back. A To more than 90 deg off the climb-out: the crosswind turn's height, then the route from there
        const toB = ap.route && ap.route.to;
        // (off the track FLOWN - the runway's line on a take-off; a climb re-engaged in the air (GATE GLIDE's starts) flies
        //  its own: the runway frame there read East Point 'behind' and handed the climb over 16 m low)
        const vhC = Math.hypot(vcg[0], vcg[2]), trkC = vhC > 5 ? [vcg[0] / vhC, vcg[2] / vhC] : climbDir0;
        const behind = !!(ap.xc && toB && ((toB.x - cg[0]) * trkC[0] + (toB.z - cg[2]) * trkC[1]) < 0);
        const hTurn = (ap.xc && !routeArmed && !behind) ? ap.hCruise - 8
                    : Math.min(ap.hCruise - 15, Math.max(A.hSafe + 10, ST.hTurnK * 0.6 * ap.hCruise));
        pubH = ap.refAlt + hTurn; pubN = ap.xc ? 'CRUISE HEIGHT' : 'CROSSWIND TURN'; pubX = null; pubZ = null;
        const stalled = phaseT > 60 && vsSlow < 0.15, marginal = phaseT > 75 && vsSlow < 0.4;
        setStatus(ap.xc ? 'climbing to cruise height on the runway heading' : 'climbing straight ahead to the crosswind turn', [
          cond('height', Math.round(agl), Math.round(hTurn), agl >= hTurn, 'm'),
          cond('airspeed', V, A.VClimbMin, V > A.VClimbMin, 'm/s')]);
        if (stalled || marginal) {
          if (!ceilingSaid) {
            ceilingSaid = true;
            say(stalled ? 'wont-climb' : 'ceiling-accepted',
                (stalled ? 'no climb left (' : 'still climbing ') + vsSlow.toFixed(2) +
                (stalled ? ' m/s) — accepting ' : ' m/s — flying the circuit at ') + Math.round(agl) + ' m');
          }
          ap.hCruise = Math.max(A.hSafe + 10, agl);
        }
        // P1: THE CLIMB TURNS EARLY WHEN THE GROUND AHEAD ASKS MORE THAN
        // THE AEROPLANE CLIMBS (the obstacle-clearance climb, C.3): past
        // the safe height the straight climb-out is given up for the plan
        // — the circuit's crosswind on the scored side, the route's escape
        // heading — the moment the runway-line ground within 1.5 km needs
        // a gradient over 0.8 of the measured climb, 30 m clear (A3's k1 departure
        // climbed into the 8 % hill with 1.5 m to spare at 122 m)
        const climbDirNow = ap.valleyHdg != null ? [CORE_MATH.cos(ap.valleyHdg), CORE_MATH.sin(ap.valleyHdg)] : [F.ux * ap.dirX, F.uz * ap.dirX];
        const terrainTurn = agl > A.hSafe + 10 && gradAhead(cg[0], cg[2], climbDirNow[0], climbDirNow[1], 1500, cg[1], 30) > gammaGA();
        if (terrainTurn && !terrainTurnSaid) { terrainTurnSaid = true; say('terrain-turn', 'the ground ahead climbs faster than the aeroplane — turning at ' + Math.round(agl) + ' m'); }
        // G3321 CABIN-CIRCUIT (the user, 18 Oct: "the circuit should ensure to pass the tight zone before manoeuvring"): a strip
        // whose record draws its climb-out (fly.dep - 27_premises hands it in world metres, its last point the tight zone
        // passed) is climbed out straight on the runway line until the aeroplane is past that point: no crosswind turn, no
        // terrain-turn, no ceiling's early circuit before it. A strip without fly.dep: as before, to the bit
        const depFly = ap.route && ap.route.from && ap.route.from.fly, depE = depFly && depFly.dep && depFly.dep.length ? depFly.dep[depFly.dep.length - 1] : null;
        const tightLeft = depE ? (depE[0] - cg[0]) * climbDirNow[0] + (depE[1] - cg[2]) * climbDirNow[1] : 0;
        if (tightLeft > 0 && !tightSaid) { tightSaid = true; say('tight-zone', 'climbing straight out until past the tight zone, ' + tightLeft.toFixed(0) + ' m ahead'); }
        // (the Cabin Strip's is 3.4 km: an ultralight is at its circuit height long before - it levels there on the line)
        if (tightLeft > 0 && agl >= ap.hCruise - 8) engage('LOC', 'TECS', 'TECS', { alt: ap.refAlt + ap.hCruise, vs: null, gs: null, vsUp: null, vsDn: null, ias: ap.VClimb, bank: bankLim });
        if (tightLeft <= 0 && (agl >= hTurn || stalled || marginal || terrainTurn)) {
          const first = routeArmed ? routeStart() : planFromHere();
          go(first); climbMode = !(stalled || marginal); ceilT = 0;
          if (!climbMode) { SV.thrC = A.thrCruise; SV.thcI = 0.04; }
        }
        break;
      }

      case 'CROSSWIND': case 'DOWNWIND': case 'BASE': case 'ENROUTE': case 'INBOUND': {
        const L = ap.legs && ap.legs[ap.legI];
        if (!L || !L.A) { go(planFromHere()); break; }
        const next = ap.legs[ap.legI + 1];
        const P = ap.plan;
        const r = navLeg(L, L.enroute ? Math.max(lookC, 300) : lookC, L.bowl ? null : next);
        if (L.bowl && Math.hypot(cg[0] - L.bowl.x, cg[2] - L.bowl.z) < 3 * L.bowl.R) r.done = true;   // BOWL-LAND: near the circle, joined from here
        let hTgt;
        if (L.enroute) {
          // cruise at the departure's circuit height (or higher for terrain),
          // descending at ~3 deg onto the destination's circuit height by
          // 800 m before the entry; the climb-out heading is held until
          // within 60 m of the leg height (W10 rule 3)
          const g = legGeom(L);
          const dRem = r.len - r.s;
          const base = ap.altRef + P.hC;
          const cruise = Math.min(base + Math.max(0, dRem - 800) * 0.05,
                                  Math.max(ap.route.from.elev + A.hCruise, base));
          // P0 (PILOT-ROADMAP, found by the matrix): the look-ahead stops at the
          // LEG'S END. It scanned 7.5 km whatever remained, so the cub bound
          // for A3 read the ridge 2 km PAST the strip (292 m) as its floor,
          // arrived over the threshold at 420 m, and went around from 255 m
          // above the slope
          const floor = terrainAhead(cg[0], cg[2], g.ux, g.uz, Math.max(1500, Math.min(7500, dRem))) + (A.hClear ?? 130);
          hTgt = Math.max(cruise, floor);
          // G2125 PILOT-PROFILE: THE PLAN IS FLOWN (the user: "it keeps diving and climbing ... A real flight would
          // probably be scheduled as climbing, target altitude, then descent and approach"). The look-ahead floor
          // above re-read the highest ground in the next 7.5 km every step - a ridge passed, the floor fell and the
          // aeroplane dived for the next one: 21 altitude reversals in 402 s of the metal Cessna's cruise to Jumbo
          // Mine. The leg's profile (vpPlanLeg) is read 5 s ahead (TECS's 0.2 /s height gain: the lead is the
          // gradient's feed-forward); the ground is watched only as the EXCEPTION - 1.5 km ahead along the leg, 2 hSafe
          // (40 m at least) over it, a terrain closer than that raises the target and is said (ap.vpReact counts them)
          if (L.vp) {
            const hP = VPROFILE.at(L.vp, r.s + 5 * Math.max(Vg, 10));
            // PILOT-UNIFY (list:50, w2 > HOME 13 Nov): ...AND ALONG THE TRACK FLOWN while it is over 30 deg off the leg - the
            // turn onto the leg swings ~800 m beside it (41-47 m/s, 0.45 bank): the leg's line read the low ground toward
            // HOME, the turn crossed the ridge, levelled at 268 m over 227 m rising and broke up on it
            const vh_ = Math.hypot(vcg[0], vcg[2]);
            const offLeg = vh_ > 5 && (vcg[0] * g.ux + vcg[2] * g.uz) / vh_ < CORE_MATH.cos(Math.PI / 6);
            const react = Math.max(terrainAhead(cg[0], cg[2], g.ux, g.uz, 1500),
                                   offLeg ? terrainAhead(cg[0], cg[2], vcg[0] / vh_, vcg[2] / vh_, 1500) : -1e9) + Math.max(2 * A.hSafe, 40);
            if (react > hP + 1) {
              if (!vpReact) { vpReact = true; ap.vpReact = (ap.vpReact || 0) + 1; say('terrain-react', 'the ground ahead stands within ' + Math.round(Math.max(2 * A.hSafe, 40)) + ' m of the plan on ' + L.name + ' - climbing to ' + Math.round(react) + ' m (planned ' + Math.round(hP) + ')'); }
              hTgt = react;
            } else { if (react < hP - 20) vpReact = false; hTgt = hP; }
          }
        } else hTgt = legAlt(L);
        pubH = hTgt; pubN = L.name; pubX = L.B[0]; pubZ = L.B[1];
        // P1: THE HOLD IS THE OBSTACLE-CLEARANCE CLIMB (PILOT-ROADMAP C.3):
        // while the ground along the leg asks a gradient the aeroplane
        // cannot make from here (0.8 of its measured climb, 30 m clear) the
        // leg is not flown; the heading held is the ESCAPE — of a fan about
        // the climb-out (every 30 deg over +-90) the one whose ground asks
        // the least (1 % of hysteresis toward the one held), and when none
        // can be made the aeroplane CIRCLES toward it, climbing (the valley
        // departure). The runway model's cone, flown live. Held to the LEG
        // HEIGHT (W10 rule 3) the cub bound for A3 flew 4 km the wrong way
        // for a 448 m ridge floor; released at a fixed height it turned onto
        // the ridge and crossed it by 9 m; held on the climb-out heading it
        // flew A3's k1 departure straight into the hill (aglT 0.5 m)
        let gNeed = -1, holdOut = false;
        // G2125 PILOT-PROFILE: ...AND THE CIRCUIT'S CROSSWIND LEG TOO. A climb-out that turned for the terrain ('terrain-turn')
        // turned onto the circuit's crosswind, wherever that pointed: out of Jumbo Mine's valley the user's Cub turned into
        // the valley side (a 40 % slope) and scraped up it at 1.2 m for 40 s, on train 38 as here. The crosswind leg holds
        // the escape the enroute leg holds, while its ground asks more than the aeroplane climbs (nothing on flat ground)
        // G2450: ...AND PAST THE FIRST 150 s WHEN THE GROUND 1.5 km AHEAD ON THE LEG ASKS IT. The window closed while the
        // Cub left East Point for 02/20 (the circuit's crosswind flown first): the leg then ran up a slope rising 25 %
        // (29 m -> 671 m in 2.5 km) at its 10 % climb, the reactive floor chasing it, into the hillside. A climb the
        // aeroplane cannot make over the next 1.5 km opens the escape (the fan, the climbing turn) whenever it comes
        const g0 = L.enroute && ap.legI === 0 && ap.holdDir && phaseT >= 150 ? legGeom(L) : null;
        const nearSteep = !!g0 && gradAhead(cg[0], cg[2], g0.ux, g0.uz, 1500, cg[1], 30) > gammaGA();
        if ((L.enroute || L.name === 'CROSSWIND') && ap.legI === 0 && ap.holdDir && (phaseT < 150 || nearSteep || holdOutLate)) {
          const g = legGeom(L);
          gNeed = gradAhead(cg[0], cg[2], g.ux, g.uz, Math.max(1500, Math.min(7500, r.len - r.s)), cg[1], 30);
          if (gNeed > gammaGA()) {
            holdOut = true;
            const h0 = Math.atan2(ap.holdDir[2], ap.holdDir[0]);
            let best = null;
            for (let k = -3; k <= 3; k++) {
              const h = h0 + k * Math.PI / 6;
              let gk = gradAhead(cg[0], cg[2], CORE_MATH.cos(h), CORE_MATH.sin(h), 1500, cg[1], 30);
              if (escapeHdg != null && Math.abs(Math.atan2(CORE_MATH.sin(h - escapeHdg), CORE_MATH.cos(h - escapeHdg))) < 0.1) gk -= 0.01;
              if (!best || gk < best.g) best = { h, g: gk };
            }
            escapeHdg = best.h; escapeCircle = best.g > gammaGA();
            if (escapeCircle) {
              // no heading can be made: a climbing turn toward the least bad
              // one — the selected heading stays 50 deg ahead of the track
              const trk = Math.atan2(vcg[2], vcg[0]), toward = Math.atan2(CORE_MATH.sin(best.h - trk), CORE_MATH.cos(best.h - trk));
              escapeHdg = trk + (toward >= 0 ? 0.87 : -0.87);
            }
            ap.escape = { hdg: Math.round(escapeHdg * 57.3), need: Math.round(gNeed * 1000) / 10, best: Math.round(best.g * 1000) / 10, circle: escapeCircle };
          }
        }
        if (!holdOut) { escapeHdg = null; escapeCircle = false; }
        holdOutLate = holdOut && phaseT >= 150;   // G2450: an escape opened late stays open until the gradient is made
        // P1: the climb-out hold carried the aeroplane kilometres from the
        // enroute leg's start (its own take-off position); when the hold
        // ends the leg begins where the aeroplane is, and the path with it
        // — two radii AHEAD along the track, so the turn onto the leg is a
        // corner the path fillets (a leg through the aeroplane's own
        // position, flown the other way, read 308 m of "overshoot" on the
        // turn-back); the path starts at the aeroplane
        if (heldOut && !holdOut && (L.enroute || L.name === 'CROSSWIND') && ap.legI === 0) {
          const tl = Math.hypot(vcg[0], vcg[2]) || 1, Rc2 = 2 * (1.05 * Math.max(V, 8)) ** 2 / (9.81 * Math.tan(bankLim));
          L.A = [cg[0] + vcg[0] / tl * Rc2, cg[2] + vcg[2] / tl * Rc2]; airPath = null; pathFrom = [cg[0], cg[2]]; planLegH(ap.legs);
        }
        heldOut = !!holdOut;
        // P0.6: the path is built once per leg list and followed by L1; the
        // G381 arc + pursuit stay behind `path: false`
        if (!airPath) { airPath = buildAirPath(ap.legs, ap.legs[0] && ap.legs[0].name === 'CROSSWIND' ? [cg[0], cg[2]] : pathFrom); airPathI = 0; pathFrom = null; }
        const onPath = !!airPath && !holdOut;
        // P1.F: THE STRAIGHT-IN SLOWS BEFORE THE FIX. An enroute leg is flown
        // at the cruise; its last 1.5 km at the pattern speed (VTurn, what
        // the base leg flies) so the final begins at a speed the slope can
        // be captured from — the C172 arrived at A0's fix at 51 m/s, zoomed
        // 30 m shedding it to 25 and rode 12 m above the slope (nine
        // machines, one class, in the full run)
        const Vleg = (L.enroute && r.len - r.s < 1500 && ap.legI === ap.legs.length - 2) ? VTurnLeg() : (P3_ && L.enroute && r.len - r.s < 1500) ? VPatLeg() : legSpeed(L);
        altMode(hTgt, Vleg, bankLim, holdOut ? 'HDG' : onPath ? 'PATH' : 'NAV');
        if (holdOut) SEL.hdg = escapeHdg;
        // G1936: on a short field's base the first half of the landing flap
        flapTgt = (ap.shortFld && L.name === 'BASE') ? Math.max(fTO, 0.5 * fLDG) : 0;
        // G3914: in stages (FAA-H-8083-3 ch. 9): the first abeam the aim, half on the base, the rest with the final established (below)
        if (P3_ && L.prof && fLDG <= 0) p3Closed = true;
        if (P3_ && L.prof) flapTgt = fLDG <= 0 ? 0 : L.name === 'BASE' ? Math.max(fTO, 0.5 * fLDG) : (ap.plan && sAl <= ap.plan.sAim) ? Math.max(fTO, 0.25 * fLDG) : 0;
        // the card is judged on the settled downwind (41_test_pilot.js)
        if (cardAcc && ap.phase === 'DOWNWIND' && !climbMode && phaseT > 8) {
          cardAcc.n += dt;
          cardAcc.alt += (cg[1] - ap.altRef) * dt;
          cardAcc.V += V * dt;
          const cd = ap.report.card;
          cd.altFlown = Math.round(cardAcc.alt / cardAcc.n);
          cd.VFlown = Math.round(cardAcc.V / cardAcc.n * 10) / 10;
          if (!cardAcc.saidV && cd.V && phaseT > 25 && V < cd.V * 0.93 && c.thr > 0.97) {
            cardAcc.saidV = true;
            say('cant-hold-speed', 'full throttle holds ' + Math.round(V * 3.6) + ' of the ' + Math.round(cd.V * 3.6) + ' km/h asked');
          }
        }
        // G2450 EAST-POINT-DEPART (ported by G2520 ALTIPORT-ARRIVAL): A FINAL IS NOT BEGUN FROM BELOW IT. The leg that hands
        // over to the final (the straight-in's INBOUND, the circuit's BASE) ending more than 60 m under its planned height
        // - the climb its profile could not fit (44_vprofile's endShort: HOME 31 m > Skyline Altiport 695 m, 8 km; the
        // Jodel's final began 270 m under the strip in the game, 8 Oct, and FINAL's slope-line flare armed 180 m under
        // it) - is not ended: the climb hold (flyClimbHold) takes the rest, and the arrival is planned again from there
        const nextL = ap.legs[ap.legI + 1];
        if (!ap.climbHold && !L.bowl && (r.done || r.rem < 60) && (!nextL || nextL.name === 'FINAL')) {
          const hNeed = ap.altRef + (L.h != null ? L.h : ap.hCruise);
          if (hNeed - cg[1] > 60) {
            // the orbit through the fix (L.B), tangent there to the final's course, on the side whose ground is lower
            const FN = legGeom(nextL && nextL.A && nextL.B ? nextL : L);
            const Rh = Math.max(250, 1.4 * (1.05 * Math.max(ap.VClimb || V, 8)) ** 2 / (9.81 * Math.tan(bankLim)));
            const side = sg => {
              const x = L.B[0] - sg * Rh * FN.uz, z = L.B[1] + sg * Rh * FN.ux;
              let g = -1e9;
              if (world && typeof world.terrainH === 'function') for (let k = 0; k < 16; k++) g = Math.max(g, groundH(x + Rh * CORE_MATH.cos(k * Math.PI / 8), z + Rh * CORE_MATH.sin(k * Math.PI / 8)));
              return { sg, x, z, g };
            };
            const S1 = side(1), S2 = side(-1), O = S1.g <= S2.g ? S1 : S2;
            ap.climbHold = { h: hNeed, t0: ap.t, sg: O.sg, orb: { x: O.x, z: O.z, R: Rh, ix: L.B[0], iz: L.B[1], ux: FN.ux, uz: FN.uz } };
            ap.climbHoldN = (ap.climbHoldN || 0) + 1;
            say('climb-hold', Math.round(hNeed - cg[1]) + ' m under the height the final to ' + (ap.route.to.name || ap.route.to.id) + ' starts from' +
                (L.vpSum && L.vpSum.endShort > 0 ? ' (the climb planned ' + L.vpSum.endShort + ' m short)' : '') + ' - circling here, climbing, before the approach');
          }
        }
        let holdEnd = false;
        if (ap.climbHold) { holdEnd = flyClimbHold(); if (!holdEnd) break; }
        const tLeg = r.len / Math.max(8, legSpeed(L) * 0.8) + 40;
        setStatus(L.enroute ? 'enroute to the pattern entry' : 'flying the ' + L.name.toLowerCase() + ' leg', [
          cond('to the turn', Math.round(r.rem), 0, r.done, 'm'),
          cond('height', Math.round(cg[1] - ap.altRef), Math.round(hTgt - ap.altRef), Math.abs(hTgt - cg[1]) < 12, 'm'),
          cond('off track', Math.round(Math.abs(r.xt)), 50, Math.abs(r.xt) < 50, 'm')]);
        if (r.done || holdEnd || phaseT > 2.5 * tLeg) {
          if (!r.done && !holdEnd) say('leg-timeout', L.name + ' took ' + Math.round(phaseT) + ' s — moving to ' + (next ? next.name : 'FINAL'));
          ap.legI++;
          const N = ap.legs[ap.legI];
          if (!N || N.name === 'FINAL') {
            ap.trackHold = true; ap.dirX = 1;
            slopeCaptured = false; finalT0 = ap.t; SV.thrC = A.thrAppr; deF = SV.aDe;
            stabT = 0; stabVf = null; stabIn = false; stabPk = 0; stabWhy = null; stabAbP = null; stabLowT = 0; stabRegT = 1e9; stabSfP = null;   // G2460: a new final is judged afresh
            finalLevel = null;                    // G381: latched on entry
            go('FINAL');
          } else go(N.name);
        }
        break;
      }

      case 'ROUTE': {
        // G2120 ROUTE-DRAW: THE DRAWN ROUTE (routeStart above). Laterally the legs as the circuit's are flown: the
        // path filleted at each corner's turn radius (the fly-by), L1 on it, a leg passed at navLeg's anticipation;
        // vertically the profile - hA to hB along the leg, read 5 s ahead (into the next leg past the corner)
        // - with a floor of last resort (the ground 600 m ahead + 30 m: a drawn profile under it was flagged red when
        // it was drawn, and is said once if it is ever flown into)
        const D = ap.drawn, L = ap.legs && ap.legs[ap.legI];
        if (!D || D.state !== 'flying' || !L || !L.A || !L.drawn) { go(planFromHere()); break; }
        const next = ap.legs[ap.legI + 1] || null;
        const r = navLeg(L, lookC, next);
        if (!airPath) { airPath = buildAirPath(ap.legs, pathFrom); airPathI = 0; pathFrom = null; }
        // the plan (VPROFILE.at) read 5 s ahead - TECS's 0.2 /s height gain: the lead is the gradient's feed-forward;
        // without a world (no plan) the point's own height
        const lead = 5 * Math.max(o_.Vg ?? Vg, 10);
        let hTgt = D.vp ? VPROFILE.at(D.vp, VPROFILE.legS(D.vp, ap.legI, r.s) + lead) : L.hB;
        // THE GROUND AS THE EXCEPTION (PILOT-PROFILE's own guard, the enroute leg's): 1.5 km ahead along the leg, 2 hSafe
        // (40 m at least) over it - a terrain closer than that raises the target and is said (ap.vpReact counts them)
        const g = legGeom(L);
        const react = terrainAhead(cg[0], cg[2], g.ux, g.uz, 1500) + Math.max(2 * A.hSafe, 40);
        if (react > hTgt + 1) {
          if (!vpReact) { vpReact = true; ap.vpReact = (ap.vpReact || 0) + 1; say('terrain-react', 'the ground ahead stands within ' + Math.round(Math.max(2 * A.hSafe, 40)) + ' m of the plan on ' + L.name + ' - climbing to ' + Math.round(react) + ' m (planned ' + Math.round(hTgt) + ')'); }
          hTgt = react;
        } else if (react < hTgt - 20) vpReact = false;
        const Vleg = routeVleg(L);
        altMode(hTgt, Vleg, bankLim, airPath ? 'PATH' : 'NAV');
        flapTgt = 0;
        pubH = hTgt; pubN = L.name; pubX = L.B[0]; pubZ = L.B[1];
        // the captures: the closest pass at this point and the last (a fly-by passes it after the switch)
        for (let k = Math.max(0, ap.legI - 1); k <= ap.legI; k++) {
          const Lk = ap.legs[k], dk = Math.hypot(Lk.B[0] - cg[0], Lk.B[1] - cg[2]);
          if (dk < D.cap[k].d) { D.cap[k].d = dk; D.cap[k].dh = cg[1] - Lk.hB; D.cap[k].t = ap.t; }
        }
        D.i = ap.legI;
        ap.budget = Math.max(ap.budget, ap.t + 400);
        const tLeg = r.len / Math.max(8, Vleg * 0.8) + 60;
        setStatus('flying the drawn route: ' + L.name + ' of ' + ap.legs.length, [
          cond('to the point', Math.round(r.rem), 0, r.done, 'm'),
          cond('height', Math.round(cg[1]), Math.round(L.hB), Math.abs(L.hB - cg[1]) < 15, 'm'),
          cond('off track', Math.round(Math.abs(r.xt)), 50, Math.abs(r.xt) < 50, 'm')]);
        if (r.done || phaseT > 2.5 * tLeg) {
          if (!r.done) say('leg-timeout', L.name + ' took ' + Math.round(phaseT) + ' s - moving on');
          ap.legI++;
          if (ap.legI >= ap.legs.length) { ap.legI = ap.legs.length - 1; go(routeEnd()); }
          else go('ROUTE');
        }
        break;
      }

      case 'LOITER': {
        // G2120: THE HOLD at the drawn route's end - an orbit through its last point at its altitude, the heading the
        // circle's tangent with the radial error turned in (45 deg at most), until a new To or route moves it
        const D = ap.drawn, Hd = D && D.hold;
        if (!Hd) { go(planFromHere()); break; }
        // (the tangent read 2 s ahead round the circle: the heading law lags a target that turns V/R all the time)
        const rr = Math.hypot(cg[0] - Hd.x, cg[2] - Hd.z) || 1e-9;
        const phA = Math.atan2(cg[2] - Hd.z, cg[0] - Hd.x) + Hd.sg * 2 * Math.max(Vg, 8) / Hd.R;
        const rx = CORE_MATH.cos(phA), rz = CORE_MATH.sin(phA);
        const kR = clamp(3 * (rr - Hd.R) / Hd.R, -1, 1);
        const dx = -rz * Hd.sg - kR * rx, dz = rx * Hd.sg - kR * rz;
        altMode(Hd.h, Math.min(ap.VCruise, Math.max(VTurn, ap.VClimb || 0)), bankLim, 'HDG');
        SEL.hdg = Math.atan2(dz, dx);
        flapTgt = 0;
        pubH = Hd.h; pubN = 'HOLD ' + Hd.name; pubX = Hd.x; pubZ = Hd.z;
        const Lz = ap.legs && ap.legs[ap.legs.length - 1];
        if (Lz && D.cap[Lz.i]) { const dk = Math.hypot(Lz.B[0] - cg[0], Lz.B[1] - cg[2]); if (dk < D.cap[Lz.i].d) { D.cap[Lz.i].d = dk; D.cap[Lz.i].dh = cg[1] - Lz.hB; D.cap[Lz.i].t = ap.t; } }
        ap.budget = Math.max(ap.budget, ap.t + 300);
        setStatus('holding over ' + Hd.name + ' at the route\'s end', [
          cond('height', Math.round(cg[1]), Math.round(Hd.h), Math.abs(Hd.h - cg[1]) < 15, 'm'),
          cond('off the circle', Math.round(Math.abs(rr - Hd.R)), 60, Math.abs(rr - Hd.R) < 60, 'm')]);
        break;
      }

      case 'FINAL': {
        if (ap.climbHold) { flyClimbHold(); break; }   // G2520: the flare guard's climb hold (below)
        if (ap.plan && ap.plan.bowl && !ap.plan.bowl.done) { flyBowl(); break; }   // BOWL-LAND
        // level at the height it has until the slope rises to meet it, then
        // GS on groundspeed feed-forward; flaps go down here; SPD on the
        // throttle at the approach speed
        ap.dirX = 1;
        const d = ap.xAim - sAl;
        const hGS = aimAlt() + Math.max(0, d) * ap.gs;
        const above = cg[1] - hGS;
        // DESCENT D3 (the user via A0, 15 Nov: Rufus's final began hundreds of metres over its slope; "losing altitude fast while
        // remaining as slow as possible is really key"): A FINAL THAT CANNOT LOSE ITS HEIGHT IS CIRCLED DOWN, NOT FLOWN AROUND. Over the
        // slope by more than the rest of the final can take away - half the go-around's height (gaHigh) plus gsExcess (0.06) of a slope
        // more than its own over the distance left to the 600 m gate - the pilot turns a full circle off the centreline, tangent to it
        // here, on the side whose ground is lower (the climb hold's orbit, G2520, flown DOWN: idle, the slow approach speed, the take-off
        // flap), and takes the final up again where the circle meets it, at the slope's height there. The high_final cases (+300 m at the
        // final, flight_script) went round once on every aeroplane before. Not within 700 m of the aim, not three times on one plan,
        // never a circle whose ground comes within 60 m of the height it ends at
        if (P3_ && !BX.on && !(ap.plan && ap.plan.bowl) && (ap.descHoldN || 0) < 3 && d > 700 && above - 0.5 * ST.gaHigh - (A.gsExcess ?? 0.06) * (d - 600) > 0) {
          const vD = 1.1 * ap.VAppr * ST.VapprK;
          const Rh = Math.max(250, 1.4 * vD * vD / (9.81 * Math.tan(bankLim)));
          const P0 = wp(F, sAl, 0), hFix = hGS;
          const side = sg => {
            const x = P0[0] - sg * Rh * F.uz, z = P0[1] + sg * Rh * F.ux;
            let g = -1e9;
            if (world && typeof world.terrainH === 'function') for (let k = 0; k < 16; k++) g = Math.max(g, groundH(x + Rh * CORE_MATH.cos(k * Math.PI / 8), z + Rh * CORE_MATH.sin(k * Math.PI / 8)));
            return { sg, x, z, g };
          };
          const S1 = side(1), S2 = side(-1), O = S1.g <= S2.g ? S1 : S2;
          if (hFix - O.g > 60) {
            ap.climbHold = { down: true, h: hFix, v: vD, t0: ap.t, sg: O.sg, orb: { x: O.x, z: O.z, R: Rh, ix: P0[0], iz: P0[1], ux: F.ux, uz: F.uz } };
            ap.descHoldN = (ap.descHoldN || 0) + 1;
            say('descent-hold', Math.round(above) + ' m over the slope ' + Math.round(d) + ' m from the aim - circling down to ' + Math.round(hFix - ap.altRef) + ' m before the final');
            flyClimbHold(); break;
          }
        }
        // DESCENT: UNDER A CAPPED DRAWN FAF THE SLOPE COMES DOWN TO MEET THE AEROPLANE (G381's own words). Below the slope, the
        // capture made at once flew the slope's law UP to it - the fixed Rufus off Cabin Strip, its FAF kept at 326 m under an
        // 0.10 slope's 524, climbed 55 m on its final. There the latched level is held until the slope is within 4 m; every
        // other final captures as before
        if (!slopeCaptured && above < 4 && !(ap.fafCapped && above < -4)) slopeCaptured = true;
        // G381: THE LEVEL SEGMENT IS LATCHED — its target was min(cg[1],
        // hGS + 10) re-read every tick, so a sag was never corrected (25 m
        // on the cub, then a climb back into the slope). And THE BANK: the
        // base-to-final turn is the arc's (bankLim) until the nose is on the
        // course, then the planned limit while still off the centreline,
        // then the tracking bank of 0.18 — the 10 deg cap alone could not
        // finish a turn planned at 23 and crossed the centreline by 147 m.
        if (finalLevel == null) finalLevel = Math.min(cg[1], hGS + 10);
        { const aim = wp(F, ap.xAim, 0); pubH = (slopeCaptured || (above < 0 && !ap.fafCapped) || above > 4) ? hGS : finalLevel; pubN = 'AIM'; pubX = aim[0]; pubZ = aim[1]; }
        // P0.6: the last fillet (base -> final) is the path's; LOC takes over
        // once the nose is within 11 deg of the runway and 60 m of the line
        const nS = nose[0] * F.ux + nose[1] * F.uz;
        const onPathF = !!airPath && !(nS > CORE_MATH.cos(0.19) && Math.abs(sCr) < 60);
        const bF = onPathF ? bankLim : Math.abs(sCr) > 60 ? Math.min(bankLim, 0.30) : 0.18;
        const latF = onPathF ? 'PATH' : 'LOC';
        const bFs = slipK > 0.02 ? Math.max(bF, 0.35) : bF;   // G1936: the slip's bank holds the track
        // the approach speed is asked from the leg change, through the turn
        // (keeping the base speed through the arc arrived on the slope 6 m/s
        // fast on the Caravan-alike, whose drawn tail cannot hold the nose
        // up at idle — the elevator on its stop, 3 m/s below a 2.2 deg
        // slope, two terrain go-arounds; GATE ARCHETYPES)
        const iasF = ap.VAppr * ST.VapprK;
        // G2500 (CESSNA-VREF): a final after a go-around starts at the speed the elevator was found to hold (ap.vHeld) -
        // the last final raised it there half a metre a second at a time, on the stop, unstabilised the whole way
        if (heldSeed) { heldSeed = false; if (ap.vHeld > iasF) tVAdapt = Math.min(ap.vHeld - iasF, 0.25 * iasF); }
        // G1936 (PILOT-ONE): THE FORWARD SLIP. A short field's slope is the obstacles' (East Point's trees ask 6 deg)
        // and a clean aeroplane cannot fly it at 1.2 Vs0 at idle: the user's Cub (no flap) came down it with the
        // throttle closed, 4 m over the slope and 2.5 m/s fast, and arrived at the flare at 25 m/s = 1.56 Vs.
        // A pilot crosses the controls: the rudder yaws the nose off the runway, the bank holds the track, the
        // fuselage side-on to the air is the drag the flap would have been. Armed on a short final, on the slope,
        // with the throttle at its floor and the ENERGY still over the plan (the speed's excess as height + the
        // height over the slope, > 2 m); eased off as the excess goes and straightened before the flare. The
        // low wing is the upwind one (the slip is the crosswind landing's own attitude); calm air: right wing low.
        {
          const eE = (V * V - iasF * iasF) / (2 * 9.81) + above;
          const hOff = (A.flareK ?? 1.3) * A.flareAgl + 0.6 * V;
          // WINGS-LEVEL (A0 16 Nov; the refit Cessna, Clb -0.041 -> -0.075, capsized in tw_ski's flare): THE SLIP IS ARMED AND LET GO
          // ON THE HEIGHT OVER THE STRIP, NOT OVER THE GROUND UNDER THE AEROPLANE. tw_ski stands on a plateau over a valley: over the
          // valley aglG read 80+ m with the strip ~20 m under the wheels, so the slip armed 5 s before the flare, came in at its full
          // 0.80 of rudder (23 deg of sideslip) and was let go in the last 1.5 s - the flare began with the nose 22 deg off the runway
          // and the decrab's rudder on its other stop (-18 deg of sideslip). The old airframe held its wings on 0.11 of aileron; the
          // refit's doubled dihedral effect rolled it 21 deg on the aileron's stop, then onto its back. hSl: the lower of the two
          // heights. A NEW slip also needs slipLead (8 s) of descent before it is let go (3 s in, 1.5 s out, and time to work)
          const hSl = Math.min(aglG, cg[1] - aimAlt() - (gearH ?? restH0));
          const slipRoom = slipK > 0 || !P3_ || hSl - hOff > (A.slipLead ?? 8) * Math.max(1, -vcg[1]);
          p3Closed = P3_ && ap.shortFld && fLDG <= 0 && aglG > hOff;
          // (G3914: a flapless aeroplane on a long strip slips only in the last 80 m. Anywhere on final, the Caravan-alike and the four-engine card slipped 2.5 km out for +3 to +6 m the
          // idle was already losing, then went round twice 15 m off the centreline; without it both land first try)
          // DESCENT (the user, 15 Nov: "losing altitude fast while remaining as slow as possible is really key"): FAR ABOVE THE SLOPE THE SLIP
          // IS ARMED WHEREVER THE FINAL IS - on any strip, on the path or off it, captured or not. Rufus's final began 800 m over its
          // slope and slipped only 600 s later (the arm waited for the capture or for leaving the path). slipHigh (15 m) is far above
          // G3914's few metres (the Caravan-alike's +3 to +6 slipped 2.5 km out and went round): those still wait as before
          const slipHi = P3_ && above > (A.slipHigh ?? 15);
          // WS-565 (REDS' bisect to 367df2e20, the governed propeller): THE SLIP IS ARMED WITH THE THROTTLE ON ITS FLOOR, not under a
          // fixed 0.10. The Caravan-alike's floor is 0.03 and its TECS flew this final at 0.10 - on 2e440349f at 0.100-0.101 (the slip
          // disarmed every other second and stayed shallow, 16 deg side-on), on the governed disc's thrust at 0.087-0.098 (armed the
          // whole way: the rudder at its 0.80, 23-27 deg side-on, and the exit at 28 m swung the track 16-17 m off: round twice). A
          // throttle three times its floor still has the energy to give; the slip is for the aeroplane already at idle. The floor +
          // 0.02, never over the old 0.10 (a floor of 0.08 or more arms as before)
          const slipThrArm = Math.min(0.10, (p3Closed ? 0 : (A.thrFloor ?? 0.12)) + 0.02);
          if ((slipHi || ((ap.shortFld || (PRA && PRF.slip) || (P3_ && fLDG <= 0 && aglG < 80)) && (slopeCaptured || (P3_ && above > 4 && !onPathF)))) && hSl > hOff && slipRoom && c.thr < slipThrArm && eE > (A.slipArm ?? 2) && (!P3_ || Math.abs(SV.ph) < 0.17 || slipK > 0)) {   // (G3914: the wings level first)
            if (slipK === 0) slipSg = SV.crossWind(F) >= 0 ? 1 : -1;
            slipK = Math.min(1, slipK + dt / 3);
            if (!slipSaid) { slipSaid = true; say('slip', slipHi && !ap.shortFld ? 'high on the final (' + Math.round(above) + ' m over the slope at idle) — slipping it down' : 'high on energy on the short final (+' + eE.toFixed(1) + ' m at idle) — slipping it down'); }
          } else slipK = Math.max(0, slipK - dt / (hSl > hOff && eE > 0.5 ? 6 : 1.5));
        }
        // P0.5: the slope and the level before it are two references of the one law
        // (G3914: the elevator cannot hold the reference in a slip - the same Cub, 20.6 m/s on 0.35-0.41 of it for 19.2 - and asking it anyway winds the pitch up)
        // WS-109 (the user 29 Nov: "the pilot does not accept to sink much more than -2.5/3 m/s, and this prevents it from getting
        // the glide slope correctly ... its limited ability to dive makes it miss and go around again and again"): HIGH ON THE
        // SLOPE OVER THE STABILISED GATE, THE FINAL MAY SINK AS THE AEROPLANE CAN. The final's floor was -3 m/s for every
        // type under 1.25 V x gs (the Chinook, the Cub, the Lazair: -3.0 to -3.5 asked), so 5 m high at 120 m stayed high to
        // the gate and went round. Over the gate (PILOT_STAB's 300 ft, 0.6 of the circuit) and over the slope by 2 m, the
        // floor is the type's idle sink x 1.5 (its sheet's best-glide sink: idle, the flap and the slip add to it) up to the
        // stabilised 1,000 fpm; under the gate the old floor - the gate's own sink limit judges there
        const vsDnHi = P3_ && above > 2 && cg[1] - aimAlt() > Math.min(PILOT_STAB.gateFt * 0.3048, PILOT_STAB.gateK * ((ap.plan && ap.plan.hC) || ap.hCruise || 150))
          ? -Math.max(3.0, 2.4 * V * ap.gs, Math.min(PILOT_STAB.sinkMax, 1.5 * tSinkIdle)) : null;
        if (slopeCaptured || (above < 0 && !ap.fafCapped)) engage(latF, 'TECS', 'TECS', { gs: ap.gs, alt: null, vs: null, ias: iasF + (P3_ ? 1.5 * slipK : 0), bank: bFs, vsUp: 1.5, vsDn: vsDnHi ?? Math.min(-3.0, -1.6 * V * ap.gs), spdPri: P3_ || ap.shortFld });
        // ABOVE THE SLOPE ON ENTRY (G434, the hill strip on Jolene): the enroute leg's clearance over
        // the ground under it (hClear) had left the aeroplane 30 m over the pattern height, the
        // level was latched THERE and the slope, descending to the aim, only fell away under it -
        // "high on the slope" at 534 m out, twice, on a strip it could have landed on. Above the
        // slope by more than the capture window the target is the SLOPE itself, descended onto at
        // half again the slope's own rate; the latched level is for the aeroplane the slope rises
        // to meet (the branch above)
        // G2500 (CESSNA-VREF): ...ON THE SLOPE'S OWN LAW (gs), not an altitude target sliding down it. TECS's height law
        // (0.2 x the error) chased the moving hGS with no feed-forward and settled Vg x gs / 0.2 above it - 6.2 m on the
        // metal Cessna (31 m/s on 0.046), outside the 4 m capture: never captured, the whole final 6 m high, the flare
        // begun at the aim and the touch 80 m past it (pilot-42's Tamgas Hill: 100 m past the end, train 40 52 m). The
        // slope law carries the slope's sink and closes the height on top, inside the same steeper vsDn
        else if (above > 4) engage(latF, 'TECS', 'TECS', { gs: ap.gs, alt: null, vs: null, ias: iasF + (P3_ ? 1.5 * slipK : 0), bank: bFs, vsUp: 1.5, vsDn: vsDnHi ?? Math.min(-3.0, -2.4 * V * ap.gs), spdPri: P3_ || ap.shortFld });
        else engage(latF, 'TECS', 'TECS', { alt: finalLevel, vs: null, gs: null, ias: iasF, bank: bF, vsUp: 1.5, vsDn: Math.min(-3.0, -1.6 * V * ap.gs) });
        ap.trackHold = !onPathF;
        if (!onPathF) airPath = null;
        // G3914: THE STAGE WAITS FOR THE ROLL-OUT ONLY WHILE THE ELEVATOR HAS ROOM. Past the trim budget at half flap the next stage is the relief: the 4-up float Cessna (1176 kg)
        // held half at 0.31 of elevator, G975 took the flap back to 0.25, the elevator pinned and it sank 5.4 m/s; the 1222 kg land one took full flap 13 s above the gate and sank
        // 4.1 there. Both went round for ever; with the flap out early they land first try, full flap on 0.05-0.10 of elevator (26.2 m/s, run 254 m: what they did before the stages)
        if (P3_ && deF > 0.18) p3FlapOut = true;
        flapTgt = (P3_ && onPathF && fLDG > 0 && !p3FlapOut) ? Math.max(fTO, 0.5 * fLDG) : fLDG;
        // DESCENT D2 (the user via A0, 15 Nov: "unable to lose altitude fast enough ... losing altitude fast while remaining as slow as
        // possible is really key"): THE TAKE-OFF FLAP IS DRAG WHEN THE FINAL IS HIGH, even on a card that lands clean (Rufus: to 0.25,
        // ldg 0 - its final was flown clean from 800 m over the slope). Out while the aeroplane is over the slope by slipHigh (15 m), over
        // 50 m above the ground and under 1.3 x the approach speed (the take-off notch flies the climb at those speeds); in again once
        // the height is lost (4 m over the slope) while still over 50 m - never a retraction in the last 50 m (the crosswind rule's own
        // reason, G2816: a tailwheel aeroplane lands on its take-off flap). The elevator's budget governs as for the landing flap
        // (deF over 0.22: the drag flap goes back in). A card with no take-off notch, or one landing on more, is untouched
        if (P3_ && FS && fTO > fLDG + 0.01) {
          if (!dragFlap && above > (A.slipHigh ?? 15) && aglG > 50 && V < 1.3 * iasF && deF < 0.18) dragFlap = true;
          else if (dragFlap && aglG > 50 && (above < 4 || deF > 0.22 || V > 1.4 * iasF)) dragFlap = false;
          if (dragFlap) {
            flapTgt = Math.max(flapTgt, fTO);
            if (!dragSaid) { dragSaid = true; say('flap-drag', 'high on the final (' + Math.round(above) + ' m over the slope) - the take-off flap out as drag'); }
          }
        } else dragFlap = false;
        // G975: THE LANDING FLAP COMES OUT AS FAR AS THE ELEVATOR HOLDS IT. genTrim sizes the landing
        // flap in the tunnel, prop OFF (deAppr inside the 0.18 budget); under approach power the
        // propwash over the flaps is another airframe. The twin bush hauler (two wing engines 0.26 m
        // over the CG) on full flap at 0.25 throttle: the elevator reached its stop and the nose
        // went -2 -> -70 deg in 2 s, into the ground 2.2 km out ("terrain under the approach", twice,
        // gave up) - the freeze test: flap frozen at 0 or 0.5 flies the slope on 0.2 of elevator,
        // full flap at IDLE flies, full flap at 0.25 throttle tucks. So the flap comes out in the
        // pilot's stages: past the take-off setting it stops where it is while the elevator (0.5 s
        // filter) is past the trim budget the build was sized to, and it comes back a stage (0.25,
        // never below the take-off setting) when the elevator sits on its stop; the cap holds for
        // the flight (the flare, the next circuit). No flap, or an elevator inside its budget: as before
        deF += (deHeld() - deF) * Math.min(1, dt / 0.5);
        // G3914: THE BUDGET JUDGES THE FLAP, NOT THE SLOWING. Held at the half stage in the turn onto final, the STOL Cub slowed to 16 m/s, its elevator
        // passed 0.18 from the speed alone, the cap froze it at half for the flight (more flap would have LOWERED the elevator: 0.26 -> -0.09),
        // and it touched at 14.1 m/s for 11.5. So under the stages the elevator must rise while the flap is moving
        if (P3_) deFlap0 = c.flap >= flapTgt - 0.01 ? null : deFlap0 == null ? deF : deFlap0;
        if (FS && c.flap < fLDG - 0.01 && c.flap > fTO && deF > 0.18 && (!P3_ || (deFlap0 != null && deF > deFlap0 + 0.05))) { fLandCap = c.flap; flapTgt = c.flap; say('flap-limited', 'the elevator holds flap ' + c.flap.toFixed(2) + ' at its trim budget — no more'); }
        if (FS && c.flap > fTO + 0.01 && deHeld() > 0.30) {
          fCapT += dt;
          if (fCapT > 0.3) { fLandCap = Math.max(fTO, c.flap - 0.25); fCapT = 0; flapTgt = Math.min(flapTgt, fLandCap); say('flap-limited', 'the elevator cannot hold flap ' + c.flap.toFixed(2) + ' — landing on ' + fLandCap.toFixed(2)); }
        } else fCapT = 0;
        // G975: THE APPROACH'S TRIM IS THE SERVO'S TO FIND. holdPitch's integrator is capped at 0.15 in
        // the air, and a drawn tail's approach trim is more than that: the Tiger Moth-alike on final
        // held 5 deg against the 12.5 TECS asked (elevator 0.24 of its 0.35, the pitch error standing),
        // so the speed stayed 3 m/s over Vref, the energy loop read "too fast" and took the power off,
        // and the aeroplane rode 13 m under the slope to the terrain go-around (the Beaver-alike: 7 m/s
        // over, 14 m under). On final the cap opens to the rotation's authority (rotateIMax, as the
        // flare's does); a go-around closes it again. An aeroplane that trims inside 0.15 flies as before
        SV.IthMaxT = A.rotateIMax ?? 0.30;
        const canGA = (ap.gaN || 0) < 2 && !committed;
        // PILOT-UNIFY (A0 13 Nov, TOW-LAUNCH's ALTIPORT 4: the metal Cessna onto Skyline Altiport's one way in with 4.8 m/s
        // behind, ~38 m/s over the ground onto 380 m - ground-looped, or touched, rolled off and only then refused): THE
        // TAILWIND IS JUDGED AT THE GATE, NOT AT THE TOUCH. Every final with wind behind it (> 0.5 m/s along the landing: a
        // one-way strip) is judged as a raised reference is (G2500 / G2530 judgeHeld: the touch over the ground, the float,
        // the stop on the strip's grade): short-field when the normal stop does not fit, refused and diverted when neither
        // does - before a flare is armed. A final into the wind or in calm air flies as before
        if (heldJudged !== 'refused' && (tVAdapt > 0.5 || (!sim.hydro && ap.route.to && ap.route.to.surface !== 4 && tailOf(ap.route.to) > 0.5)) && judgeHeld(d)) break;
        setStatus(slopeCaptured ? 'down the slope to the aim point' : 'level, waiting for the slope', [
          cond('to the aim', Math.round(d), 0, d <= 0, 'm'),
          cond('above slope', Math.round(above), ST.gaHigh, above < ST.gaHigh, 'm'),
          cond('off centre', Math.round(Math.abs(sCr)), ST.gaXT, Math.abs(sCr) < ST.gaXT, 'm'),
          cond('flare at', aglG.toFixed(1), A.flareAgl, aglG < A.flareAgl, 'm')]);
        gaT = above > ST.gaHigh && d < 600 ? gaT + dt : 0;
        if (gaT > 3 * (PRA ? PRF.decisionK : 1)) { if (canGA) { goAround('high on the slope ' + Math.round(d) + ' m out'); break; }
                       else if (!committed) { committed = true; say('committed-landing', 'high but committed'); } }
        if (d < 250 && d > 0 && Math.abs(sCr) > ST.gaXT) {
          if (canGA) { goAround('off the centreline by ' + Math.round(Math.abs(sCr)) + ' m on short final'); break; }
          else if (!committed) { committed = true; say('committed-landing', 'off centre but committed'); }
        }
        // G975: THE TERRAIN GO-AROUND IS FOR AN AEROPLANE UNDER ITS PLAN. The slope from the aim at
        // the motorglider's 2.1 deg (gs 0.037) is itself 15 m over the ground 400 m out: flown to the
        // metre it passed 407 m out at 16 m, and a metre's sag was a go-around that the next circuit
        // flies again, the same slope over the same ground. The clearance on the slope is the runway
        // model's to plan (its cone, the canopy included); the pilot goes around when it is under 15 m
        // AND more than a third below what the slope leaves over the ground here
        // G3321 CABIN-CIRCUIT: a strip whose record vouches for its approach (fly.terrainOk - the user's Cabin Strip, through a
        // mountain gap and over a lake: "you may need to ignore ground proximity warnings") is not gone around from for the
        // ground under it - the designer's clearance, per strip; every other strip as before
        if (world && d > 400 && canGA && !(ap.route.to.fly && ap.route.to.fly.terrainOk) && aglT < Math.min(15, 0.67 * (hGS - terrainNow))) { goAround('terrain under the approach'); break; }
        if (d <= -150 && agl > A.flareAgl * 3) {
          if (canGA) { goAround('past the aim at ' + Math.round(agl) + ' m'); break; }
          if (!committed) { committed = true; say('committed-landing', 'past the aim at ' + Math.round(agl) + ' m agl — landing it'); }
        }
        // G3326: a designed approach's long final (the Cabin Strip's 5-6 km) is given the time its length asks
        // PLAYTEST 24 Oct #55: ...and so is every plan's - strip 13's terrain-raised circuit flew a final longer
        // than 240 s and went round for 'final took 240 s'; 240 s stays the floor, a plan without its IAF keeps it
        const finalLen = ap.plan && isFinite(ap.plan.sAim - ap.plan.sIaf) ? ap.plan.sAim - ap.plan.sIaf : 0;
        const finalMax = Math.max(240, 1.6 * finalLen / Math.max(10, iasF));
        if (ap.t - finalT0 > finalMax && canGA) { goAround('final took ' + Math.round(ap.t - finalT0) + ' s'); break; }
        // G1936: A SHORT FINAL IS STABILIZED OR FLOWN AGAIN - 5 m/s over Vref under 20 m is a float the strip has no
        // room for (the Cub's 25 m/s at the flare touched 213 m into 150 m)
        // (G2500: against the speed the elevator holds - a raised reference is the approach's, not a fast one)
        if (ap.shortFld && canGA && d > 0 && aglG < 20 && V > iasF + tVAdapt + 5) { goAround('fast on the short final: ' + V.toFixed(1) + ' m/s for ' + (iasF + tVAdapt).toFixed(1)); break; }
        // G2460 (PERSONA-2): THE STABILISED APPROACH (PILOT_STAB, above: FSF ALAR 7.1 scaled to the light aeroplane). Below
        // the gate, on the way to the flare, every final is judged on its path, speed, sink, centreline and flap; an
        // approach that stays outside them for the dwell (x the person's decisionK) is flown again - 68 persona flights
        // went round none, and the Wipline C172's student and ham-fist flew a water final 51-70 m off track / 8-9 m off
        // the slope at 1.5-1.7 Vs on down to 2.6-3.9 m/s touchdowns. Twice round and the third is committed (G1936):
        // then an unstable final is landed and SAID (ap.report.stab.committed)
        {
          const S = PILOT_STAB, hAim = cg[1] - aimAlt();
          const hC = (ap.plan && ap.plan.hC) || ap.hCruise || 150;
          const hGate = Math.min(S.gateFt * 0.3048, S.gateK * hC);
          const a = Math.min(1, dt / S.tau);
          stabVf = stabVf == null ? V : stabVf + (V - stabVf) * a;
          stabSf += (-vcg[1] - stabSf) * a;
          const R = ap.report.stab || (ap.report.stab = { gateH: Math.round(hGate), finals: 0, ga: 0, committed: null, worst: { vLo: 0, vHi: 0, dev: 0, sink: 0, xt: 0 } });
          if (!stabIn && hAim < hGate && d > 0) { stabIn = true; R.finals++; }
          if (stabIn && d > 0) {
            const nomSink = Math.hypot(vcg[0], vcg[2]) * ap.gs;
            const lim = {
              vLo: S.vLo, vHi: S.vHi,
              dev: Math.max(S.devMin, d * Math.tan(S.devDeg * Math.PI / 180)),
              // (G3914: 500 fpm is inside every gate - FAA-H-8083-3 ch. 9: 500-1000 fpm, under 500 by 300 ft: a Cub catching a 3 deg slope at 375 fpm went round for it)
              sink: Math.min(S.sinkMax, Math.max(S.sinkK * nomSink, nomSink + S.sinkAdd, P3_ ? 2.54 : 0)),
              xt: Math.max(ST.gaXT, d * Math.tan(S.xtDeg * Math.PI / 180)) };
            const have = { vLo: iasF + tVAdapt - stabVf, vHi: stabVf - iasF - tVAdapt, dev: Math.abs(above), sink: stabSf, xt: Math.abs(sCr) };
            // G3491: HIGH ON A SHORT FINAL AT IDLE IS FLOWN WHILE THE TOUCH STILL FITS - from here at the slope it is flying, the
            // touch past the aim, the float and the stop at full brakes inside the strip (A.rc)
            let rcHigh = false;
            if (RC_ && above > 0 && ap.shortFld && c.thr < 0.10) {
              const to = ap.route.to, gNow = stabSf / Math.max(5, Math.hypot(vcg[0], vcg[2])), Vt = iasF + tVAdapt;
              const over = Math.max(0, hAim / Math.max(0.03, gNow) - d), sEnd = (to.x - F.ox) * F.ux + (to.z - F.oz) * F.uz + to.len / 2;
              rcHigh = sEnd - (ap.xAim + over) - 3 * Vt >= stopRC(Vt);
            }
            // SLOPE-POWER (A0 + FLAGSHIP 22 Nov; the user: "daring, not polite"): LOW ON THE SLOPE WITH POWER IN HAND IS FLOWN BACK ONTO
            // IT. A pilot under the slope adds power and recaptures it; the go-around is for the slope power cannot give back. Low
            // is not judged while the aeroplane closes on the slope, nor - with the throttle off its stop - for 15 s of not closing
            // (the power coming in); on full power and not closing it is judged as before. Over 10 m of the ground only
            const abDot = stabAbP == null ? 0 : (above - stabAbP) / Math.max(dt, 1e-3); stabAbP = above;
            const closing = abDot > 0.1;
            if (above < 0 && !closing) stabLowT += dt;
            const lowRegain = above < 0 && aglG > 10 && (closing || (c.thr < 0.95 && stabLowT < 15));
            // WS-109 (the user 29 Nov: "the pilot does not accept to sink much more than -2.5/3 m/s ... goes around again and
            // again"): ...AND HIGH ON THE SLOPE, COMING DOWN ONTO IT, IS FLOWN DOWN ONTO IT - the sink that recaptures the slope
            // accepted up to the gate's hard 1,000 fpm (sinkMax), over highRegainH (30 m) of the ground; under it the gate's own
            // limits. The Chinook Student, 35 m high on 02/20's final, slipped it down at 3.2 m/s and went round at 76 m for it
            const highRegain = above > 0 && aglG > (A.highRegainH ?? 30) && abDot < -0.1 && stabSf <= S.sinkMax;
            // WS-109 (ws109-final-2, the Chinook Student onto 02/20, 2 Dec): ...AND THE SINK THAT RECAPTURED IT IS TAKEN OFF, NOT
            // GONE ROUND FOR. Slipped down from 8 m high at the slope's -4.3, the Student (decisionK 0.5: one second) reached the
            // slope still sinking 3.0 m/s against 2.54 and went round at 69 m. For regainArrestS (6 s) after the regain the sink
            // is not judged while it is coming off (and under sinkMax); the height off the slope is judged as before
            const sfDot = stabSfP == null ? 0 : (stabSf - stabSfP) / Math.max(dt, 1e-3); stabSfP = stabSf;
            stabRegT = highRegain ? 0 : stabRegT + dt;
            const regArrest = !highRegain && stabRegT < (A.regainArrestS ?? 6) && sfDot < 0 && stabSf <= S.sinkMax;
            let why = null;
            for (const k in lim) {
              const r = have[k] / lim[k];
              if (r > R.worst[k]) R.worst[k] = Math.round(r * 100) / 100;
              if (r > 1 && !why && !(k === 'dev' && (rcHigh || lowRegain || highRegain)) && !(k === 'sink' && (highRegain || regArrest))) why = k === 'vLo' ? 'slow ' + stabVf.toFixed(1) + ' m/s for ' + (iasF + tVAdapt).toFixed(1)
                : k === 'vHi' ? 'fast ' + stabVf.toFixed(1) + ' m/s for ' + (iasF + tVAdapt).toFixed(1)
                : k === 'dev' ? (above > 0 ? 'high ' : 'low ') + Math.abs(above).toFixed(0) + ' m on the slope'
                : k === 'sink' ? 'sinking ' + stabSf.toFixed(1) + ' m/s'
                : Math.abs(sCr).toFixed(0) + ' m off the centreline';
            }
            if (!why && FS && phaseT > 15 && c.flap < flapTgt - 0.15) why = 'not configured (flap ' + c.flap.toFixed(2) + ' for ' + flapTgt.toFixed(2) + ')';
            stabT = why ? stabT + dt : Math.max(0, stabT - 0.5 * dt);
            if (why && stabT > stabPk) { stabPk = stabT; stabWhy = why + ' at ' + Math.round(hAim) + ' m'; }
            if (why && stabT > S.dwell * (PRA ? PRF.decisionK : 1)) {
              if (canGA) { R.ga++; goAround('unstabilised approach at ' + Math.round(hAim) + ' m: ' + why); break; }
              if (!R.committed) { R.committed = why + ' at ' + Math.round(hAim) + ' m'; if (!committed) committed = true; say('committed-unstable', 'unstabilised (' + why + ') but committed - landing it'); }
            }
          }
        }
        // G381: the hold-off begins 1.3x higher than the ramp did — it has a
        // sink to arrest AND a speed to bleed, and the pull takes a second to bite
        // GTRAM: onto an altiport's slope the height is over the SLOPE'S LINE through the aim, and the
        // round-out begins a second of the rising ground earlier - the path turns from down to up
        altG = altiGrade();
        const hFl = altG > 0 ? cg[1] - (aimAlt() + altG * (sAl - ap.xAim)) : aglG;
        let flareArm = hFl < (A.flareArmK ?? 1.0) * A.flareAgl * (PRA ? PRF.flareK : 1) + altG * V;   // G2813: armed at the height the round out's law is sized for
        // WS-112 ALTI-ENERGY: ONTO AN UPHILL'S ENERGY PLAN ALSO ARMED BY THE GROUND AHEAD - the wheels' path (the sink it flies)
        // under flareAgl over the ground altiArmT (2.5 s) ahead. Armed on the slope's line alone the level-off began 1.5 s
        // before w4's 22-33 %: the law asked 26 deg at once, the nose reached 15 by the touch, the Jodel bounced off it at
        // +8.7 m/s and stalled back on 75 m short of the top (the flare law below never asks more sink than it arrived with)
        if (!flareArm && altG > 0 && ap.appr && ap.appr.up) {
          const vh = Math.hypot(vcg[0], vcg[2]), ux = vcg[0] / Math.max(1, vh), uz = vcg[2] / Math.max(1, vh), hW = cg[1] - (gearH ?? restH0), tA = A.altiArmT ?? 2.5;
          for (let k = 1; k <= 5 && !flareArm; k++) { const t = tA * k / 5; if (hW + Math.min(0, vcg[1]) * t - groundH(cg[0] + ux * vh * t, cg[2] + uz * vh * t) < A.flareAgl) flareArm = true; }
        }
        // G2520 ALTIPORT-ARRIVAL: THE FLARE-ARMING SANITY GUARD. The flare is the last metres over the strip: it never
        // arms with the wheels UNDER the strip (its lowest ground from the threshold to the aim) nor more than
        // FLARE_ARM_MAX over the aim's ground - whatever height the arming law reads (the altiport's slope line runs on
        // under the hill: at Skyline Altiport's ~10 % it met the Jodel 1.7 km out, 180 m under the strip, in the
        // game, 8 Oct - 'floating with 1630 m left', the airframe broken; the ground under a ridge before a
        // threshold reads low too). Under the strip: the approach is left for the climb hold (to the circuit height
        // over the strip's highest ground the record or the terrain gives) and planned again - straight ahead
        // would be the hillside; a second time, a go-around. Over it: not armed, the final flies on (said once)
        if (flareArm) {
          const SG = stripGround();
          const hW = cg[1] - (gearH ?? restH0);
          if (SG && hW < SG.lo) {
            flareArm = false;
            ap.flareGuardN = (ap.flareGuardN || 0) + 1;
            const ga = ap.flareGuardN > 1 && canGA;
            say('flare-guard', 'not flaring ' + Math.round(SG.lo - hW) + ' m under the strip of ' + (ap.route.to.name || ap.route.to.id) + ', ' + Math.round(d) + ' m before the aim - ' + (ga ? 'going around' : 'climbing to the circuit before the approach'));
            if (ga) { goAround('under the strip ' + Math.round(d) + ' m out'); break; }
            SV.IthMaxT = 0.15; finalLevel = null; SV.thrC = A.thrCruise;
            const hC = (ap.plan && ap.plan.hC) || ap.hCruise;
            ap.climbHold = { h: Math.max(ap.altRef, SG.aim, SG.lo) + hC, t0: ap.t, sg: sCr > 0 ? -1 : 1 };
            ap.climbHoldN = (ap.climbHoldN || 0) + 1;
            flyClimbHold(); break;
          } else if (SG && hW - SG.aim > FLARE_ARM_MAX) {
            flareArm = false;
            if (!ap.flareGuard) { ap.flareGuard = 'high'; say('flare-guard', 'not flaring ' + Math.round(hW - SG.aim) + ' m over the aim of ' + (ap.route.to.name || ap.route.to.id) + ' (' + FLARE_ARM_MAX + ' m at most) - the final flies on'); }
          }
        }
        if (flareArm) {
          go('FLARE'); thFlare0 = th; flThr0 = c.thr; flWI = 0; ap.flVs0 = Math.min(-(A.altiSink ?? 0.8), vcg[1]);
          // G2460: A FINAL THE EXPERT WOULD HAVE FLOWN AGAIN, LANDED BY A PERSON WHO DECIDES LATE (decisionK > 1), IS SAID:
          // its dwell past the expert's (PILOT_STAB.dwell) and the reason
          if (ap.report.stab && stabPk > PILOT_STAB.dwell && !ap.report.stab.committed) ap.report.stab.tolerated = stabWhy + ' (' + stabPk.toFixed(1) + ' s)';
          // G381: the hold-off's timescale (continuous with the sink it
          // arrives with), its cap (the three-point attitude on a
          // taildragger, thMax on a tricycle), its integrator and filter
          flTau = clamp(A.flareAgl / Math.max(0.5, -vcg[1]), 2.0, 4.5); flThPk = th;
          flCap = trike ? A.thMax
                : Math.min(A.thMax, (thRest != null ? thRest : A.liftoffTh) + (A.flareOverRest ?? 0.035));
          flCap = Math.max(flCap, thFlare0 + 0.03);
          // G2385 (DMG-RECAL2; ported 2 Nov): ON THE WATER THE TOUCH IS IN THE PLANING ATTITUDE, NEVER ON THE HEELS (FAA-H-8083-23,
          // as recalled: a touch too nose-high puts the sterns in first and the bows slap down). The cap is the pitch at which the
          // afterbody's keel comes down to the step's (32_hydro hydroHeel, read once here: the hull is rigid in pitch), less a
          // degree (heelMargin, GAME) - the twin on floats ~7.8 deg, the Cessna on floats ~4.3. The wheels' cap (the rest attitude
          // + 2 deg, or the flare's start + 1.7) let the twin touch at 6.6 deg and the Cessna at 6.4, 1.0-1.2 deg past its heels.
          // The roll-out's held attitude (min(the touch's, flCap)) follows it
          if (sim.hydro && typeof hydroHeel === 'function') flCap = Math.min(A.thMax, th + hydroHeel(sim.hydro, sim.p) - (A.heelMargin ?? 0.0175));
          if (altG > 0) flCap += Math.atan(altG);   // GTRAM: the attitude on the slope is the slope's more
          flI = 0; flVsF = vcg[1]; flH0 = Math.max(0.5, aglG); flDI = 0;
        }
        break;
      }

      case 'GOAROUND': {
        // full power, flaps to the take-off setting, straight ahead on the
        // runway heading to the crosswind height, then the circuit again
        ap.dirX = 1;
        engage('LOC', 'TECS', 'TECS', { vs: tClimbMax, alt: null, gs: null, vsUp: null, vsDn: null, ias: ap.VClimb, bank: 0.20 });
        flapTgt = fTO;
        const hTurn = Math.min(ap.hCruise - 15, Math.max(A.hSafe + 10, ST.hTurnK * 0.6 * ap.hCruise));
        pubH = ap.refAlt + hTurn; pubN = 'CROSSWIND TURN'; pubX = null; pubZ = null;
        setStatus('going around: climbing on the runway heading', [
          cond('height', Math.round(agl), Math.round(hTurn), agl >= hTurn, 'm')]);
        if (agl >= hTurn || (phaseT > 60 && vsSlow < 0.15)) {
          ap.takeoffDir = [F.ux, F.uz];
          ap.xc = !!ap.diverting; ap.diverting = false;   // G1936: a diversion flies on as a cross-country
          go(planFromHere()); climbMode = true; ceilT = 0;
        }
        break;
      }

      case 'FLARE': {
        flapTgt = fLDG;
        const to = ap.route.to;
        const left = (to.x + F.ux * to.len / 2 - cg[0]) * F.ux + (to.z + F.uz * to.len / 2 - cg[2]) * F.uz;
        flLeft = left;   // G1949: the strip ahead, for the flare's power (apply)
        setStatus('flaring', [cond('wheels down', onG, 1, onG > 0, ''), cond('runway left', Math.round(left), 0, left > 0, 'm')]);
        if (phaseT > 20 && left < 2 * stopDist(V) + 100 && (ap.gaN || 0) < 2 && !committed) { SV.pitchK = SV.pitchDK = 1; SV.IthMaxT = 0.15; SV.IthGain = null; goAround('floating with ' + Math.round(left) + ' m left'); break; }
        // G1936: ON A SHORT FIELD THE FLOAT IS JUDGED AT ONCE - floating in ground effect (0.3-1.0 m) with less strip
        // ahead than the short-field stop from this speed, the landing will end in the trees: power, and round
        // again (twice, then committed). Judged from the flare's start it sent the C172 round from 11 m up
        if (ap.shortFld && phaseT > 0.5 && aglG > 0.3 && aglG < 1.0 && left < stopDistShort(V) && (ap.gaN || 0) < 2 && !committed) {
          ap.aimBack = { to, m: (ap.aimBack && ap.aimBack.to === to ? ap.aimBack.m : 0) + Math.max(0, stopDistShort(V) - left) + 10 };   // G1949: the next aim, earlier (planArrival)
          SV.pitchK = SV.pitchDK = 1; SV.IthMaxT = 0.15; SV.IthGain = null; goAround('floating on the short field with ' + Math.round(left) + ' m left, ' + Math.round(stopDistShort(V)) + ' m to stop'); break; }
        // FLARE-LOST (23 Nov; ALTIPORT 4, the metal Cessna at Skyline): A FLARE FLOWN AWAY FROM THE STRIP IS NOT A LANDING. Committed
        // (strip-short, committed-unstable) every go-around above is shut - but the touch at 34 m/s bounced it off the altiport's
        // end, the ground fell away, and it 'flared' 200 m up for 600 s ('gave-up', then capsized). Committing is to the strip,
        // not to the air past it: 30 m over the ground (no flare arms there: FLARE_ARM_MAX 25 m) while climbing or past the
        // strip's end, for 1 s - power, and round again, whatever was committed. The circuits' count still says it
        flLostT = !sim.hydro && onG === 0 && aglG > 30 && (vcg[1] > 0.5 || left < 0) ? flLostT + dt : 0;
        if (flLostT > 1) {
          flLostT = 0; SV.pitchK = SV.pitchDK = 1; SV.IthMaxT = 0.15; SV.IthGain = null;
          goAround('flown off the flare: ' + Math.round(aglG) + ' m up with ' + Math.round(left) + ' m of strip left'); break; }
        // B4: armed on the STRIP-FRAME crosswind (|windZ| + |windX| armed it on
        // a headwind straight down the strip too) — 39b_servos.js decrabArmed
        const decrab = SV.decrabArmed(agl, F);
        // G2385 (DMG-RECAL2; ported 2 Nov): ON THE WATER THE DRIFT IS KILLED BEFORE THE TOUCH - the upwind wing low (the
        // sideslip), FAA-H-8083-23's crosswind landing (as recalled): a float that meets the water sliding sideways trips the
        // aeroplane onto its downwind float. The decrab's bank is a track law; the Cessna on floats met the water drifting
        // 0.6 m/s downwind in 5 m/s across and rode the downwind float (-3..-6 deg) from one skip to the next. Its bank here
        // carries a PI on the drift over the lane, 0.1 rad per m/s and 0.1 /s (GAME), inside the decrab's 0.12 (39b phBias)
        if (sim.hydro && decrab) {
          const drift = -vcg[0] * F.uz + vcg[2] * F.ux;
          flDI = clamp(flDI + 0.1 * drift * dt, -0.12, 0.12);
          SV.phBias = -(0.1 * drift + flDI);
        } else flDI = 0;
        if (A.flareMode === 'vs')
          engage(decrab ? 'DECRAB' : 'LOC', 'VS', 'IDLE', { vs: -(0.15 + 0.28 * Math.max(0, agl)), thMax: A.flareThMax ?? A.thMax, bank: 0.10, idle: A.flareThr ?? 0 });
        else if (A.flareMode === 'ramp')
          engage(decrab ? 'DECRAB' : 'LOC', 'PITCH', 'IDLE', { pitch: Math.min(thFlare0 + A.flareRate * phaseT, A.flareThMax ?? A.thMax), bank: 0.10, idle: A.flareThr ?? 0 });
        else {
          // G381: THE HOLD-OFF. The sink is flown to -max(0.35, agl/tau): the
          // approach sink at the flare height, easing to 0.35 m/s in the
          // last metre, and held there while the speed bleeds — the wheels
          // touch when the wing can no longer hold it, which is the flare
          // a pilot flies. The pitch is its own law (P + I on the sink
          // error, from the attitude the flare began at, never below it),
          // because the VS servo's gains are the cruise's and were measured
          // too slow for this (genTuneAP, 'vs' rejected); the cap is the
          // three-point attitude on a taildragger (+2 deg), thMax on a
          // tricycle. The old ramp reached 5.8 deg of its 11 in 3 s and
          // touched at 1.37 Vs, 1.1 m/s.
          flVsF += 0.5 * (vcg[1] - flVsF);
          // the sink asked for: the hold-off's 0.35 m/s, easing to 0.7 as the
          // speed nears Vs — the C172 held off to 0.99 Vs and mushed on at
          // 1.5 m/s with the elevator on its stop; a firm arrival at 1.1 Vs
          // beats a stall from a metre
          const vr = A.VRot || 18;
          // G970: ...AND UNDER THE FLOOR (1.15 Vs0, the power's) THE ARRIVAL IS
          // FIRM: 1.0 m/s. Held to 0.7 on power the C172-alike floated 7 s from
          // 10 m and touched at 1.04 Vs0; asked 1.0 there it arrives at 1.07-1.09
          // WS-109 (ws109-final-2, 2 Dec): ...AND ON A HIGH THRUST LINE THE HOLD-OFF ASKS 0.1 LESS (flareSinkHT): nothing floats it,
          // so the ask is the touch plus the hand's lag - the Chinook touched at 0.94 (Expert) and 1.05 m/s (the Student, who flares
          // late by design) against the user's "well under 1 m/s"
          const sinkF0 = (A.flareSink ?? (highThrust ? (A.flareSinkHT ?? 0.25) : 0.35)) + 0.35 * clamp((1.15 * vr - V) / (0.10 * vr), 0, 1);
          const sinkF = Math.max(sinkF0,
                                 !highThrust && V < (A.flareFloorK ?? 1.15) * (sheetOf() && sheetOf().Vs0 ? sheetOf().Vs0 : vr / 0.99) ? 1.0 : 0);
          // WS-109: ...BUT NOT ON A HIGH THRUST LINE. The floor is the power's (the float G970 measured was a float on the assist's
          // 0.40); a high thrust line has no assist (the cap 0, below), so nothing floats it - and the 1.0 asked of a sink flown at
          // 0.78 PUSHED: the stock Chinook's attitude ask fell 3.0 -> 0.6 deg at 2.4 m, the nose followed 2.5 -> 0.5 and the sink
          // it then could not take back met the ground at 1.53-1.76 m/s (the user: "almost no flaring, so quite a hard touchdown")
          // GTRAM: onto an altiport the sink is asked RELATIVE TO THE SLOPE - the ground rises at grade x
          // the ground speed under the aeroplane, so the path must climb that much, and on power (below)
          // WS-112 ALTI-ENERGY (the user 30 Nov: "You can't let the plane slowdown"): ONTO AN UPHILL'S ENERGY PLAN THE ROUND-OUT IS
          // A LEVEL-OFF ONTO THE SLOPE, NOT A HOLD-OFF - the height the wheels' own over the ground under them, the rise the
          // ground's grade 0.5-1.5 s ahead x the ground speed, and the wheels put on at altiSink (0.8 m/s into the slope) on a
          // short timescale (altiTau 1.2 s). Over the aim's slope line the Jodel flew up w4 at 27 deg of pitch, parallel to the
          // ground that steepened under it, for 4 s on full power - 19.7 -> 13 m/s gone before the touch
          const upF = altG > 0 && !!(ap.appr && ap.appr.up);
          const Vh = Math.hypot(vcg[0], vcg[2]);
          // (the height the LOWER of the wheels' over the ground and over the slope's line through the aim, and the grade ahead read
          // only once the ground under is the slope's: Ardent's final crosses a cliff - 186 m of air until 50 m short - and armed
          // 10.8 m over the cliff's foot but 7 m over the line, the level-off asked -4.8 m/s, met the slope at 22 m/s and capsized)
          const hLine = altG > 0 ? cg[1] - (aimAlt() + altG * (sAl - ap.xAim)) : aglG;
          // ...AND THEN (job F4, 30 Nov) THE GROUND AHEAD ALWAYS, AND THE HEIGHT OVER IT: w4's final comes up a valley onto 20-33 %,
          // the ground under it below the slope's line until 9 m up - the grade read was the line's mean, the height the wheels'
          // over the valley floor, and the level-off began at 9 m and 1.2 s from the slope: 26 deg asked at once, 15 reached, the
          // bounce. Now the grade 0.5-1.5 s ahead (at most altiGradeMax, 0.6) and the height over the ground 0.75 s ahead, on
          // altiTau 2.0 s: the path turns parallel to the slope it is about to meet
          const ux = vcg[0] / Math.max(1, Vh), uz = vcg[2] / Math.max(1, Vh), gH0 = groundH(cg[0], cg[2]);
          const gAh = upF ? clamp((groundH(cg[0] + ux * 1.5 * Vh, cg[2] + uz * 1.5 * Vh) - groundH(cg[0] + ux * 0.5 * Vh, cg[2] + uz * 0.5 * Vh)) / Math.max(1, Vh), 0, A.altiGradeMax ?? 0.6) : altG;
          const hFl = upF ? Math.min(aglG, aglG - (groundH(cg[0] + ux * 0.75 * Vh, cg[2] + uz * 0.75 * Vh) - gH0)) : hLine;
          const vsC = upF ? Math.max(ap.flVs0 ?? -9, -Math.max(A.altiSink ?? 0.8, Math.max(0, hFl) / (A.altiTau ?? 2.0)) + gAh * Vh)   // (never more sink than it arrived with: armed early, over lower ground)
                          :-Math.max(sinkF, Math.max(0, hFl) / flTau) + altG * Vh;
          // FLARE-RISE 4: the ask without the slow arrival's 1.0 floor (sinkF, above), for the assist's hover test
          const vsE = upF ? vsC : -Math.max(sinkF0, Math.max(0, hFl) / flTau) + altG * Vh;
          const ev = vsC - flVsF;
          // the elevator has no more to give: stop winding the demand up
          const deSat = SV.aDe > ((ap.stolFld || ap.feelFld) ? (A.deStol ?? 0.70) : (A.deFlare ?? 0.70)) - 0.05;   // STOL-PILOT + G2813 + the FEEL ARRIVAL (PILOT-UNIFY): the stick's whole travel is the flare's
          flI = clamp(flI + (deSat ? -0.15 : (A.flareI ?? 0.30) * ev) * dt, 0, Math.max(0, flCap - thFlare0));
          let thC = clamp(thFlare0 + (A.flareP ?? 0.20) * ev + flI, thFlare0 - 0.02, flCap);
          // G2813 (FLARE-NOPUSH; FAA-H-8083-3C ch. 9, p. 9-8: "Once the actual process of rounding out is started, the pilot should
          // not push the elevator control forward. If too much back-elevator pressure was exerted, this pressure is either slightly
          // relaxed or held constant"): THE ROUND OUT NEVER LOWERS THE NOSE MORE THAN flareNoPush (0.035 rad, 2 deg) UNDER THE
          // HIGHEST ATTITUDE IT HAS REACHED. The hold-off's law above asks for a sink (vsC) and, once the attitude has checked the
          // descent, a float or G970's firm-arrival floor (1.0 m/s under 1.15 Vs0) asked the nose DOWN again: the Jodel on its
          // landing notch pitched 11 -> 2 deg in its last 0.2 m and touched at 1.44 m/s after two hops; the card Cub's student
          // flew the final at -7.4 deg, pushed to -8.5, ballooned, pushed again from 1.1 m with the stick on its 0.35 stop and met
          // the ground nose-low at 2.19 m/s; its ham-fisted pilot gave up. Relaxed, never pushed: with the arm at the height the
          // law is sized for (flareArmK 1.0 - it armed at 1.3 x flareAgl while flTau is sized on 1 x, so its first tick asked
          // 1.3 x the sink it arrived with) and the stick's whole travel (deFlare 0.70, the STOL flare's deStol - the 0.35 stop
          // left the nose falling 4 deg with the stick on it): the Jodel 1.32 m/s, the Cub student 1.10, hamfist 0.82 (completed)
          flThPk = Math.max(flThPk, th);
          // WS-109: ...AND ON A HIGH THRUST LINE "SLIGHTLY" IS HALF A DEGREE (flareNoPushHi). No power cushion there: the stock
          // Chinook ballooned a little at 3 m (-0.32 m/s of the -0.62 asked), the 2 deg relaxed took its lift (asked 3.4 -> 0.3 deg),
          // the sink rebuilt to 1.2 m/s by 2 m and the pull came back too late: 1.28-1.34 m/s, whatever the flare's height (0.55-1 x)
          // (not a level-off onto an uphill's slope - not a hold-off: the slope ahead eases and the nose must follow it; held 2 deg
          // under its 22.8 deg peak the Ardent Student climbed 13 m away from the slope on full power, 30 Nov)
          if (!upF) thC = Math.min(flCap, Math.max(thC, flThPk - (highThrust ? (A.flareNoPushHi ?? 0.009) : (A.flareNoPush ?? 0.035))));
          // STOL-PILOT: ...and on a STOL flare the attitude is brought to the three-point one (flCap) as the height goes - at
          // half the entry height (flareStolK) - the power (below) holding the sink: the pitch flies the speed down to
          // the touch, the throttle the path (the hold-off's own pitch law alone left the showcase Cub at +2 deg, 1.10 Vs0)
          if (ap.stolFld || ap.feelFld) thC = Math.max(thC, thFlare0 + (flCap - thFlare0) * clamp((1 - Math.max(0, aglG) / flH0) / (A.flareStolK ?? 0.5), 0, 1));
          // THE FEEL ARRIVAL'S REFLEX (traced 9 Nov: the Carbon Cub SS at 614 kg, aft CG, held the three-point ramp past its stall -
          // 14.3 m/s, the left wing dropping to 28 deg against the ailerons' stop, a 3 m/s touch and a 180 deg ground loop): a wing
          // going in the flare is the stall, and the pilot gives the back pressure up - the attitude asked for 1 deg under the one
          // flown while the bank is past feelBankStall (3 deg), until the wing flies again
          if (ap.feelFld && !ap.stolFld && Math.abs(sim.out.roll || 0) > (A.feelBankStall ?? 0.052)) thC = Math.min(thC, th - 0.017);
          // the pull: a firmer inner loop and the rotation's integrator authority
          SV.pitchK = A.flarePK ?? 2.0; SV.pitchDK = A.flareDK ?? 1.0;
          SV.IthMaxT = A.rotateIMax ?? 0.30; SV.IthGain = A.flareIth ?? 0.4;
          // STOL-PILOT (G3862's review: "reach a three-point touch or drop the claim"): ON A STOL FLARE THE STICK COMES ALL THE
          // WAY BACK - the integrator's authority the stick's whole travel (deStol) and its wind flareStolIth 1.5 /rad/s. The
          // hold-off's 0.30 at 0.4 held the showcase Cub at +6.7 deg on 0.25-0.34 of stick (P x 5 deg of error), the mains first
          // at 12.0 m/s; at 1.5 the nose reaches the three-point attitude: three-point at 11.3 m/s (0.93 Vs0), 1.38 m/s, 27 m
          // (1.0: 11.6, 30 m; 3.0 bounced at 2.1 m/s)
          // STOL-PILOT-3 (A0 + PILOT's review of a8dbda45e: "in gusty air don't force the full-stall three-point"): ...BUT NOT IN
          // GUSTY AIR. With the day's gust over stolGustMax (0.75 m/s: the planner's gustAt spread, ap.appr.gust - the gusty leg
          // GATE STOL flies reads 1.1, a third inside it) the STOL flare keeps the hold-off's integrator: the touch keeps some
          // of the gust's increment over the stall (the approach carries half of it, Vref + gust / 2) instead of a full-stall
          // arrival a gust can drop a wing out of. Measured at 1,4 m/s, gust 0.6: the full-stall flare met a -8.6 deg wing drop
          // in the last metre at 0.97 Vs0, a main first at 1.8 m/s, a 16 cm hop; the hold-off's: one touch at 12.3 m/s (1.02
          // Vs0), -1.1 deg, 1.34 m/s, 29 m. Calm (and under 0.75 m/s of spread): as before
          if ((ap.stolFld || ap.feelFld) && !(ap.appr && ap.appr.gust > (A.stolGustMax ?? 0.75))) { SV.IthMaxT = A.deStol ?? 0.70; SV.IthGain = A.flareStolIth ?? 1.5; }
          // WS-109 (the user, 29 Nov, the Chinook onto 02/20: "almost no flaring, so quite a hard touchdown"): ON A HIGH THRUST LINE
          // (no cushion of power, above) THE NOSE THAT DOES NOT COME UP TO THE ATTITUDE ASKED WHILE IT SINKS FASTER THAN ASKED IS
          // PULLED UP AT ONCE. The servo holds the attitude on its integrator alone (no trim term), and the hold-off's 0.4 /rad/s
          // winds 0.01 of stick a second on 1.8 deg of error: the stock Chinook peaked at +1.8 deg of the +3.4 asked, then, the
          // speed bleeding 18.5 -> 17.4 m/s, sagged to +0.6 on 0.05-0.17 of stick (0.70 there to take) and met the ground at
          // 1.5 m/s. More than flareSagTh (1 deg) under the attitude asked, the nose not rising and more than 0.2 m/s past the
          // sink asked, the integrator winds at flareSagIth. Not on a line with the cushion: fired there (from the peak's sag,
          // at 1.5-8) it flipped the Jodel Student at HOME at 4.9-6.7 m/s
          // (gain 4: 1.37 m/s calm, 1.65 breeze; 10: 1.24 / 1.60. Fired whenever the nose was slow to close the gap it pulled the
          // sink to -0.4 at 3.5 m, floated and bled the speed: 1.41-1.82 - the pull alone does not land it: flareNoPushHi above)
          if (highThrust && q <= 0 && th < thC - (A.flareSagTh ?? 0.017) && ev > 0.2) SV.IthGain = Math.max(SV.IthGain ?? 0, A.flareSagIth ?? 10);
          flDbg = { vsC, vsE, thC, sinkF, cap: flCap };   // the trace's FLARE columns (pilot_trace: hdotC = vsC, thC)
          // PILOT-REDS (GATE TOUR 5, the user's Cub w3 > tw_ski, 22 Dec): ...AND NEVER SLOWER THAN THE WING FLIES. The round-out
          // onto the slope asks the attitude parallel to it on power (SPD at 0.95 VAppr): with the short arrival (WS-112's energy
          // plan not kept where the round-out's climb fits the sheet's, 4f1063914) the Cub onto Skyline's 14 % at 700 m held
          // 11.7 -> 17.7 deg asked on the nose-over cap's 0.8 of power, bled 15.6 -> 12.6 m/s (0.88 Vs0), dropped its right wing
          // to 16 deg against the aileron's stop in the last metre and touched 14.6 deg off the roll - the push up the hill
          // swung it through 18 deg each way, parked it 135 m short of the top, and the next departure could not line up from
          // there (three plans, 'taxi-lost'). Under 1.05 Vs0 (flareSlopeFloorK) the attitude asked is held a degree under the
          // one flown: the slope met a little sooner, on a flying wing - 13.5 m/s, 1.23 m/s, rolled to the top
          if (altG > 0 && !upF && V < (A.flareSlopeFloorK ?? 1.05) * (sheetOf() && sheetOf().Vs0 ? sheetOf().Vs0 : vr / 0.99)) thC = Math.min(thC, th - 0.017);
          if (altG > 0) engage(decrab ? 'DECRAB' : 'LOC', 'PITCH', 'SPD', { pitch: thC, bank: 0.10, ias: 0.95 * ap.VAppr });   // GTRAM: the round-out onto the slope is flown on power
          else if (sim.hydro) {
            // G3079 (FLOATS-FIX; PERSONA-2 G2462's law, alone): ON THE WATER THE FLARE IS FLOWN ON POWER (FAA-H-8083-23, the
            // seaplane handbook: the touchdown in a slightly nose-high attitude at a low rate of descent, power controlling
            // it). The throttle stays where the approach had it and a PI on the sink trims it: closed at the flare's start,
            // the floats' nose fell, the sink grew and the hull met the water hard - the skip, then the flip
            // (G3077: ONE water flare - PERSONA-2 G2462's and FLOATS-FIX G3079's are this same law, merged once)
            const eS = vsC - flVsF;   // > 0: sinking faster than asked
            flWI = clamp(flWI + (A.flareWaterI ?? 0.10) * eS * dt, -flThr0, 0.4);
            engage(decrab ? 'DECRAB' : 'LOC', 'PITCH', 'SET', { pitch: thC, bank: 0.10, thr: clamp(flThr0 + (A.flareWaterP ?? 0.25) * eS + flWI, 0, Math.min(1, flThr0 + 0.4)) });
          }
          // WS-109: ...AND SO IS A HIGH THRUST LINE'S (no assist there to cushion the idle flare): the stock Chinook's hold-off sat
          // on its three-point cap (3.4 deg; the nose 2.5) from 3.7 m down, the sink asked 0.70 and flown 0.95-1.21 on idle -
          // touched at 1.19-1.71 m/s whatever the pull (the reflex, the no-push margin). The approach throttle kept and trimmed on
          // the sink (up to flareHiThrUp, 0.15, over it: the line pitches the nose down on more), closed at the touch
          else if (ap.stolFld || ap.feelFld || highThrust) {
            // STOL-PILOT: A STOL FLARE IS FLOWN ON POWER (the bush pilot's "dragged in" arrival; FAA-H-8083-3: the power
            // holds the sink while the attitude comes up, closed at the touch). Measured on the showcase Cub: on the idle
            // flare G970's slow-arrival cushion (apAssist, 0.40 under 1.15 Vs0) held 13.7 m/s = 1.13 Vs0 to the wheels; with
            // the cushion off the tail had no authority without its slipstream - 0.65 of stick held the nose at -3 deg and
            // it met the ground at 2.8 m/s. (This branch flies the throttle SET: the cushion, an IDLE mode's, never runs.) The approach throttle is kept and a PI on the sink trims it (the water flare's law, G3079), the
            // stick's whole travel (deStol) brings the three-point attitude and the wing bleeds to its touchdown speed
            const eS = vsC - flVsF;
            // (a high thrust line's power never under the approach's: ballooned to 5.9 m by an 8-11 deg overshoot, the Chinook
            // Student's throttle trimmed to 0 on the climb, the speed bled 20 -> 15 m/s and it fell in at 3.0 m/s, 30 Nov)
            const thLo = (highThrust && !ap.stolFld && !ap.feelFld) ? (A.flareHiFloorK ?? 1) * flThr0 : 0;
            flWI = clamp(flWI + (A.flareStolI ?? 0.10) * eS * dt, thLo - flThr0, 0.4);
            // THE FEEL ARRIVAL's power is capped at the approach's + feelThrUp (0.1): traced 9 Nov, the STOL flare's +0.4 brought
            // the Carbon Cub SS's throttle from 0 to 0.56 at 14.5 m/s and the torque rolled the slow wing 26 deg against the
            // ailerons' stop - the ground loop the old record read as a 20 m stop
            const thrUp = (ap.feelFld && !ap.stolFld) ? (A.feelThrUp ?? 0.1) : (!ap.stolFld && highThrust) ? (A.flareHiThrUp ?? 0.15) : 0.4;
            engage(decrab ? 'DECRAB' : 'LOC', 'PITCH', 'SET', { pitch: thC, bank: 0.10, thr: clamp(flThr0 + (A.flareStolP ?? 0.25) * eS + flWI, thLo, Math.min(1, flThr0 + thrUp)) });
          }
          else engage(decrab ? 'DECRAB' : 'LOC', 'PITCH', 'IDLE', { pitch: thC, bank: 0.10, idle: A.flareThr ?? 0 });
        }
        if (onG > 0) {
          go('ROLLOUT'); bounceT = 0; bounceOn = false;
          // FLARE-RISE 5: the decrab's rudder - the crosswind's - handed to the ground's heading law (39b groundSteer). Only the
          // decrab's: any other rudder at the touch holds no wind (flare-2's WS109 4, the Expert Jodel's hop into Mountainside's
          // 31 % on the push's power: whatever rudder the hop held, handed on, tipped it into a 37 deg swing and a park 78 m short)
          if (AF.lat === 'DECRAB' && Number.isFinite(c.dr)) SV.gHand = c.dr;
          SV.pitchK = SV.pitchDK = 1; SV.IthMaxT = 0.15; SV.IthGain = null;
          // G381: a three-point arrival (the attitude at or above the rest
          // attitude, less 3 deg) is pinned from the first frame
          tdThree = !trike && th > (thRest != null ? thRest : A.liftoffTh) - 0.05;
          ap.tdInfo = { sink: -vcg[1], z: sCr, x: sAl, V, drift: -vcg[0] * F.uz + vcg[2] * F.ux, three: tdThree, th };
        }
        break;
      }

      case 'ROLLOUT': {
        // THE FEEL STOP's hands, taken at the touch (a new roll-out: its clock restarted): the stick where the flare left it,
        // the brake off, the touchdown speed and the mass transfer's (A.feelVmtK of it, 0.6: the elevator's tail-down force
        // goes as V^2, and at 0.6 Vtd it holds a third of what it held at the touch)
        if (feelOn() && (!feelS || phaseT < feelS.lastT)) {
          const de0 = Math.max(0.15, Math.min(A.deStol ?? 0.70, SV.aDe || 0.35));
          feelS = { Vtd: Math.max(V, 1), Vmt: (A.feelVmtK ?? 0.6) * Math.max(V, 1), de0, de: de0, b: 0, light: false, lastT: 0 };
        }
        if (feelS) feelS.lastT = phaseT;
        if (flatRoll) {
          // G630.1: the slow roll to the level part (see the stop below)
          const dRem = (flatRoll.x - cg[0]) * flatRoll.ux + (flatRoll.z - cg[2]) * flatRoll.uz;
          if (flatRoll.climb) {
            // WS-112: UP THE HILL ON POWER, NEVER BACK DOWN IT. The ground speed held to slopeRollV (3 m/s), easing to the
            // top (0.5 m/s2 of stop): the throttle a rate on the error from where it is, up to the nose-over cap - a pilot
            // opens it as the hill slows the roll. Moving back down the hill (0.2 m/s back along the roll), or on the cap
            // and still under 0.5 m/s for 2 s: the throttle closed, the brakes on, and parked there (STOPPED holds them)
            // The roll is taken over AT THE TOUCH (the arming below), not once it has slowed: on w4's 33 % a Jodel (static
            // T/W 0.23) cannot start up from a standstill - it reaches the top only on the speed it landed with plus full
            // power all the way. So the speed held is the one the RISE LEFT needs (the top's height over here, and 5 % of
            // rolling drag, as energy: sqrt(2 g dh)), never under slopeRollV, eased to stop at the top; the throttle is the
            // grade's own share (feed-forward, (grade + 0.04) / T0W) plus the rate on the error; the brakes come on only
            // where the hill and 0.5 m/s2 would not stop it short of the top (the old 0.3 of brake over gsp + 1.5 m/s
            // braked a Jodel the hill was already stopping)
            const vF = A.slopeRollV ?? 3, gA = 9.81, ease = Math.sqrt(2 * 0.5 * Math.max(0, dRem - 1.5));
            const rise = Math.max(0, (flatRoll.hTop ?? groundH(cg[0], cg[2])) - groundH(cg[0], cg[2]));
            const vNeed = Math.sqrt(2 * gA * (rise + 0.05 * Math.max(0, dRem)));
            const gsp = rise > 1 && flatRoll.steep ? Math.max(vF, vNeed) : Math.min(vF, ease);
            const vAl = vcg[0] * flatRoll.ux + vcg[2] * flatRoll.uz, cap = Math.min(1, GP.cap);
            const ff = clamp((Math.max(0, gGrade) + 0.04) / Math.max(0.05, T0W), 0, cap);
            flatRoll.thrI = clamp((flatRoll.thrI ?? 0) + (A.slopeRollK ?? 0.6) * (gsp - Vg) * dt, -ff, cap);
            flatRoll.thr = clamp(ff + flatRoll.thrI, 0, cap);
            // WS-112 ALTI-ENERGY (the user 30 Nov: "sometimes max power ... it's the energy you get into the landing and the
            // subsequent push that needs to be right"): WITH A RISE STILL TO CLIMB AND NO MORE THAN 2 m/s (slopePushV) OVER THE
            // SPEED IT NEEDS, THE PUSH IS FULL - the rate law above opened the throttle 0.6 a second while the hill took the
            // speed; the integrator left at the full push so nothing jumps when the law takes the last metres
            if (rise > 1 && Vg < vNeed + (A.slopePushV ?? 2)) { flatRoll.thrI = cap - ff; flatRoll.thr = cap; }
            flatRoll.capT = flatRoll.thr > cap - 0.02 && Vg < 0.5 ? (flatRoll.capT || 0) + dt : 0;
            // (...AND NEVER ON A GROUND LOOP: the nose more than slopeLoopDeg (20) off the roll's line, the push is dropped and the
            // aeroplane parked on the brakes. The doctored Cub onto Skyline (GATE ALTIPORT row 3) looped 30 deg at 12 m/s, the push
            // drove it on off the strip into the trees and it broke up; master closed the throttle there and stopped)
            const nh = Math.hypot(nose[0], nose[1]) || 1, loop = (nose[0] * flatRoll.ux + nose[1] * flatRoll.uz) / nh < CORE_MATH.cos((A.slopeLoopDeg ?? 20) * Math.PI / 180);
            const back = vAl < -0.2, stuck = flatRoll.capT > 2;
            // PILOT-REDS (23 Dec, GATE WS109 jodel:w4:student 'capsized, 0 GA'): ...AND JUDGED ON ITS WHEELS ONLY. The push comes in
            // at the first wheel down (ALTI-ENERGY), and a touch at 16 m/s into Mountainside's 31 % throws the Jodel off it again
            // (vs +8 m/s at the touch, 2.9 m over the slope, the pitch to 48-51 deg on the wheels' own kick). In that hop the nose
            // swings with the bank, and the park read it as a ground loop: the throttle shut 2.7 m up at 9 m/s, the stalled wing
            // dropped the nose with no wash over the elevator, it met the 17 deg grade nose first (9.5 deg against it) and went over
            // on its back. Off its wheels the push flies the hop down onto the rising ground (WS-112's own word for a hop off an
            // altiport); the loop, the roll back and the stall are judged once a wheel is down again. (Bisected: b180fa2d6's
            // continuous path tangent moved the flight's touch by 0.8 s and exposed it; the control parked in its hop too, banked
            // 19 deg, and survived by luck - 'parked-loop', 94 m short)
            if ((back || stuck || loop) && dRem >= 3 && onG >= 1) {
              ap.slopePark = true; ap.report.slopeRoll = { end: loop ? 'parked-loop' : back ? 'parked-back' : 'parked-stuck', short: Math.round(dRem) };
              engage('RWY', 'DE', 'SET', { de: A.taxiDe ?? 0.30, thr: 0 }); c.brake = 1;
              say('slope-parked', (loop ? 'the nose swung off the roll' : back ? 'rolling back down the grade' : 'full power will not climb the grade') + ' - stopped on the brakes ' + Math.round(dRem) + ' m short of the top');
              ap.report.outcome = ap.report.outcome || 'completed';
              go('STOPPED'); break;
            }
            // ...AND PINNED ON ITS WHEELS WHILE IT IS FAST: over the tail-up speed (a tricycle: 0.6 Vr) the attitude the take-off roll
            // holds (thTailUp; a tricycle's rolloutTh), plus the slope's own, not the taxi's stick back. Touched at 21 m/s on full
            // power with 0.30 of back stick the Jodel flew off again - 50-60 deg of pitch, 7-14 m over the slope, the speed gone
            // into the zoom and stalled back on 98 m short of w4's top, 65 m short of Skyline's park
            if (V > (trike ? 0.6 * (A.VRot || 18) : (A.VTailUp ?? 0.6 * (A.VRot || 18))))
              engage('RWY', 'PITCH', 'SET', { pitch: Math.atan(Math.max(0, gGrade)) + (trike ? (A.rolloutTh ?? 0.035) : (A.thTailUp ?? 0.02)), thr: flatRoll.thr });
            else engage('RWY', 'DE', 'SET', { de: A.taxiDe ?? 0.30, thr: flatRoll.thr });
            const aStop = 0.5 + gA * rise / Math.max(5, dRem);
            // (never braked on the full push, nor a taildragger with its tail up: at Ardent the touch at 18 m/s took full power AND
            // 0.3 of brake - 1.1 g of stop and the Jodel stood on its nose, both personas capsized; the hill and the closing
            // throttle slow it to the tail-down speed first)
            const tailUp = !trike && V > (A.VTailUp ?? 0.6 * (A.VRot || 18));
            c.brake = !tailUp && flatRoll.thr < cap - 0.02 && Vg > Math.sqrt(2 * aStop * Math.max(0, dRem - 1.5)) + 1.5 ? 0.3 : 0;
            setStatus('rolling up to the top of the strip', [cond('to the top', Math.round(Math.max(0, dRem)), 2, dRem < 2, 'm'), cond('ground speed', Vg, gsp, Vg >= gsp - 0.5, 'm/s')]);
            if (dRem < 2 || (dRem < 6 && Vg < 0.3) || ap.t - flatRoll.t0 > 120) {
              if (dRem < 6) say('slope-top', 'at the top of the strip');
              ap.report.slopeRoll = { end: dRem < 6 ? 'top' : 'timeout', short: Math.round(Math.max(0, dRem)) };
              ap.report.outcome = ap.report.outcome || 'completed';
              go(ap.arrive && !(ap.report.landing && ap.report.landing.onStrip === false) && planTaxiIn(cg, nose) ? 'TAXI' : 'STOPPED');
            }
            break;
          }
          engage('RWY', 'DE', 'TAXI', { de: A.taxiDe ?? 0.30, gsp: Math.min(0.6 * taxiV, Math.sqrt(2 * 0.5 * Math.max(0, dRem - 1.5))) });
          setStatus('rolling on to the level part of the strip', [cond('to the level part', Math.round(Math.max(0, dRem)), 2, dRem < 2, 'm')]);
          // G3327: ...and a grade the taxi cannot climb (Vg under 0.3 m/s for 6 s, once the roll has had 5 s to start) is
          // parked on, the brakes on - a pilot does not sit with the throttle open on a hill the aeroplane will not climb
          flatRoll.stuckT = (Vg < 0.3 && ap.t - flatRoll.t0 > 5) ? (flatRoll.stuckT || 0) + dt : 0;
          if (flatRoll.stuckT > 6 && dRem >= 6) { say('slope-parked', 'the grade is too steep to taxi up - parked on the brakes ' + Math.round(dRem) + ' m short of the level part'); c.brake = 1; }
          if (dRem < 2 || (dRem < 6 && Vg < 0.3) || flatRoll.stuckT > 6 || ap.t - flatRoll.t0 > 90) {
            // WS-112: the taxi on to the level part reports how it ended, as the power roll above does (GATE WS109 row 4:
            // the Student Jodel at Skyline landed long, stopped on 3.7 %, and the taxi parked it on the brakes 10 m short)
            ap.report.slopeRoll = ap.report.slopeRoll || { end: dRem < 6 ? 'top' : flatRoll.stuckT > 6 ? 'parked-taxi' : 'timeout', short: Math.round(Math.max(0, dRem)) };
            ap.report.outcome = ap.report.outcome || 'completed';
            go(ap.arrive && !(ap.report.landing && ap.report.landing.onStrip === false) && planTaxiIn(cg, nose) ? 'TAXI' : 'STOPPED');   // TAXI-HOME
          }
          break;
        }
        // G3329 (AP-ADAPT, t66 capsize): THE PEDALS ARE CENTRED BEFORE THE WATER RUDDERS COME DOWN (the seaplane handbook).
        // The rule drops the blades the instant the water speed falls under WR_UP_V, at whatever the pedal holds: the float
        // Cessna's 8 kt roll-out (t66-int) sat on -0.95 of air rudder against the weathercock from 15 to 10 m/s, the blades
        // bit at full travel, the nose swung 29 deg in 0.9 s and it rolled over. Under WR_UP_V they stay up until the pedal
        // is inside 0.3 (or the boat walks, 0.25 WR_UP_V), then come down for good; go() gives the handle back to the rule
        if (sim.hydro) {
          const wrV = typeof WR_UP_V === 'number' ? WR_UP_V : 12;
          if (!wrLanded && Vg < wrV && (Math.abs(c.dr || 0) < 0.3 || Vg < 0.25 * wrV)) wrLanded = true;
          if (!wrLanded) { c.wr = 0; wrHold = true; } else if (wrHold) { c.wr = null; wrHold = false; }
        }
        // G3079 (FLOATS-FIX; PERSONA-2 G2462's): ON THE WATER THE ATTITUDE IS HELD WHILE THE HULL PLANES (FAA-H-8083-23: after
        // the touchdown the back pressure comes in gradually as the seaplane slows off the step) - full back stick the instant
        // the floats touched threw the Wipline C172 to +16 deg and off the water for 3 s; held to 0.7 Vs0, then the laws below.
        // On a float Cessna whose sheet rolls out as a trike too (the de-rotation's 2 deg nose-down pinned the bows in)
        const VsW = sheetOf() && sheetOf().Vs0 ? sheetOf().Vs0 : (A.VRot || 18) / 0.99;
        // G3330 (WATER-SKIP, 20 Oct - the float Cessna on the game's 8 kt leg, t66: a touch at 1.46 Vs skipped six times, the hull
        // a metre clear, the bank 4 -> 32 deg, a float caught and it rolled over; the same touch skipping under 0.45 m survives):
        // IN A SKIP THE AEROPLANE IS FLYING. Off the water after the touch (no float wet, still over 0.7 Vs0) the wings are flown
        // LEVEL by the air's roll law (the roll-out's ground law steers a hull, not a wing), the touch attitude held, and a
        // little power (0.15) cushions the next contact instead of a closed throttle dropping it on a float (FAA-H-8083-23:
        // a skip is not landed again off its top - the attitude held, power to soften, then idle once settled)
        // G3471 (T-P1 BOUNCE; the user's DC-3, 24 Oct: "it thought it was rolling out while it actually bumped, it went up and
        // then crashed"): ON LAND TOO, A BOUNCE IS FLOWN. ROLLOUT begins at the first contact; a hop off it (every wheel off,
        // the wheels over 0.3 m for 0.15 s, still over 0.7 Vs0) ran the ground laws in the air - the DC-3 entered ROLLOUT at
        // 2.5 m on a wheel's kiss, the taildragger's full-back stick and the closed throttle ballooned it to 7.7 m at 16.5 deg,
        // it mushed down at 4.6 m/s and broke up on the second hit. In the hop: G3330's skip law (wings level, the touch
        // attitude, 0.15 of power to cushion the next contact, no brakes); a hop past bounceGA (2 m) or still climbing at a
        // metre is not landed off its top - round again (twice, then committed: held as a hop). Only a hop past 0.3 m changes
        // anything: a wheel's flicker on the roll-out rolls on as before
        if (!sim.hydro) {
          bounceT = onG === 0 && aglG > (A.bounceH ?? 0.3) && V > 0.7 * VsW ? bounceT + dt : 0;
          if (bounceT > 0.15) bounceOn = true; else if (onG > 0) bounceOn = false;
          // WS-112: ...BUT NOT OFF AN ALTIPORT. Landed one way, uphill, into the mountain: the Jodel's Student bounced 1.7 m on
          // Mountainside Strip at 17 m/s, went round up the 30 % hill, slowed to 4.5 m/s and capsized. There the hop is flown
          // down onto the rising ground (the skip law's cushion), as a committed landing is
          if (bounceOn && (ap.gaN || 0) < 2 && !committed && !(ap.route.to && ap.route.to.altiport) && (aglG > (A.bounceGA ?? 2.0) || (vcg[1] > 1.0 && aglG > 1.0))) {
            goAround('bounced ' + aglG.toFixed(1) + ' m off the touch at ' + V.toFixed(1) + ' m/s'); break;
          }
        }
        if (bounceOn) engage('LOC', 'PITCH', 'SET', { thr: A.bounceThr ?? 0.15, pitch: Math.min(ap.tdInfo ? ap.tdInfo.th : th, flCap), bank: 0.05 });
        else if (sim.hydro && onG === 0 && V > 0.7 * VsW) engage('LOC', 'PITCH', 'SET', { thr: A.waterSkipThr ?? 0.15, pitch: Math.min(ap.tdInfo ? ap.tdInfo.th : th, flCap), bank: 0.05 });
        else if (sim.hydro && V > 0.7 * VsW) engage('RWY', 'PITCH', 'SET', { thr: 0, pitch: Math.min(ap.tdInfo ? ap.tdInfo.th : th, flCap) });
        else if (trike) {
          // P1.B soft: the nosewheel stays off to 0.7 Vs, then full up
          const soft = ap.appr && ap.appr.technique === 'soft';
          if (V > (soft ? 0.7 * (sheetOf() && sheetOf().Vs0 ? sheetOf().Vs0 : (A.VRot || 18) / 0.99) : (A.VDerotate ?? 20))) engage('RWY', 'PITCH', 'SET', { pitch: A.rolloutTh ?? 0.035, thr: 0 });
          else engage('RWY', 'DE', 'SET', { de: soft ? 0.35 : 0.15, thr: 0 });
        } else if (A.flareMode !== 'ramp' && A.flareMode !== 'vs') {
          // G381: AFTER THE HOLD-OFF THE TAIL COMES DOWN AT ONCE. The stick
          // comes back the moment the wing cannot fly it again (1.15 VRot;
          // full back stick at 1.35 Vs lifted the cub off for six seconds),
          // the arrival attitude held until then — three-point or wheels
          // first alike. The wheel-landing hold (tail up on -0.05 until
          // VTailDown) belongs to the ramp flare's 1.3-1.4 Vs arrivals: at
          // the hold-off's 1.05-1.2 Vs it kept the tailwheel off the ground
          // for six seconds in a crosswind, the rudder alone weaving against
          // the weathercock (+/-9 deg, saturating), and the tail dropped
          // onto a heading 8 deg off — an 88 deg ground loop on the stearman
          // in 2 m/s across. The tailwheel steers from the first second now.
          // (G3077: PERSONA-2 G2462's water hold is the one above, G3079's - merged once)
          // STOL-PILOT: A STOL ROLL-OUT IS HELD WITH THE STICK FULLY BACK - from the touch on a three-point arrival, from
          // the moment the wing cannot fly it again otherwise (the tail kept down under the full brakes: AOPA, the POHs'
          // short-field roll-out)
          // THE FEEL STOP, THE STICK (the user): "you do a progressive move with the stick towards you, but the more you
          // brake, the lower your speed, the more you pull towards you to avoid the nose over" - from where the flare left
          // it, at most 0.6 /s (snatched at the touch it bounces), its target rising with the brake held and the speed
          // lost, to the stick's whole travel; the instant the tail goes light it is full back
          if (feelOn() && feelS) {
            const deFull = A.deStol ?? 0.70;
            const lost = Math.max(0, Math.min(1, (feelS.Vtd - V) / Math.max(1, feelS.Vtd - feelS.Vmt)));
            const deT = feelS.light ? deFull : feelS.de0 + (deFull - feelS.de0) * Math.max(feelS.b / Math.max(0.01, A.brakeFeelMax ?? 1.0), lost);
            feelS.de = feelS.light ? deFull : feelS.de + Math.max(-0.6 * dt, Math.min(0.6 * dt, deT - feelS.de));
            engage('RWY', 'DE', 'SET', { thr: 0, de: feelS.de });
          }
          else if (ap.stolFld && (tdThree || V < 1.15 * (A.VRot || 18))) engage('RWY', 'DE', 'SET', { thr: 0, de: A.deStol ?? 0.70 });
          else if (V < 1.15 * (A.VRot || 18)) engage('RWY', 'DE', 'SET', { thr: 0, de: 0.35 });
          else engage('RWY', 'PITCH', 'SET', { thr: 0, pitch: Math.min(ap.tdInfo ? ap.tdInfo.th : th, flCap) });
        } else engage('RWY', 'DE', 'SET', { thr: 0, de: V > (A.VTailDown ?? A.VTailUp) ? -0.05
                    : (th > (A.thPinMax ?? 0.26) ? 0.05 : V > (A.VPinFull ?? 0) ? 0.14 : 0.35) });
        // G381.1: A TRICYCLE BRAKES AS SOON AS THE NOSEWHEEL IS DOWN. VBrakeOn
        // (0.75 Vs) is the taildragger's rule — brake hard with the tail up
        // and it noses over — and a trike landed fast (the drawn-tail
        // Caravan-alike at 1.6 Vs) rolled 836 m waiting for it, stopping 8 m
        // from the end of an 1100 m strip.
        // P1.B: the technique — short: the brakes from the moment every
        // wheel is down, the ramp twice as quick; soft: none until the
        // aeroplane is walking (0.5 Vs), the nose held off by the elevator
        // laws above (full up on a taildragger; a trike derotates late)
        const tq = ap.appr ? ap.appr.technique : 'normal';
        if (tq === 'soft') { if (Vg < 0.5 * (sheetOf() && sheetOf().Vs0 ? sheetOf().Vs0 : (A.VRot || 18) / 0.99)) brakeRamp = Math.min(brakeRamp + 0.5 * A.brakeRampRate * dt, 0.5 * A.brakeMax); }
        else if (tq === 'short' && feelOn() && feelS) {
          // THE FEEL STOP, THE BRAKES (the user): "you touch very nicely, you start braking ... almost immediately" but
          // progressively ("not completely at the beginning, otherwise you would bump up"); "as the plane slows down you will
          // have a transfer of mass around a certain speed, and that is really where you have to ease up on the brakes ...
          // softly" with the stick full back; "once you are really slow and you have lost almost all your energy, then you can
          // again try and brake a little". The feel is the tail: going light is the pitch half a degree under the three-point
          // attitude (eased at 1.5 /s); off the ground (the tailwheel's contact) the brakes come off at 3 /s
          const WCf = typeof sim.wheelContacts === 'function' ? sim.wheelContacts() : null;
          const thR = thRest != null ? thRest : A.liftoffTh;
          const up = !!(WCf && !WCf.tw && onG >= 1 && phaseT > 0.5);
          feelS.light = up || th < thR - (A.feelTh ?? 0.009);
          const bMax = A.brakeFeelMax ?? 1.0;
          const bT = Vg < (A.feelVend ?? 2.0) ? (A.brakeFeelEnd ?? 0.5)      // the last metres: a little again
                   : Vg < feelS.Vmt ? (A.brakeFeelMt ?? 0.45)                  // the mass transfer: eased, softly
                   : bMax;
          if (up) feelS.b = Math.max(0, feelS.b - 3.0 * dt);
          else if (feelS.light) feelS.b = Math.max(0, feelS.b - 1.5 * dt);
          else if (onG >= 2 && phaseT > (A.feelBrakeDelay ?? 0.3)) feelS.b = feelS.b < bT ? Math.min(bT, feelS.b + (A.brakeFeelRate ?? 0.8) * dt) : Math.max(bT, feelS.b - 0.8 * dt);
          brakeRamp = feelS.b;
        }
        else if (tq === 'short') {
          // G1936: A SHORT FIELD IS BRAKED TO THE LIMIT, the stick full back - the user's Cub three-point from 19 m/s on
          // HOME's grass: 152 m at the 0.3 every landing brakes to, 128 m at full brake, no nose-over (pitch never
          // under +2.1 deg). The limit is the TAIL: the moment a taildragger's tailwheel leaves the ground (or a
          // tricycle's nose pitches 3 deg under its rest) the brake comes off at once and winds back slowly
          const WCb = typeof sim.wheelContacts === 'function' ? sim.wheelContacts() : null;
          const tailRising = trike ? (thRest != null && th < thRest - 0.05) : !!(WCb && !WCb.tw && onG >= 1 && phaseT > 0.5);
          if (tailRising) brakeRamp = Math.max(0, brakeRamp - 3.0 * dt);
          // STOL-PILOT: on a STOL landing the brakes come on at once (brakeStolRate 1.0 /s: the limit in a second, the
          // tail's guard above still lets them off): the flaps going up (the roll-out's default) put the weight on the wheels
          else if (onG >= 3 || Vg < A.VBrakeOn) brakeRamp = Math.min(brakeRamp + (ap.stolFld ? (A.brakeStolRate ?? 1.0) : 2 * A.brakeRampRate) * dt, brakeShort);
        }
        else if (Vg < A.VBrakeOn || (trike && onG >= 3 && (V < (A.VDerotate ?? 20) || rollLeft() < 1.3 * stopDist(Vg))))
          brakeRamp = Math.min(brakeRamp + A.brakeRampRate * dt, A.brakeMax);
        // (G2500, CESSNA-VREF: ...OR AS SOON AS THE STRIP LEFT IS NOT 1.3 x THE STOP. The load door's metal Cessna touched
        // Tamgas Hill at 31 m/s and rolled 300 m of its 520 unbraked waiting for VDerotate (22 m/s); on a long runway
        // nothing changes)
        // G381.1: THROUGH A SKIP THE PILOT KEEPS FLYING IT. A bounce in a
        // crosswind put the wheels back in the air for a second, the ground
        // law's rudder let the nose weathercock 10 deg while nothing steered,
        // and the tailwheel then swung it (cub, 2 m/s across: 10.7 deg). Off
        // the wheels in the first seconds the flare's DECRAB flies the
        // lateral — wings level, the nose held on the centreline — until the
        // wheels are back.
        if (onG === 0 && phaseT < 6 && AF.lat === 'RWY') { AF.lat = 'DECRAB'; ap.trackHold = true; }
        if (bounceOn) brakeRamp = 0;   // G3471: no brake waiting for the next contact
        c.brake = brakeRamp * Math.min(1, Math.max(0, (Vg - A.VBrakeRelease) / 2.0));
        setStatus('rolling out', [cond('ground speed', Vg, A.VStop, Vg < A.VStop, 'm/s')]);
        // the landing, written at the first stop (or, WS-112, where the roll goes on up a hill on power)
        const landRep = () => {
          if (ap.tdInfo && !flatRoll) ap.report.landing = {
            run: Math.round(Math.abs(sAl - ap.tdInfo.x)),
            sink: Math.round(ap.tdInfo.sink * 100) / 100,
            V: Math.round(ap.tdInfo.V * 10) / 10,
            offCentre: Math.round(ap.tdInfo.z * 10) / 10,
            pastAim: Math.round(ap.tdInfo.x - ap.xAim),
            k: F.k, three: !!ap.tdInfo.three,
          };
          // G1936: THE LANDING IS ON THE STRIP OR IT IS SAID - 'completed' was written for a Cub that stopped 63 m
          // past East Point's end in the trees. The touch and the stop against the strip's two ends along the frame
          {
            const to = ap.route.to, sEnd = (to.x - F.ox) * F.ux + (to.z - F.oz) * F.uz + to.len / 2, sThr0 = sEnd - to.len;
            const onS = ap.tdInfo.x >= sThr0 - 2 && sAl <= sEnd + 2 && Math.abs(sCr) <= (to.wid || 30) / 2 + 2;
            if (ap.report.landing) { ap.report.landing.onStrip = onS; ap.report.landing.tdIn = Math.round(ap.tdInfo.x - sThr0); ap.report.landing.stopLeft = Math.round(sEnd - sAl); }
            if (!onS) say('off-the-strip', 'touched ' + Math.round(ap.tdInfo.x - sThr0) + ' m in, stopped ' + Math.round(sAl - sEnd) + ' m past the end of ' + Math.round(to.len) + ' m (' + Math.round(Math.abs(sCr)) + ' m off the centreline)');
          }
        };
        // WS-112: ROLLING UP A HILL, THE POWER COMES IN AT THE TOUCH. Firmly on the wheels (no hop, the mains and a second
        // down) on a grade over 3 % with a top still ahead (topAhead): the landing is written and the roll goes on up to the
        // top on power (flatRoll.climb, above) - armed only once slowed under 5 m/s, a Jodel (T/W 0.23) on w4's 33 % had
        // already lost the speed it needed, stopped mid-way and (handed 0.25 of brake) rolled back down it. A hill full power
        // CAN climb from a standstill (top.steep false: the Cabin Strip's 7.7 %) is armed as before, under slopeRollV + 2,
        // after the ordinary braked roll-out
        // WS-112 ALTI-ENERGY (the user 30 Nov: "push the throttle directly when touching down"): ON AN UPHILL'S ENERGY PLAN
        // (ap.appr.up) THE ROLL IS TAKEN AT THE FIRST WHEEL DOWN, every hill - on w4 the half second of idle after the touch
        // (onG 2 and phaseT 0.5) cost the Jodel 2 m/s it never got back
        const upNow = !!(ap.appr && ap.appr.up);
        if (!flatRoll && !bounceOn && !sim.hydro && (upNow ? onG >= 1 : onG >= 2 && phaseT > 0.5) && ap.tdInfo && gGrade > 0.03) {
          const top = topAhead();
          if (top && (upNow || top.steep || Vg < (A.slopeRollV ?? 3) + 2)) {
            landRep(); flatRoll = top; flatRoll.thr = c.thr; ap.budget = Math.max(ap.budget || 0, ap.t + 120);
            say('slope', 'rolling up a ' + (gGrade * 100).toFixed(1) + ' % grade - power on to the top, ' + Math.round(top.d) + ' m'); break;
          }
        }
        if (Vg < A.VStop || phaseT > 120) {
          landRep();
          // G630.1: ON A SLOPED STRIP, ROLL ON TO THE LEVEL PART (the Jolene
          // playtest: "on inclined runways, the pilot should try and reach
          // the flat part before stopping"). Stopped on a grade past 1.5 %,
          // the pilot looks down the strip still ahead (to 25 m short of its
          // end, 400 m at most) for ground under 1 %, and taxis there. None
          // ahead (the whole strip is the hill — the matrix's up4 / dn4) and
          // it stops where it is, as before; the landing is judged at the
          // first stop either way.
          if (!flatRoll && phaseT <= 120) flatRoll = flatAhead();
          // G3327 (GRADE-ROLLOUT, 19 Oct: Rufus at the Cabin Strip landed well, 244 m left, then 'gave-up, still in ROLLOUT' -
          // the flight's budget ran out on the slow roll up the 7.7 % grade): the landing is MADE here - the roll to the level
          // part is a taxi, given its own time (120 s) past the flight's budget
          if (flatRoll) { ap.budget = Math.max(ap.budget || 0, ap.t + 120); say('slope', 'stopped on a ' + (Math.abs(gGrade) * 100).toFixed(1) + ' % grade — rolling ' + Math.round(flatRoll.d) + ' m on to the level part'); break; }
          ap.report.outcome = ap.report.outcome || 'completed';
          go(ap.arrive && !(ap.report.landing && ap.report.landing.onStrip === false) && planTaxiIn(cg, nose) ? 'TAXI' : 'STOPPED');   // TAXI-HOME
        }
        break;
      }

      case 'STOPPED':
        flatRoll = null;
        engage('NONE', 'DE', 'SET', { de: 0.35, thr: 0 });
        // WS-112: STOPPED ON A GRADE IS STOPPED ON THE BRAKES - 0.25 of them let the Jodel stopped on w4's 30 % roll back
        // down it (and G3327's 'slope-parked' set 1 for a frame before this took it back). Over 2 % (or parked by the
        // climb above) the brakes are full; on the level the old 0.25
        c.brake = ap.slopePark || Math.abs(gGrade) > 0.02 ? 1 : 0.25;
        setStatus('stopped', []);
        break;

      default:
        // an unknown phase (a manual-flight re-latch): back to a known one
        if (onG > 0) go('ROLLOUT'); else go('CLIMB');
        break;
    }
    if (!BX.on) { apply(); flapsTo(flapTgt); if (PRA) humanise(dt, onG, aglG); }
    // GLIDER-AIRBRAKE: the handle (a build with airbrakes only) - held through the flare, FULL out on the roll and stopped
    // (the lift dumped, the wheel drum on the handle's end of travel), in for every other phase
    if (!BX.on && sim.ctl && 'airbrake' in sim.ctl && ap.phase !== 'GLIDE' && ap.phase !== 'FLARE') {
      if (ap.phase === 'ROLLOUT' || ap.phase === 'STOPPED') { if (glideKind === 'glider' && onG > 0) sim.ctl.airbrake = 1; }   // (a bounce keeps what it had)
      else sim.ctl.airbrake = 0;
    }
    // GLIDER-WATER: the valve the pilot opened is shut again once the flight is on to anything but the glide down and its landing
    if (waterOpen && sim.ctl && 'dump' in sim.ctl && !['GLIDE', 'FLARE', 'ROLLOUT', 'STOPPED'].includes(ap.phase)) { sim.ctl.dump = 0; waterOpen = false; }   // G1943: a profile's hands (the expert's are the servos')
    // G1880 (DMG-FLOATTO): THE PORPOISE DAMPED BY BOTH HANDS on a high thrust line's water take-off (39b S.porpoise):
    // the run and the lift-off on floats, until CLIMB; the power's ceiling and the stick's damping over what the laws
    // above set (nothing anywhere else: the base's controls to the bit)
    SV.porpoise(!BX.on && !!sim.hydro && (ap.phase === 'ROLL' || ap.phase === 'LIFTOFF'), THRUST_LEVER);
    // the servo slew on the axes the pilot owns; a hand-flown axis (the box
    // with that mode released) passes through and the servo tracks it, so
    // nothing jumps when the box takes the axis
    const ownV = !BX.on || AF.vert !== 'OFF', ownL = !BX.on || AF.lat !== 'OFF';
    SV.slew(ownV, ownL);
    if (ap.phase === 'DOWNWIND' && phaseT > 8 && onG === 0 && ap.report) {
      trimAcc.n += dt; trimAcc.de += SV.aDe * dt;
      ap.report.trimDe = Math.round(trimAcc.de / trimAcc.n * 1000) / 1000;
    }
    SV.endStep();
    ap.dbg = { e, th, ph, q, beta, V, alt: cg[1], z: sCr, s: sAl, agl, aglG, grade: gGrade, thRest, flCap, tecs: AF.vert === 'TECS' ? tecsDbg : null, fl: ap.phase === 'FLARE' ? flDbg : null,
               xt: taxiXT, sRem: taxiSRem, tailUp: tailUpNow, piv: piv ? piv.hdg : null, pivN: pivN,
               kap: AF.lat === 'PATH' && pathDbg ? pathDbg.kap : 0 };   // P1.F: the path's curvature under the aeroplane (a fillet is not a wander — the matrix reads it)
    // the measurements a panel reads (ap.instruments), SI
    ap._m = { ias: V, tas: Vt, gs: Vg, alt: cg[1], agl, aglT, vs: vcg[1], pitch: th, bank: ph,
              hdg: PILOT_UNITS.deg(Math.atan2(nose[1], nose[0])),
              trk: tl2 > 0.5 ? PILOT_UNITS.deg(Math.atan2(vcg[2], vcg[0])) : null,
              beta, x: cg[0], z: cg[2], onGround: onG, t: ap.t };
    // G710: THE PLAN, published (see ap.intent above)
    const IN_ = ap.intent, TD = AF.vert === 'TECS' ? tecsDbg : null;
    IN_.phase = phRun; IN_.legs = phRun === 'ROUTE' ? legsRun : ap.legs; IN_.legI = legRun;
    IN_.to = pubN; IN_.x = pubX; IN_.z = pubZ;
    IN_.h = pubH; IN_.hField = pubH != null ? pubH - ap.altRef : null;
    IN_.hGround = (pubH != null && pubX != null && world && typeof world.terrainH === 'function') ? pubH - groundH(pubX, pubZ) : IN_.hField;
    IN_.vs = vcg[1]; IN_.vsCmd = TD ? TD.hdotC : null;
    IN_.vsUp = TD ? TD.vsUp : tClimbMax; IN_.vsDn = TD ? TD.vsDn : -Math.max(3.0, 1.5 * tSinkIdle);
    IN_.climbMax = tClimbMax; IN_.sinkIdle = tSinkIdle;
    IN_.path = (onG === 0 && ap.legs) ? airPath : null; IN_.pathI = airPathI;
    IN_.taxi = ap.path || null;
    IN_.route = ap.drawn;   // G2120: the drawn route's state (the record, the legs, the active point, the captures, the hold)
  };
  return ap;
}
