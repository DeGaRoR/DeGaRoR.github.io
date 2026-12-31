// swirl9-2: swirl9-1 (1) again on a tree that has BOTH -9 and the rudder assist (git merge-tree of the pair 21e7c16afb and -9 c518c437ba: clean) - swirl9-1 ran on -9 alone, which has no C.makeRudderAssist
// swirl9-1 (Engines' -9, A0's one judging, 31 Dec): cubcheck-2's take-off, Cub and Jodel, Direction 50 / 100 %, 3 m/s from the
// RIGHT and calm, -9 (?swirl=new) against -3 (the same tree, PAR.propFx.drift 0); out.swDr printed on the tail-down roll (0.6 Vs).
// cubcheck-2 (A0 31 Dec: the engine's push and the crosswind add or cancel by side - fly the wind from BOTH sides, the worst of
// the two per version is the honest comparison): cubcheck-1's rows, Direction 50 / 100 %, 3 m/s across from the right (+3, as
// cubcheck-1) and from the left (-3); the worst of both sides printed per card, mode and version.
// cubcheck-1 (A0 31 Dec, item 2 of -3's acceptance: "one check on a light plane with a steerable wheel - Cub: no swing worse than
// live, tail up and down"): raspit-1's copy of GATE RUDDERASSIST's take-off (the gate's hand, HOME, the pedal 0) on the Cub and
// the Jodel (steerable tail wheels, the generator's twSteer 0.5), swirl LIVE against NEW (-3 = -6's solver), OFF / Direction
// 50 % / 100 %, calm and 3 m/s across, the travel today; per run the gate's line, the time at the stop, the tail's rise, and
// the heading split tail DOWN / tail UP (the worst heading off the runway in each).
// raspit-1 (REDS 31 Dec, on ref334-1: "was that your harness feeding it something odd, or the assist itself?"): THE RUDDER ASSIST
// ON THE USER'S SPITFIRE CARD, DRIVEN AS THE GATE DRIVES IT. GATE RUDDERASSIST's own take-off (tools/_rudderassist_check.js
// takeoff(), copied here line for line minus the hash, the kick and the trace; the gate is never required): Jolene's HOME
// line-up the departure plans, settled on the brakes 2 s, full power over 2 s, the stick forward (-0.15) from 0.4 Vs, back
// (0.25) at 1.15 Vs, the pedal 0, the aileron 0, calm air. The card as it is (2488 kg, the Merlin 66 at full power: the
// player's case). Runs: swirl LIVE and NEW x { OFF (no assist), Direction 50 %, Direction 100 % } x the rudder's travel
// { today (lim 1, as the gate), real (?travel=real: 27 deg, the stop fading in from 4 to 10 m/s, as input.js) }.
// Each run: the gate's line (offset, heading, ground yaw rate, lift-off) + THE RUDDER'S BEHAVIOUR: the time at the stop
// (|dr| >= 0.95 of the stop) and the stop-to-stop swings (from one stop to the other within 0.5 s) with the tail down and
// with it up (the pitch 2 deg under the settled three-point's), and a 0.5 s trace of the rudder (deg right) for Direction 100 %.
//   node raspit.js <flyDiyDir>
'use strict';
const fs = require('fs'), path = require('path');
const FD = path.resolve(process.argv[2] || '.'), T = path.join(FD, 'tools');
const C = require(path.join(T, 'flight_core.js')), IN = require(path.join(T, 'island_node.js')), LB = require(path.join(T, '_load_build.js'));
const DT = 1 / 60, CAP_S = 60, LOOP_DEG = 90, R2D = 180 / Math.PI;
const W = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });
const A = W.aerodromes.find(a => a.id === 'HOME');
const CARDS = [['Cub', 'builds/cub_2026-09-20_corrected.json'], ['Jodel', 'builds/jodel_2026-09-20_corrected.json']];
const GT = C.GEN_TRAVEL || { rudder: 27 }, DRR = GT.rudder / R2D;
const f1 = v => (v == null || !Number.isFinite(v) ? '-' : v.toFixed(1));
const say = s => console.log(s);
function run(swirl, o, CARD) {
  if (swirl) process.env.FLYDIY_SWIRL = swirl; else delete process.env.FLYDIY_SWIRL;
  if (!C.PAR) return { err: 'no C.PAR in flight_core' };
  C.PAR.propFx = Object.assign({ torque: 1, gyro: 1, pfactor: 1, swirl: 1 }, o.fx || {});   // read once per sim, at makeSim: -3 = drift 0
  const def = C.buildGen(C.genMigrateSpec(LB.loadBuild(path.join(FD, CARD)).spec)), site = C.siteOf(A.id);
  const s0 = C.makeSim(def, W); s0.reset(0); if (s0.stance) s0.stance();
  if (site && site.stand) C.placeAtStand(s0, A, site.stand); else C.placeAtAerodrome(s0, A);
  C.seatOnGround(s0, (x, z) => W.terrainH(x, z), def.refs);
  const ap = C.makePilot(s0, def, W, {}); ap.setRoute(A, A); ap.departFrom(A, A, site);
  const pose = ap.lineupPose && ap.lineupPose(); if (!pose) return { err: 'no line-up pose' };
  const sh = C.machineSheet(def), Vs = sh.Vs || 15;
  const trike = (def.params.ap && def.params.ap.rolloutMode === 'trike') || (def.params.twSteer || 0.5) < 0;
  const sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance();
  C.placeAtLineup(sim, A, pose, W, def.refs);
  const xA0 = sim.axes()[0], cg0 = sim.cgPos(), WH = C.flightWhere(W, cg0[0], cg0[2]);
  if (!WH || WH.kind !== 'runway') return { err: 'the line-up is not on a strip' };
  const h0 = WH.aero.hdg || 0, sgn = Math.cos(h0) * -xA0[0] + Math.sin(h0) * -xA0[2] >= 0 ? 1 : -1;
  const ux = sgn * Math.cos(h0), uz = sgn * Math.sin(h0), sx = WH.aero.x, sz = WH.aero.z;
  const latOf = q => -(q[0] - sx) * uz + (q[2] - sz) * ux, lat0 = latOf(cg0);
  const xw = o.xw || 0; W.setWeather({ wind: { base: [-xw * uz, 0, xw * ux], gust: 0, refH: 10 } });
  const RA = o.mode ? C.makeRudderAssist(sim, def, W) : null, c = sim.ctl;
  c.de = 0; c.da = 0; c.dr = 0; c.thr = 0; c.brake = 1; c.brakeD = 0;
  for (let i = 0; i < 120; i++) sim.step(DT);
  c.brake = 0;
  const th0 = Math.asin(Math.max(-1, Math.min(1, -sim.axes()[0][1]))) * R2D;   // the three-point pitch, settled
  let looped = false, worst = 0, hdgW = 0, hdDn = 0, hdUp = 0, loop = 0, lift = null, air = 0, t = 0, hdPrev = null, tailUpAt = null;
  let swD = null; const st = { dn: { n: 0, stop: 0, sw: 0 }, up: { n: 0, stop: 0, sw: 0 } }, trace = []; let lastStop = 0, lastStopT = -9;
  for (let s = 0; s < CAP_S * 60; s++) {
    t = s * DT;
    const vcg = sim.cgVel(), V = Math.hypot(vcg[0], vcg[2]);
    c.thr = Math.min(1, t / 2);
    c.de = V > 1.15 * Vs ? 0.25 : (!trike && V > 0.4 * Vs ? -0.15 : 0);
    c.da = 0; c.dr = 0; c.brakeD = 0;
    const lim = o.real ? 1 + (DRR - 1) * Math.max(0, Math.min(1, (V - 4) / 6)) : 1;
    if (RA) { if (o.real) RA.step(DT, c, 0, o.mode, o.s, lim); else RA.step(DT, c, 0, o.mode, o.s); }
    sim.step(DT);
    const cg = sim.cgPos(), xA = sim.axes()[0], hd = Math.atan2(-xA[2] * ux - -xA[0] * uz, -xA[0] * ux + -xA[2] * uz) * R2D, onG = sim.wheelsOnGround();
    const tailUp = th0 - Math.asin(Math.max(-1, Math.min(1, -xA[1]))) * R2D > 2;   // the tail up: the pitch 2 deg under the three-point's
    if (tailUp && tailUpAt === null && onG > 0) tailUpAt = { t, V };
    if (swD === null && onG > 0 && !tailUp && V > 0.6 * Vs) { const d = (sim.out || {}).swDr; swD = d ? { d: [d[0], d[1], d[2]], V } : { d: null, V }; }   // Engines' readout on the tail-down roll
    if (lift === null && onG > 0) {
      const S = tailUp ? st.up : st.dn; S.n++;
      const q = c.dr / lim, atStop = Math.abs(q) >= 0.95 ? Math.sign(q) : 0;
      if (atStop) { S.stop++; if (lastStop && atStop !== lastStop && t - lastStopT < 0.5) S.sw++; lastStop = atStop; lastStopT = t; }
    }
    if (o.trace && s % 30 === 29 && lift === null) trace.push(f1(t + DT) + ':' + f1(-c.dr * R2D) + (tailUp ? 'u' : ''));
    if (lift === null) { worst = Math.max(worst, Math.abs(latOf(cg) - lat0)); hdgW = Math.max(hdgW, Math.abs(hd)); if (onG > 0) { if (tailUp) hdUp = Math.max(hdUp, Math.abs(hd)); else hdDn = Math.max(hdDn, Math.abs(hd)); } }
    const r = hdPrev === null ? 0 : Math.abs(((hd - hdPrev + 540) % 360) - 180) / DT; hdPrev = hd;
    if (onG > 0 && r > loop) loop = r;
    if (onG === 0) { air += DT; if (air > 1 && lift === null) lift = t - 1; } else air = 0;
    if (lift !== null && t > lift + 2) break;
    if (lift === null && Math.abs(hd) > LOOP_DEG) { looped = true; break; }
    if (!Number.isFinite(cg[1])) return { err: 'diverged at t ' + t.toFixed(1) };
  }
  return { swD, looped, worst, hdgW, hdDn, hdUp, loop, lift, Vs, st, trace, tailUpAt, dmg: sim.damage ? sim.damage() : null };
}
const pc = (a, b) => (b ? (100 * a / b).toFixed(0) + ' %' : '-');
const f3 = v => (v == null || !Number.isFinite(v) ? '-' : v.toFixed(3));
const swS = r => !r.swD ? 'swDr -' : !r.swD.d ? 'swDr absent (at ' + f1(r.swD.V) + ' m/s)' : 'swDr [' + r.swD.d.map(f3).join(', ') + '] |' + f3(Math.hypot(...r.swD.d)) + '| at ' + f1(r.swD.V) + ' m/s';
const CMP = [];
for (const [cn, card] of CARDS) for (const xw of [3, 0]) for (const [mn, o] of [['Direction 50 %', { mode: 'dir', s: 0.5 }], ['Direction 100 %', { mode: 'dir', s: 1 }]]) {
  const row = {};
  for (const [sn, fx] of [['-3', { drift: 0 }], ['-9', {}]]) {
    const r = run('new', Object.assign({ real: false, xw, fx }, o), card), nm = cn + ' ' + (xw > 0 ? '3 m/s from the RIGHT' : 'calm') + ' ' + mn + ' swirl ' + sn;
    if (r.err) { say(nm + ': ' + r.err); continue; }
    const d = r.dmg || {}; row[sn] = r;
    say(nm + ': worst ' + f1(r.worst) + ' m off the start\'s line, heading ' + f1(r.hdgW) + ' deg (tail down ' + f1(r.hdDn) + ', tail up ' + f1(r.hdUp) + '), ground yaw rate ' + f1(r.loop) + ' deg/s, ' + (r.looped ? 'LOOPED' : 'lift-off ' + (r.lift == null ? 'NONE' : 't ' + f1(r.lift) + ' s')) +
      ', tail up ' + (r.tailUpAt ? 'at ' + f1(r.tailUpAt.t) + ' s ' + f1(r.tailUpAt.V) + ' m/s' : 'never') + (d.propStrike ? ', PROP STRIKE' : '') + (d.crashed ? ', CRASHED' : '') +
      ' | at the stop: tail down ' + pc(r.st.dn.stop, r.st.dn.n) + ', tail up ' + pc(r.st.up.stop, r.st.up.n) + ' | ' + swS(r));
  }
  if (row['-3'] && row['-9']) CMP.push(cn + ' ' + (xw > 0 ? 'RIGHT' : 'calm') + ' ' + mn + ': tail down ' + f1(row['-3'].hdDn) + ' -> ' + f1(row['-9'].hdDn) + ' | whole run ' + f1(row['-3'].hdgW) + ' -> ' + f1(row['-9'].hdgW) + ' | offset ' + f1(row['-3'].worst) + ' -> ' + f1(row['-9'].worst) + ' m' + (row['-9'].looped || row['-3'].looped ? ' | LOOPED ' + (row['-3'].looped ? '-3 ' : '') + (row['-9'].looped ? '-9' : '') : ''));
}
say('-3 -> -9 (heading deg; Jodel / Cub RIGHT tail down = the target, calm = no worse than -3):');
for (const l of CMP) say('  ' + l);
say('DONE probe');
