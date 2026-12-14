#!/usr/bin/env node
// _loadwait_still.js - a STILL of the garage's plane-loading card (garage.js LOAD-WAIT, window.GARAGE_LOAD_WAIT) as it stands on
// the screen: the served page in a headless Chromium (Playwright, SwiftShader - a cloud worker's, never the box's), the garage
// up, the card shown with a plane's name (left up for the shot, taken down after), the whole window shot. The user's ask of
// 14 Dec 20:40 (via A0): "The loading message for loading planes in the garage should appear in the middle of the screen" -
// run on master and on the branch for the before / after pair.
//
//   node tools/_loadwait_still.js --out <file.png> [--name "Piper Cub"] [--w 1600 --h 900] [--secs 300]
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), net = require('net');
const { spawn } = require('child_process');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : d; };
const OUT = opt('out', null), NAME = opt('name', 'Piper Cub'), WD = +opt('w', 1600), HT = +opt('h', 900), SECS = +opt('secs', 300);
const ROOT = path.join(__dirname, '..'), REPO = path.resolve(ROOT, '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const freePort = () => new Promise((res, rej) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); s.on('error', rej); });
function findPlaywright() { for (const p of ['playwright', '/opt/node-tools/node_modules/playwright', 'playwright-core']) { try { return require(p); } catch (e) {} } return null; }

(async () => {
  if (!OUT) { console.log('usage: see the head of this file'); process.exit(2); }
  const PW = findPlaywright();
  if (!PW) { console.log('no Playwright here (a cloud worker\'s tool)'); process.exit(2); }
  const port = await freePort();
  const server = spawn(process.execPath, [path.join(__dirname, '_serve.js'), String(port), REPO], { stdio: 'ignore' });
  let browser = null;
  try {
    for (let i = 0; ; i++) {
      const up = await new Promise(res => { const rq = http.get('http://127.0.0.1:' + port + '/flyDiy/version.json', r => { r.resume(); res(true); }); rq.on('error', () => res(false)); });
      if (up) break; if (i > 80) throw new Error('the static server never answered'); await sleep(250);
    }
    browser = await PW.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
    const page = await browser.newPage({ viewport: { width: WD, height: HT } });
    await page.goto('http://127.0.0.1:' + port + '/flyDiy/index.html?gfx=laptop&town=0&fleet=0', { waitUntil: 'domcontentloaded', timeout: SECS * 1000 });
    const end = Date.now() + SECS * 1000;
    while (Date.now() < end && !(await page.evaluate(() => !!(window.BOOT && window.BOOT.state === 'gone' && window.GARAGE_LOAD_WAIT)).catch(() => false))) await sleep(1000);
    await sleep(4000);
    const box = await page.evaluate(n => { window.__lw = window.GARAGE_LOAD_WAIT(n); const e = document.getElementById('gLoadWait'), c = document.getElementById('c');
      const r = e && e.getBoundingClientRect(), v = c && c.getBoundingClientRect();
      return { card: r ? [r.left, r.top, r.right, r.bottom].map(Math.round) : null, view: v ? [v.left, v.top, v.right, v.bottom].map(Math.round) : null }; }, NAME);
    await sleep(800);
    fs.mkdirSync(path.dirname(path.resolve(OUT)), { recursive: true });
    await page.screenshot({ path: OUT });
    await page.evaluate(() => { if (window.__lw) window.__lw.done(); });
    console.log('LOADWAIT still ' + OUT + ' card ' + JSON.stringify(box.card) + ' view ' + JSON.stringify(box.view));
  } finally { try { if (browser) await browser.close(); } catch (e) {} try { server.kill(); } catch (e) {} }
})().catch(e => { console.log('LOADWAIT still failed: ' + (e && e.message)); process.exit(1); });
