#!/usr/bin/env node
// _probe_walkcost.js - a debugging probe (TREE-ROWS, A0 21 Dec), never a gate: what one point of the forest fill's walk costs, on a
// REAL clock, by stride. The page in node (tools/_page_node.js, a preset, Jolene rolled out); for twelve chunks round HOME and eight far
// ones, both parts, TREE_FILL.walkTest in pieces with o.clock = process.hrtime that also records the point (gz, gx) of each read, and a
// deadline never reached (o.budget 1e9): the walk's own adaptive stride sizes its reads to ~FILL.strideMs on this CPU, so on dear ground
// a stride is a few points. Per stride: k points, dt ms, c = dt / k. Prints per part the worst single-point stride (a SPIKE: one point,
// no stride bounds it) and the worst SUSTAINED cost (strides of 4+ points), then over all parts: spikes, the sustained c's 50/90/99th
// and worst, and strideMax = floor((2 - strideMs) / worst sustained c) - the largest that keeps a jump within one stride <= 2 ms.
// Usage: node --max-old-space-size=6144 tools/_probe_walkcost.js [preset]   (default laptop)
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
  const TF = W.TREE_FILL, CH = 1024, NG = 160;
  const hx = -152, hz = 618, c0x = Math.floor(hx / CH), c0z = Math.floor(hz / CH);
  const L = [];
  for (let dz = -1; dz <= 1; dz++) for (let dx = -2; dx <= 1; dx++) L.push([c0x + dx, c0z + dz, 'near']);
  for (const [dx, dz] of [[6, 0], [-6, 0], [0, 6], [0, -6], [9, 9], [-9, 9], [9, -9], [-9, -9]]) L.push([c0x + dx, c0z + dz, 'far']);
  // GC APART (v2): the clock is perf_hooks' performance.now, and every garbage collection's [start, end] on it is kept (a PerformanceObserver);
  // a stride that overlaps one is a GC stride, counted apart - the walk's own cost is the rest
  const PH = require('perf_hooks'), hr = () => PH.performance.now(), GCS = [];
  const obs = new PH.PerformanceObserver(l => { for (const e of l.getEntries()) GCS.push([e.startTime, e.startTime + e.duration, e.duration]); }); obs.observe({ entryTypes: ['gc'] });
  const gcIn = (a, b) => { let d = 0; for (const g of GCS) if (g[1] > a && g[0] < b) d += g[2]; return d; };
  const gcStr = []; let gcN = 0;
  const spikes = [], sus = [], q = (a, p) => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[Math.min(b.length - 1, Math.floor(p * b.length))] : 0; };
  let SD = null;
  for (const [cx, cz, tag] of L) for (const part of ['base', 'fill']) {
    const R = []; const clock = (gz, gx) => { const t = hr(); R.push([gz * NG + gx, t]); return t; };
    const t0 = hr(); const out = TF.walkTest(cx, cz, part, { pieces: true, clock, budget: 1e9 }); const tot = hr() - t0; SD = out.stride || SD;
    await new Promise(res => setTimeout(res, 50));   // (the GC entries are delivered after the walk)
    let w1 = 0, w1at = '', ws = 0, wsk = 0; const cs = [];
    for (let i = 1; i < R.length; i++) { const k = R[i][0] - R[i - 1][0], dt = R[i][1] - R[i - 1][1]; if (k <= 0) continue;   // (k <= 0: a new step's start read)
      const gd = gcIn(R[i - 1][1], R[i][1]); if (gd > 0) { gcN++; gcStr.push([dt, gd, k, tag + ' ' + cx + ',' + cz + ' ' + part]); continue; }
      if (k === 1 && dt > w1) { w1 = dt; w1at = (R[i - 1][0] / NG | 0) + ',' + (R[i - 1][0] % NG); }
      if (k >= 4) { const c = dt / k; cs.push(c); sus.push(c); if (c > ws) { ws = c; wsk = k; } } }
    if (w1 > 0) spikes.push([w1, tag + ' ' + cx + ',' + cz + ' ' + part + ' at ' + w1at]);
    console.log('COST ' + tag + ' ' + cx + ',' + cz + ' ' + part + ': reads ' + R.length + ', total ' + tot.toFixed(1) + ' ms, worst one-point stride ' + w1.toFixed(2) + ' ms (' + w1at + '), sustained (4+ points) c 50th ' + q(cs, 0.5).toFixed(4) + ' / 99th ' + q(cs, 0.99).toFixed(4) + ' / worst ' + ws.toFixed(4) + ' ms a point (over ' + wsk + ')');
  }
  spikes.sort((a, b) => b[0] - a[0]); gcStr.sort((a, b) => b[0] - a[0]);
  console.log('GC STRIDES (a collection inside, left out of the rest): ' + gcN + ', worst 6: ' + gcStr.slice(0, 6).map(g => g[0].toFixed(2) + ' ms (GC ' + g[1].toFixed(2) + ', ' + g[2] + ' points) ' + g[3]).join(' | ') + '; GCs during the whole run ' + GCS.length + ', longest ' + (GCS.length ? Math.max(...GCS.map(g => g[2])).toFixed(1) : 0) + ' ms');
  const worst = sus.length ? Math.max(...sus) : 0, sMs = SD ? SD[0] : 0.75;
  console.log('SPIKES (one point, worst 6): ' + spikes.slice(0, 6).map(s => s[0].toFixed(2) + ' ms ' + s[1]).join(' | '));
  console.log('SUSTAINED c (ms a point, strides of 4+ points, ' + sus.length + '): 50th ' + q(sus, 0.5).toFixed(4) + ', 90th ' + q(sus, 0.9).toFixed(4) + ', 99th ' + q(sus, 0.99).toFixed(4) + ', worst ' + worst.toFixed(4));
  console.log('STRIDEMAX (' + preset + ', this CPU, strideMs ' + sMs + '): floor((2 - ' + sMs + ') / worst) = ' + (worst > 0 ? Math.floor((2 - sMs) / worst) : 'inf') + '; by the 99th: ' + (q(sus, 0.99) > 0 ? Math.floor((2 - sMs) / q(sus, 0.99)) : 'inf'));
  process.exit(0);
})().catch(e => { console.log('PROBE FAIL ' + (e && e.stack || e)); process.exit(1); });
