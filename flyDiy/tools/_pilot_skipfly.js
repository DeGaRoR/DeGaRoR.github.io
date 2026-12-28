// PILOT PROBE (28 Dec, A0: the C172 abort at the mine; not a gate). A card placed at an aerodrome's line-up (GATE LINEUP's skip), calm air, Jolene: the departure plan, the verdicts word for
// word, speed / along / cross each second of the roll, the end. usage: node flyDiy/tools/_pilot_skipfly.js <card.json under flyDiy> <aerodrome id> [maxS]
'use strict';
const path = require('path'), fs = require('fs');
const FD = path.join(__dirname, '..'), T = __dirname, [card, id, maxA] = process.argv.slice(2);
const C = require(path.join(T, 'flight_core.js')), IN = require(path.join(T, 'island_node.js')), LB = require(path.join(T, '_load_build.js'));
const W = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });
const a = W.aerodromes.find(q => q.id === id); if (!a) { console.log('no aerodrome ' + id + ': ' + W.aerodromes.map(q => q.id).join(' ')); process.exit(1); }
const def = C.buildGen(C.genMigrateSpec(LB.loadBuild(path.join(FD, card)).spec));
const site = C.siteOf(a.id);
const ux = Math.cos(a.hdg), uz = Math.sin(a.hdg), cr = (x, z) => -(x - a.x) * uz + (z - a.z) * ux, al = (x, z) => (x - a.x) * ux + (z - a.z) * uz;
console.log(path.basename(card), a.id, JSON.stringify({ len: a.len, wid: a.wid, surface: a.surface, elev: a.elev, hdg: +(a.hdg * 57.3).toFixed(1), altiport: !!a.altiport, profile: a.profile || null }));
const P = def.params, A = P.ap || {};
console.log('sheet', JSON.stringify({ mass: Math.round(P.mass || 0), VRot: A.VRot, TORun: A.TORun, VTailUp: A.VTailUp, flapsTO: A.flapTO ?? null }));
let sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance();
if (site && site.stand) C.placeAtStand(sim, a, site.stand); else C.placeAtAerodrome(sim, a);
C.seatOnGround(sim, (x, z) => W.terrainH(x, z), def.refs);
let ap = C.makePilot(sim, def, W, {}); ap.setRoute(a, a); ap.departFrom(a, a, site);
const pose = ap.lineupPose();
sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance();
C.placeAtLineup(sim, a, pose, W, def.refs);
ap = C.makePilot(sim, def, W, {}); ap.setRoute(a, a); ap.departFrom(a, a, site, { atHold: pose });
const tx = Math.cos(pose.hdg), tz = Math.sin(pose.hdg);
console.log('pose', pose.how, 'along', al(pose.x, pose.z).toFixed(1), 'of +-', (a.len / 2).toFixed(0), '| run ahead', (a.len / 2 - al(pose.x, pose.z) * Math.sign(tx * ux + tz * uz)).toFixed(0), 'm');
let last = '', nv = 0, s0 = null;
for (let s = 0; s < (+maxA || 90) * 60; s++) {
  ap.update(1 / 60); sim.step(1 / 60);
  const t = s / 60, c = sim.cgPos(), v = sim.cgVel(), V = Math.hypot(v[0], v[2]);
  if (ap.phase !== last) { console.log('t', t.toFixed(1), ap.phase, 'V', V.toFixed(1), 'along', al(c[0], c[2]).toFixed(1), 'cross', cr(c[0], c[2]).toFixed(1), 'flap', (sim.ctl.flap ?? 0).toFixed(2)); last = ap.phase; if (ap.phase === 'ROLL') s0 = s; }
  if (s0 !== null && (s - s0) % 60 === 0 && ap.phase === 'ROLL') console.log('  roll', ((s - s0) / 60).toFixed(0), 's V', V.toFixed(1), 'along', al(c[0], c[2]).toFixed(1), 'thr', (sim.ctl.thr ?? 0).toFixed(2), 'brake', (sim.ctl.brake ?? 0).toFixed(2), 'flap', (sim.ctl.flap ?? 0).toFixed(2), 'agl', (c[1] - W.terrainH(c[0], c[2])).toFixed(2));
  const vs = ap.report.verdicts; while (nv < vs.length) { const q = vs[nv++]; console.log('  VERDICT t', t.toFixed(1), q.code, '-', q.text || q.msg || JSON.stringify(q)); }
  if (ap.phase === 'CLIMB' || ap.phase === 'STOPPED' || sim.broken) break;
}
console.log('dep', JSON.stringify(ap.report.dep || null));
