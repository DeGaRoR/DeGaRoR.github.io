// DMGMEMBERS on the sized metal Cessna (REDS 25 Dec): (1) G1894's kink row - fin:attach, which member the gate kinks, its
// fu against the group, and what lets go; (2) the bench's order - the strut groups' and the spar's strengths, sized vs not
const path = require('path'), R = process.cwd(), C = require(path.join(R, 'tools/flight_core.js'));
for (const side of ['unsized', 'sized']) {
  if (side === 'unsized') C.genSizeMapSet(null); else C.genSizeMapSet(undefined);
  const LB = require(path.join(R, 'tools/_load_build.js')), d0 = C.buildGen(JSON.parse(JSON.stringify(LB.loadValidated('metal').spec)));   // (not defOf: it caches one def a key)
  const def = Object.assign({}, d0, { params: Object.assign({}, d0.params, { damage: true }), cert: null }), D = def.parts.dmg, sim = C.makeSim(def, null); sim.reset(0);
  console.log('== metal', side, 'applied', !!(def.parts.sizing && def.parts.sizing.applied));
  const tag = j => def.nodes[def.beams[j].a].tag + '-' + def.nodes[def.beams[j].b].tag;
  for (const key of ['fin:attach', 'stab:attach', 'wing0R:strut', 'wing0R:root', 'eng:mount']) {
    const G = D.groups.find(g => g.key === key); if (!G) continue;
    sim.reset(0); const fu = j => sim.beams[j].fu, cap = G.t0.reduce((a, j) => a + fu(j), 0);
    const st = G.t0.reduce((a, j) => fu(j) > fu(a) ? j : a, G.t0[0]);
    const kink = G.t0.length > 1 && fu(st) < C.GEN_DMG_GROUP.rel * cap ? st : -1;
    let out = '';
    if (kink >= 0) { sim.damageBreak(kink, 'kink'); const X = sim.damage(); out = 'kink m' + kink + ' ' + tag(kink) + ' (fu ' + (fu(kink) / 1000).toFixed(1) + ' kN = ' + (fu(kink) / cap).toFixed(3) + ' of the group): groups ' + JSON.stringify(X.groups.map(g => g.key ? { key: g.key, how: g.how, by: g.by } : g)) + ', broken ' + X.broken.length; }
    console.log(' ', key.padEnd(13), G.t0.length + ' members, cap ' + (cap / 1000).toFixed(1) + ' kN, fu ' + G.t0.map(j => (fu(j) / 1000).toFixed(1)).join(' '), '|', out);
  }
  // the spar members the bench broke first on trial-2 (WF-WF) and the strut fittings
  const spar = def.beams.map((b, j) => j).filter(j => /^WF/.test(def.nodes[def.beams[j].a].tag || '') && /^WF/.test(def.nodes[def.beams[j].b].tag || '') && def.beams[j].cls === 'wing');
  sim.reset(0);
  const fus = spar.map(j => sim.beams[j].fu).sort((a, b) => a - b);
  console.log('  WF-WF wing members:', spar.length, 'fu min / median', (fus[0] / 1000).toFixed(1), '/', (fus[fus.length >> 1] / 1000).toFixed(1), 'kN; fc0 min', (Math.min(...spar.map(j => sim.beams[j].fc0)) / 1000).toFixed(1), 'kN');
}
C.genSizeMapSet(undefined);
