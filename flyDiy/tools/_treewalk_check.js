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
//   4 TREE-ROWS (step c): a part walked in its smallest stops (a stop at each clock read, as a step past its deadline does: on the node
//     page's clock, and on a planted dear clock where the stride is ~4 points) gives the same records as walked whole, round HOME and
//     after the edits; planted (4b): a resumption that skips 8 points is seen
//   5 NO STEP OVERRUNS BY FAR: a fill step overruns its deadline by ~1 ms at most (was: up to 8 whole rows, 1280 points - up to 200 ms
//     over ground whose raster tiles baked on first read). THE STRIDE RULE (A0 21 Dec, render_world.js walkRows): the walk reads the
//     clock every N points, N = FILL.strideMs / (the ms a point cost over the last stride, at most halved a read), 1 <= N <=
//     FILL.strideMax - so a stride costs ~strideMs wherever the ground's cost holds over a stride (the read every 8th point it replaces
//     bounded the overrun at ~1.25 ms over baking tiles, 3200 reads a chunk). Measured on PLANTED clocks (TREE_FILL.walkTest o.clock:
//     a point -> ms; the node page's own clock moves only on reads): open ground 0.004 ms a point, dear 0.16 (8 points 1.25 ms, the
//     old figure), a ramp from one to the other along each row - each <= 1 ms past the deadline; and open ground with a dear band
//     (a jump within one stride: the bound strideMs + strideMax x the band's ms a point, read off the page, must be <= 2 ms - A0 21 Dec - and the walk within it);
//     planted (5b): the deadline ignored (FILL.rowsFault) is seen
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
  // THE PLANTED CLOCKS (5, and 4's dear stops): ms a point -> a clock of the point (gz, gx), the cost of every point before it
  // JUMP: the walk's REAL cost a point at its 99th (rg-walkcost-2: Xeon 2.3 GHz, laptop, a real clock, GCs apart - a relative figure);
  // PATCH: HOME's dear patches' worst (2.07 ms a point, WALK-SPIKE) - printed beside the bound, not gated, until those points are cheap
  const NG = 160, OPEN = 0.004, DEAR = 0.16, JUMP = 0.0433, PATCH = 2.07;
  const clockOf = cost => { const C = new Float64Array(NG * NG + 1); for (let p = 0; p < NG * NG; p++) C[p + 1] = C[p] + cost(p / NG | 0, p % NG); return (gz, gx) => C[Math.min(NG * NG, gz * NG + gx)]; };
  const CK = { open: clockOf(() => OPEN), dear: clockOf(() => DEAR), ramp: clockOf((gz, gx) => OPEN + (DEAR - OPEN) * gx / (NG - 1)),
    band: clockOf((gz, gx) => gx >= 64 && gx < 96 ? JUMP : OPEN) };
  const r4 = pass('in pieces', L1, { pieces: true }), r4d = pass('in pieces, dear clock', L1, { pieces: true, clock: CK.dear, budget: 0 }), r4b = pass('pieces, skipping', L2, { pieces: true, fault: 3, clock: CK.dear, budget: 0 });
  const stops = most(L1.slice(0, 2), { pieces: true, clock: CK.dear, budget: 0 });
  ok(r4.diff === 0 && r4d.diff === 0 && r4.n > 10000, '4 the same trees walked in its smallest stops as walked whole (the page\'s clock; a dear clock, stops of ' + stops + ' points at most)', L1.length + ' parts x 2, ' + r4.n + ' trees, ' + (r4.diff + r4d.diff) + ' differ ' + r4.where.concat(r4d.where).join('; '));
  ok(r4b.diff > 0, '4b a resumption that skips 8 points (planted) changes the trees', r4b.diff + ' of ' + L2.length + ' parts differ');
  const over = (L, o) => { let m = -Infinity; for (const [cx, cz, part] of L) m = Math.max(m, TF.walkTest(cx, cz, part, o).overMs); return m; };
  const o5 = {}; for (const k of ['open', 'dear', 'ramp', 'band']) o5[k] = over(L2, { pieces: true, clock: CK[k], budget: 4 });
  const SD = TF.walkTest(L2[0][0], L2[0][1], L2[0][2], { pieces: true, clock: CK.open, budget: 4 }).stride, JUMP_MS = SD[0] + SD[1] * JUMP;
  const fx = v => v.toFixed(2) + ' ms';
  ok(o5.open <= 1 && o5.dear <= 1 && o5.ramp <= 1, '5 a fill step overruns its 4 ms deadline by 1 ms at most (open ground, dear ground, a ramp)', 'open ' + fx(o5.open) + ', dear ' + fx(o5.dear) + ', ramp ' + fx(o5.ramp) + ' over ' + L2.length + ' parts');
  ok(JUMP_MS <= 2 && o5.band <= JUMP_MS, '5 ... and a jump within one stride (open ground, a band at ' + JUMP + ' ms a point): strideMs + strideMax x ' + JUMP + ' <= 2 ms, and the walk within it', fx(o5.band) + ' (bound ' + SD[0] + ' + ' + SD[1] + ' x ' + JUMP + ' = ' + fx(JUMP_MS) + '; HOME\'s dear patches, not gated: ' + SD[0] + ' + ' + SD[1] + ' x ' + PATCH + ' = ' + fx(SD[0] + SD[1] * PATCH) + ', every 8th point ' + fx(8 * PATCH) + ')');
  const o5b = over(L2.slice(0, 4), { pieces: true, clock: CK.dear, budget: 4, fault: 4 });
  ok(o5b > 1, '5b a step that ignores its deadline (planted) is seen', 'overran by ' + fx(o5b));
  console.log(fails ? 'GATE TREEWALK: FAIL' : 'GATE TREEWALK: PASS');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL threw: ' + (e && e.stack)); console.log('GATE TREEWALK: FAIL'); process.exit(1); });
