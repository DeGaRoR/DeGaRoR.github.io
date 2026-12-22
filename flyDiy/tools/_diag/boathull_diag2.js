// A0-BOATHULL diag 2 (not for master): why the Seawind draws +6 cm over its floated keel. The join's calibration
// (_cage_join.js snapshotAt) maps the drawn mains onto the frame's mains through `off`, built from ITS OWN frame
// (genFrame(resolveSpec(spec)): cg0, refs.mains) - the pose then uses the GAME's def (defCG, refs). Any difference in the
// CG or the mains between the two frames moves the drawn aeroplane. This prints both for each card.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const T = path.join(__dirname, '..');
const C = require(T + '/flight_core.js'), LB = require(T + '/_load_build.js'), WL = require(T + '/_dmg_wall_lib.js');
const R4 = v => +(+v).toFixed(4);
for (const c of ['seawind', 'pylonTractor', 'aftBlade']) {
  const file = 'builds/boatlab/' + c + '.json';
  const got = LB.loadBuild(file);
  const tmp = path.join(os.tmpdir(), 'bhd2_' + process.pid + '.json'); fs.writeFileSync(tmp, JSON.stringify({ spec: got.spec }));
  const S = WL.snapshotOf(tmp); fs.unlinkSync(tmp);
  // the join's frame, as snapshotAt builds it
  const RS = C.resolveSpec(JSON.parse(JSON.stringify(S.spec)));
  const fr = C.genFrame(RS.spec);
  const mainsJ = fr.refs.mains.map(i => fr.nodes[i].p), mainsG = S.def.refs.mains.map(i => S.def.nodes[i].p);
  const cgG = C.defCG(S.def);
  const hz = S.def.parts.floats.find(f => f.hull), hj = (fr.parts && fr.parts.floats || []).find(f => f.hull);
  console.log('BOATDIAG2 ' + JSON.stringify({ card: c, off: (S.snap.off || []).map(R4),
    cg0Join: fr.cg0.map(R4), cgGame: cgG.map(R4), dCG: [0, 1, 2].map(k => R4(cgG[k] - fr.cg0[k])),
    mainsJoinY: mainsJ.map(p => R4(p[1])), mainsGameY: mainsG.map(p => R4(p[1])), mainsJoinX: R4(mainsJ[0][0]), mainsGameX: R4(mainsG[0][0]),
    hullPosJoin: hj ? hj.pos.map(R4) : null, hullPosGame: hz.pos.map(R4),
    nodesJoin: fr.nodes.length, nodesGame: S.def.nodes.length,
    massJoin: R4(fr.nodes.reduce((a, n) => a + n.m, 0)), massGame: R4(S.def.nodes.reduce((a, n) => a + n.m, 0)) }));
}
