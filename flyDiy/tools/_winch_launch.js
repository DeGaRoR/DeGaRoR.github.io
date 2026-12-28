// THE WINCH LAUNCH IN NODE - ONE HELPER (REDS 23 Dec; A0: "reuse the WINCH gate's launch code (a shared helper, not a
// copy)"). GATE WINCH's launch() and GATE ARCHETYPES (a card whose game birth has no engine) both fly it from here:
//   lineUp(W, sim, def, a, x, z, dx, dz)  the glider set at (x, z) on aerodrome a, its nose along (dx, dz) - placeAtLineup,
//                                          2 s to settle, turned round if it stands the wrong way; returns the heading
//   rig(W, sim, def, o)                   every engine's key off; src/vehicle/winch.js's drum o.L m ahead of the hook on
//                                          (o.dx, o.dz), its fairlead over the ground there; the line from the hook (the
//                                          driver holds the larger of 1.6 Vs and 1.15 x the pilot's climb speed), the
//                                          winch driver's hands; o = { L, dx, dz, weak, relDeg, noLine, wingRunner }
//   drive(K, ap, dt, t, relT)             one frame before the step: the line's before(), the game's pilot re-engaged at
//                                          CLIMB 2 s after the release (the page's handover), else the hands up the line;
//                                          returns what the hands returned (null once the pilot has it)
// The caller steps the sim, calls K.line.after(dt) and notes the release (relT) itself - GATE WINCH keeps its rows' own
// measurements between those calls, in the order they always ran.
'use strict';
const path = require('path');
const C = require(path.join(__dirname, 'flight_core.js'));
const WI = require(path.join(__dirname, '..', 'src', 'vehicle', 'winch.js'));

function lineUp(W, sim, def, a, x, z, dx, dz) {
  let hdg = Math.atan2(dz, dx);
  C.placeAtLineup(sim, a, { x, z, hdg }, W, def.refs); for (let i = 0; i < 120; i++) sim.step(1 / 60);
  const xA = sim.axes()[0];
  if (-xA[0] * dx - xA[2] * dz < 0) { sim.reset(0); hdg += Math.PI; C.placeAtLineup(sim, a, { x, z, hdg }, W, def.refs); for (let i = 0; i < 120; i++) sim.step(1 / 60); }
  return hdg;
}

function rig(W, sim, def, o) {
  sim.setEngine(0, { key: 'off' });
  const hook = WI.winchHookNodes(sim); let hx = 0, hz = 0; hook.nodes.forEach((i, k) => { hx += sim.p[i * 3] * hook.w[k]; hz += sim.p[i * 3 + 2] * hook.w[k]; });
  const ax = hx + o.dx * o.L, az = hz + o.dz * o.L, anchor = [ax, W.terrainH(ax, az) + WI.WINCH_FAIRLEAD.y, az];
  const sheet = C.machineSheet(def), Vs = sheet.Vs, vT = Math.max(1.6 * Vs, def.params.ap.VClimb * 1.15);
  const wn = WI.makeWinch({ anchor });
  const line = o.noLine ? null : WI.makeWinchLine(sim, wn, { hook, weak: o.weak, relDeg: o.relDeg, vTarget: vT, groundAt: (x, z) => W.terrainH(x, z) });
  const hands = WI.makeWinchHands(sim, { ground: W.terrainH(hx, hz), vMin: 1.25 * Vs, wingRunner: o.wingRunner });
  return { hook, hx, hz, anchor, Vs, vT, wn, line, hands, handed: null };
}

function drive(K, ap, dt, t, relT) {
  if (K.line) K.line.before();
  if (ap && !K.handed && K.line && !K.line.on && relT !== null && t - relT > 2) { K.handed = { t }; ap.reEngage({ phase: 'CLIMB' }); }
  if (K.handed) { ap.update(dt); return null; }
  return K.hands(K.line, dt);
}

module.exports = { lineUp, rig, drive };
