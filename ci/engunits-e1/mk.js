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
// TANDEM: the in-line pair on one pylon, a nacelle each / one nacelle joining both / joined with the rear cowl its own
const FL = JSON.parse(fs.readFileSync(R + '/bugReports/cessnaFloatsWOrks.json', 'utf8'));
const POD = { engMount: 7, wgPos: 0, cowlOn: 1, fitNose: 2, engPylonH: 1.0, cw_aftMode: 1, cw_tailLen: 0.55, cw_deckSweep: 0, cw_keelSweep: 0, cw_waistSweep: 0,
  cw_waist: 0, cw_lidRise: 0, cw_faceRise: 0, cw_deckH: 1, cw_keelH: 1, cw_lidShoulder: 0.92, cw_lidLen: 0.05, cw_lidRound: 0.96, cw_lidMode: 1, cw_apMode: 0,
  cw_scoopOn: 0, cw_lobeN: 0, cw_cutSpan: 0 };
const T7 = (o, f) => c => { Object.assign(c, POD, o); if (f) f(c); };
V.tandem = T7({}); V.tandemJoined = T7({ engJoin: 1, engJoinLen: 0.35 });
V.tandemOwn = T7({ engJoin: 1, engJoinLen: 0.35 }, own(c => { c.eu2_fitNose = 0; c.eu2_cw_aftW = 0.8 * (+c.cw_aftW || 0.4); }));
for (const k in V) {
  const S0 = /^tandem/.test(k) ? FL : SRC, spec = JSON.parse(JSON.stringify(S0.spec || S0));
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
