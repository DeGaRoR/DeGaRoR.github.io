// ============================================================
// THE RUDDER ASSIST (WS-291, the user 10 / 23 Dec, started 30 Dec: "Yes start on rudder assist pls") - a foot on the
// rudder for a player who flies stick and throttle only. The design: flydiy-notes/plans/WS-291-RUDDER-ASSIST-2026-12-23.md.
//
// NOTHING NEW IS INVENTED: the laws are the autopilot's own (39b_servos.js, one module under every pilot): a private
// makeServos fed the sim's sensing each step, its rudder read off a scratch ctl and ADDED to the player's (pedal + rudder
// trim), never written over them. The autopilot never runs this; it is called only while the hand flies (sim_host.js
// H.step, app.js script()), and at OFF it is not called at all: the aeroplane flies today's code to the bit.
//
// PIECE 1: THE GROUND. A take-off run (the throttle past RA_THR_ROLL on the wheels) and a landing roll (the first touch after
// RA_AIR_S off them) are held on a LINE by the autopilot's groundSteer (the propeller's torque, P-factor and swirl, the
// crosswind's weathercock, a taildragger's tail coming up; its tail-state schedule, its integral under power):
//   THE RUNWAY'S DIRECTION (the user, 30 Dec 20:1x: "It should hold the direction of the runway"): standing on a strip
//   (38b flightWhere: 'runway') with the nose within RA_RWY_DEG of either of its directions, the line is the strip's
//   direction nearer the nose - a crooked line-up straightened on the roll, the target turned from the nose onto the
//   strip at RA_STRAIGHT (no jerk at throttle-up); the same after a landing. 'pos' also brings the wheels slowly back to
//   the middle (the aim RA_LOOK ahead on the centreline, the autopilot's own track-hold shape); 'dir' holds the direction
//   only. (Every strip on record is straight - a record with a bend has no field for it yet - so its one direction.)
//   NO STRIP UNDER IT (the water, a field, a road): the heading at throttle-up, the track at the touch.
// A taxi under RA_THR_ROLL only DAMPS (the yaw rate to zero, the player steers the turns). The air: nothing yet (piece 2) -
// off the wheels the share fades out over RA_FADE_AIR.
//
// THE PLAYER'S FEET WIN: the share fades to 0 within RA_FADE_OUT while the pedal moves, or while it is held past
// RA_PED_TURN (a turn asked); it comes back over RA_FADE_IN once the pedal is still, ON TOP OF the pedal held (the user's
// own log: a steady boot held and the aeroplane still ran away). While it fades no law runs (its integrals are not wound
// against the player). Back on a strip it returns to the strip's direction, turned onto it at RA_STRAIGHT; with the nose
// more than RA_RWY_DEG off the strip (aimed off it on purpose) it lets go: the run is only damped. Off a strip: the heading
// the player left the nose on.
//
// THE MODE AND THE STRENGTH (the user, 30 Dec 20:1x: "direction only, or direction and position, and then the percentage
// of assist"): mode 'off' (not called) | 'dir' (Direction: the runway's direction) | 'pos' (Direction and position: back to
// the middle as well, and the toe brake past the rudder's stop - groundSteer's own rule, under power); strength 0.1..1
// scales what the assist adds (1 = the autopilot's own feet; less: the loop's gains scaled, its integral still trims to
// zero error). Signs as 39b: dr > 0 nose left; brakeD > 0 yaws as dr > 0 does.
// ============================================================
const RA_MODES = ['dir', 'pos'];   // 'off' is no call at all
const RA_THR_ROLL = 0.3;     // the throttle past which a ground run is a take-off run (the autopilot's own steer integral: 39b c.thr > 0.3)
const RA_VTAXI = 3.0;        // m/s: a landing roll is over (a walk: the player taxis)
const RA_FADE_OUT = 0.3;     // s: the share to 0 while the pedal moves
const RA_FADE_IN = 1.0;      // s: and back once it is still
const RA_FADE_AIR = 1.0;     // s: off the wheels (piece 1 has no air law): the ground's rudder let go gently
const RA_PED_MOVE = 0.5;     // /s: a pedal moving faster than this is the player's foot (a pad's rest noise is ~0.1 /s)
const RA_PED_TURN = 0.5;     // a pedal held past this is a turn asked: the assist stays out
const RA_AIR_S = 0.5;        // s off the wheels before a touch is a landing (a bounce on the take-off run is not)
const RA_RWY_DEG = 30;       // the nose within this of a strip's direction: the strip's line (A0 / the user, 30 Dec)
const RA_STRAIGHT = 3 / 57.29577951308232;   // rad/s: the target turned from the nose onto the strip (a crooked line-up)
const RA_LOOK = 150;         // m: FULL's aim on the centreline ahead (back to the middle slowly)
const RA_LOOK_MAX = 5 / 57.29577951308232;   // ...never more than this off the strip's direction

function makeRudderAssist(sim, def, world) {
  const P = (def && def.params) || {}, A = P.ap || {};
  // the aeroplane's geometry, as 43_pilot.js reads it (the trike's nosewheel, the taildragger's rotation, the follower's
  // wheelbase and steering angle - STEER-2's steerAt under ?steer=new, so the assist steers with whichever steering flies)
  const trike = A.rolloutMode === 'trike' || (P.twSteer || 0.5) < 0;
  const rotateTD = !trike && (A.rotate != null ? !!A.rotate : true);
  const TW = (() => {
    const N = def.nodes, R = def.refs;
    let Lwb = 4.0;
    if (R && R.mains && R.mains.length && R.tw != null && R.tw >= 0) {
      const mx = R.mains.reduce((s, i) => s + N[i].p[0], 0) / R.mains.length;
      Lwb = Math.max(0.5, Math.abs(N[R.tw].p[0] - mx));
    }
    const T = { Lwb, steer: Math.abs(P.twSteer || 0.5) };
    if (typeof steerNewOn === 'function' && steerNewOn()) T.steerAt = v => steerMax(def, v);
    return T;
  })();
  // the servos' own aeroplane: the sim itself (its out, wheels, mass, water read live) with a scratch ctl of the assist's
  const sc = { de: 0, da: 0, dr: 0, thr: 0, brake: 0, brakeD: 0 };
  const fsim = Object.create(sim);
  Object.defineProperty(fsim, 'ctl', { value: sc });
  let t = 0;
  // THE BAND THE TRIM WINDS IN, AT THE STRENGTH (the second cloud run, 30 Dec: Direction 50 % left the C172 65 m off in 3 m/s
  // across, its heading 20 deg off - groundSteer winds its standing rudder only within steerIBand (0.10 rad) of the line, and
  // a loop half as firm stands twice as far off, so it never wound). The servos read their gains through def.params.ap first
  // (39b g()): here a copy whose steerIBand is the plane's over the strength - at 100 % the autopilot's own, to the bit
  let kNow = 1;
  const A0 = (def && def.params && def.params.ap) || {};
  const apS = Object.create(A0);
  Object.defineProperty(apS, 'steerIBand', { get: () => (A0.steerIBand ?? SERVO_GAINS.steerIBand) / kNow });
  const defS = Object.create(def);
  defS.params = Object.create(def.params || {}); defS.params.ap = apS;
  const SV = makeServos(fsim, defS, { pilot: 'pilot', now: () => t, trike, rotateTD, TW,
    features: { trimCalm: true, groundP1D: true, xwBank: true, water: true } });
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const wrap = a => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
  // R.rw: the strip held { x, z, dx, dz } (its centre, the direction flown along it), null off a strip
  const R = { mode: 'taxi', share: 0, brakeD: 0, fade: 0, law: 0, lawI: 0, lawBD: 0, hT: null, hGoal: null, thRest: null, rw: null };
  let pedPrev = null, movedT = -1e9, airT = 0, relatch = false;

  // the strip under the aeroplane and its direction nearer the nose, if the nose is within RA_RWY_DEG of it
  const stripOf = (x, z, hNose) => {
    if (!world || typeof flightWhere !== 'function') return null;
    const W = flightWhere(world, x, z);
    if (!W || W.kind !== 'runway' || !W.aero) return null;
    const a = W.aero, h0 = a.hdg || 0;
    const d0 = wrap(h0 - hNose), d1 = wrap(h0 + Math.PI - hNose);
    const h = Math.abs(d0) <= Math.abs(d1) ? h0 : h0 + Math.PI;
    if (Math.abs(wrap(h - hNose)) > RA_RWY_DEG / 57.29577951308232) return null;
    return { x: a.x, z: a.z, dx: Math.cos(h), dz: Math.sin(h), h: wrap(h) };
  };
  // the line to hold from here: the strip's (turned onto at RA_STRAIGHT from hFrom), else hFrom itself
  const latch = (cg, hNose, hFrom) => {
    R.rw = stripOf(cg[0], cg[2], hNose);
    R.hT = hFrom; R.hGoal = R.rw ? R.rw.h : hFrom;
  };

  // one step, after the hand wrote ctl (dr = pedal + trim, brake, brakeD, thr, da): `ped` the pedal alone (ctl units, the
  // trim not in it), `mode` 'off' | 'dir' | 'pos', `strength` 0.1..1 (absent: 1). Returns the share added to ctl.dr
  R.step = (dt, ctl, ped, mode, strength, lim) => {
    if (!RA_MODES.includes(mode)) { R.share = 0; R.brakeD = 0; return 0; }
    const k = Math.max(0.1, Math.min(1, Number.isFinite(strength) ? strength : 1)), pos = mode === 'pos';
    kNow = k;
    t += dt;
    const [xA, yU, zR] = sim.axes();
    const vcg = sim.cgVel(), cg = sim.cgPos(), o = sim.out || {}, onG = sim.wheelsOnGround();
    const Vg = Math.hypot(vcg[0], vcg[1], vcg[2]);
    const Vt = Math.hypot(vcg[0] - (o.windX || 0), vcg[1] - (o.windY || 0), vcg[2] - (o.windZ || 0));
    const V = Vt * (o.easK || 1);
    let nx = -xA[0], nz = -xA[2];
    const nL = Math.hypot(nx, nz) || 1e-9; nx /= nL; nz /= nL;
    const hNose = Math.atan2(nz, nx), tl = Math.hypot(vcg[0], vcg[2]);
    const hTrack = tl > 5 ? Math.atan2(vcg[2], vcg[0]) : hNose;
    const thRaw = Math.asin(clamp(-xA[1], -1, 1)), phRaw = Math.atan2(-zR[1], yU[1]);
    // THE FOOT: moving, or held into a turn
    const p = Number.isFinite(ped) ? ped : 0;
    if (pedPrev !== null && Math.abs(p - pedPrev) > RA_PED_MOVE * dt) movedT = t;
    pedPrev = p;
    const busy = t - movedT < RA_FADE_OUT || Math.abs(p) >= RA_PED_TURN;
    if (busy) relatch = true;
    // THE MODE: the take-off run from the throttle past RA_THR_ROLL on the wheels, the landing roll from a touch after
    // RA_AIR_S off them, the taxi otherwise
    const thr = ctl.thr || 0;
    if (onG > 0) {
      if (airT > RA_AIR_S) { R.mode = 'roll'; latch(cg, hNose, hTrack); R.thRest = thRaw; }
      else if (thr > RA_THR_ROLL && R.mode === 'taxi') { R.mode = 'tko'; latch(cg, hNose, hNose); R.thRest = thRaw; }
      if (R.mode === 'roll' && thr > RA_THR_ROLL) R.mode = 'tko';                     // a touch-and-go: the line it rolls on
      else if (R.mode === 'roll' && Vg < RA_VTAXI) R.mode = 'taxi';
      else if (R.mode === 'tko' && thr <= RA_THR_ROLL) R.mode = Vg > RA_VTAXI ? 'roll' : 'taxi';   // a rejected run rolls out on its line
      airT = 0;
    } else { airT += dt; if (airT > RA_AIR_S) R.mode = 'air'; }
    const run = R.mode === 'tko' || R.mode === 'roll';
    // the player let go: back to the strip's direction (from the nose, at RA_STRAIGHT) - or, aimed more than RA_RWY_DEG off
    // it, let go of the line (damped only); off a strip, the heading they left the nose on
    if (!busy && relatch) {
      relatch = false;
      if (run && R.hT != null) {
        if (R.rw) { if (stripOf(cg[0], cg[2], hNose)) { R.hT = hNose; R.hGoal = R.rw.h; } else { R.hT = null; R.rw = null; } }
        else R.hT = R.hGoal = hNose;
      }
    }
    const line = run && R.hT != null;
    if (line) {
      // the target turned onto the strip's direction (a crooked line-up, a return), then FULL's aim on the centreline
      R.hT = wrap(R.hT + clamp(wrap(R.hGoal - R.hT), -RA_STRAIGHT * dt, RA_STRAIGHT * dt));
    }
    let tgtH = line ? R.hT : 0;
    if (line && R.rw && pos) {
      const rx = cg[0] - R.rw.x, rz = cg[2] - R.rw.z, lat = -rx * R.rw.dz + rz * R.rw.dx;   // + left of the strip's middle
      tgtH = wrap(tgtH + clamp(Math.atan2(-lat, RA_LOOK), -RA_LOOK_MAX, RA_LOOK_MAX));
    }
    // THE SENSING, the autopilot's (43_pilot.js ap.update): the target's angle from the nose (the line on a run; a fixed
    // reference elsewhere, so the rate terms read the yaw rate), from the track, the attitudes, the slip
    const tx = Math.cos(tgtH), tz = Math.sin(tgtH);
    const e = Math.atan2(tz * nx - tx * nz, tx * nx + tz * nz);
    let eA = e;
    if (tl > 5) { const kx = vcg[0] / tl, kz = vcg[2] / tl; eA = Math.atan2(tz * kx - tx * kz, tx * kx + tz * kz); }
    const beta = (vcg[0] * zR[0] + vcg[1] * zR[1] + vcg[2] * zR[2]) / Math.max(Vt, 5);
    SV.sense(dt, e, eA, line ? tgtH : 0, thRaw, phRaw, beta, V, Vg, vcg[1], onG);
    // THE LAW, on the wheels while the foot rests (frozen, not wound, while it works; off the wheels the last one fades)
    if (!busy && onG > 0) {
      sc.de = ctl.de || 0; sc.da = ctl.da || 0; sc.thr = thr; sc.brake = ctl.brake || 0; sc.brakeD = 0; sc.dr = 0;
      if (line) {
        // the strip's frame for the into-wind aileron and the crosswind's rudder (groundSteer's F), else the line's
        const F = R.rw ? { ux: R.rw.dx, uz: R.rw.dz } : { ux: tx, uz: tz };
        SV.groundSteer(R.thRest, F); R.law = sc.dr; R.lawI = SV.drTrim || 0; R.lawBD = sc.brakeD || 0;
      } else { const kD = SV.steerK(false)[1]; R.law = clamp(-kD * SV.eR, -0.45, 0.45); R.lawI = 0; R.lawBD = 0; }
    }
    const fT = busy || onG === 0 ? 0 : 1;
    const tau = busy ? RA_FADE_OUT : (onG === 0 ? RA_FADE_AIR : RA_FADE_IN);
    R.fade += clamp(fT - R.fade, -dt / tau, dt / tau);
    // THE STRENGTH IS THE FIRMNESS (the first cloud run, 30 Dec: the whole share at 50 % left the C172 42 m off its line in
    // calm air, 97 m in 3 m/s across, the heading 9-25 deg off - half the standing rudder cannot hold a standing yaw, and the
    // integral that would wind the rest stops past steerIBand of error). Whatever holds a run straight must, on average, add
    // ALL of the standing rudder (the engine's swirl, the crosswind); the strength scales the CORRECTIONS on top of it (the
    // law less its trim, groundSteer's -gI): 100 % the autopilot's feet to the bit, 50 % half as firm, ending as straight
    R.share = R.fade * (k * (R.law - R.lawI) + R.lawI);
    R.brakeD = pos ? k * R.fade * R.lawBD : 0;
    const L = Number.isFinite(lim) && lim > 0 && lim < 1 ? lim : 1;   // (TRAVEL-TRY: the hand's own stop under ?travel=real)
    ctl.dr = clamp((ctl.dr || 0) + R.share, -L, L);
    if (R.brakeD) ctl.brakeD = clamp((ctl.brakeD || 0) + R.brakeD, -1, 1);
    return R.share;
  };
  return R;
}
