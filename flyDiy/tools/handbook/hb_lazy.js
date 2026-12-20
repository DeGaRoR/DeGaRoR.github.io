#!/usr/bin/env node
// hb_lazy.js - THE HANDBOOK'S FILE IN A REAL BROWSER: NOTHING WAITS FOR IT (HANDBOOK-5, 2026-12-20)
//
//   node tools/handbook/hb_lazy.js        -> one line per row, "HB LAZY: PASS|FAIL|SKIP"; GATE HANDBOOK runs it
//
// A0 (20 Dec): the lessons move out of index.html into handbook.<h8>.js, asked for by an async tag; "the normal loading
// picture and the full progress show at once; the lesson comes in when its file and its pictures are there. A file that
// is slow, missing or offline leaves the normal screen, with no error and no wait"; hidden, "it is not fetched until
// 'show lessons' is pressed". The page here: the game's own #boot markup (src/viewer/body.html), its style sheets,
// boot.js, then THE BUILT index.html'S OWN LOADER BLOCK (window.FLYDIY_HB_SRC + hb_loader.js, cut out of index.html as
// shipped), then a marker script (the boot's next script: it must run whether the file came or not), served over http
// from flyDiy/ (the built handbook.<h8>.js and media/handbook/ as on the site). Playwright's router holds, refuses or
// drops the file per row:
//   L1 on time: requested ONCE by an async tag; the lesson shows; no page error
//   L2 late (held 3 s): meanwhile the normal screen (no .hbOn, the full panel: #bootWhy shown), the page's next script
//      and DOMContentLoaded already ran, the phase line follows BOOT.phase; then the lesson joins the screen that is up
//   L3 late, after the loading: the screen lifts while the file is held; it arrives: nothing shows, no error; the next
//      BOOT.show deals a lesson
//   L4 late, on the settings screen: it arrives: nothing shows
//   L5 missing (404) and L6 offline (dropped): the normal screen stays, no page error, nothing waits
//   L7 hidden (flydiy.hb.off = '1'): NO REQUEST in 4 s; 'show lessons' shown on the normal screen; pressed: one request,
//      the lesson joins, flydiy.hb.off cleared
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const ROOT = path.join(__dirname, '..', '..');
let fails = 0;
const ok = (c, msg) => { console.log((c ? '  ok   ' : '  FAIL ') + msg); if (!c) fails++; return c; };
const sleep = ms => new Promise(r => setTimeout(r, ms));

function mock() {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const m = /<script>window\.FLYDIY_HB_SRC = "(handbook\.[0-9a-f]{8}\.js)";\n[\s\S]*?<\/script>/.exec(html);
  if (!m) throw new Error('index.html carries no handbook loader block (node tools/build.js)');
  const body = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'body.html'), 'utf8');
  const i0 = body.indexOf('<div id="boot"'), i1 = body.indexOf('<!--__BOOT_SLOT__-->');
  const boot = body.slice(i0, i1).replace(/__GAME_NAME__/g, 'Wingsmith').replace('<!--__SHOTS_SLOT__-->', '');
  const css = ['src/viewer/style.css', 'src/viewer/phone.css', 'src/viewer/handbook/handbook.css'].map(f => `<link rel="stylesheet" href="${f}">`).join('\n');
  return { name: m[1], page: `<!doctype html><html><head><meta charset="utf-8">${css}</head><body>${boot}
<script src="src/viewer/boot.js"></script>
${m[0]}
<script>window.__next = performance.now(); document.addEventListener('DOMContentLoaded', () => { window.__dcl = performance.now(); }); BOOT.phase('garage', 'opening the shed');</script>
</body></html>` };
}

(async () => {
  let PW = null; for (const p of ['playwright', '/opt/node-tools/node_modules/playwright', 'playwright-core']) { try { PW = require(p); break; } catch (e) {} }
  if (!PW) { console.log('HB LAZY: SKIP (no Playwright here)'); process.exit(0); }
  const M = mock();
  const server = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]);
    if (u === '/__hb.html') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(M.page); }
    const f = path.join(ROOT, u); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
    const ext = path.extname(f); r.writeHead(200, { 'content-type': { '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2' }[ext] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(r);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const URL0 = 'http://127.0.0.1:' + server.address().port + '/__hb.html';
  const b = await PW.chromium.launch();
  // one row's page: mode 'pass' | 'hold' (released by the row) | 'missing' | 'drop'; off: the lessons hidden
  async function open(mode, off) {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
    if (off) await ctx.addInitScript(() => { try { localStorage.setItem('flydiy.hb.off', '1'); } catch (e) {} });
    const reqs = [], errs = []; let release = null; const held = new Promise(r => { release = r; });
    await ctx.route('**/' + M.name, async rt => {
      reqs.push(performance.now());
      if (mode === 'missing') return rt.fulfill({ status: 404, body: '' });
      if (mode === 'drop') return rt.abort('internetdisconnected');
      if (mode === 'hold') await held;
      return rt.continue();
    });
    const p = await ctx.newPage();
    p.on('pageerror', e => errs.push(String(e.message || e).slice(0, 160)));
    await p.goto(URL0, { waitUntil: 'domcontentloaded' });
    const st = () => p.evaluate(() => { const bt = document.getElementById('boot'), why = document.getElementById('bootWhy'), sh = document.getElementById('bootHbShow');
      return { hbOn: bt.classList.contains('hbOn'), cur: (window.BOOT.hb && window.BOOT.hb.current) ? window.BOOT.hb.current() : null, stub: !!(window.BOOT.hb && window.BOOT.hb.stub),
        why: !!why && getComputedStyle(why).display !== 'none', phase: (document.getElementById('bootPhase') || {}).textContent || '', next: window.__next != null, dcl: window.__dcl != null,
        show: !!sh && !sh.hidden && getComputedStyle(sh).display !== 'none', off: localStorage.getItem('flydiy.hb.off'), tag: (() => { const t = [...document.scripts].find(x => /handbook\.[0-9a-f]{8}\.js$/.test(x.src)); return t ? t.async : null; })() }; });
    const until = async (f, ms) => { let s; for (const end = Date.now() + ms; Date.now() < end;) { s = await st(); if (f(s)) return s; await sleep(100); } return s || st(); };
    return { ctx, p, reqs, errs, release, st, until };
  }
  try {
    { const r = await open('pass'); const s = await r.until(s => s.cur, 10000);
      ok(r.reqs.length === 1 && s.tag === true && !!s.cur && s.hbOn && !r.errs.length, `L1 on time: ${M.name} asked once by an async tag (${r.reqs.length}), the lesson ${s.cur} shows, no page error ${r.errs.join(' | ')}`); await r.ctx.close(); }
    { const r = await open('hold'); await sleep(3000);
      await r.p.evaluate(() => window.BOOT.phase('garage', 'testing the line'));
      const a = await r.st();
      ok(r.reqs.length === 1 && !a.hbOn && !a.cur && a.why && a.next && a.dcl && /testing the line/.test(a.phase), `L2 late, held 3 s: the normal screen (no hbOn, the full panel), the next script and DOMContentLoaded ran, the phase follows (${JSON.stringify({ hbOn: a.hbOn, why: a.why, next: a.next, dcl: a.dcl, phase: a.phase })})`);
      r.release(); const s = await r.until(s => s.cur, 10000);
      ok(!!s.cur && s.hbOn && !r.errs.length, `L2 released: the lesson ${s.cur} joins the screen that is up, no page error ${r.errs.join(' | ')}`); await r.ctx.close(); }
    { const r = await open('hold'); await sleep(500);
      await r.p.evaluate(() => window.BOOT.hide()); await sleep(900);
      r.release(); await sleep(2500); const a = await r.st();
      ok(!a.hbOn && !a.cur && !r.errs.length && !a.stub, `L3 late, after the loading: the file ran, nothing shows over the game (${JSON.stringify({ hbOn: a.hbOn, cur: a.cur })}) ${r.errs.join(' | ')}`);
      await r.p.evaluate(() => window.BOOT.show('garage')); const s = await r.until(s => s.cur, 10000);
      ok(!!s.cur, `L3 the next loading screen deals a lesson (${s.cur})`); await r.ctx.close(); }
    { const r = await open('hold'); await sleep(500);
      await r.p.evaluate(() => window.BOOT.show('settings', { shots: 'garage' })); await sleep(300);
      r.release(); await sleep(2500); const a = await r.st();
      ok(!a.hbOn && !a.cur && !r.errs.length, `L4 late, on the settings screen: nothing shows (${JSON.stringify({ hbOn: a.hbOn, cur: a.cur })}) ${r.errs.join(' | ')}`); await r.ctx.close(); }
    for (const [mode, label] of [['missing', 'L5 missing (404)'], ['drop', 'L6 offline (dropped)']]) {
      const r = await open(mode); await sleep(3000); const a = await r.st();
      ok(r.reqs.length >= 1 && !a.hbOn && !a.cur && a.why && a.next && a.dcl && !r.errs.length, `${label}: the normal screen stays, the boot went on, no page error (${JSON.stringify({ hbOn: a.hbOn, why: a.why, next: a.next })}) ${r.errs.join(' | ')}`); await r.ctx.close(); }
    { const r = await open('pass', true); await sleep(4000); const a = await r.st();
      ok(r.reqs.length === 0 && a.stub && a.show && !a.hbOn && a.why, `L7 hidden: NO REQUEST in 4 s (${r.reqs.length}), 'show lessons' on the normal screen (${JSON.stringify({ stub: a.stub, show: a.show, why: a.why })})`);
      await r.p.click('#bootHbShow'); const s = await r.until(s => s.cur, 10000);
      ok(r.reqs.length === 1 && !!s.cur && s.off === null && !s.show && !r.errs.length, `L7 'show lessons' pressed: one request, the lesson ${s.cur} joins, flydiy.hb.off cleared (${s.off}) ${r.errs.join(' | ')}`); await r.ctx.close(); }
  } catch (e) { ok(false, 'hb_lazy threw: ' + (e && e.stack || e)); }
  await b.close(); server.close();
  console.log(`HB LAZY: ${fails ? 'FAIL' : 'PASS'}`);
  process.exit(fails ? 1 : 0);
})();
