// OBSTACLE's wall, the gate's staging, damage on and off: the speed in, the worst speed back, the CG's deceleration, how far the CG travels after the nose touches, what breaks (a diagnosis, nothing changed)
const path = require('path'), R = process.argv[2], C = require(path.resolve(R, 'tools/flight_core.js')), OB = C.OBSTACLES;
for (const dmg of [true, false]) {
  const W0 = C.makeWorld(0, {}), strip = W0.aerodromes.find(a => a.id === 'HOME') || W0.aerodromes[0], D = 70, reg = OB.make();
  const W = Object.assign({}, W0, { terrainH: () => strip.elev, treesNear: (x, z, o) => { o.length = 0; return o; }, obstacles: reg });
  const def = C.buildGen(); def.params.damage = dmg; const sim = C.makeSim(def, W); sim.reset(0); C.placeAtAerodrome(sim, strip); for (let f = 0; f < 120; f++) sim.step(1 / 60);
  let M = 0; for (let i = 0; i < sim.n; i++) M += sim.m[i];
  const c0 = sim.cgPos().slice(); sim.ctl.thr = 1; let fx = 0, fz = 0, stood = false, tT = null, vT = 0, back = 0, tBack = 0, xT = 0, xM = 0, aMax = 0, u0 = 0, rows = [], nx = -Infinity, nM = -Infinity;
  const vel = () => { let x = 0, z = 0; for (let i = 0; i < sim.n; i++) { x += sim.m[i] * sim.v[i*3]; z += sim.m[i] * sim.v[i*3+2]; } return (x * fx + z * fz) / M; };
  const N = Math.max(1, Math.round(def.params.substeps || 24));
  for (let f = 0; f < 14 * 60; f++) {
    const fine = stood && tT === null && (() => { let m = -Infinity; for (let i = 0; i < sim.n; i++) m = Math.max(m, (sim.p[i*3] - c0[0]) * fx + (sim.p[i*3+2] - c0[2]) * fz); return m > D - 1.5; })() || (tT !== null && f / 60 - tT < 1);
    for (let k = 0; k < (fine ? N : 1); k++) {
      if (fine) sim.step(1 / 60 / N, 1); else sim.step(1 / 60);
      if (!stood) continue; const u = vel(), t = f / 60 + (fine ? k / N / 60 : 0), c = sim.cgPos(), x = (c[0] - c0[0]) * fx + (c[2] - c0[2]) * fz;
      if (tT === null && sim.out.obst > 0) { tT = t; vT = u; xT = x; }
      if (tT !== null) { if (x > xM) xM = x; if (-u > back) { back = -u; tBack = t - tT; } if (fine) { rows.push([t - tT, u]); } }
    }
    const c = sim.cgPos(), dx = c[0] - c0[0], dz = c[2] - c0[2], d = Math.hypot(dx, dz);
    if (!stood && d > 6) { fx = dx / d; fz = dz / d; stood = true; reg.add({ x: c0[0] + fx * (D + 4), z: c0[2] + fz * (D + 4), yaw: Math.atan2(fx, fz), y0: strip.elev, shape: OB.box(8, 30, 5, 1.0), tag: 'wall' }); sim.ctl.thr = 0.35; }
  }
  for (let i = 0; i < rows.length; i++) { let j = i; while (j < rows.length && rows[j][0] - rows[i][0] < 0.01) j++; if (j < rows.length) aMax = Math.max(aMax, (rows[i][1] - rows[j][1]) / (rows[j][0] - rows[i][0]) / 9.81); }
  const z = rows.find(r => r[1] <= 0), DG = sim.damage ? sim.damage() : {};
  console.log(`damage ${dmg ? 'ON ' : 'off'} mass ${M.toFixed(0)} kg: in ${vT.toFixed(2)} m/s, worst back ${back.toFixed(2)} (x${(back / vT).toFixed(2)}) at ${tBack.toFixed(2)} s, the CG goes on ${(xM - xT).toFixed(3)} m, stopped after ${z ? (z[0] * 1000).toFixed(0) : '-'} ms, worst 10 ms mean ${aMax.toFixed(1)} g, broken ${DG.breaks}, bent ${DG.yields}, the nose crushed ${((DG.drive||[]).map(x=>((x.crush||0)*100).toFixed(1)+' of '+((x.crushOf||0)*100).toFixed(0)+' cm, '+x.crushLayer)).join('; ')}, ${DG.reason}`);
  console.log('   t ms / speed: ' + rows.filter((r, i) => i % Math.ceil(rows.length / 30) === 0).map(r => (r[0] * 1000).toFixed(0) + '/' + r[1].toFixed(1)).join(' '));
}
