// _ring_ab.js (Perf Lead 24 Dec, RINGPROBE): the roll-out's world steps (world, town, parking, ring, settle, upload) of ONE trip, page in node.
//   node tools/_ring_ab.js [query]      e.g.  'gfx=laptop'  or  'gfx=laptop&ringbud=150'   (a probe, not a gate: run on a cloud worker)
// Prints one JSON line: the steps' ms after the press, window.__RING (ticks, ms, max: only on the probe branch), TREE_FILL.stat() if any, wall s.
const path = require('path');
const Q = process.argv[2] || 'gfx=laptop';
(async () => {
  const { openPage } = require('./_page_node.js');
  const t0 = Date.now();
  const P = await openPage({ quiet: true, storage: {}, query: Q }); const W = P.win;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 900000);
  const tG = Date.now(), nLog = (W.BOOT.log || []).length;
  W.document.getElementById('bGo').click();
  const tripDone = () => { const T = W.FLYDIY_TRIPS; const t = T && T[T.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); };
  await P.until(() => W.FLYDIY_TRIPS ? tripDone() : (W.BOOT.state === 'gone' && W.BOOT.set === 'rollout'), 1800000);
  const tW = Date.now();
  const L = (W.BOOT.log || []).slice(nLog), steps = {}; let last = null, lt = 0;
  for (const e of L) { if (e.k === 'step') { if (last) steps[last] = (steps[last] || 0) + (e.t - lt); last = e.id; lt = e.t; } else if ((e.k === 'gone' || e.k === 'done') && last) { steps[last] = (steps[last] || 0) + (e.t - lt); last = null; } }
  let fill = null; try { fill = W.TREE_FILL && W.TREE_FILL.stat ? JSON.parse(JSON.stringify(W.TREE_FILL.stat())) : null; } catch (e) { fill = String(e); }
  const kinds = [...new Set(L.map(e => e.k))];
  process.stdout.write(JSON.stringify({ q: Q, garageS: (tG - t0) / 1000, worldS: (tW - tG) / 1000, steps, ring: W.__RING || null, fill, kinds }) + '\n');
  process.exit(0);
})().catch(e => { console.error(e && e.stack || e); process.exit(1); });
