#!/usr/bin/env node
// _hbclear_check.js - GATE HBCLEAR (WS-775, A0 28 Dec): THE LESSON ON THE LOADING SCREEN NEVER FALLS ON THE PROGRESS PANEL.
//
// The HP (1280 x 593, a first visit compiling its shaders): the piloting lesson's legend ("mains first ... nose first") was
// drawn over the loading panel's detail lines - the chapter kept a FIXED 112 px for a panel that grows (the shaders' count,
// two ticker lines, the music, CONTINUE ANYWAY). boot_hb.js now measures the panel (#boot --hbPanelH) and handbook.css
// keeps the chapter above it (desktop).
//
// The page: dev.html (sandbox, headless Chromium, software GL), the boot HELD before run() (the renderer's script held by
// the debug port, as GATE BOOTSTALL), the nose-wheel lesson (10A) opened by the handbook's own door (BOOT.hb.open), and the
// panel grown the way the game grows it: seven ticker keys (BOOT.expect), the shaders' count line, CONTINUE ANYWAY, the
// music's button. Then, at each size:
//   1  1280 x 593 (the HP): every line of the lesson's legend and foot ends above the panel's top
//   2  1366 x 768
//   3  1920 x 1080
//   4  the panel really grew (taller than 112 px at 1280 x 593) and the lesson is up (#boot.hbOn, 10A) - else 1-3 prove nothing
// --selftest: handbook.css served WITHOUT the measured rule (the fixed 112 px of before) -> 1 red (the HP's picture again).
//
//   node tools/_hbclear_check.js [--selftest] [--shot=<dir>]   -> "GATE HBCLEAR: PASS|FAIL|SKIP"
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const { spawn, execSync } = require('child_process');
const T = __dirname, FLY = path.join(T, '..'), REPO = path.join(FLY, '..'), CSS = path.join(FLY, 'src', 'viewer', 'handbook', 'handbook.css');
const SELFTEST = process.argv.includes('--selftest');
const SHOT = (process.argv.find(a => a.startsWith('--shot=')) || '').slice(7) || null;
const CHROME = [process.env.CHROME, 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser']
  .find(p => p && fs.existsSync(p));
if (!CHROME) { console.log('GATE HBCLEAR: SKIP (no Chrome / Chromium on this machine)'); process.exit(0); }
if (typeof WebSocket === 'undefined') { console.log('GATE HBCLEAR: SKIP (no WebSocket in this node - 22+ has it)'); process.exit(0); }
const RULE = 'html:not(.phone) #boot.hbOn #bootHb .hb { padding-bottom:max(112px, calc(var(--hbPanelH, 0px) + 16px)); }';
const SIZES = [[1280, 593], [1366, 768], [1920, 1080]];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const getJSON = url => new Promise((res, rej) => { http.get(url, r => { let b = ''; r.on('data', d => b += d); r.on('end', () => { try { res(JSON.parse(b)); } catch (e) { rej(e); } }); }).on('error', rej); });
let fails = 0, checks = 0;
const ok = (c, m, why) => { checks++; if (!c) fails++; console.log((c ? '  ok     ' : '  FAIL   ') + m + (why ? '\n           ' + why : '')); return c; };
const t00 = Date.now(), log = s => console.log('  [+' + Math.round((Date.now() - t00) / 1000) + 's] ' + s);
const killTree = p => { if (!p || p.exitCode != null) return;
  try { if (process.platform === 'win32') execSync('taskkill /PID ' + p.pid + ' /T /F', { stdio: 'ignore' }); else process.kill(-p.pid, 'SIGKILL'); }
  catch (e) { try { p.kill('SIGKILL'); } catch (e2) {} } };

// the panel grown as the game grows it, and the lesson 10A by the handbook's door
const GROW = `(() => { const B = window.BOOT; if (!B || !B.hb) return 'no BOOT.hb';
  for (const k of ['trees', 'room', 'propTex', 'env', 'props', 'crew', 'crewTex']) B.expect(k, 3);
  const sh = document.getElementById('bootShader'), n = document.getElementById('bootShaderN');
  if (sh) sh.hidden = false; if (n) n.textContent = '60 shaders ready (the first time on this machine: the count is learnt now)';
  const sk = document.getElementById('bootSkip'); if (sk) sk.hidden = false;
  const mu = document.getElementById('bootMusic'); if (mu) { mu.hidden = false; mu.textContent = '\\u266a peaceful royalty free guitar - "montana" - a long title'; }
  const i = B.hb.pages.findIndex(p => p.id === '10A'); if (i < 0) return 'no lesson 10A in the deck';
  B.hb.open(i, true); return 'grown, 10A asked'; })()`;
const MEASURE = `(() => { const boot = document.getElementById('boot'), panel = document.getElementById('bootPanel');
  const pr = panel.getBoundingClientRect(), hb = document.querySelector('#bootHb .hb');
  const lines = [...document.querySelectorAll('#bootHb .hb-legend .li, #bootHb .hb-foot > *')].map(e => ({ e, r: e.getBoundingClientRect() }))
    .filter(x => x.r.width > 0 && x.r.height > 0 && getComputedStyle(x.e).visibility !== 'hidden');
  const worst = lines.reduce((m, x) => x.r.bottom > m.b ? { b: x.r.bottom, t: (x.e.textContent || '').trim().slice(0, 50) } : m, { b: -1, t: '' });
  return { hbOn: boot.classList.contains('hbOn'), cur: window.BOOT.hb.current(), panelTop: Math.round(pr.top), panelH: Math.round(pr.height),
    vh: innerHeight, lines: lines.length, worstBottom: Math.round(worst.b), worstText: worst.t, var: boot.style.getPropertyValue('--hbPanelH'),
    pad: hb ? getComputedStyle(hb).paddingBottom : null }; })()`;

async function page(tag, cssText) {
  const R = { tag, sizes: {}, err: '', served: 0, held: 0 };
  let fallback = '';
  try { fallback = path.dirname(execSync('git rev-parse --path-format=absolute --git-common-dir', { cwd: FLY }).toString().trim()); } catch (e) {}
  const salt = (process.pid + (cssText ? 97 : 0)) % 250, srvPort = 8300 + salt, dbg = 9300 + salt;
  const srv = spawn(process.execPath, [path.join(T, '_serve.js'), String(srvPort), REPO].concat(fallback && fallback !== REPO ? ['--fallback', fallback] : []), { stdio: 'ignore' });
  const udd = fs.mkdtempSync(path.join(os.tmpdir(), 'cdp_hbclear_'));
  const ch = spawn(CHROME, ['--headless=new', '--disable-gpu', '--enable-unsafe-swiftshader', '--no-first-run', '--no-default-browser-check',
    '--mute-audio', '--window-size=1920,1080', '--remote-debugging-port=' + dbg, '--user-data-dir=' + udd]
    .concat(process.getuid && process.getuid() === 0 ? ['--no-sandbox'] : []).concat(['about:blank']), { stdio: 'ignore', detached: process.platform !== 'win32' });
  let ws = null;
  try {
    for (let i = 0; i < 40; i++) { try { await new Promise((res, rej) => http.get('http://127.0.0.1:' + srvPort + '/flyDiy/dev.html', r => { r.resume(); r.statusCode === 200 ? res() : rej(); }).on('error', rej)); break; } catch (e) { await sleep(500); } }
    let tgt = null; for (let i = 0; i < 60 && !tgt; i++) { await sleep(250); try { tgt = (await getJSON('http://127.0.0.1:' + dbg + '/json')).find(t => t.type === 'page'); } catch (e) {} }
    if (!tgt) throw new Error('no page target from Chrome');
    ws = new WebSocket(tgt.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('CDP socket')); });
    let id = 0; const waits = new Map();
    const cmd = (method, params) => new Promise(r => { const i = ++id; waits.set(i, r); ws.send(JSON.stringify({ id: i, method, params: params || {} })); });
    ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && waits.has(m.id)) { waits.get(m.id)(m); waits.delete(m.id); return; }
      if (m.method !== 'Fetch.requestPaused') return;
      const p = m.params, u = p.request.url;
      if (/\/handbook\/handbook\.css/.test(u) && cssText != null) { R.served++;
        cmd('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'text/css; charset=utf-8' }, { name: 'Cache-Control', value: 'no-store' }],
          body: Buffer.from(cssText, 'utf8').toString('base64') }); return; }
      if (/\/vendor\/three[^/]*\.js/.test(u)) { R.held++; return; }   // the boot held before run(): the loading screen stays up
      cmd('Fetch.continueRequest', { requestId: p.requestId }); };
    const ev = async expr => { const r = await cmd('Runtime.evaluate', { expression: expr, returnByValue: true });
      if (!r.result || r.result.exceptionDetails) return { err: JSON.stringify(r.result && r.result.exceptionDetails || r.error).slice(0, 300) }; return r.result.result.value; };
    await cmd('Page.enable'); await cmd('Runtime.enable');
    await cmd('Fetch.enable', { patterns: [{ urlPattern: '*/vendor/three*', requestStage: 'Request' }].concat(cssText != null ? [{ urlPattern: '*/handbook/handbook.css*', requestStage: 'Request' }] : []) });
    await cmd('Emulation.setDeviceMetricsOverride', { width: 1280, height: 593, deviceScaleFactor: 1, mobile: false });
    await cmd('Page.navigate', { url: 'http://127.0.0.1:' + srvPort + '/flyDiy/dev.html?mode=sandbox&audio=0' });
    let g = null; for (let i = 0; i < 60; i++) { await sleep(1000); g = await ev('!!(window.BOOT && window.BOOT.hb && window.BOOT.hb.pages.length)'); if (g === true) break; }
    if (g !== true) throw new Error('the handbook never came (BOOT.hb): ' + JSON.stringify(g));
    log(tag + ': ' + JSON.stringify(await ev(GROW)));
    let up = null; for (let i = 0; i < 40; i++) { await sleep(500); up = await ev('window.BOOT.hb.current()'); if (up === '10A') break; }
    if (up !== '10A') throw new Error('lesson 10A never came up: ' + JSON.stringify(up));
    for (const [w, h] of SIZES) {
      await cmd('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
      await sleep(1200);   // the resize, the observer, a frame or two
      R.sizes[w + 'x' + h] = await ev(MEASURE);
      log(tag + ' ' + w + 'x' + h + ': ' + JSON.stringify(R.sizes[w + 'x' + h]));
      if (SHOT) { const s = await cmd('Page.captureScreenshot', { format: 'jpeg', quality: 80 }); if (s.result) { fs.mkdirSync(SHOT, { recursive: true }); fs.writeFileSync(path.join(SHOT, 'hbclear-' + tag.replace(/\W+/g, '_') + '-' + w + 'x' + h + '.jpg'), Buffer.from(s.result.data, 'base64')); } }
    }
  } catch (e) { R.err = String(e.message || e).slice(0, 300); log(tag + ': ERROR ' + R.err); }
  finally { try { ws && ws.close(); } catch (e) {} killTree(ch); killTree(srv); await sleep(1500); try { fs.rmSync(udd, { recursive: true, force: true }); } catch (e) {} }
  return R;
}
const clear = m => !!(m && !m.err && m.lines > 0 && m.worstBottom <= m.panelTop);
const why = m => m ? (m.err || 'lowest line "' + m.worstText + '" ends at ' + m.worstBottom + ', the panel starts at ' + m.panelTop + ' (panel ' + m.panelH + ' px, --hbPanelH ' + (m.var || 'unset') + ', padding ' + m.pad + ', ' + m.lines + ' lines)') : 'no measure';

(async () => {
  const src = fs.readFileSync(CSS, 'utf8');
  console.log('THE LESSON 10A OVER A GROWN PANEL (dev.html, the boot held)');
  const R = await page('real', null);
  const a = R.sizes['1280x593'];
  ok(clear(a), '1 1280 x 593 (the HP): every line of the legend and the foot ends above the panel', why(a) + (R.err ? ' ' + R.err : ''));
  ok(clear(R.sizes['1366x768']), '2 1366 x 768: the same', why(R.sizes['1366x768']));
  ok(clear(R.sizes['1920x1080']), '3 1920 x 1080: the same', why(R.sizes['1920x1080']));
  ok(!!(a && a.hbOn && a.cur === '10A' && a.panelH > 112), '4 the panel grew past the old 112 px (' + (a ? a.panelH : '?') + ' px) with the lesson 10A up - 1-3 measured something',
    a ? JSON.stringify({ hbOn: a.hbOn, cur: a.cur, panelH: a.panelH }) : R.err);
  if (SELFTEST) {
    console.log('SELFTEST: handbook.css without the measured rule (the fixed 112 px) - check 1 must be red');
    const m = src.replace(RULE, '');
    if (m === src) ok(false, 'selftest: the fixed 112 px is red at 1280 x 593', 'INERT: the rule is not in handbook.css as the gate spells it');
    else { const S = await page('mutant', m); const b = S.sizes['1280x593'];
      if (!S.served) ok(false, 'selftest: the fixed 112 px is red at 1280 x 593', 'INERT: handbook.css was never fetched through the intercept');
      else ok(!!b && !b.err && !clear(b), 'selftest: the fixed 112 px is red at 1280 x 593 (the HP\'s overlap again)', why(b) + (S.err ? ' ' + S.err : '')); }
  }
  console.log(checks + ' checks, ' + fails + ' failed (' + Math.round((Date.now() - t00) / 1000) + ' s)');
  console.log('GATE HBCLEAR: ' + (fails ? 'FAIL' : 'PASS'));
  process.exit(fails ? 1 : 0);
})();
