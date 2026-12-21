#!/usr/bin/env node
// _probe_walkrows.js - a debugging probe (TREE-ROWS, A0 21 Dec), never a gate: the forest fill's walk timed on a REAL clock.
// The page in node (tools/_page_node.js, the laptop preset, Jolene rolled out); for twelve chunks round HOME and eight far ones,
// both parts, the walk in its smallest stops (TREE_FILL.walkTest o.pieces: the fill step's own call, a stop at every 32nd point)
// with the page's performance.now swapped for process.hrtime for the walk alone. The walk reads the clock only at its stops, so the
// gaps between reads are the 32-point stretches' real ms; five in a row ~ one row (160 points). Prints per chunk part: reads,
// total ms, worst stretch, worst 5 in a row; then the worst of all.
// Usage: node --max-old-space-size=6144 tools/_probe_walkrows.js [preset]   (default laptop)
'use strict';
(async () => {
  const preset = process.argv[2] || 'laptop';
  const { openPage } = require('./_page_node.js');
  const P = await openPage({ quiet: true, wip: 'default', gfx: { preset } });
  const W = P.win;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 900000);
  await P.frames(30);
  W.document.getElementById('bGo').click();
  await P.until(() => { const L = W.FLYDIY_TRIPS, t = L && L[L.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); }, 900000);
  await P.frames(30);
  const TF = W.TREE_FILL, CH = 1024;
  const hx = -152, hz = 618, c0x = Math.floor(hx / CH), c0z = Math.floor(hz / CH);
  const L = [];
  for (let dz = -1; dz <= 1; dz++) for (let dx = -2; dx <= 1; dx++) L.push([c0x + dx, c0z + dz, 'near']);
  for (const [dx, dz] of [[6, 0], [-6, 0], [0, 6], [0, -6], [9, 9], [-9, 9], [9, -9], [-9, -9]]) L.push([c0x + dx, c0z + dz, 'far']);
  const perf = W.performance, vnow = perf.now, hr = () => Number(process.hrtime.bigint()) / 1e6;
  let T = [];
  const all = { stretch: 0, row: 0, chunk: 0, where: '' };
  for (const [cx, cz, tag] of L) for (const part of ['base', 'fill']) {
    T = []; perf.now = () => { const t = hr(); T.push(t); return t; };
    const t0 = hr(); let out;
    try { out = TF.walkTest(cx, cz, part, { pieces: true }); } finally { perf.now = vnow; }
    const tot = hr() - t0;
    const d = []; for (let i = 1; i < T.length; i++) d.push(T[i] - T[i - 1]);
    let w1 = 0, w5 = 0; for (let i = 0; i < d.length; i++) { w1 = Math.max(w1, d[i]); if (i >= 4) w5 = Math.max(w5, d[i] + d[i - 1] + d[i - 2] + d[i - 3] + d[i - 4]); }
    console.log('WALK ' + tag + ' ' + cx + ',' + cz + ' ' + part + ': reads ' + T.length + ', total ' + tot.toFixed(1) + ' ms, worst 32-point stretch ' + w1.toFixed(2) + ' ms, worst 5 in a row (~a row) ' + w5.toFixed(2) + ' ms, maxPts ' + (out && out.maxPts));
    if (w1 > all.stretch) { all.stretch = w1; all.where = tag + ' ' + cx + ',' + cz + ' ' + part; }
    all.row = Math.max(all.row, w5); all.chunk = Math.max(all.chunk, tot);
  }
  console.log('WORST (' + preset + ', real clock, this CPU): 32-point stretch ' + all.stretch.toFixed(2) + ' ms (' + all.where + '), ~row ' + all.row.toFixed(2) + ' ms, a whole chunk part ' + all.chunk.toFixed(1) + ' ms');
  process.exit(0);
})().catch(e => { console.log('PROBE FAIL ' + (e && e.stack || e)); process.exit(1); });
