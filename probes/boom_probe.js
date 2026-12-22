// boom_probe.js <flyDiy dir> - DESIGNCHECK's boom row alone (200 N sideways at the Mosquito's post vs its shell's Kt)
// on the tree given; prints one line: BOOM <dShell mm> <ref mm> <ratio> <lattice mm> <verdict>
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2] || '.'), T = path.join(ROOT, 'tools');
const C = require(path.join(T, 'flight_core.js')), BJ = require(path.join(T, '_bake_joined.js'));
if (BJ.loadPanel) BJ.loadPanel();
const cand = ['tools/fixtures/test_copies/mosquito_3.json', 'builds/mosquito_3.json', 'builds/candidates/mosquito_3.json', 'builds/review/mosquito_3.json'];
let f = cand.find(c => fs.existsSync(path.join(ROOT, c)));
if (!f) { const { execSync } = require('child_process'); f = execSync('git ls-files', { cwd: ROOT, encoding: 'utf8' }).split('\n').find(l => /mosquito_3\.json$/.test(l)); }
if (!f) { console.log('BOOM NOFILE'); process.exit(2); }
const rd = () => { const j = JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')); return j.spec || j; };
const joined = () => BJ.bakeJoined(rd()).spec;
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
const mq = joined(), dS = C.buildGen(mq), sh = (dS.clusters || []).find(c => c.cls === 'shell');
const ref = sh ? 200 / sh.shell.Kt : 0, d = post(dS, [0, 0, 1]);
const keep = C.GEN_RULES.shellBoom; C.GEN_RULES.shellBoom = 0; const dl = post(C.buildGen(mq), [0, 0, 1]); C.GEN_RULES.shellBoom = keep;
console.log('BOOM', (d * 1000).toFixed(2), (ref * 1000).toFixed(2), ref ? (d / ref).toFixed(2) : '-', (dl * 1000).toFixed(1), d > 0 && d < 2 * ref ? 'GOOD' : 'BAD', f,
  'nodes', dS.nodes.length, 'shellKt', sh ? sh.shell.Kt.toFixed(0) : '-');
