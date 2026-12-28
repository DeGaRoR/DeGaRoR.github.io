#!/usr/bin/env node
// _liftoff_trees.js - THE TREES THE GAME DRAWS UNDER A STRIP'S CLIMB-OUTS, for GATE LIFTOFF's --drawn (A0 28 Dec, Forest Air Club w14:
// "take the exact drawn trees (the fill's own list) ... a map that can show a tree where there is none, or miss one, doesn't answer them").
//
// Boots the real page under node (tools/_page_node.js, dev.html's scripts, Jolene, the roll-out as RWYTREES' page child does) and asks the
// fill for every tree it draws in the corridor past each end of the strip - TREE_FILL.census, the walk's own records through the build's
// series, size (fillSize), sink and yaw (the garage view's cook uses the same call): the model's origin y, its scale up sy and its own
// height h, so a tree's top is y + sy * h. The woodland's record trees (world.trees, the solver's cylinders) are added with their tops
// as the pilot reads them (VPROFILE.obstAbove's canopyH), tagged. Camera-independent: the walk is the one the ring would build.
//
//   node tools/_liftoff_trees.js <aerodrome id> <out.json> [reach m, default 2500] [half-width m, default 150]
//   -> out.json { id, n, trees: [[x, z, top], ...], src: 'TREE_FILL.census' }, and one line "TREES <id>: n drawn, tallest ... m"
// Not a gate row: run it once per world, hand the file to `node tools/_liftoff_check.js --drawn=<out.json>`.
'use strict';
const fs = require('fs'), path = require('path');
const [id, outF, reachA, halfA] = process.argv.slice(2);
if (!id || !outF) { console.error('usage: node tools/_liftoff_trees.js <aerodrome id> <out.json> [reach] [half]'); process.exit(2); }
const reach = +reachA || 2500, half = +halfA || 150;
(async () => {
  const t0 = Date.now();
  const { openPage } = require('./_page_node.js');
  const P = await openPage({ quiet: true, storage: {} });
  const W = P.win;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 900000);
  W.document.getElementById('bGo').click();
  const tripDone = () => { const Tr = W.FLYDIY_TRIPS; const t = Tr && Tr[Tr.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); };
  await P.until(() => W.FLYDIY_TRIPS ? tripDone() : (W.BOOT.state === 'gone' && W.BOOT.set === 'rollout'), 900000);
  const w = W.FLIGHT_PROBE.world();
  const a = (w.aerodromes || []).find(q => q.id === id);
  if (!a) { console.error('no aerodrome ' + id + ' in the page world'); process.exit(2); }
  const ux = Math.cos(a.hdg), uz = Math.sin(a.hdg), L = a.len / 2 + reach;
  // the corridor's box (the strip and `reach` past each end, `half` either side), walked in 600 m tiles
  const cx = [a.x - ux * L - uz * half, a.x - ux * L + uz * half, a.x + ux * L - uz * half, a.x + ux * L + uz * half];
  const cz = [a.z - uz * L + ux * half, a.z - uz * L - ux * half, a.z + uz * L + ux * half, a.z + uz * L - ux * half];
  const x0 = Math.min(...cx), x1 = Math.max(...cx), z0 = Math.min(...cz), z1 = Math.max(...cz);
  const trees = []; let tall = 0;
  for (let tx = x0; tx < x1; tx += 600) for (let tz = z0; tz < z1; tz += 600) {
    const C = W.TREE_FILL.census(tx, tz, Math.min(x1, tx + 600), Math.min(z1, tz + 600));
    for (const t of C) {
      const dx = t.x - a.x, dz = t.z - a.z, al = dx * ux + dz * uz, cr = -dx * uz + dz * ux;
      if (Math.abs(al) > L || Math.abs(cr) > half) continue;
      const top = t.y + t.sy * (t.h || 0);
      trees.push([+t.x.toFixed(2), +t.z.toFixed(2), +top.toFixed(2)]); tall = Math.max(tall, top - w.terrainH(t.x, t.z));
    }
  }
  // the woodland's record trees (the solver's), as the pilot's own climb-out reads them
  let nRec = 0;
  for (const t of (w.trees || [])) {
    const dx = t.x - a.x, dz = t.z - a.z, al = dx * ux + dz * uz, cr = -dx * uz + dz * ux;
    if (Math.abs(al) > L || Math.abs(cr) > half) continue;
    const top = w.terrainH(t.x, t.z) + (typeof w.canopyH === 'function' ? w.canopyH(t.x, t.z, 1) : 16 * (t.s || 1));
    trees.push([+t.x.toFixed(2), +t.z.toFixed(2), +top.toFixed(2), 'rec']); nRec++;
  }
  fs.writeFileSync(outF, JSON.stringify({ id, world: W.FLYDIY_WORLD || null, reach, half, n: trees.length, nRec, src: 'TREE_FILL.census', trees }));
  console.log('TREES ' + id + ': ' + (trees.length - nRec) + ' drawn + ' + nRec + ' record trees in the corridor (' + Math.round(2 * L) + ' x ' + (2 * half) + ' m), tallest drawn ' + tall.toFixed(1) + ' m over its ground (' + Math.round((Date.now() - t0) / 1000) + ' s)');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(2); });
