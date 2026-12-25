'use strict';
// ws610_page2.js <flyDiy dir> <outdir> <card.json> : WS-610a acceptance cards, the page's export MERGED onto the card (the
// export is the join's partial record - the garage merges it: a key absent keeps the card's, null takes it off). Passes:
// base (as is), gear (stop 5 on the main gear's station), mid (stop 5 on a mid pillar). card_<label>_m.json + a JSON line each
const path = require('path'), fs = require('fs');
const D = path.resolve(process.argv[2]), OUT = path.resolve(process.argv[3]), CARD = path.resolve(process.argv[4]);
process.chdir(D);
const { openPage } = require(path.join(D, 'tools', '_page_node.js'));
const merge = (a, b) => { const o = Array.isArray(a) ? a.slice() : Object.assign({}, a);
  for (const k of Object.keys(b)) { const v = b[k];
    if (v === null) delete o[k];
    else if (v && typeof v === 'object' && !Array.isArray(v) && o[k] && typeof o[k] === 'object' && !Array.isArray(o[k])) o[k] = merge(o[k], v);
    else o[k] = v; }
  return o; };
async function pass(label, card) {
  const P = await openPage({ quiet: true, storage: { 'flydiy.wip': JSON.stringify(card) }, query: 'fleet=0' });
  const W = P.win;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
  await P.until(() => !!W.CAGE_UI, 60000);
  await P.until(() => false, 8000);
  await P.until(() => !(W.TANK_NOSE_PENDING && W.TANK_NOSE_PENDING()) && !(W.TANK_COMMIT_PENDING && W.TANK_COMMIT_PENDING()), 60000).catch(() => {});
  const ex = JSON.parse(JSON.stringify(W.CAGE_JOIN.export()));
  const sp = W.CAGE_WING && W.CAGE_WING.strutPil;
  const spec = merge(card.spec, ex); spec.cage = Object.assign({}, card.spec.cage);
  fs.writeFileSync(path.join(OUT, 'card_' + label + '_m.json'), JSON.stringify(Object.assign({}, card, { spec })));
  const line = { label, bracing: spec.bracing, strutPil: sp || null, gearX: spec.gear && spec.gear.x, rows: { wgStrutPil: card.spec.cage.wgStrutPil, wgStrutSta: card.spec.cage.wgStrutSta } };
  console.log(JSON.stringify(line));
  try { P.close && P.close(); } catch (e) {}
  return line;
}
(async () => {
  const card = JSON.parse(fs.readFileSync(CARD, 'utf8'));
  const tGear = +(process.argv[5] || 0.586), tMid = +(process.argv[6] || 0.4287);
  await pass('base', card);
  for (const [label, t] of [['gear', tGear], ['mid', tMid]]) {
    const c = JSON.parse(JSON.stringify(card)); c.spec.cage.wgStrutPil = 5; c.spec.cage.wgStrutSta = t; await pass(label, c);
  }
  process.exit(0);
})().catch(e => { console.error(e && e.stack || e); process.exit(1); });
