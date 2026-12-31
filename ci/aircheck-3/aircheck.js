// aircheck-3 (REDS 31 Dec, accepting the CRAB BAND on aircheck-2's rows): the air row scores the heading's distance OUTSIDE
// the band between 0 (wing low, slipping) and the crab (no slip) at its own worst frame, within 8 / sqrt(k) (calm: the band is
// 0, the plain heading); form (a) (the heading less the crab) printed beside it; plus two INTO-WIND air mutants (Cub, C172,
// D100, 3 m/s across, the nose yawed into the wind past the crab) that must go red on the band with the wheels green.
// aircheck-2 (REDS's ruling on aircheck-1, 31 Dec): in the air to the lift the measure is THE HEADING LESS THE CRAB THE WIND
// DEMANDS (signed, asin(the crosswind / the airspeed) into the wind; 0 in calm air, so there the heading limit stays as today),
// within 8 / sqrt(k); the track within 6 deg as an extra row; and AIR-ONLY MUTANTS - a pedal of 0.4 from the lift-off frame (the
// first frame off the ground above 0.9 Vs) to the lift, Cub and C172, calm - which must go red on the air rows with the wheels
// green. Per row: the crab and the difference at the worst frame, and OLD / NEW verdicts on the heading rows (the position limits
// are the gate's, unchanged, not judged here).
// aircheck-1 (A0 31 Dec, GATE RUDDERASSIST's restated heading premise): on the WHEELS the heading within 8 deg of the runway (as
// today); in the FIRST SECOND IN THE AIR (lift is set after 1 s airborne) no longer the heading - a crab into the wind is right -
// but the TRACK over the ground and the offset from the middle. This derives the air limit from the rows: the gate's take-off
// (HOME line-up, the gate's hand), Cub / Jodel / C172, calm and 3 m/s from either side, Direction 50 / 100 %, LIVE vs NEW (-3):
// per run the heading and the track on the wheels, and the heading, the track and the offset in the air before lift. Then the
// MUTANTS (a plane that leaves the ground swinging must go red): from V >= Vs to the lift a pedal held at 0.2 / 0.4 (nose left)
// over the assist, NEW, calm and from the right.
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
const DT = 1 / 60, CAP_S = process.env.SMOKE ? 0.05 : 60, LOOP_DEG = 90, R2D = 180 / Math.PI;
const W = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });
const A = W.aerodromes.find(a => a.id === 'HOME');
const CARDS = [['Cub', 'builds/cub_2026-09-20_corrected.json'], ['Jodel', 'builds/jodel_2026-09-20_corrected.json'], ['C172', 'builds/cessna172r_2026-11-08.json']];
const GT = C.GEN_TRAVEL || { rudder: 27 }, DRR = GT.rudder / R2D;
const f1 = v => (v == null || !Number.isFinite(v) ? '-' : v.toFixed(1));
const say = s => console.log(s);
function run(swirl, o, CARD) {
  if (swirl) process.env.FLYDIY_SWIRL = swirl; else delete process.env.FLYDIY_SWIRL;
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
  let bA = 0, bCr = 0, bHd = 0, dfA = 0, crA = 0, hdAs = 0, offIdx = 0, kicking = false, hdG = 0, trG = 0, hdA = 0, trA = 0, offA = 0, offG = 0, looped = false, worst = 0, hdgW = 0, hdDn = 0, hdUp = 0, loop = 0, lift = null, air = 0, t = 0, hdPrev = null, tailUpAt = null;
  const st = { dn: { n: 0, stop: 0, sw: 0 }, up: { n: 0, stop: 0, sw: 0 } }, trace = []; let lastStop = 0, lastStopT = -9;
  for (let s = 0; s < CAP_S * 60; s++) {
    t = s * DT;
    const vcg = sim.cgVel(), V = Math.hypot(vcg[0], vcg[2]);
    c.thr = Math.min(1, t / 2);
    c.de = V > 1.15 * Vs ? 0.25 : (!trike && V > 0.4 * Vs ? -0.15 : 0);
    c.da = 0; c.dr = 0; c.brakeD = 0;
    const lim = o.real ? 1 + (DRR - 1) * Math.max(0, Math.min(1, (V - 4) / 6)) : 1;
    if (RA) { if (o.real) RA.step(DT, c, 0, o.mode, o.s, lim); else RA.step(DT, c, 0, o.mode, o.s); }
    if (o.kick && lift === null && V >= Vs) c.dr = o.kick;   // the mutant: a pedal held from Vs to the lift, over the assist
    if (o.airKick && lift === null && (kicking || (sim.wheelsOnGround() === 0 && V > 0.9 * Vs))) { kicking = true; c.dr = o.airKick; }   // the air-only mutant
    sim.step(DT);
    const cg = sim.cgPos(), xA = sim.axes()[0], hd = Math.atan2(-xA[2] * ux - -xA[0] * uz, -xA[0] * ux + -xA[2] * uz) * R2D, onG = sim.wheelsOnGround();
    const tailUp = th0 - Math.asin(Math.max(-1, Math.min(1, -xA[1]))) * R2D > 2;   // the tail up: the pitch 2 deg under the three-point's
    if (tailUp && tailUpAt === null && onG > 0) tailUpAt = { t, V };
    if (lift === null && onG > 0) {
      const S = tailUp ? st.up : st.dn; S.n++;
      const q = c.dr / lim, atStop = Math.abs(q) >= 0.95 ? Math.sign(q) : 0;
      if (atStop) { S.stop++; if (lastStop && atStop !== lastStop && t - lastStopT < 0.5) S.sw++; lastStop = atStop; lastStopT = t; }
    }
    if (o.trace && s % 30 === 29 && lift === null) trace.push(f1(t + DT) + ':' + f1(-c.dr * R2D) + (tailUp ? 'u' : ''));
    if (lift === null) { const v2 = sim.cgVel(), al = v2[0] * ux + v2[2] * uz, la = -v2[0] * uz + v2[2] * ux, tr = Math.hypot(al, la) > 1 ? Math.atan2(la, al) * R2D : 0, off = Math.abs(latOf(cg) - lat0);
      if (onG > 0) { hdG = Math.max(hdG, Math.abs(hd)); trG = Math.max(trG, Math.abs(tr)); offG = Math.max(offG, off); } else { hdA = Math.max(hdA, Math.abs(hd)); trA = Math.max(trA, Math.abs(tr)); offA = Math.max(offA, off);
        // the crab the wind demands, in hd's sign (+ = the nose toward +l, l = (-uz, ux)); the wind is xw along +l, so the nose
        // goes toward -l by asin(xw / the airspeed)
        const wv = [-xw * uz, 0, xw * ux], Va = Math.hypot(v2[0] - wv[0], v2[1] - wv[1], v2[2] - wv[2]) || 1, cr = -Math.asin(Math.max(-1, Math.min(1, xw / Va))) * R2D, df = hd - cr;
        if (Math.abs(df) > dfA) { dfA = Math.abs(df); crA = cr; hdAs = hd; }
        const bx = Math.max(0, hd - Math.max(0, cr), Math.min(0, cr) - hd);   // THE CRAB BAND: the heading's distance outside [0, crab]
        if (bx > bA) { bA = bx; bCr = cr; bHd = hd; } } }
    if (lift === null) { worst = Math.max(worst, Math.abs(latOf(cg) - lat0)); hdgW = Math.max(hdgW, Math.abs(hd)); if (onG > 0) { if (tailUp) hdUp = Math.max(hdUp, Math.abs(hd)); else hdDn = Math.max(hdDn, Math.abs(hd)); } }
    const r = hdPrev === null ? 0 : Math.abs(((hd - hdPrev + 540) % 360) - 180) / DT; hdPrev = hd;
    if (onG > 0 && r > loop) loop = r;
    if (onG === 0) { air += DT; if (air > 1 && lift === null) lift = t - 1; } else air = 0;
    if (lift !== null && t > lift + 2) break;
    if (lift === null && Math.abs(hd) > LOOP_DEG) { looped = true; break; }
    if (!Number.isFinite(cg[1])) return { err: 'diverged at t ' + t.toFixed(1) };
  }
  return { bA, bCr, bHd, dfA, crA, hdAs, hdG, trG, hdA, trA, offA, offG, looped, worst, hdgW, hdDn, hdUp, loop, lift, Vs, st, trace, tailUpAt, dmg: sim.damage ? sim.damage() : null };
}
const pc = (a, b) => (b ? (100 * a / b).toFixed(0) + ' %' : '-');
const say2 = (nm, r, k) => { if (r.err) return say(nm + ': ' + r.err); const L = 8 / Math.sqrt(k), oldR = r.looped || r.hdgW > L, newR = r.looped || r.hdG > L || r.bA > L, aR = r.looped || r.hdG > L || r.dfA > L;
  say(nm + ': ' + (r.looped ? 'LOOPED' : 'lift-off ' + (r.lift == null ? 'NONE' : 't ' + f1(r.lift))) + ' | WHEELS heading ' + f1(r.hdG) + ' | AIR heading ' + f1(r.hdAs) + ' crab ' + f1(r.crA) + ' -> heading less crab ' + f1(r.dfA) + (aR ? ' (form a RED)' : '') + ' | BAND: heading ' + f1(r.bHd) + ' crab ' + f1(r.bCr) + ' -> outside the band ' + f1(r.bA) + (r.bHd * r.bCr > 0 && Math.abs(r.bHd) > Math.abs(r.bCr) ? ' (INTO the wind, past the crab)' : '') + ', track ' + f1(r.trA) + (r.trA > 6 ? ' (OVER 6)' : '') + ', offset ' + f1(r.offA) + ' | limit ' + f1(L) + ' | OLD (heading to the lift ' + f1(r.hdgW) + ') ' + (oldR ? 'RED' : 'green') + ' | BAND ' + (newR ? 'RED' + (r.looped ? ' (loop)' : r.hdG > L ? ' (wheels)' : ' (air)') : 'green')); return { oldR, newR }; };
const MAX = {}; let flips = [];
for (const [cn, card] of CARDS) for (const xw of [0, 3, -3]) for (const [mn, o] of [['D50', { mode: 'dir', s: 0.5 }], ['D100', { mode: 'dir', s: 1 }]]) for (const [sn, sw] of [['LIVE', null], ['NEW', 'new']]) {
  const r = run(sw, Object.assign({ real: false, xw }, o), card), nm = cn + ' ' + (xw === 0 ? 'calm' : xw > 0 ? 'from the RIGHT' : 'from the LEFT') + ' ' + mn + ' ' + sn;
  const v = say2(nm, r, o.s); if (!v) continue; if (v.oldR !== v.newR) flips.push(nm + ' OLD ' + (v.oldR ? 'RED' : 'green') + ' -> BAND ' + (v.newR ? 'RED' : 'green'));
  if (r.looped) continue; const m = MAX[sn] || (MAX[sn] = { bA: 0, dfA: 0, trA: 0, hdG: 0, w: {} });
  for (const q of ['bA', 'dfA', 'trA', 'hdG']) if (r[q] > m[q]) { m[q] = r[q]; m.w[q] = nm; }
}
for (const [k, m] of Object.entries(MAX)) say('LARGEST ' + k + ': wheels heading ' + f1(m.hdG) + ' (' + m.w.hdG + ') | AIR OUTSIDE THE BAND ' + f1(m.bA) + ' (' + m.w.bA + ') | air heading less crab ' + f1(m.dfA) + ' (' + m.w.dfA + ') | air track ' + f1(m.trA) + ' (' + m.w.trA + ')');
say('ROWS WHOSE VERDICT CHANGES OLD -> BAND (both ways): ' + (flips.length ? flips.join('; ') : 'none'));
say('AIR-ONLY MUTANTS (NEW, D100, calm: a pedal of 0.4 from the lift-off frame to the lift; must be RED on the air rows with the wheels green):');
for (const [cn, card] of [CARDS[0], CARDS[2]]) say2('  AIR MUTANT ' + cn + ' calm pedal 0.4', run('new', { real: false, xw: 0, mode: 'dir', s: 1, airKick: 0.4 }, card), 1);
say('INTO-WIND AIR MUTANTS (REDS 31 Dec, NEW, D100, 3 m/s across: a pedal of 0.4 from the lift-off frame to the lift, the nose INTO the wind past the crab; must be RED on the band row with the wheels green):');
// the pedal's sign: dr +0.4 swung the calm mutants' heading negative (aircheck-2: -23.8 / -25.0), and xw +3 asks a negative crab,
// so xw +3 with dr +0.4 yaws INTO the wind; the row prints '(INTO the wind, past the crab)' when the worst frame agrees
for (const [cn, card] of [CARDS[0], CARDS[2]]) say2('  INTO-WIND AIR MUTANT ' + cn + ' xw 3 pedal 0.4', run('new', { real: false, xw: 3, mode: 'dir', s: 1, airKick: 0.4 }, card), 1);
say('THE 12 GROUND MUTANTS (NEW, D100, a pedal held nose-left from Vs to the lift):');
for (const [cn, card] of CARDS) for (const xw of [0, 3]) for (const kick of [0.2, 0.4]) say2('  MUTANT ' + cn + ' ' + (xw ? 'from the RIGHT' : 'calm') + ' pedal ' + kick, run('new', { real: false, xw, mode: 'dir', s: 1, kick }, card), 1);
say('DONE probe');
