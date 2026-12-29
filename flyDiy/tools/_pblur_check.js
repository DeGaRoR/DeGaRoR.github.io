#!/usr/bin/env node
// _pblur_check.js - GATE PBLUR (WS-823, A0 29 Dec: a weak phone's garage at 3-4 pictures a second, 90 % long tasks with no script
// named): NO BLUR BEHIND THE BUTTONS ON THE TWO LIGHTEST PRESETS AND THE PHONE.
// style.css gives every button and select backdrop-filter: blur(18px) - each its own composited surface, blurred again over the
// canvas at every picture. gfx_settings.js noBlurSync puts html.noblur on the lightest presets (laptop, potato - a custom mix by
// the preset it was built on) and the phone profile; style.css's html.noblur rule takes the blur off; ?pblur=0 takes it off on
// any preset and ?pblur=1 keeps it (the A/B switch for a phone's log). Held:
//   1  style.css: the html.noblur rule comes after the button rule, more specific, and takes backdrop-filter (and -webkit-) off
//   2  the page in node (tools/_page_node.js), class on <html> once the graphics settings ran, per address:
//        gfx=laptop, gfx=potato, profile=phone -> noblur; gfx=gamer, gfx=current -> blur kept;
//        gfx=laptop&pblur=1 -> blur kept; gfx=gamer&pblur=0 -> noblur
//   3  live: on a gamer page the menu's preset set to laptop puts it on, back to gamer takes it off (GFX.set, the menu's own call)
// --selftest: one mutant per rule (the CSS rule gone, laptop out of the list, the switch unread, the live sync gone), each red.
//
//   node tools/_pblur_check.js [--selftest]   -> "GATE PBLUR: PASS|FAIL"
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), GFXJS = path.join(ROOT, 'src', 'viewer', 'gfx_settings.js'), CSS = path.join(ROOT, 'src', 'viewer', 'style.css');
const SELFTEST = process.argv.includes('--selftest');
let fails = 0, checks = 0;
const t00 = Date.now();
const ok = (c, m, why) => { checks++; if (!c) fails++; console.log((c ? '  ok     ' : '  FAIL   ') + m + (why ? '\n           ' + why : '')); return c; };

// the served gfx_settings.js (a mutant's): the node page reads its scripts with fs.readFileSync
let GFX_TEXT = null, SERVED = 0;
const realRead = fs.readFileSync;
fs.readFileSync = function (p, ...a) {
  if (GFX_TEXT != null && typeof p === 'string' && path.resolve(p) === path.resolve(GFXJS)) { SERVED++; return a.length && a[0] ? GFX_TEXT : Buffer.from(GFX_TEXT, 'utf8'); }
  return realRead.call(this, p, ...a);
};

function cssRow(css) {
  const b = css.indexOf('button, select { pointer-events:auto;'), n = css.indexOf('html.noblur button, html.noblur select {');
  if (b < 0 || n < 0) return { b, n, ok: false };
  const body = css.slice(n, css.indexOf('}', n));
  return { b, n, ok: n > b && /backdrop-filter:\s*none/.test(body) && /-webkit-backdrop-filter:\s*none/.test(body) };
}
const ADDR = [
  ['gfx=laptop', true], ['gfx=potato', true], ['profile=phone', true],
  ['gfx=gamer', false], ['gfx=current', false],
  ['gfx=laptop&pblur=1', false], ['gfx=gamer&pblur=0', true],
];
async function page(query) {
  const { openPage } = require('./_page_node.js');
  const P = await openPage({ quiet: true, query });
  const W = P.win;
  await P.until(() => !!(W.GFX && W.GFX.get && W.GFX.get().preset), 600000);
  await P.until(() => false, 500);
  return { P, W, cls: () => !!W.document.documentElement.classList.contains('noblur') };
}
async function run(rows) {
  const r = {};
  if (rows.includes(1)) r[1] = cssRow(realRead(CSS, 'utf8'));
  if (rows.includes(2)) {
    r[2] = [];
    for (const [q, want] of ADDR) {
      let got = null, preset = null;
      try { const { P, W, cls } = await page(q); got = cls(); preset = W.GFX.get().build; try { P.close(); } catch (e) {} } catch (e) { got = 'error: ' + String(e && e.message || e).slice(0, 120); }
      r[2].push({ q, want, got, preset });
    }
  }
  if (rows.includes(3)) {
    try {
      const { P, W, cls } = await page('gfx=gamer');
      const a = cls(); W.GFX.set('preset', 'laptop'); await P.until(() => false, 200); const b = cls();
      W.GFX.set('preset', 'gamer'); await P.until(() => false, 200); const c = cls();
      r[3] = { gamer: a, laptop: b, back: c };
      try { P.close(); } catch (e) {}
    } catch (e) { r[3] = { err: String(e && e.message || e).slice(0, 200) }; }
  }
  return r;
}
const judge = r => ({
  1: !!(r[1] && r[1].ok),
  2: !!(r[2] && r[2].length === ADDR.length && r[2].every(x => x.got === x.want)),
  3: !!(r[3] && r[3].gamer === false && r[3].laptop === true && r[3].back === false),
});
const ROWS = {
  1: 'style.css: html.noblur takes the buttons\' backdrop blur off, after and over the button rule',
  2: 'the class by address: laptop / potato / the phone without blur, gamer / current with it, ?pblur=1 / 0 over the preset',
  3: 'live: the menu\'s preset to laptop takes the blur off, back to gamer brings it back',
};
const MUTANTS = [
  ['a', 'the CSS rule gone', 'css', s => s.replace('  html.noblur button, html.noblur select { backdrop-filter:none; -webkit-backdrop-filter:none; }', ''), 1],
  ['b', 'laptop out of the list', 'gfx', s => s.replace("const BLURLESS = ['laptop', 'potato']", "const BLURLESS = ['potato']"), 2],
  ['c', 'the switch unread', 'gfx', s => s.replace("    if (f) return f[1] === '0';\n", ''), 2],
  ['d', 'no live sync', 'gfx', s => s.replace("    const AA = W.FLYDIY_AA, world = W.WORLD, rig = W.WORLD_RIG;\n    noBlurSync();\n", "    const AA = W.FLYDIY_AA, world = W.WORLD, rig = W.WORLD_RIG;\n"), 3],
];
(async () => {
  console.log('NO BLUR BEHIND THE BUTTONS ON THE TWO LIGHTEST PRESETS AND THE PHONE (WS-823)');
  const r = await run([1, 2, 3]);
  const j = judge(r);
  for (const n of [1, 2, 3]) ok(j[n], n + ' ' + ROWS[n], JSON.stringify(r[n] || null).slice(0, 700));
  if (SELFTEST) {
    console.log('SELFTEST: one mutant per rule, each red on its own row, none inert');
    for (const [k, name, file, fn, n] of MUTANTS) {
      const lab = 'selftest ' + k + ': ' + name + ' is red (row ' + n + ')';
      if (file === 'css') {
        const src = realRead(CSS, 'utf8'), m = fn(src);
        if (m === src) { ok(false, lab, 'INERT: the mutant changed nothing in style.css'); continue; }
        ok(cssRow(m).ok === false, lab, JSON.stringify(cssRow(m)));
        continue;
      }
      const src = realRead(GFXJS, 'utf8'), m = fn(src);
      if (m === src) { ok(false, lab, 'INERT: the mutant changed nothing in gfx_settings.js'); continue; }
      GFX_TEXT = m; SERVED = 0;
      const mr = await run([n]);
      GFX_TEXT = null;
      if (!SERVED) { ok(false, lab, 'INERT: gfx_settings.js was never read through the swap'); continue; }
      ok(judge(mr)[n] === false, lab, 'row ' + n + ' read ' + JSON.stringify(mr[n] || null).slice(0, 300));
    }
  }
  console.log(checks + ' checks, ' + fails + ' failed (' + Math.round((Date.now() - t00) / 1000) + ' s)');
  console.log('GATE PBLUR: ' + (fails ? 'FAIL' : 'PASS'));
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error('_pblur_check: ' + (e && e.stack || e)); console.log('GATE PBLUR: FAIL (threw)'); process.exit(1); });
