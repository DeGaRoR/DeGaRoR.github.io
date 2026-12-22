// REDS probe (never to land): GATE DESIGNSIM's spiral flight, its trim window read out. Run from flyDiy/ after a build:
// node <this> . Prints, per plane and bank sign, the state when the pilot reaches DOWNWIND, over the 4 s the test averages
// as its trim, and the first seconds hands-off (bank, pitch, height, speed, vertical speed, the averaged controls).
'use strict';
const fs = require('fs'), path = require('path'), ROOT = process.cwd();
const C = require(path.join(ROOT, 'tools/flight_core.js')), BJ = require(path.join(ROOT, 'tools/_bake_joined.js'));
const rd = f => { const j = JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')); return j.spec || j; };
const D2 = 180 / Math.PI, world = C.makeWorld();
const st = sim => {
  const [x, y, z] = sim.axes(); let M = 0, vx = 0, vy = 0, vz = 0;
  for (let i = 0; i < sim.n; i++) { const m = sim.m[i]; M += m; vx += m * sim.v[i*3]; vy += m * sim.v[i*3+1]; vz += m * sim.v[i*3+2]; }
  vx /= M; vy /= M; vz /= M;
  return { bank: Math.atan2(z[1], y[1]) * D2, pitch: Math.asin(Math.max(-1, Math.min(1, -x[1]))) * D2, h: sim.cgPos()[1], v: Math.hypot(vx, vy, vz), vs: vy };
};
const f2 = v => (Math.abs(v) < 1e-9 ? 0 : v).toFixed(2);
const sum = a => { const k = Object.keys(a[0]); return k.map(q => q + ' ' + f2(a.reduce((s, r) => s + r[q], 0) / a.length) + ' [' + f2(Math.min(...a.map(r => r[q]))) + '..' + f2(Math.max(...a.map(r => r[q]))) + ']').join(', '); };
for (const [k, f] of [['cub', 'builds/cub_2026-09-20_corrected.json'], ['mosquito_3', 'tools/fixtures/test_copies/mosquito_3.json']]) {
  const def = C.buildGen(BJ.bakeJoined(rd(f)).spec);
  const sim = C.makeSim(def, world); sim.reset(0);
  const ap = C.makePilot(sim, def); let t = 0; const dt = 1 / 60;
  while (ap.phase !== 'DOWNWIND' && t < 240) { ap.update(dt); sim.step(dt); t += dt; }
  console.log(`== ${k}: DOWNWIND at t ${t.toFixed(1)} s, phase ${ap.phase}; at entry: ${sum([st(sim)])}`);
  const win = [], hist = [];
  for (let i = 0; i < 60 * 25; i++) { ap.update(dt); sim.step(dt); hist.push(Object.assign({}, sim.ctl)); if (hist.length > 240) hist.shift(); if (i >= 60 * 21) win.push(st(sim)); }
  console.log(`   the trim window (the last 4 s of 25, phase ${ap.phase}): ${sum(win)}`);
  const m = {}; for (const q of ['de', 'da', 'dr', 'thr']) m[q] = hist.reduce((a, h) => a + h[q], 0) / hist.length;
  console.log(`   averaged controls: ${Object.entries(m).map(([q, v]) => q + ' ' + v.toFixed(4)).join(', ')}`);
  Object.assign(sim.ctl, m); const off = [];
  for (let i = 0; i < 60 * 4; i++) { sim.step(dt); off.push(st(sim)); }
  console.log(`   hands off, the first 4 s (no bank kick): ${sum(off)}`);
}
