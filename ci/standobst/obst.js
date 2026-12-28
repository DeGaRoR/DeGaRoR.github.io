// obst.js <FD> <out.json> [--probe=<sim_host.js>]   (env FLYDIY_GROUND_RASTER=1)
// standobst-1 (* Engines · heat, 28 Dec 2026; WS-768, A0: does an obstacle near the stand arm the damage layer every frame, and what
// does that cost?). The C172 at w15's stand, engine idle, brake on, 600 steps (the first 120 apart): with no obstacle, then with a car
// box (4.5 x 1.8 x 1.6 m, the scenery's) placed abeam of the CG at 8 / 14 / 20 / 30 m. Per case: ms med / mean, the frames armed
// (armedN's growth), obstN (sim.out, when the tree has it), the hash of p + v at the end. --probe: sim_host.js's simHostProbe with
// opts.stand on the last case (the STAND-PROBE's answer, printed whole)
'use strict';
const path = require('path'), fs = require('fs');
const [FDa, OUT, ...rest] = process.argv.slice(2), FD = path.resolve(FDa), T = path.join(FD, 'tools');
const arg = k => { const x = rest.find(s => s.startsWith('--' + k + '=')); return x ? x.slice(k.length + 3) : null; };
const out = { rows: [], err: null, probe: null };
const q = (v, p) => { const s2 = v.slice().sort((x, y) => x - y); return s2.length ? +s2[Math.min(s2.length - 1, Math.floor(s2.length * p))].toFixed(2) : null; };
const fnv = arrs => { let h = 0x811c9dc5 >>> 0; for (const arr of arrs) { const u = new Uint8Array(new Float64Array(arr).buffer); for (let i = 0; i < u.length; i++) { h ^= u[i]; h = Math.imul(h, 0x01000193) >>> 0; } } return ('0000000' + h.toString(16)).slice(-8); };
try {
  const C = require(path.join(T, '_treecrash_lib.js')).core(), IN = require(path.join(T, 'island_node.js')), { loadBuild } = require(path.join(T, '_load_build.js'));
  const PREM = fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8');
  const def0 = loadBuild(path.join(FD, 'builds', 'cessna172r_2026-11-08.json')).spec;
  for (const dist of [null, 8, 14, 20, 30, 8]) {
    const row = { dist, err: null };
    try {
      const W = IN.islandWorld('jolene', { premises: PREM });
      const def = C.buildGen(C.genMigrateSpec(JSON.parse(JSON.stringify(def0))));
      const a = W.aerodromes.find(x => x.id === 'w15'), st = C.siteOf('w15');
      const sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance();
      C.placeStart(sim, a, st && st.stand ? st.stand : null, W.terrainH, def.refs);
      Object.assign(sim.ctl, { thr: 0, brake: 1 });
      if (sim.setEngine && sim.eng) for (let i = 0; i < sim.eng.length; i++) sim.setEngine(i, { key: 'both', running: true });
      if (dist != null) {
        const cg = sim.cgPos(), h = a.hdg || 0, x = cg[0] - Math.sin(h) * dist, z = cg[2] + Math.cos(h) * dist;   // abeam
        W.obstacles.add({ x, z, yaw: h, y0: W.terrainH(x, z), shape: C.OBSTACLES.box(4.5, 1.8, 1.6, C.OBSTACLES.VEHICLE_CELL), tag: 'car' });
      }
      const F = []; let a0 = sim.damage ? sim.damage().armedN : 0;
      for (let k = 0; k < 600; k++) {
        const t = performance.now(); sim.step(1 / 60); const ms = performance.now() - t;
        const an = sim.damage ? sim.damage().armedN : 0; F.push([ms, an > a0 ? 1 : 0, sim.out.obstN != null ? sim.out.obstN : -1]); a0 = an;
      }
      const B = F.slice(120), ms = B.map(f => f[0]);
      Object.assign(row, { med: q(ms, 0.5), p95: q(ms, 0.95), mean: +(ms.reduce((p, x) => p + x, 0) / ms.length).toFixed(2), armed: B.reduce((p, f) => p + f[1], 0), of: B.length,
        obstN: B[B.length - 1][2], obstCount: W.obstacles.count, hash: fnv([sim.p, sim.v]) });
      if (arg('probe') && dist === 8 && out.rows.filter(r => r.dist === 8).length === 1) {
        const SH = require(path.resolve(arg('probe')));
        out.probe = SH.simHostProbe(W, [], 0, { sim, steps: 600, started: true }, { stand: true });
        out.probe = out.probe && out.probe.stand;
      }
    } catch (e) { row.err = String(e && e.stack || e).slice(0, 400); }
    out.rows.push(row); console.log(JSON.stringify(row));
  }
} catch (e) { out.err = String(e && e.stack || e); }
fs.writeFileSync(OUT, JSON.stringify(out));
console.log('probe ' + JSON.stringify(out.probe));
console.log('obst ' + (out.err ? 'ERROR ' + out.err.split('\n')[0] : out.rows.length + ' rows, ' + out.rows.filter(r => r.err).length + ' errors'));
