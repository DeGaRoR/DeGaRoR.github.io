#!/usr/bin/env node
// GATE EVENPRES (Garage, 30 Dec 2026; WS-847, A0's rows) - ?evenpres=1, the last pass kept back: aa_resolve.js render() keeps the
// resolve + S.post + S.tap of a picture whose work ended before its next refresh, and app.js loop() presents it in the pacer's
// refused refresh (or first in the next frame if one is still pending). Every picture whose work stays under two refreshes then
// reaches the canvas at the same place in the rhythm: shown exactly two refreshes after the last one, the 1/3 pairs gone.
//
// A MODELLED BROWSER (GATE PACETRAP's, 29 Dec, carried to the canvas): a 60 Hz screen; a refresh that passed while the page worked is
// handed out the moment it stops, with its own (old) time; a refresh under 2.5 ms after a canvas draw left the page is skipped.
// THE SCREEN: a task that drew to the canvas is shown at the first refresh its picture reaches - the task's end plus THE SCREEN'S TAIL
// (below: Perf's trace, 3.8 / 5.0 / 6.8 ms, less a 1.5 ms deadline), and 0.5 ms after the GPU has
// done the picture (an optional GPU tail); two in one refresh: the later one; the screen holds a picture until the next. The gate
// counts what the SCREEN shows (each picture's time on it, in refreshes) - never the recorder's frame times alone.
//
// The rows (A0 30 Dec):
//   1. a 60 Hz screen, picture work 10-30 ms: on = every picture shown exactly 2 refreshes, none lost; off = the 1 / 3 pairs (or the
//      gate proves nothing). Counted on the SCREEN; red if the recorder's gain outruns the screen's by more than 2 points. Also with a
//      GPU tail, and with a busy compositor that misses one in-between refresh in 14 (the pending pass presented first: none lost).
//   2. never more than one refresh later than off, picture by picture (a picture off shows and on loses: later for ever); work over a
//      refresh not later at all.
//   3. off = the same calls in the same order as TODAY: the renderer's calls in render(), the browser's in the loop's head, and the
//      screen - against TV2b's own PACE, loop head and render() (tools/fixtures/evenpres_today.txt, pinned at d8d0841379; re-pinned
//      only when those change for another reason, and said so).
//   4. nothing kept back where it must not be: the 60 cap, no cap, a rig's clock, the garage, pause, photo mode, a screenshot, a hidden
//      tab; holdRender (the shader guard's held frame) never reaches the screen; resize, a tier change and a lost context drop (or
//      present) a pending pass; a pending picture across a hidden tab is presented or dropped, never shown stale after the return.
//   5. A NEGATIVE for each: a planted fault turns its row red (rows 1-4 and 6 run on the fault and must FAIL there).
//   6. (A0 30 Dec) the head of a drawn callback is only a safety net: a kept picture presented there counted, 0 over the whole range of
//      work (a 0-29 ms ramp, 10-30, runs of heavy pictures, work jumping 10 / 45 ms, the pacer's 20-fps mode); up to 28 ms (started on
//      time) shown exactly 2 refreshes after its own, 30 ms or more never later than off.
// PERF'S SHAPE (claude/perf-evenpres-1 28aa16ba20, the deadline 10fb928fd6: aa.render(scene, camera, keepBy) keeps only before PACE.keepUntil(4)): the keep decided at the loop's render call (evenMayKeep, EVK, PACE.mayKeep) - that
// site lifted whole, with the glare line, render's lastPass() and the api's kept / keptAge / keptAlso; the kept picture presented at
// the head of every callback; a pending one dropped by buildRT / disposeRT (resize, tier) and the hidden / lost-context listeners.
//
// THE CODE UNDER TEST: lifted as written - PACE and the loop's head from app.js (as GATE PACETRAP lifts them), render() and the kept
// pass's functions from aa_resolve.js (NAMES below: Perf's). Until the switch's code is there the gate FAILS on that row and says so.
// EVENPRES_SELFTEST=1: every row and every negative on the gate's own REFERENCE of the plan's simplest form, built on TODAY's code
// (the model's proof, never the switch's) - it must PASS whatever app.js holds.
//   EVENPRES_APP=<app.js> EVENPRES_AA=<aa_resolve.js> node tools/_evenpres_check.js   (other files: the planted faults)
'use strict';
const fs = require('fs'), path = require('path');
const SELF = process.env.EVENPRES_SELFTEST === '1';
const appSrc = fs.readFileSync(process.env.EVENPRES_APP || path.join(__dirname, '..', 'src', 'viewer', 'app.js'), 'utf8');
const aaSrc = fs.readFileSync(process.env.EVENPRES_AA || path.join(__dirname, '..', 'src', 'viewer', 'aa_resolve.js'), 'utf8');
// Perf's names (the WS-847 branch): the kept pass's functions in aa_resolve.js, the switch's word in the URL
// THE SCREEN'S TAIL (Perf's trace, 1775 real pictures, A0 30 Dec): a picture leaves for the screen 3.8 / 5.0 / 6.8 ms (10 / 50 / 90 %)
// after its script ends; work under ~29.5 ms is shown after 2 refreshes, 30-46 ms after 3, never after 1. The model draws each canvas
// task's tail from that spread (piecewise between the three, 3.0 and 8.5 at the ends: an extrapolation) and shows it at the first
// refresh it reaches less a deadline DL after the refresh (1.5 ms: the boundaries at 29.5 and 46 ms with the median tail). FOR GOOD:
// a model with nothing between the script's end and the screen passed a cure that does nothing in reality (evenpres=1) - row 7
// holds the model to the trace and fails if the tail is set to 0.
const TAIL = { at: [[0, 3.0], [0.1, 3.8], [0.5, 5.0], [0.9, 6.8], [1, 8.5]], DL: 1.5 };
const tailMs = (m, scale) => { const u = (m * 0.6180339887498949 + 0.5) % 1, a = TAIL.at; let i = 1; while (i < a.length - 1 && u > a[i][0]) i++;
  return scale * (a[i - 1][1] + (a[i][1] - a[i - 1][1]) * (u - a[i - 1][0]) / (a[i][0] - a[i - 1][0])); };
const NAMES = { present: 'presentKept', drop: 'dropKept', kept: 'kept', word: 'evenpres=1' };
let fails = 0; const verdict = (ok, l) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l); return ok; };
const pct = x => (100 * x).toFixed(1) + ' %';

// ---- the lift ------------------------------------------------------------------------------------------------------------------
// a function's text from `at` to its closing brace (strings, template strings and comments skipped)
function braceSlice(s, at) {
  const i0 = at < 0 ? -1 : s.indexOf('{', at); if (i0 < 0) return null;
  let d = 0, q = null;
  for (let i = i0; i < s.length; i++) { const c = s[i], n = s[i + 1];
    if (q) { if (c === '\\') { i++; continue; } if (c === q) q = null; continue; }
    if (c === '/' && n === '/') { i = s.indexOf('\n', i); if (i < 0) return null; continue; }
    if (c === '/' && n === '*') { i = s.indexOf('*/', i + 2) + 1; if (i <= 0) return null; continue; }
    if (c === '"' || c === "'" || c === '`') { q = c; continue; }
    if (c === '{') d++; else if (c === '}' && --d === 0) return s.slice(at, i + 1); }
  return null;
}
const PACE_END = '    W.FLYDIY_PACE = api;\n    return api;\n  })();';
function liftApp(src) {
  const a = src.indexOf('  const PACE = (() => {'), b = src.indexOf(PACE_END, a);
  const h0 = src.indexOf('  let evenT = 0, evenRun = false;'), h1 = src.indexOf('    if (FR) FR.begin(ts, pc);', h0);
  if (!(a > 0 && b > a && h0 > 0 && h1 > h0)) return null;
  // Perf's render site (28aa16ba20): the keep decision where the loop calls aa.render - from `let evenKept = false;` to the end of the
  // line that counts it; and the sun glare's line (hung on the kept picture). null when the switch is not there (TODAY, the reference)
  const s0 = src.indexOf('    let evenKept = false;\n', h1), s1 = s0 < 0 ? -1 : src.indexOf('    if (EVENPRES) { if (evenKept) PRES.kept++;', s0);
  const s2 = s1 < 0 ? -1 : src.indexOf('\n', s1);
  const g = /\n([ \t]*if \(evenKept\) aa\.keptAlso\([^\n]*\n[ \t]*else SKY_GLARE\.render\(renderer\);)/.exec(src.slice(s2 < 0 ? 0 : s2));
  return { pace: src.slice(a, b + PACE_END.length), head: src.slice(h0, h1), site: s2 > s0 && s0 > 0 ? src.slice(s0, s2 + 1) : null, glare: g ? g[1] : null };
}
const fnOf = (src, k) => { const m = new RegExp('\\n([ \\t]*)function ' + k + '\\s*\\(').exec(src); return m ? braceSlice(src, m.index + 1) : null; };
// the api's lines for the kept picture (kept / keptAge / keptAlso: arrow members of the returned object), as written
function apiOf(src) { const i = src.indexOf('\n      ' + NAMES.present + ', ' + NAMES.drop + ', '); if (i < 0) return null;
  const j = src.indexOf('keptStats: () => Object.assign({}, S.ks),', i); return j < 0 ? null : src.slice(i + 1, j) + 'keptStats: () => Object.assign({}, S.ks),'; }
function liftAA(src) { const render = fnOf(src, 'render'); return render ? { render, last: fnOf(src, 'lastPass'), present: fnOf(src, NAMES.present), drop: fnOf(src, NAMES.drop), api: apiOf(src) } : null; }
// TODAY: TV2b's own PACE, loop head and render() (pinned)
const TODAY = (() => { const t = fs.readFileSync(path.join(__dirname, 'fixtures', 'evenpres_today.txt'), 'utf8'), sec = {};
  const re = /^@@EVENPRES (\w+)@@\n/mg; let m, last = null, at = 0;
  while ((m = re.exec(t))) { if (last) sec[last] = t.slice(at, m.index); last = m[1]; at = m.index + m[0].length; }
  return sec.pace && sec.head && sec.render ? { pace: sec.pace.replace(/\n$/, ''), head: sec.head, render: sec.render.replace(/\n$/, '') } : null; })();

// ---- THE REFERENCE (the plan's simplest form, on today's code: the selftest and the negatives' faults - never the switch) -------
// render() keeps the pass at the held-frame test when the app says it may (S.keep: the switch, the 30 cap, no rig clock, not the
// garage / pause / photo / screenshot, the tab shown, the work ended before its next refresh); presentKept() draws it (dropped if older
// than 3 refreshes: a return never shows it stale); the head presents in the refused refresh and first in a drawn frame
const REF = {
  keepAt: "      if (S.hold && S.hold()) { S.held = (S.held || 0) + 1; return 'held'; }",
  keepCut: "\n      if (S.keep && S.keep()) { S.kept = { camera, t: performance.now() }; return 'kept'; }",
  present: "    function presentKept() { if (!S.kept) return false; const camera = S.kept.camera, age = performance.now() - S.kept.t; S.kept = null;\n" +
    "      if (age > STALE) return false;\n      renderer.render(S.fsScene, S.fsCam); if (S.post) S.post(renderer, camera, S.rt); if (S.tap) S.tap(renderer, camera, S.rt); return true; }",
  drop: "    function dropKept() { S.kept = null; }",
  refused: "    if (!pc) {                         // the cap: this refresh is not ours\n",
  refusedCut: "      if (aa && aa.kept && aa.kept()) aa.presentKept();   // EVEN-PRES: the kept pass in the refused refresh\n",
  drawnAt: "    if (evenT) { clearTimeout(evenT); evenT = 0; }   // (a refresh came in time after all)\n",
  drawnCut: "    if (aa && aa.kept && aa.kept()) aa.presentKept();     // EVEN-PRES: still pending - first in this frame\n",
};
function refSources(fault) {   // fault: one name or several joined by '+'
  const has = f => String(fault || '').split('+').includes(f);
  const T = TODAY; if (!T || !T.render.includes(REF.keepAt) || !T.head.includes(REF.refused) || !T.head.includes(REF.drawnAt)) return null;
  const render = has('keepNoHeldTest') ? T.render.replace(REF.keepAt, REF.keepCut.trim() + '\n' + REF.keepAt) : T.render.replace(REF.keepAt, REF.keepAt + REF.keepCut);
  let head = T.head;
  if (!has('noRefusedPresent')) head = head.replace(REF.refused, REF.refused + REF.refusedCut);
  if (!has('noPendingFirst')) head = head.replace(REF.drawnAt, REF.drawnAt + REF.drawnCut);
  return { pace: T.pace, head, render, present: has('noStaleDrop') ? REF.present.replace('if (age > STALE) return false;', '') : REF.present, drop: REF.drop, ref: true,
    may: has('keepAlways') ? 'ALWAYS' : has('ignoreStates') ? 'NOSTATES' : has('keepOff') ? 'OFFTOO' : 'REF' };
}

// ---- the modelled browser + the page -------------------------------------------------------------------------------------------
// st: { on, work(n), gpu(n), hz, fps, rig, garage, paused, photo, shot, held(n), skip(k), seconds, events: [{ at, ev, whenKept }] }
function run(code, st) {
  const hz = st.hz || 60, iv = 1000 / hz, V = k => 100 + k * iv, PIPE = 2.5, PRES = 0.5, TSC = st.tailScale == null ? 1 : st.tailScale;   // (PRES: the GPU's own hand-over, after its tail)
  let tailN = 0, tails = [];
  const clk = { t: 100 }, q = { raf: null, timers: [] }, calls = [], draws = [], screen = [], atEvent = [];
  let served = 0, lastEnd = -1e9, canvasId = null, canvasDrawn = false, gpuReady = 0, picN = 0;
  const fpsPref = st.fps == null ? 30 : st.fps;
  const window = { navigator: { webdriver: !!st.rig, userAgent: 'Chrome' }, location: { search: st.on ? '?' + NAMES.word : '' },
    localStorage: { getItem: () => JSON.stringify({ pv: 16, fps: fpsPref, fpsOwn: true }) } };
  const lis = {}, performance = { now: () => clk.t }, document = { hidden: false, addEventListener: (ev, f) => { lis[ev] = f; } };
  function Cam() { this.matrix = { copy() {} }; this.matrixWorld = { copy() {} }; } Cam.prototype.clone = function () { return new Cam(); }; Cam.prototype.copy = function () { return this; };
  const CAM = new Cam(), SKY_GLARE = { render: () => { log.push('glare:' + (target ? 'rt' : 'canvas')); } };
  let cap20 = 0, at20 = 0, fr20 = 0;
  // st.at20: THE PACER AT 20 FROM THE START - STEADY-20's state set in PACE's own lifted text (cap 20, the hold for good); the mode's
  // code (frame's cap, mayKeep, keepUntil) then runs as written. (This browser hands a passed refresh out with its OLD time, GATE
  // PACETRAP's, so the pacer never reads the misses that take it down; GATE STEADY20 proves the descent on its own screen - evsw-3)
  const PIN = 'cap: 0, win: [], holdUp: 0, tries: 0, trial: null,', paceTxt = st.at20 ? code.pace.replace(PIN, 'cap: 20, win: [], holdUp: 1e12, tries: 0, trial: null,') : code.pace;
  const pinned = !st.at20 || paceTxt !== code.pace;
  const requestAnimationFrame = f => { calls.push('raf'); q.raf = f; };
  const setTimeout = (f, ms) => { calls.push('timeout'); q.timers.push({ f, at: clk.t + ms }); return q.timers.length; };
  const clearTimeout = id => { calls.push('clear'); if (q.timers[id - 1]) q.timers[id - 1].dead = true; };
  let target = null; const RT = { rt: true }, log = [];
  const renderer = { getRenderTarget: () => target, setRenderTarget: t => { target = t; log.push('target:' + (t ? 'rt' : 'canvas')); },
    render: (scene) => { const to = target ? 'rt' : 'canvas'; log.push('render:' + (scene === 'FS' ? 'fs' : 'scene') + ':' + to);
      if (scene === 'FS' && !target) { canvasDrawn = true; canvasId = S.cur; } },
    getContext: () => ({}), domElement: { addEventListener: (ev, f) => { lis[ev] = f; } } };
  const S = { rt: RT, fsScene: 'FS', fsCam: 'FSCAM', floor: 0, pre: null, overlay: null, cur: null, kCam: null, ks: { kept: 0, shown: 0, dropped: 0, over: 0 },
    post: () => { log.push('post'); }, tap: () => { log.push('tap'); }, hold: () => !!(st.held && st.held(picN)), keep: null };
  const AUTO = { on: false }, autoTick = () => {}, STALE = 3 * iv;
  // (Perf's api lines when lifted - kept / keptAge / keptAlso as written; else the reference's own kept())
  const aa = new Function('renderer', 'S', 'AUTO', 'autoTick', 'window', 'performance', 'document', 'STALE',
    code.render + '\n' + (code.last || '') + '\n' + (code.present || '') + '\n' + (code.drop || '') + '\n' +
    'return { render, ' + (code.api ? code.api : (code.present ? NAMES.present + ', ' : '') + (code.drop ? NAMES.drop + ', ' : '') + NAMES.kept + ': () => !!S.kept,') + ' target: () => S.rt || null, S };')(
    renderer, S, AUTO, autoTick, window, performance, document, STALE);
  // the reference's decision where the render is called (the switch's own is Perf's, in the code under test)
  const evenOn = /[?&]evenpres=1/.test(window.location.search);
  let ts0 = 0;
  if (code.ref) S.keep = () => {
    if (code.may === 'ALWAYS') return evenOn;                                     // (the switch still read: a fault that kept off too would make off as late as on, and row 2 compares them)
    if (code.may === 'OFFTOO') return clk.t < ts0 + iv;
    if (!evenOn || fpsPref !== 30) return false;
    if (code.may !== 'NOSTATES' && (window.navigator.webdriver || st.garage || st.paused || st.photo || st.shot || document.hidden)) return false;
    return clk.t < ts0 + iv;                                                     // the work ended before its next refresh
  };
  // a drawn frame: its work, then the render as the loop calls it - Perf's site lifted as written (code.site: the keep decision, the
  // render, the glare), or today's plain call (TODAY, the reference); st.feed: the pacer's end() told the work (STEADY-20 reads it)
  const drawn = (ts, pc) => { picN++; ts0 = ts; draws.push({ n: picN, ts, start: clk.t }); S.cur = picN; clk.t += st.work(picN);
    if (code.site) L.site('P' + picN, CAM, st); else { aa.render('P' + picN, CAM); SKY_GLARE.render(renderer); }
    gpuReady = clk.t + (st.gpu ? st.gpu(picN) : 0);
    if (st.feed) L.PACE.end(st.work(picN), 0, (pc && pc.steps) || 1, ts, 0);
    if (st.at20) { fr20++; if (L.PACE.state().steady.cap === 20) at20++; } };
  const siteFn = !code.site ? '' : '\n  function site(scene, camera, st) {\n    const inGarage = !!st.garage, introAt = 0, inShed = false, userPaused = !!st.paused, photoOn = !!st.photo, photoGrab = !!st.shot;\n' +
    '    const relHold = false, holdRender = false, garageScene = () => scene, seatCullRestore = () => {}; let framePresented = false;\n' + code.site +
    (code.glare ? code.glare + '\n' : '    SKY_GLARE.render(renderer);\n') + '  }';
  const L = new Function('window', 'performance', 'document', 'requestAnimationFrame', 'setTimeout', 'clearTimeout', 'drawn', 'aa', 'renderer', 'SKY_GLARE',
    paceTxt + '\n  const perfNow = () => performance.now(), POSE_LERP = { back() {} };\n' + code.head + '\n    drawn(ts, pc);\n  }' + siteFn + '\n  return { loop, PACE' + (code.site ? ', site' : '') + ' };')(
    window, performance, document, requestAnimationFrame, setTimeout, clearTimeout, drawn, aa, renderer, SKY_GLARE);
  const task = (f, arg) => { canvasDrawn = false; log.push('|task'); f(arg);
    if (canvasDrawn) { lastEnd = clk.t; const tl = tailMs(++tailN, TSC); tails.push(tl);
      screen.push({ k: Math.ceil((Math.max(clk.t + tl - TAIL.DL, gpuReady + PRES) - 100) / iv - 1e-9), id: canvasId, t: clk.t }); } };
  task(L.loop, clk.t);
  const END = 100 + (st.seconds || 60) * 1000; let hidden = false;
  const evs = (st.events || []).slice();
  while (clk.t < END) {
    if (evs.length && clk.t >= 100 + evs[0].at && (!evs[0].whenKept || aa[NAMES.kept]())) { const e = evs.shift();
      atEvent.push({ ev: e.ev, kept: aa[NAMES.kept](), n: aa[NAMES.kept]() ? picN : null, t: clk.t });
      if (e.ev === 'hide') { document.hidden = true; hidden = true; } else if (e.ev === 'show') { document.hidden = false; hidden = false; }
      if (lis.visibilitychange) lis.visibilitychange(); }
    const tm = q.timers.find(x => !x.dead && x.at <= clk.t); if (tm) { tm.dead = true; task(tm.f); continue; }
    const f = q.raf;
    if (hidden) { clk.t += iv; served = Math.floor((clk.t - 100) / iv); continue; }   // a hidden tab: no animation frames
    if (!f) { const nt = q.timers.filter(x => !x.dead).map(x => x.at).sort((a, b) => a - b)[0]; if (nt == null) break; clk.t = nt; continue; }
    q.raf = null;
    const missed = Math.floor((clk.t - 100) / iv + 1e-9);
    if (missed > served) { served = missed; clk.t += 0.1; task(f, V(missed)); continue; }
    let k = served + 1; if (V(k) - lastEnd < PIPE && V(k) > lastEnd) k++;
    if (st.skip && st.skip(k)) k++;                                              // a busy compositor misses a refresh
    const nt = q.timers.filter(x => !x.dead).map(x => x.at).sort((a, b) => a - b)[0];
    if (nt != null && nt < V(k)) { clk.t = nt; q.raf = f; continue; }
    served = k; clk.t = V(k) + 0.3; task(f, V(k));
  }
  const byK = []; for (const s of screen) { if (byK.length && byK[byK.length - 1].k >= s.k) byK[byK.length - 1] = s; else byK.push(s); }
  const onScr = byK.slice(30, -1).map((s, i) => byK[i + 31].k - s.k);
  const rec = draws.slice(31).map((d, i) => Math.round((d.ts - draws[i + 30].ts) / iv));
  const shownOf = new Map(); for (const s of byK) if (!shownOf.has(s.id)) shownOf.set(s.id, s.k);
  const lat = new Map(); for (const d of draws) lat.set(d.n, shownOf.has(d.n) ? shownOf.get(d.n) - Math.round((d.ts - 100) / iv) : Infinity);
  const held = st.held ? draws.filter(d => st.held(d.n)).length : 0, lost = draws.slice(30, -2).filter(d => !shownOf.has(d.n) && !(st.held && st.held(d.n))).length;
  const hist = a => { const h = { 1: 0, 2: 0, 3: 0, '4+': 0 }; for (const x of a) h[x >= 4 ? '4+' : x <= 1 ? 1 : x] += 1; return h; };
  // keptTasks: a task whose scene pass had no resolve onto the canvas AFTER it; headDrawn: a task that put a pending picture on the
  // canvas BEFORE its own scene pass (presented at the head of a drawn callback: shown only once that callback's work is done)
  let keptTasks = 0, headDrawn = 0; { let sc = false, fsd = false, fsFirst = false, hd = false;
    for (const e of log.concat('|task')) { if (e === '|task') { if (sc && !fsd) keptTasks++; if (hd) headDrawn++; sc = fsd = fsFirst = hd = false; continue; }
      if (e === 'render:scene:rt') { if (fsFirst) hd = true; sc = true; fsd = false; } if (e === 'render:fs:canvas') { if (!sc) fsFirst = true; fsd = true; } } }
  return { onScr, rec, hS: hist(onScr), two: onScr.filter(x => x === 2).length / Math.max(1, onScr.length), twoRec: rec.filter(x => x === 2).length / Math.max(1, rec.length),
    lat, screen: byK, shownIds: new Set(byK.map(s => s.id)), draws, calls, log, keptTasks, headDrawn, cap20, at20, fr20, pinned, tails, atEvent, held, lost, n: draws.length };
}

// ---- the rows ------------------------------------------------------------------------------------------------------------------
const work10_30 = n => 10 + 20 * Math.abs(Math.sin(n * 0.7 + 0.3));              // 10-30 ms, over the whole span
const forest = n => 20 + 11 * Math.abs(Math.sin(n * 0.7)) + (n % 4 ? 0 : 3);       // 20-34 ms (GATE PACETRAP's forest pass)
const hs = h => h[1] + ' / ' + h[2] + ' / ' + h[3] + ' / ' + h['4+'];
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function rows(code, tag, textSrc) {
  const R = {}; const say = (k, ok, l) => { R[k] = (R[k] !== false) && ok; if (tag) verdict(ok, l); };
  // 1. the screen evens out (counted on the screen)
  const off = run(code, { on: false, work: work10_30 }), on = run(code, { on: true, work: work10_30 });
  say(1, off.hS[1] > 0.1 * off.onScr.length && off.hS[3] > 0.1 * off.onScr.length, '1. the fault is there with the switch off: on the screen ' + hs(off.hS) + ' (1 / 2 / 3 / 4+ refreshes)');
  say(1, on.two >= 0.995 && on.lost === 0, '1. switched on, work 10-30 ms: ' + pct(on.two) + ' of the pictures shown exactly 2 refreshes (' + hs(on.hS) + '), ' + on.lost + ' lost');
  say(1, (on.twoRec - off.twoRec) <= (on.two - off.two) + 0.02, '1. the recorder does not outrun the screen: recorder ' + pct(off.twoRec) + ' to ' + pct(on.twoRec) + ' twos, screen ' + pct(off.two) + ' to ' + pct(on.two));
  const ong = run(code, { on: true, work: n => 0.7 * work10_30(n), gpu: n => 0.3 * work10_30(n) });   // (10-30 ms in all: 70 % script, 30 % GPU after it)
  say(1, ong.two >= 0.99 && ong.lost === 0, '1. the same 10-30 ms with 30 % of it the GPU\'s, after the script: ' + pct(ong.two) + ' shown exactly 2 refreshes (' + hs(ong.hS) + '), ' + ong.lost + ' lost');
  const ons = run(code, { on: true, work: n => 10 + 5 * Math.abs(Math.sin(n)), skip: k => k % 7 === 3 });   // (both parities: the refused refreshes and the drawn ones)
  say(1, ons.lost === 0 && ons.hS['4+'] === 0, '1. a busy compositor missing a refresh in 7, work 10-15 ms: ' + ons.lost + ' pictures lost, ' + ons.hS['4+'] + ' shown 4 refreshes or more (' + hs(ons.hS) + ')');
  // 2. never more than one refresh later than off; work over a refresh not later at all
  for (const [nm, w] of [['10-30 ms', work10_30], ['light 5 ms', () => 5], ['20-34 ms', forest], ['40 ms', () => 40], ['31-33 ms', n => 31 + 2 * Math.abs(Math.sin(n * 1.3))]]) {
    const a = run(code, { on: false, work: w }), b = run(code, { on: true, work: w });
    let worst = -9, overLate = 0, overN = 0;
    for (const [n, lb] of b.lat) { const la = a.lat.get(n); if (la == null || la === Infinity || n <= 30 || n >= b.n - 2) continue; worst = Math.max(worst, lb - la); if (w(n) > 1000 / 60) { overN++; if (lb > la) overLate++; } }
    say(2, worst <= 1 && overLate === 0, '2. work ' + nm + ': at most ' + (worst === Infinity ? 'LOST (a picture off shows, on never)' : worst + ' refresh') + ' later than off, ' + overLate + ' of ' + overN + ' pictures with work over a refresh later' + (overN ? '' : ' (none over a refresh at this load: the first clause alone)'));
  }
  // 3. off = today's calls, today's order, today's screen
  for (const [nm, x] of [['10-30 ms', { work: work10_30 }], ['40 ms', { work: () => 40 }], ['the shader guard holding a frame in 17', { work: work10_30, held: n => n % 17 === 0 }], ['the 60 cap', { work: () => 8, fps: 60 }]]) {
    const a = run(TODAY, Object.assign({ on: false }, x)), b = run(code, Object.assign({ on: false }, x));
    say(3, same(a.log, b.log) && same(a.calls, b.calls) && same(a.screen, b.screen),
      '3. off, ' + nm + ': the renderer\'s ' + b.log.length + ' calls, the browser\'s ' + b.calls.length + ' and the screen\'s ' + b.screen.length + ' pictures ' + (same(a.log, b.log) && same(a.calls, b.calls) && same(a.screen, b.screen) ? 'as today' : 'NOT as today'));
  }
  // 4. nothing kept where it must not be
  for (const [nm, x] of [['the 60 cap', { fps: 60 }], ['no cap', { fps: 'off' }], ['a rig\'s clock', { rig: true }], ['the garage', { garage: true }], ['pause', { paused: true }],
    ['photo mode', { photo: true }], ['a screenshot', { shot: true }]]) {
    const b = run(code, Object.assign({ on: true, work: work10_30 }, x));
    say(4, b.keptTasks === 0, '4. ' + nm + ': ' + b.keptTasks + ' passes kept back');
  }
  const bh = run(code, { on: true, work: () => 12, held: n => n % 5 === 0 });
  const heldShown = bh.draws.filter(d => d.n % 5 === 0 && bh.shownIds.has(d.n)).length;
  say(4, heldShown === 0, '4. holdRender (the shader guard\'s held frame): ' + heldShown + ' of ' + bh.held + ' held pictures reached the screen');
  const hid = run(code, { on: true, work: () => 12, events: [{ at: 20000, ev: 'hide', whenKept: true }, { at: 21000, ev: 'show' }] });
  const e0 = hid.atEvent[0], back = hid.atEvent[1], stale = !!(e0 && e0.n != null && back && hid.screen.some(s => s.id === e0.n && s.t >= back.t));
  say(4, !!(e0 && e0.kept) && !stale, '4. a hidden tab with a pass pending (' + (e0 && e0.kept ? 'picture ' + e0.n : 'NONE pending: the row proves nothing') + '): ' + (stale ? 'the old picture SHOWN after the return' : 'never shown stale after the return'));
  if (textSrc) {   // resize, tier change, lost context (aa_resolve.js / app.js: not run by the model, read)
    // (directly, or through the target's rebuild it calls: buildRT / disposeRT dropping it - Perf's way, a pending picture dies with its target)
    const drops = f => !!f && (f.includes(NAMES.drop + '(') || f.includes(NAMES.present + '(') || /if \(S\.kept\) \{ S\.kept = null;/.test(f));
    for (const k of ['setSize', 'setTier']) { const f = fnOf(textSrc.aa, k), via = ['buildRT', 'disposeRT'].filter(r => f && f.includes(r + '(') && drops(fnOf(textSrc.aa, r)));
      say(4, drops(f) || via.length > 0, '4. ' + k + '() drops (or presents) a pending pass' + (drops(f) ? '' : via.length ? ' (through ' + via.join(', ') + ')' : ': NOT')); }
    const lostAt = [textSrc.aa, textSrc.app].map(s => { const i = s.indexOf('webglcontextlost'); return i < 0 ? '' : s.slice(i, i + 600); }).join('');
    say(4, !!lostAt && (lostAt.includes(NAMES.drop) || lostAt.includes(NAMES.present)), '4. a lost context drops (or presents) a pending pass (within the webglcontextlost handler)');
  }
  // 6. (A0 30 Dec) THE HEAD OF A DRAWN CALLBACK IS ONLY A SAFETY NET: a kept picture put on the canvas before that callback's own scene
  //    pass reaches the screen only after its work - counted, and it must be 0 over the whole range of work (a busy compositor that
  //    misses a refresh, row 1, is the net's one job). Keep only where a refused refresh is sure to come first: work up to ~29 ms is
  //    shown exactly 2 refreshes after its own, anything longer at the same refresh as off, never later.
  const jump8 = [10, 45, 12, 40, 30, 45, 10, 28];
  for (const [nm, w, x] of [['0-29 ms, a ramp', n => 1 + (n * 7.3) % 28, {}], ['10-30 ms', work10_30, {}],
    ['runs of heavy pictures (12 in 40 at 38-45 ms)', n => (n % 40 < 12 ? 38 + 7 * Math.abs(Math.sin(n)) : 12 + 10 * Math.abs(Math.sin(n))), {}],
    ['jumping 10 / 45 ms', n => (n % 2 ? 10 : 45), {}], ['jumping 10-45 ms', n => jump8[n % 8], {}],
    ['20-fps mode (the pacer at 20, 38-42 ms, the work told)', n => 40 + 2 * Math.sin(n), { feed: true, at20: true }]]) {
    const a = run(code, Object.assign({ on: false, work: w }, x)), b = run(code, Object.assign({ on: true, work: w }, x));
    let two = 0, twoN = 0, later = 0, longN = 0; const late0 = new Map(b.draws.map(d => [d.n, d.start - d.ts]));   // (a callback that started late - a passed refresh handed out after a heavy picture - is no test of the +2)
    for (const [n, lb] of b.lat) { const la = a.lat.get(n); if (la == null || la === Infinity || n <= 30 || n >= b.n - 2) continue;
      if (!x.feed && w(n) <= 28 && late0.get(n) < 1) { twoN++; if (lb === 2) two++; } if (w(n) >= 30) { longN++; if (lb > la) later++; } }
    const ok20 = !x.at20 || (b.pinned && b.fr20 > 0 && b.at20 === b.fr20);
    say(6, b.headDrawn === 0 && two === twoN && later === 0 && b.lost === 0 && ok20, '6. ' + nm + ': ' + b.headDrawn + ' pictures presented at the head of a drawn callback, ' +
      (x.feed ? '' : two + ' of ' + twoN + ' up to 28 ms (started on time) shown exactly 2 refreshes, ') + later + ' of ' + longN + ' of 30 ms or more later than off, ' + b.lost + ' lost' +
      (x.at20 ? (!b.pinned ? ' - STEADY-20\'s state line NOT FOUND in PACE: the row proves nothing' : b.at20 === b.fr20 ? ' (the pacer at 20 for all ' + b.fr20 + ' pictures)' : ' - the pacer at 20 for only ' + b.at20 + ' of ' + b.fr20 + ' pictures: the row proves nothing') : ''));
  }
  return R;
}

// 7. THE MODEL HELD TO THE TRACE (Perf's 1775 real pictures, A0 30 Dec): today's code, the switch off, a steady load - work of
//    18 / 22 / 26 ms every picture shown after 2 refreshes, 31 / 32.5 ms after 3, and 38 / 42 ms (each after a 10 ms one, so its
//    script starts on its refresh) after 3; none after 1; counted on pictures whose script started on its refresh; the tail's median
//    4.5-5.5 ms
//    scale 0 (nothing between the script's end and the screen) must turn it red - its own negative, below
function calib(scale, tag) {
  let ok = true;
  for (const [w, want, alt] of [[18, 2], [22, 2], [26, 2], [31, 3], [32.5, 3], [38, 3, 1], [42, 3, 1]]) {
    const r = run(TODAY, { on: false, work: alt ? n => (n % 2 ? 10 : w) : () => w, tailScale: scale });
    const ls = r.draws.filter(d => d.n > 30 && d.n < r.n - 2 && d.start - d.ts < 1 && (!alt || d.n % 2 === 0)).map(d => r.lat.get(d.n)), hit = ls.filter(x => x === want).length, one = ls.filter(x => x <= 1).length;
    const med = r.tails.slice().sort((a, b) => a - b)[r.tails.length >> 1] || 0, k = hit === ls.length && ls.length > 50 && one === 0 && med >= 4.5 && med <= 5.5;
    ok = ok && k; if (tag) verdict(k, '7. the trace: work ' + w + ' ms - ' + hit + ' of ' + ls.length + ' pictures shown after ' + want + ' refreshes, ' + one + ' after 1, the tail\'s median ' + med.toFixed(1) + ' ms');
  }
  return ok;
}

// ---- the run -------------------------------------------------------------------------------------------------------------------
if (!verdict(!!TODAY && !!liftApp(appSrc) && !!liftAA(aaSrc), 'today\'s PACE, loop head and render() (fixtures/evenpres_today.txt) and app.js / aa_resolve.js\'s are there')) { console.log('GATE EVENPRES: FAIL'); process.exit(1); }
let code, textSrc = null;
if (SELF) {
  code = refSources(null);
  console.log('SELFTEST: the rows and their negatives on the gate\'s own REFERENCE (the plan\'s simplest form, on today\'s code) - the model\'s proof, not the switch\'s');
} else {
  const A = liftApp(appSrc), B = liftAA(aaSrc);
  if (!verdict(!!(B.present && B.drop && (appSrc + aaSrc).includes(NAMES.word.split('=')[0])), 'the switch\'s code is in aa_resolve.js / app.js (' + NAMES.present + ', ' + NAMES.drop + ', the word ' + NAMES.word + ')')) {
    console.log('GATE EVENPRES: FAIL (the switch is not there yet; EVENPRES_SELFTEST=1 proves the model)'); process.exit(1); }
  // Perf's shape (28aa16ba20): the keep decided at the loop's render call (the site), render's last pass in lastPass, the api's
  // kept / keptAge / keptAlso, the sun glare hung on the kept picture - every one lifted as written, or the gate says which is missing
  const miss = [['the render site (let evenKept ... PRES.kept++)', A.site], ['the glare line (aa.keptAlso)', A.glare], ['lastPass()', B.last], ['the api lines (kept / keptAge / keptAlso)', B.api]].filter(m => !m[1]).map(m => m[0]);
  if (!verdict(!miss.length, 'the switch\'s pieces lifted: the render site, the glare line, lastPass(), the api lines' + (miss.length ? ' - MISSING: ' + miss.join(', ') : ''))) {
    console.log('GATE EVENPRES: FAIL (the switch\'s shape moved: the lift is to be told)'); process.exit(1); }
  code = { pace: A.pace, head: A.head, site: A.site, glare: A.glare, render: B.render, last: B.last, present: B.present, drop: B.drop, api: B.api, ref: false };
  textSrc = { app: appSrc, aa: aaSrc };
}
if (!verdict(!!code, 'the code under test is lifted')) { console.log('GATE EVENPRES: FAIL'); process.exit(1); }
rows(code, true, textSrc);
calib(1, true);   // 7. the model held to Perf's trace (the screen's tail)
// 5. THE NEGATIVES: each planted fault must turn its row red (on the reference's faults; a fault of the switch's own text where it can be planted)
const neg = [
  [1, 'never kept: the pass always at once (today\'s code with the switch on)', Object.assign({ ref: true, may: 'REF' }, TODAY)],
  [1, 'a drawn frame does not present what is still pending', refSources('noPendingFirst')],
  // (row 2's faults are ones THIS screen can show: the modelled browser hands a passed refresh out the moment the page stops (GATE
  //  PACETRAP's browser), so a pass kept past its refresh is presented 0.1 ms later when a refused refresh follows - selftest 30 Dec, REDS W4;
  //  and the 'keep always' fault must read the switch: kept off too, off was as late as on and row 2, which compares them, saw nothing - evenpres-2)
  [2, 'the kept pass waits for the next drawn frame (not presented in the refused refresh)', refSources('noRefusedPresent')],
  [2, 'work over a refresh kept too, and the kept pass waits for the next drawn frame', refSources('keepAlways+noRefusedPresent')],
  [3, 'kept with the switch off', refSources('keepOff')],
  [4, 'the states not consulted (garage, pause, photo, screenshot, rig, hidden)', refSources('ignoreStates')],
  [4, 'a held frame kept and presented', refSources('keepNoHeldTest')],
  [4, 'a pending pass presented after a return, however old', refSources('noStaleDrop')],
  [6, 'work over a refresh kept too (the safety net does the work: presented at the head of the next drawn callback)', refSources('keepAlways')],
];
// the switch's own text, faulted (real mode): its render call never asked to keep - row 1 must see the 1 / 3 pairs come back; and
// its deadline taken out (keep whatever the work's end: the safety net doing the work) - row 6 must count pictures at a drawn head
if (code.site && code.site.includes('evenKept = may && EVK.run > EVEN_LEAD')) neg.push([1, 'the switch\'s own keep never asked (its text, faulted)', Object.assign({}, code, { site: code.site.replace('evenKept = may && EVK.run > EVEN_LEAD', 'evenKept = false && EVK.run > EVEN_LEAD') })]);
if (code.site && code.site.includes('PACE.keepUntil(EVEN_MARGIN_MS)')) neg.push([6, 'the switch\'s deadline taken out (its text, faulted: keep = true)', Object.assign({}, code, { site: code.site.replace('PACE.keepUntil(EVEN_MARGIN_MS)', 'true') })]);
for (const [row, nm, c] of neg) {
  if (!c) { verdict(false, '5. NEGATIVE for row ' + row + ' (' + nm + '): the fault could not be planted (today\'s code moved: re-pin the fixture)'); continue; }
  const R = rows(c, false, null);
  verdict(R[row] === false, '5. NEGATIVE for row ' + row + ' (' + nm + '): row ' + row + ' goes ' + (R[row] === false ? 'red' : 'GREEN - it cannot catch this'));
}
if (textSrc) {   // the text rows' own negative: the drop taken out of setSize / setTier and the target's rebuild they call (buildRT, disposeRT)
  let aaCut = textSrc.aa;
  for (const k of ['setSize', 'setTier', 'buildRT', 'disposeRT']) { const f = fnOf(aaCut, k); if (!f) continue;
    aaCut = aaCut.replace(f, () => f.split(NAMES.drop + '(').join('NOPE(').split(NAMES.present + '(').join('NOPE(').split('if (S.kept) { S.kept = null;').join('if (S.kept) { S.nope = null;')); }
  const R = rows(code, false, { app: textSrc.app, aa: aaCut });
  verdict(R[4] === false, '5. NEGATIVE for row 4 (setSize / setTier / buildRT / disposeRT without the drop): row 4 goes ' + (R[4] === false ? 'red' : 'GREEN - it cannot catch this'));
}
{ const r7 = calib(0, false); verdict(!r7, '5. NEGATIVE for row 7 (the screen\'s tail set to 0: nothing between the script\'s end and the screen): row 7 goes ' + (!r7 ? 'red' : 'GREEN - it cannot catch this')); }
console.log('GATE EVENPRES: ' + (fails ? 'FAIL (' + fails + ')' : 'PASS'));
process.exit(fails ? 1 : 0);
