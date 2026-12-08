// load_probe.js <flight_core.js>... : GATE LOAD's "GEN glass cantilever" at ultimate (test_load.js loadTest),
// on each core as built, and with the glass row's members put back to their pre-HULL-B50 lin (x 1/0.75).
'use strict';
const path = require('path');
const ULT = 5.7;
function loadTest(C, def, n, matKey) {
  const sim = C.makeSim(def, null);
  sim.reset(0);
  const rig = C.makeLoadTest(sim, def, { limit: n, ult: n, material: matKey, wingMaterial: C.GEN_SURF_DEFAULT[matKey],
                                         surface: 'wing', rampS: 3.0, holdS: 2.0, settleS: 4.0 });
  if (!rig.state.ok) return { why: rig.state.why };
  for (let s = 0; s < 60 * 30 && !rig.state.done; s++) rig.step(1 / 60);
  const S = rig.state;
  return { tip: S.tipPct, worst: S.worstPct, cls: S.worstCls, verdict: S.verdict };
}
const MATS = (process.env.MATS || 'glass,carbon,alloy').split(',');
for (const f of process.argv.slice(2)) {
  const C = require(path.resolve(f));
  console.log(path.basename(f));
  for (const m of MATS) {
    if (!C.GEN_MATERIALS[m]) { console.log(`  ${m}: no such row`); continue; }
    const build = () => { const sp = JSON.parse(JSON.stringify(C.GEN_DEFAULT)); sp.fuselage.material = m; sp.bracing.type = 'cantilever'; return C.buildGen(sp); };
    const fm = r => r.why ? 'NOT MEASURABLE ' + r.why : `tip ${r.tip.toFixed(2)} %  worst ${r.worst == null ? '-' : r.worst.toFixed(0) + ' %'} (${r.cls})  verdict ${r.verdict}`;
    console.log(`  ${m} cantilever @5.7 g as built : ` + fm(loadTest(C, build(), ULT, m)) + `   lin ${JSON.stringify(C.GEN_MATERIALS[m].lin)}`);
    if (m === 'glass' && process.env.UNDO_B50) {
      const rows = [C.GEN_MATERIALS.glass]; const sw = C.GEN_SURF_MATERIALS && C.GEN_SURF_MATERIALS.glass;
      if (sw && sw.lin !== C.GEN_MATERIALS.glass.lin) rows.push(sw);   // (a shallow Object.assign shares the lin object)
      const keep = rows.map(r => Object.assign({}, r.lin));
      rows.forEach(r => { r.lin.fus /= 0.75; r.lin.wing /= 0.75; r.lin.gear /= 0.75; });
      console.log(`  glass cantilever, lin / 0.75     : ` + fm(loadTest(C, build(), ULT, m)) + `   rows ${rows.length}`);
      rows.forEach((r, i) => Object.assign(r.lin, keep[i]));
    }
  }
}
