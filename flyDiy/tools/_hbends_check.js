#!/usr/bin/env node
// _hbends_check.js - GATE HBENDS (WS-775 part 2, A0 28 Dec): A LESSON SLIDER'S TWO END WORDS NEVER PRINT ON EACH OTHER.
//
// The HP's loading screen (hp_live17, 1920 x 806): lesson 06's slider read "emptyloaded" - the slider icon (handbook.js SLIDER)
// put its two end words INSIDE its 64-unit box, the first from x 4, the second ending at x 60: a pair longer than ~8 letters
// ("empty"/"loaded", "upright"/"raked", "light"/"sturdy" ...) ran together. They now stand OUTWARD from the track's ends
// (the first ends at x 14, the second starts at x 50) and hang into the hand column's sides.
//
// The page: headless Chromium, a bare page given the handbook's own files off tools/_serve.js (handbook_page.css,
// handbook.css, handbook.js, page*.js - the chapters' HANDBOOK_PAGES), every chapter rendered by HANDBOOK.render in a
// full-window root. At each size, for EVERY slider hand of every chapter:
//   1  1920 x 806 (the HP's screen): the first word ends 2 px or more before the second begins, and both lie inside the hand
//      column (.hb-hands)
//   2  1366 x 768: the same
//   3  375 x 812 (a phone: handbook.css's max-width 700 px rules - the 96 px column, the 40 px icon): the same
//   4  the slider hands were found (at least 20 over the chapters, the 06B "empty"/"loaded" among them) - else 1-3 prove nothing
// --selftest: handbook.js served with the old SLIDER (x 4 start / x 60 end) -> 1 red (the HP's "emptyloaded" again).
//
//   node tools/_hbends_check.js [--selftest]   -> "GATE HBENDS: PASS|FAIL|SKIP"
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const { spawn, execSync } = require('child_process');
const T = __dirname, FLY = path.join(T, '..'), REPO = path.join(FLY, '..'), HB = path.join(FLY, 'src', 'viewer', 'handbook');
const SELFTEST = process.argv.includes('--selftest');
const CHROME = [process.env.CHROME, 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser']
  .find(p => p && fs.existsSync(p));
if (!CHROME) { console.log('GATE HBENDS: SKIP (no Chrome / Chromium on this machine)'); process.exit(0); }
if (typeof WebSocket === 'undefined') { console.log('GATE HBENDS: SKIP (no WebSocket in this node - 22+ has it)'); process.exit(0); }
const SIZES = [[1920, 806], [1366, 768], [375, 812]];
const NEW_SLIDER = '<text x="14" y="22" font-size="11" fill="#a59d8f" text-anchor="end" font-family="inherit">${ends[0]}</text><text x="50" y="22" font-size="11" fill="#a59d8f" font-family="inherit">${ends[1]}</text>';
const OLD_SLIDER = '<text x="4" y="22" font-size="11" fill="#a59d8f" font-family="inherit">${ends[0]}</text><text x="60" y="22" font-size="11" fill="#a59d8f" text-anchor="end" font-family="inherit">${ends[1]}</text>';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const getJSON = url => new Promise((res, rej) => { http.get(url, r => { let b = ''; r.on('data', d => b += d); r.on('end', () => { try { res(JSON.parse(b)); } catch (e) { rej(e); } }); }).on('error', rej); });
let fails = 0, checks = 0;
const ok = (c, m, why) => { checks++; if (!c) fails++; console.log((c ? '  ok     ' : '  FAIL   ') + m + (why ? '\n           ' + why : '')); return c; };
const t00 = Date.now(), log = s => console.log('  [+' + Math.round((Date.now() - t00) / 1000) + 's] ' + s);
const killTree = p => { if (!p || p.exitCode != null) return;
  try { if (process.platform === 'win32') execSync('taskkill /PID ' + p.pid + ' /T /F', { stdio: 'ignore' }); else process.kill(-p.pid, 'SIGKILL'); }
  catch (e) { try { p.kill('SIGKILL'); } catch (e2) {} } };

// the handbook's files, in dev.html's order
const FILES = ['handbook_page.css', 'handbook.css', 'handbook.js'].concat(fs.readdirSync(HB).filter(f => /^page\d+_\w+\.js$/.test(f)).sort());
const LOAD = base => `(async () => {
  const one = f => new Promise((res, rej) => { const e = f.endsWith('.css') ? Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '${base}' + f })
    : Object.assign(document.createElement('script'), { src: '${base}' + f, async: false }); e.onload = () => res(f); e.onerror = () => rej(new Error('load ' + f));
    (f.endsWith('.css') ? document.head : document.body).appendChild(e); });
  for (const f of ${JSON.stringify(FILES)}) await one(f);
  return { pages: (window.HANDBOOK_PAGES || []).length, render: !!(window.HANDBOOK && HANDBOOK.render) }; })()`;
// every chapter rendered, its slider hands measured (the hands are stacked in one grid cell, faded: their boxes are real)
const MEASURE = `(async () => {
  document.documentElement.style.cssText = 'margin:0;height:100%;background:#111'; document.body.style.cssText = 'margin:0;height:100%';
  const out = { sliders: 0, bad: [], seen: [] };
  for (const page of window.HANDBOOK_PAGES) {
    const root = document.createElement('div'); root.style.cssText = 'position:fixed;inset:0;';
    document.body.appendChild(root);
    try { HANDBOOK.render(root, page); } catch (e) { out.bad.push(page.id + ': render threw ' + e.message); root.remove(); continue; }
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const col = root.querySelector('.hb-hands'), C = col ? col.getBoundingClientRect() : null;
    root.querySelectorAll('.hb-hand').forEach((h, i) => {
      const sv = h.querySelector('svg'); if (!sv || !sv.querySelector('.knob')) return;
      const tx = sv.querySelectorAll('text'); if (tx.length !== 2) return;
      out.sliders++;
      const a = tx[0].getBoundingClientRect(), b = tx[1].getBoundingClientRect(), w = tx[0].textContent + '/' + tx[1].textContent;
      out.seen.push(page.id + ':' + w);
      const gap = b.left - a.right, inside = C && a.left >= C.left - 1 && b.right <= C.right + 1;
      if (!(gap >= 2) || !inside) out.bad.push(page.id + ' step ' + (i + 1) + ' "' + w + '": gap ' + gap.toFixed(1) + ' px, words ' + a.left.toFixed(0) + '..' + b.right.toFixed(0) + ' in the column ' + (C ? C.left.toFixed(0) + '..' + C.right.toFixed(0) : 'none'));
    });
    root.remove();
  }
  return out; })()`;

async function run(tag, appText) {
  const R = { tag, sizes: {}, err: '', served: 0 };
  let fallback = '';
  try { fallback = path.dirname(execSync('git rev-parse --path-format=absolute --git-common-dir', { cwd: FLY }).toString().trim()); } catch (e) {}
  const salt = (process.pid + tag.length * 17) % 250, srvPort = 8300 + salt, dbg = 9300 + salt;
  const srv = spawn(process.execPath, [path.join(T, '_serve.js'), String(srvPort), REPO].concat(fallback && fallback !== REPO ? ['--fallback', fallback] : []), { stdio: 'ignore' });
  const udd = fs.mkdtempSync(path.join(os.tmpdir(), 'cdp_hbends_'));
  const ch = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--mute-audio', '--window-size=1920,806',
    '--remote-debugging-port=' + dbg, '--user-data-dir=' + udd].concat(process.getuid && process.getuid() === 0 ? ['--no-sandbox'] : []).concat(['about:blank']),
    { stdio: 'ignore', detached: process.platform !== 'win32' });
  let ws = null;
  try {
    const base = 'http://127.0.0.1:' + srvPort + '/flyDiy/src/viewer/handbook/';
    for (let i = 0; i < 40; i++) { try { await new Promise((res, rej) => http.get(base + 'handbook.js', r => { r.resume(); r.statusCode === 200 ? res() : rej(); }).on('error', rej)); break; } catch (e) { await sleep(500); } }
    let tgt = null; for (let i = 0; i < 60 && !tgt; i++) { await sleep(250); try { tgt = (await getJSON('http://127.0.0.1:' + dbg + '/json')).find(t => t.type === 'page'); } catch (e) {} }
    if (!tgt) throw new Error('no page target from Chrome');
    ws = new WebSocket(tgt.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('CDP socket')); });
    let id = 0; const waits = new Map();
    const cmd = (method, params) => new Promise(r => { const i = ++id; waits.set(i, r); ws.send(JSON.stringify({ id: i, method, params: params || {} })); });
    ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && waits.has(m.id)) { waits.get(m.id)(m); waits.delete(m.id); return; }
      if (m.method !== 'Fetch.requestPaused') return;
      const p = m.params;
      // the bare page, on the server's own origin (an about:blank page may not load from 127.0.0.1: Chrome's private-network rule)
      if (/\/__hbends\.html/.test(p.request.url)) {
        cmd('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'text/html; charset=utf-8' }],
          body: Buffer.from('<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body></body></html>', 'utf8').toString('base64') }); return; }
      if (/\/handbook\/handbook\.js/.test(p.request.url) && appText != null) { R.served++;
        cmd('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'application/javascript; charset=utf-8' }],
          body: Buffer.from(appText, 'utf8').toString('base64') }); return; }
      cmd('Fetch.continueRequest', { requestId: p.requestId }); };
    const ev = async expr => { const r = await cmd('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
      if (!r.result || r.result.exceptionDetails) return { err: JSON.stringify(r.result && r.result.exceptionDetails || r.error).slice(0, 300) }; return r.result.result.value; };
    await cmd('Page.enable'); await cmd('Runtime.enable');
    await cmd('Fetch.enable', { patterns: [{ urlPattern: '*/__hbends.html*', requestStage: 'Request' }].concat(appText != null ? [{ urlPattern: '*/handbook/handbook.js*', requestStage: 'Request' }] : []) });
    // a bare page in the game's folder (dev.html's: the chapters' pictures are relative to it), made by the intercept above
    await cmd('Page.navigate', { url: 'http://127.0.0.1:' + srvPort + '/flyDiy/__hbends.html' });
    for (let i = 0; i < 20; i++) { await sleep(300); const d = await ev('document.readyState'); if (d === 'complete') break; }
    const L = await ev(LOAD(base)); log(tag + ': loaded ' + JSON.stringify(L));
    if (!L || L.err || !L.pages || !L.render) throw new Error('the handbook did not load: ' + JSON.stringify(L));
    for (const [w, h] of SIZES) {
      await cmd('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 700 });
      await sleep(400);
      R.sizes[w + 'x' + h] = await ev(MEASURE);
      const m = R.sizes[w + 'x' + h]; log(tag + ' ' + w + 'x' + h + ': ' + (m && m.sliders) + ' sliders, ' + (m && m.bad ? m.bad.length : '?') + ' bad');
    }
  } catch (e) { R.err = String(e.message || e).slice(0, 300); log(tag + ': ERROR ' + R.err); }
  finally { try { ws && ws.close(); } catch (e) {} killTree(ch); killTree(srv); await sleep(1500); try { fs.rmSync(udd, { recursive: true, force: true }); } catch (e) {} }
  return R;
}
const clean = m => !!(m && !m.err && m.sliders >= 20 && m.bad && m.bad.length === 0);
(async () => {
  console.log('THE LESSON SLIDERS\' END WORDS (handbook.js SLIDER), every chapter, three sizes');
  const src = fs.readFileSync(path.join(HB, 'handbook.js'), 'utf8');
  const R = await run('today', null);
  const say = k => { const m = R.sizes[k]; return m ? (m.err ? m.err : m.sliders + ' sliders' + (m.bad.length ? '; ' + m.bad.slice(0, 6).join(' | ') : '')) : 'not measured ' + R.err; };
  ok(clean(R.sizes['1920x806']), '1 1920 x 806 (the HP): every slider\'s end words 2 px apart or more, inside the hand column', say('1920x806'));
  ok(clean(R.sizes['1366x768']), '2 1366 x 768: the same', say('1366x768'));
  ok(clean(R.sizes['375x812']), '3 375 x 812 (a phone): the same', say('375x812'));
  const m1 = R.sizes['1920x806'];
  ok(!!(m1 && m1.sliders >= 20 && m1.seen.some(s => /^06B:empty\/loaded$/.test(s))), '4 the slider hands were found (20 or more; 06B "empty"/"loaded" among them)', m1 ? m1.sliders + ' found' : R.err);
  if (SELFTEST) {
    console.log('SELFTEST: handbook.js served with the old SLIDER (x 4 / x 60) -> 1 red');
    if (!src.includes(NEW_SLIDER)) ok(false, 'selftest: the old SLIDER is red (row 1)', 'INERT: today\'s SLIDER text not found in handbook.js');
    else {
      const M = await run('old SLIDER', src.replace(NEW_SLIDER, OLD_SLIDER));
      if (!M.served) ok(false, 'selftest: the old SLIDER is red (row 1)', 'INERT: handbook.js was never fetched through the intercept');
      else ok(!clean(M.sizes['1920x806']), 'selftest: the old SLIDER is red (row 1)', (M.sizes['1920x806'] ? M.sizes['1920x806'].bad.slice(0, 3).join(' | ') : M.err) || 'row 1 read GREEN');
    }
  }
  console.log(checks + ' checks, ' + fails + ' failed (' + Math.round((Date.now() - t00) / 1000) + ' s)');
  console.log('GATE HBENDS: ' + (fails ? 'FAIL' : 'PASS'));
  process.exit(fails ? 1 : 0);
})();
