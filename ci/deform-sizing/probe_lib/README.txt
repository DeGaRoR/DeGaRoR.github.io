probe_lib/ - the flight-probe library (deform-sizing ITEM 1, 23 Dec 2026, Deform on A0's ask).
BY DEFAULT EVERY PROBE FLIES ON THE GAME'S OWN CONTROL LAWS (gamelaw.js -> flight_core makeServos, the servo set 43_pilot's makePilot flies, pilot tune,
the card's def.params.ap gains) OR ON FROZEN CONTROLS. The probes' own elevator / aileron / rudder loops run only with --ownloop, and then every printed
line is prefixed "OWN LOOP | ". Each probe prints a "controls: ..." line and carries .controls in its RESULT.
  gamelaw.js   the switch (--ownloop / --frozen) + game(sim, def, C).step(dt, { vert: VS|PITCH|FROZEN, thr: n|'SPD', lat: LEVEL|FROZEN })
  arch_lib.js  trimCapture: the game's pitch hold on the pitch the probe's slow speed loop selects, wings-level, rudder 0 (was: inner PI+D, -1.2 roll - 0.4 p)
  dv_hold.js   held dive: the same (game) | --frozen --de=x | --ownloop
  dv_cap.js    the dive capture with logging: the same
  fl_fly.js    level = game VS 0 + SPD throttle + wings-level; hold = as dv_hold; frozen unchanged; --gameail/--gameelev (my re-implementations) only with --ownloop
  rf_ring.js / rf_ring2.js  capture by trimCapture (game); the held elevator (--holdE / auto) = the game's pitch hold on th0, ailerons/rudder frozen
  tm_ring.js   --hold = the game's pitch hold + wings-level
  tm_lib.js, tm_modes.js, fl_modal.js: fly nothing (modal / assembly), copied unchanged so the directory is whole.
The game has no power-off speed hold in a dive (FLC, speed on pitch, is clamped 0.02..thMax, a climb law), so a held dive SELECTS a pitch from the probe's
slow outer speed loop and the game's pitch hold flies it.
Smoke (Jodel 0.5 V_D, smoke/): default hold DECAYS sigma -0.135, level DECAYS -0.104, dv_hold held clean; --ownloop hold GROWS +1.431 (the old result, labelled).
WITHDRAWN by Deform (came from the own loop): deform-ringfleet "1.2 V_D: every airframe breaks first"; deform-divergence's capture breaks.
