'use strict';
// REVEAL-HITCH debug: does WORLD.coverPlant reach the rings TREE_FILL hands out? (node, the metal Cessna, HOME)
(async () => {
  const fs = require('fs'), path = require('path');
  const { openPage } = require('../_page_node.js');
  const storage = { 'flydiy.wip': fs.readFileSync(path.join(__dirname, '..', '..', 'bugReports', 'cessnaMetal (1).json'), 'utf8') };
  const P = await openPage({ quiet: true, storage }); const W = P.win;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000); await P.frames(30);
  const TF = W.TREE_FILL, gr = TF.grass ? TF.grass() : null, cov = TF.cover();
  const st = R => R ? (({ live, built }) => ({ live, built }))(R.stat()) : null;
  const out = { before: { grass: st(gr), cover: st(cov) }, eyes: W.FLYDIY_REVEAL_EYES ? W.FLYDIY_REVEAL_EYES().slice(0, 2) : 'n/a' };
  // what coverPlant sees, step by step (the same lookups it makes)
  out.seen = { TFsame: W.TREE_FILL === TF, grassSame: (W.TREE_FILL.grass && W.TREE_FILL.grass()) === gr, plantNearFn: !!(gr && gr.plantNear), worldHasCoverPlant: !!(W.WORLD && W.WORLD.coverPlant) };
  out.wf = W.WORLD && W.WORLD.coverPlant ? W.WORLD.coverPlant([[-93.24, 35.97, 684.61, 'reach']], 60000) : 'none';
  out.afterWf = { grass: st(gr), cover: st(cov) };
  out.plantNow = W.FLYDIY_REVEAL_PLANT_NOW ? await W.FLYDIY_REVEAL_PLANT_NOW() : 'none';
  out.afterPlant = { grass: st(gr), cover: st(cov) };
  out.direct = gr && gr.plantNear ? gr.plantNear(-93.24, 35.97, 684.61, 106, 60000) : 'none';
  out.afterDirect = { grass: st(gr) };
  console.log(JSON.stringify(out));
  process.exit(0);
})().catch(e => { console.error(e && e.stack || e); process.exit(1); });
