#!/usr/bin/env node
// _iosfield_check.js - GATE IOSFIELD (WS-827, A0 29 Dec, an iPhone 16e's log: after the first bug note the top of the screen could
// no longer be reached - the window read 320x532 then 240x399, 4/3 = 16/12): EVERY FIELD THAT TAKES THE KEYBOARD IS AT LEAST 16 PX
// ON A PHONE, and the visible height is the visible one.
// iOS zooms the page in when a field under 16 px takes the keyboard, and stays zoomed. style.css puts a 16-px floor (max(16px, 1em)
// !important) on every text-like field, textarea and select under html.phone and under a coarse pointer; phone.css's own !important
// sizes (the editor's selects, the rows' typed value) are 16 px. The player's pinch zoom stays. And 100vh (the viewport with the
// browser's bars hidden) has a dvh partner wherever a height is meant.
//   STATIC (the sources)
//     1  no maximum-scale and no user-scalable=no in the pages' viewport (shell.html, lab/index.html)
//     2  style.css holds the floor under html.phone and under (pointer: coarse); phone.css has no field size under 16 px !important
//     3  every height / max-height / min-height on 100vh (the sheets and the CSS the scripts write) has a 100dvh partner
//   IN CHROMIUM at a phone's size (873x393 CSS px, DPR 2.75, touch; tools/page_rig.js, software GL - no GPU slot)
//     4  the phone's garage (the Lab's start page), the bug note opened (BUG_PILL.mark): every text-like field's computed size >= 16 px
//     5  the phone's test flight page (?testflight=1): the same
// --selftest: the floor at 12 px (the served page rewritten through a request intercept) -> 4 red; the static rows' mutants -> red.
//
//   node tools/_iosfield_check.js [--selftest]   -> "GATE IOSFIELD: PASS|FAIL"
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), V = f => path.join(ROOT, 'src', 'viewer', f);
const SELFTEST = process.argv.includes('--selftest');
let fails = 0, checks = 0;
const t00 = Date.now();
const ok = (c, m, why) => { checks++; if (!c) fails++; console.log((c ? '  ok     ' : '  FAIL   ') + m + (why ? '\n           ' + why : '')); return c; };
const rd = p => fs.readFileSync(p, 'utf8');
const FLOOR = 'font-size:max(16px, 1em) !important';

// ---- the static rows ----------------------------------------------------------------------------------------------------
const VIEWPORTS = [V('shell.html'), path.join(ROOT, 'lab', 'index.html')];
const row1 = texts => texts.map(t => { const m = /<meta name="viewport" content="([^"]*)"/.exec(t); return m ? m[1] : null; })
  .every(c => c && !/maximum-scale|user-scalable\s*=\s*(no|0)/i.test(c));
const row2 = (style, phone) => {
  const ph = style.indexOf('html.phone :is(input:not('), co = style.indexOf('@media (pointer: coarse) { :is(input:not(');
  const floorPh = ph >= 0 && style.slice(ph, style.indexOf('}', ph)).includes(FLOOR);
  const floorCo = co >= 0 && style.slice(co, style.indexOf('}', co)).includes(FLOOR);
  const small = (phone.match(/(?:input|select|textarea)[^{}]*\{[^}]*font-size:\s*(1[0-5]|[0-9])px\s*!important/g) || []);
  return { floorPh, floorCo, small: small.map(s => s.slice(0, 120)), ok: floorPh && floorCo && !small.length };
};
const VH_FILES = () => fs.readdirSync(V('.')).filter(f => /\.css$/.test(f)).map(f => V(f)).concat(['freight_load.js', 'storage_ui.js', 'gfx_settings.js', 'update_now.js'].map(V));
const row3 = files => {
  const bad = [];
  for (const [p, t] of files) {
    const L = t.split('\n');
    L.forEach((l, i) => {
      const re = /((?:max-|min-)?height):\s*([^;{}]*100vh[^;{}]*?)\s*(!important)?\s*[;}]/g; let m;
      while ((m = re.exec(l))) {
        const prop = m[1], near = l.slice(m.index) + '\n' + (L[i + 1] || '');
        if (!new RegExp(prop.replace('-', '\\-') + ':\\s*[^;{}]*100dvh').test(near)) bad.push(path.basename(p) + ':' + (i + 1) + ' ' + prop);
      }
    });
  }
  return { bad, ok: !bad.length };
};

// ---- the browser rows ---------------------------------------------------------------------------------------------------
const sleep = ms => new Promise(r => setTimeout(r, ms));
const FIELDS = `(() => { const sel = 'input:not([type=range]):not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]):not([type=reset]):not([type=color]):not([type=file]):not([type=image]):not([type=hidden]), textarea, select';
  const out = []; for (const e of document.querySelectorAll(sel)) { const fs = parseFloat(getComputedStyle(e).fontSize); out.push({ id: e.id || '', cls: String(e.className || '').slice(0, 40), par: e.parentElement ? (e.parentElement.id || e.parentElement.className || '').toString().slice(0, 40) : '', fs }); }
  const note = document.querySelector('#bugPill .bpNote input');
  return { phone: document.documentElement.classList.contains('phone'), n: out.length, small: out.filter(x => !(x.fs >= 16)), min: out.reduce((a, x) => Math.min(a, x.fs), 99), note: note ? parseFloat(getComputedStyle(note).fontSize) : null }; })()`;
async function fieldsOn(q, opts) {
  const rig = await require('./page_rig.js').start({ cap: 600, q, size: '873x393', needGpu: false, soft: true, boot: 420, name: 'iosfield' });
  try {
    await rig.cmd('Emulation.setDeviceMetricsOverride', { width: 873, height: 393, deviceScaleFactor: 2.75, mobile: true });
    await rig.cmd('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    if (opts && opts.rewrite) {   // the served page rewritten (the selftest's mutant): the page loaded again through the intercept
      let hit = 0;
      rig.onEvent = m => {
        if (m.method !== 'Fetch.requestPaused') return;
        const p = m.params;
        (async () => {
          try {
            const b = await rig.cmd('Fetch.getResponseBody', { requestId: p.requestId });
            const txt = b.base64Encoded ? Buffer.from(b.body, 'base64').toString('utf8') : b.body, out = opts.rewrite(txt);
            if (out !== txt) hit++;
            await rig.cmd('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: p.responseStatusCode || 200, responseHeaders: (p.responseHeaders || []).filter(h => !/content-length|content-encoding/i.test(h.name)), body: Buffer.from(out, 'utf8').toString('base64') });
          } catch (e) { try { await rig.cmd('Fetch.continueRequest', { requestId: p.requestId }); } catch (e2) {} }
        })();
      };
      await rig.cmd('Network.enable', {}); await rig.cmd('Network.setBypassServiceWorker', { bypass: true });
      await rig.cmd('Fetch.enable', { patterns: [{ urlPattern: '*index.html*', resourceType: 'Document', requestStage: 'Response' }] });
      await rig.cmd('Page.reload', { ignoreCache: true });
      await sleep(3000);
      for (let i = 0; i < 400; i++) { let s = null; try { s = await rig.ev('window.BOOT && window.BOOT.state'); } catch (e) {} if (s === 'gone') break; await sleep(1000); }
      opts.hit = hit;
    }
    if (opts && opts.note) { await rig.ev('(() => { try { return window.BUG_PILL && window.BUG_PILL.mark(); } catch (e) { return String(e); } })()'); await sleep(500); }
    await sleep(1000);
    return await rig.J(FIELDS);
  } finally { await rig.close().catch(() => {}); }
}
const fieldsOk = f => !!(f && f.phone && f.n > 0 && !f.small.length && f.min >= 16);

(async () => {
  console.log('EVERY FIELD THAT TAKES THE KEYBOARD IS AT LEAST 16 PX ON A PHONE (WS-827)');
  const vp = VIEWPORTS.map(rd), style = rd(V('style.css')), phone = rd(V('phone.css')), vhf = VH_FILES().map(p => [p, rd(p)]);
  ok(row1(vp), '1 the viewport keeps the player\'s pinch zoom (no maximum-scale, no user-scalable=no)', JSON.stringify(vp.map(t => (/<meta name="viewport" content="([^"]*)"/.exec(t) || [])[1])));
  const r2 = row2(style, phone); ok(r2.ok, '2 style.css: the 16-px floor under html.phone and a coarse pointer; phone.css no field under 16 px !important', JSON.stringify(r2));
  const r3 = row3(vhf); ok(r3.ok, '3 every height on 100vh has its 100dvh partner', JSON.stringify(r3));
  let g = null, f = null;
  try { g = await fieldsOn('profile=phone&audio=0', { note: true }); } catch (e) { g = { err: String(e && e.message || e).slice(0, 300) }; }
  ok(fieldsOk(g) && g.note >= 16, '4 the phone\'s garage, the bug note open: every field\'s computed size >= 16 px (the note\'s ' + (g && g.note) + ')', JSON.stringify(g).slice(0, 600));
  try { f = await fieldsOn('profile=phone&audio=0&testflight=1', {}); } catch (e) { f = { err: String(e && e.message || e).slice(0, 300) }; }
  ok(fieldsOk(f), '5 the phone\'s test flight page: every field\'s computed size >= 16 px', JSON.stringify(f).slice(0, 600));
  if (SELFTEST) {
    console.log('SELFTEST: each row\'s mutant red, none inert');
    { const m = vp.map(t => t.replace('initial-scale=1"', 'initial-scale=1, maximum-scale=1"')); ok(m.join() !== vp.join() && !row1(m), 'selftest a: maximum-scale in the viewport is red (row 1)'); }
    { const m = style.replace(FLOOR, 'font-size:12px !important'); ok(m !== style && !row2(m, phone).ok, 'selftest b: the phone\'s floor at 12 px is red (row 2)'); }
    { const m = phone.replace('select { font-size:16px !important;', 'select { font-size:12px !important;'); ok(m !== phone && !row2(style, m).ok, 'selftest c: the editor\'s selects back at 12 px is red (row 2)'); }
    { const i = vhf.findIndex(([p]) => /editor\.css$/.test(p)), m = vhf.slice(); m[i] = [m[i][0], m[i][1].replace(' max-height:calc(100dvh - 90px);', '')];
      ok(m[i][1] !== vhf[i][1] && !row3(m).ok, 'selftest d: a 100vh without its dvh partner is red (row 3)'); }
    { const o = { note: true, rewrite: t => t.split(FLOOR).join('font-size:12px !important') }; let mg = null;
      try { mg = await fieldsOn('profile=phone&audio=0', o); } catch (e) { mg = { err: String(e && e.message || e).slice(0, 200) }; }
      if (!o.hit) ok(false, 'selftest e: the served floor at 12 px is red (row 4)', 'INERT: the page was never rewritten through the intercept ' + JSON.stringify(mg).slice(0, 200));
      else ok(!(fieldsOk(mg) && mg.note >= 16), 'selftest e: the served floor at 12 px is red (row 4)', 'the note read ' + (mg && mg.note) + ' px, min ' + (mg && mg.min)); }
  }
  console.log(checks + ' checks, ' + fails + ' failed (' + Math.round((Date.now() - t00) / 1000) + ' s)');
  console.log('GATE IOSFIELD: ' + (fails ? 'FAIL' : 'PASS'));
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error('_iosfield_check: ' + (e && e.stack || e)); console.log('GATE IOSFIELD: FAIL (threw)'); process.exit(1); });
