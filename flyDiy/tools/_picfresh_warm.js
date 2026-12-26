#!/usr/bin/env node
// _picfresh_warm.js (b08 test copy only, never in the ready): A0 26 Dec, "say how many requests a warm start makes before and
// after". One soft-GL page (page_rig soft), loaded three times in the same profile: load 1 registers the worker, load 2 runs
// under it and fills its cache, load 3 = THE WARM START. Records load 3's media asks (the page's resource entries), then the
// Fleet's ALL PLANES opened on it and the asks that adds. Replay both through the old and the new sw.js with
// _picfresh_check.js --replay (each URL already cached): the network requests and the ones the page waits on.
//   node tools/_picfresh_warm.js --out <dir>   -> <dir>/warm.json, <dir>/fleet.json, <dir>/warm_meta.json
'use strict';
const fs = require('fs'), path = require('path');
const argv = process.argv.slice(2);
const OUT = path.resolve(argv[argv.indexOf('--out') + 1] || 'out/warm');
fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ASKS = "JSON.stringify(performance.getEntriesByType('resource').map(e => new URL(e.name, location.href).pathname).filter(p => p.indexOf('/media/') >= 0))";
(async () => {
  const rig = await require('./page_rig.js').start({ soft: true, needGpu: false, cap: 3000, boot: 1300, size: '1280x800' });
  const meta = { boots: [rig.bootS] };
  const reload = async () => {
    const t0 = Date.now();
    try { await rig.ev('setTimeout(() => location.reload(), 50), 1', 10000); } catch (e) {}
    await sleep(3000);
    let bs = null;
    while ((Date.now() - t0) / 1000 < 1300) {
      try { bs = await rig.ev("window.BOOT ? BOOT.state : 'loading'", 10000); } catch (e) { bs = 'navigating'; }
      if (bs === 'gone') break;
      await sleep(1000);
    }
    meta.boots.push(Math.round((Date.now() - t0) / 1000));
    if (bs !== 'gone') throw new Error('no boot after a reload (' + bs + ')');
  };
  try {
    await sleep(20000);
    await reload(); await sleep(20000);
    await reload(); await sleep(20000);
    meta.controlled = await rig.ev('!!(navigator.serviceWorker && navigator.serviceWorker.controller)', 10000);
    const warm = JSON.parse(await rig.ev(ASKS, 10000));
    fs.writeFileSync(path.join(OUT, 'warm.json'), JSON.stringify(warm, null, 1));
    meta.fleetOpened = await rig.ev("!!(window.FLEET_SCREEN && FLEET_SCREEN.open({ tab: 'all' }))", 10000);
    await sleep(15000);
    const all = JSON.parse(await rig.ev(ASKS, 10000));
    const fleet = all.slice(warm.length);
    fs.writeFileSync(path.join(OUT, 'fleet.json'), JSON.stringify(fleet, null, 1));
    meta.tiles = await rig.ev("(() => { const t = [...document.querySelectorAll('.flTile .flPic')]; return { tiles: t.length, img: t.filter(e => e.querySelector('img')).length, glyph: t.filter(e => e.querySelector('.flGlyph')).length }; })()", 10000);
    meta.warmAsks = warm.length; meta.fleetAsks = fleet.length;
    fs.writeFileSync(path.join(OUT, 'warm_meta.json'), JSON.stringify(meta, null, 1));
    console.log('PICFRESH WARM ' + JSON.stringify(meta));
  } catch (e) { console.log('PICFRESH WARM FAIL ' + (e && e.stack || e)); process.exitCode = 1; }
  await rig.close();
})();
