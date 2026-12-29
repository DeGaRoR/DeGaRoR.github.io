#!/usr/bin/env node
// _bootstall_check.js - GATE BOOTSTALL (WS-770, A0 28 Dec): A LOADING THAT HAS STOPPED SAYS SO, IN PLAIN WORDS.
//
// The HP (Chrome 148, Intel HD 620) stood at 18 % for ten minutes in the boot's 'vendor' phase: the page read nothing more,
// no error, no word - boot.js's watchdogs arm at run(), and before it nothing could speak. boot.js now checks from the page's
// first script: run() not begun, the document arrived, no new line in the boot's log for a fair time (45 s, 60 s from the
// start; ?bootstall=<s> shortens both for this gate) -> #bootStalled: "Loading has stopped. Try again, or play the Lab, which
// is lighter." with a reload and the Lab. A line arriving after it takes it away.
//
// The page (dev.html, sandbox, headless Chromium, software GL), the parser stopped ON PURPOSE the way the HP's was: the
// renderer's own script (dev.html's document.write of vendor/three*.js, parser-blocking) is held by the debug port's Fetch.
//   1  while it is held, the notice shows (within 60 s at ?bootstall=6), run() not begun, the boot in 'scripts' / 'vendor'
//   2  its words, exactly, and its two links: 'Try again' (this page) and 'Play the Lab' (lab/)
//   3  the renderer let go: the boot goes on, run() begins, and the notice is gone
//   4  a boot nobody holds (no ?bootstall, the real times): run() begins and no 'stalled' line is ever written
// --selftest: three mutants of the served boot.js (the file on disk untouched), each RED, none INERT:
//   a  the timer never armed                    -> 1 red
//   b  other words                              -> 2 red
//   c  never taken away (both stallOff calls)   -> 3 red
//
//   node tools/_bootstall_check.js [--selftest]   -> "GATE BOOTSTALL: PASS|FAIL|SKIP"
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const { spawn, execSync } = require('child_process');
const T = __dirname, FLY = path.join(T, '..'), REPO = path.join(FLY, '..'), BOOTJS = path.join(FLY, 'src', 'viewer', 'boot.js');
const SELFTEST = process.argv.includes('--selftest');
const CHROME = [process.env.CHROME, 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser']
  .find(p => p && fs.existsSync(p));
if (!CHROME) { console.log('GATE BOOTSTALL: SKIP (no Chrome / Chromium on this machine)'); process.exit(0); }
if (typeof WebSocket === 'undefined') { console.log('GATE BOOTSTALL: SKIP (no WebSocket in this node - 22+ has it)'); process.exit(0); }
const WORDS = 'Loading has stopped. Try again, or play the Lab, which is lighter.';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const getJSON = url => new Promise((res, rej) => { http.get(url, r => { let b = ''; r.on('data', d => b += d); r.on('end', () => { try { res(JSON.parse(b)); } catch (e) { rej(e); } }); }).on('error', rej); });
let fails = 0, checks = 0;
const ok = (c, m, why) => { checks++; if (!c) fails++; console.log((c ? '  ok     ' : '  FAIL   ') + m + (why ? '\n           ' + why : '')); return c; };
const t00 = Date.now(), log = s => console.log('  [+' + Math.round((Date.now() - t00) / 1000) + 's] ' + s);
const killTree = p => { if (!p || p.exitCode != null) return;
  try { if (process.platform === 'win32') execSync('taskkill /PID ' + p.pid + ' /T /F', { stdio: 'ignore' }); else process.kill(-p.pid, 'SIGKILL'); }
  catch (e) { try { p.kill('SIGKILL'); } catch (e2) {} } };

const MUTANTS = [
  ['a', 'the timer never armed', s => s.replace('if (HAS_UI && hasTimer) { stallArmed = now(); setTimeout(stallCheck, 2000); }', ''), 1],
  ['b', 'other words', s => s.replace("'Loading has stopped. Try again, or play the Lab, which is lighter.'", "'Please wait.'"), 2],
  ['c', 'never taken away', s => s.replace("if (B._runT || B.state !== 'loading') { stallOff(); return; }", "if (B._runT || B.state !== 'loading') { return; }")
                                 .replace('stallN = said(); stallT = t; stallOff(); }', 'stallN = said(); stallT = t; }'), 3],
];

const READ = `(() => { const B = window.BOOT; if (!B) return { noBoot: true };
  const el = document.getElementById('bootStalled'), vis = !!(el && !el.hidden && el.offsetParent !== null);
  const tx = document.getElementById('bootStalledText'), a = document.getElementById('bootStalledAgain'), l = document.getElementById('bootStalledLab');
  return { s: B.state, cur: B.current ? B.current.id : null, runT: B._runT ? 1 : 0, stalled: typeof B.stalled === 'function' ? B.stalled() : null, vis,
    text: tx ? tx.textContent : null, again: a ? a.textContent + ' -> ' + a.getAttribute('href') : null, lab: l ? l.textContent + ' -> ' + l.href : null,
    stalledLines: (B.log || []).filter(e => e.k === 'stalled').length, welcome: !!(document.querySelector('#welcome') && document.querySelector('#welcome').offsetParent !== null) }; })()`;

// one page in one fresh Chrome: hold the renderer's script (or not), serve boot.js as given (or the file)
async function page(tag, { hold, bootText, query, untilHeld, untilEnd }) {
  const R = { tag, samples: [], heldSeen: 0, bootServed: 0, err: '' };
  let fallback = '';
  try { fallback = path.dirname(execSync('git rev-parse --path-format=absolute --git-common-dir', { cwd: FLY }).toString().trim()); } catch (e) {}
  const salt = (process.pid + tag.charCodeAt(tag.length - 1) * 7) % 250, srvPort = 8050 + salt, dbg = 9050 + salt;
  const srv = spawn(process.execPath, [path.join(T, '_serve.js'), String(srvPort), REPO].concat(fallback && fallback !== REPO ? ['--fallback', fallback] : []), { stdio: 'ignore' });
  const udd = fs.mkdtempSync(path.join(os.tmpdir(), 'cdp_bootstall_'));
  const ch = spawn(CHROME, ['--headless=new', '--disable-gpu', '--enable-unsafe-swiftshader', '--no-first-run', '--no-default-browser-check',
    '--mute-audio', '--window-size=1280,800', '--remote-debugging-port=' + dbg, '--user-data-dir=' + udd]
    .concat(process.getuid && process.getuid() === 0 ? ['--no-sandbox'] : []).concat(['about:blank']), { stdio: 'ignore', detached: process.platform !== 'win32' });
  let ws = null;
  try {
    for (let i = 0; i < 40; i++) { try { await new Promise((res, rej) => http.get('http://127.0.0.1:' + srvPort + '/flyDiy/dev.html', r => { r.resume(); r.statusCode === 200 ? res() : rej(); }).on('error', rej)); break; } catch (e) { await sleep(500); } }
    let tgt = null; for (let i = 0; i < 60 && !tgt; i++) { await sleep(250); try { tgt = (await getJSON('http://127.0.0.1:' + dbg + '/json')).find(t => t.type === 'page'); } catch (e) {} }
    if (!tgt) throw new Error('no page target from Chrome');
    ws = new WebSocket(tgt.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('CDP socket')); });
    let id = 0; const waits = new Map(), held = [];
    const cmd = (method, params) => new Promise(r => { const i = ++id; waits.set(i, r); ws.send(JSON.stringify({ id: i, method, params: params || {} })); });
    ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && waits.has(m.id)) { waits.get(m.id)(m); waits.delete(m.id); return; }
      if (m.method !== 'Fetch.requestPaused') return;
      const p = m.params, u = p.request.url;
      if (/\/src\/viewer\/boot\.js/.test(u) && bootText != null) { R.bootServed++;
        cmd('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'application/javascript; charset=utf-8' }, { name: 'Cache-Control', value: 'no-store' }],
          body: Buffer.from(bootText, 'utf8').toString('base64') }); return; }
      if (/\/vendor\/three[^/]*\.js/.test(u) && hold) { R.heldSeen++; held.push(p.requestId); return; }   // the parser stops here, as on the HP
      cmd('Fetch.continueRequest', { requestId: p.requestId }); };
    const ev = async expr => { const r = await cmd('Runtime.evaluate', { expression: expr, returnByValue: true });
      if (!r.result || r.result.exceptionDetails) return null; return r.result.result.value; };
    await cmd('Page.enable'); await cmd('Runtime.enable');
    const pats = []; if (bootText != null) pats.push({ urlPattern: '*/src/viewer/boot.js*', requestStage: 'Request' }); if (hold) pats.push({ urlPattern: '*/vendor/three*', requestStage: 'Request' });
    if (pats.length) await cmd('Fetch.enable', { patterns: pats });
    await cmd('Page.navigate', { url: 'http://127.0.0.1:' + srvPort + '/flyDiy/dev.html?mode=sandbox&audio=0' + (query ? '&' + query : '') });
    const sample = async () => { const v = await ev(READ); if (v) { v.t = Math.round((Date.now() - t00) / 1000); R.samples.push(v);
        if (v.welcome) await ev('(() => { const b = document.querySelector("#welcome .wplay"); if (b && !b.disabled) { b.click(); return 1; } return 0; })()'); } return v; };
    if (hold) {   // until the notice shows, or untilHeld
      const tH = Date.now(); let v = null;
      while (Date.now() - tH < untilHeld) { await sleep(1000); v = await sample(); if (v && v.vis) break; }
      R.held = v; log(tag + ': renderer held ' + R.heldSeen + 'x; after ' + Math.round((Date.now() - tH) / 1000) + ' s: ' + JSON.stringify(v));
      await sleep(3000); R.heldLate = await sample();   // still shown a few seconds on (nothing took it away while held)
      for (const rid of held) await cmd('Fetch.continueRequest', { requestId: rid });
      log(tag + ': the renderer let go');
    }
    const tE = Date.now(); let v = null;
    while (Date.now() - tE < untilEnd) { await sleep(2000); v = await sample(); if (v && v.runT && !v.vis) break; }
    if (hold && v && v.runT && v.vis) { await sleep(6000); v = await sample(); }   // (mutant c: still up 6 s into the run)
    R.end = v; log(tag + ': end ' + JSON.stringify(v));
  } catch (e) { R.err = String(e.message || e).slice(0, 300); log(tag + ': ERROR ' + R.err); }
  finally { try { ws && ws.close(); } catch (e) {} killTree(ch); killTree(srv); await sleep(1500); try { fs.rmSync(udd, { recursive: true, force: true }); } catch (e) {} }
  return R;
}

const judge = (R, say) => {
  const h = R.held, hl = R.heldLate, e = R.end, out = {};
  out[1] = !!(R.heldSeen && h && h.vis && h.stalled && !h.runT && /^(scripts|vendor)$/.test(h.cur || '') && hl && hl.vis);
  out[2] = !!(h && h.text === WORDS && /^Try again -> /.test(h.again || '') && /^Play the Lab -> .*\/flyDiy\/lab\/$/.test(h.lab || ''));
  out[3] = !!(e && e.runT && !e.vis && e.stalled === false);
  if (say) {
    ok(out[1], '1 the renderer held (the parser stopped, as on the HP): the notice shows, run() not begun, the boot in scripts / vendor, still shown 3 s on',
      !R.heldSeen ? 'the renderer\'s script was never asked for (nothing held): ' + (R.err || '') : JSON.stringify(h) + ' | 3 s on: ' + JSON.stringify(hl));
    ok(out[2], '2 its words ("' + WORDS + '") and its links (Try again -> this page, Play the Lab -> lab/)', h ? JSON.stringify({ text: h.text, again: h.again, lab: h.lab }) : 'no read');
    ok(out[3], '3 the renderer let go: the boot goes on, run() begins, the notice is gone', JSON.stringify(e) + (R.err ? ' ' + R.err : ''));
  }
  return out;
};

(async () => {
  console.log('THE PARSER STOPPED ON PURPOSE (dev.html?bootstall=6, the renderer\'s script held)');
  const real = await page('held', { hold: true, query: 'bootstall=6', untilHeld: 60000, untilEnd: 600000 });
  judge(real, true);
  console.log('A BOOT NOBODY HOLDS (the real times)');
  const free = await page('free', { hold: false, untilEnd: 600000 });
  const fe = free.end, anyStalled = free.samples.some(s => s.vis || s.stalledLines > 0);
  ok(!!(fe && fe.runT && !anyStalled), '4 a boot nobody holds: run() begins and no "stalled" line is ever written (no notice)',
    JSON.stringify(fe) + (anyStalled ? ' | a sample showed it: ' + JSON.stringify(free.samples.find(s => s.vis || s.stalledLines > 0)) : '') + (free.err ? ' ' + free.err : ''));
  if (SELFTEST) {
    console.log('SELFTEST: three mutants of the served boot.js, each RED, none INERT');
    const src = fs.readFileSync(BOOTJS, 'utf8');
    for (const [k, name, fn, n] of MUTANTS) {
      const m = fn(src);
      if (m === src) { ok(false, 'selftest ' + k + ': ' + name + ' is red (check ' + n + ')', 'INERT: the mutant changed nothing in boot.js'); continue; }
      const R = await page('mutant ' + k, { hold: true, bootText: m, query: 'bootstall=6', untilHeld: 40000, untilEnd: 300000 });
      if (!R.bootServed) { ok(false, 'selftest ' + k + ': ' + name + ' is red (check ' + n + ')', 'INERT: boot.js was never fetched through the intercept'); continue; }
      const j = judge(R, false);
      ok(j[n] === false, 'selftest ' + k + ': ' + name + ' is red (check ' + n + ')', 'check ' + n + ' read ' + (j[n] ? 'GREEN' : 'red') + (R.err ? ' (' + R.err + ')' : ''));
    }
  }
  console.log(checks + ' checks, ' + fails + ' failed (' + Math.round((Date.now() - t00) / 1000) + ' s)');
  console.log('GATE BOOTSTALL: ' + (fails ? 'FAIL' : 'PASS'));
  process.exit(fails ? 1 : 0);
})();
