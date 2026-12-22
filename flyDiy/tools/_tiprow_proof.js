#!/usr/bin/env node
// _tiprow_proof.js - WS-274 step 1 ON THE BENCH PAGE (A0's five cases, 12 Dec): a certificate is never outdated by the tip row's
// write-back (G3050: a tip wider than its root flies, draws and is written back at the root), and a real tip change still is.
// The page in node (tools/_page_node.js), the real bench check (BENCH_RUN('shake')), the real save and reload (localStorage).
//   node --max-old-space-size=8192 tools/_tiprow_proof.js <out dir> fresh                 a new player's Cub (?firstcub=1), signed, saved
//   node ... <out dir> reload <profile.json>                                               the page loaded again over a saved profile
//   node ... <out dir> row <profile.json> <tip> [span+]                                    loaded, then the tip row (and the span) moved by hand
//   node ... <out dir> plane <n>                                                           list row n opened, signed, saved - and an OLD save of
//        it forged: its stamps re-written to the key of the same plane with its card's wide tip (what a save signed before the write-back holds)
// Each line: the tip row, the live key, the shake row's stamp, ok / outdated and why. Exit 0 when it ran; the verdict is read off the lines.
'use strict';
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..'), [, , OUT, STEP, A1, A2, A3] = process.argv;
const { openPage } = require('./_page_node.js');
const B = require('../src/viewer/bench.js');
const rows = JSON.parse(fs.readFileSync(path.join(R, 'builds/lists/plane_lists.json'), 'utf8')).planes, row = n => rows.find(p => p.n === n);
const store = W => { const T = {}, L = W.localStorage; for (let i = 0; i < L.length; i++) { const k = L.key(i); T[k] = L.getItem(k); } return T; };
const say = (W, at) => { const s = W.BENCH_STATE(), r = (s.results || {}).shake || {}, c = W.CAGE_JOIN.export().cage;
  console.log(at, '| tip', c.wgChordTip, 'chord', c.wgChord, 'span', c.wgSpan, '| key now', W.BENCH_FP(), '| stamp', r.fp || '-', '| ok', !!r.ok, '| outdated', !!r.stale,
    '| why', r.why || '-', '| verdict', String(r.verdict || r.was || '').slice(0, 60), '| plane', (W.GARAGE_SPEC.get().meta || {}).name); };
(async () => {
  if (!OUT || !STEP) { console.log('usage: see the head of this file'); process.exit(2); }
  fs.mkdirSync(OUT, { recursive: true });
  const prof = STEP === 'reload' || STEP === 'row' ? JSON.parse(fs.readFileSync(A1, 'utf8')) : {};
  const P = await openPage({ quiet: true, storage: prof, query: 'gfx=laptop&town=0&fleet=0' + (STEP === 'fresh' ? '&firstcub=1' : '') }), W = P.win;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 900000); await P.until(() => !!W.CAGE_UI && !!W.BENCH_STATE, 60000); await P.until(() => false, 12000);
  const sign = async tag => {
    console.log('asked', W.BENCH_RUN('shake'));
    const done = await P.until(() => { const r = (W.BENCH_STATE().results || {}).shake; return r && !r.running && r.fp; }, 900000);
    await P.until(() => false, 6000); say(W, tag + ' signed'); W.GARAGE_SPEC.commit(); await P.until(() => false, 5000); return done; };
  if (STEP === 'fresh') {
    await P.until(() => !!W.GARAGE_FIRST_CUB, 60000); await P.until(() => false, 20000); console.log('the first load stood', JSON.stringify(W.GARAGE_FIRST_CUB)); say(W, 'fresh before');
    const ok = await sign('fresh'); fs.writeFileSync(path.join(OUT, 'fresh.json'), JSON.stringify(store(W))); process.exit(ok ? 0 : 1);
  }
  if (STEP === 'reload') { say(W, 'reload of ' + path.basename(A1)); process.exit(0); }
  if (STEP === 'row') {
    say(W, 'loaded ' + path.basename(A1)); const UI = W.CAGE_UI;
    UI.P.wgChordTip = +A2; if (A3) UI.P.wgSpan = +UI.P.wgSpan + +A3; UI.build(); await P.until(() => false, 8000);
    say(W, 'tip asked ' + A2 + (A3 ? ', span +' + A3 : '')); process.exit(0);
  }
  if (STEP === 'plane') {
    const p = row(+A1); W.GARAGE_SPEC.openListed(p); await P.until(() => false, 25000); say(W, 'row ' + A1 + ' opened');
    const ok = await sign('row ' + A1); const T = store(W);
    fs.writeFileSync(path.join(OUT, 'plane_' + A1 + '.json'), JSON.stringify(T));
    const card = JSON.parse(fs.readFileSync([path.join(R, 'builds', p.file), path.join(R, p.file)].find(f => fs.existsSync(f)), 'utf8')), wide = +(card.spec || card).cage.wgChordTip;
    const D = W.GARAGE_SPEC.cageDefaults(), live = W.CAGE_JOIN.export(), signed = ((W.BENCH_STATE().results || {}).shake || {}).fp;
    const mine = B.benchMajor(live, D), old = B.benchMajor(Object.assign({}, live, { cage: Object.assign({}, live.cage, { wgChordTip: wide }) }), D);
    console.log('row ' + A1 + ': node\'s key of the live plane', mine && mine.fp, mine && mine.fp === W.BENCH_FP() ? '= the page\'s' : '!= the page\'s ' + W.BENCH_FP(),
                '| the old save\'s key (tip ' + wide + ')', old && old.fp);
    if (old && signed && old.fp !== signed) { const F = {}; for (const k in T) F[k] = String(T[k]).split(signed).join(old.fp); fs.writeFileSync(path.join(OUT, 'plane_' + A1 + '_old.json'), JSON.stringify(F)); }
    process.exit(ok ? 0 : 1);
  }
  console.log('unknown step ' + STEP); process.exit(2);
})().catch(e => { console.log(e && e.stack || e); process.exit(1); });
