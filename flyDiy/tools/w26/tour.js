#!/usr/bin/env node
// W26 SCRATCH (A0's review of Codex water-26, 25 Dec): the autopilot's own water legs - SEA > mk_sea > SEA (_tour_lib
// ORDERS.water), the game's host, a calm day - under the reference the environment picks (W26_OLD=1 = the bed, the old;
// else the still water). One line a leg (lift-off distance, the final, the touchdown: sink, speed, run) plus the lift-off
// time and speed and the flare's float (from 3 m over the water to the touchdown) read off the track the rig keeps.
//   node tools/w26/tour.js --plane <key|file.json> [--specs specs.json] [--order SEA,mk_sea,SEA] [--tmax s] [--out f.json]
'use strict';
const path = require('path'), fs = require('fs');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] != null ? argv[i + 1] : d; };
const T = path.join(__dirname, '..'), TREE = path.join(T, '..');
process.chdir(T);
const PT = require(path.join(T, 'pilot_trace.js')); PT.loadPanel();
const C = require(path.join(T, 'flight_core.js'));
const IN = require(path.join(T, 'island_node.js'));
const TR = require(path.join(T, '_tour_lib.js'));
// --gamecert: the certificate stamped on the flight AS THE GAME MAKES IT (a float build certified on makeWorld(), bench_worker.js)
if (argv.includes('--gamecert')) { process.env.FLYDIY_CERT = '1'; const CT = require(path.join(T, '_cert.js')); CT.attachCert = (C0, d) => { d.cert = null; return C0.genCertAttach(d, { world: C0.makeWorld() }); }; }
const PLANE = opt('plane', 'works'), LAW = process.env.W26_OLD === '1' ? 'old' : 'new';
const FILES = { twinf: 'builds/candidates/Twin_busher_floats_4b.json', works: 'bugReports/cessnaFloatsWOrks.json', hcsf: 'builds/cessna172r_floats_2026-11-08.json', pa18: 'builds/pa18_floats_2026-10-23.json', cubf: 'builds/client_cub_floats_2026-11-13.json' };
function defOf() {
  if (FILES[PLANE] || /\.json$/.test(PLANE)) return TR.defOf(C, PT, path.join(TREE, FILES[PLANE] || PLANE));
  const S = JSON.parse(fs.readFileSync(path.resolve(opt('specs')), 'utf8'))[PLANE];
  if (!S || typeof S === 'string') throw new Error('no spec ' + PLANE);
  const d = C.buildGen(C.genMigrateSpec(S)); d.params = Object.assign({}, d.params, { damage: true }); return d;
}
const TW = TR.tourWorld(C, IN, fs), W = TW.W;
if (typeof W.aeroSurfaceH !== 'function') { console.log('NOT WIRED: the tour world has no aeroSurfaceH'); process.exit(2); }
const order = opt('order', 'SEA,mk_sea,SEA').split(',');
for (const id of order) { const a = W.aerodromes.find(q => q.id === id); if (!a) continue;
  const g = W.terrainH(a.x, a.z), l = W.waterH(a.x, a.z); console.log('LANE', id, 'bed', g.toFixed(2), 'water', Number.isFinite(l) ? l.toFixed(2) : l, 'aeroRef', W.aeroSurfaceH(a.x, a.z, g).toFixed(2)); }
const def = defOf();
// the rig's own sampler on top of the tour's: the lift-off and the flare's float (the CG over the still water)
const rows = [];
const mk0 = C.makeSim; let lastSim = null;
C.makeSim = function (d, w) { const s = mk0(d, w); lastSim = s; const st0 = s.step; let n = 0;
  s.step = function (dt) { st0(dt); if ((n++ % 6) === 0) { const cg = s.cgPos(), o = s.out || {}, fl = s.hydro && s.hydro.floats ? s.hydro.floats : [];
    const wet = fl.some(f => (+f.wet || 0) > 0.01), lv = W.waterH(cg[0], cg[2]);
    rows.push([+(+s.t || 0).toFixed(2), +(+o.V || 0).toFixed(2), Number.isFinite(lv) ? +(cg[1] - lv).toFixed(2) : null, wet ? 1 : 0, +cg[0].toFixed(1), +cg[2].toFixed(1)]); } };
  return s; };
const t0 = Date.now();
const R = TR.flyTour(C, W, def, order, { game: { day: null }, tMax: opt('tmax', null) != null ? +opt('tmax') : undefined, log: L => console.log('LEG', LAW, PLANE, TR.fmtLeg(L).trim()) });
C.makeSim = mk0;
// lift-offs: wet -> dry held 1 s with the CG 3 m up; touchdowns: dry (CG > 3 m) -> wet; the float = the time and distance
// from the last 3 m crossing to the first wet row
const ev = []; let dry = 0, lastWet = null, air = false, at3 = null;
for (let i = 0; i < rows.length; i++) { const [t, V, h, wet, x, z] = rows[i];
  if (wet) { if (air && at3) { const dt = +(t - at3[0]).toFixed(2), dd = +Math.hypot(x - at3[4], z - at3[5]).toFixed(0); ev.push('TD t ' + t + ' V ' + (V * 3.6).toFixed(1) + ' km/h, float from 3 m: ' + dt + ' s ' + dd + ' m'); }
    air = false; dry = 0; lastWet = rows[i]; at3 = null; continue; }
  if (h !== null && h > 3) { dry += 0.1; if (!air && dry >= 1 && lastWet) { air = true; ev.push('LO t ' + lastWet[0] + ' V ' + (lastWet[1] * 3.6).toFixed(1) + ' km/h'); } }
  if (air && h !== null && h <= 3 && (i === 0 || rows[i - 1][2] > 3)) at3 = rows[i];
}
console.log('EVENTS', LAW, PLANE, ev.join(' | '));
{ const D = lastSim && lastSim.damage ? lastSim.damage() : null; console.log('DAMAGE', LAW, PLANE, argv.includes('--gamecert') ? 'game cert' : 'no cert', D ? JSON.stringify({ breaks: D.breaks, yields: D.yields, worst: D.worst }).slice(0, 300) : 'n/a'); }
console.log('TOUR', LAW, PLANE, R.done ? 'DONE' : 'NOT DONE', R.legs.length + ' legs, fuel ' + R.fuel + ' L, ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s wall');
if (opt('out', null)) fs.writeFileSync(opt('out'), JSON.stringify({ plane: PLANE, law: LAW, legs: R.legs, ev, rows }));
