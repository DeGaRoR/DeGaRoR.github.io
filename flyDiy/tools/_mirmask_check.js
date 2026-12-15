#!/usr/bin/env node
// GATE MIRMASK (PERF-LEAD 15 Dec 2026, A0: "its gate row must count draws in the REAL page's mirror capture, not on the stand-in lake").
// water.js MIR-MASK over the lake by HOME: the page itself in node (tools/_page_node.js), the Cessna, Gamer, the town on, paused 40 m
// over the water. The capture's own render is counted (renderer.info after it), the mask off and on by turns, one capture forced each:
//   1 the capture draws at least 15 % less with the mask on (891 -> 639 the day it was written), the same each time;
//   2 everything hidden for the capture is shown again after it;
//   3 nothing of the terrain, runways, aircraft, lots, cover, grass or water is ever in the mask's list (the user's 20 Oct rule).
//   node tools/_mirmask_check.js  -> "GATE MIRMASK: PASS|FAIL"
// (A log's MEDIAN frame cannot judge this: the mirror captures one frame in four - 15 Dec, read as "the mask does nothing")
'use strict';
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..'), { openPage } = require('./_page_node.js');
(async () => {
  let R = null, big = null, shot = null, bad = 0; const row = (ok, s) => { if (!ok) bad++; console.log('  ' + (ok ? 'ok    ' : 'FAIL  ') + s); };
  console.log("GATE MIRMASK - the water's capture without the small far things (the page in node, the lake by HOME)");
  const storage = { 'flydiy.wip': fs.readFileSync(path.join(ROOT, 'builds/cessna172r_2026-11-08.json'), 'utf8') };
  const P = await openPage({ quiet: true, storage, query: '', hooks: {
    afterScript(n, P) { if (n === 'src/viewer/gfx_settings.js') P.win.GFX.set('preset', 'gamer'); },
    beforeScript(n, P) { if (n !== 'src/viewer/app.js') return;
      Object.defineProperty(P.win, 'FLYDIY_RENDERER', { configurable: true, get: () => R, set: v => { R = v; if (!v || v.__m) return; v.__m = 1; const r0 = v.render;
        v.render = function (a, b) { if (a && a.children && a.children.length > 20) big = a; const M = P.win.WATER && P.win.WATER.mirror, cap = M && M.capturing && a === big, hid = cap ? (M.maskList || []).filter(o => !o.visible).length : 0, r = r0.call(this, a, b);
          if (cap) shot = { draws: R.info.render.calls, masked: M.masked, hid }; return r; }; } }); } } });
  const W = P.win; await P.until(() => W.BOOT && W.BOOT.state === 'gone', 900000); W.document.getElementById('bGo').click();
  await P.until(() => { const T = W.FLYDIY_TRIPS, t = T && T[T.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); }, 900000);
  const b = W.document.getElementById('bPause'); if (b) b.click(); await P.frames(600);
  const FP = W.FLIGHT_PROBE, w = FP.world(), x = 974, z = -3165, M = W.WATER.mirror;
  await FP.place({ at: [x, Math.max(w.waterH(x, z), w.terrainH(x, z)) + 40, z], zeroV: true }); await P.frames(600);
  const vis = () => { const L = []; big.traverse(o => { if (o.isMesh && o.visible) L.push(o); }); return new Set(L); }, N = [], lost = [];
  for (const on of [false, true, true, false]) { M.mask = on; shot = null; const a = vis(); for (let i = 0; i < 60 && !shot; i++) { M.last = null; await P.frames(1); } N.push(shot ? shot.draws : NaN);
    const L = new Set(M.maskList || []), c = vis(); let n = 0; for (const o of a) if (L.has(o) && !c.has(o)) n++; lost.push(n); console.log('  the mask ' + (on ? 'on ' : 'off') + ': the capture draws ' + (shot && shot.draws) + ', ' + (shot && shot.hid) + ' of its list hidden during it'); }
  const off = Math.min(N[0], N[3]), on = Math.max(N[1], N[2]);
  row(N.every(Number.isFinite) && on < 0.85 * off, 'the real capture draws less with the mask on: ' + off + ' -> ' + on + ' (' + Math.round(100 - 100 * on / off) + ' %)');
  row(lost.every(n => n <= 5), 'shown again after the capture (its list, still hidden after each turn, the streams\' own changes aside): ' + lost.join(' / '));
  const OW = W.PROGRAMS.ownersOf, wrong = {}; for (const o of M.maskList || []) { const m = Array.isArray(o.material) ? o.material[0] : o.material, k = (OW(m) || [])[0] || '?'; if (/^(terrain|pavement|aircraft|cover|water|town \/ lots|forest \/ (tree|grass|floor))/.test(k)) wrong[k] = (wrong[k] || 0) + 1; }
  row((M.maskList || []).length > 500 && !Object.keys(wrong).length, 'its list (' + (M.maskList || []).length + ' meshes) holds no terrain, runway, aircraft, lot, cover, grass or water ' + JSON.stringify(wrong));
  M.mask = true;
  console.log('GATE MIRMASK: ' + (bad ? 'FAIL' : 'PASS')); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('GATE MIRMASK: FAIL ' + (e && e.stack || e)); process.exit(1); });
