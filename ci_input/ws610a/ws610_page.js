'use strict';
// ws610_page.js <flyDiy dir> <outdir> <card.json> : WS-610a on the node page (dev.html's own scripts) - the card as is, then a
// TEMPORARY COPY with the strut foot 'along the cabin' (stop 5) put on the main gear's station: pass 1 at the slider's middle
// reads the span (CAGE_WING.strutPil.span.tGear), pass 2 sets the slider there (the 5 cm snap lands it on the gear frame).
// Writes card_base.json / card_mid.json / card_gear.json (each the card with the page's exported spec) and one JSON line a pass
const path = require('path'), fs = require('fs');
const D = path.resolve(process.argv[2]), OUT = path.resolve(process.argv[3]), CARD = path.resolve(process.argv[4]);
process.chdir(D);
const { openPage } = require(path.join(D, 'tools', '_page_node.js'));
async function pass(label, card) {
  const storage = { 'flydiy.wip': JSON.stringify(card) };
  const P = await openPage({ quiet: true, storage, query: 'fleet=0' });
  const W = P.win;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
  await P.until(() => !!W.CAGE_UI, 60000);
  await P.until(() => false, 8000);
  await P.until(() => !(W.TANK_NOSE_PENDING && W.TANK_NOSE_PENDING()) && !(W.TANK_COMMIT_PENDING && W.TANK_COMMIT_PENDING()), 60000).catch(() => {});
  const spec = JSON.parse(JSON.stringify(W.CAGE_JOIN.export()));
  const sp = W.CAGE_WING && W.CAGE_WING.strutPil;
  const out = Object.assign({}, card, { spec: Object.assign({}, spec, { cage: Object.assign({}, card.spec.cage, spec.cage || {}) }) });
  fs.writeFileSync(path.join(OUT, 'card_' + label + '.json'), JSON.stringify(out));
  const line = { label, bracing: spec.bracing, strutPil: sp || null, gearX: spec.gear && spec.gear.x, rows: { wgStrutPil: card.spec.cage.wgStrutPil, wgStrutSta: card.spec.cage.wgStrutSta } };
  console.log(JSON.stringify(line));
  try { P.close && P.close(); } catch (e) {}
  return line;
}
(async () => {
  const card = JSON.parse(fs.readFileSync(CARD, 'utf8'));
  await pass('base', card);
  const cp = JSON.parse(JSON.stringify(card)); cp.spec.cage.wgStrutPil = 5; cp.spec.cage.wgStrutSta = 0.5;
  const m = await pass('mid', cp);
  const t = m.strutPil && m.strutPil.span && m.strutPil.span.tGear;
  if (t == null) { console.log('NO GEAR STATION in the span:', JSON.stringify(m.strutPil)); process.exit(1); }
  const cg = JSON.parse(JSON.stringify(card)); cg.spec.cage.wgStrutPil = 5; cg.spec.cage.wgStrutSta = Math.max(0, Math.min(1, +t.toFixed(3)));
  await pass('gear', cg);
  process.exit(0);
})().catch(e => { console.error(e && e.stack || e); process.exit(1); });
