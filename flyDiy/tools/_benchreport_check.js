#!/usr/bin/env node
// GATE BENCHREPORT (WS-243, the user 7 Dec) - THE BENCH CHECK ENDS ON ITS REPORT, AND THE REPORT TELLS THE TRUTH.
//
// The user: "When it runs, it should give a well designed pop up window ... showing the failures on the bench and the
// suggestions ... at the top, so it does not hide the plane ... crisp messaging". A0: the card a pressed check ended on
// went quiet with G3780; it comes back for a PRESSED check only (no automatic bench or cert, ever). Pure node, ~1 s:
//
//   M  THE MODEL (bench.js benchReportModel, on hand-made results shaped as the bench check's own):
//      M1 the fixes are exactly what withholds the certificate - a safe-to-fly fail that is not `proposed`, a gating line
//         that failed (the wing, the water) - never a warning, a commercial fail, a proposed check or an advisory line
//      M2 the head counts them ("2 fixes before first flight"); a pass reads "Ready for first flight"
//      M3 the remedy's hero is the model's own words: the sized stabiliser first when it was sized, the predicted result
//         ("- to a margin of 5 %") split off, every other option kept; the wing's hero is a measured lever that HELD
//      M4 every fix and note names an editor part that exists (tools/_cage_parts.js) or none
//      M5 the markup escapes what it prints
//   S  THE PAGE (bench.js / app.js / bench.css source):
//      S1 the card opens from settle() only when the player pressed (the row's button, run the tests) - runQuiet, BENCH_RUN
//         and the rigs never set `pressed`
//      S2 the screenshot path (?shot=bench) is read on a dev page only (dev.html; no host test: GATE GFX counts one as a device test)
//      S3 the card is docked at the TOP of the view between the columns (left/right on --bx-left/--bx-right, top under
//         the bar), sized to its rows (never truncated inside: the user, 7 Dec), never centred; the phone has none
//      S6 a click outside closes it (the user, 7 Dec); a drag does not, nor a click inside
//      S5 bench.js places it from the CANVAS's box (#c), not from --ws-left: on the phone --ws-left stays 320 px while
//         the view starts at 0 (A0, 7 Dec)
//      S4 the camera door is a view offset (app.js GARAGE_VIEW_TOP), eased, cleared at 0, and resize() keeps it
//
//   node tools/_benchreport_check.js [--selftest]  -> "GATE BENCHREPORT: PASS|FAIL"
//   --selftest: each check is run on a broken copy too and must go red there.
'use strict';
const fs = require('fs'), path = require('path');
const V = path.join(__dirname, '..', 'src', 'viewer');
const B = require(path.join(V, 'bench.js'));
const SRC = { bench: fs.readFileSync(path.join(V, 'bench.js'), 'utf8'), app: fs.readFileSync(path.join(V, 'app.js'), 'utf8'),
              css: fs.readFileSync(path.join(V, 'bench.css'), 'utf8') };
const PARTS = new Set((fs.readFileSync(path.join(__dirname, '_cage_parts.js'), 'utf8').match(/key:\s*'([A-Za-z0-9_]+)'/g) || []).map(s => s.replace(/key:\s*'|'/g, '')));
const SELF = process.argv.includes('--selftest');

// a result shaped as the bench check's (bench.js BENCH_TESTS[0].core + benchLines + the advisor)
const FAIL = () => ({ ok: false, verdict: 'FLIES, BUT THE DESIGN FAILS', when: '2026-12-07',
  key: [
    { id: 'pitch.sm', tier: 'safe', level: 'fail', title: 'Static margin', what: 'unstable in pitch: margin -3 %, needs +5 % or more - the nose runs away',
      remedy: 'move the wing aft ~0.31 m, or grow the stabiliser ~42 %, or move ~18 kg forward 2 m (or 0.09 m of CG) - to a margin of 5 %' },
    { id: 'aid.prop', tier: 'safe', level: 'fail', proposed: true, title: 'Propeller clearance', what: 'proposed check', remedy: 'longer legs' },
    { id: 'aid.thrust', tier: 'comm', level: 'fail', title: 'Thrust line against the CG', what: 'thrust line 0.2 m above the CG', remedy: 'lower the engine 0.1 m' },
    { id: 'ctl.rudder', tier: 'safe', level: 'warn', title: 'Rudder <b>', what: 'weak & small', remedy: 'a bigger fin' },
  ],
  lines: [{ id: 'load', name: 'Wing and structure', ok: false, verdict: 'NOT HELD - bent 21.0 %', why: 'the tip bent 21.0 % of the semispan at ultimate',
            fix: 'the levers below are measured on this wing: fixation (lift struts), construction (an aluminium or carbon wing), span.' },
          { id: 'dalt', name: 'Hot day', advisory: true, ok: false, verdict: 'SEA LEVEL ONLY' }],
  advice: { done: true, n: 3, lines: ['aluminium (construction): tip 17.2 %', 'lift struts (fixation): tip 4.1 % · 61 % of yield', 'span (span): BROKE UP'] } });
const PASS = () => ({ ok: true, verdict: 'FLIES A CIRCUIT', key: [{ id: 'aid.thrust', tier: 'comm', level: 'warn', title: 'Thrust line', what: 'a little high', remedy: 'lower the engine' }], lines: [] });

function checks(Bm, S) {
  const out = [];
  const ok = (c, name, info) => out.push({ c: !!c, name, info: info || '' });
  const M = Bm.benchReportModel(FAIL(), 'F-BXYZ'), P = Bm.benchReportModel(PASS(), 'F-BXYZ');
  const ids = M ? M.fixes.map(f => f.id) : [];
  ok(M && ids.join() === 'pitch.sm,line.load' && M.notes.map(f => f.id).sort().join() === 'aid.prop,aid.thrust,ctl.rudder',
     'M1 the fixes are what withholds the certificate (safe fail, not proposed; a failed gating line); the rest are notes', ids.join() + ' | ' + (M ? M.notes.map(f => f.id).join() : ''));
  ok(M && M.head === '2 fixes before first flight' && P && P.ok && P.head === 'Ready for first flight' && P.fixes.length === 0,
     'M2 the head counts the fixes; a pass reads Ready for first flight', (M && M.head) + ' | ' + (P && P.head));
  const sm = M && M.fixes[0], wg = M && M.fixes[1];
  ok(sm && sm.hero === 'Grow the stabiliser ~42 %' && /margin 5 %$/.test(sm.result) && sm.alts.length === 2 &&
     wg && wg.hero === 'Lift struts' && /4\.1 %/.test(wg.result) && wg.alts.length === 0,
     'M3 the remedy is the model\'s own: the sized stabiliser first, its result split off, the options kept; the wing\'s hero a lever that held',
     sm && (sm.hero + ' / ' + sm.result + ' / ' + sm.alts.join(' | ')) + ' ; ' + (wg && wg.hero + ' / ' + wg.result));
  const all = M ? M.fixes.concat(M.notes) : [];
  const badPart = all.filter(f => f.part && !PARTS.has(f.part));
  ok(M && !badPart.length && sm.part === 'stab' && wg.part === 'wings', 'M4 every "Show me" names an editor part that exists', badPart.map(f => f.id + '->' + f.part).join());
  // with fixes the card holds the fixes alone (the plane's headroom); with none, the notes - escaped as they print
  const H = Bm.benchReportHtml(M), Hn = M ? Bm.benchReportHtml(Object.assign({}, M, { fixes: [] })) : '';
  ok(H && /bxGo" data-part="stab"/.test(H) && !/bxRow note/.test(H) && Hn.indexOf('Rudder <b>') < 0 && Hn.indexOf('Rudder &lt;b>') >= 0,
     'M5 the markup escapes what it prints, carries its buttons, and shows the fixes alone when there are any');
  // S1
  const settle = (S.bench.match(/function settle\([\s\S]*?\n  \}\n/) || [''])[0];
  const quietQ = (S.bench.match(/function runQuiet\([\s\S]*?\n  \}\n/) || [''])[0];
  const runB = (S.bench.match(/const benchRun = id => \{[\s\S]*?\n  \};\n/) || [''])[0];
  const sets = (S.bench.match(/pressed = (true|t\.id === 'shake')/g) || []).length;
  ok(/if \(t\.id === 'shake' && pressed\) \{ pressed = false; showReport\(r\); \}/.test(settle) && !/pressed/.test(quietQ) && runB && !/pressed/.test(runB) &&
     (S.bench.match(/showReport\(/g) || []).length === 2 && sets === 3,
     'S1 the card opens from settle() only after a press (the row button, run the tests, the dev shot); runQuiet and BENCH_RUN never set it', 'pressed sets ' + sets);
  ok(/const devPage = [^\n]*dev\\\.html/.test(S.bench) && !/location\.host/.test(S.bench) && /if \(devPage && \/\[\?&\]shot=bench/.test(S.bench), 'S2 ?shot=bench is read on a dev page only');
  const rule = (S.css.match(/#bReport \{ position:fixed;[^}]*\}/) || [''])[0];
  ok(rule && /top:var\(--bx-top/.test(rule) && /left:var\(--bx-left/.test(rule) && /right:var\(--bx-right/.test(rule) &&
     /max-height:calc\(100vh - var\(--bx-top/.test(rule) && !/translate\(-50%|top:\s*(4|5)\d%|bottom:/.test(rule) && /html\.phone #bReport \{ display:none/.test(S.css),
     'S3 the card is docked at the top between the columns, at most a third of the height, never centred; none on the phone');
  ok(/window\.GARAGE_VIEW_TOP = \(px, snap\)/.test(S.app) && /camera\.setViewOffset\(w, h,/.test(S.app) && /camera\.clearViewOffset\(\)/.test(S.app) &&
     /if \(vtNow > 0\) viewTopApply\(\);/.test(S.app), 'S4 the framing is a view offset (eased, cleared at 0) that resize() keeps');
  const place = (S.bench.match(/function placeReport\(\) \{[\s\S]*?\n  \}\n/) || [''])[0];
  ok(place && /getElementById\('c'\)/.test(place) && /--bx-left/.test(place) && /--bx-right/.test(place) && !/ws-left/.test(place) &&
     (S.bench.match(/placeReport\(\);/g) || []).length >= 2,
     'S5 the card is placed from the canvas box (#c), never from the column vars');
  ok(/document\.addEventListener\('click', e => \{\s*if \(!rep \|\| !repEl \|\| repEl\.hidden \|\| repEl\.contains\(e\.target\)\) return;[\s\S]{0,160}closeReport\(\);/.test(S.bench),
     'S6 a click outside the card closes it (a drag does not; a click inside does not)');
  return out;
}

let fails = 0;
const res = checks(B, SRC);
for (const r of res) { console.log((r.c ? 'ok   ' : 'FAIL ') + r.name + (r.info ? '  [' + r.info + ']' : '')); if (!r.c) fails++; }
if (SELF) {
  // each check on a broken copy must go red
  const brk = [
    ['M1', { ...B, benchReportModel: (r, g) => { const k = r.key; (k || []).forEach(x => { x.proposed = false; }); return B.benchReportModel(r, g); } }, SRC],
    ['M2', { ...B, benchReportModel: (r, g) => { const M = B.benchReportModel(r, g); if (M) M.head = 'Not passed'; return M; } }, SRC],
    ['M3', { ...B, benchReportModel: (r, g) => { const M = B.benchReportModel(r, g); if (M && M.fixes[0]) M.fixes[0].hero = 'Move the wing aft ~0.31 m'; return M; } }, SRC],
    ['M4', { ...B, benchReportModel: (r, g) => { const M = B.benchReportModel(r, g); if (M && M.fixes[0]) M.fixes[0].part = 'tailplane'; return M; } }, SRC],
    ['M5', { ...B, benchReportHtml: M => B.benchReportHtml(M).replace('Rudder &lt;b>', 'Rudder <b>') }, SRC],
    ['S1', B, { ...SRC, bench: SRC.bench.replace("function runQuiet(after) {", "function runQuiet(after) {\n    pressed = true;") }],
    ['S2', B, { ...SRC, bench: SRC.bench.replace('if (devPage && /[?&]shot=bench', 'if (/[?&]shot=bench') }],
    ['S2', B, { ...SRC, bench: SRC.bench.replace('const devPage = /dev\\.html$/.test(location.pathname);', "const devPage = /dev\\.html$/.test(location.pathname) || location.hostname === 'localhost';") }],
    ['S3', B, { ...SRC, css: SRC.css.replace('top:var(--bx-top, 72px);', 'top:50%; transform:translate(-50%,-50%);') }],
    ['S5', B, { ...SRC, bench: SRC.bench.replace("const cv = document.getElementById('c'), c =", "const cv = document.getElementById('edView'), c =") }],
    ['S6', B, { ...SRC, bench: SRC.bench.replace("|| repEl.contains(e.target)) return;", ") return;") }],
    ['S4', B, { ...SRC, app: SRC.app.replace('if (vtNow > 0) viewTopApply();', '') }],
  ];
  for (const [id, Bm, S] of brk) {
    const r = checks(Bm, S).filter(x => x.name.startsWith(id))[0];
    const red = r && !r.c;
    console.log((red ? 'ok   ' : 'FAIL ') + 'selftest ' + id + ' goes red on its break');
    if (!red) fails++;
  }
}
console.log('GATE BENCHREPORT: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);
