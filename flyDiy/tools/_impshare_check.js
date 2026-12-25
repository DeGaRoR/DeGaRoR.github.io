#!/usr/bin/env node
// _impshare_check.js - GATE IMPSHARE (Perf Lead, 16 Dec 2026): THE FAR TREES' FLAT PICTURES ARE STORED ONCE, AND THEY ARE THE SAME
// PICTURES.
//
// Why: the 3 GB GTX 1060's memory list (Retro at 1080p: 3.9 GB on a big card, 828 MB of it the far trees' two stacks). 13 of
// the 74 layers held were empty (the stack grew one tree at a time) and the four dead species' stand and snag series were
// baked again from the rungs' own geometry. A row of the layer table may now draw another row's sheet (render_world.js
// IMP-SHARE, imp_hold.js follow).
//
//   NODE (~0 s): 1-4 imp_hold.js: a row that follows is hidden and shown with its sheet's row, whichever order the verdict and
//     the sharing come in, and its one-layer uniform names the SHEET, never the row
//   THE PAGE (the battery's headless Chrome via page_rig; SKIP without Chrome)
//     5 the sharing is on, rows > sheets, and only series whose geometry falls back to the rungs share
//     6 no layer held beyond the sheets used
//     7 every row's table entry names its own sheet, and keeps its own cut and size (the series' cut differs on one sheet)
//     8 THE PICTURE: every shared series baked afresh, both maps equal byte for byte to the sheet it draws, and not empty
//     9 no page exception
//
//   node tools/_impshare_check.js [--q gfx=potato] [--cap 1100] [--no-browser]
// Verdict contract: one final `GATE IMPSHARE: PASS|FAIL`, exit code to match.
'use strict';
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] != null ? argv[i + 1] : d; };
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok   ' : '  FAIL ') + m); if (!c) fails++; };
const done = () => { console.log('GATE IMPSHARE: ' + (fails ? 'FAIL' : 'PASS')); process.exit(fails ? 1 : 0); };
const HOLD = require('../src/viewer/imp_hold.js');

{ const GOOD = { cover: 0.1, mean: 60 }, BAD = { cover: 0, mean: 0 };
  const rig = () => { const S = { dia: {} }, sheet = [0, 1, 0, 2];   // rows 0, 1, 3 have sheets of their own; row 2 draws row 0's
    S.H = HOLD.make({ sheetOf: l => sheet[l], apply: (l, shown, d) => { S.dia[l] = shown ? d : 0; }, later: (f) => { S.due = f; }, log: () => {}, retryOn: () => true });
    return S; };
  let S = rig(); S.H.diamOf(0, 5); S.H.diamOf(2, 7); S.H.pending(0); S.H.follow(2, 0);
  ok(S.H.held(2) && S.dia[2] === 0, '1 shared while the sheet waits for its verdict: hidden with it');
  S.H.verdict(0, GOOD, 0);
  ok(!S.H.held(2) && S.dia[2] === 7 && S.dia[0] === 5, '2 the verdict shows both rows, each at its own size (' + S.dia[0] + ', ' + S.dia[2] + ')');
  S = rig(); S.H.diamOf(2, 7); S.H.verdict(0, GOOD, 0); S.H.follow(2, 0); const u2 = S.H.layerU(2), u3 = S.H.layerU(3);
  ok(!S.H.held(2) && u2.value === 0 && u3.value === 2, '3 shared after the verdict: shown; the uniforms name the sheets (row 2 -> ' + u2.value + ', row 3 -> ' + u3.value + ')');
  S = rig(); S.H.diamOf(2, 7); const u = S.H.layerU(2); S.H.follow(2, 0); S.H.verdict(0, BAD, 0, () => S.H.verdict(0, GOOD, 1));
  const hid = S.H.held(2) && u.value === -1; S.due();
  ok(hid && !S.H.held(2) && u.value === 0 && S.dia[2] === 7, '4 a bad sheet hides both, the good retry shows both'); }
if (argv.includes('--no-browser')) { console.log('  skip the page (--no-browser)'); done(); }

(async () => {
  const P = require('./page_rig.js'), T0 = Date.now(); let rig = null;
  try { rig = await P.start({ needGpu: false, q: opt('q', 'gfx=potato'), cap: +opt('cap', 1100), size: '960x540', name: 'impshare', log: t => console.log('  .    ' + String(t).slice(0, 220)) }); }
  catch (e) { if (/no Chrome found/.test(String(e && e.message))) { console.log('  SKIP the page: ' + e.message); done(); return; }
    ok(false, '5-9 the boot: ' + String(e && e.message || e).slice(0, 300)); done(); return; }
  try {
    console.log('  .    gl ' + rig.gpu);
    await rig.fly();
    const stat = () => rig.J("(() => { const T = window.TREE_FILL; return T && T.impShare ? T.impShare() : null; })()");
    let s = null;
    for (let i = 0; i < 160; i++) { s = await stat(); if (s && s.list.length > 20 && s.list.every(a => !a.held)) break; await rig.frames(1); }
    if (!s || !s.list.length) { ok(false, '5 the far trees have no sheets: ' + JSON.stringify(s).slice(0, 200)); return; }
    const sh = s.list.filter(a => a.shares !== null), own = s.list.filter(a => a.shares === null);
    console.log('  info ' + s.rows + ' rows, ' + s.sheets + ' sheets, ' + s.cap + ' layers held at ' + s.px + ' px; shared: ' + sh.map(a => a.key + '/' + a.series).join('; '));
    ok(s.on && sh.length > 0 && sh.every(a => /^dead_/.test(a.key) && a.series !== 'rungs'), '5 ' + sh.length + ' series draw a sheet already baked, all of them the dead species\' stand and snag');
    ok(s.cap === s.sheets && s.rows === s.sheets + sh.length, '6 no empty layer held (' + s.cap + ' held, ' + s.sheets + ' used)');
    const bad = s.list.filter(a => a.z !== a.sheet || Math.abs(a.diam - a.want) > 1e-3), CUT = { rungs: 0.4, stand: 0.15, snag: 0.1 };
    const cutBad = s.list.filter(a => CUT[a.series] !== undefined && a.cut !== CUT[a.series]);
    ok(!bad.length && !cutBad.length && new Set(own.map(a => a.sheet)).size === own.length, '7 every row names its sheet and keeps its own size and cut (' + bad.length + ' / ' + cutBad.length + ' wrong' + (bad[0] || cutBad[0] ? ': ' + JSON.stringify(bad[0] || cutBad[0]) : '') + ')');
    const R = await rig.J("(() => window.TREE_FILL.impShareProof())()");
    for (const r of R) console.log('  info ' + r.key + '/' + r.series + ': colour ' + r.col.diff + ' bytes differ of ' + r.col.drawn + ' drawn, normals ' + r.nrm.diff + ' of ' + r.nrm.drawn);
    ok(R.length === sh.length && R.every(r => r.fresh >= 0 && r.fresh !== r.sheet && r.cy && r.diam && r.col.diff === 0 && r.nrm.diff === 0 && r.col.drawn > 1000 && r.nrm.drawn > 1000),
      '8 baked afresh, all ' + R.length + ' are the sheets they draw, byte for byte, in both maps');
    const exc = rig.errors.filter(t => /^EXC /.test(t));
    ok(exc.length === 0, '9 no page exception (' + exc.length + (exc.length ? ': ' + exc[0].slice(0, 260) : '') + ')');
  } catch (e) { ok(false, 'the page run threw: ' + String(e && e.stack || e).slice(0, 400)); }
  finally { try { await rig.close(); } catch (e) {} console.log('  .    ' + Math.round((Date.now() - T0) / 1000) + ' s'); done(); }
})();
