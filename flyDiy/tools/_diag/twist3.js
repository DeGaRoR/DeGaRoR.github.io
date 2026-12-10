// DEFORM DIAG (work branch, never to land): the twist hold as it is on master (v0), hotfix 139's (v2) and dmgdamp-3 (v3):
// GATE DMGDAMP's worst spins, and what parts first in the metal's trunk crashes (seeds 0..3)
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process'), os = require('os');
const T = path.join(__dirname, '..');
if (process.argv[2] !== '--one') {
  const c = fs.readFileSync(path.join(T, 'flight_core.js'), 'utf8').replace(/\r\n/g, '\n');
  const rd = f => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n').trim();
  const v0 = rd(path.join(__dirname, 'solver_v0.js'));
  const V = { v0, v2: rd(path.join(__dirname, 'solver_v2.js')), v3: rd(path.join(T, '..', 'src', 'core', '30_solver.js')) };
  const here = Object.values(V).find(s => c.includes(s));
  if (!here) { console.log('FATAL: no known solver in flight_core.js'); process.exit(2); }
  for (const k of ['v0', 'v2', 'v3']) {
    const f = path.join(T, '_diag', 'core_' + k + '.js'); fs.writeFileSync(f, c.replace(here, () => V[k]));
    for (const job of (process.argv[2] || 'spin,trunk0,trunk25').split(',')) {
      const r = cp.spawnSync(process.execPath, [__filename, '--one', k, job], { env: Object.assign({}, process.env, { FLYDIY_CORE: f }), encoding: 'utf8', maxBuffer: 1e8 });
      process.stdout.write(r.stdout + (r.status ? 'EXIT ' + r.status + ' ' + r.stderr.slice(-800) + '\n' : ''));
    }
  }
  console.log('TWIST3 DONE');
  process.exit(0);
}
const [, , , tag, job] = process.argv;
const L = require(path.join(T, '_treecrash_lib.js')), C = L.core();
if (job === 'spin') {
  const VAC = Object.assign({}, C.ATMOS_ISA, { rho: () => 1e-9, sigma: () => 1e-9 / C.ATMOS_ISA.rho(0) });
  for (const key of ['cub', 'jodel', 'metal', 'floats', 'twinFloats']) for (const axis of ['roll', 'pitch', 'yaw']) {
    const d = L.defOf(key, { elastic: true }), FX0 = C.PAR.propFx; C.PAR.propFx = { torque: 0, gyro: 0, pfactor: 0, swirl: 0 };
    let sim; try { sim = C.makeSim(d, null); } finally { C.PAR.propFx = FX0; }
    sim.reset(0); sim.setAtmos(VAC, 0);
    for (let i = 0; i < (sim.eng || []).length; i++) sim.setEngine(i, { key: 'off' });
    for (let i = 0; i < sim.n; i++) sim.p[i*3+1] += 3000;
    const ax = sim.axes(), a = axis === 'roll' ? ax[0] : axis === 'pitch' ? ax[2] : ax[1], c = sim.cgPos(), m = d.nodes.map(n => n.m);
    for (let i = 0; i < sim.n; i++) { const rx = sim.p[i*3] - c[0], ry = sim.p[i*3+1] - c[1], rz = sim.p[i*3+2] - c[2];
      sim.v[i*3] = a[1]*rz - a[2]*ry; sim.v[i*3+1] = a[2]*rx - a[0]*rz; sim.v[i*3+2] = a[0]*ry - a[1]*rx; }
    const Lc = () => { const cc = sim.cgPos(), u = sim.cgVel(), o = [0, 0, 0];
      for (let i = 0; i < sim.n; i++) { const rx = sim.p[i*3] - cc[0], ry = sim.p[i*3+1] - cc[1], rz = sim.p[i*3+2] - cc[2], vx = sim.v[i*3] - u[0], vy = sim.v[i*3+1] - u[1], vz = sim.v[i*3+2] - u[2];
        o[0] += m[i] * (ry*vz - rz*vy); o[1] += m[i] * (rz*vx - rx*vz); o[2] += m[i] * (rx*vy - ry*vx); } return o; };
    const L0 = Lc(), N0 = Math.hypot(...L0); let mx = 0;
    for (let f = 1; f <= 600; f++) { sim.step(1 / 60); if (f % 60 === 0) { const l = Lc(); mx = Math.max(mx, Math.hypot(l[0]-L0[0], l[1]-L0[1], l[2]-L0[2]) / N0); } }
    console.log(`${tag} spin ${key} ${axis}: ${mx.toExponential(2)}${mx > 1e-3 ? '  OVER 1e-3' : ''}`);
  }
} else for (let seed = 0; seed < 4; seed++) {
  const r = L.atTrunk('metal', Object.assign({}, L.STANDARD[job].o, { cert: true }, seed ? { perturb: { seed } } : {}));
  const D = r.sim.damage(), f = x => (x == null ? '-' : (+x).toFixed(4));
  console.log(`${tag} metal/${job} seed ${seed}: broken ${D.broken.length} work ${D.work.toFixed(0)} J | ${D.reason} | brokeUp ${D.brokeUp ? f(D.brokeUp.t) + ' ' + D.brokeUp.tag : 'no'}`);
  for (const q of (D.cl || [])) console.log(`     cut ${q.tag} ${q.cut} ${q.why} ratio ${f(q.ratio)} Mb ${f(q.Mb)} T ${f(q.T)} t ${f(q.t)} ${q.grp || ''}`);
}
