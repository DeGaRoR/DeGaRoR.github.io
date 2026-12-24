#!/usr/bin/env node
// hb_loadtime.js - DO THE LESSONS MAKE THE LOADING LONGER? (HANDBOOK-5, 2026-12-20; the user's condition, via A0: include
// them "only if we confirm they don't make the loadings longer")
//
//   node tools/handbook/hb_loadtime.js [--n=4] [--secs=400] [--gpu] [--arms=on,hidden,still]
//     -> per boot: the lessons ON (the default: handbook.<h8>.js asked for, a chapter shown) or HIDDEN (flydiy.hb.off:
//        no request, the plain loading screen), alternated ON, HIDDEN, HIDDEN, ON, ... in fresh profiles; then the
//        medians and the spread. Measured on the served index.html (tools/_serve.js), a default sandbox boot:
//          app    when app.js ran (window.FLYDIY_PLAYER's setter, as GATE LAZY reads it)
//          ready  when the loading screen first lifted (BOOT's log: 'gone'), the whole loading
//          lesson when the chapter showed (ON only), and the main thread's long tasks over 50 ms during the loading
// SwiftShader by default (a cloud session); --gpu on the box (a GPU slot: tools/workbench boxlock). The spread of two
// runs of the same arm is the noise to read the difference against.
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), net = require('net');
const { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..', '..'), REPO = path.resolve(ROOT, '..');
const arg = (k, d) => { const a = process.argv.find(s => s.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const N = +arg('n', 4), SECS = +arg('secs', 400), GPU = process.argv.includes('--gpu');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const freePort = () => new Promise((res, rej) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); s.on('error', rej); });
const HOOK = `(() => { let v; window.__lt = { app: null, long: [] };
  Object.defineProperty(window, 'FLYDIY_PLAYER', { configurable: true, get: () => v, set: x => { if (!window.__lt.app) window.__lt.app = performance.now(); v = x; } });
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) window.__lt.long.push([e.startTime, e.duration]); }).observe({ type: 'longtask', buffered: true }); } catch (e) {} })();`;
const med = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : NaN; };

(async () => {
  let PW = null; for (const p of ['playwright', '/opt/node-tools/node_modules/playwright', 'playwright-core']) { try { PW = require(p); break; } catch (e) {} }
  if (!PW) { console.log('no Playwright here'); process.exit(2); }
  const port = await freePort();
  const server = spawn(process.execPath, [path.join(ROOT, 'tools', '_serve.js'), String(port), REPO], { stdio: 'ignore' });
  for (let i = 0; ; i++) { const up = await new Promise(res => { const rq = http.get('http://127.0.0.1:' + port + '/flyDiy/version.json', r => { r.resume(); res(true); }); rq.on('error', () => res(false)); }); if (up) break; if (i > 80) throw new Error('no server'); await sleep(250); }
  const b = await PW.chromium.launch({ args: GPU ? ['--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-compositing', '--disable-accelerated-2d-canvas'] });
  const URL0 = 'http://127.0.0.1:' + port + '/flyDiy/index.html?mode=sandbox';   // the menu skipped: the loading alone
  const rows = [];
  // --arms=on,hidden[,still]: 'still' = the lessons on, their animations held (the chapter drawn, nothing moving): it
  // tells the cost of the moving frames from the cost of the file and its pictures. Rotated each round.
  const ARMS = arg('arms', 'on,hidden').split(','), order = [];
  for (let i = 0; i < N; i++) for (let k = 0; k < ARMS.length; k++) order.push(ARMS[(i + k) % ARMS.length]);
  for (const arm of order) {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
    await ctx.addInitScript(HOOK);
    if (arm === 'still') await ctx.addInitScript(() => { document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '#bootHb, #bootHb * { animation-play-state: paused !important; }'; document.head.appendChild(st); }); });
    if (arm === 'hidden') await ctx.addInitScript(() => { try { localStorage.setItem('flydiy.hb.off', '1'); } catch (e) {} });
    let hbReq = 0; ctx.on('request', r => { if (/\/handbook\.[0-9a-f]{8}\.js$/.test(r.url())) hbReq++; });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e.message || e).slice(0, 120)));
    await p.goto(URL0, { waitUntil: 'domcontentloaded', timeout: SECS * 1000 });
    let r = null, lesson = null;
    for (const end = Date.now() + SECS * 1000; Date.now() < end;) {
      r = await p.evaluate(() => { const B = window.BOOT, g = B && B.log && B.log.find(e => e.k === 'gone');
        return { app: window.__lt && window.__lt.app, gone: g ? g.t : null, t0: B ? B.t0 : null,
          cur: B && B.hb && B.hb.current ? B.hb.current() : null, long: window.__lt ? window.__lt.long : [] }; }).catch(() => null);
      if (r && r.cur && lesson == null) lesson = await p.evaluate(() => performance.now());
      if (r && r.gone != null) break; await sleep(500);
    }
    // BOOT's log times count from BOOT.t0 (performance.now() when boot.js ran, shifted by B.shift): the page's clock = t0 + t
    const goneAt = r && r.gone != null ? r.t0 + (r.gone) : null;
    const longIn = r ? r.long.filter(([s]) => goneAt == null || s < goneAt) : [];
    const row = { arm, app: r && r.app, ready: goneAt, lesson, hbReq, longN: longIn.length, longMs: longIn.reduce((a, [, d]) => a + d, 0), errs: errs.length };
    rows.push(row);
    console.log(`${arm.padEnd(6)} app ${row.app ? (row.app / 1000).toFixed(1) : '-'} s · loading over ${row.ready ? (row.ready / 1000).toFixed(1) : 'not in ' + SECS + ' s'} s · lesson ${row.lesson ? (row.lesson / 1000).toFixed(1) + ' s' : '-'} · handbook requests ${hbReq} · long tasks ${row.longN} (${(row.longMs / 1000).toFixed(1)} s) · page errors ${errs.length}`);
    await ctx.close();
  }
  await b.close(); server.kill();
  for (const k of ['app', 'ready', 'longMs']) {
    const of = a => rows.filter(r => r.arm === a && r[k] != null).map(r => r[k] / 1000), off = of('hidden');
    console.log(k.padEnd(6) + ' ' + ARMS.map(a => { const v = of(a); return `${a.toUpperCase()} median ${med(v).toFixed(2)} s [${v.map(x => x.toFixed(1)).join(' ')}]` + (a !== 'hidden' && off.length ? ` (${(med(v) - med(off)) >= 0 ? '+' : ''}${(med(v) - med(off)).toFixed(2)} s)` : ''); }).join(' · '));
  }
})();
