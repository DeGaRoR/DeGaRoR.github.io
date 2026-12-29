#!/usr/bin/env node
// w8probe-2 (* Engines · heat, 29 Dec 2026; A0 / REDS: w8probe-1 - the w8 step ~1.45x w1's on master, careful 0 %, ground reads 405 a
// step at both; the whole-run profile mixed the world's build and the certificate in). This profiles the STEPS ALONE, per site:
// the C172 placed as the game starts it (as w8probe-1), then the inspector's CPU profiler on for 300 frames standing + 600 slow
// taxi, off; per site the self time by function as ms PER STEP (top 30), then the functions side by side (w8 - w1, the largest first).
//   node ci/w8probe2/probe2.js <flyDiy dir> <spot,spot,...>
'use strict';
const path = require('path'), fs = require('fs'), inspector = require('inspector');
const [ROOT, spots] = process.argv.slice(2);
const T = path.join(path.resolve(ROOT), 'tools');
const C = require(path.join(T, 'flight_core.js'));
const IN = require(path.join(T, 'island_node.js'));
const { loadBuild } = require(path.join(T, '_load_build.js'));
const PREM = fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8');
const W = IN.islandWorld('jolene', { premises: PREM, groundRaster: true });
const spec = JSON.parse(JSON.stringify(loadBuild(path.join(T, '..', 'builds', 'cessna172r_2026-11-08.json')).spec));
const ses = new inspector.Session(); ses.connect();
const post = (m, p) => new Promise((res, rej) => ses.post(m, p || {}, (e, r) => e ? rej(e) : res(r)));
const selfOf = P => { const byId = new Map(P.nodes.map(n => [n.id, n])), self = new Map(), dt = P.timeDeltas || [];
  for (let i = 0; i < P.samples.length; i++) { const n = byId.get(P.samples[i]); if (!n) continue; const f = n.callFrame;
    const k = `${f.functionName || '(anon)'} ${(f.url || '').split(/[\\/]/).pop()}:${f.lineNumber + 1}`; self.set(k, (self.get(k) || 0) + (dt[i] || 0)); }
  return self; };
(async () => {
  await post('Profiler.enable'); await post('Profiler.setSamplingInterval', { interval: 200 });
  const per = {};
  for (const id of spots.split(',')) {
    const def = C.buildGen(C.genMigrateSpec(JSON.parse(JSON.stringify(spec))));
    if (!(C.genCertAttach(def) && def.cert)) throw new Error('no certificate');
    def.params = Object.assign({}, def.params, { damage: true });
    const a = W.aerodromes.find(q => q.id === id), st = C.siteOf(id);
    const sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance();
    C.placeStart(sim, a, st && st.stand ? st.stand : null, W.terrainH, def.refs);
    if (sim.setEngine && sim.eng) for (let i = 0; i < sim.eng.length; i++) sim.setEngine(i, { key: 'both', running: true });
    for (let k = 0; k < 60; k++) sim.step(1 / 60);   // (warm: the lazy tiles under the stand baked, the JIT settled)
    let N = 0; const t = process.hrtime.bigint();
    await post('Profiler.start');
    for (const [n, thr, brake] of [[300, 0, 1], [600, 0.3, 0]]) { Object.assign(sim.ctl, { thr, brake }); for (let k = 0; k < n; k++) { sim.step(1 / 60); N++; } }
    const { profile } = await post('Profiler.stop');
    const wall = Number(process.hrtime.bigint() - t) / 1e6 / N, self = selfOf(profile);
    const tot = [...self.values()].reduce((x, y) => x + y, 0) / 1000 / N;
    per[id] = { self, N };
    console.log(`== ${id}: ${N} steps, ${wall.toFixed(2)} ms a step (wall, profiler on), ${tot.toFixed(2)} ms a step sampled`);
    for (const [k, us] of [...self.entries()].sort((x, y) => y[1] - x[1]).slice(0, 30)) console.log(`  ${(us / 1000 / N).toFixed(3).padStart(7)} ms/step  ${k}`);
  }
  const ids = Object.keys(per);
  if (ids.length >= 2) { const [A, B] = ids, keys = new Set([...per[A].self.keys(), ...per[B].self.keys()]);
    const rows = [...keys].map(k => [k, (per[A].self.get(k) || 0) / 1000 / per[A].N, (per[B].self.get(k) || 0) / 1000 / per[B].N]).sort((x, y) => (y[1] - y[2]) - (x[1] - x[2]));
    console.log(`== ${A} - ${B}, ms a step (the largest first)`);
    for (const [k, a, b] of rows.slice(0, 25)) console.log(`  ${(a - b).toFixed(3).padStart(7)}  (${a.toFixed(3)} / ${b.toFixed(3)})  ${k}`); }
  ses.disconnect();
})().catch(e => { console.error(e); process.exit(1); });
