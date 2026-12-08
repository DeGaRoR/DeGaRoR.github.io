#!/usr/bin/env node
// gpu_trace_probe.js - WHAT THE GPU PROCESS DOES WHILE THE GARAGE DRAWS NO FRAME (GARAGE-STALLS, PERF-LEAD 7 Dec 2026).
// The garage pair (garage_flow --soft --skip 30, 7 Dec) showed ONE frame of ~20 s about 20 s after the garage turns interactive,
// on master and candidate alike, with the page's main thread nearly idle (long tasks ~0.5 s): the stall is in Chrome's GPU
// process. ~170 programs (16 MB of fragment source) are handed to the driver in ~1 s at 17.7 s; a 2.5 KB program submitted at
// 18.0 s was ready only at 44.6 s. The user's "16.6 s with no frame" line is the same place on a GPU. This probe names the work:
// one boot of <repo> through page_rig (the C172R card, the Skip at --skip s, the same hand as garage_flow: an orbit and a slider
// drag), a Chrome trace (GPU process, ANGLE, the compositor) from the moment the rig has the page until --secs s, then a summary:
// per process and thread, the longest slices (name, start ms on the page's clock, duration) and the totals by name, over the window.
//
// Usage: node tools/perf/gpu_trace_probe.js --repo <built tree> --out <dir> [--soft] [--secs 70] [--skip 30] [--q k=v&..]
//          [--card builds/cessna172r_2026-11-08.json] [--cats a,b,..]
//          [--ring [--bufkb 400000]] [--endAfter s]   a ring buffer (the last bufkb KB) ended s after the boot is gone, no hand:
//          the garage's first frame (it ends ~0.1 s after 'gone'); use --skip 0 to match garage_flow
// Writes <out>/trace.json (raw, the Chrome trace format: chrome://tracing or ui.perfetto.dev reads it) and <out>/summary.json;
// prints the 25 longest slices on the GPU process's threads. Exit 0 = ran.
'use strict';
const fs = require('fs'), path = require('path');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : d; };
const REPO = path.resolve(opt('repo', path.join(__dirname, '..', '..', '..'))), OUT = path.resolve(opt('out', 'gpu_trace'));
const SOFT = argv.includes('--soft'), SECS = +opt('secs', 70), SKIP = +opt('skip', 30);
const RING = argv.includes('--ring'), BUFKB = +opt('bufkb', 400000), END_AFTER = +opt('endAfter', 0);
const CARD = path.resolve(path.join(__dirname, '..', '..'), opt('card', 'builds/cessna172r_2026-11-08.json'));
// (not disabled-by-default-gpu.decoder: a slice per GL command, hundreds of MB in a minute)
const CATS = opt('cats', 'gpu,gpu.angle,gpu.service,disabled-by-default-gpu.service,disabled-by-default-gpu.angle,toplevel,viz').split(',');
const log = s => console.log(new Date().toTimeString().slice(0, 8) + ' ' + s);
fs.mkdirSync(OUT, { recursive: true });

// the hand: an orbit every frame and a wing-span drag every 4 s (garage_flow's, shortened), until the window ends
const HAND = secs => `(async () => {
  const cv = document.getElementById('c'), T0 = performance.now(); if (!cv) return 'no canvas';
  const r = cv.getBoundingClientRect(), cx = r.left + r.width * 0.5, cy = r.top + r.height * 0.45;
  const pe = (el, type, x, y, b) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'mouse', isPrimary: true, clientX: x, clientY: y, button: 0, buttons: b }));
  const raf = () => new Promise(res => requestAnimationFrame(res));
  let ox = 0, dir = 1, drag = null, next = 2000, f = 0;
  try { pe(cv, 'pointerdown', cx, cy, 1); } catch (e) {}
  for (;;) {
    await raf(); f++; const t = performance.now() - T0; if (t > ${secs} * 1000) break;
    try { ox += 3 * dir; if (Math.abs(ox) > 240) dir = -dir; pe(window, 'pointermove', cx + ox, cy, 1); pe(cv, 'pointermove', cx + ox, cy, 1); } catch (e) {}
    if (!drag && t > next) { const el = document.getElementById('p_wgSpan'); if (el && el.offsetParent) { drag = { el, x0: +el.value, k: 0 }; try { pe(el, 'pointerdown', 0, 0, 1); } catch (e) {} } next = t + 4000; }
    if (drag) { const el = drag.el, lo = +el.min, hi = +el.max; drag.k++; el.value = String(Math.min(hi, Math.max(lo, drag.x0 + (hi - lo) * 0.12 * Math.sin(Math.PI * drag.k / 45))));
      el.dispatchEvent(new Event('input', { bubbles: true }));
      if (drag.k >= 45) { el.value = String(drag.x0); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); try { pe(el, 'pointerup', 0, 0, 0); } catch (e) {} drag = null; } }
  }
  try { pe(cv, 'pointerup', cx + ox, cy, 0); } catch (e) {}
  return 'frames ' + f;
})()`;

(async () => {
  const res = { repo: REPO, soft: SOFT, when: new Date().toISOString(), cats: CATS, traceFromPageMs: 0 };
  const tracePath = path.join(OUT, 'trace.json'), fd = fs.openSync(tracePath, 'w'); let first = true, nEv = 0;
  fs.writeSync(fd, '{"traceEvents":[');
  let done = null; const complete = new Promise(r => { done = r; });
  const onEvent = m => {
    if (m.method === 'Tracing.dataCollected') { for (const e of m.params.value) { fs.writeSync(fd, (first ? '' : ',\n') + JSON.stringify(e)); first = false; nEv++; } }
    else if (m.method === 'Tracing.tracingComplete') done();
  };
  // the trace starts AT THE NAVIGATION (page_rig's onNavigate): the program burst (~17.7 s) and the frameless stretch both inside it;
  // page ms ~ trace ms from the earliest event (the navigation), +-0.2 s
  const rig = await require(path.join(__dirname, '..', 'page_rig.js')).start({ size: SOFT ? '960x540' : '1920x1080', cap: SECS + 420, headed: !SOFT, needGpu: !SOFT, soft: SOFT,
    boot: 300, repo: REPO, name: 'gpu-trace', q: opt('q', undefined),
    onNavigate: async r => { r.onEvent = onEvent;
      // --ring (8 Dec): the buffer filled in the page's first 7 s (1.25 GB, 3080): a ring keeps the LAST --bufkb instead, and
      // --endAfter s ends the trace that long after the boot's 'gone' (the garage's first frame ends ~0.1 s after it) - no hand
      const tc = RING ? { recordMode: 'recordContinuously', traceBufferSizeInKb: BUFKB, includedCategories: CATS, excludedCategories: ['*'] }
        : { recordMode: 'recordAsMuchAsPossible', includedCategories: CATS, excludedCategories: ['*'] };
      const st = await r.cmd('Tracing.start', { transferMode: 'ReportEvents', traceConfig: tc });
      if (st && st.error) throw new Error('Tracing.start: ' + JSON.stringify(st.error));
      log('trace on at the navigation'); },
    init: SKIP > 0 ? `setTimeout(function () { try { if (window.BOOT && BOOT.state === 'loading') { var b = document.getElementById('bootSkip'); if (b) b.click(); } } catch (e) {} }, ${SKIP * 1000});` : undefined,
    seed: { 'flydiy.wip': fs.readFileSync(CARD, 'utf8') } }).catch(e => { log('rig start: ' + (e && e.message)); return null; });
  if (!rig) { fs.writeSync(fd, ']}'); fs.closeSync(fd); process.exit(2); }
  res.gpu = rig.gpu;
  try {
    if (END_AFTER > 0) { await new Promise(r => setTimeout(r, END_AFTER * 1000)); res.hand = 'none (--endAfter ' + END_AFTER + ')'; }
    else { const left = Math.max(10, SECS - (await rig.ev('performance.now()')) / 1000);
      res.hand = await rig.ev(HAND(left), (left + 120) * 1000); }
    res.boot = await rig.J(`(() => { const L = (window.BOOT && BOOT.log) || []; return L.filter(e => e.k === 'gone' || e.k === 'ready' || e.k === 'fail').map(e => [e.k, Math.round(e.t)]); })()`);
    res.timeOrigin = await rig.ev('performance.timeOrigin');
    await rig.cmd('Tracing.end');
    await Promise.race([complete, new Promise(r => setTimeout(r, 120000))]);
  } catch (e) { res.error = String(e && e.stack || e); log('FAILED ' + res.error); }
  finally { fs.writeSync(fd, ']}'); fs.closeSync(fd); }
  res.events = nEv; log('trace: ' + nEv + ' events -> ' + tracePath);
  // ---- the summary: process / thread names, the complete slices ('X', and B/E pairs) per thread, the longest and the totals by name
  try {
    const T = JSON.parse(fs.readFileSync(tracePath, 'utf8')).traceEvents;
    const pn = new Map(), tn = new Map();
    for (const e of T) if (e.ph === 'M') { if (e.name === 'process_name') pn.set(e.pid, e.args.name); if (e.name === 'thread_name') tn.set(e.pid + ':' + e.tid, e.args.name); }
    // the page's clock: performance.now() = (trace ts in us - timeOrigin's ts) / 1000 - read from a renderer event's ts against
    // the page's own now() at the trace start is fragile; use the earliest trace ts as the trace start (= page traceFromPageMs)
    let ts0 = Infinity; for (const e of T) if (e.ts && e.ph !== 'M' && e.ts < ts0) ts0 = e.ts;
    const pageMs = us => Math.round((us - ts0) / 1000 + (res.traceFromPageMs || 0));
    const slices = [], open = new Map();
    for (const e of T) {
      if (e.ph === 'X' && e.dur != null) slices.push({ pid: e.pid, tid: e.tid, name: e.name, cat: e.cat, ts: e.ts, dur: e.dur, args: e.args });
      else if (e.ph === 'B') { const k = e.pid + ':' + e.tid; (open.get(k) || open.set(k, []).get(k)).push(e); }
      else if (e.ph === 'E') { const k = e.pid + ':' + e.tid, st = open.get(k); const b = st && st.pop(); if (b) slices.push({ pid: e.pid, tid: e.tid, name: b.name, cat: b.cat, ts: b.ts, dur: e.ts - b.ts, args: b.args }); }
    }
    const who = s => (pn.get(s.pid) || 'pid ' + s.pid) + ' / ' + (tn.get(s.pid + ':' + s.tid) || 'tid ' + s.tid);
    const isGpu = s => /gpu/i.test(pn.get(s.pid) || '') || /CrGpuMain|VizCompositor|ANGLE|Shader|GLCompile/i.test(tn.get(s.pid + ':' + s.tid) || '');
    const top = slices.filter(isGpu).sort((a, b) => b.dur - a.dur).slice(0, 60).map(s => ({ who: who(s), name: s.name, cat: s.cat, atMs: pageMs(s.ts), ms: Math.round(s.dur / 1000), args: s.args ? JSON.stringify(s.args).slice(0, 160) : undefined }));
    const tot = new Map(); for (const s of slices) if (isGpu(s)) { const k = who(s) + ' | ' + s.name; const v = tot.get(k) || { n: 0, ms: 0, max: 0 }; v.n++; v.ms += s.dur / 1000; v.max = Math.max(v.max, s.dur / 1000); tot.set(k, v); }
    res.threads = [...new Set(slices.map(who))].sort();
    res.longestGpu = top;
    res.totalsGpu = [...tot.entries()].sort((a, b) => b[1].ms - a[1].ms).slice(0, 50).map(([k, v]) => ({ k, n: v.n, ms: Math.round(v.ms), maxMs: Math.round(v.max) }));
    log('GPU-process threads: ' + res.threads.filter(t => /gpu/i.test(t)).join(' ; '));
    for (const s of top.slice(0, 25)) log(String(s.ms).padStart(7) + ' ms at ' + (s.atMs / 1000).toFixed(1) + ' s  ' + s.who + '  ' + s.name + (s.args ? '  ' + s.args : ''));
  } catch (e) { res.summaryError = String(e && e.message || e); log('summary failed: ' + res.summaryError); }
  fs.writeFileSync(path.join(OUT, 'summary.json'), JSON.stringify(res, null, 1));
  await rig.close();
})();
