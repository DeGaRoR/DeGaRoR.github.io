// jp3 (REDS 22 Dec): is the metal Cessna's cowlDeck gap (node 0.6781, page 0.6847) a chain that has not settled?
// node's chain run again on its own answer, and on the page's answer; the page capture as argv[2]. Run from flyDiy/.
process.env.FLYDIY_JOIN_NOCACHE = '1';
const fs = require('fs'), path = require('path'), T = path.resolve('tools');
const C = require(path.join(T, 'flight_core.js')), LB = require(path.join(T, '_load_build.js'));
const P = JSON.parse(fs.readFileSync(process.argv[2])), cl = o => JSON.parse(JSON.stringify(o));
const M = s => C.buildGen(cl(s)).nodes.reduce((a, n) => a + n.m, 0);
const row = (t, s) => console.log(t.padEnd(34), 'cowlDeck', s.fuselage && s.fuselage.cowlDeck, 'mass', M(s).toFixed(3), 'regW', s.finish && s.finish.decals && s.finish.decals.regW, 'wear', JSON.stringify(s.wear));
console.log('chainSig', LB.chainSig(), 'page', P.chainSig);
for (const k of ['metal', 'twinFloats']) {
  console.log('## ' + k);
  const page = P.builds[k].spec; row('page capture', page);
  const r1 = LB.loadValidated(k); row('node load (1)', r1.spec);
  console.log('   node steps:', JSON.stringify(r1.steps || null).slice(0, 600));
  if (P.builds[k].steps) console.log('   page steps:', JSON.stringify(P.builds[k].steps).slice(0, 600));
  let s = r1.spec; for (let i = 2; i <= 4; i++) { s = LB.gameSpec(s); row('node chain on its own answer (' + i + ')', s); }
  row('node chain on the page answer', LB.gameSpec(cl(page)));
  const raw = JSON.parse(fs.readFileSync(LB.VALIDATED[k].build)); const rs = LB.VALIDATED[k].patch ? LB.VALIDATED[k].patch(raw) : raw;
  row('the file as written', C.genMigrateSpec(cl(rs.spec || rs)));
}
