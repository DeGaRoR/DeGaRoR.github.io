#!/usr/bin/env node
// lifemast_ab.js - WS-640's PROOF: THE MASTS' SPOT SEARCH, CHEAPEST TEST FIRST AND THE RECORD BY CELL, PLACES THE SAME LIFE
//
//   node tools/perf/lifemast_ab.js [--out f.json] [--stands 3]   (A and B at once, each in its own process)
//   node tools/perf/lifemast_ab.js --side A|B
//
// The page itself (tools/_page_node.js), ?town=1 (the most plots and zones: the search's worst case), rolled out and paused,
// the town's geometry finished; then `stands` full stands of the scenery life (life.dirty(), frames until stats.stands moves),
// each timed with node's own clock around the frames it took (the page's clock is virtual).
//   A = the default (WS-640)   B = ?lifemast=0 (the search as before)
// mastIndexCheck (A0): spots on the 64 m cells' edges and 40 m round every built point, the index against the scan - 0 mismatches.
// PASS: the same masts (positions, heights, kinds - hashed) and the same items by category, on every stand; A's stand time
// is printed beside B's.
'use strict';
const { spawn } = require('child_process');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const SIDE = opt('side', null), OUT = opt('out', null), STANDS = +opt('stands', 3);

async function side(name) {
  const { openPage } = require('../_page_node.js');
  const P = await openPage({ quiet: true, query: '?town=1' + (name === 'B' ? '&lifemast=0' : '') });
  const W = P.win;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
  W.document.getElementById('bGo').click();
  await P.until(() => W.BOOT.state === 'gone' && W.BOOT.set === 'rollout', 900000);
  const bP = W.document.getElementById('bPause'); if (bP) bP.click();
  if (W.WORLD.townGeoFinish) W.WORLD.townGeoFinish();
  const L = W.WORLD.premises.life;
  await P.until(() => L.stats.stands > 0, 600000);
  const runs = [];
  for (let s = 0; s < STANDS; s++) {
    const n0 = L.stats.stands; L.dirty();
    const t0 = process.hrtime.bigint();
    await P.until(() => L.stats.stands > n0, 600000);
    const ms = Number(process.hrtime.bigint() - t0) / 1e6;
    const M = L.masts().map(m => [Math.round(m.x * 1000), Math.round(m.z * 1000), Math.round(m.h * 1000), m.kind].join(',')).join('|');
    let h = 2166136261; for (let i = 0; i < M.length; i++) h = Math.imul(h ^ M.charCodeAt(i), 16777619);
    runs.push({ ms: +ms.toFixed(1), masts: L.masts().length, sig: (h >>> 0).toString(16), items: L.stats.items, byCat: Object.assign({}, L.stats.byCat), placeMs: L.stats.placeMs });
  }
  const idx = name === 'A' && L.mastIndexCheck ? L.mastIndexCheck() : null;
  console.log('LIFEMAST ' + JSON.stringify({ side: name, runs, idx }));
  P.close(); process.exit(0);
}

const run = sd => new Promise(done => {
  const c = spawn(process.execPath, ['--max-old-space-size=6144', __filename, '--side', sd, '--stands', String(STANDS)], { stdio: ['ignore', 'pipe', 'pipe'] });
  let so = '', se = ''; c.stdout.on('data', d => so += d); c.stderr.on('data', d => { se += d; if (se.length > 200000) se = se.slice(-100000); });
  c.on('close', code => { const l = so.split('\n').find(x => x.startsWith('LIFEMAST ')); done(l ? JSON.parse(l.slice(9)) : { side: sd, error: 'no line (exit ' + code + ')', tail: se.slice(-2000) }); });
});

if (SIDE) side(SIDE).catch(e => { console.log('LIFEMAST ' + JSON.stringify({ side: SIDE, error: String(e && e.stack || e) })); process.exit(1); });
else (async () => {
  const [A, B] = await Promise.all([run('A'), run('B')]);
  console.log('A: ' + JSON.stringify(A)); console.log('B: ' + JSON.stringify(B));
  const rows = [], row = (ok, t) => { rows.push((ok ? '  ok   ' : '  FAIL ') + t); return !!ok; };
  let pass = !A.error && !B.error;
  if (pass) {
    for (let s = 0; s < STANDS; s++) { const a = A.runs[s], b = B.runs[s];
      pass = row(a.sig === b.sig && a.masts === b.masts && a.items === b.items && JSON.stringify(a.byCat) === JSON.stringify(b.byCat),
        'stand ' + (s + 1) + ': the same masts (' + a.masts + ', ' + a.sig + ' / ' + b.sig + ') and items (' + a.items + ' / ' + b.items + ')') && pass; }
    const I = A.idx || {};
    pass = row(I.spots > 0 && I.edgeSpots > 0 && I.mismatches === 0, 'the 64 m index against the scan (A0): ' + I.spots + ' spots (' + I.edgeSpots + ' on cell edges, the rest 40 m round every plot, item and object; a plot of any size is its centroid) over ' + I.built + ' built points in ' + I.cells + ' cells - mismatches ' + I.mismatches) && pass;
    const med = r => r.map(x => x.ms).sort((p, q) => p - q)[Math.floor(r.length / 2)];
    row(true, 'a full stand, median of ' + STANDS + ' (node, wall): A ' + med(A.runs) + ' ms / B ' + med(B.runs) + ' ms');
  } else rows.push('  FAIL a run did not finish: ' + (A.error || B.error) + ' ' + (A.tail || B.tail || ''));
  console.log(rows.join('\n'));
  console.log('LIFEMAST AB: ' + (pass ? 'PASS' : 'FAIL'));
  if (OUT) require('fs').writeFileSync(OUT, JSON.stringify({ A, B, rows, pass }, null, 1));
  process.exit(pass ? 0 : 1);
})();
