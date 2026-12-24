#!/usr/bin/env node
// GSEL SHOT (the user 23 Dec: "under Firefox, the destination menu rendered horribly, in a default styling. We should make sure we
// are robust there"): src/viewer/gsel.js + flight.css's #gsel on a bare page, in FIREFOX and CHROMIUM (Playwright, headless - no
// GPU: it is UI), a To picker like the car's (optgroups: Airfields, Town & shops, Harbour & water ...; a disabled place with its
// why; a .fsel box) - each browser: the list opens on a click (ours, not the browser's), the groups are its headers, a click picks
// (value + 'change'), the keys work (Enter opens, Down x2 + Enter picks, Escape shuts, a letter jumps), a disabled row cannot be
// picked, a data-native select is left alone; and a still of the open list each (out/<browser>.png).
//   node tools/gsel_shot.js [outDir]     (exit 1 on a failed check; GSEL_FIREFOX=<path> a Playwright firefox of its own)
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), OUT = path.resolve(process.argv[2] || path.join(ROOT, '..', '_gsel_shot'));
const GSEL = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'gsel.js'), 'utf8');
const CSS = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'flight.css'), 'utf8');
const gcss = CSS.slice(CSS.indexOf('/* GSEL (gsel.js;'));
const fsel = (CSS.match(/:is\(#ui, #gmPage, #photoBody\) \.fsel \{[\s\S]*?\}/) || [''])[0].replace(':is(#ui, #gmPage, #photoBody) ', '');
const groups = { 'Airfields': ['Jolene AFB 13/31', 'Cabin Strip', 'Pacific Airfield'], 'Town & shops': ['Bayside general store', 'Hilltop Coffee', 'Mini-mart'],
  'Harbour & water': ['Ferry dock', 'Cedar Harbour dock', 'Lighthouse'], 'Utilities': ['Jolene Island fuel storage'], 'Landmarks': ['The Ridge', 'Skyline Tramway valley station'] };
const opts = Object.entries(groups).map(([g, L]) => '<optgroup label="' + g + '">' + L.map((n, i) => '<option value="' + n + '"' + (g === 'Utilities' ? ' disabled title="no drivable road there"' : '') + '>' + n + '</option>').join('') + '</optgroup>').join('');
const HTML = '<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;background:#2a2622;font:12px sans-serif;color:#eee}#ui{padding:30px 40px;width:420px}' +
  'label{display:block;margin:0 0 6px;color:#c0b8ac}' + fsel + '\n' + gcss + '</style></head><body><div id="ui"><label>To</label>' +
  '<select id="to" class="fsel" aria-label="Destination">' + opts + '</select><br><br><select id="nat" data-native><option>a</option><option>b</option></select></div>' +
  '<script>' + GSEL + '</script></body></html>';

(async () => {
  let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/node-tools/node_modules/playwright'); }
  fs.mkdirSync(OUT, { recursive: true });
  let fails = 0;
  const ok = (c, msg) => { console.log((c ? 'ok   ' : 'FAIL ') + msg); if (!c) fails++; };
  for (const name of ['firefox', 'chromium']) {
    let browser;
    try { browser = await pw[name].launch(process.env.GSEL_FIREFOX && name === 'firefox' ? { executablePath: process.env.GSEL_FIREFOX } : {}); } catch (e) { ok(false, name + ': could not launch (' + String(e.message).split('\n')[0] + ')'); continue; }
    const page = await browser.newPage({ viewport: { width: 560, height: 560 } });
    // (measured 23 Dec on the 3080: Playwright's Firefox answers pointer: COARSE, headed or not - it emulates no mouse - so
    // gsel.js, which leaves a touch screen its system picker, stayed out; a desktop Firefox with a mouse answers fine. The
    // run says so and answers the media query as that desktop does: what is tested is the list in Firefox's engine)
    const coarse = await page.evaluate(() => matchMedia('(pointer: coarse)').matches);
    if (coarse) {
      console.log('note ' + name + ': the automation reports a coarse (touch) pointer; answered as a desktop mouse (pointer: fine) for this run');
    }
    const errs = []; page.on('pageerror', e => errs.push(String(e)));
    await page.setContent(HTML);
    // (after the content: gsel.js asks the media query at each press, and an init script does not reach a setContent page)
    if (coarse) await page.evaluate(() => { const mm = window.matchMedia.bind(window);
      window.matchMedia = q => /pointer\s*:\s*(fine|coarse)/.test(q) ? { matches: /fine/.test(q), media: q, addEventListener() {}, removeEventListener() {} } : mm(q); });
    await page.evaluate(() => { window.__chg = 0; document.getElementById('to').addEventListener('change', () => window.__chg++); });
    const st = () => page.evaluate(() => { const L = document.getElementById('gsel'); return { open: !!L, heads: L ? [...L.querySelectorAll('.gsG')].map(n => n.textContent) : [], rows: L ? L.querySelectorAll('.gsO').length : 0,
      dis: L ? L.querySelectorAll('.gsO.dis').length : 0, hi: L ? (L.querySelector('.gsO.hi') || {}).textContent : null, value: document.getElementById('to').value, chg: window.__chg,
      bg: L ? getComputedStyle(L).backgroundColor : null }; });
    await page.click('#to');
    let s = await st();
    ok(s.open && s.heads.join('|') === Object.keys(groups).join('|') && s.rows === 12 && s.dis === 1 && s.bg === 'rgb(32, 29, 26)',
      name + ': a click opens the game\'s list - headers ' + JSON.stringify(s.heads) + ', ' + s.rows + ' rows, ' + s.dis + ' greyed, its panel ' + s.bg);
    await page.screenshot({ path: path.join(OUT, name + '.png') });
    await page.click('#gsel .gsO:has-text("Ferry dock")');
    s = await st();
    ok(!s.open && s.value === 'Ferry dock' && s.chg === 1, name + ': a click on a row picks it (' + s.value + ', change x' + s.chg + ') and shuts the list');
    await page.click('#to'); await page.click('#gsel .gsO.dis', { force: true }); s = await st();   // (force: Playwright refuses an aria-disabled row - the click is the test)
    ok(s.open && s.value === 'Ferry dock', name + ': a greyed row is not picked (still ' + s.value + ', the list open)');
    await page.keyboard.press('Escape'); s = await st();
    ok(!s.open, name + ': Escape shuts it');
    await page.focus('#to'); await page.keyboard.press('Enter'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown');
    const hi2 = (await st()).hi;
    await page.keyboard.press('Enter'); s = await st();
    ok(hi2 === 'Lighthouse' && s.value === 'Lighthouse' && !s.open, name + ': Enter opens, Down x2 marks ' + hi2 + ', Enter picks it (' + s.value + ')');
    await page.keyboard.press('Enter'); await page.keyboard.press('j'); const hi3 = (await st()).hi; await page.keyboard.press('Escape');
    ok(hi3 === 'Jolene AFB 13/31', name + ': a letter jumps (j -> ' + hi3 + ')');
    const nat = await page.evaluate(() => !document.getElementById('nat').__gsel);
    ok(nat, name + ': a data-native select keeps the browser\'s list');
    ok(!errs.length, name + ': no page error' + (errs.length ? ' (' + errs[0] + ')' : ''));
    await browser.close();
  }
  console.log('GSEL SHOT: ' + (fails ? 'FAIL' : 'PASS') + ' (stills in ' + OUT + ')');
  process.exitCode = fails ? 1 : 0;
})();
