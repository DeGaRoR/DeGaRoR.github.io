#!/usr/bin/env node
// _xraylate_check.js - GATE XRAYLATE (WS-774 c, the user 28 Dec via A0: "I agree with chopping off the 100 seconds"):
// ON THE TWO WEAKEST PRESETS THE SEE-THROUGH VIEW'S PROGRAMS ARE LINKED AT ITS FIRST USE, NOT BEFORE THE GARAGE OPENS.
//
// The HP's first visit (HD 620): the see-through twins (compileXrayVariants: PHYSICAL, CRAFT_NEAR_ONLY, ~25-50 s a program
// through ANGLE's D3D compiler) were ~100 s of first light. On potato and laptop app.js now leaves them out of every boot
// path; the see-through switch's first tick is held, the twins link with the async compile under a note that counts and
// moves, and the switch is ticked again for real when they are ready (B9 whole: nothing until the player asks).
//
// The page: dev.html (sandbox, headless Chromium, software GL), ?gfx=potato&xraylate=1 (the software rung keeps its boot links:
// the switch forces the weak-chip path there), the garage booted to the end. Then:
//   1  the boot left the twins out: FLYDIY_XRAYLATE.deferred() true, asked() false
//   2  the switch's first tick (as the editor's INSIDE button does it: #xray ticked + 'change') is HELD: the box unticked,
//      the view not see-through (CAGE_VIEW.xray 0), the note #xrayPrep up and saying "Preparing the see-through view"
//   3  the twins linked, the view comes on by itself: CAGE_VIEW.xray 1, #xray ticked, the note gone, its ms noted
//   4  the control, the same page without the switch: the software rung defers nothing, the tick goes straight through
// --selftest: four mutants of the served app.js, each red, none inert:
//   a  never deferred (xrayLate always false)          -> 1 red
//   b  the tick not held (no capture listener's stop)  -> 2 red
//   c  the view never ticked again after the link      -> 3 red
//   d  the software rung deferred too (no soft() return) -> 4 red
//
//   node tools/_xraylate_check.js [--selftest]   -> "GATE XRAYLATE: PASS|FAIL|SKIP"
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const { spawn, execSync } = require('child_process');
const T = __dirname, FLY = path.join(T, '..'), REPO = path.join(FLY, '..'), APPJS = path.join(FLY, 'src', 'viewer', 'app.js');
const SELFTEST = process.argv.includes('--selftest');
const CHROME = [process.env.CHROME, 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser']
  .find(p => p && fs.existsSync(p));
if (!CHROME) { console.log('GATE XRAYLATE: SKIP (no Chrome / Chromium on this machine)'); process.exit(0); }
if (typeof WebSocket === 'undefined') { console.log('GATE XRAYLATE: SKIP (no WebSocket in this node - 22+ has it)'); process.exit(0); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
const getJSON = url => new Promise((res, rej) => { http.get(url, r => { let b = ''; r.on('data', d => b += d); r.on('end', () => { try { res(JSON.parse(b)); } catch (e) { rej(e); } }); }).on('error', rej); });
let fails = 0, checks = 0;
const ok = (c, m, why) => { checks++; if (!c) fails++; console.log((c ? '  ok     ' : '  FAIL   ') + m + (why ? '\n           ' + why : '')); return c; };
const t00 = Date.now(), log = s => console.log('  [+' + Math.round((Date.now() - t00) / 1000) + 's] ' + s);
const killTree = p => { if (!p || p.exitCode != null) return;
  try { if (process.platform === 'win32') execSync('taskkill /PID ' + p.pid + ' /T /F', { stdio: 'ignore' }); else process.kill(-p.pid, 'SIGKILL'); }
  catch (e) { try { p.kill('SIGKILL'); } catch (e2) {} } };

const MUTANTS = [
  ['a', 'never deferred', s => s.replace("if (xrayLate()) { xrayDeferred = true; return Promise.resolve(); }", ''), 1],
  ['b', 'the tick not held', s => s.replace("e.stopImmediatePropagation(); e.stopPropagation(); c.checked = false; S.held++;", 'S.held++;'), 2],
  ['c', 'never ticked again', s => s.replace("if (x && !x.checked) { x.checked = true; x.dispatchEvent(new Event('change')); }", ''), 3],
  ['d', 'the software rung deferred too', s => s.replace('if (window.GFX && GFX.soft && GFX.soft()) return false; ', ''), 4],
];
const READ = `(() => { const X = window.FLYDIY_XRAYLATE, V = window.CAGE_VIEW, c = document.getElementById('xray'), n = document.getElementById('xrayPrep');
  return { boot: window.BOOT && BOOT.state, preset: window.GFX && GFX.get ? GFX.get().preset : null, has: !!X,
    deferred: X ? X.deferred() : null, asked: X ? X.asked() : null, preparing: X ? X.preparing() : null, held: X ? X.held : null, ms: X ? X.ms : null,
    box: c ? c.checked : null, view: V ? V.xray : null, note: n && !n.hidden ? n.textContent : null }; })()`;
const TICK = `(() => { const c = document.getElementById('xray'); if (!c) return { err: 'no #xray' }; c.checked = true; c.dispatchEvent(new Event('change')); return ${READ}; })()`;   // the read in the same task: the hold and the note are synchronous

async function page(tag, { query, appText, after }) {
  const R = { tag, reads: {}, err: '', served: 0 };
  let fallback = '';
  try { fallback = path.dirname(execSync('git rev-parse --path-format=absolute --git-common-dir', { cwd: FLY }).toString().trim()); } catch (e) {}
  const salt = (process.pid + tag.length * 13) % 250, srvPort = 8550 + salt, dbg = 9550 + salt;
  const srv = spawn(process.execPath, [path.join(T, '_serve.js'), String(srvPort), REPO].concat(fallback && fallback !== REPO ? ['--fallback', fallback] : []), { stdio: 'ignore' });
  const udd = fs.mkdtempSync(path.join(os.tmpdir(), 'cdp_xraylate_'));
  const ch = spawn(CHROME, ['--headless=new', '--disable-gpu', '--enable-unsafe-swiftshader', '--no-first-run', '--no-default-browser-check',
    '--mute-audio', '--window-size=1280,800', '--remote-debugging-port=' + dbg, '--user-data-dir=' + udd]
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
      const p = m.params;
      if (/\/src\/viewer\/app\.js/.test(p.request.url) && appText != null) { R.served++;
        cmd('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'application/javascript; charset=utf-8' }, { name: 'Cache-Control', value: 'no-store' }],
          body: Buffer.from(appText, 'utf8').toString('base64') }); return; }
      cmd('Fetch.continueRequest', { requestId: p.requestId }); };
    const ev = async expr => { const r = await cmd('Runtime.evaluate', { expression: expr, returnByValue: true });
      if (!r.result || r.result.exceptionDetails) return { err: JSON.stringify(r.result && r.result.exceptionDetails || r.error).slice(0, 300) }; return r.result.result.value; };
    await cmd('Page.enable'); await cmd('Runtime.enable');
    if (appText != null) await cmd('Fetch.enable', { patterns: [{ urlPattern: '*/src/viewer/app.js*', requestStage: 'Request' }] });
    await cmd('Page.navigate', { url: 'http://127.0.0.1:' + srvPort + '/flyDiy/dev.html?mode=sandbox&audio=0&gfx=potato&' + (query || 'xraylate=1') });
    let v = null; for (let i = 0; i < 300; i++) { await sleep(2000); v = await ev(READ); if (v && v.boot === 'gone') break; }
    R.reads.booted = v; log(tag + ': booted ' + JSON.stringify(v));
    if (!(v && v.boot === 'gone')) throw new Error('the garage never finished booting (600 s)');
    for (let i = 0; i < 15; i++) { await sleep(2000); v = await ev(READ); if (v && v.box !== null) break; }   // the cage panel's switch
    await sleep(3000);   // the room settled (a settle step may still be calling compileXrayVariants)
    R.reads.tick = await ev(TICK); log(tag + ': the tick, read in its own task ' + JSON.stringify(R.reads.tick));
    let w = null; for (let i = 0; i < after / 2000; i++) { await sleep(2000); w = await ev(READ); if (w && !w.preparing && w.view === 1) break; }
    await sleep(1500); R.reads.end = await ev(READ); log(tag + ': end ' + JSON.stringify(R.reads.end));
  } catch (e) { R.err = String(e.message || e).slice(0, 300); log(tag + ': ERROR ' + R.err); }
  finally { try { ws && ws.close(); } catch (e) {} killTree(ch); killTree(srv); await sleep(1500); try { fs.rmSync(udd, { recursive: true, force: true }); } catch (e) {} }
  return R;
}
const judge = R => {
  const b = R.reads.booted || {}, t = R.reads.tick || {}, e = R.reads.end || {};
  return { 1: !!(b.has && b.deferred === true && b.asked === false),
           2: !!(t.held >= 1 && t.box === false && t.view === 0 && /^Preparing the see-through view/.test(t.note || '')),
           3: !!(e.view === 1 && e.box === true && e.note === null && e.preparing === false && e.ms > 0),
           4: !!(b.deferred === false && t.held === 0 && t.view === 1 && t.note === null) };
};
(async () => {
  console.log('POTATO: THE SEE-THROUGH VIEW AT ITS FIRST USE (dev.html?gfx=potato, the garage booted)');
  const R = await page('potato', { after: 300000 });
  const j = judge(R), say = k => JSON.stringify(R.reads[k] || null) + (R.err ? ' ' + R.err : '');
  ok(j[1], '1 the boot left the see-through twins out (deferred, not asked)', say('booted'));
  ok(j[2], '2 the first tick is held: box unticked, the view not on, the note "Preparing the see-through view..." up', say('tick'));
  ok(j[3], '3 the twins linked, the view came on by itself, the note gone', say('end'));
  console.log('THE CONTROL: the same page with no ?xraylate - the software rung keeps the boot links (GARAGEBUGS-PAGE ticks and reads at once)');
  const C = await page('control', { query: 'xraylate=-', after: 20000 });   // (no switch: the software rung itself)
  const cb = C.reads.booted || {}, ct = C.reads.tick || {};
  ok(judge(C)[4], '4 the software rung with no switch: nothing deferred, the tick goes straight through',
    JSON.stringify({ booted: cb, tick: ct }) + (C.err ? ' ' + C.err : ''));
  if (SELFTEST) {
    console.log('SELFTEST: four mutants of the served app.js, each red, none inert');
    const src = fs.readFileSync(APPJS, 'utf8');
    for (const [k, name, fn, n] of MUTANTS) {
      const m = fn(src);
      if (m === src) { ok(false, 'selftest ' + k + ': ' + name + ' is red (check ' + n + ')', 'INERT: the mutant changed nothing in app.js'); continue; }
      const M = await page('mutant ' + k, n === 4 ? { appText: m, query: 'xraylate=-', after: 20000 } : { appText: m, after: 300000 });
      if (!M.served) { ok(false, 'selftest ' + k + ': ' + name + ' is red (check ' + n + ')', 'INERT: app.js was never fetched through the intercept'); continue; }
      const mj = judge(M);
      ok(mj[n] === false, 'selftest ' + k + ': ' + name + ' is red (check ' + n + ')', 'check ' + n + ' read ' + (mj[n] ? 'GREEN' : 'red') + (M.err ? ' (' + M.err + ')' : ''));
    }
  }
  console.log(checks + ' checks, ' + fails + ' failed (' + Math.round((Date.now() - t00) / 1000) + ' s)');
  console.log('GATE XRAYLATE: ' + (fails ? 'FAIL' : 'PASS'));
  process.exit(fails ? 1 : 0);
})();
