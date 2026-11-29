#!/usr/bin/env node
// ref_wizard_rig.js — THE "NEW FROM REF" GUIDE, WALKED IN A HEADED CHROME (REF-WIZARD 2). The garage's own page, a fresh
// profile: a listed aeroplane opened (--plane, the Chinook by default), the guide opened from the shelf's "new from ref"
// button (#gNewRef), the reference typed into step 1's boxes (partial: a name, a span, a length, an empty mass, a
// stall), step 2 "the aeroplane on the stand", step 3's desk given the library sheet (--sheet, the desk's own door),
// steps 4-6 through the blueprint view (a picture each), step 7's save with its three matched views, then the bench's
// plaque read for its "against the reference" section. Run it in cpu_token.sh's --gpu lane.
//
//   node tools/ref_wizard_rig.js [--url http://127.0.0.1:8517/flyDiy/index.html] [--out <dir>] [--mode desktop|phone]
//                                [--plane builds/chinook_2026-09-21_corrected.json] [--sheet chinook2s]
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http');
const { spawn, spawnSync } = require('child_process');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const URL0 = arg('url', 'http://127.0.0.1:8517/flyDiy/index.html');
const OUT = path.resolve(arg('out', path.join(os.tmpdir(), 'ref_wizard_rig')));
const PLANE = arg('plane', 'builds/chinook_2026-09-21_corrected.json'), SHEET = arg('sheet', 'chinook2s');
const CHROME = [process.env.CHROME, 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'].filter(Boolean).find(p => fs.existsSync(p));
if (!CHROME) { console.error('no Chrome found (set CHROME)'); process.exit(2); }
fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const getJSON = url => new Promise((res, rej) => { http.get(url, r => { let b = ''; r.on('data', d => b += d); r.on('end', () => { try { res(JSON.parse(b)); } catch (e) { rej(e); } }); }).on('error', rej); });

(async () => {
  const dbg = 9800 + (process.pid % 150), udd = fs.mkdtempSync(path.join(os.tmpdir(), 'rw_rig_'));
  const ch = spawn(CHROME, ['--no-first-run', '--no-default-browser-check', '--mute-audio', '--window-size=1660,1000',
    '--remote-debugging-port=' + dbg, '--user-data-dir=' + udd, 'about:blank'], { stdio: 'ignore' });
  let ws = null; const res = { url: URL0, plane: PLANE, sheet: SHEET, steps: [] };
  try {
    let tgt = null; for (let i = 0; i < 80 && !tgt; i++) { await sleep(250); try { tgt = (await getJSON('http://127.0.0.1:' + dbg + '/json')).find(t => t.type === 'page'); } catch (e) {} }
    if (!tgt) throw new Error('no page target from Chrome');
    ws = new WebSocket(tgt.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('CDP socket')); });
    let id = 0; const waits = new Map(); ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && waits.has(m.id)) { waits.get(m.id)(m); waits.delete(m.id); } };
    const cmd = (method, params) => new Promise(r => { const i = ++id; waits.set(i, r); ws.send(JSON.stringify({ id: i, method, params: params || {} })); });
    const ev = async (expr, awaitP) => { const r = await cmd('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: !!awaitP });
      if (r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 400)); return r.result.result.value; };
    const shot = async name => { const r = await cmd('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(OUT, name + '.png'), Buffer.from(r.result.data, 'base64')); };
    await cmd('Page.enable');
    // --mode phone: the user's phone path (375 x 812, touch, the garage's phone profile)
    const PHONE = arg('mode', 'desktop') === 'phone'; res.mode = PHONE ? 'phone' : 'desktop';
    await cmd('Emulation.setDeviceMetricsOverride', PHONE ? { width: 375, height: 812, deviceScaleFactor: 2, mobile: true } : { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false });
    if (PHONE) await cmd('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await cmd('Page.navigate', { url: URL0 + '?world=none&mode=sandbox&audio=0&intro=0' + (PHONE ? '&profile=phone' : '') });
    for (let i = 0; i < 240; i++) {
      const ok = await ev(`!!(window.CAGE_UI && window.CAGE_UI.lastSheet && window.REF_WIZARD && window.BOOT && window.BOOT.state === 'gone' && !document.getElementById('edView').hidden)`).catch(() => false);
      if (ok) break; await sleep(1000);
    }
    await sleep(3000);
    await ev(`(() => { const N = window.NEW_PLANE; if (N && N.isOpen && N.isOpen()) N.close(); window.confirm = () => true; return 1; })()`);
    await ev(`(async () => { const L = await window.GARAGE_SPEC.planeLists(); const p = L.find(x => x.file === ${JSON.stringify(PLANE)}) || { file: ${JSON.stringify(PLANE)} }; await window.GARAGE_SPEC.openListed(p); return 1; })()`, true);
    await sleep(8000);
    // the guide, from the shelf's own button
    await ev(`document.getElementById('gNewRef').click()`);
    await sleep(500);
    const step = async name => { const t = await ev(`(() => { const c = document.getElementById('rwCard'); return c && !c.hidden ? c.querySelector('h3').textContent : null; })()`); res.steps.push(name + ': ' + t); await shot('wiz_' + name); return t; };
    await step('1_ref');
    // step 1: the boxes typed (partial)
    res.typed = await ev(`(() => { const set = (lab, v) => { const l = Array.from(document.querySelectorAll('#rwCard .rwForm label')).find(x => x.firstChild && x.firstChild.textContent.trim() === lab);
        if (!l) return lab + ' missing'; const i = l.querySelector('input'); i.value = v; i.dispatchEvent(new Event('change')); return lab; };
      return [set('name', 'Birdman Chinook'), set('exact variant', 'Chinook 2S'), set('span', '10.97'), set('length', '5.5'), set('empty mass', '135'), set('stall, clean', '45-48')]; })()`);
    const next = () => ev(`(() => { const b = Array.from(document.querySelectorAll('#rwCard .rwNav button')).find(x => /next/.test(x.textContent)); b.click(); return 1; })()`);
    await next(); await sleep(400); await step('2_start');
    await ev(`Array.from(document.querySelectorAll('#rwCard .rwCards button')).find(b => /on the stand/.test(b.textContent)).click()`);
    await sleep(1500); await step('3_sheet');
    await ev(`(async () => { await window.BLUEPRINT.boot(); return await window.BLUEPRINT.loadLibrary(${JSON.stringify(SHEET)}); })()`, true);
    await sleep(1500); await shot('wiz_3_sheet_loaded');
    res.refAfterSheet = await ev(`(() => { const r = window.REF_BLOCK.get(); return { identity: r.identity, figures: Object.keys(r.figures || {}), views: Object.keys(r.views || {}) }; })()`);
    for (const s of ['4_sections', '5_top', '6_front']) { await next(); await sleep(3500); await step(s); }
    res.numbers = await ev(`Array.from(document.querySelectorAll('#rwCard .rwNums > div')).map(d => d.textContent)`);
    await next(); await sleep(800); await step('7_done');
    await ev(`(() => { const i = document.querySelector('#rwCard .rwName input'); i.value = 'Chinook (ref rig)'; const b = Array.from(document.querySelectorAll('#rwCard .rwBtns button')).find(x => /save/.test(x.textContent)); b.click(); return 1; })()`);
    await sleep(6000); await shot('wiz_7_saved');
    res.saved = await ev(`(() => { const t = localStorage.getItem('flydiy.build.Chinook (ref rig)'); if (!t) return null; const j = JSON.parse(t); return { ref: !!j.ref, shots: (j.ref && j.ref.shots || []).map(s => s.view + ' ' + s.sha256.slice(0, 8)), figures: j.ref && Object.keys(j.ref.figures || {}) }; })()`);
    // the plaque: its "against the reference" rows (the bench's plaque is drawn when the garage shows it)
    await ev(`window.REF_WIZARD.close()`);
    // the plaque is drawn once a bench test has run: the Bench check card's RUN (trim, balance and field length)
    res.bench = await ev(`(() => { const c = Array.from(document.querySelectorAll('button')).filter(b => /^run$/i.test(b.textContent.trim()));
      const card = c.find(b => { let p = b; for (let k = 0; k < 6 && p; k++, p = p.parentElement) if (/Bench check/.test(p.textContent || '') && !/Wing loading/.test(p.textContent || '')) return true; return false; });
      if (!card) return 'no Bench check RUN'; card.click(); return 'ran'; })()`);
    for (let i = 0; i < 90; i++) { if (await ev(`!!document.querySelector('#plaque.on .ph')`)) break; await sleep(1000); }
    await sleep(2000);
    res.plaque = await ev(`(() => { const box = document.getElementById('plaque'); if (!box) return 'no plaque box';
      const rows = Array.from(box.querySelectorAll('.ph, .pr')); let on = false; const out = [];
      for (const r of rows) { if (r.classList.contains('ph')) { on = /against the reference/.test(r.textContent); if (on) out.push('# ' + r.querySelector('span').textContent); continue; }
        if (on) out.push(r.querySelector('.pl').textContent + ': ' + r.querySelector('.pv').textContent + (r.className.replace('pr', '').trim() ? ' [' + r.className.replace('pr', '').trim() + ']' : '')); }
      return out.length ? out : 'section not drawn (' + rows.length + ' rows)'; })()`);
    await shot('wiz_8_plaque');
  } catch (e) { res.error = String(e && e.message || e); }
  finally {
    try { if (ws) ws.close(); } catch (e) {}
    try { if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(ch.pid), '/T', '/F'], { stdio: 'ignore' }); else ch.kill(); } catch (e) {}
  }
  fs.writeFileSync(path.join(OUT, 'ref_wizard_rig.json'), JSON.stringify(res, null, 1));
  console.log(JSON.stringify(res, null, 1));
  process.exit(res.error ? 1 : 0);
})();
