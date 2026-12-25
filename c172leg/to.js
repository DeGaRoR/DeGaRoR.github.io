#!/usr/bin/env node
// to.js <label> <pose.json>  (* A0 REDS, 25 Dec, A0's coin-toss test of TOUR's C172 crash off w3)
// Run from a built flyDiy/. The user's C172 (F-HCSN) as GATE TOUR flies it (the load door's aeroplane, the game's host,
// the game's day, the garage's shakedown, the damage ON), placed LINED UP on w3 where the tour's leg w3 > tw_ski began its
// roll (pose.json: {x, z, hdg} read off the tour's own trace), the tour's fuel then (207.9 L), the take-off flown by the
// host's own pilot (departFrom atHold). 8 nudges: the start moved along the strip (0, -2, +2, -4, +4, 0, 0, +1 m), across
// it (-0.5 / +0.5 m on 5 and 6), the heading +0.3 deg on 7. Each: the lowest propeller clearance over the ground (the hub's
// height - the disc's radius - the ground under the hub) from lift-off to lift-off + 10 s, whether the prop struck, the
// peak g, lift-off distance. Prints one row per nudge and min / median / strikes.
'use strict';
const fs = require('fs'), path = require('path');
const T = path.resolve('tools');
const PT = require(path.join(T, 'pilot_trace.js')); PT.loadPanel();
const C = require(path.join(T, 'flight_core.js'));
const IN = require(path.join(T, 'island_node.js'));
const TR = require(path.join(T, '_tour_lib.js'));
const SH = require(path.resolve('src', 'viewer', 'sim_host.js'));
const label = process.argv[2] || 'to', P0 = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
const FUEL = Number(process.env.TO_FUEL) || 207.9, N = Number(process.env.TO_N) || 8;
const r2 = x => (typeof x === 'number' && isFinite(x) ? Math.round(x * 100) / 100 : x);
const B = TR.BUILDS.c172;
const TW = TR.tourWorld(C, IN, fs), W = TW.W;
const A = id => W.aerodromes.find(q => q.id === id);
const w3 = A('w3'), tw = A('tw_ski');
const def0 = TR.defOf(C, PT, B.key);
const day = TR.gameDay(C);
const shake = C.genShakedown(C.buildGen(def0.spec), { corners: false });
const ALONG = [0, -2, 2, -4, 4, 0, 0, 1], ACROSS = [0, 0, 0, 0, 0, -0.5, 0.5, 0], DH = [0, 0, 0, 0, 0, 0, 0, 0.3 / 57.29578];
const rows = [];
for (let i = 0; i < N; i++) {
  const ux = Math.cos(P0.hdg), uz = Math.sin(P0.hdg);
  const pose = { x: P0.x + ux * ALONG[i % 8] - uz * ACROSS[i % 8], z: P0.z + uz * ALONG[i % 8] + ux * ACROSS[i % 8], hdg: P0.hdg + DH[i % 8], from: 'w3', how: 'tour-roll' };
  let row = { i, along: ALONG[i % 8], across: ACROSS[i % 8], dhDeg: r2(DH[i % 8] * 57.29578) };
  try {
    const H = SH.makeSimHost(C, { spec: def0.spec, place: { from: 'w3', to: 'tw_ski', stand: false, seat: true },
      pilot: { kind: 'auto', shakedown: shake, nav: true }, withV: false, day, damage: true }, W);
    const sim = H.sim, def = H.def;
    // the line-up, sim_host lineup()'s own statements with the tour's pose
    sim.reset(0); if (typeof sim.stance === 'function') sim.stance();
    C.placeAtLineup(sim, w3, pose, W, def.refs);
    if (sim.setEngine && sim.eng) for (let k = 0; k < sim.eng.length; k++) sim.setEngine(k, { key: 'both', running: true });
    if (sim.fuel) { if (typeof sim.setFuel === 'function') sim.setFuel(FUEL); else sim.fuel.litres = FUEL; }
    H.ap.setRoute(w3, tw);
    H.ap.departFrom(w3, tw, C.siteOf('w3'), { atHold: pose });
    H.queueCmd({ cmd: 'start' });
    const EN = def.refs.engine || [], R = ((def.params && def.params.prop) || {}).D / 2 || 0.95;
    const cg0 = sim.cgPos();
    const win = [];
    let liftT = null, liftD = null, minC = Infinity, minAt = null, gPk = 0, steps = 0, struck = null, lowRoll = Infinity;
    while (steps < 60 * 150) {
      H.step(); steps++;
      const t = steps / 60, ph = H.ap.phase, D = sim.damage ? sim.damage() : null;
      if (D) { gPk = Math.max(gPk, D.gPeak || 0); if (D.propAt && !struck) struck = { what: D.propAt.what, t: r2(t) }; }
      let hx = 0, hy = 0, hz = 0;
      for (const e of EN) { hx += sim.p[e * 3]; hy += sim.p[e * 3 + 1]; hz += sim.p[e * 3 + 2]; }
      hx /= EN.length || 1; hy /= EN.length || 1; hz /= EN.length || 1;
      const clr = hy - R - W.terrainH(hx, hz);
      const onG = sim.wheelsOnGround ? sim.wheelsOnGround() > 0 : false;
      if (liftT == null && !onG && (ph === 'LIFTOFF' || ph === 'CLIMB')) { liftT = t; const cg = sim.cgPos(); liftD = r2(Math.hypot(cg[0] - cg0[0], cg[2] - cg0[2])); }
      if (liftT == null && ph === 'ROLL') lowRoll = Math.min(lowRoll, clr);
      if (liftT != null && t <= liftT + 10 && clr < minC) { minC = clr; minAt = r2(t - liftT); }
      if (i === 0 && steps % 30 === 0) { const cg = sim.cgPos(), o = sim.out || {}; win.push([r2(t), ph, r2(cg[1] - W.terrainH(cg[0], cg[2])), r2(W.terrainH(hx, hz)), r2(clr), r2(o.V), r2(o.vs), r2((o.pitch || 0) * 57.29578), r2(o.nz), JSON.stringify({ thr: r2(sim.ctl.thr), de: r2(sim.ctl.de), flap: r2(sim.ctl.flap) })].join(' ')); }
      if (liftT != null && t > liftT + 12) break;
      if (H.crashed() || (D && D.over)) break;
    }
    const rep = H.ap.report || {}, says = [].concat(rep.verdicts || [], rep.warnings || []).map(v => typeof v === 'string' ? v : (v.code || '') + (v.note ? ': ' + v.note : ''));
    row.says = says.filter(s => /rising|ground|vx|run-up|liftoff/i.test(s)).slice(0, 6).map(s => s.slice(0, 160));
    if (i === 0) { console.log('  nudge 0, lift-off -6 .. +12 s at 0.5 s: t phase cgAGL groundUnderHub propClr V vs pitch nz ctl'); for (const w of win) { const tt = Number(w.split(' ')[0]); if (liftT == null || tt >= liftT - 6) console.log('   ' + w); } }
    Object.assign(row, { liftT: r2(liftT), liftD, minClr: r2(minC), minAtS: minAt, rollMinClr: r2(lowRoll), strike: struck, crashed: !!(sim.damage && sim.damage().over), gPeak: r2(gPk), phase: H.ap.phase, mass: r2(sim.totalM), fuel: sim.fuel ? r2(sim.fuel.litres) : null });
  } catch (e) { row.error = String(e && e.stack || e).slice(0, 600); }
  rows.push(row);
  console.log('  ' + JSON.stringify(row));
}
const ok = rows.filter(r => typeof r.minClr === 'number' && isFinite(r.minClr)).map(r => r.minClr).sort((a, b) => a - b);
const med = ok.length ? (ok.length % 2 ? ok[(ok.length - 1) / 2] : (ok[ok.length / 2 - 1] + ok[ok.length / 2]) / 2) : null;
const sum = { label, head: process.env.LEG_HEAD || null, nokeel: process.env.FLYDIY_NOKEEL === '1', pose: P0, n: rows.length, minClr: ok.length ? ok[0] : null, medianClr: r2(med), strikes: rows.filter(r => r.strike).length, crashes: rows.filter(r => r.crashed).length, errors: rows.filter(r => r.error).length };
fs.writeFileSync(path.join(process.env.LEG_OUT || '.', 'to_' + label + '.json'), JSON.stringify({ sum, rows }, null, 1));
console.log('TO ' + JSON.stringify(sum));
