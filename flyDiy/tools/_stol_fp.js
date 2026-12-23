// THE STOL WING'S FINGERPRINTS (G2821, STOL-WING-2) - one source for the
// instruments GATE STOL (tools/_stol_check.js) compares and the capture /
// before-after tool (tools/_stol_samebits.js) writes, so a fixture and the
// gate that reads it can never hash two different things. Every function
// takes the core it measures (`C`): the capture runs them on an UNTOUCHED
// master's core, the gate on this tree's.
//
//   def   sha1 of the def's nodes / beams / strips / params
//   fly   4 s of free flight from rest (thr 0.7, flap 1 at 1 s, da / de at
//         2 s) - the strips, the flap lever and the ailerons all reached
//   draw  genWing's groups (positions, indices, skin weights) + its moving list
//   check the design check's rows and the machine sheet (fpCheck)
//   lap   THE PILOT'S CIRCUIT off HOME (a floatplane: off the SEA base) in calm air (perf_study's fly(), the
//         damage layer as the build has it - ON by default): every phase
//         change and its time, the lift-off run, the landing run, the
//         outcome, and the hash of the final state. A circuit is ~5-10 min
//         of simulated flight through take-off, climb, the pattern, the
//         approach, the flare and the roll-out: if one bit of the solver's
//         wing branch moved for an aeroplane without a STOL part, it shows.
'use strict';
const crypto = require('crypto');
const h = s => crypto.createHash('sha1').update(s).digest('hex').slice(0, 16);
const rep = (k, v) => typeof v === 'function' ? undefined : v;

function fpDef(def) { return h(JSON.stringify({ n: def.nodes, b: def.beams, s: def.strips, p: def.params }, rep)); }
function fpFly(C, def) {
  const sim = C.makeSim(def, null); sim.reset(0); sim.ctl.thr = 0.7;
  for (let i = 0; i < 240; i++) {
    if (i === 60) sim.ctl.flap = 1;
    if (i === 120) { sim.ctl.da = 0.3; sim.ctl.de = -0.2; }
    sim.step(1 / 60);
  }
  return h(Array.from(sim.p).join(','));
}
function fpDraw(C, def) {
  const w = C.genWing(def), parts = [];
  for (const [g, m] of Object.entries(w.groups))
    parts.push(g, Array.from(m.pos).join(','), Array.from(m.idx).join(','), Array.from(m.ww).join(','));
  parts.push(JSON.stringify(w.moving));
  return h(parts.join('|'));
}
// the pilot's circuit; `maxS` bounds it (s of simulated time)
function fpLap(C, def, maxS) {
  const world = C.makeWorld();
  const sim = C.makeSim(def, world); sim.reset(0);
  // a floatplane flies its circuit off the water (the SEA base, GATE DMGFLOATTO's start); every other build off HOME
  const water = !!(def.hydro || (def.parts && def.parts.floats));
  const sea = water ? world.aerodromes.find(a => a.id === 'SEA') : null;
  if (sea) C.placeAtAerodrome(sim, sea);
  for (let i = 0; i < 300; i++) sim.step(1 / 60);
  const ap = C.makePilot(sim, def, world);
  if (sea) ap.setRoute(sea, sea);
  const trace = [];
  let ph = null, sRoll = null, lift = null, vsMin = Infinity;
  const N = Math.round((maxS || 900) * 60);
  let s = 0;
  for (; s < N; s++) {
    ap.update(1 / 60); sim.step(1 / 60);
    if (ap.phase !== ph) { ph = ap.phase; trace.push(ph + '@' + (s / 60).toFixed(2)); }
    if (ap.phase === 'ROLL' && sRoll == null && ap.dbg) sRoll = ap.dbg.s;
    if (ap.phase === 'LIFTOFF' && lift == null && sRoll != null && ap.dbg) lift = Math.abs(ap.dbg.s - sRoll);
    if (sim.stats().bad) { trace.push('NAN'); break; }
    if (ap.phase === 'STOPPED' && ap.t > 5) break;
  }
  const L = ap.report && ap.report.landing;
  return { hash: h(trace.join(' ') + '|' + Array.from(sim.p).join(',') + '|' + Array.from(sim.v || []).join(',')),
           phases: trace.length, t: s / 60, liftRun: lift, ldgRun: L ? L.run : null,
           outcome: (ap.report && ap.report.outcome) || ph };
}
// the design check (genShakedown with its loading corners: every row's level and value) and the machine sheet the
// pilot flies its speeds from (Vref, Vs0, the take-off run ...) - the bench's verdict and the autopilot's ladder
function fpCheck(C, def) {
  const sh = C.genShakedown(def, { corners: true });
  const dc = sh.design || C.genDesignCheck(def, sh);
  const S = C.machineSheet(def, { shakedown: sh });
  const sheet = {}; for (const k of Object.keys(S)) if (typeof S[k] === 'number') sheet[k] = S[k];
  return { check: h(JSON.stringify({ v: dc.verdict, r: dc.rows.map(r => [r.id, r.level, r.value]), sheet })),
           checkWords: dc.verdict + ' Vref ' + (S.Vref * 3.6).toFixed(2) + ' km/h, Vs0 ' + (S.Vs0 * 3.6).toFixed(2) + ', TO ' + S.TORun + ' m' };
}
// the cage's eight STOL rows at "off" (the wing layer's PAGE.defaults), and a joined spec as master built it BEFORE the
// STOL wing: the join states stol: null on a wing and the rows at "off" (A3) - dropped here, as GATE STOL section 1 drops
// them before it compares (a row off its default, or a stated record, stays: the gate then names it)
const STOL_ROW_DEFAULTS = { wgSlat: 0, wgSlatSpan: 1.0, wgVG: 0, wgFence: 0, wgCuff: 0, wgCuffSpan: 0.40, wgDroop: 0, wgFowlerGrow: 0 };
// SEAPLANES-LAND: the hull-types rows the load door writes at their "off" (src/core/60_gen_spec.js GEN_HULL_ROW_OFF; GATE
// STOL checks this table is the core's): the stored spec drops them as the gate does, so a capture on a tree with the
// seaplanes merge stores what the gate compares (Pilot 8 Nov: every build read 'DIFFERS' after a re-capture)
const HULL_ROW_OFF = { bpStrutK: 1, bpCabDraw: 1, bpCabPylon: 0, engPylonFair: 0, engPylonForm: 0, engPylonAt: 0, engPylonAft: 0.15,
                       engPylonFwd: 0, engFinAt: 0.55, engFinFwd: 0, engNacOver: 0, engNacLift: 0 };
function preStol(spec, neutral) {
  const J = JSON.parse(JSON.stringify(spec));
  for (const w of J.wings || []) if (w && w.stol === null) delete w.stol;
  for (const w of J.wings || []) if (w && w.tipShape === null) delete w.tipShape;   // (HULL-B26: stated null at the kind's own, as stol)
  if (J.tail) for (const k of ['ctl', 'stabUp', 'stabDn']) if (J.tail[k] === null) delete J.tail[k];   // (STABILATOR: the join states them null when off, as stol)
  if (J.cage && Object.keys(STOL_ROW_DEFAULTS).every(r => J.cage[r] === STOL_ROW_DEFAULTS[r])) for (const r in STOL_ROW_DEFAULTS) delete J.cage[r];
  if (J.cage) for (const r in HULL_ROW_OFF) if (J.cage[r] === HULL_ROW_OFF[r]) delete J.cage[r];
  // the core's neutral rows (GEN_CAGE_ROW_NEUTRAL: the engine dials, s1Stiff, GEN_BRAKES' brkHold the load door writes at 0)
  // go too, as _stol_check drops them before it compares
  if (J.cage && neutral) for (const r in neutral) if (J.cage[r] === neutral[r]) delete J.cage[r];
  return J;
}
module.exports = { h, fpDef, fpFly, fpDraw, fpLap, fpCheck, STOL_ROW_DEFAULTS, HULL_ROW_OFF, preStol };
