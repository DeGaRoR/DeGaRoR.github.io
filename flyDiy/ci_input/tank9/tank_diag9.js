#!/usr/bin/env node
// tank_diag9.js (ci input tank-diag-9, WS-752, not for merging; read only): WHICH INPUT OF THE NOSE FIT MOVES BETWEEN TWO
// BUILDS on an old tank card (GATE SAMEBITS BUILT red on list:11 camel and list:95 pc6 skis, tank-diag-8: the floor the same,
// the tank a step apart). The tree's _cage_energy.js publishes, for every nose fit, the hash of each key part (BODY_SIG, the
// surfaces' signature, S.n, the crew's, CREW_PTS.n, gap, room, kind, vesselKey), each signature's segments, the inverse it
// measured through, and whether the cache answered. Boot, then FIVE plain builds (CAGE_UI.build, the gate's), after each:
// the fits since the last read, the nose vessel (lv, dims), the floor, CAGE_ENERGY.last().inv.
//   node --max-old-space-size=6144 tank_diag9.js <card.json> <tag>   -> RES lines
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = process.cwd();
(async () => {
  const { openPage } = require(path.join(ROOT, 'tools', '_page_node.js'));
  const res = (k, v) => console.log('RES ' + k + ' ' + JSON.stringify(v));
  const file = process.argv[2], tag = process.argv[3] || '';
  let P = null;
  try {
    const txt = fs.readFileSync(file, 'utf8');
    console.log('== CARD ' + tag + ' ' + file);
    P = await openPage({ quiet: true, storage: { 'flydiy.wip': txt }, query: 'fleet=0' });
    const W = P.win, run = c => vm.runInContext(c, P.ctx), wait = ms => P.until(() => false, ms);
    await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
    await P.until(() => !!W.CAGE_UI, 60000);
    await wait(14000);
    const read = tag2 => {
      const r = JSON.parse(run('JSON.stringify((() => { const K = window.__NOSEKEY || []; window.__NOSEKEY = []; const G = window.CAGE_GEAR, E = window.CAGE_ENERGY, L = E && E.last ? E.last() : null; ' +
        'let ves = null; try { const t = E.toSpec ? E.toSpec() : null; ves = t && t.vessels ? t.vessels.filter(x => x.bay === "nose").map(x => ({ lv: x.lv, along: x.along, dims: x.dims, capacity: x.capacity })) : null; } catch (e) { ves = String(e); } ' +
        'return { fits: K, ves, pitch: G ? G.pitch : null, gy: G ? G.gy : null, inv: L && L.inv ? Array.from(L.inv.elements).map(x => +x.toFixed(9)) : null, nose: window.TANK_NOSE_STAT || null }; })())'));
      res(tag2 + '.state', { ves: r.ves, pitch: r.pitch, gy: r.gy, inv: r.inv, nose: r.nose });
      r.fits.forEach((f, i) => res(tag2 + '.fit' + i, f));
      return r;
    };
    let prev = read('boot');
    for (let b = 1; b <= 5; b++) {
      run('window.CAGE_UI.build()'); await wait(8000);
      const cur = read('b' + b);
      // which parts / segments moved against the previous build's LAST fit
      const pl = prev.fits.length ? prev.fits[prev.fits.length - 1] : null, cl = cur.fits.length ? cur.fits[cur.fits.length - 1] : null;
      if (pl && cl) {
        const parts = pl.parts.map((h, i) => h === cl.parts[i] ? null : i).filter(x => x !== null);
        const sMoved = cl.sSeg.map((h, i) => h === pl.sSeg[i] ? null : i).filter(x => x !== null);
        const cMoved = cl.cSeg.map((h, i) => h === pl.cSeg[i] ? null : i).filter(x => x !== null);
        res('b' + b + '.moved', { parts, sSegN: [pl.sSeg.length, cl.sSeg.length], sMoved: sMoved.slice(0, 40), cSegN: [pl.cSeg.length, cl.cSeg.length], cMoved: cMoved.slice(0, 40) });
      } else res('b' + b + '.moved', { note: 'a side without a fit', prevFits: prev.fits.length, curFits: cur.fits.length });
      if (cur.fits.length) prev = cur;
    }
  } catch (e) { console.log('  THREW: ' + String(e && e.stack || e).split('\n').slice(0, 4).join(' | ')); process.exitCode = 1; }
  try { if (P) P.close(); } catch (e) {}
  console.log('DIAG-END');
  process.exit(process.exitCode || 0);
})();
