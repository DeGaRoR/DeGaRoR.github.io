const path = require('path'); const [FD, file, label] = process.argv.slice(2); process.env.FLYDIY_CORE = path.resolve(FD, 'tools/flight_core.js');
const T = path.resolve(FD, 'tools'), C = require(path.join(T, '_treecrash_lib.js')).core(), { loadBuild } = require(path.join(T, '_load_build.js'));
const def = C.buildGen(C.genMigrateSpec(loadBuild(path.resolve(FD, file)).spec));
const W = C.makeWorld(0, { flat: true }), sim = C.makeSim(def, W); sim.reset(0);
const D = () => (sim.damage ? sim.damage() : null); const d0 = D(); console.log(label, 'damage() keys:', d0 ? Object.keys(d0).slice(0, 40).join(',') : 'none');
for (let i = 0; i < 600; i++) sim.step(1 / 60);
const ap = C.makePilot(sim, def, W); let n = 0; const a0 = D().armedN; const ph = {};
while (ap.phase !== 'STOPPED' && n++ < 60 * 900) { ap.update(1 / 60); const b = D().armedN; sim.step(1 / 60); const a = D().armedN; (ph[ap.phase] = ph[ap.phase] || [0, 0]); ph[ap.phase][0]++; if (a > b) ph[ap.phase][1]++; }
const d = D(); console.log(label, 'frames', n, 'armedN over the flight', d.armedN - a0, '| per phase [frames, armed frames]', JSON.stringify(ph), '| cl', Array.isArray(d.cl) ? d.cl.length : typeof d.cl, 'yields', Array.isArray(d.yields) ? d.yields.length : d.yields, 'dents', Array.isArray(d.dents) ? d.dents.length : d.dents);
