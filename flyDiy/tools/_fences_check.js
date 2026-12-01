#!/usr/bin/env node
// GATE FENCES (WS-146, the user 1 Dec: "there are still no option for removing the fences around the plots, despite my
// previous request"). A site's fences are its own RUNS (site.fences) and every item's LOT fence (the synthetic plot the
// page dresses round a hand-placed building: VILLAGE_GEN.finishPlot). The editor's site row 'fences: as built / none'
// writes `noFence: true`; an item's 'its lot's fence' writes P.lotFence false. This gate runs THE PAGE'S OWN PLACEMENT CODE
// (render_premises.js lifted + premises_build.js, the island cook's harness: tools/premises_cook.js cookPlaces) on the
// analytic world over a record of one site - a fence run round it and a house standing in it - four ways:
//   1 as built           the site's fence thing is there (its runs) and the house's lot is fenced
//   2 'fences: none'     no fence thing, the house's lot unfenced (its item record carries noFence) - nothing drawn, so
//                        nothing to hit (a fence is an obstacle only by its drawn mesh)
//   3 the item alone     the runs stay, that lot alone unfenced
//   4 back to as built   1 again, thing for thing
// and the save: the envelope round-trips both switches; the editor's rows are wired. On master there is no switch: 2, 3 fail.
//   node tools/_fences_check.js
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname;
const PC = require(path.join(T, 'premises_cook.js'));
const { C, GENS, PG, CAT } = PC.headless();
let bad = 0;
const check = (ok, label, note) => { console.log((ok ? '  ok   ' : '  FAIL ') + label + (note != null ? '  (' + note + ')' : '')); if (!ok) bad++; return ok; };

const houseKey = (CAT.byCat('residential')[0] || {}).key;
check(!!houseKey, 'a residential building in the catalogue', houseKey);
const rec0 = { v: 2, seed: 7, frame: { kind: 'free', extent: null, anchors: { '*': { x: 0, z: 0, yaw: 0 } } }, layers: { sites: [{ id: 's_f', name: 'fenced site', at: { x: -1500, z: -900, yaw: 0 }, yard: null,
  fences: [{ a: [-1530, -930], b: [-1470, -930], kind: 'front', style: 'rail', gap: null }, { a: [-1470, -930], b: [-1470, -870], kind: 'side', style: 'rail', gap: null },
           { a: [-1470, -870], b: [-1530, -870], kind: 'back', style: 'rail', gap: null }, { a: [-1530, -870], b: [-1530, -930], kind: 'side', style: 'rail', gap: null }],
  items: [{ id: 'h1', key: houseKey, x: 0, z: 0, yaw: 0 }] }] } };
function run(mut) {
  const rec = PG.normalise(JSON.parse(JSON.stringify(rec0))); if (mut) mut(rec);
  const W = C.makeWorld();
  const O = W.premises.set(rec, { catalogue: CAT, globals: GENS, build: r => (GENS[r.gen] ? GENS[r.gen].build(r.P, 0) : null), pool: [] });
  const R = PC.cookPlaces(W, O, {}), things = [];
  for (const c of R.cells) { const J = JSON.parse(c.buf.toString('utf8')); for (const t of (J.things || J)) things.push(t); }
  const fence = things.find(t => t.kind === 'fence'), item = things.find(t => t.kind === 'item');
  return { rec, O, fence, item, lotFences: item && item.plan ? (item.plan.fences || []).length : -1, failed: R.failed, itemRec: O.records.items[0] };
}
console.log('1 AS BUILT');
const A = run(null);
check(!!A.fence && A.fence.fences.length === 4, 'the site\'s fence runs are built', A.fence ? A.fence.fences.length + ' runs' : 'no fence thing; failed ' + JSON.stringify(A.failed));
check(A.lotFences > 0, 'the house\'s lot is fenced', A.lotFences + ' lot fence segments');
console.log('2 FENCES: NONE');
const has = typeof PG.siteFencesOf === 'function';
check(has, 'PG.siteFencesOf exists (the one reader of a site\'s runs)');
const B = run(r => { r.layers.sites[0].noFence = true; });
check(!B.fence, 'no fence thing: the site\'s runs are not built', B.fence ? B.fence.fences.length + ' runs' : 'none');
check(B.itemRec && B.itemRec.noFence === true && B.lotFences === 0, 'the house\'s lot is not fenced (its item record says noFence)', B.lotFences + ' lot fence segments');
check(!B.fence && B.lotFences === 0, '...so nothing is drawn there to hit (a fence is an obstacle only by its drawn mesh)');
console.log('3 THE ITEM ALONE');
const Cc = run(r => { r.layers.sites[0].items[0].P = { lotFence: false }; });
check(!!Cc.fence && Cc.fence.fences.length === 4 && Cc.lotFences === 0, 'its lot fence off: the runs stay, that lot alone unfenced', (Cc.fence ? Cc.fence.fences.length : 0) + ' runs, ' + Cc.lotFences + ' lot segments');
console.log('4 BACK TO AS BUILT');
const D = run(r => { delete r.layers.sites[0].noFence; });
check(JSON.stringify(D.fence) === JSON.stringify(A.fence) && D.lotFences === A.lotFences, 'the fences return, thing for thing');
console.log('5 THE SAVE AND THE EDITOR');
const sv = PG.normalise(JSON.parse(JSON.stringify(rec0))); sv.layers.sites[0].noFence = true; sv.layers.sites[0].items[0].P = { lotFence: false };
const back = PG.unwrap(PG.envelope('f', sv, null, null)).rec.layers.sites[0];
check(back.noFence === true && back.items[0].P && back.items[0].P.lotFence === false, 'saved and loaded back: the site\'s none and the item\'s lot fence off');
check(PG.issues(sv).length === 0, 'no issue');
const UI = fs.readFileSync(path.join(T, '..', 'src', 'viewer', 'premises_ui.js'), 'utf8');
check(/rows\.pills\(insp, 'fences', \[\['auto', 'as built'/.test(UI) && /x\.noFence = true; else delete x\.noFence/.test(UI) && /rows\.check\(insp, 'its lot\\'s fence'/.test(UI), 'the site\'s inspector has the fences row, each item its lot\'s fence');
console.log('GATE FENCES: ' + (bad ? 'FAIL (' + bad + ')' : 'PASS'));
process.exit(bad ? 1 : 0);
