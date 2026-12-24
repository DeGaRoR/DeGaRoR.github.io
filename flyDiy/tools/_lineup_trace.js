#!/usr/bin/env node
'use strict';
// PROBE (never to land) - GATE LINEUP's skip, traced, for one Jolene aerodrome (World's w17: HOLD>LINEUP>FLARE, a 3.15 m/s
// drop). The same pose, placement and hand-over as tools/_lineup_check.js oneStrip (copied, never required: a gate script runs
// its battery when loaded), then a line every 0.25 s for 8 s: phase, the CG (x, y, z) and the ground under it, each contact's
// ground and clearance, across the strip (sCr), along it, the nose's heading error, wheels on the ground, vertical speed, and
// the pilot's words as they come.
//   node tools/_lineup_trace.js [--id w17] [--secs 8] [--card cub]
const fs = require('fs'), path = require('path');
const T = __dirname;
const C = require(path.join(T, 'flight_core.js'));
const IN = require(path.join(T, 'island_node.js'));
const BJ = require(path.join(T, '_bake_joined.js'));
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] != null ? argv[i + 1] : d; };
const ID = opt('id', 'w17'), SECS = +opt('secs', '8'), CARD = opt('card', 'cub');

const rwy = a => { const ux = Math.cos(a.hdg), uz = Math.sin(a.hdg);
  return { ux, uz, al: (x, z) => (x - a.x) * ux + (z - a.z) * uz, cr: (x, z) => -(x - a.x) * uz + (z - a.z) * ux }; };
const noseHdg = sim => { const [xA] = sim.axes(); return Math.atan2(-xA[2], -xA[0]); };
const wrap = a => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
function startPose(sim, a, site, W, def) {
  sim.reset(0); if (sim.stance) sim.stance();
  if (site && site.stand) C.placeAtStand(sim, a, site.stand); else C.placeAtAerodrome(sim, a);
  if (W && typeof C.seatOnGround === 'function') C.seatOnGround(sim, (x, z) => W.terrainH(x, z), def.refs);
}
function poseFor(def, W, a, site) {
  const sim = C.makeSim(def, W);
  startPose(sim, a, site, W, def);
  const ap = C.makePilot(sim, def, W, {});
  ap.setRoute(a, a); ap.departFrom(a, a, site);
  let still = 0;
  for (let i = 0; i < 720; i++) {
    sim.ctl.brake = 1; sim.step(1 / 60);
    const v = sim.cgVel(); still = Math.hypot(v[0], v[1], v[2]) < 0.005 ? still + 1 : 0;
    if (i >= 179 && still >= 30) break;
  }
  return ap.lineupPose();
}

BJ.loadPanel();
const card = BJ.bakeCard(CARD);
const def = C.buildGen(card.spec);
const J = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });
const a = J.aerodromes.find(q => q.id === ID);
if (!a) { console.log('no aerodrome ' + ID + ' in Jolene'); process.exit(2); }
const site = C.siteOf(a.id), R = rwy(a);
console.log(`aerodrome ${a.id} ${a.name || ''}: centre (${a.x.toFixed(2)}, ${a.z.toFixed(2)}) hdg ${(a.hdg * 57.3).toFixed(1)} len ${a.len} wid ${a.wid} surface ${a.surface} altiport ${!!a.altiport}`);
console.log(`  site stand ${site && site.stand ? JSON.stringify(site.stand) : '-'}`);
// the strip's ground along its centreline every 5 m, and across at its two ends (a step at an end or an edge shows here)
const g = (al, cr) => J.terrainH(a.x + R.ux * al - R.uz * cr, a.z + R.uz * al + R.ux * cr);
let prof = [];
for (let s = -a.len / 2 - 20; s <= a.len / 2 + 20; s += 5) prof.push(s.toFixed(0) + ':' + g(s, 0).toFixed(2));
console.log('  centreline ground (along m : h m): ' + prof.join(' '));
for (const e of [-1, 1]) {
  const row = [];
  for (let c = -8; c <= 8; c += 1) row.push(c + ':' + g(e * (a.len / 2 - 3), c).toFixed(2));
  console.log(`  across at ${e > 0 ? '+' : '-'}end (3 m in): ` + row.join(' '));
}
const pose = poseFor(def, J, a, site);
console.log(`  pose ${pose.how} (${pose.x.toFixed(2)}, ${pose.z.toFixed(2)}) hdg ${(pose.hdg * 57.3).toFixed(1)}: along ${R.al(pose.x, pose.z).toFixed(1)} across ${R.cr(pose.x, pose.z).toFixed(2)} ground ${J.terrainH(pose.x, pose.z).toFixed(2)}`);
const sim = C.makeSim(def, J);
sim.reset(0); if (sim.stance) sim.stance();
C.placeAtLineup(sim, a, pose, J, def.refs);
const ap = C.makePilot(sim, def, J, {});
ap.setRoute(a, a); ap.departFrom(a, a, site, { atHold: pose });
const ids = def.refs.mains.concat(def.refs.tw != null && def.refs.tw >= 0 ? [def.refs.tw] : def.refs.nw != null && def.refs.nw >= 0 ? [def.refs.nw] : []);
console.log('t | phase | cg x y z | ground@cg | cg-ground | along | sCr | hdgErr deg | onG | vy | per contact: ground / clearance');
let said = 0;
for (let s = 0; s <= SECS * 60; s++) {
  if (s % 15 === 0) {
    const c = sim.cgPos(), v = sim.cgVel(), gc = J.terrainH(c[0], c[2]);
    const per = ids.map(i => { const gh = J.terrainH(sim.p[i * 3], sim.p[i * 3 + 2]); return gh.toFixed(2) + '/' + (sim.p[i * 3 + 1] - sim.r[i] - gh).toFixed(3); }).join(' ');
    console.log(`${(s / 60).toFixed(2)} | ${ap.phase} | ${c[0].toFixed(2)} ${c[1].toFixed(2)} ${c[2].toFixed(2)} | ${gc.toFixed(2)} | ${(c[1] - gc).toFixed(2)} | ${R.al(c[0], c[2]).toFixed(1)} | ${R.cr(c[0], c[2]).toFixed(2)} | ${(wrap(noseHdg(sim) - pose.hdg) * 57.3).toFixed(1)} | ${sim.wheelsOnGround()} | ${v[1].toFixed(2)} | ${per}`);
  }
  const vs = ap.report.verdicts || [];
  while (said < vs.length) { const q = vs[said++]; console.log(`  say ${(s / 60).toFixed(2)} ${q.code}${q.note ? ': ' + q.note.slice(0, 200) : ''}`); }
  if (s === SECS * 60) break;
  ap.update(1 / 60); sim.step(1 / 60);
}
