#!/usr/bin/env node
// _handbook_check.js - GATE HANDBOOK: THE BUILDER'S HANDBOOK ON THE LOADING SCREEN (BUILDERS-HANDBOOK-1, 2026-12-16)
//
//   node tools/_handbook_check.js           the static checks (~1 s) + tools/handbook/hb_lazy.js (~25 s: the handbook's
//                                           own file in a browser - late, missing, offline, hidden = no request)
//   node tools/_handbook_check.js --no-browser   the static checks alone
//   node tools/_handbook_check.js --fit     + tools/handbook/hb_fit.js: every chapter in the game's loading screen at a
//                                           desktop, an upright phone and a sideways phone, nothing touching (minutes)
//
// The handbook: src/viewer/handbook/ (the kit handbook.js, the chapters page*.js, the boot hook boot_hb.js, handbook.css),
// written by tools/build.js beside the page as handbook.<h8>.js (HANDBOOK-5: GATE MEDIA's 7 MiB), asked for by the page's
// hb_loader.js (inlined after boot.js) with an async tag, its pictures in media/handbook/ (named bare; boot_hb.js
// prefixes the dir). HANDBOOK-5 rows: the build writes the file and inlines the loader alone; the loader asks by an async
// tag, never while the lessons are hidden, and stands down on ?handbook=0; the hook joins a screen already up; then in a
// browser (hb_lazy.js, the built index.html's own loader block): on time, late, late after the loading, late on the
// settings screen, missing, offline, hidden (no request until 'show lessons').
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
  for (const f of fs.readdirSync(HB).filter(f => f.endsWith('.js') && f !== 'hb_loader.js')) check(want.includes('handbook/' + f), `src/viewer/handbook/${f} is not in build.js's handbook list`);
}
// HANDBOOK-6: the page's styles carry handbook_page.css alone; handbook.css rides in the file (hbStyle), before its code
check(/'handbook\/handbook_page\.css'\]/.test(build) && !/'phone\.css', 'handbook\/handbook\.css'/.test(build), "build.js's styles do not carry handbook_page.css alone (handbook.css belongs in handbook.<h8>.js)");
check(/hbStyle: 'handbook\/handbook\.css'/.test(build) && /writeHandbook\(hbFiles, hbJs, V\.hbStyle, hbCss\)/.test(build) && /styleJs \+ texts\.join/.test(build), 'build.js does not put handbook.css into handbook.<h8>.js ahead of its code');
{ const pg = read('src/viewer/handbook/handbook_page.css').replace(/\/\*[\s\S]*?\*\//g, '');
  check(!/\.hb(?!Hide\b)[-A-Za-z]|bootHbPick (?!\.hbHide)|hbLine|hbOn|@keyframes/.test(pg), 'handbook_page.css holds more than the show / hide button (the rest rides in handbook.<h8>.js)'); }
// HANDBOOK-5: its own file, the loader alone in the page
check(/function writeHandbook\(/.test(build) && /writeHandbook\(hbFiles, hbJs[,)]/.test(build), 'build.js does not write the handbook as its own file (writeHandbook: handbook.<h8>.js)');
check(/hbLoader: 'handbook\/hb_loader\.js'/.test(build) && /window\.FLYDIY_HB_SRC = \$\{JSON\.stringify\(HB\.name\)\};\\n\$\{hbLoaderJs\}/.test(build), 'build.js does not inline hb_loader.js with the file\'s name ahead of it');
check(!/\$\{hbJs\.join/.test(build), 'build.js inlines the handbook into a page again (GATE MEDIA: index.html at 7.03 MiB gzipped with it)');
{
  const ld = read('src/viewer/handbook/hb_loader.js');
  check(/s\.async = true/.test(ld) && /if \(!hid\) \{ load\(\); return; \}/.test(ld), 'hb_loader.js: not an async tag, or the request no longer waits on the lessons being shown');
  check(/handbook=0/.test(ld) && /id = 'bootHbShow'/.test(ld) && /if \(!v\) load\(\)/.test(ld), 'hb_loader.js: ?handbook=0, the \'show lessons\' button or its request is gone');
  check(!/\bawait\b|\.then\(function \(\) \{ *BOOT|whenReady|B\._hold/.test(ld), 'hb_loader.js: something in the boot waits on the handbook');
}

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
  // HANDBOOK-7 (the user, 23 Dec: "The tuto for the labs should only concern building, not piloting"): every chapter
  // says its topic, and a piloting chapter (theme 'pilot', its blue "Piloting" badge) is always 'fly'
  check(p.topic === 'build' || p.topic === 'fly', `${id}: topic ${p.topic} is neither 'build' nor 'fly' (boot_hb.js deals the Lab the 'build' chapters alone)`);
  check((p.theme === 'pilot') === (p.topic === 'fly'), `${id}: theme ${p.theme} and topic ${p.topic} disagree (a piloting chapter is 'fly', a 'fly' chapter wears the piloting badge)`);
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
check(/flydiy\.hb\.off/.test(hook) && /class=\\?"hbHide\\?"/.test(hook) && /id = 'bootHbShow'/.test(hook) && /if \(hid( \|\| !PAGES\.length)?\) close\(\); else open\(/.test(hook), 'boot_hb.js: the lessons can no longer be hidden and brought back, or a hidden one still shows');
check(/handbook=0/.test(hook), 'boot_hb.js no longer stands down on ?handbook=0');
check(/'settings'/.test(hook), 'boot_hb.js no longer closes on the settings set');
check(!/<\/script/i.test(fs.readdirSync(HB).filter(f => f.endsWith('.js')).map(f => fs.readFileSync(path.join(HB, f), 'utf8')).join('')), 'a handbook file holds "</script" (it is inlined in a <script>)');
const css = read('src/viewer/handbook/handbook.css') + '\n' + read('src/viewer/handbook/handbook_page.css');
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
// HANDBOOK-7: the Lab's deck is the 'build' chapters, read at each screen (GATE HBPHONE reads it on the phone's own boot)
check(/const deckOf = inLab => \(inLab \? ALL\.filter\(p => p\.topic === 'build'\) : ALL\)/.test(hook) && /W\.FLYDIY_MODE === 'garage'/.test(hook) && /const deal = \(\) => \{ deck\(\);/.test(hook), 'boot_hb.js no longer deals the Lab (FLYDIY_MODE garage) the build chapters alone, at each screen');
console.log('  ' + pages.filter(p => p.topic === 'build').length + ' build chapters (the Lab), ' + pages.filter(p => p.topic === 'fly').length + ' fly');
// HANDBOOK-5: the hook joins a screen already up, and the file in a browser
check(/A SCREEN ALREADY UP \(HANDBOOK-5/.test(hook) && /B\.state !== 'gone'/.test(hook) && /let back = \$\('bootHbShow'\)/.test(hook), 'boot_hb.js no longer joins a screen already up (its file arrives when it arrives) or makes a second \'show lessons\'');
if (!process.argv.includes('--no-browser') && !fails) {
  const r = require('child_process').spawnSync(process.execPath, [path.join(__dirname, 'handbook', 'hb_lazy.js')], { stdio: 'inherit' });
  check(r.status === 0, 'hb_lazy: the handbook\'s file holds the boot up, shows where it must not, or is asked for while hidden (see above)');
}
if (process.argv.includes('--fit') && !fails) {
  const r = require('child_process').spawnSync(process.execPath, [path.join(__dirname, 'handbook', 'hb_fit.js'), '--gate', '--step=1'], { stdio: 'inherit' });
  check(r.status === 0, 'hb_fit: a chapter does not fit the loading screen (see above)');
}
console.log(`GATE HANDBOOK: ${fails ? 'FAIL' : 'PASS'}`);
process.exit(fails ? 1 : 0);
