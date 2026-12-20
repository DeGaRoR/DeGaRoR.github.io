#!/usr/bin/env node
// sweep_smoke.js - a dry run of src/viewer/ab_sweep.js on the software browser: does every window open and close, does it end in 'done' without an error.
// No milliseconds are read from it.   node tools/perf/sweep_smoke.js <out dir> <query> [cap s]
'use strict';
const fs = require('fs'), path = require('path'), [, , OUT, Q, CAP] = process.argv, sleep = ms => new Promise(r => setTimeout(r, ms)); fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const rig = await require('../page_rig.js').start({ cap: +CAP || 7200, boot: 2400, q: 'absweep=ladder&treepace=0&pace=1&' + Q, size: '640x360', page: 'index.html', soft: true, needGpu: false, name: 'sweep_smoke' });
  let code = 1;
  try {
    await rig.fly({ coverMs: 1500000 }); console.log('flying');
    const put = await rig.J("(() => { if ([...document.scripts].some(s => /ab_sweep/.test(s.src))) return 'by the page'; const s = document.createElement('script'); s.src = 'src/viewer/ab_sweep.js?t=' + Date.now(); document.body.appendChild(s); return 'by the rig'; })()"); console.log('the sweep loaded', put);
    let n = 0; const t0 = Date.now();
    for (;;) {
      const L = await rig.J("FLIGHT_REC.rec.events.filter(e => e[1] === 'absweep').map(e => e[3])"); for (const s of L.slice(n)) console.log(((Date.now() - t0) / 1000).toFixed(0) + ' s', s.slice(0, 420)); n = L.length;
      const d = L.map(s => { try { return JSON.parse(s); } catch (e) { return {}; } }).find(e => e.phase === 'done'); if (d) { code = /^error/.test(d.cond) ? 1 : 0; console.log('DONE', d.cond); break; } await sleep(4000); }
    fs.writeFileSync(path.join(OUT, 'log.flightlog.json'), (await rig.J("FLIGHT_REC.rec.logParts().join('')")) || ''); console.log('page errors', JSON.stringify(rig.errors || []).slice(0, 1500));
  } catch (e) { console.log('FAILED', e && e.stack); }
  await rig.close(); process.exit(code);
})();
