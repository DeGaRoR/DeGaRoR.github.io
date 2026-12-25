#!/usr/bin/env node
// bp_view_rig.js — THE BLUEPRINT VIEW'S SWAP, MEASURED IN A HEADED CHROME (REF-WIZARD; the user 28 Nov: "We should be
// able to swap the garage 3d view and the blueprint views without any loading or freeze, and a button should be
// available on the main interface. The functionality should also be available for mobile").
//
//   node tools/bp_view_rig.js [--url http://127.0.0.1:8517/flyDiy/index.html] [--out <dir>] [--swaps 5] [--mode desktop|phone]
//                             [--plane builds/chinook_2026-09-21_corrected.json | none] --sheet <library key> [--settle ms]
//                             [--base ms] [--profile]
//
// A visible Chrome (the box's rule: GPU runs headed, through cpu_token.sh's --gpu lane) on the game's own page, a fresh
// profile: the garage boots, the library's Chinook blueprint is pinned on the build through the desk's own door
// (BLUEPRINT.loadLibrary), then, on the desktop (1600 x 900) and as a phone (375 x 812, touch, ?profile=phone):
//   - the frame times with no swap (the baseline), then across N swaps 3D -> blueprint -> 3D pressed on the TOP BAR'S
//     BUTTON (#edView button[data-q="bpview"]): the longest frame, the 95th percentile, the click handler's own time;
//   - touch (phone): a one-finger drag pans the view, a two-finger pinch zooms it (Input.dispatchTouchEvent);
//   - pictures: the 3D view, and the blueprint view side / top / front, each with the button visible.
// Writes <out>/bp_view_rig.json and the PNGs; prints a summary. Serve the worktree first (preview flydiy-refwiz / _serve.js).
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http');
const { spawn } = require('child_process');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
// (24 Dec 2026: the library's only sheet, the Chinook 2S, was retired with the 3D-model fitting tools: --sheet names a row now)
const SHEET = arg('sheet', '');
if (!SHEET) { console.error('bp_view_rig: --sheet <a blueprint_library.js key> is required (the library has no default sheet since 24 Dec 2026)'); process.exit(2); }
const URL0 = arg('url', 'http://127.0.0.1:8517/flyDiy/index.html');
const OUT = path.resolve(arg('out', path.join(os.tmpdir(), 'bp_view_rig')));
const SWAPS = +arg('swaps', 5);
const CHROME = [process.env.CHROME, 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'].filter(Boolean).find(p => fs.existsSync(p));
if (!CHROME) { console.error('no Chrome found (set CHROME)'); process.exit(2); }
fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const getJSON = url => new Promise((res, rej) => { http.get(url, r => { let b = ''; r.on('data', d => b += d); r.on('end', () => { try { res(JSON.parse(b)); } catch (e) { rej(e); } }); }).on('error', rej); });

// the page-side measurement: frames across swaps pressed on the top bar's button
const MEASURE = `(async (N, BASE_MS) => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const T0 = performance.now(), longs = [];
  const rec = () => { const d = []; let last = performance.now(), run = true;
    const f = t => { const dt = t - last; d.push(dt); if (dt > 40) longs.push({ at: +(last - T0).toFixed(0), ms: +dt.toFixed(1) }); last = t; if (run) requestAnimationFrame(f); }; requestAnimationFrame(f);
    return () => { run = false; return d; }; };
  const stat = d => { const s = d.slice(2).sort((a, b) => a - b); return { frames: s.length, max: +s[s.length - 1].toFixed(1),
    p95: +s[Math.floor(s.length * 0.95)].toFixed(1), median: +s[Math.floor(s.length / 2)].toFixed(1) }; };
  const B = window.BP_VIEW, btn = () => document.querySelector('#edView button[data-q="bpview"]') || (document.querySelector('#edRail [data-f="display"]') || { click() {} }).click() || document.querySelector('#edView button[data-q="bpview"]');   // (EDITOR-WINS 1c: the switch lives in the display flyout)
  if (!btn()) return { error: 'no top-bar button' };
  if (B.isOpen()) btn().click();
  await sleep(1500);
  let stop = rec(); await sleep(BASE_MS); const base = stat(stop()); base.longFrames = longs.slice();
  longs.length = 0;
  stop = rec(); const clicks = [], marks = [];
  for (let i = 0; i < N; i++) {
    let a = performance.now(); marks.push('open ' + (a - T0).toFixed(0)); btn().click(); clicks.push(+(performance.now() - a).toFixed(1));
    await sleep(1600);
    a = performance.now(); marks.push('close ' + (a - T0).toFixed(0)); btn().click(); clicks.push(+(performance.now() - a).toFixed(1));
    await sleep(900);
  }
  const swap = stat(stop());
  // COLD: an edit (a whole build) and the view opened 50 ms later - the read and the raster run while it is up
  const longs0 = longs.length;
  stop = rec(); const P = window.CAGE_UI.P, k = 'wgSpan', v0 = P[k];
  window.CAGE_UI.setParam(k, v0 * 0.97); window.CAGE_UI.build(); await sleep(50);
  btn().click(); await sleep(3000); btn().click(); await sleep(600);
  window.CAGE_UI.setParam(k, v0); window.CAGE_UI.build(); await sleep(400);
  const cold = stat(stop()); cold.longFrames = longs.slice(longs0);
  return { base, swap, cold, clickMs: clicks, clickMax: Math.max.apply(null, clicks), longFrames: longs, marks, outlineTris: B.state.tris ? B.state.tris.length / 9 : 0 };
})`;

(async () => {
  const dbg = 9300 + (process.pid % 500), udd = fs.mkdtempSync(path.join(os.tmpdir(), 'bpv_rig_'));
  const ch = spawn(CHROME, ['--no-first-run', '--no-default-browser-check', '--mute-audio', '--window-size=1660,1000',
    '--remote-debugging-port=' + dbg, '--user-data-dir=' + udd, 'about:blank'], { stdio: 'ignore' });
  let ws = null;
  const res = { url: URL0, when: new Date().toISOString() };
  try {
    let tgt = null; for (let i = 0; i < 80 && !tgt; i++) { await sleep(250); try { tgt = (await getJSON('http://127.0.0.1:' + dbg + '/json')).find(t => t.type === 'page'); } catch (e) {} }
    if (!tgt) throw new Error('no page target from Chrome');
    ws = new WebSocket(tgt.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('CDP socket')); });
    let id = 0; const waits = new Map(); ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && waits.has(m.id)) { waits.get(m.id)(m); waits.delete(m.id); } };
    const cmd = (method, params) => new Promise(r => { const i = ++id; waits.set(i, r); ws.send(JSON.stringify({ id: i, method, params: params || {} })); });
    const ev = async (expr, awaitP) => { const r = await cmd('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: !!awaitP });
      if (r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 400)); return r.result.result.value; };
    const shot = async name => { const r = await cmd('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(OUT, name + '.png'), Buffer.from(r.result.data, 'base64')); };
    const size = (w, h, mobile) => cmd('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: mobile ? 2 : 1, mobile: !!mobile });
    const garage = async () => {
      for (let i = 0; i < 240; i++) {
        // the garage up: the loading screen gone (BOOT.state 'gone'), the view's chrome shown; a fresh profile's first entry
        // opens the new-aeroplane chooser over it - closed, so the 3D view is what the swap is measured against
        const ok = await ev(`!!(window.CAGE_UI && window.CAGE_UI.lastSheet && window.BP_VIEW && window.BOOT && window.BOOT.state === 'gone' && document.getElementById('edView') && !document.getElementById('edView').hidden)`).catch(() => false);
        if (ok) { await sleep(3000); await ev(`(() => { const N = window.NEW_PLANE; if (N && N.isOpen && N.isOpen()) N.close(); return true; })()`); return true; }
        await sleep(1000);
      }
      throw new Error('the garage never came up');
    };
    await cmd('Page.enable');
    const ONLY = arg('mode', '');
    for (const [mode, w, h, mobile, q] of [['desktop', 1600, 900, false, ''], ['phone', 375, 812, true, '&profile=phone']]) {
      if (ONLY && ONLY !== mode) continue;
      await size(w, h, mobile);
      await cmd('Emulation.setTouchEmulationEnabled', { enabled: mobile, maxTouchPoints: mobile ? 5 : 1 });
      await cmd('Page.navigate', { url: URL0 + '?world=none&mode=sandbox&audio=0&intro=0' + q });
      await garage();
      // the blueprint on the build, once (the profile keeps it: the phone run reloads the same working build)
      // --plane <file>: a listed aeroplane opened first (its own blueprint after it: the matching is judged on its own sheet)
      const PLANE = arg('plane', 'builds/chinook_2026-09-21_corrected.json');
      if (mode === 'desktop' || ONLY) {
        if (PLANE !== 'none') {
          await ev(`(async () => { const L = await window.GARAGE_SPEC.planeLists(); const p = L.find(x => x.file === ${JSON.stringify(PLANE)}) || { file: ${JSON.stringify(PLANE)} };
            await window.GARAGE_SPEC.openListed(p); return true; })()`, true);
          await sleep(8000);
        }
        await ev(`(async () => { window.confirm = () => true; await window.BLUEPRINT.boot(); return await window.BLUEPRINT.loadLibrary(${JSON.stringify(SHEET)}); })()`, true);
      }
      // the outline read behind the 3D view (the prewarm): wait until it is in
      for (let i = 0; i < 60; i++) { if (await ev(`!!window.BP_VIEW.state.tris`)) break; await sleep(500); }
      res[mode] = { prewarmed: await ev(`!!window.BP_VIEW.state.tris`) };
      // the garage's own late work settles first (a shader the stand compiles lazily some seconds after it is up was
      // measured at 0.8-2.5 s in ONE frame with no swap at all - not the swap's): --settle ms
      await sleep(+arg('settle', 1500));
      await shot(mode + '_3d');
      const PROF = process.argv.includes('--profile');
      if (PROF) { await cmd('Profiler.enable'); await cmd('Profiler.setSamplingInterval', { interval: 500 }); await cmd('Profiler.start'); }
      await ev(`(() => { const N = window.NEW_PLANE; if (N && N.isOpen && N.isOpen()) N.close(); return true; })()`);
      res[mode].chooserOpen = await ev(`!!(window.NEW_PLANE && window.NEW_PLANE.isOpen && window.NEW_PLANE.isOpen())`);
      res[mode].measure = await ev(MEASURE + '(' + SWAPS + ', ' + (+arg('base', 4000)) + ')', true);
      if (PROF) {
        const pr = (await cmd('Profiler.stop')).result.profile;
        fs.writeFileSync(path.join(OUT, mode + '.cpuprofile'), JSON.stringify(pr));
        // self time by function, the top 25 (url:line)
        const self = new Map(), byId = new Map(pr.nodes.map(n => [n.id, n]));
        const dt = pr.timeDeltas || [];
        for (let i = 0; i < pr.samples.length; i++) {
          const n = byId.get(pr.samples[i]), cf = n.callFrame, k = (cf.functionName || '(anon)') + ' ' + (cf.url || '').split('/').pop() + ':' + (cf.lineNumber + 1);
          self.set(k, (self.get(k) || 0) + (dt[i] || 0) / 1000);
        }
        res[mode].selfMs = [...self.entries()].sort((x, y) => y[1] - x[1]).slice(0, 25).map(([k, v]) => k + ' ' + v.toFixed(0));
      }
      // the three views, through the top bar's button and the view tabs
      await ev(`(document.querySelector('#edView button[data-q="bpview"]') || (document.querySelector('#edRail [data-f="display"]').click(), document.querySelector('#edView button[data-q="bpview"]'))).click()`);
      for (const v of ['side', 'top', 'front']) {
        await ev(`window.BP_VIEW.setView('${v}'); document.querySelectorAll('#bpvBar button').forEach(b => { if (b.textContent === 'snap') b.click(); })`);
        await sleep(1800); await shot(mode + '_bp_' + v);
      }
      if (mobile) {
        // touch: a one-finger drag pans, a two-finger spread zooms
        await ev(`window.BP_VIEW.setView('side')`); await sleep(800);
        const before = await ev(`({ x: window.BP_VIEW.state.panX, z: window.BP_VIEW.state.zoom })`);
        // the view's own middle (on a phone the properties sheet takes the lower half)
        const R = await ev(`(() => { const r = document.getElementById('bpvCanvas').getBoundingClientRect(), b = document.getElementById('bpvBar').getBoundingClientRect();
          const sheet = document.querySelector('#edPanel, #edWrap, #edRows'); const top = b.bottom + 10; return { x: r.left + r.width / 2, y: top + 40 }; })()`);
        const T = (type, pts) => cmd('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, i) => ({ x: p[0], y: p[1], id: i })) });
        res[mode].touchAt = R;
        await T('touchStart', [[R.x - 40, R.y]]); for (let k = 1; k <= 8; k++) { await T('touchMove', [[R.x - 40 + k * 10, R.y]]); await sleep(16); } await T('touchEnd', []);
        await sleep(300);
        const panned = await ev(`({ x: window.BP_VIEW.state.panX, z: window.BP_VIEW.state.zoom })`);
        await T('touchStart', [[R.x - 30, R.y], [R.x + 30, R.y]]); for (let k = 1; k <= 8; k++) { await T('touchMove', [[R.x - 30 - k * 6, R.y], [R.x + 30 + k * 6, R.y]]); await sleep(16); } await T('touchEnd', []);
        await sleep(300);
        const zoomed = await ev(`({ x: window.BP_VIEW.state.panX, z: window.BP_VIEW.state.zoom })`);
        res[mode].touch = { panPx: +(panned.x - before.x).toFixed(1), zoomRatio: +(zoomed.z / panned.z).toFixed(3) };
        await sleep(1500); await shot(mode + '_bp_touched');
      }
      await ev(`window.BP_VIEW.isOpen() && document.querySelector('#edView button[data-q="bpview"]').click()`);
    }
  } catch (e) { res.error = String(e && e.message || e); }
  finally {
    try { if (ws) ws.close(); } catch (e) {}
    // the whole tree, by its own pid (the box's rule: a Chrome's children outlive a kill of its main process)
    try { if (process.platform === 'win32') require('child_process').spawnSync('taskkill', ['/PID', String(ch.pid), '/T', '/F'], { stdio: 'ignore' }); else ch.kill(); } catch (e) {}
  }
  fs.writeFileSync(path.join(OUT, 'bp_view_rig.json'), JSON.stringify(res, null, 1));
  console.log(JSON.stringify(res, null, 1));
  console.log('pictures and json in ' + OUT);
  process.exit(res.error ? 1 : 0);
})();
