#!/usr/bin/env node
// PROBE (* Pilot, 22 Dec; never for landing): THE TAXI TURNS from the stand on the Lab's test field and HOME (analytic). Per flight:
// the follower's cross-track error against its own path (max, and in the turns), the rudder pinned time, the brake, the speed,
// and the time from the start to ROLL. The HP laptop's Cub (21 Dec) S-turned at 3.2-3.8 m/s with the rudder pinned on +-0.85,
// no brake, R 25-30 m where the path's fillets are 12 m.
//   node tools/_p_taxiturn.js [cards=cub,carbon,c172] [worlds=flat,ana] [trace]
'use strict';
const path = require('path');
const T = __dirname;
const L = require(path.join(T, '_treecrash_lib.js')), LB = require(path.join(T, '_load_build.js'));
const C = L.core();
const SH = require(path.join(T, '..', 'src', 'viewer', 'sim_host.js'));
const FILES = { cub: 'builds/cub_2026-09-20_corrected.json', carbon: 'builds/candidates/carbon_cub_ss.json', c172: 'builds/cessna172r_2026-11-08.json',
  jodel: 'builds/jodel_2026-09-20_corrected.json' };
const cards = (process.argv[2] || 'cub,carbon,c172').split(','), worlds = (process.argv[3] || 'flat,ana').split(','), TRACE = process.argv.includes('trace');

function fly(card, wname) {
  const spec = LB.loadBuild(FILES[card]).spec;
  const def0 = C.buildGen(C.genMigrateSpec(spec));
  const def = Object.assign({}, def0, { params: Object.assign({}, def0.params, { damage: false }), cert: null });
  const W = wname === 'flat' ? C.makeWorld(0, { flat: true }) : C.makeWorld();
  W.wind = () => [0, 0, 0];
  const sim = C.makeSim(def, W);
  const H = SH.makeSimHost(C, { keepSim: { def, sim }, day: false, world: {}, place: { from: 'HOME', stand: true } }, W);
  H.queueCmd({ cmd: 'start' });
  let xtMax = 0, xtSum = 0, n = 0, pin = 0, brk = 0, bd = 0, vMax = 0, tRoll = null, last = '', worst = null;
  const rows = [];
  while (H.steps < 600 * 60 && !H.diverged()) {
    H.step();
    const ap = H.ap, p = ap.phase, c = sim.cgPos(), v = sim.cgVel(), Vg = Math.hypot(v[0], v[2]), ct = sim.ctl;
    if (p === 'ROLL') { tRoll = ap.t; break; }
    if (p !== last) { last = p; if (TRACE) console.log('   ' + ap.t.toFixed(1) + ' ' + p); }
    if ((p === 'TAXI' || p === 'LINEUP') && ap.path && ap.path.pts && ap.path.pts.length && Vg > 0.3) {
      let d = Infinity; for (const q of ap.path.pts) { const e = Math.hypot(q.x - c[0], q.z - c[2]); if (e < d) d = e; }
      n++; xtSum += d; if (d > xtMax) { xtMax = d; worst = { t: +ap.t.toFixed(1), x: +c[0].toFixed(1), z: +c[2].toFixed(1), V: +Vg.toFixed(2), dr: +(ct.dr || 0).toFixed(2) }; }
      if (Math.abs(ct.dr || 0) > 0.8) pin++;
      if ((ct.brake || 0) > 0.02) brk++;
      if (Math.abs(ct.brakeD || 0) > 0.02) bd++;
      vMax = Math.max(vMax, Vg);
      if (TRACE && H.steps % 15 === 0) rows.push([ap.t.toFixed(2), c[0].toFixed(1), c[2].toFixed(1), Vg.toFixed(2), (ct.dr || 0).toFixed(2), (ct.brake || 0).toFixed(2), (ct.brakeD || 0).toFixed(2), d.toFixed(2)].join(','));
    }
  }
  const fps = 60;
  return { card, world: wname, tRoll: tRoll == null ? null : +tRoll.toFixed(1), xtMax: +xtMax.toFixed(2), xtMean: n ? +(xtSum / n).toFixed(2) : null,
           pinS: +(pin / fps).toFixed(1), brakeS: +(brk / fps).toFixed(1), brakeDS: +(bd / fps).toFixed(1), vMax: +vMax.toFixed(2), worst, rows: TRACE ? rows : undefined };
}

for (const w of worlds) for (const k of cards) {
  const t0 = Date.now(), r = fly(k, w);
  const rows = r.rows; delete r.rows;
  console.log('TT ' + JSON.stringify(r) + ' (' + ((Date.now() - t0) / 1000).toFixed(0) + ' s)');
  if (rows) { console.log('t,x,z,Vg,dr,brake,brakeD,xt'); for (const q of rows) console.log(q); }
}
