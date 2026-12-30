// GLIDERS (WS-524) A4 probe: the Archaeopteryx STANDING STILL where the car tow lines it up (HOME 13/31's threshold, the
// page's rwy:HOME:0) chatters - its bank jumps 10 deg in 0.25 s at V 0, ~1600 members yield, and a tail brace (HTL-S6TL)
// kinks at ~5.4 s, with or without a line. Logs every 0.1 s: the bank and pitch, the fastest node (tag, |v|), the gear
// contacts' heights, the yields; then names the node and the contact the chatter starts on.
// node tools/glider_still.js <archae|ls4> [--spot=lineup|centre] [--hands] [--nolw] [--T=8]
'use strict';
const path = require('path'), fs = require('fs');
const ROOT = path.join(__dirname, '..'), T = __dirname;
const C = require(path.join(T, 'flight_core.js')), IN = require(path.join(T, 'island_node.js')), LB = require(path.join(T, '_load_build.js'));
const Dr = require(path.join(ROOT, 'src/vehicle/vehicle_drive.js')), VI = require(path.join(ROOT, 'src/vehicle/vehicle_island.js')), TW = require(path.join(ROOT, 'src/vehicle/tow.js'));
const plane = process.argv[2];
const arg = k => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.split('=')[1] : null; };
const SPOT = arg('spot') || 'lineup', HANDS = process.argv.includes('--hands'), NOLW = process.argv.includes('--nolw'), TMAX = +(arg('T') || 8);
const FILES = { ls4: 'builds/candidates/ls4_2026-11.json', archae: 'builds/archaeopteryx_2026-11-10.json' };
const f = (x, n = 2) => (x == null || !isFinite(x)) ? '-' : (+x).toFixed(n);
const W = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });
const aH = W.aerodromes.find(a => a.id === 'HOME');
const lb = LB.loadBuild(FILES[plane]);
if (NOLW) { lb.spec.gear = Object.assign({}, lb.spec.gear); delete lb.spec.gear.launchWheel; if (lb.spec.cage) lb.spec.cage = Object.assign({}, lb.spec.cage, { s2LaunchWheel: 0 }); }
const def = C.buildGen(C.genMigrateSpec(lb.spec));
// (the build's certificate attached as the game does - app.js certKick / bench_worker 'cert': without it every member broke at its
//  bare material cap, beam 46's compression 0.35 kN against 0.61-0.78 certified - * Deform, 23 Dec; --nocert the old way)
if (!process.argv.includes('--nocert') && typeof C.genCertAttach === 'function') { const t0c = Date.now(); const CC = C.genCertAttach(def); console.log('CERT ' + (CC ? 'attached, limit ' + (+CC.limit).toFixed(2) + ' g, ult ' + (+CC.ult).toFixed(2) + ' g, ' + (Date.now() - t0c) + ' ms' : 'none')); }
const sim = C.makeSim(def, W); sim.reset(0);
const R = def.refs || {}, TAGS = i => (def.nodes[i] && def.nodes[i].tag) || '?';
let x0, z0, hdg;
if (SPOT === 'centre') { x0 = aH.x; z0 = aH.z; hdg = aH.hdg; }
else {
  const G = Dr.vehRoadGraph(VI.vehIslandFromWorld(W, { siteOf: C.siteOf, fieldName: C.fieldName, town: null, from: [C.siteOf('HOME').stand.x, C.siteOf('HOME').stand.z] }).spec);
  const P0 = G.places['rwy:HOME:0'], P1 = G.places['rwy:HOME:1'], dl = Math.hypot(P1.x - P0.x, P1.z - P0.z);
  x0 = P0.x; z0 = P0.z; hdg = Math.atan2((P1.z - P0.z) / dl, (P1.x - P0.x) / dl);
}
const lineUp = h => { sim.reset(0); C.placeAtLineup(sim, aH, { x: x0, z: z0, hdg: h }, W, def.refs); };
lineUp(hdg);
console.log('STILL ' + plane + ' at ' + SPOT + ' (' + f(x0, 1) + ', ' + f(z0, 1) + '), launch wheel ' + (def.params.launchWheel ? 'fitted' : 'none') + ', hands ' + HANDS + '; ground slope here ' +
  f((W.terrainH(x0 + 1, z0) - W.terrainH(x0 - 1, z0)) / 2 * 100, 2) + ' % (x) ' + f((W.terrainH(x0, z0 + 1) - W.terrainH(x0, z0 - 1)) / 2 * 100, 2) + ' % (z), surface ' + (W.surface ? W.surface(x0, z0) : '?') + (W.roughAt ? ', rough ' + JSON.stringify(W.roughAt(x0, z0)) : ''));
const hands = HANDS ? TW.makeTowHands(sim, { ground: W.terrainH(x0, z0) }) : null;
const gearN = [...(R.mains || []), R.tw, R.tw2, ...(R.skids || [])].filter(i => i != null && i >= 0);
const sk = []; for (let i = 0; i < sim.n; i++) if (/^SK/.test(TAGS(i))) sk.push(i);
const gh = i => sim.p[i * 3 + 1] - W.terrainH(sim.p[i * 3], sim.p[i * 3 + 2]) - (def.nodes[i].r || 0);
let first = null, y0 = 0, hr = null, fMin = 0, fMax = 0;
for (let fr = 0; fr <= TMAX * 60; fr++) {
  if (hands) { hr = hands(null, 1 / 60); fMin = Math.min(fMin, hr.runF || 0); fMax = Math.max(fMax, hr.runF || 0); }
  if (fr % 6 === 0) {
    let vm = 0, im = -1; for (let i = 0; i < sim.n; i++) { const v = Math.hypot(sim.v[i * 3], sim.v[i * 3 + 1], sim.v[i * 3 + 2]); if (v > vm) { vm = v; im = i; } }
    const D = sim.damage ? sim.damage() : {}, Ax = sim.axes();
    if (!first && vm > 0.5) first = { t: sim.t, i: im, v: vm };
    console.log(f(sim.t, 1).padStart(5) + ' bank ' + f(Math.asin(Ax[2][1]) * 57.3, 1) + ' pitch ' + f(-Math.asin(Ax[0][1]) * 57.3, 1) + ' | fastest ' + im + ':' + TAGS(im) + ' ' + f(vm, 2) + ' m/s | gear gaps ' +
      gearN.concat(sk).map(i => TAGS(i) + ' ' + f(gh(i), 3)).join(' ') + (hr ? ' | hand ' + f(hr.runF, 0) + ' N (' + f(fMin, 0) + '..' + f(fMax, 0) + ')' : '') + ' | wheels ' + sim.wheelsOnGround() + ' yields ' + (D.yields || 0) + ' breaks ' + (D.breaks || 0) + (D.firstBreak ? ' first ' + JSON.stringify(D.firstBreak).slice(0, 90) : ''));
    fMin = fMax = 0;
    if (D.crashed) break;
  }
  sim.step(1 / 60);
}
console.log('FIRST node over 0.5 m/s: ' + (first ? first.i + ':' + TAGS(first.i) + ' at t ' + f(first.t, 2) + ' (' + f(first.v, 2) + ' m/s)' : 'none'));
