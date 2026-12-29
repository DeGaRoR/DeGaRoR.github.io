#!/usr/bin/env node
// steps.js <flyDiy dir> <spot,spot,...> <reps> - surf4 (* Engines · heat, 29 Dec 2026): the STEP'S OWN WALL TIME, no profiler
// (probe2's ms are with the inspector on). Per spot: the C172 placed as the game starts it (probe2's setup), 60 warm steps, then
// <reps> rounds of 300 standing + 600 slow taxi, each round's ms a step; the median and the spread printed. Run alone.
'use strict';
const path = require('path'), fs = require('fs');
const [ROOT, spots, repsA] = process.argv.slice(2), REPS = +repsA || 5;
const T = path.join(path.resolve(ROOT), 'tools');
const C = require(path.join(T, 'flight_core.js'));
const IN = require(path.join(T, 'island_node.js'));
const { loadBuild } = require(path.join(T, '_load_build.js'));
const PREM = fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8');
const W = IN.islandWorld('jolene', { premises: PREM, groundRaster: true });
const spec = JSON.parse(JSON.stringify(loadBuild(path.join(T, '..', 'builds', 'cessna172r_2026-11-08.json')).spec));
const med = a => { const s = a.slice().sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
for (const id of spots.split(',')) {
  const def = C.buildGen(C.genMigrateSpec(JSON.parse(JSON.stringify(spec))));
  if (!(C.genCertAttach(def) && def.cert)) throw new Error('no certificate');
  def.params = Object.assign({}, def.params, { damage: true });
  const ms = [];
  for (let r = 0; r < REPS; r++) {
    const a = W.aerodromes.find(q => q.id === id), st = C.siteOf(id);
    const sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance();
    C.placeStart(sim, a, st && st.stand ? st.stand : null, W.terrainH, def.refs);
    if (sim.setEngine && sim.eng) for (let i = 0; i < sim.eng.length; i++) sim.setEngine(i, { key: 'both', running: true });
    for (let k = 0; k < 60; k++) sim.step(1 / 60);
    let N = 0; const t = process.hrtime.bigint();
    for (const [n, thr, brake] of [[300, 0, 1], [600, 0.3, 0]]) { Object.assign(sim.ctl, { thr, brake }); for (let k = 0; k < n; k++) { sim.step(1 / 60); N++; } }
    ms.push(Number(process.hrtime.bigint() - t) / 1e6 / N);
  }
  console.log(`STEPS ${id}: median ${med(ms).toFixed(3)} ms a step over ${REPS} rounds of 900 (min ${Math.min(...ms).toFixed(3)}, max ${Math.max(...ms).toFixed(3)}; ${ms.map(v => v.toFixed(2)).join(' ')})`);
}
