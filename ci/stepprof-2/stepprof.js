const path = require('path'); const { performance } = require('perf_hooks');
const [FD, file, label] = process.argv.slice(2); process.env.FLYDIY_CORE = path.resolve(FD, 'tools/flight_core.js');
const T = path.resolve(FD, 'tools'), C = require(path.join(T, '_treecrash_lib.js')).core(), { loadBuild } = require(path.join(T, '_load_build.js'));
const def = C.buildGen(C.genMigrateSpec(loadBuild(path.resolve(FD, file)).spec));
const W = C.makeWorld(0, { flat: true }), sim = C.makeSim(def, W); sim.reset(0);
for (let i = 0; i < 600; i++) sim.step(1 / 60);
const ap = C.makePilot(sim, def, W); let n = 0; const ph = {}, all = [];
while (ap.phase !== 'STOPPED' && n++ < 60 * 900) { const t0 = performance.now(); ap.update(1 / 60); const t1 = performance.now(); sim.step(1 / 60); const t2 = performance.now();
  all.push(t2 - t0); (ph[ap.phase] = ph[ap.phase] || { n: 0, step: [], ap: 0 }); ph[ap.phase].n++; ph[ap.phase].step.push(t2 - t1); ph[ap.phase].ap += t1 - t0; }
const med = a => { a = a.slice().sort((x, y) => x - y); return +(a[a.length >> 1] || 0).toFixed(3); };
console.log(JSON.stringify({ label, steps: n, nodes: def.nodes ? def.nodes.length : null, params: { aeroStep: def.params.aeroStep, substeps: def.params.substeps || def.params.nSub || null, substepsTrue: def.params.substepsTrue, mass: def.params.mass, massNodesSum: +def.nodes.reduce((s, q) => s + (q.m || 0), 0).toFixed(2), strips: def.strips.length, beams: def.beams.length },
  stepMedMs: med(all), crashed: !!(sim.damage && sim.damage().crashed), outcome: (ap.report && ap.report.outcome) || ap.phase,
  phases: Object.fromEntries(Object.entries(ph).map(([k, v]) => [k, { n: v.n, stepMedMs: med(v.step), apMs: +(v.ap / v.n).toFixed(3) }])) }));
