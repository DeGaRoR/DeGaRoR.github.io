#!/usr/bin/env node
// _handbook_check.js - GATE HANDBOOK: THE BUILDER'S HANDBOOK ON THE LOADING SCREEN (BUILDERS-HANDBOOK-1, 2026-12-16)
//
//   node tools/_handbook_check.js           the static checks (~1 s)
//   node tools/_handbook_check.js --fit     + tools/handbook/hb_fit.js: every chapter in the game's loading screen at a
//                                           desktop, an upright phone and a sideways phone, nothing touching (minutes)
//
// The handbook: src/viewer/handbook/ (the kit handbook.js, the chapters page*.js, the boot hook boot_hb.js, handbook.css),
// inlined by tools/build.js after boot.js, its pictures in media/handbook/ (named bare; boot_hb.js prefixes the dir).
// Checks: the build lists every file of the directory in order (the kit, the chapters, the hook) and the stylesheet; the
// chapters load in node and register unique ids NN + letter, with a header, a title without digits (principles, not
// numbers), a legend and steps of positive length; every picture a chapter names is in media/handbook/ and every file
// there is named (GATE MEDIA checks the same through its BARE_DIRS); every plane picture has its outline in
// tools/handbook/strips.json (hb_fit tests planes by outline); boot.js keeps its onShow / onHide hooks and body.html the
// #bootHb host; the hook stands down on ?handbook=0 and on the settings set.
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const HB = path.join(ROOT, 'src', 'viewer', 'handbook'), MEDIA = path.join(ROOT, 'media', 'handbook');
let fails = 0;
const check = (ok, msg) => { if (!ok) { fails++; console.log('  FAIL ' + msg); } return ok; };
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

// 1. the build's list = the directory, in order
const build = read('tools/build.js');
const m = /\n\s*handbook:\s*\[([^\]]*)\]/.exec(build);
if (check(m, 'tools/build.js has no MANIFEST.viewer handbook: [...] list')) {
  const listed = m[1].match(/'[^']+'/g).map(s => s.slice(1, -1));
  const pages = fs.readdirSync(HB).filter(f => /^page\d.*\.js$/.test(f)).sort();
  const want = ['handbook/handbook.js', ...pages.map(f => 'handbook/' + f), 'handbook/boot_hb.js'];
  check(JSON.stringify(listed) === JSON.stringify(want), `build.js's handbook list is not the kit, the chapters in order, the hook:\n       listed ${listed.join(' ')}\n       want   ${want.join(' ')}`);
  for (const f of fs.readdirSync(HB).filter(f => f.endsWith('.js'))) check(want.includes('handbook/' + f), `src/viewer/handbook/${f} is not in build.js's handbook list`);
}
check(/'handbook\/handbook\.css'/.test(build), "build.js's styles do not list handbook/handbook.css");
check(/hbJs\.join/.test(build), 'build.js does not inline the handbook (hbJs) into index.html');

// 2. the chapters load and register
global.window = global;
for (const f of ['handbook.js', ...fs.readdirSync(HB).filter(f => /^page\d.*\.js$/.test(f)).sort()]) {
  try { require(path.join(HB, f)); } catch (e) { check(false, `src/viewer/handbook/${f} does not load: ${e.message}`); }
}
const pages = global.HANDBOOK_PAGES || [];
check(global.HANDBOOK && typeof global.HANDBOOK.render === 'function', 'handbook.js does not export HANDBOOK.render');
check(pages.length >= 30, `${pages.length} chapters registered (30 shipped)`);
const ids = new Set();
for (const p of pages) {
  const id = p.id || '?';
  check(/^\d\d[A-Z]$/.test(id), `chapter id ${id} is not NN + letter`);
  check(!ids.has(id), `chapter id ${id} twice`); ids.add(id);
  check(p.num === id.slice(0, 2), `${id}: num ${p.num} is not its id's number`);
  check(typeof p.short === 'string' && p.short.length > 0, `${id}: no short topic for the header`);
  check(typeof p.title === 'string' && p.title.length > 0 && p.title.length <= 48, `${id}: the title is missing or over 48 characters`);
  check(!/\d/.test(p.title || ''), `${id}: the title has a number in it ("${p.title}") - the pages teach principles`);
  check(Array.isArray(p.legend) && p.legend.length > 0 && p.legend.every(l => l.key && l.def), `${id}: no legend, or a legend line without its key and definition`);
  check(Array.isArray(p.steps) && p.steps.length > 0 && p.steps.every(s => s.dur > 0), `${id}: no steps, or a step without a length`);
  for (const s of p.steps || []) for (const r of [s.fail, s.ok]) if (r) check(r.at >= 0 && r.at <= s.dur, `${id} ${s.tag || ''}: a stamp lands at ${r.at} s, outside its step (${s.dur} s)`);
}

// 3. the pictures: named <-> present, plane outlines
const named = new Set();
for (const f of fs.readdirSync(HB).filter(f => /^page\d.*\.js$/.test(f))) for (const mm of fs.readFileSync(path.join(HB, f), 'utf8').matchAll(/'([A-Za-z0-9_\-.]+?\.(?:jpg|png|webp))'/g)) named.add(mm[1]);
const present = fs.existsSync(MEDIA) ? fs.readdirSync(MEDIA) : [];
for (const n of named) check(present.includes(n), `media/handbook/${n} is named by a chapter but missing`);
for (const n of present) check(named.has(n), `media/handbook/${n} is named by no chapter (an orphan: delete it)`);
let strips = {};
try { strips = JSON.parse(read('tools/handbook/strips.json')); } catch (e) { check(false, 'tools/handbook/strips.json does not read: ' + e.message); }
for (const p of pages) for (const pl of Object.values(p.planes || {})) for (const k of ['body', 'wing']) {
  const url = pl[k] && ((p.images || {})[pl[k]] || pl[k]), file = url && String(url).split('/').pop();
  if (file && !/^body_/.test(file)) check(strips[file], `${p.id}: plane picture ${file} has no outline in tools/handbook/strips.json (python3 tools/handbook/mkstrips.py)`);
}

// 4. the game's side: the boot hooks, the host, the hook's stand-downs
const boot = read('src/viewer/boot.js'), body = read('src/viewer/body.html'), hook = read('src/viewer/handbook/boot_hb.js');
check(/B\.onShow\(B\.set, opt\)/.test(boot) && /B\.onHide\(\)/.test(boot), 'boot.js lost its onShow / onHide hooks (boot_hb.js opens and closes the chapters on them)');
check(/<div id="bootHb" hidden><\/div>/.test(body), 'body.html lost the #bootHb host');
check(/flydiy\.hb\.off/.test(hook) && /class=\\?"hbHide\\?"/.test(hook) && /id = 'bootHbShow'/.test(hook) && /if \(hid\) close\(\); else open\(/.test(hook), 'boot_hb.js: the lessons can no longer be hidden and brought back, or a hidden one still shows');
check(/handbook=0/.test(hook), 'boot_hb.js no longer stands down on ?handbook=0');
check(/'settings'/.test(hook), 'boot_hb.js no longer closes on the settings set');
check(!/<\/script/i.test(fs.readdirSync(HB).filter(f => f.endsWith('.js')).map(f => fs.readFileSync(path.join(HB, f), 'utf8')).join('')), 'a handbook file holds "</script" (it is inlined in a <script>)');
const css = read('src/viewer/handbook/handbook.css');
for (const sel of css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@media[^{]*\{/g, '').match(/(^|\})\s*[^{}@]+\{/g) || []) {
  const s = sel.replace(/^\}?\s*/, '').replace(/\{$/, '').trim();
  for (const one of s.split(',').map(x => x.trim()).filter(Boolean))
    check(/(^|\s|:is\(|:not\(|:has\()(\.hb|#bootHb|#boot)/.test(one) || /^(from|to|\d+%)$/.test(one), `handbook.css: selector "${one}" reaches beyond the handbook (.hb* / #bootHb / #boot only)`);
}

// 5. HANDBOOK-2 (the user, 18 Dec: "the picture of the plane is not yet loaded when the animation beginning, with an empty plane"):
// a chapter is built outside the page and takes its place only with every picture decoded; one size of file for all of them
check(/K\.render\(el,/.test(hook) && !/K\.render\(pageEl/.test(hook), 'boot_hb.js renders a chapter straight into the page (its animation would start before its pictures)');
check(/if \(c\.ready\) \{? ?show\(c, byHand\)/.test(hook) && /\.decode\(\)/.test(hook), 'boot_hb.js no longer waits for a chapter\'s pictures before it shows');
check(/pictureFirst\(\)/.test(hook) && /B\._cardHold = true/.test(hook) && /B\._cardHold = false/.test(hook) && /_cardHold/.test(boot), 'boot_hb.js: a chapter no longer waits for the loading picture, or the picture can change under it');
for (const f of present) { const n = fs.statSync(path.join(MEDIA, f)).size; check(n <= 64 * 1024, `media/handbook/${f} is ${(n / 1024).toFixed(0)} KB (64 at most: 1200 px for a side view, webp quality 76)`); }
for (const p of pages) { const kb = [...new Set(Object.values(p.images || {}))].reduce((a, f) => a + (present.includes(f) ? fs.statSync(path.join(MEDIA, f)).size : 0), 0) / 1024; check(kb <= 150, `${p.id}: its pictures weigh ${kb.toFixed(0)} KB (150 at most: it is fetched while the game loads)`); }

console.log(`  ${pages.length} chapters (${[...ids].join(' ')}), ${named.size} pictures`);
if (process.argv.includes('--fit') && !fails) {
  const r = require('child_process').spawnSync(process.execPath, [path.join(__dirname, 'handbook', 'hb_fit.js'), '--gate', '--step=1'], { stdio: 'inherit' });
  check(r.status === 0, 'hb_fit: a chapter does not fit the loading screen (see above)');
}
console.log(`GATE HANDBOOK: ${fails ? 'FAIL' : 'PASS'}`);
process.exit(fails ? 1 : 0);
