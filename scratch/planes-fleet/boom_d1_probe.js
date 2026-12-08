// boom_probe.js <flyDiyRoot> : DESIGNCHECK's "200 N sideways at the post" on the carbon mosquito,
// with the carbon member rows scaled back toward their pre-HULL-B50 values, to name the cause.
'use strict';
const path = require('path'), fs = require('fs');
const ROOT = path.resolve(process.argv[2] || '.');
const C = require(path.join(ROOT, 'tools/flight_core.js'));
const BJ = require(path.join(ROOT, 'tools/_bake_joined.js'));
BJ.loadPanel();
const rd = f => { const j = JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')); return j.spec || j; };
const joined = f => BJ.bakeJoined(rd(f)).spec;
const PINX = +(process.env.PINX || -0.05);
const postAt = (def, px) => post(def, [0, 0, 1], px);
const post = (def, dir, px) => {
  const sim = C.makeSim(def, null); sim.reset(0); if (sim.trueBox) sim.trueBox();
  const xc = def.spec.fuse.boxRear, pin = [];
  def.nodes.forEach((n, i) => { if (n.p[0] < xc + (px == null ? PINX : px)) pin.push([i, sim.p[i*3], sim.p[i*3+1], sim.p[i*3+2]]); });
  const clamp = () => { for (const q of pin) { const i = q[0]*3; sim.p[i] = q[1]; sim.p[i+1] = q[2]; sim.p[i+2] = q[3]; sim.v[i] = sim.v[i+1] = sim.v[i+2] = 0; } };
  const ids = ['TPT', 'TPB'].map(t => def.nodes.findIndex(n => n.tag === t)), dt = 1 / 240, F = 200;
  const run = (load, n) => { for (let k = 0; k < n; k++) { if (load) for (const i of ids) sim.impulse(i, dir[0]*F/2*dt, dir[1]*F/2*dt, dir[2]*F/2*dt);
    sim.step(dt); clamp(); for (let i = 0; i < sim.n * 3; i++) sim.v[i] *= 0.98; } };
  run(false, 1200); const p0 = ids.map(i => [0, 1, 2].map(k => sim.p[i*3+k])); run(true, 2400);
  return ids.reduce((a, i, j) => a + [0, 1, 2].reduce((b, k) => b + (sim.p[i*3+k] - p0[j][k]) * dir[k], 0), 0) / 2;
};
const MAT = C.GEN_MATERIALS.carbon, k0 = Object.assign({}, MAT.k), c0 = Object.assign({}, MAT.c), l0 = Object.assign({}, MAT.lin);
const mq = joined('tools/fixtures/test_copies/mosquito_3.json');
const one = (tag, setk) => {
  Object.assign(MAT.k, k0); Object.assign(MAT.c, c0); Object.assign(MAT.lin, l0); if (setk) setk();
  const d = C.buildGen(mq), sh = (d.clusters || []).find(c => c.cls === 'shell');
  const ref = sh ? 200 / sh.shell.Kt : 0, dS = post(d, [0, 0, 1]);
  const nPin = d.nodes.filter(n => n.p[0] < d.spec.fuse.boxRear - 0.05).length;
  console.log(`${tag.padEnd(34)} post ${(dS*1000).toFixed(2)} mm  ref ${(ref*1000).toFixed(2)} mm  ratio ${(dS/ref).toFixed(2)}  omega ${sh ? sh.omega.toFixed(0) : '-'}  boxRear ${d.spec.fuse.boxRear.toFixed(3)} pinned ${nPin}/${d.nodes.length}`);
};

for (const px of [-0.05, 1e-6]) { process.env.PINX = px; }

const R = C.GEN_RULES;
const run = (tag, set) => { Object.assign(MAT.k, k0); Object.assign(MAT.c, c0); Object.assign(MAT.lin, l0); const keep = R.shellBoom; if (set) set();
  const d = C.buildGen(mq), sh = (d.clusters || []).find(c => c.cls === 'shell'); R.shellBoom = keep;
  Object.assign(MAT.k, k0);
  return { d, sh };
};
const base = run('master'); const ref = 200 / base.sh.shell.Kt;
for (const [lab, px] of [['clamp at boxRear-5cm (today)', -0.05], ['clamp at the root ring (D1)', 1e-6]]) {
  global.__px = px;
  const pinned = base.d.nodes.filter(n => n.p[0] < base.d.spec.fuse.boxRear + px).length;
  const dS = postAt(base.d, px);
  const soft = run('revert', () => { R.shellBoom = 0; });
  const dL = postAt(soft.d, px);
  console.log(lab.padEnd(30) + ' pinned ' + pinned + '/' + base.d.nodes.length + '  shell ' + (dS*1000).toFixed(2) + ' mm = ' + (dS/ref).toFixed(2) + 'x ref ' + (ref*1000).toFixed(2) + '  | revert (shellBoom 0) ' + (dL*1000).toFixed(2) + ' mm = ' + (dL/ref).toFixed(2) + 'x ref, ' + (dL/dS).toFixed(2) + 'x the shell');
}
