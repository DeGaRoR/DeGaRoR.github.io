#!/usr/bin/env node
// _imphold_check.js - GATE IMPHOLD (WS-171, World, 6 Dec 2026). The user, 3 Dec, after the beta's black polygonal far trees:
// "never those polygonal trees, ever". A first visit under load reads an impostor sheet back EMPTY or BLACK; hotfix 39 retried
// the bake but the cards drew the bad sheet meanwhile (and for good once the four retries failed). imp_hold.js holds a layer
// hidden until its read-back says the sheet is good. This gate FORCES the bad bakes (a read-back of zeros, a black one) on the
// real module and asserts, with a fake clock:
//   1 FORCED EMPTY: the layer is hidden from its copy (pending), stays hidden on the EMPTY verdict (the one-layer uniform -1, the
//     table's diameter 0, IMPA.set's diameter 0), and the retry is scheduled 2 s later, logged as a 'tree' event
//   2 FORCED BLACK: the same (a drawn but black sheet, mean byte < 8)
//   3 THE CHAIN: four failed retries at 2 / 4 / 8 / 16 s, then the layer STAYS hidden, nothing more scheduled, a 'tree' line
//   4 GOOD AFTER A RETRY: shown (the uniform back to its layer, the diameter restored), logged
//   5 NO READ-BACK (an old context) or a failed one: shown, as before (nothing says the sheet is bad)
//   6 RETRY OFF (window.FLYDIY_BAKE_RETRY = false): a bad sheet is not retried and STAYS hidden
//   8 THE PER-SERIES FLOOR (A0 8 Dec: the user's layers 33 / 57, birch Birch2_21 / snag and pine_lampi / snag, read EMPTY at
//     0.46 % on all 5 tries - thin, not failed): a snag or dead_* sheet at 0.46 % / mean 49.6 is SHOWN; the same check on a live
//     series (stand) still reads EMPTY; a forced EMPTY (0 %) and a BLACK one (mean < 8) on a snag sheet are still held
//   7 WIRED: render_world.js makes IMPA.H from IMP_HOLD, holds every copied layer till its verdict (the sheet bake, both the
//     stub and the real copy), routes the read-back's verdict (and a failed read-back) through it, gives the one-layer materials
//     the layer's shared uniform (no `uLayer = { value: atlas.layer }` left), writes IMPA.set's diameter through it, and keeps a
//     held sheet off the stand cards and the hangar's wall; build.js loads imp_hold.js before render_world.js
//   9 THE RETRY QUEUE (LADDER-2 9 Dec, LADDER-3 24 Dec: GATE FRAMECOST's boot/garage:landing carried the retries), on stubs: due
//     retries wait while the loading screen is up (window.BOOT 'loading' / 'landing'), then drain one a frame, oldest first,
//     nothing dropped; the screen back up mid-drain holds the rest; a throwing retry stops nothing; a screen that never lifts
//     gives way after HOLD_MAX frames; with no hold (?rqwait=0) the same jobs run on the same frames as LADDER-2's rqNext;
//     render_world.js wires it, and reads the sheet statistics back through its pooled pixel buffer (three's call under ?rqwait=0)
// Pure node, ~0.1 s. Usage: node tools/_imphold_check.js. Ends with: GATE IMPHOLD: PASS|FAIL. Exit 1 on a FAIL.
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
let fails = 0;
const ok = (c, label, detail) => { if (!c) fails++; console.log((c ? 'ok   ' : 'FAIL ') + label + (detail ? '  [' + detail + ']' : '')); };
try {
  const IMP_HOLD = require(path.join(ROOT, 'src', 'viewer', 'imp_hold.js'));
  // a world's IMPA in miniature: the table's row 0 .y per layer, a fake clock, the flight log's events
  const rig = (retry = true) => {
    const tbl = new Float32Array(16 * 4), q = [], logs = [];
    const H = IMP_HOLD.make({ apply: (l, shown, diam) => { if (diam !== null) tbl[l * 4 + 1] = shown ? diam : 0; },
      later: (fn, ms) => q.push({ fn, ms }), log: (k, t) => logs.push(k + ': ' + t), retryOn: () => retry });
    const set = (l, diam) => { tbl[l * 4 + 1] = H.diamOf(l, diam); };   // IMPA.set's write
    return { H, tbl, q, logs, set };
  };
  const EMPTY = { cover: 0, mean: 0 }, BLACK = { cover: 0.4, mean: 3.2 }, GOOD = { cover: 0.31, mean: 74 };
  // 1
  { const R = rig(), L = 3, u = R.H.layerU(L);
    R.H.pending(L); R.set(L, 12.5);
    const hidPending = R.H.held(L) && u.value === -1 && R.tbl[L * 4 + 1] === 0;
    let rebaked = 0; const v = R.H.verdict(L, EMPTY, 0, () => rebaked++);
    ok(hidPending && v === 'retry' && R.H.held(L) && u.value === -1 && R.tbl[L * 4 + 1] === 0 && R.q.length === 1 && R.q[0].ms === 2000 && rebaked === 0 &&
       R.logs.some(t => /^tree: .*EMPTY.*retry 1/.test(t)),
      '1 a forced EMPTY bake: hidden from its copy, still hidden on the verdict (uniform -1, diameter 0), the retry scheduled at 2 s, a tree event',
      'pending ' + hidPending + ', verdict ' + v + ', uniform ' + u.value + ', diameter ' + R.tbl[L * 4 + 1] + ', scheduled ' + R.q.map(x => x.ms).join('/') + ', log ' + R.logs.join(' | '));
    R.q[0].fn(); ok(rebaked === 1, '1 the scheduled retry bakes the layer again', rebaked + ' rebake(s)'); }
  // 2
  { const R = rig(), L = 0; R.H.pending(L); R.set(L, 9);
    const v = R.H.verdict(L, BLACK, 0, () => {});
    ok(v === 'retry' && R.H.held(L) && R.H.layerU(L).value === -1 && R.tbl[1] === 0 && R.q.length === 1 && R.logs.some(t => /BLACK/.test(t)),
      '2 a forced BLACK bake: hidden, the retry scheduled', 'verdict ' + v + ', uniform ' + R.H.layerU(L).value + ', diameter ' + R.tbl[1]); }
  // 3
  { const R = rig(), L = 5, out = []; R.H.pending(L);
    const bake = n => { R.H.pending(L); out.push(R.H.verdict(L, EMPTY, n, bake)); };
    out.push(R.H.verdict(L, EMPTY, 0, bake));
    for (let i = 0; i < 10 && R.q.length; i++) R.q.shift().fn();
    const st = R.H.stat();
    ok(out.join(',') === 'retry,retry,retry,retry,hidden' && R.H.held(L) && R.H.layerU(L).value === -1 && R.q.length === 0 && st.gaveUp === 1 && st.retries === 4 &&
       R.logs.some(t => /stay hidden/.test(t)),
      '3 four failed retries (2 / 4 / 8 / 16 s), then the layer STAYS hidden and nothing more is scheduled - never black cards',
      out.join(',') + '; ' + JSON.stringify({ held: st.held, retries: st.retries, gaveUp: st.gaveUp })); }
  { const R = rig(), L = 2, ms = []; const bake = n => { R.H.verdict(L, EMPTY, n, bake); };
    R.H.verdict(L, EMPTY, 0, bake); while (R.q.length) { const x = R.q.shift(); ms.push(x.ms); x.fn(); }
    ok(ms.join('/') === '2000/4000/8000/16000', '3 the retries\' delays are BAKE-RETRY\'s 2 / 4 / 8 / 16 s', ms.join('/')); }
  // 4
  { const R = rig(), L = 7; R.H.pending(L); R.set(L, 14);
    R.H.verdict(L, EMPTY, 0, () => {}); const v = R.H.verdict(L, GOOD, 1, () => {});
    ok(v === 'shown' && !R.H.held(L) && R.H.layerU(L).value === L && R.tbl[L * 4 + 1] === 14 && R.logs.some(t => /good after 1 retry/.test(t)),
      '4 good after a retry: shown (the uniform back to its layer, the diameter restored), logged',
      'verdict ' + v + ', uniform ' + R.H.layerU(L).value + ', diameter ' + R.tbl[L * 4 + 1]); }
  { const R = rig(), L = 1; R.H.pending(L); R.set(L, 8); const v = R.H.verdict(L, GOOD, 0, () => {});
    ok(v === 'shown' && !R.H.held(L) && R.tbl[5] === 8 && R.q.length === 0 && R.logs.length === 0, '4 a good first bake: shown, no retry, no log', 'verdict ' + v); }
  // 5
  { const R = rig(), L = 4; R.H.pending(L); R.set(L, 6); const v = R.H.verdict(L, null, 0, () => {});
    ok(v === 'unknown' && !R.H.held(L) && R.H.layerU(L).value === L && R.tbl[L * 4 + 1] === 6 && R.q.length === 0,
      '5 no read-back (or a failed one): shown as before', 'verdict ' + v); }
  // 6
  { const R = rig(false), L = 6; R.H.pending(L); const v = R.H.verdict(L, EMPTY, 0, () => {});
    ok(v === 'hidden' && R.H.held(L) && R.q.length === 0, '6 retry off (FLYDIY_BAKE_RETRY = false): no retry, the layer STAYS hidden', 'verdict ' + v); }
  // 8
  { const TH = { cover: 0.0046, mean: 49.6 }, snag = { key: 'birch|Birch2_21', series: 'snag' }, lampi = { key: 'pine_lampi.glb|bark04_0', series: 'snag' },
      dead = { key: 'dead_deciduous|DeciduousDead2_28', series: 'rungs' }, live = { key: 'birch|Birch2_21', series: 'stand' };
    const judge = (tag, c) => { const R = rig(), L = 9; R.H.pending(L); R.set(L, 7); const v = R.H.verdict(L, Object.assign({}, c, { floor: R.H.floorOf(tag) }), 0, () => {}); return v + (R.H.held(L) ? ' held' : ' shown'); };
    const got = { snag: judge(snag, TH), lampi: judge(lampi, TH), dead: judge(dead, TH), live: judge(live, TH), none: judge(null, TH),
      snagEmpty: judge(snag, EMPTY), snagBlack: judge(snag, { cover: 0.01, mean: 3 }), deadEmpty: judge(dead, { cover: 0.0005, mean: 40 }) };
    ok(got.snag === 'shown shown' && got.lampi === 'shown shown' && got.dead === 'shown shown' && got.live === 'retry held' && got.none === 'retry held' &&
       got.snagEmpty === 'retry held' && got.snagBlack === 'retry held' && got.deadEmpty === 'retry held' &&
       IMP_HOLD.floorOf(snag) === 0.001 && IMP_HOLD.floorOf(live) === 0.005 && IMP_HOLD.bad({ cover: 0.0046, mean: 49.6 }),
      '8 the per-series floor: a thin snag / dead_* sheet (0.46 %, as the user read layers 33 / 57) is shown; a live series at 0.46 %, a 0 % snag, a black snag (mean < 8) and a dead_* under 0.1 % stay held',
      JSON.stringify(got)); }
  // 9 THE RETRY QUEUE (LADDER-2 + LADDER-3) on stubs: a frame list for requestAnimationFrame, a screen flag for io.hold
  { const mk = (withHold) => { const F = [], ran = [], S = { up: true };
      const Q = IMP_HOLD.queue({ raf: f => F.push(f), hold: withHold ? () => S.up : null, warn: () => {} });
      const frame = () => { const fs_ = F.splice(0); for (const f of fs_) f(); };
      const job = k => () => ran.push(k);
      return { Q, F, ran, S, frame, job }; };
    // held: three retries due under the screen run nothing; the screen lifts: one a frame, oldest first, none dropped
    { const R = mk(true); R.Q.push(R.job('a')); R.Q.push(R.job('b'));
      for (let i = 0; i < 5; i++) R.frame(); R.Q.push(R.job('c')); for (let i = 0; i < 5; i++) R.frame();
      const heldOk = R.ran.length === 0 && R.Q.stat().queued === 3 && R.Q.stat().waits === 10 && R.F.length === 1;
      R.S.up = false; const per = []; for (let i = 0; i < 5; i++) { R.frame(); per.push(R.ran.join('')); }
      ok(heldOk && per.join(',') === 'a,ab,abc,abc,abc' && R.Q.stat().queued === 0 && R.Q.stat().ran === 3 && R.F.length === 0,
        '9 the screen up: the due retries wait (asked again each frame); it lifts: one re-bake a frame, oldest first, nothing dropped, the queue idle after',
        'held ' + heldOk + ', per frame ' + per.join(',') + ', ' + JSON.stringify(R.Q.stat())); }
    // the screen back up mid-drain (the roll-out's): the rest wait again, then go on in order; a throwing retry stops nothing
    { const R = mk(true); R.S.up = false; R.Q.push(R.job('a')); R.Q.push(() => { throw new Error('x'); }); R.Q.push(R.job('b')); R.Q.push(R.job('c'));
      R.frame(); R.S.up = true; R.frame(); R.frame(); const mid = R.ran.join(''); R.S.up = false; R.frame(); R.frame(); R.frame();
      ok(mid === 'a' && R.ran.join('') === 'abc' && R.Q.stat().ran === 4, '9 the screen back up mid-drain: the rest wait, then go on in order; a throwing retry stops nothing',
        'mid ' + mid + ', after ' + R.ran.join('')); }
    // a screen that never lifts: the hold gives way after HOLD_MAX frames, one a frame (deferred, never stranded)
    { const R = mk(true); R.Q.push(R.job('a')); R.Q.push(R.job('b')); for (let i = 0; i < R.Q.HOLD_MAX; i++) R.frame();
      const before = R.ran.length; R.frame(); R.frame();
      ok(before === 0 && R.ran.join('') === 'ab', '9 a screen that never lifts: after ' + R.Q.HOLD_MAX + ' held frames the queue gives way, one a frame', before + ' then ' + R.ran.join('')); }
    // ?rqwait=0 (no hold) is LADDER-2's rqNext exactly: the same pushes on the same frames run the same jobs on the same frames
    { const old = () => { const F = [], ran = [], X = { RQ: [], on: false };
        X.next = () => { if (X.on || !X.RQ.length) return; X.on = true; F.push(() => { X.on = false; const fn = X.RQ.shift(); try { if (fn) fn(); } catch (e) {} X.next(); }); };
        return { F, ran, push: fn => { X.RQ.push(fn); X.next(); }, frame: () => { const fs_ = F.splice(0); for (const f of fs_) f(); } }; };
      const A = old(), B = mk(false), script = 'pp.p.ppp..p....p.', tA = [], tB = [];
      let k = 0; for (const ch of script) { if (ch === 'p') { const n = String.fromCharCode(97 + k++); A.push(() => A.ran.push(n)); B.Q.push(B.job(n)); } else { A.frame(); B.frame(); } tA.push(A.ran.join('')); tB.push(B.ran.join('')); }
      for (let i = 0; i < 6; i++) { A.frame(); B.frame(); tA.push(A.ran.join('')); tB.push(B.ran.join('')); }
      ok(tA.join(',') === tB.join(',') && B.ran.length === 8, '9 ?rqwait=0 (no hold): LADDER-2\'s queue exactly (the same jobs on the same frames as its rqNext)', tB.slice(-1)[0]); }
    // wired: render_world.js drains through IMP_HOLD.queue, held on window.BOOT's 'loading' / 'landing', ?rqwait=0 no hold;
    // the sheet statistics read back through the pooled buffer (three's call under ?rqwait=0)
    const RWq = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'render_world.js'), 'utf8');
    const qrows = [
      ['IMPA.Q from IMP_HOLD.queue', /IMPA\.Q = \(typeof IMP_HOLD !== 'undefined' \? IMP_HOLD : window\.IMP_HOLD\)\.queue\(\{/.test(RWq)],
      ['held on BOOT loading / landing, none under ?rqwait=0', /hold: RQ_WAIT \? \(\) => \{ const B = [^\n]*B\.state === 'loading' \|\| B\.state === 'landing'[^\n]*: null,/.test(RWq) &&
        /const RQ_WAIT = !\(typeof location !== 'undefined' && \/\[\?&\]rqwait=0/.test(RWq)],
      ['a due retry joins the queue', /later: \(fn, ms\) => setTimeout\(\(\) => IMPA\.Q\.push\(fn\), ms\)/.test(RWq) && !/IMPA\.rqOn/.test(RWq)],
      ['the statistics read back pooled, three\'s call under ?rqwait=0', /readPooled\(SHEET_RT, R, R, px\)/.test(RWq) && /if \(!RQ_WAIT \|\|[^\n]*\n\s*return renderer\.readRenderTargetPixelsAsync\(rt, 0, 0, w, h, px\);/.test(RWq) &&
        /PBO\.free\.length < PBO\.keep\) PBO\.free\.push\(b\)/.test(RWq)],
      ['the counters on window (FLYDIY_IMPA.rqStats: queued, ran, waits, re-bake ms, the buffers)', /window\.FLYDIY_IMPA = \{ rqStats: IMPA\.rqStats/.test(RWq) &&
        /IMPA\.rqStats = \(\) => Object\.assign\(IMPA\.Q\.stat\(\), \{ hold: RQ_WAIT, pboMade: PBO\.made, pboReused: PBO\.reused/.test(RWq) &&
        ['queued', 'ran', 'waits', 'lastMs', 'maxMs', 'sumMs'].every(k => k in IMP_HOLD.queue({}).stat())],
    ];
    const qbad = qrows.filter(r => !r[1]).map(r => r[0]);
    ok(!qbad.length, '9 wired in render_world.js (' + qrows.length + ' source rows)', qbad.length ? 'MISSING: ' + qbad.join('; ') : qrows.length + ' of ' + qrows.length); }
  // 7
  const RW = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'render_world.js'), 'utf8');
  const BJ = fs.readFileSync(path.join(ROOT, 'tools', 'build.js'), 'utf8');
  const bake = (() => { const a = RW.indexOf('function bakeImpostorAtlasNow('), b = RW.indexOf('\n    function ', a + 40); return a > 0 ? RW.slice(a, b) : ''; })();
  const comp = (() => { const a = RW.indexOf('function composeCardAtlas('); return a > 0 ? RW.slice(a, a + 1200) : ''; })();
  const side = (() => { const a = RW.indexOf('treeSideSheet = o =>'); return a > 0 ? RW.slice(a, a + 1200) : ''; })();
  const rows = [
    ['IMPA.H made from IMP_HOLD', /IMPA\.H = \(typeof IMP_HOLD !== 'undefined' \? IMP_HOLD : window\.IMP_HOLD\)\.make\(/.test(RW)],
    ['IMPA.H writes the table\'s diameter and logs a tree event', /apply: \(l, shown, diam\) => \{[^\n]*IMPA\.tbl\.image\.data\[l \* 4 \+ 1\] = shown \? diam : 0/.test(RW) && /FLIGHT_REC\.event\(kind, null, text\)/.test(RW)],
    ['the bake holds BOTH copies (stub and real) till the verdict', (bake.match(/holdOrJudge\(layer\)/g) || []).length === 2],
    ['the read-back verdict goes through IMPA.H (a failed one too)', /if \(atlas\.layer >= 0\) judge\(atlas\.layer\)/.test(bake) && /IMPA\.H\.verdict\(l, verdict, tries \|\| 0,/.test(bake) && /shout\(null\)/.test(bake) && /IMPA\.H\.pending\(l\)/.test(bake)],
    ['the one-layer materials read the layer\'s shared uniform', (RW.match(/uLayer = atlas\.layer >= 0 \? IMPA\.H\.layerU\(atlas\.layer\)/g) || []).length === 2 && !/uLayer = \{ value: atlas\.layer \}/.test(RW)],
    ['the bake writes the per-series floor on its check and judges it through IMPA.H', /const shout = c => \{ if \(c\) c\.floor = IMPA\.H\.floorOf\(tag\);/.test(bake) && /if \(c && IMPA\.H\.bad\(c\)\)/.test(bake) && !/c\.cover < 0\.005/.test(RW)],
    ['IMPA.set writes the diameter through the hold', /d\[o \+ 1\] = IMPA\.H\.diamOf\(layer, diam\)/.test(RW)],
    ['no held sheet in a stand card', /if \(!a \|\| IMPA\.H\.held\(a\.layer\)\) return null/.test(comp)],
    ['no held sheet on the hangar\'s wall', /IMPA\.H\.held\(a\.layer\)\) continue/.test(side)],
    ['build.js loads imp_hold.js before render_world.js', BJ.indexOf("'imp_hold.js'") > 0 && BJ.indexOf("'imp_hold.js'") < BJ.indexOf("'render_world.js',")],
  ];
  const bad = rows.filter(r => !r[1]).map(r => r[0]);
  ok(!bad.length, '7 wired in render_world.js and build.js (' + rows.length + ' source rows)', bad.length ? 'MISSING: ' + bad.join('; ') : rows.length + ' of ' + rows.length);
} catch (e) { fails++; console.log('FAIL threw: ' + (e && e.stack || e)); }
console.log('GATE IMPHOLD: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);
