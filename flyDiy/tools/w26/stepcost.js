#!/usr/bin/env node
// W26 SCRATCH: what the still-water reference costs. (1) the call: world.aeroSurfaceH against the terrainH it already
// made, at a land point (HOME), a lake, the sea - 200k calls each; (2) the frame: the DC-3 (land, HOME's roll, full
// throttle) and the float Cessna (the first water lane), the game's host, 600 frames after 120, old / new alternated in
// one process (W26_OLD is read at makeSim), 3 rounds - the median ms a frame; (3) the reference's calls a frame.
//   node tools/w26/stepcost.js
'use strict';
const path = require('path'), fs = require('fs');
const T = path.join(__dirname, '..'), TREE = path.join(T, '..');
process.chdir(T);
const PT = require(path.join(T, 'pilot_trace.js')); PT.loadPanel();
const C = require(path.join(T, 'flight_core.js'));
const IN = require(path.join(T, 'island_node.js'));
const TR = require(path.join(T, '_tour_lib.js'));
const W = TR.tourWorld(C, IN, fs).W;
const HOME = W.aerodromes.find(a => a.id === 'HOME'), SEA = W.aerodromes.find(a => a.id === 'SEA');
const lake = W.aerodromes.find(a => (a.water || a.kind === 'water') && a.id !== 'SEA' && Number.isFinite(W.waterH(a.x, a.z)) && W.waterH(a.x, a.z) > 0.5);
const now = () => Number(process.hrtime.bigint()) / 1e6;
for (const [nm, a] of [['land HOME', HOME], ['lake ' + (lake ? lake.id : '-'), lake], ['sea SEA', SEA]]) { if (!a) continue;
  let s = 0; const N = 200000; let t = now(); for (let i = 0; i < N; i++) { s += W.terrainH(a.x + (i % 97), a.z + (i % 89)); } const tT = now() - t;
  t = now(); for (let i = 0; i < N; i++) { const x = a.x + (i % 97), z = a.z + (i % 89), g = W.terrainH(x, z); s += W.aeroSurfaceH(x, z, g); } const tA = now() - t;
  console.log('CALL', nm.padEnd(16), 'terrainH ' + (1e3 * tT / N).toFixed(3) + ' us, terrainH + aeroSurfaceH ' + (1e3 * tA / N).toFixed(3) + ' us, the reference alone ' + (1e3 * (tA - tT) / N).toFixed(3) + ' us', s > 0 ? '' : ' ');
}
const FILES = { dc3: 'builds/candidates/dc3_2026-10.json', works: 'bugReports/cessnaFloatsWOrks.json' };
function frames(key, law, count) {
  process.env.W26_OLD = law === 'old' ? '1' : '0';
  const def = TR.defOf(C, PT, path.join(TREE, FILES[key]));
  const H = TR.gameHost(C, W, def, HOME, HOME, { day: null, damage: true });
  H.queueCmd({ cmd: 'start' }); H.queueCmd({ cmd: 'manual', on: true });
  let calls = 0; const a0 = W.aeroSurfaceH; if (count) W.aeroSurfaceH = function (x, z, g) { calls++; return a0(x, z, g); };
  const ms = [];
  try { for (let f = 0; f < 720; f++) { H.queueCmd({ cmd: 'hand', ctl: { thr: 1, de: 0, da: 0, dr: 0, brake: 0 } }); const t = now(); H.step(); const d = now() - t; if (f >= 120) ms.push(d); } }
  finally { W.aeroSurfaceH = a0; }
  ms.sort((p, q) => p - q);
  const cg = H.sim.cgPos();
  return { med: ms[ms.length >> 1], p90: ms[Math.floor(ms.length * 0.9)], calls: calls / 720, V: +(+H.sim.out.V || 0).toFixed(1), y: +(cg[1] - W.terrainH(cg[0], cg[2])).toFixed(2) };
}
for (const key of ['dc3', 'works']) {
  const c = frames(key, 'new', true); console.log('CALLS', key, c.calls.toFixed(2), 'reference calls a frame (V ' + c.V + ' m/s at the end)');
  const R = { old: [], new: [] };
  for (let r = 0; r < 3; r++) for (const law of (r % 2 ? ['new', 'old'] : ['old', 'new'])) R[law].push(frames(key, law, false));
  const m = law => { const v = R[law].map(x => x.med).sort((p, q) => p - q); return v[1]; };
  console.log('FRAME', key, 'median ms a frame: old ' + m('old').toFixed(3) + ', new ' + m('new').toFixed(3) + ' (' + (100 * (m('new') / m('old') - 1)).toFixed(1) + ' %); rounds old ' + R.old.map(x => x.med.toFixed(3)).join('/') + ' new ' + R.new.map(x => x.med.toFixed(3)).join('/'));
}
