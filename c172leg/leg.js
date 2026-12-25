#!/usr/bin/env node
// leg.js <label> [--map=card]  (* A0 REDS, 25 Dec, A0's split of TOUR's C172 crash on w3 > tw_ski)
// Run from a built flyDiy/ (node tools/build.js first). Flies the user's C172 (F-HCSN, builds/cessna172r_2026-11-08.json)
// HOME > w3 > tw_ski exactly as GATE TOUR shard 1 does (_tour_lib flyTour, the game's flight: game {}), and traces the
// aeroplane at 10 Hz (the last 180 s of each leg): phase, height over the ground, speed, sink, pitch, alpha, nz, roll,
// wheels, every numeric control. --map=card forces the card's own spec.sizing.map (66_gen_cert genSizeMapSet) for the
// whole run (the tour's build and the host's). FLYDIY_NOKEEL=1 is read by the clampSpec switch of 3ad713a352 (patched
// into the tree by run.sh). Writes $LEG_OUT/<label>.json (info, the game block, each leg + its trace) and prints a summary.
'use strict';
const fs = require('fs'), path = require('path');
const T = path.resolve('tools');
const PT = require(path.join(T, 'pilot_trace.js')); PT.loadPanel();
const C = require(path.join(T, 'flight_core.js'));
const IN = require(path.join(T, 'island_node.js'));
const TR = require(path.join(T, '_tour_lib.js'));
const SH = require(path.resolve('src', 'viewer', 'sim_host.js'));
const label = process.argv[2] || 'run', MAP = process.argv.includes('--map=card');
const OUT = process.env.LEG_OUT || '.';
const r3 = x => (typeof x === 'number' && isFinite(x) ? Math.round(x * 1000) / 1000 : x);
const B = TR.BUILDS.c172, raw = JSON.parse(fs.readFileSync(B.key, 'utf8')), card = (raw.spec || raw).sizing || null;
const info = { label, head: process.env.LEG_HEAD || null, nokeel: process.env.FLYDIY_NOKEEL === '1', map: MAP ? 'card forced' : 'as the tour',
  card: card ? { v: card.v, of: card.of, n: card.map ? Object.keys(card.map).length : 0, kg: card.kg } : null, hasGenSizeMapSet: typeof C.genSizeMapSet === 'function' };
if (MAP) {
  if (!card || !card.map || typeof C.genSizeMapSet !== 'function') { console.log('NO MAP TO FORCE ' + JSON.stringify(info)); process.exit(3); }
  C.genSizeMapSet(card.map);
}
const TW = TR.tourWorld(C, IN, fs), W = TW.W;
let H = null, ring = [], n = 0, lastPh = null;
const dirs = [];
const RINGN = Number(process.env.LEG_RING) || 1800;   // rows kept (10 Hz): 1800 = the last 180 s of a leg
const legs = [];
function sample(s) {
  try {
    const cg = s.cgPos(), v = s.cgVel ? s.cgVel() : [0, 0, 0], o = s.out || {}, c = s.ctl || {};
    const ctl = {};
    for (const k of Object.keys(c)) if (typeof c[k] === 'number') ctl[k] = r3(c[k]);
    let g = null;
    try { g = W.terrainH(cg[0], cg[2]); } catch (e) { g = null; }
    const ph0 = H && H.ap ? H.ap.phase : null;
    if (ph0 === 'ROLL' && lastPh !== 'ROLL' && H.ap) dirs.push({ tH: r3(n / 60), x: r3(cg[0]), z: r3(cg[2]), takeoffDir: H.ap.takeoffDir === undefined ? null : H.ap.takeoffDir, dirX: H.ap.dirX === undefined ? null : H.ap.dirX, dirWhy: H.ap.dirWhy === undefined ? null : JSON.stringify(H.ap.dirWhy).slice(0, 400), from: H.ap.route && H.ap.route.from ? H.ap.route.from.id : null });
    lastPh = ph0;
    ring.push({ tH: r3(n / 60), ph: H && H.ap ? H.ap.phase : null, x: r3(cg[0]), y: r3(cg[1]), z: r3(cg[2]), agl: g == null ? null : r3(cg[1] - g),
      vx: r3(v[0]), vy: r3(v[1]), vz: r3(v[2]), V: r3(o.V), vs: r3(o.vs), pitchDeg: r3((o.pitch || 0) * 57.29578), rollDeg: r3((o.roll || 0) * 57.29578),
      alpha: r3(o.alpha), nz: r3(o.nz), rpm: Array.isArray(o.rpm) ? o.rpm.map(r3) : r3(o.rpm), wheels: s.wheelsOnGround ? s.wheelsOnGround() : null, ctl });
    if (ring.length > RINGN) ring.shift();
  } catch (e) { if (!sample.err) { sample.err = String(e && e.stack || e); console.log('sample error ' + sample.err); } }
}
const mk0 = SH.makeSimHost;
SH.makeSimHost = function () {
  const h = mk0.apply(this, arguments);
  H = h;
  const s = h.sim, st = s.step;
  s.step = function () { const r = st.apply(this, arguments); if ((n++ % 6) === 0) sample(s); return r; };
  return h;
};
const def = TR.defOf(C, PT, B.key);
info.defMass = r3(def.nodes.reduce((m, q) => m + q.m, 0));
info.defSizing = def.parts && def.parts.sizing ? JSON.stringify(def.parts.sizing).slice(0, 600) : null;
info.defKeel = def.spec && def.spec.tail ? JSON.stringify(def.spec.tail.keel === undefined ? 'none' : def.spec.tail.keel).slice(0, 300) : null;
const order = ['HOME', 'w3', 'tw_ski'];
const t0 = Date.now();
let R = null;
try {
  R = TR.flyTour(C, W, def, order, { game: {}, log: L => { legs.push({ L, trace: ring.slice() }); ring = []; console.log(TR.fmtLeg(L)); } });
} catch (e) { console.log('FLYTOUR THREW ' + (e && e.stack || e)); }
if (H) {
  info.hostMass = r3(H.sim.totalM);
  info.hostSizing = H.def && H.def.parts && H.def.parts.sizing ? JSON.stringify(H.def.parts.sizing).slice(0, 600) : null;
  info.hostKeel = H.def && H.def.spec && H.def.spec.tail ? JSON.stringify(H.def.spec.tail.keel === undefined ? 'none' : H.def.spec.tail.keel).slice(0, 300) : null;
}
info.wallS = Math.round((Date.now() - t0) / 1000);
fs.writeFileSync(path.join(OUT, label + '.json'), JSON.stringify({ info, game: R && R.game, done: R && R.done, legs }, null, 0));
console.log('== ' + label + ' ' + JSON.stringify(info));
for (const d of dirs) console.log('== ROLL START ' + JSON.stringify(d));
for (const { L, trace } of legs) {
  console.log('== LEG ' + L.from + ' > ' + L.to + ': ok ' + L.ok + ', t ' + r3(L.t) + ', faults ' + JSON.stringify(L.faults).slice(0, 900));
  console.log('   damage ' + JSON.stringify(L.damage) + '  landing ' + JSON.stringify(L.arr && L.arr.landing || null).slice(0, 600));
  console.log('   phases ' + JSON.stringify(L.phases).slice(0, 900));
  if (L.to !== 'tw_ski') continue;
  const lo = trace.find(q => q.ph === 'LIFTOFF');
  if (lo) { console.log('   the take-off off w3, LIFTOFF -6 s .. +12 s at 0.5 s: tH phase agl y V vs pitch alpha nz roll wheels ctl');
    for (const q of trace) if (q.tH >= lo.tH - 6 && q.tH <= lo.tH + 12 && Math.round(q.tH * 10) % 5 === 0)
      console.log('   ' + [q.tH, q.ph, q.agl, q.y, q.V, q.vs, q.pitchDeg, q.alpha, q.nz, q.rollDeg, q.wheels, JSON.stringify(q.ctl)].join(' ')); }
  else console.log('   (the take-off is not in the trace: LEG_RING larger)');
  console.log('   the last 15 s at 0.5 s: tH phase agl V vs pitch alpha nz roll wheels ctl');
  const tEnd = trace.length ? trace[trace.length - 1].tH : 0;
  for (const q of trace) if (q.tH >= tEnd - 15 && Math.round(q.tH * 10) % 5 === 0)
    console.log('   ' + [q.tH, q.ph, q.agl, q.V, q.vs, q.pitchDeg, q.alpha, q.nz, q.rollDeg, q.wheels, JSON.stringify(q.ctl)].join(' '));
}
console.log('LEG ' + label + ' DONE');
