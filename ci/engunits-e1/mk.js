// ENGUNITS E1 first look: the push-pull fixture with the rear engine's cowl shared, seeded, its own (shorter, off the body), or none
const fs = require('fs'), path = require('path'), R = path.resolve(__dirname, '../../flyDiy');
const PT = require(R + '/tools/_cage_parts.js'), LB = require(R + '/tools/_load_build.js');
const OUT = process.argv[2]; fs.mkdirSync(OUT, { recursive: true });
const SRC = JSON.parse(fs.readFileSync(R + '/tools/fixtures/test_copies/build_v10_engcfg_pushpull_2026-10-22.json', 'utf8'));
const own = f => c => { PT.unitOwn(c, 1, true); if (f) f(c); };
const V = {
  shared: null, seeded: own(),
  own: own(c => { c.eu2_fitNose = 0; c.eu2_cw_cowlLen = 0.55 * (+c.cw_cowlLen || 1); c.eu2_cw_lidR = 0.5 * (+c.cw_lidR || 0.3); }),
  nocowl: own(c => { c.eu2_cowlOn = 0; }),
};
for (const k in V) {
  const spec = JSON.parse(JSON.stringify(SRC.spec || SRC));
  if (V[k]) V[k](spec.cage);
  const j = { what: 'flydiy-build', name: 'e1 ' + k, spec };
  fs.writeFileSync(path.join(OUT, 'e1_' + k + '.json'), JSON.stringify(j));
  if (process.argv[3] === '--no-load') continue;
  try { const r = LB.gameSpecFull(j);
    console.log('== ' + k, 'errors', JSON.stringify(r.errors), 'scene', JSON.stringify(r.sceneErrors));
    console.log(JSON.stringify(r.probe));
    console.log('cooling', JSON.stringify(r.spec.cooling), 'own keys kept', Object.keys(r.spec.cage || {}).filter(x => /^eu\d/.test(x)).length);
  } catch (e) { console.log('== ' + k, 'THREW', String(e.stack || e).slice(0, 1500)); }
}
