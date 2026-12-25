#!/usr/bin/env node
// W26 SCRATCH (A0): the ground-effect law with the wing AT or BELOW the reference surface. Codex's test's probe (identical
// air, attitude, 25 m/s at 3 deg): the wing's mean 30 m over a flat ground at 0 (its own ground effect nil), the still-water
// level put at (wing - h) for h = +10 ... -20 m; Fy, Fx against free air. Run twice: W26_NOCLAMP=1 (Codex's line) and the
// clamp (a surface counts only under the wing). node tools/w26/geclamp.js
'use strict';
const path = require('path');
const T = path.join(__dirname, '..'); process.chdir(T);
const C = require(path.join(T, 'flight_core.js'));
const PT = require(path.join(T, 'pilot_trace.js')), TR = require(path.join(T, '_tour_lib.js'));
const world = C.makeWorld();
const a = 3 * Math.PI / 180, vel = [-25 * Math.cos(a), -25 * Math.sin(a), 0];
const law = process.env.W26_NOCLAMP === '1' ? 'NOCLAMP (Codex)' : 'CLAMP';
for (const [nm, def] of [['gen', C.buildGen()], ['works', TR.defOf(C, PT, path.join(T, '..', 'bugReports', 'cessnaFloatsWOrks.json'))]]) {
  const probe = (level, Y) => {
    const w = Object.create(world); w.terrainH = () => 0; w.wind = () => [0, 0, 0]; w.aeroSurfaceH = (x, z, g) => Math.max(g, level);
    const sim = C.makeSim(def, w); sim.reset(0);
    let y = 0, n = 0; for (const s of def.strips) if (s.kind === 'wing') { y += sim.p[3 * s.fIn + 1] + sim.p[3 * s.fOut + 1]; n += 2; }
    const dy = Y - y / n; for (let i = 0; i < sim.n; i++) sim.p[3 * i + 1] += dy;
    const r = sim.probe(vel); return [r.Fx, r.Fy];
  };
  const Y = 30, free = probe(-1e9, Y), span = def.params && def.params.gen ? def.params.gen.span : null;
  const rows = [];
  for (const h of [10, 5, 2, 1.5, 1, 0.5, 0.2, 0, -0.5, -1, -5, -20]) { const [fx, fy] = probe(Y - h, Y);
    rows.push('h ' + String(h).padStart(5) + ' m: lift x' + (fy / free[1]).toFixed(3) + ' drag x' + (fx / free[0]).toFixed(3) + (Number.isFinite(fx) && Number.isFinite(fy) ? '' : ' NOT FINITE')); }
  console.log('GE', law, nm, 'span ' + (span ? span.toFixed(2) : '?') + ' m, free air Fy ' + free[1].toFixed(0) + ' N Fx ' + free[0].toFixed(0) + ' N');
  for (const r of rows) console.log('GE', law, nm, '  ' + r);
}
