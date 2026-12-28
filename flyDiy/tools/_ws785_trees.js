#!/usr/bin/env node
// _ws785_trees.js - SCRATCH (WS-785, never in a ready): THE TREES IN JOLENE HOME'S CLIMB-OUTS, for the user's question
// (accept 13 in calm air, or a small clearing off 31). For each way out: the scorer's reqClimb and its obstacle, then along
// the straight climb-out cone (the scorer's samples, 25 m steps to 1500 m, the five lines across): the highest tree top over
// a normal climb (farH + the sheet's gammaClimb x d) for the Cub and the DC-3, and the trees (world.trees, 16 m per unit
// of scale) a clearing must take so the scorer's charge goes (reqClimb <= half the pilot's climb, 0.8 x the sheet's).
//   node tools/_ws785_trees.js
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname;
const C = require(path.join(T, 'flight_core.js'));
const IN = require(path.join(T, 'island_node.js'));
const BJ = require(path.join(T, '_bake_joined.js'));
BJ.loadPanel();
const W = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });
const a = W.aerodromes.find(q => q.id === 'HOME');
const pw = Object.create(W, { canopyH: { value: (x, z, r) => C.VPROFILE.obstAbove(W, x, z, r) } });
const M = C.siteRunwayModel(a, pw), R = C.siteRunway(a);
const cub = C.buildGen(BJ.bakeCard('cub').spec);
const dcRaw = JSON.parse(fs.readFileSync(path.join(T, '..', 'builds', 'candidates', 'dc3_2026-10.json'), 'utf8'));
const dc3 = C.buildGen(C.cardSpecOf ? (dcRaw.spec ? C.cardSpecOf(dcRaw) : dcRaw) : dcRaw.spec || dcRaw);
const planes = [['Cub', cub], ['DC-3', dc3]].map(([n, d]) => { const S = C.machineSheet(d, {}); return { n, g: S && S.gammaClimb || 0.08 }; });
console.log('sheet gammaClimb: ' + planes.map(p => p.n + ' ' + (p.g * 100).toFixed(1) + ' %').join(', ') + ' (the pilot scores 0.8 x it; the charge starts past half of that)');
const ds = []; for (let d = 25; d < 600; d += 25) ds.push(d); for (let d = 600; d <= 1500; d += 100) ds.push(d);
const half = R.wid / 2 + 25, tip = R.wid / 2 + 6;
for (const D of M.dir) {
  const u = D.u, far = D.k === 0 ? R.end0 : R.end1, farH = D.farH;
  const hdg = Math.round(((Math.atan2(u[0], -u[1]) * 180 / Math.PI) + 360) % 360);
  console.log('\n== way out heading ' + hdg + ' deg (runway ' + String(Math.round(hdg / 10) || 36).padStart(2, '0') + '): reqClimb ' + (D.reqClimb * 100).toFixed(1) + ' %, obstacle ' + JSON.stringify(D.climbObst) + ', turn ' + D.climbTurn + ', farH ' + farH);
  for (const p of planes) {
    let worst = -Infinity, at = null;
    for (const d of ds) for (const c of [-half, -tip, 0, tip, half]) {
      const x = far.x + u[0] * d - u[1] * c, z = far.z + u[1] * d + u[0] * c;
      const top = W.terrainH(x, z) + C.VPROFILE.obstAbove(W, x, z, 20), ex = top - (farH + p.g * d);
      if (ex > worst) { worst = ex; at = { d, c: Math.round(c), top: Math.round(top * 10) / 10, line: Math.round((farH + p.g * d) * 10) / 10 }; }
    }
    console.log('  ' + p.n + ' climbing ' + (p.g * 100).toFixed(1) + ' %: the highest top stands ' + worst.toFixed(1) + ' m ' + (worst > 0 ? 'ABOVE' : 'below') + ' its climb line ' + JSON.stringify(at));
    // the clearing: every tree within 20 m of a sample whose top is over the no-charge line (0.5 x 0.8 x gammaClimb)
    const lim = 0.5 * 0.8 * p.g, take = new Set();
    for (const d of ds) for (const c of [-half, -tip, 0, tip, half]) {
      const x = far.x + u[0] * d - u[1] * c, z = far.z + u[1] * d + u[0] * c;
      const near = []; W.treesNear(x, z, near);
      for (const i of near) {
        const t = W.trees[i]; if (Math.hypot(t.x - x, t.z - z) > 20) continue;
        const lat = Math.max(0, Math.abs(c) - tip) * 0.2;   // the lateral surface (1:5 past the wingtip line)
        if (t.h + 16 * t.s - lat > farH + lim * d) take.add(i);
      }
    }
    const xs = [...take].map(i => W.trees[i]);
    const box = xs.length ? xs.reduce((b, t) => { const s = (t.x - far.x) * u[0] + (t.z - far.z) * u[1]; return [Math.min(b[0], s), Math.max(b[1], s)]; }, [Infinity, -Infinity]) : null;
    console.log('    a clearing for no charge (' + (lim * 100).toFixed(1) + ' %): ' + xs.length + ' trees' + (box ? ', ' + Math.round(box[0]) + '-' + Math.round(box[1]) + ' m past the end' : '') + ' (the woodland\'s trees only; houses / props / the canopy map not counted)');
  }
}
