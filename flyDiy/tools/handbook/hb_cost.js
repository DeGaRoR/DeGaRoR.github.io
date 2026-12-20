#!/usr/bin/env node
// hb_cost.js - WHAT THE LESSONS COST THE MAIN THREAD (HANDBOOK-5, 2026-12-20)
//
//   node tools/handbook/hb_cost.js [--reps=5]
//     -> in fresh pages (the game's #boot markup and style sheets, boot.js, as hb_lazy.js builds them, no loader): the
//        built handbook.<h8>.js evaluated (ms), then each of the 30 chapters drawn (HANDBOOK.render into an element out
//        of the page) and put into the loading screen with its style and layout done (ms); median and worst.
// What a boot pays on its main thread for a lesson is one evaluation + one chapter (+ the next one made ready behind
// it). The moving frames are the compositor's (transform and opacity only), not the main thread's: hb_loadtime.js
// times whole boots with the lessons on and hidden.
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const ROOT = path.join(__dirname, '..', '..');
const REPS = +((process.argv.find(a => a.startsWith('--reps=')) || '').slice(7) || 5);
const med = a => { const s = a.slice().sort((x, y) => x - y); return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };

(async () => {
  let PW = null; for (const p of ['playwright', '/opt/node-tools/node_modules/playwright', 'playwright-core']) { try { PW = require(p); break; } catch (e) {} }
  if (!PW) { console.log('no Playwright here'); process.exit(2); }
  const name = fs.readdirSync(ROOT).find(f => /^handbook\.[0-9a-f]{8}\.js$/.test(f));
  if (!name) throw new Error('no handbook.<h8>.js (node tools/build.js)');
  const body = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'body.html'), 'utf8');
  const boot = body.slice(body.indexOf('<div id="boot"'), body.indexOf('<!--__BOOT_SLOT__-->')).replace(/__GAME_NAME__/g, 'Wingsmith').replace('<!--__SHOTS_SLOT__-->', '');
  const css = ['src/viewer/style.css', 'src/viewer/phone.css', 'src/viewer/handbook/handbook_page.css']   // HANDBOOK-6: the sheet comes with the file.map(f => `<link rel="stylesheet" href="${f}">`).join('\n');
  const page = `<!doctype html><html><head><meta charset="utf-8">${css}</head><body>${boot}<script src="src/viewer/boot.js"></script></body></html>`;
  const server = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]);
    if (u === '/__cost.html') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(page); }
    const f = path.join(ROOT, u); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': { '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp' }[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(r);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const b = await PW.chromium.launch();
  const evals = [], draws = [], puts = [];
  for (let k = 0; k < REPS; k++) {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
    await p.goto('http://127.0.0.1:' + server.address().port + '/__cost.html');
    const r = await p.evaluate(async n => {
      const text = await (await fetch(n)).text();
      const t0 = performance.now(); (0, eval)(text); const ev = performance.now() - t0;
      const host = document.getElementById('bootHb'), K = window.HANDBOOK, out = [];
      host.hidden = false; host.innerHTML = '<div class="bootHbPage"></div>';
      for (const pg of window.HANDBOOK_PAGES) {
        const im = {}; for (const key in (pg.images || {})) im[key] = 'media/handbook/' + pg.images[key];
        const el = document.createElement('div'); el.className = 'bootHbPage';
        const a = performance.now(); K.render(el, Object.assign({}, pg, { images: im })); const d = performance.now() - a;
        const c = performance.now(); host.firstElementChild.replaceWith(el); el.getBoundingClientRect(); getComputedStyle(el.querySelector('.hb') || el).opacity; const put = performance.now() - c;
        out.push([pg.id, d, put]);
      }
      return { ev, out };
    }, name);
    evals.push(r.ev); for (const [, d, q] of r.out) { draws.push(d); puts.push(q); }
    await p.close();
  }
  await b.close(); server.close();
  const f = a => `median ${med(a).toFixed(1)} ms, worst ${Math.max(...a).toFixed(1)} ms`;
  console.log(`${name} (${(fs.statSync(path.join(ROOT, name)).size / 1024).toFixed(0)} KB), ${REPS} fresh pages:`);
  console.log(`  evaluated once:                  ${f(evals)}`);
  console.log(`  a chapter drawn (render):        ${f(draws)}  (${draws.length} draws)`);
  console.log(`  a chapter put on screen + layout: ${f(puts)}`);
})();
