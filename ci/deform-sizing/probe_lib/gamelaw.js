// gamelaw.js - the flight probes' CONTROLS (deform-sizing ITEM 1, 23 Dec 2026, Deform on A0's ask).
//
// BY DEFAULT EVERY PROBE FLIES ON THE GAME'S OWN CONTROL LAWS, or on FROZEN controls. The probes' own elevator / aileron /
// rudder loops (deform-ringfleet / -divergence / -flutterlive: an unfiltered PI+D at the frame rate, no servo slew) run ONLY
// with --ownloop, and then EVERY line the probe prints is prefixed "OWN LOOP | " (console.log is wrapped here, so no
// line escapes the label). Reason: deform-flutterlive showed that loop drives the airframes' lightly damped modes (the
// Jodel's 6.3 Hz antisym bending-roll mode through the roll-rate term; the Chinook's tail through the elevator) -
// ringfleet's "1.2 V_D: every airframe breaks first" and divergence's capture breaks came from it (WITHDRAWN by Deform).
//
// THE GAME'S LAWS = flight_core's makeServos (39b_servos.js), the servo set THE pilot (43_pilot.js makePilot) flies on,
// built exactly as makePilot builds it ({ pilot: 'pilot' }, features trimCalm, airborne deTop 0.35) with the card's own
// def.params.ap gains:
//   sense(): the attitude filter (attFilt), the rate filter (rateFilt), the wrapped rates;
//   pitch:   'VS'    holdVS(vs)        - the game's vertical-speed hold (ALT / VS modes),
//            'PITCH' holdPitch(th)     - the game's pitch hold (PITCH mode; thC slewed at pitchCmdSlew, PI + D, the
//                                        G1949 pump relief, deMin..0.35);
//   roll:    rollTo(0)                 - the game's wings-level (rollP, rollD, +-daMax 0.30, the bank slew);
//   throttle 'SPD'   speedThrottle(V)  - the game's speed-on-throttle (SPD), or a fixed lever;
//   rudder:  0 (the game's air laterals (HDG / TRK / NAV) fly no rudder; its slip law is not in makeServos);
//   slew():  the servo slew on every axis the pilot owns (ap.slew x the profile's smoothness 1, Expert).
// THE ONE THING THE GAME HAS NOT: a held power-off dive at a set speed (its FLC, speed on pitch, is clamped to 0.02..thMax,
// a climb law). For a held dive the probe SELECTS a pitch ('PITCH' mode) from its own SLOW speed loop (an outer PI on the
// airspeed, as before) and the game's pitch hold flies it: the elevator, the ailerons and the rudder are the game's.
// Each probe prints which: "controls: GAME LAWS (...)" / "controls: FROZEN (...)" / "OWN LOOP | ...".
'use strict';
const path = require('path');

const OWN = process.argv.includes('--ownloop');
if (OWN && !console.log.__ownLabelled) {
  const L = console.log.bind(console);
  console.log = (...a) => L('OWN LOOP | ' + a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' ').replace(/\n/g, '\nOWN LOOP | '));
  console.log.__ownLabelled = true;
}

// game(sim, def, C): one game servo set on this sim. step(dt, cmd) with cmd:
//   { vert: 'VS', vs } | { vert: 'PITCH', th } | { vert: 'FROZEN', de }   (the elevator)
//   { thr: number } | { thr: 'SPD', V }                                     (the throttle)
//   { lat: 'LEVEL' (default) | 'FROZEN', da, dr }                           (ailerons, rudder)
// sets sim.ctl and returns { de, da, dr, thr }.
function game(sim, def, C) {
  let t = 0;
  const SV = C.makeServos(sim, def, { pilot: 'pilot', now: () => t, features: { trimCalm: true, deTop: () => 0.35 } });
  const c = sim.ctl;
  let first = true;
  function step(dt, cmd) {
    t += dt;
    const out = sim.out, vcg = sim.cgVel(), Vg = Math.hypot(vcg[0], vcg[1], vcg[2]);
    const V = (out.V || Vg) * (out.easK || 1);
    if (first) { SV.relatch(); first = false; }
    SV.sense(dt, 0, 0, out.hdg || 0, out.pitch, out.roll, 0, V, Vg, vcg[1], 0);
    // throttle
    if (cmd.thr === 'SPD') SV.speedThrottle(cmd.V); else c.thr = cmd.thr || 0;
    // elevator
    let ownV = true;
    if (cmd.vert === 'VS') SV.holdVS(cmd.vs || 0, cmd.thMax == null ? 0.16 : cmd.thMax);
    else if (cmd.vert === 'PITCH') SV.holdPitch(cmd.th);
    else { c.de = cmd.de || 0; ownV = false; }
    // ailerons + rudder
    let ownL = true;
    if (cmd.lat === 'FROZEN') { c.da = cmd.da || 0; c.dr = cmd.dr || 0; ownL = false; }
    else { SV.rollTo(0); c.dr = 0; }
    SV.slew(ownV, ownL);
    SV.endStep();
    return { de: c.de, da: c.da, dr: c.dr, thr: c.thr };
  }
  return { step, SV, label: 'GAME LAWS (flight_core makeServos, pilot tune, card ap gains: pitchP ' + g(def, 'pitchP') + ' pitchD ' + g(def, 'pitchD') + ' rollP ' + g(def, 'rollP') + ' rollD ' + g(def, 'rollD') + ' slew ' + g(def, 'slew') + ')' };
}
function g(def, k) { const A = (def.params && def.params.ap) || {}; return A[k] == null ? 'default' : +(+A[k]).toFixed(3); }

// the mode a probe runs in: 'own' with --ownloop, 'frozen' with --frozen, else 'game'
const MODE = OWN ? 'own' : process.argv.includes('--frozen') ? 'frozen' : 'game';
module.exports = { OWN, MODE, game };
