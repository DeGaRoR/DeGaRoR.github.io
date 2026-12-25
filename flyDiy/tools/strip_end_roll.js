#!/usr/bin/env node
// strip_end_roll.js (AFB39, 2026-12-10) - AN AEROPLANE ROLLED OVER A BUMPY STRIP'S END, against the same strip made flat.
//
//   node tools/strip_end_roll.js                                   w20 (Pacific Airfield); cub, c172, jodel; both ends; 5 and 20 m/s; in and out
//   node tools/strip_end_roll.js --strips w20,w14 --planes cub,c172 --v 5,20 [--json file]
//   FLYDIY_GROUND_RASTER=1 node tools/strip_end_roll.js            the same on the cooked-grid ground, as the page's wheels read it
//
// Why: a strip's `micro` (its bumpiness) also gives it a crown, which rises from nothing over the last 4 m of each end
// (26b_strip_micro END_IN): Pacific Airfield's w20 climbs 12 cm there, 4.4 % at the steepest (HOME at the same chaos: 17 cm, 6.6 % - the user, 10 Dec:
// 'Leave the home runway flat'). The autopilot joins a strip inside its ends,
// so no taxi flight crosses one; a player's taxi, a landing short or an overrun does. Each run is placed
// 20 m before the line on the centreline, given its speed, the throttle closed, and rolled 45 m. Printed per run, bumpy
// beside flat: the longest time all the mains were off the ground (a hop), the pitch's swing, the contact's peak g, a prop
// strike, and what the damage layer says. It judges nothing but the three that are never acceptable: exit 1 on a prop
// strike, a break or a hop over 0.1 s that the flat strip does not have.
'use strict';
const fs = require('fs'), path = require('path');
const TPL = require('./_test_planes.js');   // the test planes (archetypes retired, tools only)
const T = __dirname, arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const PT = require(path.join(T, 'pilot_trace.js')); PT.loadPanel();
const C = require(path.join(T, 'flight_core.js')), IN = require(path.join(T, 'island_node.js')), DS = require(path.join(T, '_cage_design.js'));
const STRIPS = arg('strips', 'w20').split(','), PLANES = arg('planes', 'cub,c172,jodel').split(','), VS = arg('v', '5,20').split(',').map(Number);
const text = fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8');
const flat = JSON.parse(text); for (const r of flat.layers.runways) if (STRIPS.includes(r.id)) { if (!r.micro) throw new Error(r.id + ' has no micro: nothing to compare'); delete r.micro; }

function run(W, def, a, end, dir, v) {
  const s = end ? 1 : -1, ux = Math.cos(a.hdg), uz = Math.sin(a.hdg), L = a.len / 2;
  // dir 'in': from 20 m outside the end toward the middle; 'out': from 20 m inside, off the end
  const from = s * (L + (dir === 'in' ? 20 : -20)), k = dir === 'in' ? -s : s, fx = ux * k, fz = uz * k, hdg = Math.atan2(fz, fx);
  const sim = C.makeSim(def, W); sim.reset(0);
  C.placeAtLineup(sim, a, { x: a.x + ux * from, z: a.z + uz * from, hdg }, W, def.refs);
  sim.ctl.thr = 0; sim.ctl.brake = 1; for (let i = 0; i < 180; i++) sim.step(1 / 60); sim.ctl.brake = 0;
  const c0 = sim.cgPos(), gr = (W.terrainH(c0[0] + fx * 2, c0[2] + fz * 2) - W.terrainH(c0[0] - fx * 2, c0[2] - fz * 2)) / 4;
  for (let i = 0; i < sim.n; i++) { sim.v[i * 3] += fx * v; sim.v[i * 3 + 1] += gr * v; sim.v[i * 3 + 2] += fz * v; }
  const out = { hop: 0, hopAt: null, lo: 99, hi: -99, went: 0, vEnd: 0, nan: false };
  let off = 0;
  for (let f = 0; f < 60 * 20; f++) {
    sim.step(1 / 60);
    const c = sim.cgPos(), w = (c[0] - c0[0]) * fx + (c[2] - c0[2]) * fz, cv = sim.cgVel();
    if (!isFinite(w)) { out.nan = true; break; }
    out.went = w; out.vEnd = cv[0] * fx + cv[2] * fz;
    if (f > 6) {   // (the push's own start settles in a tenth of a second)
      const p = Math.asin(Math.max(-1, Math.min(1, -sim.axes()[0][1]))) * 57.2958;   // (axes()[0] points aft)
      out.lo = Math.min(out.lo, p); out.hi = Math.max(out.hi, p);
      const up = sim.wheelContacts().mains.every(q => !q);
      off = up ? off + 1 / 60 : 0; if (off > out.hop) { out.hop = off; out.hopAt = w - 20; }
    }
    if (w > 45 || (f > 60 && out.vEnd < 0.1)) break;
  }
  const D = sim.damage ? sim.damage() : null;
  return Object.assign(out, { g: D ? D.gPeak : null, prop: !!(D && D.propStrike), broken: D ? D.breaks : null, dented: !!(D && D.dented) });
}
const defs = PLANES.map(key => { const A = TPL.of(DS).TEST_PLANES.find(x => x.key === key); if (!A) throw new Error('no such archetype: ' + key); const def = C.buildGen(DS.designBake(A.sel, A.over)); return Object.assign({}, def, { params: Object.assign({}, def.params, { damage: true }) }); });
const jobs = []; PLANES.forEach((key, p) => { for (const id of STRIPS) for (const end of [0, 1]) for (const dir of ['in', 'out']) for (const v of VS) jobs.push({ key, p, id, end, dir, v }); });
// one world at a time, every run in it: the bumpy strips are published to a module-wide list (STRIP_MICRO.publish), the last world's
const all = [text, JSON.stringify(flat)].map(prem => { const W = IN.islandWorld('jolene', { premises: prem }); return jobs.map(q => run(W, defs[q.p], W.aerodromes.find(a => a.id === q.id), q.end, q.dir, q.v)); });
const rows = []; let bad = 0;
jobs.forEach((q, n) => {
  const b = all[0][n], f = all[1][n];
  const red = b.nan || !(b.went > 21) || (b.prop && !f.prop) || ((b.broken || 0) > (f.broken || 0)) || (b.hop > 0.1 && b.hop > f.hop + 0.05); if (red) bad++;
  const say = w => 'hop ' + w.hop.toFixed(2) + ' s, pitch ' + w.lo.toFixed(1) + '..' + w.hi.toFixed(1) + ', ' + (w.g == null ? 'no damage layer' : w.g.toFixed(2) + ' g') + (w.prop ? ', PROP STRIKE' : '') + (w.broken ? ', BROKEN ' + w.broken : '') + (w.dented ? ', dented' : '') + ', rolled ' + w.went.toFixed(0) + ' m';
  console.log((red ? 'RED  ' : 'ok   ') + q.key.padEnd(6) + q.id.padEnd(5) + ' end ' + q.end + ' ' + q.dir.padEnd(3) + ' ' + String(q.v).padStart(2) + ' m/s | bumpy: ' + say(b) + ' | flat: ' + say(f));
  rows.push({ key: q.key, id: q.id, end: q.end, dir: q.dir, v: q.v, bumpy: b, flat: f, red });
});
if (arg('json')) fs.writeFileSync(arg('json'), JSON.stringify(rows, null, 1));
console.log(bad ? bad + ' of ' + rows.length + ' runs red' : 'all ' + rows.length + ' runs clean');
process.exit(bad ? 1 : 0);
