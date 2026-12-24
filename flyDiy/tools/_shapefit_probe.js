// REDS probe (never to land), WS-589, 24 Dec: a SHAPE ROW's birth (new_plane.js openShape: designBake + the cowl's birth
// door + the editor's first build = the join) with and without THE STANCE FIT the chooser's Generate already runs
// (NEW_PLANE_GEN.stanceFit, at most FIT_PASSES corrective loads - _newplane_lib.js joinedOf, to the letter). Prints
// _geargap's rows for both and the rows the fit moved; writes <out>/shape_nofit.json and shape_fit.json as
// { builds: { key: { spec } } } for _arch_check's ARCH_PAGE.   node _shapefit_probe.js <outdir> key1 key2 ..
'use strict';
const path = require('path'), fs = require('fs'), T = __dirname;
const BJ = require(path.join(T, '_bake_joined.js')); BJ.loadPanel();
const NP = require(path.join(T, '_new_plane.js'));
const C = require(path.join(T, 'flight_core.js')); for (const k of Object.keys(C)) if (!(k in global)) global[k] = C[k];
const SH = require(path.join(T, '_scene_headless.js'));
const D = require(path.join(T, '_cage_design.js'));
const GG = require(path.join(T, '_geargap.js'));
const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
const nofit = { builds: {} }, fitB = { builds: {} };
for (const key of process.argv.slice(3)) {
  const A = D.ARCHETYPES.find(x => x.key === key); if (!A) { console.log(key + ': no archetype'); continue; }
  try {
    const spec = D.designBake(A.sel, A.over);
    const W = SH.context().ctx;
    if (W.CAGE_PAGE && W.CAGE_PAGE.load) { try { W.CAGE_PAGE.load(spec); } catch (e) {} }
    if (W.CAGE_COWL_FIT_NEXT) W.CAGE_COWL_FIT_NEXT();   // openShape's own door
    let j = BJ.bakeJoined(spec);
    nofit.builds[key] = { spec: JSON.parse(JSON.stringify(j.spec)) };
    let fit = null;
    for (let pass = 0; pass < NP.FIT_PASSES; pass++) {
      const f = NP.stanceFit(j.spec, null);
      if (!f) break;
      fit = Object.assign(fit || {}, f, { passes: pass + 1 });
      const s2 = JSON.parse(JSON.stringify(j.spec)); s2.cage = Object.assign({}, s2.cage, f);
      if (W.CAGE_PAGE && W.CAGE_PAGE.load) { try { W.CAGE_PAGE.load(s2); } catch (e) {} }
      j = BJ.bakeJoined(s2);
    }
    fitB.builds[key] = { spec: JSON.parse(JSON.stringify(j.spec)) };
    console.log('== ' + key + ': stance fit ' + (fit ? JSON.stringify(fit) : 'moved nothing') + (j.errors && j.errors.length ? ' | join errors ' + j.errors.slice(0, 2).join(' / ') : ''));
    for (const [lb, b] of [['no fit', nofit.builds[key].spec], ['fitted', fitB.builds[key].spec]])
      for (const r of GG.rows(b)) console.log(GG.line(key + ' ' + lb, r));
  } catch (e) { console.log('== ' + key + ': threw ' + (e && e.stack || e).toString().slice(0, 400)); }
}
fs.writeFileSync(path.join(out, 'shape_nofit.json'), JSON.stringify(nofit));
fs.writeFileSync(path.join(out, 'shape_fit.json'), JSON.stringify(fitB));
