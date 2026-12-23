// ident.js - deform-ringfix part 4: run from flyDiy/ of each tree (B and F); writes a JSON line of readings/hashes for the comparison
'use strict';
const path = require('path'), fs = require('fs'), crypto = require('crypto');
const T = path.join(process.cwd(), 'tools'), C = require(path.join(T, 'flight_core.js')), LB = require(path.join(T, '_load_build.js')), IN = require(path.join(T, 'island_node.js'));
const W = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') }); W.setWind(null);
const H = W.aerodromes.find(a => a.id === 'HOME');
const defOf = f => C.buildGen(C.genMigrateSpec(LB.gameSpec(JSON.parse(fs.readFileSync(f, 'utf8')))));
const sha = buf => crypto.createHash('sha256').update(Buffer.from(buf.buffer, buf.byteOffset, buf.byteLength)).digest('hex');
const out = { hung: {}, still: {} };
for (const f of ['builds/archaeopteryx_2026-11-10.json', 'builds/player/lazair_2026-12-04.json']) {
  const def = defOf(f), r = def.refs, sim = C.makeSim(def, W); sim.reset(0);
  const ax = typeof sim.axes === 'function' ? sim.axes() : null;
  out.hung[f] = { att: Object.fromEntries(['attNose', 'attAft', 'attLo', 'attHi'].map(k => [k, r[k] ? r[k].map(i => i + ':' + def.nodes[i].tag) : null])),
    rest: { pitch: sim.out.pitch, roll: sim.out.roll, hdg: sim.out.hdg }, axes: ax ? JSON.parse(JSON.stringify(ax)) : null };
  // also at rest after placing on the line-up (no step)
  C.placeAtLineup(sim, H, { x: H.x, z: H.z, hdg: H.hdg }, W, def.refs);
  const ax2 = typeof sim.axes === 'function' ? sim.axes() : null; out.hung[f].lineupAxes = ax2 ? JSON.parse(JSON.stringify(ax2)) : null;
  sim.step(1 / 60); out.hung[f].afterOneFrame = { pitch: sim.out.pitch, roll: sim.out.roll, hdg: sim.out.hdg };
}
for (const [nm, f] of [['Cub (n 1)', 'builds/cub_2026-09-20_corrected.json'], ['C172 (n 50)', 'builds/cessna172r_2026-11-08.json'], ['Chinook (n 8)', 'builds/player/chinook_modified_2026-12-04.json'], ['Chinook reference (n 112)', 'builds/chinook_2026-09-21_corrected.json']]) {
  const def = defOf(f), sim = C.makeSim(def, W); sim.reset(0);
  C.placeAtLineup(sim, H, { x: H.x, z: H.z, hdg: H.hdg }, W, def.refs);
  for (let i = 0; i < 600; i++) sim.step(1 / 60);
  out.still[nm] = { file: f, refsSha: crypto.createHash('sha256').update(JSON.stringify(def.refs)).digest('hex'), att: !!def.refs.attNose, pSha: sha(Float64Array.from(sim.p)), vSha: sha(Float64Array.from(sim.v)), out: { pitch: sim.out.pitch, roll: sim.out.roll, hdg: sim.out.hdg, V: sim.out.V } };
}
console.log(JSON.stringify(out));
