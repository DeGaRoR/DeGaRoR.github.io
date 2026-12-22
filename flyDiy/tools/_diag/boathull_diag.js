// A0-BOATHULL diagnosis (not a gate, not for master): a boat card at rest on the sea - its pitch, drafts, freeboard,
// the CG against the buoyancy, the lowest drawn vertex against the floated keel; and the water depth at the game's
// water start points on the island. node tools/_diag/boathull_diag.js
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const T = path.join(__dirname, '..');
const C = require(T + '/flight_core.js'), LB = require(T + '/_load_build.js'), WL = require(T + '/_dmg_wall_lib.js');
const R3 = v => +v.toFixed(3);
for (const file of ['builds/boatlab/seawind.json', 'builds/boatlab/pylonTractor.json', 'builds/candidates/superpetrel_V4_2.json']) {
  const got = LB.loadBuild(file);
  const def = C.buildGen(C.genMigrateSpec(JSON.parse(JSON.stringify(got.spec))));
  let M = 0, cgx = 0; for (const n of def.nodes) { M += n.m; cgx += n.m * n.p[0]; } cgx /= M;
  const hull = def.parts.floats.find(f => f.hull), P = hull.P, [xS, yS] = hull.pos;
  const world = C.makeWorld(), X0 = 0, Z0 = 1600, h = world.waterH(X0, Z0);
  const sim = C.makeSim(def, world); sim.reset(0);
  { const p = sim.p, v = sim.v, iK = hull.K[2]; const dx = X0 - p[iK * 3], dz = Z0 - p[iK * 3 + 2], dy = h + 0.2 - p[iK * 3 + 1];
    for (let i = 0; i < sim.n; i++) { p[i * 3] += dx; p[i * 3 + 1] += dy; p[i * 3 + 2] += dz; v[i * 3] = v[i * 3 + 1] = v[i * 3 + 2] = 0; } }
  sim.ctl.thr = 0;
  for (let s = 0; s < 900; s++) sim.step(1 / 60);
  const [xA] = sim.axes(), y = i => sim.p[i * 3 + 1] - h;
  // the keel line's own slope at rest (bow station to stern station): positive = stern DOWN
  const kb = hull.K[0], ks = hull.K[hull.K.length - 1];
  const keelDeg = Math.atan2(y(kb) - y(ks), Math.hypot(sim.p[kb * 3] - sim.p[ks * 3], sim.p[kb * 3 + 2] - sim.p[ks * 3 + 2])) * 180 / Math.PI;
  const lift = sim.hydro.floats.map(f => R3(f.out.F[1] / (M * 9.81)));
  // the design frame: the CG and the hull's own buoyancy centre at rest (the hydro's station areas under the water are not
  // read here: the stations' drafts and the CG station say it)
  const rows = { card: path.basename(file), mass: Math.round(M), gear: got.spec.gear.type,
    keelStationsDraft: hull.K.map(i => R3(-y(i))), gunwaleFreeboard: hull.DL.map(i => R3(y(i))),
    keelSlopeDegSternDown: +keelDeg.toFixed(2), bodyAxisDeg: +(Math.asin(xA[1]) * 180 / Math.PI).toFixed(2),
    cgAftOfStep: R3(cgx - xS), stationsAftOfStep: [0.9, 0.45, 0, 0.4, 0.85].map((k, i) => R3(i < 2 ? -k * P.xs : i === 2 ? 0 : k * (P.L - P.xs))),
    hullL: R3(P.L), beam: R3(P.b || P.B || 0), liftShareByFloat: lift };
  // the drawn: the joined spec's snapshot, the lowest vertex anywhere and on the keel line, against the floated keel
  try {
    const tmp = path.join(os.tmpdir(), 'bhd_' + process.pid + '.json'); fs.writeFileSync(tmp, JSON.stringify({ spec: got.spec }));
    const S = WL.snapshotOf(tmp); fs.unlinkSync(tmp);
    const hz = S.def.parts.floats.find(f => f.hull), Pz = hz.P, v = [0, 0, 0];
    const keelAt = xv => { // the floated keel's y in the visual frame at visual x (search the station)
      let best = null; for (let xs = -Pz.xs; xs <= Pz.L - Pz.xs; xs += 0.02) { const sc = C.HYDRO.sectionOf(Pz, Math.abs(xs) < 1e-6 ? -1e-9 : xs); S.toVis([hz.pos[0] + xs, hz.pos[1] + sc.yk, 0], v, 0); if (!best || Math.abs(v[0] - xv) < Math.abs(best[0] - xv)) best = [v[0], v[1], xs]; } return best; };
    let low = null, lowK = null;
    for (const g of S.groups) for (let i = 0; i < g.nv; i++) { const x = g.pos[i * 3], yy = g.pos[i * 3 + 1], z = g.pos[i * 3 + 2];
      if (!low || yy < low.y) low = { y: yy, x, z, key: g.key, sec: g.sec };
      if (Math.abs(z) < 0.12 && (!lowK || yy < lowK.y)) lowK = { y: yy, x, z, key: g.key, sec: g.sec }; }
    const kl = keelAt(low.x), kk = keelAt(lowK.x);
    rows.drawnLowest = { key: low.key, sec: low.sec, aftOfStep: R3(kl[2]), z: R3(low.z), underFloatedKeel: R3(low.y - kl[1]) };
    rows.drawnLowestOnKeelLine = { key: lowK.key, sec: lowK.sec, aftOfStep: R3(kk[2]), underFloatedKeel: R3(lowK.y - kk[1]) };
  } catch (e) { rows.drawnError = e.message; }
  console.log('BOATDIAG ' + JSON.stringify(rows));
}
// the island's water start points (the 1060 stills' CGs) - the depth there
try {
  const IN = require(T + '/island_node.js'), fx = path.join(T, 'fixtures', 'island_jolene.json');
  const W = IN.islandWorld('jolene', { premises: fs.existsSync(fx) ? fs.readFileSync(fx, 'utf8') : null });
  for (const [k, x, z] of [['seawind start', 844.2, -3193.5], ['superpetrel start', 817.5, -3220.9]]) {
    const wl = W.waterH ? W.waterH(x, z) : null, g = W.terrainH(x, z);
    console.log('BOATDIAG ' + JSON.stringify({ where: k, x, z, water: wl, ground: R3(g), depth: wl != null ? R3(wl - g) : null }));
  }
} catch (e) { console.log('BOATDIAG island ' + e.message); }
