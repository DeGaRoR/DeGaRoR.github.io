// GLIDERS (WS-524) rest probe: a glider list file on the Glider Field (w23), the page's lineup, settled - what touches
// the ground (each node within 5 cm of it: its tag, its height over the terrain, its contact radius), the attitude, the
// gear refs; then (a powered card) the brakes off and full throttle for 12 s: the engine's state, the thrust, the speed.
// The Archaeopteryx sat 8 deg nose-down and never moved on its own (pilot_trace: rejected at 8 s at V = 0.0).
// node tools/glider_rest.js <ls4|archae> [field=w23]
'use strict';
const path = require('path'), fs = require('fs');
const T = __dirname;
const C = require(path.join(T, 'flight_core.js')), IN = require(path.join(T, 'island_node.js')), LB = require(path.join(T, '_load_build.js'));
const [plane, fieldId] = process.argv.slice(2).filter(a => !a.startsWith('--'));
const FILES = { ls4: 'builds/candidates/ls4_2026-11.json', archae: 'builds/archaeopteryx_2026-11-10.json' };
const f = (x, n = 2) => (x == null || !isFinite(x)) ? '-' : (+x).toFixed(n);
const W = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });
const a = W.aerodromes.find(q => q.id === (fieldId || 'w23'));
const lb = LB.loadBuild(FILES[plane]);
const def = C.buildGen(C.genMigrateSpec(lb.spec));
const sim = C.makeSim(def, W); sim.reset(0);
C.placeAtAerodrome(sim, a); C.seatOnGround(sim, (x, z) => W.terrainH(x, z), def.refs);   // (the page's lineup: placed, the wheels seated on their ground)
const R = def.refs || {};
console.log('LAUNCH WHEEL ' + (def.params && def.params.launchWheel ? 'fitted' : 'none') + '; nose-hook node ' + JSON.stringify(R.towHook || null));
console.log('PLANE ' + plane + ' mass ' + f(sim.totalM, 0) + ' kg at ' + a.id + '; gear ' + JSON.stringify(lb.spec.gear) + '; refs ' +
  Object.keys(R).filter(k => /gear|wheel|axle|skid|nose|tail|mono|contact|tow/i.test(k)).map(k => k + '=' + JSON.stringify(R[k]).slice(0, 60)).join(' '));
const pitchOf = () => -Math.asin(sim.axes()[0][1]) * 57.3;
const touching = () => { const out = [];
  for (let i = 0; i < sim.n; i++) { const g = W.terrainH(sim.p[i * 3], sim.p[i * 3 + 2]), h = sim.p[i * 3 + 1] - g, r = def.nodes[i].r || 0;
    if (h - r < 0.05) out.push(i + ':' + (def.nodes[i].tag || '?') + ' h ' + f(h, 3) + ' r ' + f(r, 3) + ' gap ' + f(h - r, 3) + ' x ' + f(def.nodes[i].p[0]) + ' y ' + f(def.nodes[i].p[1]) + ' z ' + f(def.nodes[i].p[2])); }
  return out; };
for (const tSet of [0, 2, 10]) {
  while (sim.t < tSet - 1e-6) sim.step(1 / 60);
  console.log('REST t ' + tSet + ' s: pitch ' + f(pitchOf(), 1) + ' deg, wheels on ground ' + sim.wheelsOnGround() + ', touching:');
  for (const s of touching()) console.log('   ' + s);
  // (the user's 02/20 picture: the wing and its winglet into the tarmac) the bank, and the deepest nodes whatever they are
  const dp = []; for (let i = 0; i < sim.n; i++) { const h = sim.p[i * 3 + 1] - W.terrainH(sim.p[i * 3], sim.p[i * 3 + 2]); dp.push([h - (def.nodes[i].r || 0), i]); }
  dp.sort((p, q) => p[0] - q[0]);
  console.log('   bank ' + f(Math.asin(sim.axes()[2][1]) * 57.3, 1) + ' deg; deepest: ' + dp.slice(0, 6).map(([g, i]) => i + ':' + (def.nodes[i].tag || '?') + ' ' + f(g, 3) + (def.nodes[i].r ? ' (r ' + f(def.nodes[i].r, 3) + ')' : '')).join(', '));
}
const D = sim.damage ? sim.damage() : null;
console.log('DAMAGE at rest: breaks ' + (D ? D.breaks : '-') + ' yields ' + (D ? D.yields : '-') + (D && D.firstBreak ? ' first ' + JSON.stringify(D.firstBreak) : ''));
// the engine: brakes off, full throttle, 12 s
const E = sim.eng || [];
console.log('ENGINES ' + E.length + ': ' + E.map((e, i) => i + ' running ' + e.running + ' key ' + e.key + ' seized ' + e.seized).join('; ') + '; spec engines ' + JSON.stringify(lb.spec.engines).slice(0, 160));
if (E.length && !(def.spec.prop && def.spec.prop.none)) {
  sim.ctl.brake = 0; sim.ctl.thr = 1;
  const c0 = sim.cgPos();
  for (let s = 1; s <= 12; s++) { for (let k = 0; k < 60; k++) { sim.ctl.brake = 0; sim.ctl.thr = 1; sim.step(1 / 60); }
    const v = sim.cgVel(), c = sim.cgPos(), o = sim.out || {};
    console.log('  THR t ' + s + ' s: V ' + f(Math.hypot(v[0], v[2])) + ' m/s, moved ' + f(Math.hypot(c[0] - c0[0], c[2] - c0[2]), 1) + ' m, pitch ' + f(pitchOf(), 1) +
      ', thrust ' + f(o.thrust, 0) + ' N, rpm ' + JSON.stringify(o.rpm) + ', power ' + f(o.powerK, 2) + ', thrustK ' + f(o.thrustK, 2) + ', wheels ' + sim.wheelsOnGround() +
      (E[0] ? ', eng0 running ' + E[0].running + ' key ' + E[0].key : '') + (o.launchWheelOff != null ? ', launch wheel off at ' + f(o.launchWheelOff, 1) : ''));
  }
}
