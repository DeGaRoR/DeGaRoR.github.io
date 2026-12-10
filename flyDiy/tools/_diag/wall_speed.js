// WS-189, before a ready (REDS 10 Dec): the wall at 1.5 / 3 / 5 / 8 m/s on three aeroplanes (less crush for a slower hit, not always all of it), and the step's cost beside a row of houses. A diagnosis
//   node wall_speed.js <flyDiy dir> [speeds | cost]
const path = require('path'), R = path.resolve(process.argv[2]), what = process.argv[3] || 'all', L = require(path.join(R, 'tools/_treecrash_lib.js')), C = L.core(), OB = C.OBSTACLES;
const W0 = C.makeWorld(0, {}), strip = W0.aerodromes.find(a => a.id === 'HOME') || W0.aerodromes[0];
const PL = [['stock', () => { const d = C.buildGen(); d.params.damage = true; return d; }], ['cub', () => L.defOf('cub', {})], ['metal', () => L.defOf('metal', {})]];
function place(def) {
  const reg = OB.make(), W = Object.assign({}, W0, { terrainH: () => strip.elev, trees: [], treesNear: (x, z, o) => { o.length = 0; return o; }, obstacles: reg }), sim = C.makeSim(def, W);
  sim.reset(0); if (sim.stance) sim.stance(); C.placeAtAerodrome(sim, Object.assign({}, strip, { spawnElev: strip.elev })); for (let f = 0; f < 600; f++) sim.step(1 / 60);
  const a = sim.axes()[0], h = Math.hypot(a[0], a[2]), fx = -a[0] / h, fz = -a[2] / h, c = sim.cgPos().slice(); let M = 0, nose = -1e9;
  for (let i = 0; i < sim.n; i++) { M += sim.m[i]; nose = Math.max(nose, (sim.p[i*3] - c[0]) * fx + (sim.p[i*3+2] - c[2]) * fz); }
  return { sim, reg, fx, fz, c, M, nose };
}
if (what !== 'cost') for (const [k, mk] of PL) for (const V of [1.5, 3, 5, 8]) { try {
  const { sim, reg, fx, fz, c, M, nose } = place(mk()), d = nose + 1.5 + 4, b0 = sim.damage();
  reg.add({ x: c[0] + fx * d, z: c[2] + fz * d, yaw: Math.atan2(fx, fz), y0: strip.elev, shape: OB.box(8, 30, 5, 1.0), tag: 'wall' });
  for (let i = 0; i < sim.n; i++) { sim.v[i*3] += V * fx; sim.v[i*3+2] += V * fz; } sim.ctl.thr = 0;
  let vin = null, up = V, back = 0; const s0 = [b0.breaks, b0.yields];
  for (let f = 0; f < 360; f++) { sim.step(1 / 60); let u = 0; for (let i = 0; i < sim.n; i++) u += sim.m[i] * (sim.v[i*3] * fx + sim.v[i*3+2] * fz); u /= M; if (vin === null && sim.out.obst > 0) vin = up; if (vin !== null) back = Math.max(back, -u); up = u; }
  const D = sim.damage(), n = (D.drive || [])[0] || {};
  console.log(`${k} given ${V} m/s: in ${vin === null ? 'NO CONTACT' : vin.toFixed(2)}, worst back ${back.toFixed(2)}${vin ? ' (x' + (back / vin).toFixed(2) + ')' : ''}, nose ${((n.crush || 0) * 100).toFixed(1)} of ${((n.crushOf || 0) * 100).toFixed(0)} cm ${n.crushLayer || '-'}, broken ${D.breaks - s0[0]}, bent ${D.yields - s0[1]} (before the wall ${s0.join(' / ')}), prop ${n.strike || '-'}, ${D.crashed ? D.reason : 'not crashed'}`);
} catch (e) { console.log(k + ' ' + V + ': ERROR ' + e.message); } }
// THE COST: standing, engine idle, between two rows of six houses (nothing touching), against the same field empty; the median of 5 x 300 frames
if (what !== 'speeds') for (const [k, mk] of PL) { try { const t = {};
  for (const houses of [0, 12]) { const { sim, reg, fx, fz, c } = place(mk());
    for (let j = 0; j < houses; j++) { const a = (Math.floor(j / 2) - 2.5) * 12, s = (j & 1 ? 1 : -1) * 16; reg.add({ x: c[0] + fx * a - fz * s, z: c[2] + fz * a + fx * s, yaw: Math.atan2(fx, fz), y0: strip.elev, shape: OB.box(8, 10, 5, 0.5), tag: 'house' }); }
    for (let f = 0; f < 120; f++) sim.step(1 / 60); const q = []; for (let r = 0; r < 5; r++) { const a = process.hrtime.bigint(); for (let f = 0; f < 300; f++) sim.step(1 / 60); q.push(Number(process.hrtime.bigint() - a) / 3e8); } q.sort((a, b) => a - b); t[houses] = [q[2], q[0], q[4], sim.out.obst]; }
  const s = x => `${x[0].toFixed(3)} ms a frame (${x[1].toFixed(3)}-${x[2].toFixed(3)})`; console.log(`${k} cost: empty ${s(t[0])}, beside 12 houses ${s(t[12])}, touching ${t[12][3]}`); } catch (e) { console.log(k + ' cost: ERROR ' + e.message); } }
