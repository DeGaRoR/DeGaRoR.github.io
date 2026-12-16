// A ONE-OFF PROBE, never to land: does a crack in the PC-6's windscreen vanish in the live game?
// node --max-old-space-size=6144 tools/_pc6glass_probe.js <idle|drop4|drop8|crash> [card]
//   idle   a test crack (FLYDIY_GLASS_TEST) on the standing aeroplane, as GATE CABINFAR C5 puts it, then 180 frames
//   drop4  a hard landing: 25 m/s forward, 4 m/s down; drop8 the same at 8 m/s; crash: into a tree at 30 m/s
// Prints one line at every frame where the cracks or the damage record changed, then the verdict.
'use strict';
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
const how = process.argv[2] || 'idle', card = process.argv[3] || 'builds/candidates/pc6_drafting_2026-11-11.json';
(async () => {
  const { openPage } = require('./_page_node.js');
  const P = await openPage({ quiet: true, storage: { 'flydiy.wip': fs.readFileSync(path.join(ROOT, card), 'utf8') }, query: 'simw=0&damage=1' }), W = P.win;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
  W.document.getElementById('bGo').click();
  await P.until(() => { const t = W.FLYDIY_TRIPS && W.FLYDIY_TRIPS[W.FLYDIY_TRIPS.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); }, 900000);
  const U = W.AEROSKIN.aeroSharedU(W.THREE), FP = W.FLIGHT_PROBE, sim = FP.sim(), world = FP.world();
  const rec = () => { const D = W.FLYDIY_DMG_STATE(); return D ? D.br.length + ' broken, yields:dents ' + D.sS : 'no record'; };
  const low = () => { let y = Infinity; for (let i = 1; i < sim.p.length; i += 3) y = Math.min(y, sim.p[i]); return y; };
  let f = 0, last = null, top = 0, dropped = [], lines = 0, first = -1;
  const look = () => { const n = U.uCrackN.value, r = rec(), real = W.FLYDIY_GLASS ? W.FLYDIY_GLASS.marks.length : 0, k = n + '|' + r;
    if (last === null || k !== last.k) { if (lines++ < 60 || (last && n !== last.n)) console.log('frame ' + f + ' t ' + sim.t.toFixed(2) + ' cracks drawn ' + n + ' (the game\'s own ' + real + '), ' + r); if (last && n < last.n) dropped.push(f + ': ' + last.n + ' -> ' + n + ' as the record went ' + last.r + ' -> ' + r); last = { k, n, r }; }
    if (n > 0 && first < 0) first = f; top = Math.max(top, n); };
  const go = async n => { for (let i = 0; i < n; i++) { await P.frames(1); f++; look(); } };
  const place = async o => { let ok = false; FP.place(o).then(() => { ok = true; }); await P.until(() => ok, 120000); };
  console.log('== ' + how + ' ' + card); look();
  if (how === 'idle') { await go(70); console.log('the test crack goes on at frame ' + f + ': ' + JSON.stringify(W.FLYDIY_GLASS_TEST(1))); look(); await go(180); }
  else {
    FP.setManual(true); sim.ctl.thr = 0; await go(70);
    const [xA] = sim.axes(), hl = Math.hypot(xA[0], xA[2]), fx = -xA[0] / hl, fz = -xA[2] / hl, c = sim.cgPos(), g = world.terrainH(c[0], c[2]), v = how === 'crash' ? 30 : 25, up = how === 'crash' ? 4 : 0.5, dn = how === 'drop4' ? -4 : how === 'drop8' ? -8 : 0;
    await place({ at: [c[0], g + up + c[1] - low(), c[2]], zeroV: true, dv: [v * fx, dn, v * fz] });
    if (how === 'crash') { const a = sim.cgPos(), tx = a[0] + fx * 40, tz = a[2] + fz * 40, gt = world.terrainH(tx, tz); world.treeHits.set('fill:pc6glass', [tx, tz, gt, 0.3, gt + 10]); }
    for (let i = 0; i < 600 && first < 0; i++) await go(1);
    console.log(first < 0 ? 'no crack within 600 frames' : 'first crack at frame ' + first + '; 600 frames more'); if (first >= 0) await go(600);
  }
  console.log('flight over: ' + FP.over() + '; page errors other than bakes: ' + (P.errors || []).map(String).filter(e => !/impostor/.test(e)).length);
  console.log('PROBE ' + how + ': most cracks ' + top + ', at the end ' + U.uCrackN.value + ', ' + (dropped.length ? 'VANISHED ' + dropped.join(' ; ') : 'none vanished'));
  process.exit(0);
})().catch(e => { console.log('PROBE ' + how + ': threw ' + (e && e.stack || e)); process.exit(1); });
