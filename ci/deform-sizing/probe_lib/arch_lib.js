// arch_lib.js - deform-archmodes: the shared set-up for parts 2-4 (the Archaeopteryx in still air, damage on, certificate attached)
'use strict';
const path = require('path'), fs = require('fs');
const ROOT = process.cwd(), T = path.join(ROOT, 'tools');
const C = require(path.join(T, 'flight_core.js')), LB = require(path.join(T, '_load_build.js')), IN = require(path.join(T, 'island_node.js'));
const FILE = 'builds/archaeopteryx_2026-11-10.json';
const W = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });
W.setWind(null);                                                    // still air: setWind(null) -> mode 'zero'
const H = W.aerodromes.find(a => a.id === 'HOME');
function newDef() { const def = C.buildGen(C.genMigrateSpec(LB.gameSpec(JSON.parse(fs.readFileSync(path.join(ROOT, FILE), 'utf8'))))); C.genCertAttach(def); return def; }
// airborne as _glide_check.js's airborne(): settled at HOME's line-up, the settled shape moved to h m over the ground, level, at V along hdg
function airborne(def, h, V, motor) {
  const sim = C.makeSim(def, W); sim.reset(0);
  C.placeAtLineup(sim, H, { x: H.x, z: H.z, hdg: H.hdg }, W, def.refs); for (let i = 0; i < 60; i++) sim.step(1 / 60);
  const P = Float64Array.from(sim.p), cg = sim.cgPos(), x = H.x, z = H.z, y = W.terrainH(x, z) + h, hdg = H.hdg;
  sim.reset(0);
  const fx = Math.cos(hdg), fz = Math.sin(hdg);
  for (let i = 0; i < sim.n; i++) { sim.p[i * 3] = P[i * 3] - cg[0] + x; sim.p[i * 3 + 1] = P[i * 3 + 1] - cg[1] + y; sim.p[i * 3 + 2] = P[i * 3 + 2] - cg[2] + z;
    sim.v[i * 3] = fx * V; sim.v[i * 3 + 1] = 0; sim.v[i * 3 + 2] = fz * V; }
  for (let i = 0; i < sim.eng.length; i++) sim.setEngine(i, motor ? { key: 'both', running: true } : { key: 'off' });
  return sim;
}
// a member's axial force as the beam pass computes it: k (L - L0) + c vrel (a slack wire 0)
function axialF(sim, bi) { const b = sim.beams[bi], p = sim.p, v = sim.v, a3 = b.a * 3, b3 = b.b * 3;
  let dx = p[b3] - p[a3], dy = p[b3 + 1] - p[a3 + 1], dz = p[b3 + 2] - p[a3 + 2]; const L = Math.hypot(dx, dy, dz) || 1e-9; dx /= L; dy /= L; dz /= L;
  const vrel = (v[b3] - v[a3]) * dx + (v[b3 + 1] - v[a3 + 1]) * dy + (v[b3 + 2] - v[a3 + 2]) * dz;
  return (b.tens && L <= b.L0) ? 0 : b.k * (L - b.L0) + b.c * vrel; }
module.exports = { C, LB, IN, W, H, FILE, newDef, airborne, axialF };
// deform-sizing ITEM 1: THE CAPTURE FLIES ON THE GAME'S LAWS BY DEFAULT (gamelaw.js): the probe's slow outer loop SELECTS the pitch
// attitude from the airspeed error and the game's pitch hold (makeServos holdPitch), wings-level (rollTo 0) and servo slew fly the
// elevator and ailerons, rudder 0. The old capture loop (inner PI+D elevator, -1.2 roll - 0.4 p ailerons, 0.3 r rudder) only with
// --ownloop (every printed line then "OWN LOOP | "). The result carries .controls = the label.
const GL = require(path.join(__dirname, 'gamelaw.js'));
// TRIM CAPTURE (how the aeroplane is held at 1 g level at Vt): a capture controller flies it for Tcap s - the elevator holds
// the airspeed (PI on V - Vt, with pitch-rate damping), the ailerons hold the wings level (P on roll, D on roll rate), the
// rudder damps the yaw rate - and then hands over: the controls are FROZEN at their means over the last Tavg s. Returns
// the frozen controls and the state at hand-over. motor: the engine on at throttle thr, else off.
function trimCapture(def, o) {
  // (deform-ringfleet: o.V0 + o.Tramp -> the speed asked ramps linearly from V0 to V over Tramp s, starting level at V0; o.thMax the dive limit)
  let Vt = o.V0 || o.V || 17.8; const sim = airborne(def, o.h || 600, Vt, o.motor), thr = o.motor ? (o.thr == null ? 1 : o.thr) : 0;
  const dt = 1 / 60, Tc = o.Tcap || 40, Ta = o.Tavg || 8, acc = { de: 0, da: 0, dr: 0, n: 0 }, log = [];
  let pPrev = sim.out.pitch, rPrev = 0, hPrev = null, thC = o.th0 != null ? o.th0 : -0.06, thI = thC, deI = o.de0 || 0, nb = 0;
  const GS = GL.OWN ? null : GL.game(sim, def, C), controls = GL.OWN ? 'OWN LOOP (inner PI+D elevator, -1.2 roll - 0.4 p ailerons, 0.3 r rudder)' : GS.label + ' + pitch selected by the probe speed loop';
  for (let fr = 0; fr < Tc * 60; fr++) {
    if (o.V0 && o.Tramp) Vt = o.V0 + (o.V - o.V0) * Math.min(1, fr / 60 / o.Tramp);
    const out = sim.out, V = out.V || Vt, q = fr ? (out.pitch - pPrev) / dt : 0, pr = fr ? (out.roll - rPrev) / dt : 0;
    let dh = hPrev == null ? 0 : out.hdg - hPrev; if (dh > Math.PI) dh -= 2 * Math.PI; if (dh < -Math.PI) dh += 2 * Math.PI; const r = dh / dt;
    pPrev = out.pitch; rPrev = out.roll; hPrev = out.hdg;
    // outer loop (slow): the pitch attitude asked for from the airspeed error (too fast -> nose up)
    thI += 0.004 * (V - Vt) * dt; thC = Math.max(-(o.thMax || 0.5), Math.min(0.5, thI + 0.012 * (V - Vt)));
    // inner loop: the elevator holds that attitude (PI + pitch-rate damping)
    const eth = thC - out.pitch; deI += 0.6 * eth * dt;
    let de, da, dr;
    if (GL.OWN) { de = Math.max(-1, Math.min(1, deI + 1.5 * eth - 0.25 * q)); da = Math.max(-1, Math.min(1, -1.2 * out.roll - 0.4 * pr)); dr = Math.max(-1, Math.min(1, 0.3 * r));
      sim.ctl.de = de; sim.ctl.da = da; sim.ctl.dr = dr; sim.ctl.thr = thr; }
    else ({ de, da, dr } = GS.step(dt, { vert: 'PITCH', th: thC, thr }));
    if (fr >= (Tc - Ta) * 60) { acc.de += de; acc.da += da; acc.dr += dr; acc.n++; }
    sim.step(dt);
    const br = sim.damage().broken; if (br.length > nb) { log.push({ t: +(fr * dt).toFixed(2), broken: br.slice(nb), V: +V.toFixed(2), nz: +out.nz.toFixed(2) }); nb = br.length; }
    if (o.trace && fr % 60 === 0) log.push({ t: fr * dt, V: +V.toFixed(2), pitch: +out.pitch.toFixed(4), thC: +thC.toFixed(4), de: +de.toFixed(4), nz: +out.nz.toFixed(3), roll: +out.roll.toFixed(4) });
    if (sim.stats().bad) return { sim, bad: true, log, controls };
  }
  const ctl = { de: acc.de / acc.n, da: acc.da / acc.n, dr: acc.dr / acc.n, thr };
  sim.ctl.de = ctl.de; sim.ctl.da = ctl.da; sim.ctl.dr = ctl.dr; sim.ctl.thr = thr;
  return { sim, ctl, bad: false, log, controls };
}
module.exports.trimCapture = trimCapture;
module.exports.GL = GL;
