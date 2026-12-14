#!/usr/bin/env node
// _foldlazy_probe.js - WS-337 (* Planes, Perf Lead via A0 14 Dec): THE SHADOW FOLD WAITS WHILE THE SHADOWS ROW IS OFF.
// The page in node (tools/_page_node.js: dev.html's scripts, the recording GL, the virtual clock - no browser), the stock
// aeroplane rolled out on a preset, then:
//   - shadows 'off' (laptop / potato): no craftShadowFold mesh, window.FLYDIY_SHADOW_FOLD.waiting; the row set to 'near'
//     (GFX.set, the graphics screen's own call) builds it within a few frames;
//   - shadows on (gamer, ...): built at the roll-out, as before WS-337.
//   node tools/_foldlazy_probe.js [--gfx laptop|potato|retro|gamer] [--q simw=0]
// Prints one PASS / FAIL line per check and exits 1 on any FAIL.
'use strict';
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const GFX = opt('gfx', 'laptop');
let bad = 0;
const ok = (c, what, info) => { console.log((c ? 'PASS ' : 'FAIL ') + what + (info ? ' - ' + info : '')); if (!c) bad++; };
(async () => {
  const { openPage } = require('./_page_node.js');
  const P = await openPage({ quiet: true, storage: {}, query: opt('q', 'simw=0') + '&gfx=' + GFX });
  const W = P.win;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
  W.document.getElementById('bGo').click();
  const tripDone = () => { const T = W.FLYDIY_TRIPS; const t = T && T[T.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); };
  await P.until(() => W.FLYDIY_TRIPS ? tripDone() : (W.BOOT.state === 'gone' && W.BOOT.set === 'rollout'), 900000);
  await P.frames(30);
  const folds = () => { let n = 0, v = 0; const sc = W.WORLD && W.WORLD.scene;
    const walk = o => { if (o.userData && o.userData.shadowFoldMesh) { n++; v += o.geometry.attributes.position.count; } (o.children || []).forEach(walk); };
    if (sc) walk(sc); return { n, v, info: JSON.stringify(W.FLYDIY_SHADOW_FOLD || null) }; };
  const g = W.GFX.get();
  console.log('graphics: preset ' + g.preset + ', shadows ' + g.shadows);
  const a = folds();
  if (g.shadows === 'off') {
    ok(a.n === 0, 'shadows off: no fold built at the roll-out', a.n + ' fold meshes; ' + a.info);
    ok(!!(W.FLYDIY_SHADOW_FOLD && W.FLYDIY_SHADOW_FOLD.waiting), 'shadows off: the fold waits', a.info);
    W.GFX.set('shadows', 'near');
    await P.frames(10);
    const b = folds();
    ok(b.n > 0 && b.v > 0, 'shadows turned on: the fold built', b.n + ' fold meshes, ' + b.v + ' verts; ' + b.info);
  } else {
    ok(a.n > 0 && a.v > 0, 'shadows ' + g.shadows + ': the fold built at the roll-out', a.n + ' fold meshes, ' + a.v + ' verts; ' + a.info);
  }
  console.log(bad ? 'FOLDLAZY: ' + bad + ' FAIL' : 'FOLDLAZY: all PASS');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL thrown: ' + (e && e.stack || e)); process.exit(1); });
