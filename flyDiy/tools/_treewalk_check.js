#!/usr/bin/env node
// _treewalk_check.js - GATE TREEWALK (TREE-WALK, A0 20 Dec 2026: the forest's filling after a load). The fill's walk (render_world.js
// walkRows: is there a tree on this point of a chunk's grid?) asked each point the runways' clearance, its ground class and its height
// up to four times, the four heights of its slope twice, and emptied the forest edge's tile store whole every 512 tiles. Now a point's
// answers are kept while the walk is on it (PT), and the edge tiles outlive a chunk's part (28c_biomes edgeCap). Nothing may move:
// in the page in node (tools/_page_node.js, gamer, Jolene rolled out):
//   1 THE SAME TREES: twelve chunks round HOME (its strip's forest edge among them), both parts, walked as shipped and walked the old
//     way (every question asked of the world each time, an edge store of one tile) - every record equal, number for number
//   2 THE SAME TREES AFTER EDITS: a biome code given another mix, a 'no trees' square and a vegetation polygon by the strip - the same
//   3 THE GATE SEES A FAULT: a stale point answer (3a) and the edge field reading the wrong tile (3b), each planted, change the trees
//   4 TREE-ROWS (step c): a part walked in its smallest stops (every 32 points, as a step past its deadline does) gives the same records as
//     walked whole, round HOME and after the edits; planted (4b): a resumption that skips 8 points is seen
//   5 NO STEP OVERRUNS BY FAR: a fill step past its deadline walks at most 32 more points (was: up to 8 whole rows, 1280 points - up to
//     200 ms over ground whose raster tiles bake on first read); planted (5b): the deadline ignored (FILL.rowsFault) is seen.
//     (A0 21 Dec: 8 -> 32 points, the walk reads the clock every 32nd point - 800 reads a chunk, not 3200: each is 10 us on the node
//     page's clock, and the fill there spilled into GATE FRAMECOST's stand; a 32-point stop is ~5 ms at worst over baking tiles)
// Usage: node --max-old-space-size=6144 tools/_treewalk_check.js. Exit 1 on a FAIL. Ends with: GATE TREEWALK: PASS|FAIL. No --help.
'use strict';
let fails = 0;
const ok = (c, label, detail) => { if (!c) fails++; console.log((c ? 'ok   ' : 'FAIL ') + label + (detail ? '  [' + detail + ']' : '')); };
(async () => {
  const { openPage } = require('./_page_node.js');
  const P = await openPage({ quiet: true, wip: 'default', gfx: { preset: 'gamer' } });
  const W = P.win, vm = require('vm');
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 900000);
  await P.frames(30);
  W.document.getElementById('bGo').click();
  await P.until(() => { const L = W.FLYDIY_TRIPS, t = L && L[L.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); }, 900000);
  await P.frames(30);
  const TF = W.TREE_FILL;
  if (!TF || typeof TF.walkTest !== 'function') { ok(false, 'TREE_FILL.walkTest is there'); console.log('GATE TREEWALK: FAIL'); process.exit(1); }
  const world = vm.runInContext('FLIGHT_PROBE.world()', P.ctx), CH = 1024;
  const hx = -152, hz = 618, c0x = Math.floor(hx / CH), c0z = Math.floor(hz / CH);
  const chunks = []; for (let dz = -1; dz <= 1; dz++) for (let dx = -2; dx <= 1; dx++) chunks.push([c0x + dx, c0z + dz]);
  const same = (a, b) => { if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (!Object.is(a[i], b[i])) return false; return true; };
  const trees = a => a.filter(v => v <= -1e9).length ? (a.length - a.filter(v => v <= -1e9).length) / 7 : 0;
  const pass = (label, L, o) => { let diff = 0, n = 0; const where = [];
    for (const [cx, cz, part] of L) { const a = TF.walkTest(cx, cz, part), b = TF.walkTest(cx, cz, part, o); n += trees(a); if (!same(a, b)) { diff++; if (where.length < 4) where.push(cx + ',' + cz + ' ' + part); } }
    return { diff, n, where }; };
  const most = (L, o) => { let m = 0; for (const [cx, cz, part] of L) m = Math.max(m, TF.walkTest(cx, cz, part, o).maxPts || 0); return m; };
  const L1 = []; for (const [cx, cz] of chunks) { L1.push([cx, cz, 'base']); L1.push([cx, cz, 'fill']); }
  const OLD = { memo: false, edgeCap: 1 };
  const r1 = pass('as shipped / the old way', L1, OLD);
  ok(r1.diff === 0 && r1.n > 10000, '1 the same trees round HOME, as shipped and the old way', L1.length + ' parts, ' + r1.n + ' trees, ' + r1.diff + ' differ ' + r1.where.join('; '));
  // the edits, by HOME's strip
  const B = TF.biomes(); const codes = []; for (let c = 0; c < 40; c++) { const m = B.mixAt(c); if (m) codes.push([c, m]); }
  const a = codes.find(c => /forest|conif/i.test(c[1])) || codes[0], b = codes.find(c => c[1] !== a[1] && /scrub|decid|mixed/i.test(c[1])) || codes[1];
  TF.setBiome(a[0], b[1]);
  const O = world.premises && world.premises.overlay, ex0 = O.excludeAt.bind(O);
  O.excludeAt = (x, z, what) => (what === 'trees' && x > 400 && x < 900 && z > 200 && z < 700) || ex0(x, z, what);
  const ov0 = B.over; B.over = (x, z) => (x > -900 && x < -300 && z > 900 && z < 1500) ? b[1] : (ov0 ? ov0(x, z) : undefined);
  const L2 = L1.filter(([cx, cz]) => Math.abs(cx - c0x) <= 1 && Math.abs(cz - c0z) <= 1);
  const r2 = pass('edited', L2, OLD);
  ok(r2.diff === 0 && r2.n > 5000, '2 the same trees after edits (code ' + a[0] + ' ' + a[1] + ' -> ' + b[1] + ', a no-trees square, a polygon of ' + b[1] + ')', L2.length + ' parts, ' + r2.n + ' trees, ' + r2.diff + ' differ ' + r2.where.join('; '));
  const r3a = pass('stale point', L2, { fault: 1 }), r3b = pass('wrong edge tile', L2, { fault: 2 });
  ok(r3a.diff > 0, '3a a stale point answer (planted) changes the trees', r3a.diff + ' of ' + L2.length + ' parts differ');
  ok(r3b.diff > 0, '3b the edge field reading the wrong tile (planted) changes the trees', r3b.diff + ' of ' + L2.length + ' parts differ');
  const r4 = pass('in pieces', L1, { pieces: true }), r4b = pass('pieces, skipping', L2, { pieces: true, fault: 3 });
  ok(r4.diff === 0 && r4.n > 10000, '4 the same trees walked in 32-point stops as walked whole', L1.length + ' parts, ' + r4.n + ' trees, ' + r4.diff + ' differ ' + r4.where.join('; '));
  ok(r4b.diff > 0, '4b a resumption that skips 8 points (planted) changes the trees', r4b.diff + ' of ' + L2.length + ' parts differ');
  const m5 = most(L2, { pieces: true }), m5b = most(L2.slice(0, 4), { pieces: true, fault: 4 });
  ok(m5 > 0 && m5 <= 32, '5 a fill step past its deadline walks at most 32 more points', 'the most one step walked: ' + m5 + ' points, over ' + L2.length + ' parts');
  ok(m5b > 32, '5b a step that ignores its deadline (planted) is seen', 'the most one step walked: ' + m5b + ' points');
  console.log(fails ? 'GATE TREEWALK: FAIL' : 'GATE TREEWALK: PASS');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL threw: ' + (e && e.stack)); console.log('GATE TREEWALK: FAIL'); process.exit(1); });
