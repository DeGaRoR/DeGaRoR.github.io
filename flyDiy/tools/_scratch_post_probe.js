// _scratch_post_probe.js (run from flyDiy/): DESIGNCHECK's "200 N sideways at the post" on the carbon mosquito, with the
// shell cluster's omega set by hand, to find what omega the 2x needs and the floor (omega -> saturating). Never for master.
'use strict';
const path = require('path'), fs = require('fs');
const C = require(path.resolve('tools/flight_core.js'));
const BJ = require(path.resolve('tools/_bake_joined.js'));
BJ.loadPanel();
const rd = f => { const j = JSON.parse(fs.readFileSync(path.resolve(f), 'utf8')); return j.spec || j; };
const mq = BJ.bakeJoined(rd('tools/fixtures/test_copies/mosquito_3.json')).spec;
const post = (def, dir) => {
  const sim = C.makeSim(def, null); sim.reset(0); if (sim.trueBox) sim.trueBox();
  const xc = def.spec.fuse.boxRear, pin = [];
  def.nodes.forEach((n, i) => { if (n.p[0] < xc - 0.05) pin.push([i, sim.p[i*3], sim.p[i*3+1], sim.p[i*3+2]]); });
  const clamp = () => { for (const q of pin) { const i = q[0]*3; sim.p[i] = q[1]; sim.p[i+1] = q[2]; sim.p[i+2] = q[3]; sim.v[i] = sim.v[i+1] = sim.v[i+2] = 0; } };
  const ids = ['TPT', 'TPB'].map(t => def.nodes.findIndex(n => n.tag === t)), dt = 1 / 240, F = 200;
  const run = (load, n) => { for (let k = 0; k < n; k++) { if (load) for (const i of ids) sim.impulse(i, dir[0]*F/2*dt, dir[1]*F/2*dt, dir[2]*F/2*dt);
    sim.step(dt); clamp(); for (let i = 0; i < sim.n * 3; i++) sim.v[i] *= 0.98; } };
  run(false, 1200); const p0 = ids.map(i => [0, 1, 2].map(k => sim.p[i*3+k])); run(true, 2400);
  return ids.reduce((a, i, j) => a + [0, 1, 2].reduce((b, k) => b + (sim.p[i*3+k] - p0[j][k]) * dir[k], 0), 0) / 2;
};
const d0 = C.buildGen(mq), sh0 = d0.clusters.find(c => c.cls === 'shell');
const Kt = sh0.shell.Kt, ref = 200 / Kt, w0 = sh0.omega;
let Mc = 0; for (const q of sh0.nodes) Mc += d0.nodes[q].m || 0;
const wMaster = 300 * Math.sqrt((Kt / 29182) * (61.6 / Math.max(1, Mc)));
const inPin = sh0.nodes.filter(q => d0.nodes[q].p[0] < d0.spec.fuse.boxRear - 0.05).length;
const tp = ['TPT', 'TPB'].map(t => d0.nodes.findIndex(n => n.tag === t));
console.log(`POST Kt ${Kt.toFixed(0)} N/m ref ${(ref*1e3).toFixed(2)} mm limit ${(2*ref*1e3).toFixed(2)} mm | omega built ${w0.toFixed(0)} master-law ${wMaster.toFixed(0)} | cluster ${sh0.nodes.length} nodes ${Mc.toFixed(1)} kg, ${inPin} pinned | post nodes in cluster: ${tp.map(i => sh0.nodes.includes(i)).join(',')} x ${tp.map(i => d0.nodes[i].p[0].toFixed(2)).join(',')} | cluster x ${Math.min(...sh0.nodes.map(q => d0.nodes[q].p[0])).toFixed(2)}..${Math.max(...sh0.nodes.map(q => d0.nodes[q].p[0])).toFixed(2)} boxRear ${d0.spec.fuse.boxRear.toFixed(2)}`);
for (const w of [w0, wMaster, 2 * w0, 4 * w0, 8 * w0, 5760]) {
  const d = C.buildGen(mq), sh = d.clusters.find(c => c.cls === 'shell'); sh.omega = w;
  const y = post(d, [0, 0, 1]);
  console.log(`POST omega ${w.toFixed(0).padStart(5)} -> ${(y*1e3).toFixed(2)} mm = ${(y/ref).toFixed(2)}x ref ${y < 2*ref ? 'PASS' : 'FAIL'}`);
}
