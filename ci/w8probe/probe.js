#!/usr/bin/env node
// w8probe (* Engines · heat, 29 Dec 2026; A0: Perf's 3080 split put sim.step at 22.3 ms at w8 against 10.0 at w1). Not a gate.
// A C172 (cessna172r_2026-11-08, certified, damage on) placed as the game starts it (placeStart on its stand, seated on the
// world's ground), Jolene with its premises and the raster on (the game's): 300 frames standing (idle, brake on), then 600
// frames of slow taxi (throttle 0.3, brake off). Per phase: the step's wall ms (median / mean), the careful share (frames the
// damage layer armed: armedN / frames), the ground reads a step (out.gndSampled), the frames with an obstacle in reach
// (out.obstNear > 0; '-' where the solver has no count: master), the ceiling cells (out.gcCells mean; '-' without CEIL-GRID),
// the obstacle records in the list (out.obstN, if any).
//   node ci/w8probe/probe.js <flyDiy dir> <label> <spot,spot,...> [old]    ('old' = params.obstArmOld, the old arming rule)
'use strict';
const path = require('path'), fs = require('fs');
const [ROOT, label, spots, oldArg] = process.argv.slice(2);
const T = path.join(path.resolve(ROOT), 'tools');
const C = require(path.join(T, 'flight_core.js'));
const IN = require(path.join(T, 'island_node.js'));
const { loadBuild } = require(path.join(T, '_load_build.js'));
const PREM = fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8');
const t0 = Date.now();
const W = IN.islandWorld('jolene', { premises: PREM, groundRaster: true });
console.log(`# ${label}: world ${Date.now() - t0} ms, raster ${W.premises.overlay.raster.on}, CEILGRID=${process.env.FLYDIY_CEILGRID || '(on)'}, arming ${oldArg === 'old' ? 'OLD (params.obstArmOld)' : 'the tree\'s own'}`);
const spec = JSON.parse(JSON.stringify(loadBuild(path.join(T, '..', 'builds', 'cessna172r_2026-11-08.json')).spec));
const med = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };
const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN;
for (const id of spots.split(',')) {
  const def = C.buildGen(C.genMigrateSpec(JSON.parse(JSON.stringify(spec))));
  if (!(C.genCertAttach(def) && def.cert)) throw new Error('no certificate');
  def.params = Object.assign({}, def.params, { damage: true }, oldArg === 'old' ? { obstArmOld: true } : {});
  const a = W.aerodromes.find(q => q.id === id), st = C.siteOf(id);
  if (!a) { console.log(`${label} ${id}: no aerodrome`); continue; }
  const sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance();
  C.placeStart(sim, a, st && st.stand ? st.stand : null, W.terrainH, def.refs);
  if (sim.setEngine && sim.eng) for (let i = 0; i < sim.eng.length; i++) sim.setEngine(i, { key: 'both', running: true });
  for (const [ph, N, thr, brake] of [['stand', 300, 0, 1], ['taxi', 600, 0.3, 0]]) {
    Object.assign(sim.ctl, { thr, brake });
    const D0 = sim.damage ? sim.damage() : {}, a0 = D0.armedN || 0, ms = [], rd = [], cells = [], recs = []; let near = 0, nearSeen = false;
    for (let f = 0; f < N; f++) {
      const t = process.hrtime.bigint(); sim.step(1 / 60); ms.push(Number(process.hrtime.bigint() - t) / 1e6);
      const o = sim.out || {};
      rd.push(o.gndSampled || 0);
      if (o.obstNear !== undefined) { nearSeen = true; if (o.obstNear > 0) near++; }
      if (o.gcCells !== undefined) cells.push(o.gcCells);
      if (o.obstN !== undefined) recs.push(o.obstN);
    }
    const D = sim.damage ? sim.damage() : {}, armed = (D.armedN || 0) - a0, e = sim.cgPos();
    console.log(`${label} ${id} ${ph}: step ${med(ms).toFixed(2)} / ${mean(ms).toFixed(2)} ms (median / mean) | careful ${armed}/${N} (${(100 * armed / N).toFixed(0)} %) | ground reads ${mean(rd).toFixed(0)} a step | in reach ${nearSeen ? near + '/' + N : '-'} | cells ${cells.length ? mean(cells).toFixed(1) : '-'} | records ${recs.length ? mean(recs).toFixed(1) : '-'} | breaks ${D.breaks || 0} | cg ${e.map(q => q.toFixed(1)).join(',')}`);
  }
}
console.log(`# ${label}: ${Date.now() - t0} ms`);
