// WS-901 (A0 30 Dec): DO THE TYRES GIVE THEIR STIFFNESS AT WALKING PACE? The C172, engine off, on a flat world (the swirl and
// the runway's grade out), rolled straight at 2, 5, 10 and 20 m/s, then a fixed yaw moment of 460 N m (the swirl's at walking
// pace, pullprobe-1) applied from outside as a couple across the nose wheel and the tail's last node, 3 s. Every 0.25 s:
// the yaw rate; per rolling wheel (out.wheelDbg, PAR.wheelDbg - the solver's own numbers, the last substep): the load, the
// slip angle atan(vl / vr), the side force, the stiffness's own C_alpha tan(alpha) and their ratio, and whether the side
// force sat on its stability cap (kL = m / dt)
//   node probe.js <flyDiyDir>
'use strict';
const path = require('path'), FD = path.resolve(process.argv[2] || '.'), T = path.join(FD, 'tools');
const L = require(path.join(T, '_treecrash_lib.js')), C = L.core(), LB = require(path.join(T, '_load_build.js'));
C.PAR.wheelDbg = 1;
const DT = 1 / 60, R2D = 180 / Math.PI, M = 460;
const def = C.buildGen(C.genMigrateSpec(LB.loadBuild(path.join(FD, 'builds/cessna172r_2026-11-08.json')).spec));
const f1 = v => (v == null || !Number.isFinite(v) ? '-' : v.toFixed(1)), f2 = v => (v == null || !Number.isFinite(v) ? '-' : v.toFixed(2));
const wheels = [...def.refs.mains.map((i, k) => ['main' + k, i]), ['nose', def.refs.tw]];
console.log('C172 nodes: ' + wheels.map(([n, i]) => n + ' #' + i + ' m ' + f1(def.nodes[i].m) + ' kg').join(', ') + '; substeps ' + (def.params.substeps || 24));
for (const V0 of [2, 5, 10, 20]) {
  const F = L.flatWorld(300), sim = C.makeSim(def, F.W); sim.reset(0); if (sim.stance) sim.stance();
  C.placeAtAerodrome(sim, Object.assign({}, F.strip, { elev: 300, spawnElev: 300 }));
  const c = sim.ctl; c.thr = 0; c.de = 0; c.da = 0; c.dr = 0; c.brake = 1; c.brakeD = 0;
  if (sim.setEngine) try { sim.setEngine(false); } catch (e) {}
  for (let s = 0; s < 120; s++) sim.step(DT);
  c.brake = 0;
  const [xA0] = sim.axes(); let ux = -xA0[0], uz = -xA0[2]; const ul = Math.hypot(ux, uz); ux /= ul; uz /= ul;
  for (let i = 0; i < sim.n; i++) { sim.v[i * 3] += V0 * ux; sim.v[i * 3 + 2] += V0 * uz; }
  for (let s = 0; s < 30; s++) sim.step(DT);   // 0.5 s rolling straight
  // the couple: the nose wheel and the node farthest aft, a side force each way, F d = M
  let aft = 0, best = -1e9; for (let i = 0; i < sim.n; i++) { const d = -((sim.p[i*3] - sim.p[def.refs.tw*3]) * ux + (sim.p[i*3+2] - sim.p[def.refs.tw*3+2]) * uz); if (d > best) { best = d; aft = i; } }
  const Fc = M / best, lx = -uz, lz = ux;
  console.log('=== V0 ' + V0 + ' m/s: the couple ' + f1(Fc) + ' N at the nose and at node #' + aft + ', ' + f2(best) + ' m apart');
  console.log('    t | V | yaw deg/s | ' + wheels.map(w => w[0] + ' (Fn, slip deg, Fside, C tan a, ratio, cap)').join(' | '));
  let hPrev = Math.atan2(-xA0[2], -xA0[0]), t = 0;
  for (let s = 1; s <= 180; s++) {
    t = s * DT;
    sim.impulse(def.refs.tw, Fc * lx * DT, 0, Fc * lz * DT); sim.impulse(aft, -Fc * lx * DT, 0, -Fc * lz * DT);
    sim.step(DT);
    if (s % 15 === 0) {
      const xA = sim.axes()[0], h = Math.atan2(-xA[2], -xA[0]); let d = h - hPrev; d = Math.atan2(Math.sin(d), Math.cos(d)); hPrev = h;
      const v = sim.cgVel(), V = Math.hypot(v[0], v[2]), WD = sim.out.wheelDbg || {};
      const cols = wheels.map(([, i]) => { const q = WD[i]; if (!q || Math.abs(q[7] - sim.t) > 0.05) return 'off';
        const a = Math.atan2(q[3], Math.abs(q[2])), pred = q[6] * Math.tan(a), ratio = Math.abs(pred) > 1 ? q[1] / pred : null;
        return f1(q[0]) + ', ' + f2(a * R2D) + ', ' + f1(q[1]) + ', ' + f1(pred) + ', ' + f2(ratio) + ', ' + (q[4] >= q[5] * 0.999 ? 'CAP' : '-'); });
      console.log('  ' + f2(t).padStart(5) + ' | ' + f1(V) + ' | ' + f2(d * R2D / 0.25) + ' | ' + cols.join(' | '));
    }
  }
}
console.log('DONE probe');
