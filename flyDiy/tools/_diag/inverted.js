// DEFORM DIAG (work branch, never to land): a whole aeroplane on its back, let down from 0.5 m: where its spar nodes and tops end, and no energy made
'use strict';
const path = require('path'), L = require(path.join(__dirname, '..', '_treecrash_lib.js')), C = L.core();
for (const key of ['cub', 'jodel', 'metal']) {
  const d = L.defOf(key, { cert: true }), { W, strip } = L.flatWorld(300), sim = C.makeSim(d, W);
  sim.reset(0); C.placeAtAerodrome(sim, Object.assign({}, strip, { elev: 300, spawnElev: 305 }));
  const g = sim.cgPos().slice(), fx = Math.cos(strip.hdg), fz = Math.sin(strip.hdg);
  for (let i = 0; i < sim.n; i++) { const k = i * 3, x = sim.p[k] - g[0], y = sim.p[k+1] - g[1], z = sim.p[k+2] - g[2], a = x * fx + z * fz;   // half a turn about the heading
    sim.p[k] = g[0] + 2 * a * fx - x; sim.p[k+1] = g[1] - y; sim.p[k+2] = g[2] + 2 * a * fz - z; sim.v[k] = sim.v[k+1] = sim.v[k+2] = 0; }
  let lo = Infinity; for (let i = 0; i < sim.n; i++) lo = Math.min(lo, sim.p[i*3+1]); for (let i = 0; i < sim.n; i++) sim.p[i*3+1] += 300.5 - lo;
  const E = () => { let e = 0; for (let i = 0; i < sim.n; i++) e += sim.m[i] * (0.5 * (sim.v[i*3]**2 + sim.v[i*3+1]**2 + sim.v[i*3+2]**2) + 9.81 * (sim.p[i*3+1] - 300)); return e; };
  const e0 = E(); let eM = -Infinity; for (let f = 0; f < 600; f++) { sim.step(1 / 60); if (f > 2) eM = Math.max(eM, E()); }
  const sp = d.nodes.map((nd, i) => i).filter(i => d.nodes[i].su > 0), cm = x => (x * 100).toFixed(1);
  const D = sim.damage(); let vm = 0; for (let i = 0; i < sim.n; i++) vm = Math.max(vm, Math.hypot(sim.v[i*3], sim.v[i*3+1], sim.v[i*3+2]));
  console.log(`${key}: E0 ${e0.toFixed(0)} max ${eM.toFixed(0)} end ${E().toFixed(0)} J | broken ${D.broken.length} | vmax ${vm.toFixed(3)} m/s | lowest node ${cm(Math.min(...d.nodes.map((_, i) => sim.p[i*3+1] - 300)))} cm`);
  console.log('   spar nodes y / top y (cm): ' + sp.map(i => `${d.nodes[i].tag}${i} ${cm(sim.p[i*3+1] - 300)} / ${cm(sim.p[i*3+1] - 300 - sim.contactTop(i))}`).join(', '));
}
console.log('INVERTED DONE');
