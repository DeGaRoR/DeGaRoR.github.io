#!/usr/bin/env node
// _imphold_check.js - GATE IMPHOLD (WS-171, World, 6 Dec 2026). The user, 3 Dec, after the beta's black polygonal far trees:
// "never those polygonal trees, ever". A first visit under load reads an impostor sheet back EMPTY or BLACK; hotfix 39 retried
// the bake but the cards drew the bad sheet meanwhile (and for good once the four retries failed). imp_hold.js holds a layer
// hidden until its read-back says the sheet is good. This gate FORCES the bad bakes (a read-back of zeros, a black one) on the
// real module and asserts, with a fake clock:
//   1 FORCED EMPTY: the layer is hidden from its copy (pending), stays hidden on the EMPTY verdict (the one-layer uniform -1, the
//     table's diameter 0, IMPA.set's diameter 0), and the retry is scheduled 2 s later, logged as a 'tree' event
//   2 FORCED BLACK: the same (a drawn but black sheet, mean byte < 8)
//   2b FORCED FULL (WS-850, A0 30 Dec): a sheet drawn over 80 % of its area (its background opaque) is held, retried and logged FULL;
//      the largest good sheet measured (23.85 %) and 79 % are shown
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
//   9 RB-POOL (PERF-LEAD 24 Dec, out of LADDER-3; three's read and probe found by SHAPE, lightkey-2 27 Dec): the sheet statistics' read-back buffer is kept. render_world.js's own
//     makeReadPool (sliced out of the file) and THREE'S OWN readRenderTargetPixelsAsync (sliced out of vendor/three.min.js) run
//     on one stub GL that copies a framebuffer's floats through the pixel-pack buffer: the same floats in the same order, the
//     same GL calls bar the buffer's making and deleting, the same 4 ms polls, three's target bound back; N checks one after
//     another make ONE buffer, a batch keeps four; ?rbpool=0 and every case not three's exact one (no fenceSync, a lost context,
//     another type, out of bounds) call three; another gl object or a webglcontextlost empties the pool (a read in flight then
//     deletes its buffer); WAIT_FAILED deletes the fence and the buffer and rejects; the source lines that switch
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
  // 2b
  { const R = rig(), L = 2; R.H.pending(L); R.set(L, 11);
    const v = R.H.verdict(L, { cover: 0.97, mean: 96 }, 0, () => {});
    const big = rig(); big.H.pending(1); big.set(1, 7); const vb = big.H.verdict(1, { cover: 0.2385, mean: 70 }, 0, () => {});
    const edge = rig(); edge.H.pending(1); edge.set(1, 7); const ve = edge.H.verdict(1, { cover: 0.79, mean: 70 }, 0, () => {});
    ok(v === 'retry' && R.H.held(L) && R.H.layerU(L).value === -1 && R.tbl[L * 4 + 1] === 0 && R.q.length === 1 && R.logs.some(t => /FULL \(drawn 97\.00 %/.test(t)) &&
       vb === 'shown' && ve === 'shown' && IMP_HOLD.full({ cover: 0.81, mean: 50 }) && !IMP_HOLD.full({ cover: 0.8, mean: 50 }),
      '2b a forced FULL bake (97 % drawn, its background opaque): hidden, the retry scheduled, logged FULL with its cover; 23.85 % and 79 % shown',
      'verdict ' + v + ', diameter ' + R.tbl[L * 4 + 1] + ', log ' + R.logs.join(' | ') + '; 23.85 % ' + vb + ', 79 % ' + ve); }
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
// 9's finder (A0 + REDS 27 Dec, lightkey-2: a rebuilt three.min.js renamed the probe mm -> vm and the read's closure names, and
// the old finder looked for 'function mm(s,t,e){' ... '}var gm=' - row 9 stopped before comparing anything). Now by SHAPE, never by
// a minified name: the ONE 'readRenderTargetPixelsAsync=async function(' and its body to the matching brace; the probe = the
// function the read awaits with (gl, fence, ms), which must be 'function X(a,b,c){return new Promise(' with clientWaitSync and
// SYNC_FLUSH_COMMANDS_BIT in its body (to its matching brace); the read's closure names each from its one use (props .get(rt)
// .__webglFramebuffer, state .bindFramebuffer(gl.FRAMEBUFFER, gl .createBuffer(), the readable-check helper, utils .convert(,
// the current target X!==null?props.get(X)) and all distinct. Anything else: red, with what was missing.
function braceEnd(src, open) {   // index of the brace closing src[open] === '{'; string literals skipped
  let d = 0;
  for (let i = open; i < src.length; i++) {
    const c = src[i];
    if (c === '"' || c === "'" || c === '`') { for (i++; i < src.length && src[i] !== c; i++) if (src[i] === '\\') i++; continue; }
    if (c === '{') d++; else if (c === '}' && --d === 0) return i;
  }
  return -1;
}
function findThreeRead(TM) {
  const KEY = 'readRenderTargetPixelsAsync=async function(';
  const t0 = TM.indexOf(KEY);
  if (t0 < 0 || TM.indexOf(KEY, t0 + 1) >= 0) return { err: 'readRenderTargetPixelsAsync=async function( found ' + (t0 < 0 ? 0 : 'more than 1') + ' times (want 1)' };
  const o = TM.indexOf('{', t0), e = o > 0 ? braceEnd(TM, o) : -1;
  if (e < 0) return { err: 'the read\'s body has no closing brace' };
  const readSrc = TM.slice(t0 + 'readRenderTargetPixelsAsync='.length, e + 1);
  const one = (re, what) => { const m = readSrc.match(re); return m ? m[1] : (miss.push(what), null); }, miss = [];
  const gl = one(/([\w$]+)\.createBuffer\(\)/, 'gl (X.createBuffer())');
  const props = one(/([\w$]+)\.get\([\w$]+\)\.__webglFramebuffer/, 'props (X.get(rt).__webglFramebuffer)');
  const state = gl && one(new RegExp('([\\w$]+)\\.bindFramebuffer\\(' + gl.replace(/\$/g, '\\$') + '\\.FRAMEBUFFER,'), 'state (X.bindFramebuffer(gl.FRAMEBUFFER,)');
  const rf = one(/let [\w$]+=([\w$]+)\([\w$]+\);if\([\w$]+\.__formatReadable/, 'the readable check (let r=X(tex);if(r.__formatReadable)');
  const conv = one(/([\w$]+)\.convert\(/, 'utils (X.convert()');
  const cur = props && one(new RegExp('let [\\w$]+=([\\w$]+)!==null\\?' + props.replace(/\$/g, '\\$') + '\\.get\\(\\1\\)'), 'the current target (X!==null?props.get(X))');
  const aw = gl && readSrc.match(new RegExp('await ([\\w$]+)\\(' + gl.replace(/\$/g, '\\$') + ',[\\w$]+,\\d+\\)'));
  if (!aw) miss.push('the awaited probe (await X(gl,fence,ms))');
  if (miss.length) return { err: 'not found in three\'s read: ' + miss.join('; ') };
  const probe = aw[1], names = { props, state, gl, rf, conv, cur };
  const all = [props, state, gl, rf, conv, cur, probe];
  if (new Set(all).size !== all.length) return { err: 'the read\'s closure names are not distinct: ' + all.join(',') };
  const shaped = [], re = /function ([\w$]+)\([\w$]+,[\w$]+,[\w$]+\)\{return new Promise\(/g;
  for (let m; (m = re.exec(TM));) { const pe = braceEnd(TM, m.index + m[0].length - 'return new Promise('.length - 1);
    const src = pe > 0 ? TM.slice(m.index, pe + 1) : '';
    if (/\.clientWaitSync\(/.test(src) && /SYNC_FLUSH_COMMANDS_BIT/.test(src)) shaped.push({ name: m[1], src }); }
  const hit = shaped.filter(p => p.name === probe);
  if (hit.length !== 1) return { err: 'the read awaits ' + probe + ', which is ' + (hit.length ? 'declared ' + hit.length + ' times' : 'no fence probe (' + shaped.length + ' shaped as one: ' + shaped.map(p => p.name).join(',') + ')') };
  return { readSrc, probe, probeSrc: hit[0].src, names };
}
// 9 RB-POOL: the read-back buffer pool on a stub GL, against three's own read
async function rbRows() {
  const RW = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'render_world.js'), 'utf8');
  const TM = fs.readFileSync(path.join(ROOT, 'vendor', 'three.min.js'), 'utf8');
  const a = RW.indexOf('    function makeReadPool('), b = RW.indexOf('}   // end makeReadPool', a);
  if (a < 0 || b < 0) { ok(false, '9 render_world.js holds makeReadPool ... // end makeReadPool'); return; }
  const poolSrc = RW.slice(a, b + 1);
  const F = findThreeRead(TM);
  if (F.err) { ok(false, '9 three\'s readRenderTargetPixelsAsync and its fence probe found in vendor/three.min.js by their shape (a new three: re-check the pool against its read)', F.err); return; }
  const T = { RGBAFormat: 1023, FloatType: 1015, UnsignedByteType: 1009 };
  // the stub: a GL that copies the bound framebuffer's floats into the bound pixel-pack buffer, a timer list, three's renderer parts
  const rig = (opt = {}) => {
    const FF = opt.F || F, N = FF.names;
    const L = [], timers = [], polls = [], H = {}, three = [];
    let id = 0, pack = null, fbB = null;
    const gl = { FRAMEBUFFER: 0x8D40, PIXEL_PACK_BUFFER: 0x88EB, STREAM_READ: 0x88E1, RGBA: 0x1908, FLOAT: 0x1406, UNSIGNED_BYTE: 0x1401,
      SYNC_GPU_COMMANDS_COMPLETE: 0x9117, SYNC_FLUSH_COMMANDS_BIT: 1, WAIT_FAILED: 0x911D, TIMEOUT_EXPIRED: 0x911B, CONDITION_SATISFIED: 0x911C,
      COLOR_ATTACHMENT0: 0x8CE0, lost: false, wait: [], isContextLost() { return this.lost; },
      createBuffer() { const o = { id: ++id }; L.push(['createBuffer']); return o; },
      bindBuffer(t, o) { L.push(['bindBuffer', t, o ? 'B' : null]); pack = o; },
      bufferData(t, n, u) { L.push(['bufferData', t, n, u]); pack.size = n; },
      readPixels(x, y, w, h, f, ty, off) { L.push(['readPixels', x, y, w, h, f, ty, off]);
        const src = fbB.px, out = new Float32Array(w * h * 4);
        for (let j = 0; j < h; j++) for (let i = 0; i < w * 4; i++) out[j * w * 4 + i] = src[(y + j) * fbB.w * 4 + x * 4 + i];
        pack.data = out; },
      fenceSync(c, f) { L.push(['fenceSync', c, f]); return {}; },
      flush() { L.push(['flush']); },
      clientWaitSync(s, f, t) { L.push(['clientWaitSync', f, t]); return gl.wait.length ? gl.wait.shift() : gl.CONDITION_SATISFIED; },
      getBufferSubData(t, o, dst) { L.push(['getBufferSubData', t, o, dst.length]); dst.set(pack.data.subarray(0, dst.length)); },
      deleteBuffer(o) { L.push(['deleteBuffer']); o.dead = true; },
      deleteSync() { L.push(['deleteSync']); },
      readBuffer(x) { L.push(['readBuffer', x]); } };
    if (opt.noFence) delete gl.fenceSync;
    const props = new Map();
    const mkRT = (w, h, type, seed) => { const px = new Float32Array(w * h * 4); for (let i = 0; i < px.length; i++) px[i] = seed + i * 0.25;
      const rt = { isWebGLRenderTarget: true, width: w, height: h, texture: { format: T.RGBAFormat, type }, textures: null };
      rt.textures = [rt.texture]; props.set(rt, { __webglFramebuffer: { name: 'fb' + seed, w, px } }); return rt; };
    const state = { bindFramebuffer(t, fb) { L.push(['bindFramebuffer', t, fb ? fb.name : null]); fbB = fb; } };
    const setTimeout_ = (f, ms) => { polls.push(ms); timers.push(f); };
    const R = { cur: null, getContext: () => R.gl, gl, properties: { get: o => props.get(o) }, state, getRenderTarget: () => R.cur,
      domElement: { addEventListener: (n, f) => { H[n] = f; } },
      readRenderTargetPixelsAsync: (...args) => { three.push(args); return Promise.resolve(args[5]); } };
    const pool = new Function('setTimeout', 'renderer', 'on', 'T', poolSrc + '\nreturn makeReadPool(renderer, on, T);')(setTimeout_, R, opt.on !== false, T);
    const mm = new Function('setTimeout', FF.probeSrc + '\nreturn ' + FF.probe + ';')(setTimeout_);
    const threeRead = new Function(N.props, N.state, N.gl, N.rf, N.conv, N.cur, FF.probe, 'return ' + FF.readSrc)(
      R.properties, state, gl, () => ({}), { convert: v => v === T.RGBAFormat ? gl.RGBA : v === T.FloatType ? gl.FLOAT : v === T.UnsignedByteType ? gl.UNSIGNED_BYTE : 0 },
      opt.cur || null, mm);
    const tick = async () => { for (let k = 0; k < 50 && timers.length; k++) { timers.splice(0).forEach(f => f()); await null; await null; } await null; };
    return { L, polls, H, three, gl, R, pool, threeRead, mkRT, props, tick };
  };
  const norm = L => JSON.stringify(L.filter(c => !['createBuffer', 'bufferData', 'deleteBuffer', 'deleteSync'].includes(c[0])));
  // 9a three's read and the pool's, the same target, three's current target another one, one TIMEOUT_EXPIRED before the signal
  const cmp9a = async FF => { const B = rig({ F: FF }), other = { isWebGLRenderTarget: true };
    const A2 = rig({ cur: other, F: FF }); A2.props.set(other, { __webglFramebuffer: { name: 'cur' } });
    const rtT = A2.mkRT(64, 64, T.FloatType, 7), rtP = B.mkRT(64, 64, T.FloatType, 7);
    B.props.set(other, { __webglFramebuffer: { name: 'cur' } }); B.R.cur = other;
    A2.gl.wait.push(A2.gl.TIMEOUT_EXPIRED); B.gl.wait.push(B.gl.TIMEOUT_EXPIRED);
    const pT = new Float32Array(64 * 64 * 4), pP = new Float32Array(64 * 64 * 4);
    const qT = A2.threeRead(rtT, 0, 0, 64, 64, pT), qP = B.pool.read(rtP, 64, 64, pP); await A2.tick(); await B.tick(); await qT; await qP;
    let same = pT.length === pP.length && pT[5] === 7 + 5 * 0.25; for (let i = 0; i < pT.length && same; i++) same = pT[i] === pP[i];
    const madeT = A2.L.filter(c => c[0] === 'createBuffer').length, madeP = B.L.filter(c => c[0] === 'createBuffer').length;
    const bdT = JSON.stringify(A2.L.find(c => c[0] === 'bufferData')), bdP = JSON.stringify(B.L.find(c => c[0] === 'bufferData'));
    const lastFb = L => L.filter(c => c[0] === 'bindFramebuffer').map(c => c[2]).join('>');
    const pass = same && norm(A2.L) === norm(B.L) && madeT === 1 && madeP === 1 && bdT === bdP && A2.polls.join() === '4,4' && B.polls.join() === '4,4' &&
       lastFb(B.L) === 'fb7>cur' && lastFb(A2.L) === lastFb(B.L) && B.three.length === 0;
    return { pass, detail: 'floats ' + same + ', calls ' + (norm(A2.L) === norm(B.L)) + ', polls ' + A2.polls.join() + ' / ' + B.polls.join() + ', bound ' + lastFb(B.L) }; };
  { const r = await cmp9a(F); ok(r.pass, '9 the pool reads what three\'s own readRenderTargetPixelsAsync reads: the same floats in the same order, the same GL calls bar the buffer\'s making and deleting, polls every 4 ms, three\'s current target bound back', r.detail); }
  // 9f THE FINDER and its MUTANTS (A0 + REDS 27 Dec): the probe under any name is found (and 9a passes on it), a missing probe or a
  // read that awaits no probe is red; four changes to three's read or probe each turn 9a RED (the comparison is still strict)
  { const pn = F.probe, sub1 = (str, a, b) => str.split(a).length === 2 ? str.replace(a, b) : null;
    const T2 = sub1(TM, 'function ' + pn + '(', 'function Zq_9('), T3 = T2 && sub1(T2, 'await ' + pn + '(', 'await Zq_9(');
    const Fr = T3 ? findThreeRead(T3) : { err: 'rename not applied' }, rr = Fr.err ? { pass: false, detail: Fr.err } : await cmp9a(Fr);
    const Tm = sub1(TM, F.probeSrc, F.probeSrc.replace('.clientWaitSync(', '.clientWaitSyncGone(')), Fm = Tm ? findThreeRead(Tm) : null;
    const Ta = sub1(TM, 'await ' + pn + '(', 'await Nope_1('), Fa = Ta ? findThreeRead(Ta) : null;
    ok(Fr.probe === 'Zq_9' && rr.pass && !!(Fm && Fm.err) && !!(Fa && Fa.err),
      '9 the finder: the probe renamed (' + pn + ' -> Zq_9) is found by its shape and 9a passes on it; the probe without its clientWaitSync, or a read that awaits no probe, is red',
      'renamed ' + (Fr.err || Fr.probe + ' 9a ' + rr.pass) + ' | missing ' + (Fm ? Fm.err || 'FOUND' : 'not applied') + ' | no probe awaited ' + (Fa ? Fa.err || 'FOUND' : 'not applied'));
    const mut = (key, part, re, to) => { const src = F[part], m = src.replace(re, to); return m === src ? null : Object.assign({}, F, { [part]: m, key }); };
    const MU = [
      mut('poll 4 -> 8 ms', 'readSrc', /(await [\w$]+\([\w$]+,[\w$]+,)4\)/, '$18)'),
      mut('no bind back to the current target', 'readSrc', /=([\w$]+)!==null\?([\w$]+)\.get\(\1\)\.__webglFramebuffer:null/, '=null'),
      mut('TIMEOUT_EXPIRED taken as done', 'probeSrc', /case ([\w$]+)\.TIMEOUT_EXPIRED:setTimeout\([\w$]+,[\w$]+\);break;/, ''),
      mut('getBufferSubData at offset 4', 'readSrc', /(getBufferSubData\([\w$]+\.PIXEL_PACK_BUFFER,)0,/, '$14,'),
    ];
    const res = []; for (const M of MU) res.push(M ? (await cmp9a(M)).pass : 'not applied');
    ok(res.length === 4 && res.every(x => x === false),
      '9 four mutants of three\'s read / probe (poll 8 ms; no bind back; TIMEOUT_EXPIRED taken as done; read at offset 4) each turn 9a RED',
      MU.map((M, i) => (M ? M.key : 'mutant ' + i) + ': ' + (res[i] === false ? 'red' : res[i] === true ? 'GREEN (gate too weak)' : res[i])).join('; ')); }
  // 9g THE FIXTURE (REDS 27 Dec): three r186's read and probe as vendor/three.min.js held them at d33acdc92a, verbatim. The finder
  // must recover the names the old hand-written finder used (G,y,P,rf,mt,st and the probe mm), and 9a must pass on that three too -
  // so a finder that misreads a three goes red here, and row 9 runs against the old three and the shipped one alike
  { const OLD3 = "this.readRenderTargetPixelsAsync=async function(M,N,H,V,k,yt,At,vt=0){if(!(M&&M.isWebGLRenderTarget))throw new Error(\"THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.\");let Ct=G.get(M).__webglFramebuffer;if(M.isWebGLCubeRenderTarget&&At!==void 0&&(Ct=Ct[At]),Ct)if(N>=0&&N<=M.width-V&&H>=0&&H<=M.height-k){y.bindFramebuffer(P.FRAMEBUFFER,Ct);let Lt=M.textures[vt],Kt=Lt.format,ee=Lt.type;M.textures.length>1&&P.readBuffer(P.COLOR_ATTACHMENT0+vt);let Rt=rf(Lt);if(Rt.__formatReadable===!1)throw new Error(\"THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.\");if(Rt.__typeReadable===!1)throw new Error(\"THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.\");let ce=P.createBuffer();P.bindBuffer(P.PIXEL_PACK_BUFFER,ce),P.bufferData(P.PIXEL_PACK_BUFFER,yt.byteLength,P.STREAM_READ),P.readPixels(N,H,V,k,mt.convert(Kt),mt.convert(ee),0),P.bindBuffer(P.PIXEL_PACK_BUFFER,null);let we=st!==null?G.get(st).__webglFramebuffer:null;y.bindFramebuffer(P.FRAMEBUFFER,we);let ve=P.fenceSync(P.SYNC_GPU_COMMANDS_COMPLETE,0);return P.flush(),await mm(P,ve,4),P.bindBuffer(P.PIXEL_PACK_BUFFER,ce),P.getBufferSubData(P.PIXEL_PACK_BUFFER,0,yt),P.bindBuffer(P.PIXEL_PACK_BUFFER,null),P.deleteBuffer(ce),P.deleteSync(ve),yt}else throw new Error(\"THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.\")};function mm(s,t,e){return new Promise(function(n,i){function r(){switch(s.clientWaitSync(t,s.SYNC_FLUSH_COMMANDS_BIT,0)){case s.WAIT_FAILED:i();break;case s.TIMEOUT_EXPIRED:setTimeout(r,e);break;default:n()}}setTimeout(r,e)})}";
    const Fo = findThreeRead(OLD3), want = 'G,y,P,rf,mt,st,mm';
    const got = Fo.err ? Fo.err : [Fo.names.props, Fo.names.state, Fo.names.gl, Fo.names.rf, Fo.names.conv, Fo.names.cur, Fo.probe].join(',');
    const ro = Fo.err ? { pass: false, detail: 'not found' } : await cmp9a(Fo);
    ok(got === want && ro.pass, '9 the d33a three (fixture): the finder recovers ' + want + ' and 9a passes on it', got + ' | 9a ' + ro.pass + ' ' + ro.detail); }
  // 9b N checks one after another: one buffer made, then reused; a batch in flight keeps four, the rest deleted
  { const R = rig(), rt = R.mkRT(64, 64, T.FloatType, 1);
    for (let i = 0; i < 10; i++) { const q = R.pool.read(rt, 64, 64, new Float32Array(64 * 64 * 4)); await R.tick(); await q; }
    const s1 = R.pool.stats();
    const batch = () => { const qs = []; for (let i = 0; i < 6; i++) qs.push(R.pool.read(rt, 64, 64, new Float32Array(64 * 64 * 4))); return qs; };
    let qs = batch(); await R.tick(); await Promise.all(qs); const s2 = R.pool.stats(), del2 = R.L.filter(c => c[0] === 'deleteBuffer').length;
    qs = batch(); await R.tick(); await Promise.all(qs); const s3 = R.pool.stats();
    ok(s1.made === 1 && s1.reused === 9 && s1.kept === 1 && s1.pool === 'on' && s2.made === 6 && s2.kept === 4 && del2 === 2 && s3.made === 8 && s3.reused === 14 && s3.kept === 4 &&
       Object.keys(s3).join() === 'pool,made,reused,kept',
      '9 ten checks one after another make ONE buffer (nine reused); a batch of six in flight keeps four (two deleted), the next batch reuses them; rbStats { pool, made, reused, kept }',
      JSON.stringify(s1) + ' ' + JSON.stringify(s2) + ' ' + JSON.stringify(s3)); }
  // 9c ?rbpool=0 and every case not three's exact one: three's call, no GL call of the pool's own
  { const off = rig({ on: false }), rt = off.mkRT(64, 64, T.FloatType, 2), px = new Float32Array(64 * 64 * 4);
    await off.pool.read(rt, 64, 64, px);
    const offOk = off.three.length === 1 && off.three[0][0] === rt && off.three[0].slice(1, 5).join() === '0,0,64,64' && off.three[0][5] === px && off.L.length === 0 && off.pool.stats().pool === 'off';
    const nf = rig({ noFence: true }); await nf.pool.read(nf.mkRT(64, 64, T.FloatType, 3), 64, 64, new Float32Array(64 * 64 * 4));
    const lo = rig(); lo.gl.lost = true; await lo.pool.read(lo.mkRT(64, 64, T.FloatType, 3), 64, 64, new Float32Array(64 * 64 * 4));
    const ub = rig(); await ub.pool.read(ub.mkRT(64, 64, T.UnsignedByteType, 3), 64, 64, new Uint8Array(64 * 64 * 4));
    const ob = rig(); await ob.pool.read(ob.mkRT(32, 32, T.FloatType, 3), 64, 64, new Float32Array(64 * 64 * 4));
    const fall = [nf, lo, ub, ob].map(r => r.three.length === 1 && r.L.length === 0);
    ok(offOk && fall.every(Boolean), '9 ?rbpool=0 calls three\'s readRenderTargetPixelsAsync(rt, 0, 0, w, h, px) and nothing of its own; so do no fenceSync, a lost context, an UnsignedByte target, a read out of bounds',
      'off ' + offOk + ', fallbacks ' + fall.join()); }
  // 9d a new context empties the pool; webglcontextlost too, and a read in flight across it deletes its buffer
  { const R = rig(), rt = R.mkRT(64, 64, T.FloatType, 4), rd = () => R.pool.read(rt, 64, 64, new Float32Array(64 * 64 * 4));
    let q = rd(); await R.tick(); await q; const k1 = R.pool.stats().kept;
    const gl1 = R.gl, gl2 = Object.assign(Object.create(Object.getPrototypeOf(gl1)), gl1); R.R.gl = gl2;
    q = rd(); await R.tick(); await q; const s2 = R.pool.stats();
    R.H.webglcontextlost(); const keptAtLoss = R.pool.stats().kept;
    q = rd(); R.H.webglcontextlost(); await R.tick(); await q; const s3 = R.pool.stats(), lastDel = R.L.slice(-1)[0][0];
    q = rd(); await R.tick(); await q; const s4 = R.pool.stats();
    ok(k1 === 1 && s2.made === 2 && s2.reused === 0 && s2.kept === 1 && keptAtLoss === 0 && s3.made === 3 && s3.kept === 0 && lastDel === 'deleteBuffer' && s4.made === 4 && s4.reused === 0 && s4.kept === 1,
      '9 another gl object starts an empty pool (the old buffer not reused); webglcontextlost empties it, and the read in flight across the loss deletes its buffer',
      k1 + ' ' + JSON.stringify(s2) + ' at loss ' + keptAtLoss + ' ' + JSON.stringify(s3) + ' ' + JSON.stringify(s4)); }
  // 9e WAIT_FAILED: the fence and the buffer deleted, the promise rejected (as three's: no reason), nothing kept
  { const R = rig(), rt = R.mkRT(64, 64, T.FloatType, 5); R.gl.wait.push(R.gl.WAIT_FAILED);
    let rej = 'no'; const q = R.pool.read(rt, 64, 64, new Float32Array(64 * 64 * 4)).then(() => { rej = 'resolved'; }, e => { rej = e === undefined ? 'rejected' : 'rejected with ' + e; });
    await R.tick(); await q; const tail = R.L.slice(-2).map(c => c[0]).join(',');
    ok(rej === 'rejected' && tail === 'deleteSync,deleteBuffer' && R.pool.stats().kept === 0 && !R.L.some(c => c[0] === 'getBufferSubData'),
      '9 WAIT_FAILED: the fence and the buffer deleted, rejected as three rejects, nothing kept', rej + ', ' + tail); }
  // the source lines that switch
  const rows = [
    ['RB_POOL on unless ?rbpool=0', /const RB_POOL = !\(typeof location !== 'undefined' && \/\[\?&\]rbpool=0\(\?:&\|\$\)\/\.test\(location\.search \|\| ''\)\);/.test(RW)],
    ['one pool a renderer', /const RBP = renderer\.__rbPool \|\| \(renderer\.__rbPool = makeReadPool\(renderer, RB_POOL, THREE\)\);/.test(RW)],
    ['the sheet statistics read through it', /return Promise\.resolve\(RBP\.read\(SHEET_RT, R, R, px\)\)\.then\(\(\) => sheetRedStat\(px, R, N\)\);/.test(RW)],
    ['the whole-sheet (Uint8) read stays three\'s', /return Promise\.resolve\(renderer\.readRenderTargetPixelsAsync\(rt, 0, 0, N, N, px\)\)\.then\(\(\) => sheetStat\(px, N\)\);/.test(RW)],
    ['the counters on window', /window\.FLYDIY_IMPA = Object\.assign\(window\.FLYDIY_IMPA \|\| \{\}, \{ rbStats: RBP\.stats \}\)/.test(RW)],
    ['not tied to the retry queue\'s switch', !/rqwait/.test(poolSrc)],
  ];
  const bad = rows.filter(r => !r[1]).map(r => r[0]);
  ok(!bad.length, '9 wired in render_world.js (' + rows.length + ' source rows)', bad.length ? 'MISSING: ' + bad.join('; ') : rows.length + ' of ' + rows.length);
}
rbRows().catch(e => { fails++; console.log('FAIL threw: ' + (e && e.stack || e)); }).then(() => {
  console.log('GATE IMPHOLD: ' + (fails ? 'FAIL' : 'PASS'));
  process.exit(fails ? 1 : 0);
});
