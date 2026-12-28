#!/usr/bin/env node
// lodslice_ab.js - WS-635 (a)'s PROOF: THE TREES' WALK CUT AT THE LOADING SLICE'S END DEALS WHAT THE WHOLE WALK DEALS
//
//   node tools/perf/lodslice_ab.js [--out f.json]        (both sides, each in its own process)
//   node tools/perf/lodslice_ab.js --side A|B            (one side; prints one JSON line)
//
// The page itself (tools/_page_node.js: dev.html's scripts, the real three on a recording GL, the virtual clock - its
// performance.now() moves 10 us a call, so the slice's cuts fall at the same calls every run), the default plane rolled
// out with the default graphics. A = the default (the walk sliced under app.js's settle, FLYDIY_SLICE), B = ?lodslice=0
// (the whole walk in one call, as before WS-635) &hlodwarmslice=0 (WS-635 (b): the town's links all in the call). At the roll-out, paused, each side reads TREE_LOD.walk() (walks, cuts,
// open) and TREE_LOD.walkSig() (every tree record's partition key, hashed: parked, or each rung's count:hash). PASS: the
// two keys are the same, A's walk is not left open, and A was cut at least once (else nothing was proved).
'use strict';
const path = require('path'), { spawnSync } = require('child_process');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const SIDE = opt('side', null), OUT = opt('out', null);

async function side(name) {
  const { openPage } = require('../_page_node.js');
  const P = await openPage({ quiet: true, query: name === 'B' ? '?lodslice=0&hlodwarmslice=0' : '' });
  const W = P.win;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
  W.document.getElementById('bGo').click();
  await P.until(() => W.BOOT.state === 'gone' && W.BOOT.set === 'rollout', 900000);
  const bP = W.document.getElementById('bPause'); if (bP) bP.click();
  const T = W.TREE_LOD, S = W.FLYDIY_WORLD_SETTLE || null;
  const out = { side: name, walk: T && T.walk ? T.walk() : null, sig: T && T.walkSig ? T.walkSig() : null,
                census: T && T.census ? T.census().inst : null,
                hlodWarm: W.WORLD && W.WORLD.premises && W.WORLD.premises.hlodWarm ? W.WORLD.premises.hlodWarm() : null,
                settle: S ? { n: S.n, ms: S.ms, why: S.why, lodHeld: S.held ? S.held.lod || 0 : 0 } : null };
  console.log('LODSLICE ' + JSON.stringify(out));
  P.close();
  process.exit(0);
}

if (SIDE) side(SIDE).catch(e => { console.log('LODSLICE ' + JSON.stringify({ side: SIDE, error: String(e && e.stack || e) })); process.exit(1); });
else {
  const res = {};
  for (const s of ['A', 'B']) {
    const r = spawnSync(process.execPath, ['--max-old-space-size=4096', __filename, '--side', s], { encoding: 'utf8', maxBuffer: 1 << 26 });
    const line = (r.stdout || '').split('\n').find(l => l.startsWith('LODSLICE '));
    res[s] = line ? JSON.parse(line.slice(9)) : { side: s, error: 'no result line', exit: r.status, tail: (r.stderr || '').slice(-2000) };
    console.log(s + ': ' + JSON.stringify(res[s]));
  }
  const A = res.A, B = res.B, rows = [];
  const row = (ok, txt) => { rows.push((ok ? '  ok   ' : '  FAIL ') + txt); return ok; };
  let pass = !A.error && !B.error;
  if (pass) {
    pass = row(A.sig === B.sig, 'the same trees dealt: sliced ' + A.sig + ' / whole ' + B.sig) & pass;
    pass = row(A.walk && A.walk.on && !A.walk.open, 'the sliced walk is finished at the roll-out (on ' + (A.walk && A.walk.on) + ', open ' + (A.walk && A.walk.open) + ')') & pass;
    pass = row(A.walk && A.walk.cuts > 0, 'the walk was cut under the slice (cuts ' + (A.walk && A.walk.cuts) + ' over ' + (A.walk && A.walk.walks) + ' walks) - else nothing was proved') & pass;
    pass = row(B.walk && !B.walk.on && B.walk.cuts === 0, '?lodslice=0 walks whole (on ' + (B.walk && B.walk.on) + ', cuts ' + (B.walk && B.walk.cuts) + ')') & pass;
    pass = row(A.hlodWarm && A.hlodWarm.left === 0 && B.hlodWarm && !B.hlodWarm.on && B.hlodWarm.cut === 0, 'the town\'s links: none left at the roll-out (A cut ' + (A.hlodWarm && A.hlodWarm.cut) + ', left ' + (A.hlodWarm && A.hlodWarm.left) + '; B on ' + (B.hlodWarm && B.hlodWarm.on) + ')') & pass;
    row(true, 'census (instances by rung) A ' + JSON.stringify(A.census) + ' / B ' + JSON.stringify(B.census) + '; settle A ' + JSON.stringify(A.settle) + ' / B ' + JSON.stringify(B.settle));
  } else rows.push('  FAIL a side did not finish: ' + (A.error || B.error));
  console.log(rows.join('\n'));
  console.log('LODSLICE AB: ' + (pass ? 'PASS' : 'FAIL'));
  if (OUT) require('fs').writeFileSync(OUT, JSON.stringify({ res, rows, pass: !!pass }, null, 1));
  process.exit(pass ? 0 : 1);
}
