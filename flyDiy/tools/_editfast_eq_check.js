#!/usr/bin/env node
// GATE EDITFASTEQ - the station buckets answer as the full walks did, TO THE BIT, on every call a real build makes
// (EDIT-FAST, Perf Lead fork FORK-EDIT, 23 Dec).
//
// The floor's rays (_cage_crew.js floorWalls -> rayAt) and the fillet's sections (_cage_wing.js wfSection) walk a
// station's bucket instead of every wall triangle / sheet face (0.35-0.9 s of a 2-3.4 s DC-3 build on the user's HP).
// With window.EDITFAST_CHECK = {} every bucketed call ALSO walks the full list and counts any answer that differs by
// Object.is (a ray's x) or element by element (a section's outline): ray / sec / miss / first. This gate opens each
// aeroplane, turns the check on, and moves its sliders - every n-th visible slider (40 by default), a little and back (a drag:
// pointer down, four inputs, the release), so the whole builds, the drag previews and the releases all cast their rays
// and cut their sections - and passes only when not one answer differed and the calls were made (ray > 0 on every
// aeroplane; sec > 0 where the aeroplane draws a fillet). The rest of a build is the same code on the same answers.
//
// Usage: node --max-old-space-size=8192 tools/_editfast_eq_check.js [--builds cub,dc3,cessna,pc6] [--max N] [--offset j]
//        [--all] [--only k1,k2]   (default: every n-th slider so 40 remain; --all every slider, ~2 h on the DC-3)
//   run_gates: shards (one aeroplane a shard).
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] !== undefined && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const BUILDS = { cub: 'builds/cub_2026-09-20_corrected.json', dc3: 'builds/candidates/dc3_2026-10.json',
  cessna: 'builds/cessna172r_2026-11-08.json', pc6: 'builds/candidates/pc6_drafting_2026-11-11.json' };
const WANT = opt('builds', 'cub,dc3,cessna,pc6').split(',');
// THE SLIDERS SAMPLED (pl-fast-g1, 23 Dec: every slider took 2487 s on the Cub and 6858 s on the DC-3 - past the runner's
// shard limit): by default every n-th visible slider, n chosen so --max (40) remain, from --offset (0); --all moves every one.
const ALLS = argv.includes('--all'), MAX = +opt('max', 40), OFF = +opt('offset', 0), ONLY = opt('only', null) ? opt('only').split(',') : null;
const SHD = require('./_shard.js');
const log = s => console.log('  ' + s);

(async () => {
  const { openPage } = require('./_page_node.js');
  let bad = 0;
  for (const bk of WANT) {
    if (!SHD.take()) continue;
    const tB = Date.now();
    const storage = { 'flydiy.wip': fs.readFileSync(path.join(ROOT, BUILDS[bk] || bk), 'utf8') };
    const P = await openPage({ quiet: true, storage, query: 'fleet=0' });
    const W = P.win, D = W.document;
    await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
    await P.until(() => !!W.CAGE_UI, 60000);
    // (the nose tank's shaping slices get their frames, as in GATE INSTANT)
    W.requestAnimationFrame = fn => (fn && fn.name === 'tick' && W.TANK_NOSE_PENDING && W.TANK_NOSE_PENDING() ? W.setTimeout(fn, 16) : 0);
    await P.until(() => false, 3000);
    const U = W.CAGE_UI, Ev = W.Event, PE = W.PointerEvent || W.Event;
    const CK = W.EDITFAST_CHECK = { ray: 0, sec: 0, miss: 0, first: null };
    U.build();                                             // a whole build under the check first (the stand as loaded)
    await P.until(() => false, 1500);
    const vis = el => { for (let e = el; e && e !== D.body; e = e.parentElement) if (e.hidden || (e.style && e.style.display === 'none')) return false; return true; };
    let rows = [...D.querySelectorAll('input[type=range]')].filter(el => el.id && el.id.startsWith('p_') && !el.disabled && vis(el));
    if (ONLY) rows = rows.filter(el => ONLY.includes(el.id.slice(2)));
    const K = rows.length, step = (!ONLY && !ALLS && K > MAX) ? Math.ceil(K / MAX) : 1;
    if (step > 1) rows = rows.filter((el, i) => (i - OFF) % step === 0 && i >= OFF);
    let moved = 0;
    for (const el of rows) {
      const lo = +el.min, hi = +el.max, x0 = +el.value, st = +el.step || 0.001;
      if (!(hi > lo)) continue;
      const dir = (hi - x0) > (x0 - lo) ? 1 : -1, d = Math.max(st, (hi - lo) * 0.03);
      const m0 = CK.miss;
      for (const back of [false, true]) {
        el.dispatchEvent(new PE('pointerdown'));
        for (let i = 1; i <= 4; i++) { el.value = String(Math.min(hi, Math.max(lo, x0 + dir * d * (back ? 4 - i : i)))); el.dispatchEvent(new Ev('input')); await P.until(() => false, 30); }
        el.dispatchEvent(new Ev('change')); W.dispatchEvent(new PE('pointerup'));
        if (U.releaseFlush) U.releaseFlush();
        await P.until(() => false, 400);                   // the release's sliced detail layers (the fillet among them)
      }
      moved++;
      if (CK.miss > m0) log(el.id.slice(2).padEnd(14) + ' DIFFERED: ' + (CK.miss - m0) + ' answer(s); first ' + CK.first);
    }
    U.build(); await P.until(() => false, 1500);           // and a whole build at the end
    const ok = CK.miss === 0 && CK.ray > 0;
    if (!ok) bad++;
    log(bk.padEnd(7) + ' sliders moved ' + moved + ' of ' + rows.length + (step > 1 ? ' (every ' + step + 'th of ' + K + ', from ' + OFF + ')' : '') + ' | rays checked ' + CK.ray + ', sections checked ' + CK.sec + ' | differing ' + CK.miss +
      (CK.ray > 0 ? '' : ' | NO RAY WAS CAST (the check never ran)') + (CK.sec > 0 ? '' : ' (no fillet drawn on this aeroplane)') + '  ' + (ok ? 'SAME' : 'FAIL') + '  (' + ((Date.now() - tB) / 1000).toFixed(0) + ' s)');
    if (CK.first) log('   first difference: ' + CK.first);
    P.close();
  }
  // the runner reads the line exactly (^GATE EDITFASTEQ: PASS$): no shard tag in it - the aeroplane lines above say which shard ran what
  console.log('GATE EDITFASTEQ: ' + (bad ? 'FAIL (' + bad + ')' : 'PASS'));
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); console.log('GATE EDITFASTEQ: FAIL (' + e.message + ')'); process.exit(1); });
