#!/usr/bin/env node
// ref_wizard_rig.js — THE "NEW FROM REF" GUIDE, WALKED IN A HEADED CHROME (REF-WIZARD 4). The garage's own page, a fresh
// profile: a listed aeroplane opened (--plane, the Chinook by default), the guide opened from the shelf's "new from ref"
// button (#gNewRef), step 1 "the aeroplane on the stand", step 2's figures typed into the properties column's own
// Figures rows (cut to the quick figures), step 3's library sheet (--sheet) through the Blueprint section, steps 4-6 in
// the blueprint view with the column cut to each step's rows (the rows seen are listed), the shelf's Save, then the
// bench's plaque read for its "against the reference" section. A picture each. Run it in cpu_token.sh's --gpu lane.
//
// --base: the page before the guide (master): the same aeroplane and sheet, the blueprint view swapped in, a picture.
//
//   node tools/ref_wizard_rig.js [--url http://127.0.0.1:8517/flyDiy/index.html] [--out <dir>] [--mode desktop|phone]
//                                [--plane builds/chinook_2026-09-21_corrected.json] [--sheet chinook2s] [--base]
'use strict';
// PARKED (WS-551, the user 23 Dec: "Get rid of new from ref under the plane menu, and Park that whole functionality, it did
// not work well"): the shelf has no #gNewRef any more and ref_wizard.js refuses to open, so this rig has nothing to walk.
// --unparked runs it anyway (after REF_WIZARD_PARKED is set back to false and the button restored).
if (!process.argv.includes('--unparked')) { console.log('ref_wizard_rig: PARKED (WS-551) - the new-from-ref wizard is parked; nothing to walk'); process.exit(0); }
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http');
const { spawn, spawnSync } = require('child_process');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const URL0 = arg('url', 'http://127.0.0.1:8517/flyDiy/index.html');
const OUT = path.resolve(arg('out', path.join(os.tmpdir(), 'ref_wizard_rig')));
const PLANE = arg('plane', 'builds/chinook_2026-09-21_corrected.json'), SHEET = arg('sheet', 'chinook2s');
const BASE = process.argv.includes('--base');
const CHROME = [process.env.CHROME, 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'].filter(Boolean).find(p => fs.existsSync(p));
if (!CHROME) { console.error('no Chrome found (set CHROME)'); process.exit(2); }
fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const getJSON = url => new Promise((res, rej) => { http.get(url, r => { let b = ''; r.on('data', d => b += d); r.on('end', () => { try { res(JSON.parse(b)); } catch (e) { rej(e); } }); }).on('error', rej); });

// what the properties column shows: the slider rows on screen, by their label
const ROWS_SEEN = `(() => { const host = document.getElementById('edRows'); if (!host) return [];
  const out = []; host.querySelectorAll('input[type=range]').forEach(i => { if (!i.offsetParent) return;
    let r = i; for (let k = 0; k < 4 && r.parentElement && r.parentElement !== host; k++) r = r.parentElement;
    const lab = (r.querySelector('label, span, b') || r).textContent.trim().split('\\n')[0].slice(0, 40); out.push(lab); });
  return out; })()`;

(async () => {
  const dbg = 9800 + (process.pid % 150), udd = fs.mkdtempSync(path.join(os.tmpdir(), 'rw_rig_'));
  const ch = spawn(CHROME, ['--no-first-run', '--no-default-browser-check', '--mute-audio', '--window-size=1660,1000',
    '--remote-debugging-port=' + dbg, '--user-data-dir=' + udd, 'about:blank'], { stdio: 'ignore' });
  let ws = null; const res = { url: URL0, plane: PLANE, sheet: SHEET, base: BASE, steps: [] };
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
    const PHONE = arg('mode', 'desktop') === 'phone'; res.mode = PHONE ? 'phone' : 'desktop';
    await cmd('Emulation.setDeviceMetricsOverride', PHONE ? { width: 375, height: 812, deviceScaleFactor: 2, mobile: true } : { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false });
    if (PHONE) await cmd('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await cmd('Page.navigate', { url: URL0 + '?world=none&mode=sandbox&audio=0&intro=0' + (PHONE ? '&profile=phone' : '') });
    for (let i = 0; i < 240; i++) {
      const ok = await ev(`!!(window.CAGE_UI && window.CAGE_UI.lastSheet && window.BP_VIEW && window.BOOT && window.BOOT.state === 'gone' && !document.getElementById('edView').hidden)`).catch(() => false);
      if (ok) break; await sleep(1000);
    }
    await sleep(3000);
    await ev(`(() => { const N = window.NEW_PLANE; if (N && N.isOpen && N.isOpen()) N.close(); window.confirm = () => true; window.prompt = () => 'Chinook (ref rig)'; return 1; })()`);
    await ev(`(async () => { const L = await window.GARAGE_SPEC.planeLists(); const p = L.find(x => x.file === ${JSON.stringify(PLANE)}) || { file: ${JSON.stringify(PLANE)} }; await window.GARAGE_SPEC.openListed(p); return 1; })()`, true);
    await sleep(8000);
    const loadSheet = () => ev(`(async () => { await window.BLUEPRINT.boot(); return await window.BLUEPRINT.loadLibrary(${JSON.stringify(SHEET)}); })()`, true);
    const bar = () => ev(`(() => { const b = document.getElementById('bpvBar'); return b ? Array.from(b.children).map(x => x.textContent || x.className) : null; })()`);
    if (BASE) {
      await loadSheet(); await sleep(1500);
      await ev(`window.BP_VIEW.open('side')`); await sleep(2500);
      if (await ev(`!!window.BP_VIEW.snap`)) { await ev(`window.BP_VIEW.snap()`); await sleep(2000); }
      res.bar = await bar(); await shot('before_bpview_side');
      throw { done: true };
    }
    await ev(`document.getElementById('gNewRef').click()`);
    await sleep(600);
    const step = async name => {
      const t = await ev(`(() => { const s = document.getElementById('rwStrip'); return s && !s.hidden ? s.querySelector('.rwT').textContent : null; })()`);
      const rows = await ev(ROWS_SEEN);
      res.steps.push({ step: name, strip: t, rows: rows.length, labels: rows.slice(0, 40) });
      await shot('guide_' + name); return t;
    };
    const next = () => ev(`(() => { const b = Array.from(document.querySelectorAll('#rwStrip button')).find(x => /next|save/.test(x.textContent)); b.click(); return b.textContent; })()`);
    await step('1_start');
    await ev(`Array.from(document.querySelectorAll('#rwHint button')).find(b => /on the stand/.test(b.textContent)).click()`);
    await sleep(800);
    // step 2: the Figures rows, typed as a person would
    res.figRows = await ev(`(() => { const host = document.querySelector('#edRows .refFigs') || document.querySelector('.refFigs'); if (!host) return 'no figures form';
      return Array.from(host.querySelectorAll('input')).filter(i => i.offsetParent).length; })()`);
    res.typed = await ev(`(() => { const host = document.querySelector('.refFigs'); const out = [];
      const set = (lab, v) => { const r = Array.from(host.querySelectorAll('input')).find(i => { let p = i.parentElement; for (let k = 0; k < 3 && p; k++, p = p.parentElement) if (p.textContent.trim().indexOf(lab) === 0) return true; return false; });
        if (!r) { out.push(lab + ' missing'); return; } r.value = v; r.dispatchEvent(new Event('change', { bubbles: true })); r.dispatchEvent(new Event('blur')); out.push(lab); };
      set('name', 'Birdman Chinook'); set('variant', 'Chinook 2S'); return out; })()`);
    // the figures themselves through the block (the form's boxes repaint on each edit)
    await ev(`(() => { const R = window.REF_BLOCK; R.edit(b => { R.setFig(b, 'geometry.span', R.parseFig('10.97'), null); R.setFig(b, 'geometry.length', R.parseFig('5.5'), null);
      R.setFig(b, 'specs.empty', R.parseFig('135'), null); R.setFig(b, 'perf.Vs1', R.parseFig('45-48'), null); }); return 1; })()`);
    await sleep(600); await step('2_numbers');
    await next(); await sleep(800); await step('3_sheet');
    await loadSheet(); await sleep(2000); await shot('guide_3_sheet_loaded');
    res.bpRows = await ev(`Array.from(document.querySelectorAll('#edRows *')).filter(e => e.offsetParent && /blueprint view|re-snap|sheet opacity|drawing /.test(e.textContent) && e.children.length === 0).map(e => e.textContent.trim()).slice(0, 12)`);
    for (const s of ['4_side', '5_top', '6_front']) { await next(); await sleep(4000); res.bar = await bar(); await step(s); }
    res.numbers = await ev(`(() => { const n = document.querySelector('#rwHint .rwNum'); return n ? n.textContent : null; })()`);
    res.bpvMsg = await ev(`(() => { const m = document.getElementById('bpvMsg'); if (!m || m.hidden) return null; const r = m.getBoundingClientRect(); return { top: r.top, text: m.textContent }; })()`);
    await next(); await sleep(7000); await shot('guide_7_saved');
    res.saved = await ev(`(() => { const t = localStorage.getItem('flydiy.build.Chinook (ref rig)'); if (!t) return null; const j = JSON.parse(t); return { ref: !!j.ref, shots: (j.ref && j.ref.shots || []).map(s => s.view + ' ' + s.sha256.slice(0, 8)), figures: j.ref && Object.keys(j.ref.figures || {}) }; })()`);
    res.after = await ev(`({ guide: window.REF_WIZARD.isOpen(), guided: document.body.classList.contains('edGuided'), view: window.BP_VIEW.isOpen() })`);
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
    await shot('guide_8_plaque');
  } catch (e) { if (!(e && e.done)) res.error = String(e && e.message || e); }
  finally {
    try { if (ws) ws.close(); } catch (e) {}
    try { if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(ch.pid), '/T', '/F'], { stdio: 'ignore' }); else ch.kill(); } catch (e) {}
  }
  fs.writeFileSync(path.join(OUT, 'ref_wizard_rig.json'), JSON.stringify(res, null, 1));
  console.log(JSON.stringify(res, null, 1));
  process.exit(res.error ? 1 : 0);
})();
