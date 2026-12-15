// SCRATCH, never for master: one look at the Fleet's "Boat lab" section, headless. node tools/_scratch_fleet_look.js <out dir>
'use strict';
const path = require('path'), fs = require('fs'), { spawn } = require('child_process'), { chromium } = require('playwright');
const OUT = path.resolve(process.argv[2] || 'fleet_look'); fs.mkdirSync(OUT, { recursive: true });
const PORT = 8700 + process.pid % 90, log = (...a) => console.log(...a);
(async () => {
  const srv = spawn(process.execPath, [path.join(__dirname, '_serve.js'), String(PORT), path.join(__dirname, '..', '..')], { stdio: 'ignore' });
  const opt = { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] }; if (process.env.CHROME) opt.executablePath = process.env.CHROME;
  const b = await chromium.launch(opt);
  let bad = 0; const ok = (c, m) => { if (!c) bad++; log((c ? 'ok    ' : 'FAIL  ') + m); };
  const READY = 'window.BOOT && BOOT.state === "gone" && BOOT.set === "garage" && BOOT.stepI >= (BOOT.steps || []).length && !BOOT.current && window.FLEET_SCREEN && window.CAGE_UI && window.GARAGE_SPEC';
  try {
    for (const beta of [0, 1]) {
      const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
      p.setDefaultTimeout(1800000); p.on('pageerror', e => log('page error: ' + String(e).slice(0, 300)));
      await p.goto('http://localhost:' + PORT + '/flyDiy/index.html?profile=phone&gfx=laptop&intro=0&idle=0' + (beta ? '&beta=1' : ''), { timeout: 1800000 });
      await p.waitForFunction('!!(' + READY + ')', null, { timeout: 1800000, polling: 2000 });
      const shot = n => p.screenshot({ path: path.join(OUT, n + '.png'), timeout: 600000 }).then(() => log('shot ' + n));
      await p.evaluate(() => { for (const x of document.querySelectorAll('.dfClose, .npCancel')) try { x.click(); } catch (e) {} document.documentElement.classList.remove('phone'); FLEET_SCREEN.open({ tab: 'all' }); FLEET_SCREEN._sort('class'); });
      await p.waitForFunction(() => FLEET_SCREEN._tiles().length > 5, null, { polling: 1000 }); await p.waitForTimeout(8000);
      const T = await p.evaluate(() => FLEET_SCREEN._tiles().filter(t => t.cls === 'boatlab').map(t => t.k + ' ' + t.name));
      if (beta) { ok(T.length === 0, 'the beta shows no boat lab (' + T.length + ')'); await shot('beta_all'); await p.close(); continue; }
      ok(T.length === 9, 'nine tiles: ' + T.join(' | '));
      await p.evaluate(() => FLEET_SCREEN._query('boat lab')); await p.waitForTimeout(4000);
      ok(await p.evaluate(() => /Boat lab/.test([...document.querySelectorAll('.flGroupH')].map(x => x.textContent).join('|'))), 'the section head "Boat lab"');
      const pics = await p.evaluate(() => [...document.querySelectorAll('.flGrid .flPic')].map(x => { const i = x.querySelector('img'); return i ? i.getAttribute('src') + ' ' + i.naturalWidth : 'LETTER'; }));
      ok(pics.length === 9 && pics.every(x => x !== 'LETTER' && !/ 0$/.test(x)), 'pictures: ' + pics.join(', '));
      await p.evaluate(() => { const h = [...document.querySelectorAll('.flGroupH')].find(x => /Boat lab/.test(x.textContent)); if (h) h.scrollIntoView({ block: 'start' }); }); await shot('section');
      for (const n of [117, 122, 121]) { await p.evaluate(k => FLEET_SCREEN._act(k, null), 'list:' + n); await p.waitForTimeout(3000); await p.evaluate(k => { const c = document.querySelector('.flGrid [data-k="' + k + '"]'); if (c) c.scrollIntoView({ block: 'center' }); }, 'list:' + n); await p.waitForTimeout(1500);
        log('  tile ' + n + ': ' + await p.evaluate(k => { const c = document.querySelector('.flGrid [data-k="' + k + '"]'); return c ? c.innerText.replace(/\s+/g, ' ') : 'NONE'; }, 'list:' + n));
        log('  card ' + n + ': ' + await p.evaluate(() => document.querySelector('.flPeek').innerText.replace(/\s+/g, ' '))); await shot('card_' + n); }
      // a card opens: the tile's own Load button (a question first when the build on the stand is unsaved)
      const name0 = await p.evaluate(() => JSON.stringify(GARAGE_SPEC.get().cage).length);
      await p.evaluate(() => FLEET_SCREEN._act('list:121', 'load')); await p.waitForTimeout(3000);
      await p.evaluate(() => { const a = FLEET_SCREEN._state().ask; if (a) FLEET_SCREEN._act(a.k, 'yes'); });
      await p.waitForFunction(() => !FLEET_SCREEN.isOpen() && GARAGE_SPEC.get().gear && GARAGE_SPEC.get().gear.hull, null, { polling: 2000, timeout: 900000 }).then(() => ok(true, 'row 121 loads onto the stand'), e => ok(false, 'row 121 did not load: ' + String(e).slice(0, 120)));
      await p.waitForTimeout(60000); await shot('loaded_121'); await p.close();
    }
  } catch (e) { bad++; log('THREW ' + (e && e.stack || e)); }
  await b.close(); srv.kill(); log('FLEET LOOK: ' + (bad ? 'FAIL ' + bad : 'OK')); process.exit(bad ? 1 : 0);
})();
