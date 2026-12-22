#!/usr/bin/env node
// restamp.js - RE-STAMP A SHIPPED CERTIFICATE THE WAY GATE BENCH ASKS (EDITOR-WINS, 8 Dec, for REDS/A0: "Re-stamp the rufus")
// _bench_check.js SHIPPED_CERTS: "load the file in the game, run the bench check, save the file the game writes, and record
// both hashes; never edit the plaque's numbers". This drives the game page (served from --root, SwiftShader, the desktop
// profile's garage), brings the file in through the fleet's own Import (#gFile -> readFile -> loadSpec, plane_shot.js's
// door), presses the bench check (BENCH_RUN('shake'), the row button's own run), waits for it and the wing loading to
// settle, and writes what the game saved (GARAGE_SPEC.json()) to --out/game.json, with its BENCH_STATE to --out/state.json.
// The file to commit is composed after (compose.js): the original spec byte for byte, the plaque and log the game wrote.
//
//   node restamp.js --root <served repo root> --build <file.json> --out <dir> [--secs 1500] [--chrome <exe>] [--query k=v] [--profile phone|desktop (default phone: the garage alone, plane_shot's proven boot)]
'use strict';
const { spawn } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path'), net = require('net');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] != null && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const T0 = Date.now();
const log = (...a) => console.log('[' + ((Date.now() - T0) / 1000).toFixed(1).padStart(6) + ' s]', ...a);
const ROOT = path.resolve(opt('root')), FLY = path.join(ROOT, 'flyDiy'), FILE = path.resolve(opt('build')), OUT = path.resolve(opt('out'));
const SECS = +opt('secs', 1500), stop = T0 + SECS * 1000, left = () => stop - Date.now();
fs.mkdirSync(OUT, { recursive: true });
const CHROME = opt('chrome', ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'].find(p => fs.existsSync(p)));
const freePort = () => new Promise((res, rej) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); s.on('error', rej); });

async function launch() {
  const port = await freePort(), udd = fs.mkdtempSync(path.join(os.tmpdir(), 'restamp_'));
  const args = ['--remote-debugging-port=' + port, '--user-data-dir=' + udd, '--no-first-run', '--no-default-browser-check',
    '--ignore-gpu-blocklist', '--window-size=1280,800', '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows', '--hide-scrollbars', '--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', 'about:blank'];
  const proc = spawn(CHROME, args, { stdio: 'ignore' });
  for (let i = 0; i < 60; i++) { try { const v = await (await fetch('http://127.0.0.1:' + port + '/json/version')).json(); if (v) return { proc, port, ver: v }; } catch (e) {} await sleep(500); }
  try { proc.kill(); } catch (e) {}
  throw new Error('no DevTools port');
}
async function connect(port) {
  const base = 'http://127.0.0.1:' + port, tab = await (await fetch(base + '/json/new?about:blank', { method: 'PUT' })).json();
  const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const waits = new Map(), S = { closed: false, crashed: false, exc: [], dialogs: [] };
  const cmd = (method, params) => S.closed ? Promise.resolve({ error: { message: 'closed' } }) : new Promise(r => { const i = ++id; waits.set(i, r); ws.send(JSON.stringify({ id: i, method, params: params || {} })); });
  ws.onmessage = e => { const m = JSON.parse(e.data);
    if (m.id && waits.has(m.id)) { waits.get(m.id)(m); waits.delete(m.id); }
    if (m.method === 'Inspector.targetCrashed') S.crashed = true;
    if (m.method === 'Runtime.exceptionThrown') S.exc.push(((m.params.exceptionDetails.exception || {}).description || m.params.exceptionDetails.text || '').split('\n')[0]);
    if (m.method === 'Page.javascriptDialogOpening') { S.dialogs.push(m.params.type + ': ' + m.params.message); cmd('Page.handleJavaScriptDialog', { accept: true }); } };
  ws.onclose = () => { S.closed = true; for (const f of waits.values()) f({ error: { message: 'closed' } }); waits.clear(); };
  const ev = async (expr, ms = 120000) => {
    const r = await Promise.race([cmd('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }), sleep(ms).then(() => ({ error: { message: 'timeout ' + ms } }))]);
    if (r.error) throw new Error(r.error.message);
    const d = r.result; if (d.exceptionDetails) throw new Error((d.exceptionDetails.exception || {}).description || d.exceptionDetails.text);
    return d.result.value; };
  for (const d of ['Page.enable', 'Runtime.enable', 'Inspector.enable', 'DOM.enable']) await cmd(d);
  return { cmd, ev, S };
}

(async () => {
  const sp = await freePort();
  const serve = spawn(process.execPath, [path.join(FLY, 'tools', '_serve.js'), String(sp), ROOT], { stdio: 'ignore' });
  let B = null, code = 1;
  try {
    B = await launch(); log('browser', B.ver.Browser, '(SwiftShader)');
    const C = await connect(B.port);
    const until = async (what, expr, every = 1000) => { for (;;) { let v = null; try { v = await C.ev(expr, 60000); } catch (e) {}
      if (v) return v; if (C.S.crashed) throw new Error('page crashed waiting for ' + what); if (left() <= 0) throw new Error('timed out waiting for ' + what); await sleep(every); } };
    const url = 'http://localhost:' + sp + '/flyDiy/index.html?profile=' + (opt('profile', 'phone') === 'desktop' ? 'desktop' : 'phone') + '&gfx=laptop&intro=0&idle=0&phmat=full' + (opt('query') ? '&' + opt('query') : '');
    log('page', url);
    await C.cmd('Page.navigate', { url });
    await until('the garage', '!!(window.BOOT && BOOT.state === "gone" && BOOT.set === "garage" && BOOT.stepI >= (BOOT.steps || []).length && !BOOT.current && window.CAGE_UI && window.GARAGE_SPEC && window.BENCH_RUN)', 2000);
    log('garage up');
    await C.ev('(() => { for (const x of document.querySelectorAll(".dfClose, .npCancel")) try { x.click(); } catch (e) {} try { if (window.NEW_PLANE && NEW_PLANE.isOpen()) NEW_PLANE.close(); } catch (e) {} return 1; })()');
    await sleep(3000);
    // THE USER'S DOOR: the fleet's Import
    const doc = await C.cmd('DOM.getDocument', { depth: 0 });
    const node = (await C.cmd('DOM.querySelector', { nodeId: doc.result.root.nodeId, selector: '#gFile' })).result.nodeId;
    if (!node) throw new Error('no #gFile');
    const want = JSON.parse(fs.readFileSync(FILE, 'utf8')), wc = want.spec.cage || {}, keys = Object.keys(wc).filter(k => typeof wc[k] === 'number');
    await C.cmd('DOM.setFileInputFiles', { nodeId: node, files: [FILE] });
    let share = 0;
    for (let i = 0; i < 180 && left() > 0; i++) {
      await sleep(1000);
      let got = {}; try { got = JSON.parse(await C.ev('JSON.stringify((GARAGE_SPEC.get() || {}).cage || {})')) || {}; } catch (e) {}
      const live = keys.filter(k => k in got), ks = live.length >= 0.8 * keys.length ? live : keys;
      share = ks.filter(k => typeof got[k] === 'number' && Math.abs(got[k] - wc[k]) <= 1e-6 * Math.max(1, Math.abs(wc[k]))).length / ks.length;
      if (share >= 0.98 && (await C.ev('GARAGE_SPEC.name()')) ) break;
    }
    log('loaded', (share * 100).toFixed(1) + ' % of the cage rows,', 'slot', await C.ev('GARAGE_SPEC.name()'), 'dialogs', JSON.stringify(C.S.dialogs));
    await sleep(5000);
    const before = await C.ev('JSON.stringify(BENCH_STATE())');
    fs.writeFileSync(path.join(OUT, 'state_before.json'), before);
    const fp0 = await C.ev('BENCH_FP()'); log('fingerprint on the stand', fp0);
    // THE BENCH CHECK, as its row button runs it
    const ran = await C.ev('(() => { const ok = BENCH_RUN("shake"); return JSON.stringify({ ok, why: BENCH_RUN.why, note: BENCH_RUN.note }); })()');
    log('BENCH_RUN shake', ran);
    if (!JSON.parse(ran).ok) throw new Error('the bench check did not run: ' + ran);
    await until('the bench check to settle', '(() => { const r = BENCH_STATE().results, s = r.shake, l = r.load; return !!(s && !s.running && s.fp && (!l || !l.running)); })()', 3000);
    await sleep(5000);
    const st = JSON.parse(await C.ev('JSON.stringify(BENCH_STATE())'));
    fs.writeFileSync(path.join(OUT, 'state.json'), JSON.stringify(st, null, 1));
    const r = st.results, s = r.shake || {}, l = r.load || {}, f = r.flight || {};
    log('shake', s.verdict, 'ok', s.ok, 'design', s.design && s.design.verdict, 'fp', s.fp, s.fps, 'sv', s.sv, 'pv', s.pv, 'stale', !!s.stale);
    log('load', l.verdict, 'ok', l.ok, 'fp', l.fp, 'stale', !!l.stale, '| flight', f.verdict, 'ok', f.ok, 'fp', f.fp, 'stale', !!f.stale);
    log('passed', st.passed, 'stale', st.stale);
    const J = await C.ev('GARAGE_SPEC.json()');
    fs.writeFileSync(path.join(OUT, 'game.json'), J);
    log('wrote', path.join(OUT, 'game.json'), J.length, 'bytes; page errors', JSON.stringify(C.S.exc.slice(0, 5)));
    code = (st.passed && s.ok && !s.stale && f.ok && !f.stale) ? 0 : 3;
  } catch (e) { log('FAIL', e.message); }
  finally { try { B && B.proc.kill(); } catch (e) {} try { serve.kill(); } catch (e) {} }
  log('exit', code); process.exit(code);
})();
