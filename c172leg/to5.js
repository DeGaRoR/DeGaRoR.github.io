#!/usr/bin/env node
// to.js <label> <pose.json>  (* A0 REDS, 25 Dec, A0's coin-toss test of TOUR's C172 crash off w3, and the tw_ski landing)
// Run from a built flyDiy/. The user's C172 (F-HCSN) as GATE TOUR flies it (the load door's aeroplane, the game's host,
// the game's day, the garage's shakedown, the damage ON), placed LINED UP on w3 where the tour's leg w3 > tw_ski began its
// roll (pose.json: {x, z, hdg} read off the tour's own trace), the tour's fuel then (207.9 L), flown by the host's own pilot
// (departFrom atHold). 8 nudges: the start moved along the strip (0, -2, +2, -4, +4, 0, 0, +1 m), across it (-0.5 / +0.5 m
// on 5 and 6), the heading +0.3 deg on 7.
//   THE TAKE-OFF: the lowest propeller clearance over the ground (the hub's height - the disc's radius - the ground under
//   the hub) from lift-off to lift-off + 10 s, whether the prop struck, the peak g, the lift-off distance.
//   TO_FULL=1: THE LANDING too - the leg flown on to tw_ski and the stop: the touchdown (speed, vertical speed, off the
//   centreline, past the threshold), hops after it, the largest lateral on the roll, the off-strip box exactly as GATE TOUR
//   judges it (_tour_lib: |across| > wid / 2 or |along| > len / 2 + 2 on the ground), the stop, the peak g of the landing.
//   TO_MAP=card: the card's own spec.sizing.map forced (66_gen_cert genSizeMapSet) for the whole run.
// Prints one row per nudge, nudge 0's take-off window and every landing roll that left the box (or nudge 0's), and the sums.
'use strict';
const fs = require('fs'), path = require('path');
const T = path.resolve('tools');
const PT = require(path.join(T, 'pilot_trace.js')); PT.loadPanel();
const C = require(path.join(T, 'flight_core.js'));
const IN = require(path.join(T, 'island_node.js'));
const TR = require(path.join(T, '_tour_lib.js'));
const SH = require(path.resolve('src', 'viewer', 'sim_host.js'));
const label = process.argv[2] || 'to'; let P0 = process.argv[3] === 'auto' ? null : JSON.parse(fs.readFileSync(process.argv[3], 'utf8')); let poseHow = P0 ? 'file' : null;
const FROM = process.env.TO_FROM || 'w3', TO = process.env.TO_TO || 'tw_ski';
const FUEL = Number(process.env.TO_FUEL) || 207.9, N = Number(process.env.TO_N) || 8, FULL = process.env.TO_FULL === '1', MAP = process.env.TO_MAP === 'card';
const r2 = x => (typeof x === 'number' && isFinite(x) ? Math.round(x * 100) / 100 : x);
const B = TR.BUILDS.c172;
const raw = JSON.parse(fs.readFileSync(B.key, 'utf8')), card = (raw.spec || raw).sizing || null;
if (MAP) { if (!card || !card.map || typeof C.genSizeMapSet !== 'function') { console.log('NO MAP TO FORCE'); process.exit(3); } C.genSizeMapSet(card.map); }
const TW = TR.tourWorld(C, IN, fs), W = TW.W;
const A = id => W.aerodromes.find(q => q.id === id);
const w3 = A(FROM), tw = A(TO); if (!w3 || !tw) { console.log('NO STRIP ' + FROM + ' / ' + TO); process.exit(4); } const FL = TR.stripFrame(tw);
const def0 = TR.defOf(C, PT, B.key);
const day = TR.gameDay(C);
const shake = C.genShakedown(C.buildGen(def0.spec), { corners: false });
const ALONG = [0, -2, 2, -4, 4, 0, 0, 1], ACROSS = [0, 0, 0, 0, 0, -0.5, 0.5, 0], DH = [0, 0, 0, 0, 0, 0, 0, 0.3 / 57.29578];
const rows = [];
let sizing = null;
const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
for (let i = 0; i < N; i++) {
  if (!P0) { // auto: the strip centre on its axis, then the pilot's own ap.lineupPose() (the take-off direction, the backtrack)
    P0 = { x: w3.x, z: w3.z, hdg: w3.hdg }; poseHow = 'centre';
    try { const H0 = SH.makeSimHost(C, { spec: def0.spec, place: { from: FROM, to: TO, stand: false, seat: true }, pilot: { kind: 'auto', shakedown: shake, nav: true }, withV: false, day, damage: true }, W);
      H0.sim.reset(0); if (typeof H0.sim.stance === 'function') H0.sim.stance(); C.placeAtLineup(H0.sim, w3, P0, W, H0.def.refs); H0.ap.setRoute(w3, tw);
      const q = H0.ap.lineupPose(); if (q && isFinite(q.x) && isFinite(q.z) && isFinite(q.hdg)) { P0 = { x: q.x, z: q.z, hdg: q.hdg }; poseHow = 'ap.lineupPose'; } } catch (e) { poseHow = 'centre (lineupPose threw: ' + String(e.message).slice(0, 80) + ')'; }
    console.log('POSE ' + FROM + ' > ' + TO + ' ' + poseHow + ' ' + JSON.stringify(P0)); }
  const ux = Math.cos(P0.hdg), uz = Math.sin(P0.hdg);
  const pose = { x: P0.x + ux * ALONG[i % 8] - uz * ACROSS[i % 8], z: P0.z + uz * ALONG[i % 8] + ux * ACROSS[i % 8], hdg: P0.hdg + DH[i % 8], from: FROM, how: 'tour-roll' };
  const row = { i, along: ALONG[i % 8], across: ACROSS[i % 8], dhDeg: r2(DH[i % 8] * 57.29578) };
  const win = [], roll = []; const fine = [];
  try {
    const H = SH.makeSimHost(C, { spec: def0.spec, place: { from: FROM, to: TO, stand: false, seat: true },
      pilot: { kind: 'auto', shakedown: shake, nav: true }, withV: false, day, damage: true }, W);
    const sim = H.sim, def = H.def;
    if (!sizing) sizing = def.parts && def.parts.sizing ? JSON.stringify(def.parts.sizing).slice(0, 300) : 'none';
    // the line-up, sim_host lineup()'s own statements with the tour's pose
    sim.reset(0); if (typeof sim.stance === 'function') sim.stance();
    C.placeAtLineup(sim, w3, pose, W, def.refs);
    if (sim.setEngine && sim.eng) for (let k = 0; k < sim.eng.length; k++) sim.setEngine(k, { key: 'both', running: true });
    if (sim.fuel) { if (typeof sim.setFuel === 'function') sim.setFuel(FUEL); else sim.fuel.litres = FUEL; }
    H.ap.setRoute(w3, tw);
    H.ap.departFrom(w3, tw, C.siteOf(FROM), { atHold: pose });
    H.queueCmd({ cmd: 'start' });
    const EN = def.refs.engine || [], R = ((def.params && def.params.prop) || {}).D / 2 || 0.95;
    const cg0 = sim.cgPos();
    let minLow = Infinity, gTo = 0, dirInfo = null;
    let liftT = null, liftD = null, minC = Infinity, minAt = null, gPk = 0, steps = 0, struck = null;
    let landB = null, FLB = null, offTour = null, brakeOneMain = 0, oneMainT = 0, latMaxT = null;
    let finalSeen = false, airborne = false, td = null, hops = 0, offAt = null, latMax = 0, gLand = 0, wasOn = true, stop = null;
    const tMax = FULL ? 900 : 150;
    while (steps < 60 * tMax) {
      H.step(); steps++;
      const t = steps / 60, ph = H.ap.phase, D = sim.damage ? sim.damage() : null;
      if (D) { gPk = Math.max(gPk, D.gPeak || 0); if (D.propAt && !struck) struck = { what: D.propAt.what, t: r2(t) }; }
      let hx = 0, hy = 0, hz = 0;
      for (const e of EN) { hx += sim.p[e * 3]; hy += sim.p[e * 3 + 1]; hz += sim.p[e * 3 + 2]; }
      hx /= EN.length || 1; hy /= EN.length || 1; hz /= EN.length || 1;
      const clr = hy - R - W.terrainH(hx, hz);
      const onG = sim.wheelsOnGround ? sim.wheelsOnGround() > 0 : false;
      const cg = sim.cgPos(), v = sim.cgVel ? sim.cgVel() : [0, 0, 0], Vg = Math.hypot(v[0], v[2]), o = sim.out || {};
      if (liftT == null && !onG && (ph === 'LIFTOFF' || ph === 'CLIMB')) { liftT = t; liftD = r2(Math.hypot(cg[0] - cg0[0], cg[2] - cg0[2])); }
      if (liftT != null && t <= liftT + 10 && clr < minC) { minC = clr; minAt = r2(t - liftT); }
      if (liftT != null && t <= liftT + 10) { let lo = Infinity; for (let k = 0; k < sim.n; k++) { const y = sim.p[k * 3 + 1] - W.terrainH(sim.p[k * 3], sim.p[k * 3 + 2]); if (y < lo) lo = y; } if (lo < minLow) minLow = lo; gTo = Math.max(gTo, Math.abs(o.nz || 0)); }
      if (!dirInfo && ph === 'ROLL') { const ap = H.ap; dirInfo = { takeoffDir: ap.takeoffDir === undefined ? null : ap.takeoffDir, dirX: ap.dirX === undefined ? null : ap.dirX, dirWhy: ap.dirWhy === undefined ? null : JSON.stringify(ap.dirWhy).slice(0, 300) }; }
      if (i === 0 && steps % 30 === 0 && (liftT == null || t <= liftT + 12)) win.push([r2(t), ph, r2(cg[1] - W.terrainH(cg[0], cg[2])), r2(W.terrainH(hx, hz)), r2(clr), r2(o.V), r2(o.vs), r2((o.pitch || 0) * 57.29578), r2(o.nz), JSON.stringify({ thr: r2(sim.ctl.thr), de: r2(sim.ctl.de), flap: r2(sim.ctl.flap) })].join(' '));
      if (!FULL && liftT != null && t > liftT + 12) break;
      if (FULL) {
        if (ph === 'FINAL' || ph === 'FLARE') finalSeen = true;
        if (liftT != null && cg[1] - W.terrainH(cg[0], cg[2]) > 15) airborne = true;
        const s = FL.s(cg[0], cg[2]), c = FL.c(cg[0], cg[2]);
        if (finalSeen && airborne && onG && !td) {
          const xA = sim.axes()[0], nose = Math.atan2(-xA[2], -xA[0]);
          const wh = typeof C.flightWhere === 'function' ? C.flightWhere(W, cg[0], cg[2]) : null;
          landB = (wh && wh.aero && (wh.kind === 'runway' || wh.kind === 'water')) ? wh.aero : ((H.ap.route && H.ap.route.to) || tw); FLB = TR.stripFrame(landB);
          td = { landB: landB.id, landBwid: landB.wid, landBlen: landB.len, t: r2(t), V: r2(o.V), Vg: r2(Vg), vy: r2(v[1]), along: r2(s), across: r2(c), hdgErrDeg: r2(wrap(nose - Math.atan2(v[2], v[0])) * 57.29578), crabVsRwyDeg: r2(Math.min(Math.abs(wrap(nose - tw.hdg)), Math.abs(wrap(nose - tw.hdg - Math.PI))) * 57.29578) };
        }
        if (td) {
          gLand = Math.max(gLand, Math.abs(o.nz || 0));
          if (wasOn && !onG) hops++;
          if (onG && Vg > 5 && (Math.abs(c) > tw.wid / 2 || Math.abs(s) > tw.len / 2 + 2) && !offAt) offAt = { t: r2(t), along: r2(s), across: r2(c), Vg: r2(Vg) };
          if (onG && Math.abs(c) > latMax) latMaxT = r2(t);
          if (onG) latMax = Math.max(latMax, Math.abs(c));
          const WCx = typeof sim.wheelContacts === 'function' ? sim.wheelContacts() : null, Mx = WCx && WCx.mains;
          if (onG && Mx && Mx.length >= 2 && !Mx.every(Boolean)) { oneMainT += 1 / 60; brakeOneMain = Math.max(brakeOneMain, sim.ctl.brake || 0); }
          if (steps % 6 === 0 && fine.length < 900) fine.push([r2(t), ph, r2(s), r2(c), r2(Vg), r2(v[1]), r2((o.roll || 0) * 57.29578), Mx ? Mx.map(b => (b ? 1 : 0)).join('') : '?', r2(sim.ctl.brake || 0), r2(sim.ctl.dr || 0)].join(' '));
          if (FLB && (ph === 'ROLLOUT' || ph === 'FLARE') && onG && Vg > 5 && !offTour) { const sb = FLB.s(cg[0], cg[2]), cb = FLB.c(cg[0], cg[2]); if (Math.abs(cb) > landB.wid / 2 || Math.abs(sb) > landB.len / 2 + 2) offTour = { t: r2(t), ph, along: r2(sb), across: r2(cb), Vg: r2(Vg) }; }
          if (steps % 30 === 0) { const xA = sim.axes()[0], nose = Math.atan2(-xA[2], -xA[0]);
            roll.push([r2(t), ph, r2(s), r2(c), r2(Vg), r2(v[1]), r2(Math.min(Math.abs(wrap(nose - tw.hdg)), Math.abs(wrap(nose - tw.hdg - Math.PI))) * 57.29578), r2((o.roll || 0) * 57.29578), sim.wheelsOnGround ? sim.wheelsOnGround() : '?', JSON.stringify({ dr: r2(sim.ctl.dr), da: r2(sim.ctl.da), brake: r2(sim.ctl.brake), thr: r2(sim.ctl.thr) })].join(' ')); }
          wasOn = onG;
        }
        if (ph === 'STOPPED') { stop = { t: r2(t), along: r2(s), across: r2(c) }; break; }
      }
      if (H.crashed() || (D && D.over)) break;
    }
    const ok3 = isFinite(minC) && isFinite(minLow) && minC >= 1 && minLow >= 1 && gTo < 3;
    Object.assign(row, { bar: ok3 ? 'MEETS' : 'FAILS', minLowNode: r2(minLow), nzMaxTo: r2(gTo), dir: dirInfo, liftT: r2(liftT), liftD, minClr: r2(minC), minAtS: minAt, strike: struck, crashed: !!(sim.damage && sim.damage().over), gPeak: r2(gPk), phase: H.ap.phase });
    const LR = H.ap.report && H.ap.report.landing;
    if (FULL) Object.assign(row, { marginCross: r2(tw.wid / 2 - latMax), latMaxT, brakeOneMain: r2(brakeOneMain), oneMainS: r2(oneMainT), stopLeft: LR ? LR.stopLeft : null, apLanding: LR || null, td, hops, latMax: r2(latMax), halfWid: r2(tw.wid / 2), offStrip: offAt, offStripTour: offTour, gLand: r2(gLand), stop });
    const rep = H.ap.report || {}, says = [].concat(rep.verdicts || [], rep.warnings || []).map(v => typeof v === 'string' ? v : (v.code || '') + (v.note ? ': ' + v.note : ''));
    row.says = says.filter(s => /rising|ground|run-up|go-around|divert|slope|cross|reject|takeoff/i.test(s)).slice(0, 6).map(s => s.slice(0, 160));
  } catch (e) { row.error = String(e && e.stack || e).slice(0, 600); }
  rows.push(row);
  console.log('  ' + JSON.stringify(row));
  if (i === 0) { console.log('  nudge 0, the take-off, lift-off -6 .. +12 s at 0.5 s: t phase cgAGL groundUnderHub propClr V vs pitch nz ctl'); for (const w of win) { const tt = Number(w.split(' ')[0]); if (row.liftT == null || tt >= row.liftT - 6) console.log('   ' + w); } }
  if (FULL && (i === 0 || row.offStrip || row.offStripTour)) { console.log('  nudge ' + i + ', the landing from 5 s before the touch to the stop at 0.5 s: t phase along across Vg vy noseVsRwyDeg roll wheels ctl'); for (const w of roll) console.log('   ' + w); }
  if (FULL && (process.env.TO_ROWS === '1' || row.offStrip || row.marginCross < 0.5)) { console.log('  nudge ' + i + ', 0.1 s from the touch to the peak cross (' + row.latMaxT + ' s) + 1 s: t phase along across Vg vy roll mains(L R) brake dr'); const t0 = row.td ? row.td.t : 0; for (const w of fine) { const tt = Number(w.split(' ')[0]); if (tt >= t0 - 0.2 && (row.latMaxT == null || tt <= row.latMaxT + 1)) console.log('   ' + w); } }
}
const ok = rows.filter(r => typeof r.minClr === 'number' && isFinite(r.minClr)).map(r => r.minClr).sort((a, b) => a - b);
const med = ok.length ? (ok.length % 2 ? ok[(ok.length - 1) / 2] : (ok[ok.length / 2 - 1] + ok[ok.length / 2]) / 2) : null;
const sum = { label, head: process.env.LEG_HEAD || null, nokeel: process.env.FLYDIY_NOKEEL === '1', map: MAP ? 'card forced' : 'as the host', sizing, pose: P0, poseHow, route: FROM + '>' + TO, n: rows.length,
  minClr: ok.length ? ok[0] : null, medianClr: r2(med), meetsBar: rows.filter(r => r.bar === 'MEETS').length, minLowNode: r2(Math.min(...rows.map(r => typeof r.minLowNode === 'number' ? r.minLowNode : Infinity))), nzMaxTo: r2(Math.max(...rows.map(r => r.nzMaxTo || 0))), strikes: rows.filter(r => r.strike).length, crashes: rows.filter(r => r.crashed).length, errors: rows.filter(r => r.error).length };
if (FULL) Object.assign(sum, { landed: rows.filter(r => r.td).length, offStrip: rows.filter(r => r.offStrip).length, offStripTour: rows.filter(r => r.offStripTour).length, stopped: rows.filter(r => r.stop).length,
  latMaxMax: r2(Math.max(...rows.map(r => r.latMax || 0))), minMarginCross: r2(Math.min(...rows.map(r => typeof r.marginCross === 'number' ? r.marginCross : Infinity))), brakeOneMainMax: r2(Math.max(...rows.map(r => r.brakeOneMain || 0))), stopLeft: rows.map(r => r.stopLeft), gLandMax: r2(Math.max(...rows.map(r => r.gLand || 0))) });
fs.writeFileSync(path.join(process.env.LEG_OUT || '.', 'to_' + label + '.json'), JSON.stringify({ sum, rows }, null, 1));
console.log('TO ' + JSON.stringify(sum));
