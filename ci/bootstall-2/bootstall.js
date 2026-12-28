#!/usr/bin/env node
// bootstall2.js = bootstall.js + the WORLD (REDS 28 Dec: the full game boots the garage first and builds the world after it, FLYDIY_LAB.gfS) - A0 28 Dec (the HP: the FULL game stuck at 18 % from s 106 to the 600-s cap, 0 errors; it loaded in 75-82 s on
// 25 Dec): WHERE A BOOT STOPS. One tree, one fresh headless Chromium (software GL - the weakest machine there is), the page
// as a first-time player opens it, and every 5 s the loading screen's own state (BOOT: state, step, its fraction, the bar as
// drawn) plus the boot log's new lines. A read that takes > 8 s is written BLOCKED (the main thread is busy, not waiting).
// Ends when the garage is up (BOOT.state gone), or at the cap; the last line says which.
//
//   node bootstall.js --tree=<repo tree (flyDiy/ inside)> --label=<name> [--page=index.html] [--q=<query, no ?>] [--cap=600]
//                     [--out=<file.jsonl>] [--welcome=click|leave]
// Prints a line per sample and a summary: "UP at N s" | "STALLED: step X since N s, bar P %" | "BLOCKED since N s in step X".
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const { spawn, execSync } = require('child_process');
const arg = (k, d) => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const TREE = arg('tree'), LABEL = arg('label', 'tree'), PAGE = arg('page', 'index.html'), Q = arg('q', ''), CAP = +arg('cap', 900) * 1000,
      OUT = arg('out', ''), WELCOME = arg('welcome', 'click');
if (!TREE || !fs.existsSync(path.join(TREE, 'flyDiy', PAGE))) { console.log('usage: see the top of bootstall.js (no ' + PAGE + ' in ' + TREE + '/flyDiy)'); process.exit(2); }
const CHROME = [process.env.CHROME, '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'].find(p => p && fs.existsSync(p));
if (!CHROME) { console.log('no Chrome'); process.exit(2); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
const getJSON = url => new Promise((res, rej) => { http.get(url, r => { let b = ''; r.on('data', d => b += d); r.on('end', () => { try { res(JSON.parse(b)); } catch (e) { rej(e); } }); }).on('error', rej); });
const killTree = p => { if (!p || p.exitCode != null) return;
  try { if (process.platform === 'win32') execSync('taskkill /PID ' + p.pid + ' /T /F', { stdio: 'ignore' }); else process.kill(-p.pid, 'SIGKILL'); }
  catch (e) { try { p.kill('SIGKILL'); } catch (e2) {} } };
const t0 = Date.now(), sec = () => Math.round((Date.now() - t0) / 1000);
const lines = []; const out = o => { lines.push(o); if (OUT) fs.appendFileSync(OUT, JSON.stringify(o) + '\n'); };

// the loading screen's state; boot.js keeps BOOT on window (state, steps, stepI, current, frac, log, _runT, _preW, _stepE, _stepT)
const READ = `(() => { const B = window.BOOT; if (!B) return { noBoot: true, ready: document.readyState };
  const fill = document.querySelector('#bootBar > *'); let bar = null;
  try { const m = getComputedStyle(fill).transform; const k = /matrix\\(([^,]+)/.exec(m); bar = k ? +(+k[1]).toFixed(3) : null; } catch (e) {}
  const L = B.log || []; const from = window.__BS_N || 0; window.__BS_N = L.length;
  return { s: B.state, set: B.set, i: B.stepI, n: (B.steps || []).length, cur: B.current && B.current.id, frac: B.frac == null ? null : +(+B.frac).toFixed(3),
    runT: B._runT ? Math.round(B._runT) : 0, preW: B._preW ? Math.round(B._preW) : 0, stepE: B._stepE ? Math.round(B._stepE) : 0,
    inStep: B._stepT ? Math.round(performance.now() - B._stepT) : null, bar, now: Math.round(performance.now()),
    welcome: !!(document.querySelector('#welcome') && document.querySelector('#welcome').offsetParent !== null),
    gfx: (() => { try { return window.GFX && GFX.get().preset; } catch (e) { return null; } })(),
    gf: (() => { try { const L = window.FLYDIY_LAB, G = L && L.gfS; return L ? { on: !!L.gf, running: !!G.running, done: !!G.done, step: G.step || null, ms: G.ms || null, why: G.why || null } : null; } catch (e) { return null; } })(),
    log: L.slice(from).map(e => { const o = {}; for (const k in e) { const v = e[k]; o[k] = typeof v === 'string' ? v.slice(0, 80) : (typeof v === 'number' || typeof v === 'boolean') ? v : undefined; } return o; }) }; })()`;

(async () => {
  let fallback = '';
  try { fallback = path.dirname(execSync('git rev-parse --path-format=absolute --git-common-dir', { cwd: TREE }).toString().trim()); } catch (e) {}
  const srvPort = 8700 + (process.pid % 200), dbg = 9700 + (process.pid % 200);
  const serve = path.join(TREE, 'flyDiy', 'tools', '_serve.js');
  const srv = spawn(process.execPath, [serve, String(srvPort), TREE].concat(fallback && path.resolve(fallback) !== path.resolve(TREE) ? ['--fallback', fallback] : []), { stdio: 'ignore' });
  const udd = fs.mkdtempSync(path.join(os.tmpdir(), 'bootstall_'));
  const ch = spawn(CHROME, ['--headless=new', '--disable-gpu', '--enable-unsafe-swiftshader', '--no-first-run', '--no-default-browser-check',
    '--mute-audio', '--window-size=1280,800', '--remote-debugging-port=' + dbg, '--user-data-dir=' + udd]
    .concat(process.getuid && process.getuid() === 0 ? ['--no-sandbox'] : []).concat(['about:blank']), { stdio: 'ignore', detached: process.platform !== 'win32' });
  let ws = null, verdict = '';
  try {
    for (let i = 0; i < 40; i++) { try { await new Promise((res, rej) => http.get('http://127.0.0.1:' + srvPort + '/flyDiy/' + PAGE, r => { r.resume(); r.statusCode === 200 ? res() : rej(); }).on('error', rej)); break; } catch (e) { await sleep(500); } }
    let tgt = null; for (let i = 0; i < 60 && !tgt; i++) { await sleep(250); try { tgt = (await getJSON('http://127.0.0.1:' + dbg + '/json')).find(t => t.type === 'page'); } catch (e) {} }
    if (!tgt) throw new Error('no page target');
    ws = new WebSocket(tgt.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('CDP socket')); });
    let id = 0; const waits = new Map(); const errs = [];
    ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && waits.has(m.id)) { waits.get(m.id)(m); waits.delete(m.id); }
      else if (m.method === 'Runtime.exceptionThrown') errs.push(String((m.params.exceptionDetails.exception && m.params.exceptionDetails.exception.description) || m.params.exceptionDetails.text).split('\n')[0].slice(0, 160));
      else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errs.push('console.error: ' + String((m.params.args[0] || {}).value || '').slice(0, 160)); };
    const cmd = (method, params, ms) => new Promise(r => { const i = ++id; waits.set(i, r); ws.send(JSON.stringify({ id: i, method, params: params || {} }));
      if (ms) setTimeout(() => { if (waits.has(i)) { waits.delete(i); r({ timeout: true }); } }, ms); });
    await cmd('Page.enable'); await cmd('Runtime.enable');
    const url = 'http://127.0.0.1:' + srvPort + '/flyDiy/' + PAGE + (Q ? '?' + Q : '');
    await cmd('Page.navigate', { url });
    console.log('[' + LABEL + '] ' + url + ' (software GL, a fresh profile)');
    let blockedSince = null, last = null, sameSince = null, upAt = null;
    while (Date.now() - t0 < CAP) {
      await sleep(5000);
      const r = await cmd('Runtime.evaluate', { expression: READ, returnByValue: true }, 8000);
      if (r.timeout) { if (blockedSince == null) blockedSince = sec(); out({ t: sec(), BLOCKED: true, since: blockedSince, cur: last && last.cur }); console.log('  ' + sec() + ' s BLOCKED (since ' + blockedSince + ' s, in ' + (last && last.cur) + ')'); continue; }
      blockedSince = null;
      const v = r.result && r.result.result && r.result.result.value; if (!v) { out({ t: sec(), err: JSON.stringify(r.result && r.result.exceptionDetails).slice(0, 200) }); continue; }
      if (v.welcome && WELCOME === 'click') await cmd('Runtime.evaluate', { expression: '(() => { const b = document.querySelector("#welcome .wplay"); if (b && !b.disabled) { b.click(); return 1; } return 0; })()' }, 5000);
      const key = [v.s, v.i, v.cur, v.bar, v.gf && v.gf.step, v.gf && v.gf.done].join('|'); if (key !== (last && last._k)) sameSince = sec();
      v._k = key; v.t = sec(); out(v); last = v;
      if ((v.s === 'gone' || v.s === 'ready') && upAt == null) upAt = v.t;
      console.log('  ' + v.t + ' s ' + (v.noBoot ? 'no BOOT yet (' + v.ready + ')' : v.s + ' ' + v.set + ' step ' + v.i + '/' + v.n + ' ' + (v.cur || '-') + ' frac ' + v.frac + ' bar ' + v.bar +
        (v.inStep != null ? ' (' + Math.round(v.inStep / 1000) + ' s in it, expected ' + Math.round(v.stepE / 1000) + ')' : '') + (v.runT ? '' : ' [before run()]') + (v.welcome ? ' WELCOME' : '') + ' ' + (v.gfx || '')) +
        (v.gf ? ' | world ' + (v.gf.done ? 'DONE' + (v.gf.ms ? ' ' + Math.round(v.gf.ms / 1000) + ' s' : '') + (v.gf.why ? ' (' + v.gf.why + ')' : '') : v.gf.running ? 'running ' + (v.gf.step || '?') : v.gf.on ? 'not begun' : 'garage-first off') : '') +
        (v.log && v.log.length ? '\n      log: ' + v.log.map(e => JSON.stringify(e)).join(' ') : ''));
      // bootstall-2 (REDS 28 Dec): the full game builds the world AFTER the garage (garage-first): wait for it too
      if (upAt != null && (!v.gf || !v.gf.on || v.gf.done)) { verdict = 'GARAGE UP at ' + upAt + ' s, WORLD ' + (v.gf && v.gf.on ? 'done at ' + v.t + ' s' + (v.gf.why ? ' (' + v.gf.why + ')' : '') : 'n/a (garage-first off)'); break; }
    }
    if (!verdict) verdict = blockedSince != null ? 'BLOCKED since ' + blockedSince + ' s in ' + (upAt != null ? 'the world (' + (last && last.gf && last.gf.step) + ')' : 'step ' + (last && last.cur)) :
      upAt != null ? 'GARAGE UP at ' + upAt + ' s, WORLD STALLED: ' + (last && last.gf ? (last.gf.running ? 'step ' + last.gf.step : 'never began') : '?') + ' unchanged since ' + sameSince + ' s' :
      'STALLED: ' + (last ? (last.runT ? 'step ' + last.i + ' ' + last.cur : 'before run() (scripts / the island read)') + ' unchanged since ' + sameSince + ' s, bar ' + last.bar : 'no read');
    if (errs.length) console.log('  page errors (' + errs.length + '): ' + errs.slice(0, 8).join(' | '));
  } catch (e) { verdict = 'ERROR ' + String(e.message || e).slice(0, 200); }
  finally { try { ws && ws.close(); } catch (e) {} killTree(ch); killTree(srv); await sleep(1000); try { fs.rmSync(udd, { recursive: true, force: true }); } catch (e) {} }
  console.log('[' + LABEL + '] VERDICT ' + verdict);
  out({ verdict, label: LABEL });
  process.exit(0);
})();
