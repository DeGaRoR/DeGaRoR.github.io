#!/usr/bin/env node
// GATE EVENPRES (Garage, 30 Dec 2026; WS-847, A0's rows) - ?evenpres=2 (Perf Lead, claude/perf-evenpres2-1 a1e4794e1e): A CONSTANT 3.
// On Perf's trace of 1775 real pictures a picture leaves for the screen 3.8 / 5.0 / 6.8 ms after its script ends, so work under ~29.5 ms
// is shown after 2 refreshes, 30-46 ms after 3: the uneven gaps are the 2 <-> 3 switches round 29.5 ms. =2, in its HOLD MODE (on when
// the game is near that edge, off again only after a long light run), keeps a picture's last pass (aa_resolve.js: kept only if its scene
// pass ended before the next drawn refresh's deadline less 4 ms), sends it out ALONE at the next DRAWN callback, and runs the next
// picture's work in its OWN task (a MessageChannel message) - so it lands after exactly 3 refreshes. (=1, the refused-callback form,
// does nothing on the real screen and never flies; this gate tests =2.)
//
// A MODELLED BROWSER (GATE PACETRAP's, 29 Dec, carried to the canvas): a 60 Hz screen; a refresh that passed while the page worked is
// handed out the moment it stops, with its own (old) time; a refresh under 2.5 ms after a canvas draw left the page is skipped; a
// posted message runs as its own task before the next refresh. THE SCREEN: a task that drew to the canvas is shown at the first
// refresh its picture reaches - the task's end plus THE SCREEN'S TAIL (below: Perf's trace, less a 1.5 ms deadline), and 0.5 ms after
// the GPU has done the picture (an optional GPU tail); two in one refresh: the later one; the screen holds a picture until the next.
// The gate counts what the SCREEN shows - never the recorder's frame times alone.
//
// The rows (A0 30 Dec):
//   1. constant 3: work 20-38 ms, switched on - the hold on, every picture shown after exactly 3 refreshes (98 % or more, none
//      sooner), none lost; off = the 2 / 3 mix (or the gate proves nothing); the recorder never outruns the screen; a busy compositor
//      missing a refresh in 7 loses nothing; LIGHT scenes (all under 28 ms): no hold, the screen exactly as off.
//   2. picture by picture against the same picture off (A0's ruling 30 Dec: =2 is a constant 3 while the hold is on): a picture off already
//      shows after 3 is never later (work of 30 ms or more on the real screen; 29.5-31.8 ms is the model's tail-made edge, row 7, so the
//      clause reads off's own screen); while the hold is on at most 2 refreshes later and never after a 4th; the hold off: not one later.
//   3. off = the same calls in the same order as TODAY: the renderer's calls, the browser's in the loop's head, and the screen -
//      against TV2b's own PACE, loop head and render() (tools/fixtures/evenpres_today.txt, pinned at d8d0841379).
//   4. nothing kept where it must not be: the 60 cap, no cap, a rig's clock, the garage, pause, photo mode, a screenshot (and with
//      none of those, kept - or the row proves nothing); holdRender never on the screen; a pending picture across a hidden tab never
//      shown stale after the return; resize, a tier change and a lost context drop it (their text, read).
//   6. the hold mode switches rarely (each change is one uneven gap): a ramp in, a ramp out, work jumping 10 / 45 ms and 10-45 ms, a
//      light scene with a heavy picture in 20, the pacer's 20-fps mode - at most 2 changes; and the held picture goes out ALONE: no
//      task puts it on the canvas before a scene pass of its own (the work in the callback would hold the canvas back).
//   7. THE MODEL HELD TO THE TRACE: today's code, off - 18 / 22 / 26 ms after 2 refreshes, 32.5 / 34 / 38 / 42 ms after 3, none
//      after 1, the tail's median 4.5-5.5 ms. The tail set to 0 must turn it red: a model with nothing between the script's end and
//      the screen passed =1, a cure that does nothing in reality.
//   8. the loop never dies between the callback and its task: a hidden tab while the rest is queued, lost messages, a lost context
//      with a picture held - the loop still draws to the end (the watchdog counted).
//   9. DELAY IS NOT SLOWNESS: pictures on the screen per second with the switch on no fewer than off less 1 % (20-38, 24-30 ms, a ramp in,
//      work jumping 10 / 45 ms); its negative: the rest posted late (the frame's work a refresh behind its drawn callback).
//   5. A NEGATIVE for each: a fault planted in the switch's own text turns its row red (keep never asked, the work left in the
//      callback, the hold switching eagerly, the next frame asked only by the rest, the states not consulted, a stale picture shown,
//      kept with the switch off, the drop cut from the resize path; the tail set to 0).
//
// THE CODE UNDER TEST: lifted as written - PACE and the loop's head from app.js (`let evenT` down to FR.begin: the switch's constants,
// evenHoldMode, evenHead2, evenRest2 and the head's split sit there), the loop's render site (`let evenKept = false;` to the line that
// counts it), the glare line and the hold mode's call (`if (EVEN2) evenHoldMode(...)`); render / lastPass / presentKept / dropKept and the
// api lines from aa_resolve.js. Until the switch's code is there the gate FAILS and says so.
// EVENPRES_SELFTEST=1: the model's proof alone - row 7 on today's code and its negative (it must PASS whatever app.js holds).
//   EVENPRES_APP=<app.js> EVENPRES_AA=<aa_resolve.js> node tools/_evenpres_check.js
'use strict';
const fs = require('fs'), path = require('path');
const SELF = process.env.EVENPRES_SELFTEST === '1';
const TRACE = process.env.EVENPRES_TRACE === '1';   // (Perf / A0 30 Dec: row 2's failing pictures printed frame by frame, off beside on; no verdict changes)
const appSrc = fs.readFileSync(process.env.EVENPRES_APP || path.join(__dirname, '..', 'src', 'viewer', 'app.js'), 'utf8');
const aaSrc = fs.readFileSync(process.env.EVENPRES_AA || path.join(__dirname, '..', 'src', 'viewer', 'aa_resolve.js'), 'utf8');
// THE SCREEN'S TAIL (Perf's trace, 1775 real pictures, A0 30 Dec): a picture leaves for the screen 3.8 / 5.0 / 6.8 ms (10 / 50 / 90 %)
// after its script ends; work under ~29.5 ms is shown after 2 refreshes, 30-46 ms after 3, never after 1. The model draws each canvas
// task's tail from that spread (piecewise between the three, 3.0 and 8.5 at the ends: an extrapolation) and shows it at the first
// refresh it reaches less a deadline DL after the refresh (1.5 ms: the boundaries at 29.5 and 46 ms with the median tail). FOR GOOD:
// row 7 holds the model to the trace and fails if the tail is set to 0.
const TAIL = { at: [[0, 3.0], [0.1, 3.8], [0.5, 5.0], [0.9, 6.8], [1, 8.5]], DL: 1.5 };
const tailMs = (m, scale) => { const u = (m * 0.6180339887498949 + 0.5) % 1, a = TAIL.at; let i = 1; while (i < a.length - 1 && u > a[i][0]) i++;
  return scale * (a[i - 1][1] + (a[i][1] - a[i - 1][1]) * (u - a[i - 1][0]) / (a[i][0] - a[i - 1][0])); };
// Perf's names: the kept pass's functions in aa_resolve.js, the switch's word in the URL
const NAMES = { present: 'presentKept', drop: 'dropKept', kept: 'kept', word: 'evenpres=2' };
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
  // the loop's render site: the keep decision where the loop calls aa.render - from `let evenKept = false;` to the end of the line that
  // counts it; the sun glare's line (hung on the kept picture); the hold mode's call (once a finished frame, before PACE.end)
  const s0 = src.indexOf('    let evenKept = false;\n', h1), s1 = s0 < 0 ? -1 : src.indexOf('    if (EVENPRES) { if (evenKept) PRES.kept++;', s0);
  const s2 = s1 < 0 ? -1 : src.indexOf('\n', s1), rest = src.slice(s2 < 0 ? 0 : s2);
  const g = /\n([ \t]*if \(evenKept\) aa\.keptAlso\([^\n]*\n[ \t]*else SKY_GLARE\.render\(renderer\);)/.exec(rest);
  const hl = /\n([ \t]*if \(EVEN2\) evenHoldMode\([^\n]*)/.exec(rest);
  return { pace: src.slice(a, b + PACE_END.length), head: src.slice(h0, h1), site: s2 > s0 && s0 > 0 ? src.slice(s0, s2 + 1) : null, glare: g ? g[1] : null, holdLine: hl ? hl[1] : null };
}
const fnOf = (src, k) => { const m = new RegExp('\\n([ \\t]*)function ' + k + '\\s*\\(').exec(src); return m ? braceSlice(src, m.index + 1) : null; };
// the api's lines for the kept picture (keepNext / kept / keptAge / keptAlso: arrow members of the returned object), as written
function apiOf(src) { const i = src.indexOf('\n      ' + NAMES.present + ', ' + NAMES.drop + ', '); if (i < 0) return null;
  const j = src.indexOf('keptStats: () => Object.assign({}, S.ks),', i); return j < 0 ? null : src.slice(i + 1, j) + 'keptStats: () => Object.assign({}, S.ks),'; }
function liftAA(src) { const render = fnOf(src, 'render'); return render ? { render, last: fnOf(src, 'lastPass'), present: fnOf(src, NAMES.present), drop: fnOf(src, NAMES.drop), api: apiOf(src) } : null; }
// TODAY: TV2b's own PACE, loop head and render() (pinned)
const TODAY = (() => { const t = fs.readFileSync(path.join(__dirname, 'fixtures', 'evenpres_today.txt'), 'utf8'), sec = {};
  const re = /^@@EVENPRES (\w+)@@\n/mg; let m, last = null, at = 0;
  while ((m = re.exec(t))) { if (last) sec[last] = t.slice(at, m.index); last = m[1]; at = m.index + m[0].length; }
  return sec.pace && sec.head && sec.render ? { pace: sec.pace.replace(/\n$/, ''), head: sec.head, render: sec.render.replace(/\n$/, '') } : null; })();

// ---- the modelled browser + the page -------------------------------------------------------------------------------------------
// st: { on, work(n), gpu(n), hz, fps, rig, garage, paused, photo, shot, held(n), skip(k), seconds, tailScale, feed, at20, dropMsg(m),
//       events: [{ at, ev: 'hide' | 'show' | 'lostctx', whenKept, whenQueued }] }
function run(code, st) {
  const hz = st.hz || 60, iv = 1000 / hz, V = k => 100 + k * iv, PIPE = 2.5, PRES = 0.5, TSC = st.tailScale == null ? 1 : st.tailScale;   // (PRES: the GPU's own hand-over, after its tail)
  let tailN = 0; const tails = [];
  const clk = { t: 100 }, q = { raf: null, timers: [] }, msgs = [], calls = [], draws = [], screen = [], atEvent = [];
  let served = 0, lastEnd = -1e9, canvasId = null, canvasDrawn = false, gpuReady = 0, picN = 0, msgN = 0;
  const fpsPref = st.fps == null ? 30 : st.fps;
  const window = { navigator: { webdriver: !!st.rig, userAgent: 'Chrome' }, location: { search: st.on ? '?' + NAMES.word : '' },
    localStorage: { getItem: () => JSON.stringify({ pv: 16, fps: fpsPref, fpsOwn: true }) } };
  const lis = {}, performance = { now: () => clk.t }, document = { hidden: false, addEventListener: (ev, f) => { lis[ev] = f; } };
  function Cam() { this.matrix = { copy() {} }; this.matrixWorld = { copy() {} }; } Cam.prototype.clone = function () { return new Cam(); }; Cam.prototype.copy = function () { return this; };
  let target = null; const RT = { rt: true }, log = [];
  const CAM = new Cam(), SKY_GLARE = { render: () => { log.push('glare:' + (target ? 'rt' : 'canvas')); } };
  let at20 = 0, fr20 = 0;
  // st.at20: THE PACER AT 20 FROM THE START - STEADY-20's state set in PACE's own lifted text (cap 20, the hold for good); the mode's
  // code (frame's cap, mayKeep, keepUntil) then runs as written. (This browser hands a passed refresh out with its OLD time, GATE
  // PACETRAP's, so the pacer never reads the misses that take it down; GATE STEADY20 proves the descent on its own screen - evsw-3)
  const PIN = 'cap: 0, win: [], holdUp: 0, tries: 0, trial: null,', paceTxt = st.at20 ? code.pace.replace(PIN, 'cap: 20, win: [], holdUp: 1e12, tries: 0, trial: null,') : code.pace;
  const pinned = !st.at20 || paceTxt !== code.pace;
  const requestAnimationFrame = f => { calls.push('raf'); q.raf = f; };
  const setTimeout = (f, ms) => { calls.push('timeout'); q.timers.push({ f, at: clk.t + ms }); return q.timers.length; };
  const clearTimeout = id => { calls.push('clear'); if (q.timers[id - 1]) q.timers[id - 1].dead = true; };
  // a MessageChannel: a posted message is its own task, run before the next refresh (st.dropMsg(m): the m-th is lost)
  function MessageChannel() { const ch = this; this.port1 = { onmessage: null };
    this.port2 = { postMessage: () => { calls.push('msg'); msgN++; if (st.dropMsg && st.dropMsg(msgN)) return; msgs.push(() => { if (ch.port1.onmessage) ch.port1.onmessage({ data: 0 }); }); } }; }
  const quiet = { info() {}, log() {}, warn() {}, error() {} };
  const renderer = { getRenderTarget: () => target, setRenderTarget: t => { target = t; log.push('target:' + (t ? 'rt' : 'canvas')); },
    render: (scene) => { const to = target ? 'rt' : 'canvas'; log.push('render:' + (scene === 'FS' ? 'fs' : 'scene') + ':' + to);
      if (scene === 'FS' && !target) { canvasDrawn = true; canvasId = S.cur; } },
    getContext: () => ({}), domElement: { addEventListener: (ev, f) => { lis[ev] = f; } } };
  const S = { rt: RT, fsScene: 'FS', fsCam: 'FSCAM', floor: 0, pre: null, overlay: null, cur: null, kCam: null, keepNext: 0, ks: { kept: 0, shown: 0, dropped: 0, over: 0 },
    post: () => { log.push('post'); }, tap: () => { log.push('tap'); }, hold: () => !!(st.held && st.held(picN)) };
  const AUTO = { on: false }, autoTick = () => {}, STALE = 3 * iv;
  // (the switch's api lines when lifted - keepNext / kept / keptAge / keptAlso as written; today's code has none: kept() false)
  const aa = new Function('renderer', 'S', 'AUTO', 'autoTick', 'window', 'performance', 'document', 'STALE', 'console',
    code.render + '\n' + (code.last || '') + '\n' + (code.present || '') + '\n' + (code.drop || '') + '\n' +
    'return { render, ' + (code.api ? code.api : NAMES.kept + ': () => !!S.kept,') + ' target: () => S.rt || null, S };')(
    renderer, S, AUTO, autoTick, window, performance, document, STALE, quiet);
  // a drawn frame: its work, then the render as the loop calls it - the switch's site lifted as written (the keep decision, the render,
  // the glare), or today's plain call; then the hold mode's call (lifted); st.feed: the pacer's end() told the work
  const drawn = (ts, pc) => { picN++; draws.push({ n: picN, ts, start: clk.t }); S.cur = picN; clk.t += st.work(picN);
    if (code.site) L.site('P' + picN, CAM, st); else { aa.render('P' + picN, CAM); SKY_GLARE.render(renderer); }
    gpuReady = clk.t + (st.gpu ? st.gpu(picN) : 0);
    if (code.holdLine) L.holdTick(ts);
    { const D = draws[draws.length - 1]; D.end = clk.t; D.kept = !!aa[NAMES.kept](); D.hold = !!(window.FLYDIY_PRES && window.FLYDIY_PRES.hold); }   // (the trace only)
    if (st.feed) L.PACE.end(st.work(picN), 0, (pc && pc.steps) || 1, ts, 0);
    if (st.at20) { fr20++; if (L.PACE.state().steady.cap === 20) at20++; } };
  const siteFn = (!code.site ? '' : '\n  function site(scene, camera, st) {\n    const inGarage = !!st.garage, introAt = 0, inShed = false, userPaused = !!st.paused, photoOn = !!st.photo, photoGrab = !!st.shot;\n' +
    '    const relHold = false, holdRender = false, garageScene = () => scene, seatCullRestore = () => {}; let framePresented = false;\n' + code.site +
    (code.glare ? code.glare + '\n' : '    SKY_GLARE.render(renderer);\n') + '  }') +
    (code.holdLine ? '\n  function holdTick(ts) {\n    const tLoop0 = ts;\n' + code.holdLine + '\n  }' : '');
  const L = new Function('window', 'performance', 'document', 'requestAnimationFrame', 'setTimeout', 'clearTimeout', 'drawn', 'aa', 'renderer', 'SKY_GLARE', 'MessageChannel', 'console',
    paceTxt + '\n  const perfNow = () => performance.now(), POSE_LERP = { back() {} };\n' + code.head + '\n    drawn(ts, pc);\n  }' + siteFn +
    '\n  return { loop, PACE' + (code.site ? ', site' : '') + (code.holdLine ? ', holdTick' : '') + ' };')(
    window, performance, document, requestAnimationFrame, setTimeout, clearTimeout, drawn, aa, renderer, SKY_GLARE, MessageChannel, quiet);
  const task = (f, arg) => { canvasDrawn = false; log.push('|task'); f(arg);
    if (canvasDrawn) { lastEnd = clk.t; const tl = tailMs(++tailN, TSC); tails.push(tl);
      screen.push({ k: Math.ceil((Math.max(clk.t + tl - TAIL.DL, gpuReady + PRES) - 100) / iv - 1e-9), id: canvasId, t: clk.t }); } };
  task(L.loop, clk.t);
  const END = 100 + (st.seconds || 60) * 1000; let hidden = false;
  const evs = (st.events || []).slice();
  while (clk.t < END) {
    if (evs.length && clk.t >= 100 + evs[0].at && (!evs[0].whenKept || aa[NAMES.kept]()) && (!evs[0].whenQueued || msgs.length > 0)) { const e = evs.shift();
      atEvent.push({ ev: e.ev, kept: aa[NAMES.kept](), queued: msgs.length > 0, n: aa[NAMES.kept]() ? picN : null, t: clk.t });
      if (e.ev === 'hide') { document.hidden = true; hidden = true; } else if (e.ev === 'show') { document.hidden = false; hidden = false; }
      if ((e.ev === 'hide' || e.ev === 'show') && lis.visibilitychange) lis.visibilitychange();
      if (e.ev === 'lostctx' && lis.webglcontextlost) lis.webglcontextlost(); }
    if (msgs.length) { const m = msgs.shift(); clk.t += 0.02; task(m); continue; }   // a posted message: its own task, first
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
  // keptTasks: a task whose scene pass had no resolve onto the canvas AFTER it; withWork: a task that put a held picture on the canvas
  // BEFORE a scene pass of its own (the work in the same task: the canvas leaves only once that work is done)
  let keptTasks = 0, withWork = 0; { let sc = false, fsd = false, fsFirst = false, hd = false;
    for (const e of log.concat('|task')) { if (e === '|task') { if (sc && !fsd) keptTasks++; if (hd) withWork++; sc = fsd = fsFirst = hd = false; continue; }
      if (e === 'render:scene:rt') { if (fsFirst) hd = true; sc = true; fsd = false; } if (e === 'render:fs:canvas') { if (!sc) fsFirst = true; fsd = true; } } }
  const late5 = draws.filter(d => d.start >= END - 5000).length;   // the loop still drawing in the last 5 s
  return { onScr, rec, hS: hist(onScr), two: onScr.filter(x => x === 2).length / Math.max(1, onScr.length), twoRec: rec.filter(x => x === 2).length / Math.max(1, rec.length),
    screenRaw: screen, lat, screen: byK, shownIds: new Set(byK.map(s => s.id)), draws, calls, log, keptTasks, withWork, at20, fr20, pinned, tails, atEvent, held, lost, late5, msgN,
    pres: Object.assign({}, window.FLYDIY_PRES || {}), n: draws.length };
}

// ---- the rows ------------------------------------------------------------------------------------------------------------------
const w2038 = n => 20 + 18 * Math.abs(Math.sin(n * 0.7 + 0.3));                  // 20-38 ms: near the edge (the hold's load)
const light = n => 10 + 16 * Math.abs(Math.sin(n * 0.9));                        // 10-26 ms: a light scene, never near the edge
const work10_30 = n => 10 + 20 * Math.abs(Math.sin(n * 0.7 + 0.3));
const forest = n => 20 + 11 * Math.abs(Math.sin(n * 0.7)) + (n % 4 ? 0 : 3);       // 20-34 ms (GATE PACETRAP's forest pass)
const jump8 = [10, 45, 12, 40, 30, 45, 10, 28];
const hs = h => h[1] + ' / ' + h[2] + ' / ' + h[3] + ' / ' + h['4+'];
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const latOf = (r, from) => r.draws.filter(d => d.n > from && d.n < r.n - 2).map(d => r.lat.get(d.n));
const cnt = (a, f) => a.filter(f).length;
function rows(code, tag, textSrc) {
  const R = {}; const say = (k, ok, l) => { R[k] = (R[k] !== false) && ok; if (tag) verdict(ok, l); };
  // 1. a constant 3 (counted on the screen)
  const off = run(code, { on: false, work: w2038 }), on = run(code, { on: true, work: w2038 });
  const lOff = latOf(off, 90), lOn = latOf(on, 90);
  say(1, cnt(lOff, x => x === 2) > 0.1 * lOff.length && cnt(lOff, x => x === 3) > 0.1 * lOff.length, '1. the fault is there with the switch off, work 20-38 ms: shown after 2 / 3 / other refreshes ' +
    cnt(lOff, x => x === 2) + ' / ' + cnt(lOff, x => x === 3) + ' / ' + cnt(lOff, x => x !== 2 && x !== 3));
  const three = cnt(lOn, x => x === 3), sooner = cnt(lOn, x => x < 3);
  say(1, on.pres.hold === true && three >= 0.98 * lOn.length && sooner === 0 && on.lost === 0, '1. switched on, work 20-38 ms: the hold ' + (on.pres.hold ? 'ON' : 'OFF') + ', ' + three + ' of ' + lOn.length +
    ' pictures shown after exactly 3 refreshes, ' + sooner + ' sooner, ' + on.lost + ' lost (time on the screen ' + hs(on.hS) + ', ' + (on.pres.split || 0) + ' split)');
  say(1, (on.twoRec - off.twoRec) <= (on.two - off.two) + 0.02, '1. the recorder does not outrun the screen: recorder ' + pct(off.twoRec) + ' to ' + pct(on.twoRec) + ' twos, screen ' + pct(off.two) + ' to ' + pct(on.two));
  const ons = run(code, { on: true, work: w2038, skip: k => k % 7 === 3 }), lS = latOf(ons, 90);
  say(1, ons.lost === 0 && cnt(lS, x => x >= 5) === 0, '1. a busy compositor missing a refresh in 7, work 20-38 ms: ' + ons.lost + ' pictures lost, ' + cnt(lS, x => x >= 5) + ' shown after 5 refreshes or more');
  const lo = run(code, { on: false, work: light }), ln = run(code, { on: true, work: light });
  say(1, same(lo.screen, ln.screen) && !(ln.pres.modes > 0), '1. a light scene (10-26 ms): ' + (ln.pres.modes || 0) + ' hold changes, the screen ' + (same(lo.screen, ln.screen) ? 'exactly as off' : 'NOT as off'));
  // 2. A0, 30 Dec 04:19 / 04:3x, the wording: "a picture that off already shows after 3 is never later"; "while the hold is on, at most 2
  //    refreshes later, and never after a 4th because of the hold; hold off: nothing later at all" (=2's design is a constant 3 while the hold is on).
  //    Picture by picture, against the same picture off:
  //    a picture off already shows after 3 (work of 30 ms or more on the real screen) is never later; while the hold is on, at most
  //    2 refreshes later and never after a 4th because of the hold (after 3 at most); the hold off: not one refresh later
  const limOf = (la, hold) => la >= 3 ? la : (hold ? Math.min(la + 2, 3) : la);
  for (const [nm, w, x] of [['20-38 ms', w2038, {}], ['light 10-26 ms', light, {}], ['10-30 ms', work10_30, {}], ['20-34 ms', forest, {}], ['40 ms', () => 40, {}],
    ['31-33 ms', n => 31 + 2 * Math.abs(Math.sin(n * 1.3)), {}], ['20-38 ms with 30 % of it the GPU\'s', n => 0.7 * w2038(n), { gpu: n => 0.3 * w2038(n) }]]) {
    const a = run(code, Object.assign({ on: false, work: w }, x)), b = run(code, Object.assign({ on: true, work: w }, x));
    let overLate = 0, overN = 0, hN = 0, hBad = 0, fN = 0, fBad = 0, worst = -9;
    for (const [n, lb] of b.lat) { const la = a.lat.get(n); if (la == null || la === Infinity || n <= 30 || n >= b.n - 2) continue;
      const hold = !!(b.draws[n - 1] && b.draws[n - 1].hold), bad = !(lb <= limOf(la, hold)); worst = Math.max(worst, lb - la);
      if (la >= 3) { overN++; if (lb > la) overLate++; } if (hold) { hN++; if (bad) hBad++; } else { fN++; if (bad) fBad++; } }
    say(2, overLate === 0 && hBad === 0 && fBad === 0, '2. work ' + nm + ': ' + overLate + ' of ' + overN + ' pictures off shows after 3 later; hold on: ' + hBad + ' of ' + hN +
      ' past their limit (2 later, after 3 at most); hold off: ' + fBad + ' of ' + fN + ' later than off' + (worst === Infinity ? ' - a picture LOST (off shows it, on never)' : ''));
    if (TRACE && tag && !(overLate === 0 && hBad === 0 && fBad === 0)) {   // EVENPRES_TRACE=1: up to 3 failing pictures, each with the two before and one after
      const f1 = v => v == null ? '-' : (+v).toFixed(1);
      const pic = (r, m) => { const d = r.draws[m - 1]; if (!d) return '#' + m + ' -'; const s = r.screenRaw.find(e => e.id === m);
        return '#' + m + ' work ' + f1(w(m)) + ' ts ' + f1(d.ts - 100) + ' start ' + f1(d.start - 100) + ' end ' + f1(d.end - 100) + (d.kept ? ' KEPT' : '') + (d.hold ? ' hold' : '') +
          ' presented ' + (s ? f1(s.t - 100) + ' -> refresh ' + s.k + ' (' + f1(s.k * 1000 / 60) + ' ms)' : 'never') + ' lat ' + r.lat.get(m); };
      const bad = [...b.lat].filter(([n, lb]) => { const la = a.lat.get(n); return la != null && la !== Infinity && n > 30 && n < b.n - 2 && !(lb <= limOf(la, !!(b.draws[n - 1] && b.draws[n - 1].hold))); }).slice(0, 3);
      for (const [n] of bad) { console.log('    TRACE ' + nm + ', picture ' + n + ' (off lat ' + a.lat.get(n) + ', on lat ' + b.lat.get(n) + ') - times in ms from the start:');
        for (let m = n - 2; m <= n + 1; m++) console.log('      off ' + pic(a, m) + '\n      on  ' + pic(b, m)); }
    }
  }
  // 3. off = today's calls, today's order, today's screen
  for (const [nm, x] of [['10-30 ms', { work: work10_30 }], ['20-38 ms', { work: w2038 }], ['the shader guard holding a frame in 17', { work: work10_30, held: n => n % 17 === 0 }], ['the 60 cap', { work: () => 8, fps: 60 }]]) {
    const a = run(TODAY, Object.assign({ on: false }, x)), b = run(code, Object.assign({ on: false }, x));
    const ok = same(a.log, b.log) && same(a.calls, b.calls) && same(a.screen, b.screen);
    say(3, ok, '3. off, ' + nm + ': the renderer\'s ' + b.log.length + ' calls, the browser\'s ' + b.calls.length + ' and the screen\'s ' + b.screen.length + ' pictures ' + (ok ? 'as today' : 'NOT as today'));
  }
  // 4. nothing kept where it must not be (on the hold's load: kept where it may, or the row proves nothing)
  say(4, on.keptTasks > 0, '4. with none of the states below, work 20-38 ms: ' + on.keptTasks + ' passes kept back (the rows below prove something)');
  for (const [nm, x] of [['the 60 cap', { fps: 60 }], ['no cap', { fps: 'off' }], ['a rig\'s clock', { rig: true }], ['the garage', { garage: true }], ['pause', { paused: true }],
    ['photo mode', { photo: true }], ['a screenshot', { shot: true }]]) {
    const b = run(code, Object.assign({ on: true, work: w2038 }, x));
    say(4, b.keptTasks === 0, '4. ' + nm + ': ' + b.keptTasks + ' passes kept back');
  }
  const bh = run(code, { on: true, work: w2038, held: n => n % 5 === 0 });
  const heldShown = bh.draws.filter(d => d.n % 5 === 0 && bh.shownIds.has(d.n)).length;
  say(4, heldShown === 0, '4. holdRender (the shader guard\'s held frame): ' + heldShown + ' of ' + bh.held + ' held pictures reached the screen');
  const hid = run(code, { on: true, work: w2038, events: [{ at: 20000, ev: 'hide', whenKept: true }, { at: 21000, ev: 'show' }] });
  const e0 = hid.atEvent[0], back = hid.atEvent[1], stale = !!(e0 && e0.n != null && back && hid.screen.some(s => s.id === e0.n && s.t >= back.t));
  say(4, !!(e0 && e0.kept) && !stale, '4. a hidden tab with a picture held (' + (e0 && e0.kept ? 'picture ' + e0.n : 'NONE held: the row proves nothing') + '): ' + (stale ? 'the old picture SHOWN after the return' : 'never shown stale after the return'));
  if (textSrc) {   // resize, tier change, lost context (aa_resolve.js / app.js: not run by the model, read)
    // (directly, or through the target's rebuild it calls: buildRT / disposeRT dropping it - a pending picture dies with its target)
    const drops = f => !!f && (f.includes(NAMES.drop + '(') || f.includes(NAMES.present + '(') || /if \(S\.kept\) \{ S\.kept = null;/.test(f));
    for (const k of ['setSize', 'setTier']) { const f = fnOf(textSrc.aa, k), via = ['buildRT', 'disposeRT'].filter(r => f && f.includes(r + '(') && drops(fnOf(textSrc.aa, r)));
      say(4, drops(f) || via.length > 0, '4. ' + k + '() drops (or presents) a pending pass' + (drops(f) ? '' : via.length ? ' (through ' + via.join(', ') + ')' : ': NOT')); }
    const lostAt = [textSrc.aa, textSrc.app].map(s => { const i = s.indexOf('webglcontextlost'); return i < 0 ? '' : s.slice(i, i + 600); }).join('');
    say(4, !!lostAt && (lostAt.includes(NAMES.drop) || lostAt.includes(NAMES.present)), '4. a lost context drops (or presents) a pending pass (within the webglcontextlost handler)');
  }
  // 6. the hold switches rarely; the held picture goes out alone
  for (const [nm, w, x] of [['a ramp in (10 to 38 ms over 30 s)', n => 10 + 28 * Math.min(1, n / 900), {}], ['a ramp out (38 to 10 ms over 30 s)', n => 38 - 28 * Math.min(1, n / 900), {}],
    ['work jumping 10 / 45 ms', n => (n % 2 ? 10 : 45), {}], ['work jumping 10-45 ms', n => jump8[n % 8], {}], ['a light scene with a 31 ms picture in 20', n => (n % 20 === 0 ? 31 : 20 + 6 * Math.abs(Math.sin(n))), {}],
    ['work 20-38 ms', w2038, {}], ['the pacer\'s 20-fps mode (38-42 ms, the work told)', n => 40 + 2 * Math.sin(n), { feed: true, at20: true }]]) {
    const b = run(code, Object.assign({ on: true, work: w }, x)), modes = b.pres.modes || 0;
    const ok20 = !x.at20 || (b.pinned && b.fr20 > 0 && b.at20 === b.fr20);
    say(6, modes <= 2 && b.withWork === 0 && b.lost === 0 && ok20, '6. ' + nm + ': ' + modes + ' hold changes, ' + b.withWork + ' held pictures sent out with work in the same task, ' + b.lost + ' lost, ' + (b.pres.split || 0) + ' split' +
      (x.at20 ? (!b.pinned ? ' - STEADY-20\'s state line NOT FOUND in PACE: the row proves nothing' : b.at20 === b.fr20 ? ' (the pacer at 20 for all ' + b.fr20 + ' pictures)' : ' - the pacer at 20 for only ' + b.at20 + ' of ' + b.fr20 + ' pictures: the row proves nothing') : ''));
  }
  // 8. the loop never dies between the callback and its task (60 s at 30: about 150 pictures in the last 5 s)
  for (const [nm, x, need] of [['a hidden tab while the rest is queued (1 s away)', { events: [{ at: 20000, ev: 'hide', whenQueued: true }, { at: 21000, ev: 'show' }] }, r => !!(r.atEvent[0] && r.atEvent[0].queued)],
    ['a message lost in 50', { dropMsg: m => m % 50 === 0 }, r => (r.pres.lost || 0) > 0], ['a lost context with a picture held', { events: [{ at: 20000, ev: 'lostctx', whenKept: true }] }, r => !!(r.atEvent[0] && r.atEvent[0].kept)]]) {
    const b = run(code, Object.assign({ on: true, work: w2038 }, x)), met = need(b);
    say(8, met && b.late5 >= 100, '8. ' + nm + ': ' + b.late5 + ' pictures drawn in the last 5 s' + (met ? '' : ' - THE CASE NEVER HAPPENED (no rest queued / no message lost / nothing held): the row proves nothing') + ', the watchdog ' + (b.pres.lost || 0));
  }
  // 9. DELAY MUST NOT BECOME SLOWNESS (A0 30 Dec): pictures reaching the screen per second, the switch on, no fewer than off less 1 %
  //    (counted on the screen, 2 s in to 1 s before the end), for 20-38 ms, 24-30 ms, a ramp in and work jumping 10 / 45 ms
  for (const [nm, w] of [['20-38 ms', w2038], ['24-30 ms', n => 27 + 3 * Math.sin(n * 0.9)], ['a ramp in (10 to 38 ms over 30 s)', n => 10 + 28 * Math.min(1, n / 900)],
    ['work jumping 10 / 45 ms', n => (n % 2 ? 10 : 45)]]) {
    const a = run(code, { on: false, work: w }), b = run(code, { on: true, work: w }), T0 = 2000, T1 = 59000;
    const pps = r => r.screen.filter(s => s.k * 1000 / 60 >= T0 && s.k * 1000 / 60 < T1).length / ((T1 - T0) / 1000);
    const pa = pps(a), pb = pps(b);
    say(9, pa > 5 && pb >= 0.99 * pa, '9. work ' + nm + ': ' + pb.toFixed(2) + ' pictures a second on the screen with the switch on, ' + pa.toFixed(2) + ' off (' + (pa > 0 ? ((pb / pa - 1) * 100).toFixed(1) : '-') + ' %; no fewer than 1 % below)');
  }
  return R;
}
// 7. THE MODEL HELD TO THE TRACE (Perf's 1775 real pictures, A0 30 Dec): today's code, the switch off, a steady load - work of
//    18 / 22 / 26 ms every picture shown after 2 refreshes, 32.5 / 34 ms after 3, and 38 / 42 ms (each after a 10 ms one, so its
//    script starts on its refresh) after 3; none after 1; counted on pictures whose script started on its refresh; the tail's median
//    4.5-5.5 ms; counted on pictures that reached the screen (the trace's are; two in one refresh show the later). The points
//    stand clear of the 2 / 3 edge by the tail's spread: work + tail - 1.5 ms past 33.3 for every tail is work over 31.8 ms (at 31 ms
//    the tail's lowest tenth, under 3.8 ms, lands after 2 - the edge, ~29.5 ms at the median, as in the trace; REDS ep2g-2: 206 of 221).
//    Scale 0 (nothing between the script's end and the screen) must turn it red - its own negative, below
function calib(scale, tag) {
  let ok = true;
  for (const [w, want, alt] of [[18, 2], [22, 2], [26, 2], [32.5, 3], [34, 3], [38, 3, 1], [42, 3, 1]]) {
    const r = run(TODAY, { on: false, work: alt ? n => (n % 2 ? 10 : w) : () => w, tailScale: scale });
    const ls = r.draws.filter(d => d.n > 30 && d.n < r.n - 2 && d.start - d.ts < 1 && (!alt || d.n % 2 === 0)).map(d => r.lat.get(d.n)).filter(x => x !== Infinity), hit = ls.filter(x => x === want).length, one = ls.filter(x => x <= 1).length;
    const med = r.tails.slice().sort((a, b) => a - b)[r.tails.length >> 1] || 0, k = hit === ls.length && ls.length > 50 && one === 0 && med >= 4.5 && med <= 5.5;
    ok = ok && k; if (tag) verdict(k, '7. the trace: work ' + w + ' ms - ' + hit + ' of ' + ls.length + ' pictures shown after ' + want + ' refreshes, ' + one + ' after 1, the tail\'s median ' + med.toFixed(1) + ' ms');
  }
  return ok;
}

// ---- the run -------------------------------------------------------------------------------------------------------------------
if (!verdict(!!TODAY && !!liftApp(appSrc) && !!liftAA(aaSrc), 'today\'s PACE, loop head and render() (fixtures/evenpres_today.txt) and app.js / aa_resolve.js\'s are there')) { console.log('GATE EVENPRES: FAIL'); process.exit(1); }
if (SELF) {
  console.log('SELFTEST: the model\'s proof alone - row 7 (the model held to Perf\'s trace) on today\'s code, and its negative');
  calib(1, true);
  { const r7 = calib(0, false); verdict(!r7, '5. NEGATIVE for row 7 (the screen\'s tail set to 0: nothing between the script\'s end and the screen): row 7 goes ' + (!r7 ? 'red' : 'GREEN - it cannot catch this')); }
  console.log('GATE EVENPRES: ' + (fails ? 'FAIL (' + fails + ')' : 'PASS'));
  process.exit(fails ? 1 : 0);
}
const A = liftApp(appSrc), B = liftAA(aaSrc);
if (!verdict(!!(B.present && B.drop && A.head.includes('EVEN2') && (appSrc + aaSrc).includes(NAMES.word)), 'the switch\'s code is in aa_resolve.js / app.js (' + NAMES.present + ', ' + NAMES.drop + ', EVEN2, the word ' + NAMES.word + ')')) {
  console.log('GATE EVENPRES: FAIL (the switch is not there yet; EVENPRES_SELFTEST=1 proves the model)'); process.exit(1); }
const miss = [['the render site (let evenKept ... PRES.kept++)', A.site], ['the glare line (aa.keptAlso)', A.glare], ['the hold mode\'s call (if (EVEN2) evenHoldMode(...))', A.holdLine],
  ['lastPass()', B.last], ['the api lines (presentKept, dropKept, ... keptStats)', B.api]].filter(m => !m[1]).map(m => m[0]);
if (!verdict(!miss.length, 'the switch\'s pieces lifted: the render site, the glare line, the hold mode\'s call, lastPass(), the api lines' + (miss.length ? ' - MISSING: ' + miss.join(', ') : ''))) {
  console.log('GATE EVENPRES: FAIL (the switch\'s shape moved: the lift is to be told)'); process.exit(1); }
const code = { pace: A.pace, head: A.head, site: A.site, glare: A.glare, holdLine: A.holdLine, render: B.render, last: B.last, present: B.present, drop: B.drop, api: B.api };
const textSrc = { app: appSrc, aa: aaSrc };
rows(code, true, textSrc);
calib(1, true);   // 7. the model held to Perf's trace (the screen's tail)
// 5. THE NEGATIVES: a fault planted in the switch's own text (each must turn its row red)
const plant = (part, pairs) => { let s = code[part]; for (const [a, b] of pairs) { if (!s || !s.includes(a)) return null; s = s.split(a).join(b); } return Object.assign({}, code, { [part]: s }); };
const neg = [
  [1, 'the keep never asked', plant('site', [['evenKept = may && EVK.run > EVEN_LEAD', 'evenKept = false && EVK.run > EVEN_LEAD']])],
  [3, 'kept with the switch off', plant('site', [['    let evenKept = false;\n', '    let evenKept = !EVENPRES;\n']])],
  [4, 'the states not consulted (garage, pause, photo, screenshot, hold, hidden)', plant('head', [['&& !s.garage && !s.paused && !s.photo && !s.hold && !s.hidden', '']])],
  [4, 'a held picture shown after a return, however old', plant('head', [['aa.keptAge() > EVEN_STALE_MS', 'false'], ['document.hidden && aa && aa.dropKept && aa.dropKept()', 'false']])],
  [6, 'the frame\'s work left in the drawn callback (no split: the held picture leaves only with that work)', (plant('head', [['else if (evenHead2(ts, pc, timed)) return;', 'else if (pc) evenPresent(true);']]) || plant('head', [['&& evenHead2(ts, timed)) return;', '&& !(ts < PACE.keepUntil(2))) evenPresent(true);']]))],
  [6, 'the hold switching eagerly (off after 3 light pictures)', plant('head', [['EVEN2_OFF_RUN = 300', 'EVEN2_OFF_RUN = 3']])],
  [2, 'a heavy picture held a callback longer (one kept right before its late callback waits for the next: an off-after-3 picture later, clause 2)', plant('head', [['    evenPresent(false);   // the drawn refresh', '    if (aa.keptAge() < 2) return false;\n    evenPresent(false);   // the drawn refresh']])],
  [2, 'a held picture let out at a 4th refresh (it waits past its first drawn callback)', plant('head', [['    evenPresent(false);   // the drawn refresh', '    if (aa.keptAge() < 40) return false;\n    evenPresent(false);   // the drawn refresh']])],
  [9, 'the rest posted late (the frame\'s work one refresh behind its drawn callback)', plant('head', [['EV2.ch.port2.postMessage(0);', 'setTimeout(evenRest2, 17);']])],
  [8, 'the next animation frame asked only by the rest', plant('head', [['if (!timed && !cont) requestAnimationFrame(loop);', 'if (!timed && (cont || !EV2.hold)) requestAnimationFrame(loop);']])],
];
for (const [row, nm, c] of neg) {
  if (!c) { verdict(false, '5. NEGATIVE for row ' + row + ' (' + nm + '): the fault could not be planted (the switch\'s text moved: the gate is to be told)'); continue; }
  const R = rows(c, false, null);
  verdict(R[row] === false, '5. NEGATIVE for row ' + row + ' (' + nm + '): row ' + row + ' goes ' + (R[row] === false ? 'red' : 'GREEN - it cannot catch this'));
}
{ // the text rows' own negative: the drop taken out of setSize / setTier and the target's rebuild they call (buildRT, disposeRT)
  let aaCut = textSrc.aa;
  for (const k of ['setSize', 'setTier', 'buildRT', 'disposeRT']) { const f = fnOf(aaCut, k); if (!f) continue;
    aaCut = aaCut.replace(f, () => f.split(NAMES.drop + '(').join('NOPE(').split(NAMES.present + '(').join('NOPE(').split('if (S.kept) { S.kept = null;').join('if (S.kept) { S.nope = null;')); }
  const R = rows(code, false, { app: textSrc.app, aa: aaCut });
  verdict(R[4] === false, '5. NEGATIVE for row 4 (setSize / setTier / buildRT / disposeRT without the drop): row 4 goes ' + (R[4] === false ? 'red' : 'GREEN - it cannot catch this'));
}
{ const r7 = calib(0, false); verdict(!r7, '5. NEGATIVE for row 7 (the screen\'s tail set to 0: nothing between the script\'s end and the screen): row 7 goes ' + (!r7 ? 'red' : 'GREEN - it cannot catch this')); }
console.log('GATE EVENPRES: ' + (fails ? 'FAIL (' + fails + ')' : 'PASS'));
process.exit(fails ? 1 : 0);
