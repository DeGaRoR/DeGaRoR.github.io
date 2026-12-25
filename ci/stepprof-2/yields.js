const path = require('path'); const [FD, file, label] = process.argv.slice(2); process.env.FLYDIY_CORE = path.resolve(FD, 'tools/flight_core.js');
const T = path.resolve(FD, 'tools'), C = require(path.join(T, '_treecrash_lib.js')).core(), { loadBuild } = require(path.join(T, '_load_build.js'));
const def = C.buildGen(C.genMigrateSpec(loadBuild(path.resolve(FD, file)).spec));
const W = C.makeWorld(0, { flat: true }), sim = C.makeSim(def, W); sim.reset(0); const D = () => sim.damage();
const s = t => { const d = D(); return `${t}: yields ${d.yields} armedN ${d.armedN} firstYield ${JSON.stringify(d.firstYield)} members ${Array.isArray(d.members) ? d.members.length : typeof d.members} dented ${d.dented}`; };
console.log(label, s('after reset')); sim.step(1 / 60); console.log(label, s('after 1 step')); for (let i = 1; i < 600; i++) sim.step(1 / 60); console.log(label, s('after 600-step warm-up'));
