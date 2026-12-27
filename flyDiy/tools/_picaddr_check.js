#!/usr/bin/env node
// GATE PICADDR (A0 27 Dec, THE RETURNING PLAYER): the lists' pictures, their indexes and the plane lists are asked at an
// address no older cache has seen. The picjourney on the box (one kept profile, localhost, the worker on): Brutus-3's
// cache-first worker served Brutus-2's picture index for good - 11 list rows on their glyph through four live visits -
// and the live worker never took over, so a network-first rule in the NEW worker cannot reach that player. The cure is
// the address: window.FLYDIY_ADDR(path) (build.js's mediaAddr, in the BOOT slot's line; PLANE_THUMB.addr is it) = path?h=<8
// hex of the bytes> (FLYDIY_MEDIA_H), else path?v=<build id>. Families: the lists' thumbs, heroes, fiches, the plane lists,
// the scenery index, the garage-view scenes, the handbook's pictures (fonts and licences may stay).
//   ADDR      mediaAddr() lifted from tools/build.js: a mapped file -> ?h=, an unmapped one -> ?v=<build>, an unbuilt
//             page (no map, '@@' id) -> the plain path; data:/blob: and a url with a query untouched
//   STALE     a cache keyed by the old addresses (the old worker's) answers NONE of the new ones: a re-baked picture and a
//             grown index get new addresses, an unchanged picture keeps its own (no re-download)
//   BUILDERS  every fetch / picture url of media/thumbs|heroes|fiches and builds/lists in src/ goes through addr (a raw one
//             is named, file:line)
//   BUILD     build.js hashes every file under the six media dirs into FLYDIY_MEDIA_H and writes it with FLYDIY_ADDR into the
//             BOOT slot's line; its walk, lifted and run on this tree, gives 8-hex hashes that match the files' own sha256
//   WORKER    the worker takes over by itself: storage.js asks registration.update() once the garage is idle and logs
//             'worker' (page / before / after); sw.js answers 'build?' with its WORKER_BUILD (the slot count says twice)
//   node tools/_picaddr_check.js [--selftest]
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..');
const SELF = process.argv.includes('--selftest');
const rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

function run(src, quiet) {
  const P = src.planeThumb, B = src.build, files = src.files;
  const rows = []; const row = (id, ok, what) => { rows.push({ id, ok: !!ok }); if (!quiet) console.log('  ' + (ok ? 'ok  ' : 'RED ') + id + ': ' + what); };
  // ADDR
  let addr = null;
  try {
    const a = B.indexOf('function mediaAddr(p) {'), b = B.indexOf('\n}\n', a);
    if (a < 0 || b < 0) throw new Error('no mediaAddr() in build.js');
    if (!/const addr = p => \{ try \{ return window\.FLYDIY_ADDR \? window\.FLYDIY_ADDR\(p\) : p;/.test(P)) throw new Error('PLANE_THUMB.addr is not window.FLYDIY_ADDR');
    addr = (win) => new Function('window', B.slice(a, b + 3) + '\nreturn mediaAddr;')(win);
  } catch (e) { row('ADDR', false, String(e.message)); }
  if (addr) {
    const MH = { 'media/thumbs/list_7.webp': 'aaaa1111', 'media/thumbs/index.json': 'bbbb2222' };
    const AB = addr({ FLYDIY_MEDIA_H: MH, FLYDIY_ASSET_BASE: 'https://cdn.x/flyDiy/' })('https://cdn.x/flyDiy/media/thumbs/list_7.webp');
    const f = addr({ FLYDIY_MEDIA_H: MH, FLYDIY_BUILD: '351ffc7e4de0' }), g = addr({ FLYDIY_BUILD: '@@FLYDIY_BUILD_ID@@' }), n = addr({});
    const c = [
      [f('media/thumbs/list_7.webp'), 'media/thumbs/list_7.webp?h=aaaa1111'],
      [f('media/thumbs/index.json'), 'media/thumbs/index.json?h=bbbb2222'],
      [f('builds/lists/plane_lists.json'), 'builds/lists/plane_lists.json?v=351ffc7e4de0'],
      [g('media/thumbs/list_7.webp'), 'media/thumbs/list_7.webp'],
      [n('media/heroes/index.json'), 'media/heroes/index.json'],
      [f('data:image/webp;base64,AAAA'), 'data:image/webp;base64,AAAA'],
      [f('blob:http://x/1'), 'blob:http://x/1'],
      [f('media/thumbs/list_7.webp?h=old'), 'media/thumbs/list_7.webp?h=old'],
      [AB, 'https://cdn.x/flyDiy/media/thumbs/list_7.webp?h=aaaa1111'],
    ];
    const bad = c.filter(([x, y]) => x !== y);
    row('ADDR', !bad.length, 'mapped -> ?h= (an asset base too), unmapped -> ?v=<build>, unbuilt -> plain, data:/blob:/query untouched' + (bad.length ? ' | WRONG ' + bad.map(([x, y]) => x + ' (want ' + y + ')').join('; ') : ''));
    // STALE: the old worker's cache, keyed by the addresses an older build asked
    const before = { 'media/thumbs/index.json': 'i0', 'media/thumbs/list_7.webp': 'p7', 'media/thumbs/list_5.webp': 'p5' };
    const after = { 'media/thumbs/index.json': 'i1', 'media/thumbs/list_7.webp': 'p7b', 'media/thumbs/list_5.webp': 'p5' };
    const oldA = addr({ FLYDIY_MEDIA_H: before, FLYDIY_BUILD: 'b3' }), newA = addr({ FLYDIY_MEDIA_H: after, FLYDIY_BUILD: 'live' });
    const cache = new Set(['media/thumbs/index.json', 'media/thumbs/list_7.webp'].concat(Object.keys(before).map(oldA)));   // the plain ones too (a pre-cure page)
    const hit = k => cache.has(newA(k));
    row('STALE', !hit('media/thumbs/index.json') && !hit('media/thumbs/list_7.webp') && hit('media/thumbs/list_5.webp'),
      'the grown index and the re-baked picture miss the old cache (the network answers on visit 1); the unchanged picture keeps its address');
  }
  // BUILDERS
  const RAW = /media\/(thumbs|heroes|fiches|scenery|garage_view|handbook)\/|builds\/lists\/|\bBAKED\b|\bHEROES\b|\bLISTS_FILE\b|\bOFFICIAL_FILE\b|\bVEHICLES_FILE\b|CAND_DIR \+ 'index\.json'|refsUrl\(\)|BASE \+ p\.images|\bbase \+ ('scene|T\.)/;
  const raw = [];
  for (const [f, txt] of Object.entries(files)) {
    txt.split('\n').forEach((l, i) => {
      const code = l.replace(/\/\/.*$/, '');
      if (!RAW.test(code)) return;
      const isFetch = /\b(fetch|getSync|KTX2\.load)\(/.test(code), isPic = /=\s*(BAKED|HEROES|BASE)\s*\+|\?\s*(BAKED|HEROES)\s*\+/.test(code);
      if ((isFetch || isPic) && !/\b(addr|FLYDIY_ADDR|A)\(/.test(code) && !/\bua\)/.test(code)) raw.push(f + ':' + (i + 1));
    });
  }
  // (PICHEAL: the two indexes go through one loader - loadIndex(file) - so its fetch is held to addr by name)
  if (!/fetch\(addr\(file\)/.test(files['src/viewer/plane_thumb.js'] || '')) raw.push('src/viewer/plane_thumb.js:loadIndex');
  row('BUILDERS', !raw.length, Object.keys(files).length + ' files read: every picture / index / list address through PLANE_THUMB.addr' + (raw.length ? ' | RAW ' + raw.join(' ') : ''));
  // BUILD
  try {
    const a = B.indexOf('  (function mediaHashes() {'), b = B.indexOf('  })();\n', a);
    if (a < 0 || b < 0) throw new Error('no mediaHashes walk in build.js');
    if (!/const BUILD_TAG = `<script>window\.FLYDIY_BUILD=[^`]*window\.FLYDIY_MEDIA_H=\$\{JSON\.stringify\(MEDIA_H\)\};window\.FLYDIY_ADDR=\$\{mediaAddr\.toString\(\)\};/.test(B)) throw new Error('FLYDIY_MEDIA_H + FLYDIY_ADDR are not in the BOOT slot\'s line');
    if (B.indexOf('const MEDIA_H = {};') > B.indexOf('const BUILD_TAG = ')) throw new Error('MEDIA_H is computed after BUILD_TAG');
    const MEDIA_H = new Function('fs', 'path', 'crypto', 'ROOT', 'const MEDIA_H = {};\n' + B.slice(a, b + 8) + '\nreturn MEDIA_H;')(fs, path, crypto, ROOT);
    const ks = Object.keys(MEDIA_H), dirs = ['media/thumbs/', 'media/heroes/', 'media/fiches/', 'media/scenery/', 'media/garage_view/', 'media/handbook/'];
    const each = dirs.every(d => ks.some(k => k.startsWith(d))) && dirs.slice(0, 3).every(d => ks.includes(d + 'index.json'));
    const shape = ks.every(k => /^[0-9a-f]{8}$/.test(MEDIA_H[k]));
    const spot = ['media/thumbs/index.json', ks.find(k => /\.webp$/.test(k))].filter(Boolean).every(k => MEDIA_H[k] === crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, k))).digest('hex').slice(0, 8));
    row('BUILD', each && shape && spot, ks.length + ' files hashed (thumbs ' + ks.filter(k => k.startsWith(dirs[0])).length + ', heroes ' + ks.filter(k => k.startsWith(dirs[1])).length + ', fiches ' + ks.filter(k => k.startsWith(dirs[2])).length + ', scenery ' + ks.filter(k => k.startsWith(dirs[3])).length + ', garage_view ' + ks.filter(k => k.startsWith(dirs[4])).length + ', handbook ' + ks.filter(k => k.startsWith(dirs[5])).length + '), 8 hex each, matching the bytes; in the BOOT slot\'s line');
  } catch (e) { row('BUILD', false, String(e.message)); }
  // WORKER
  try {
    const St = src.storage, why = [];
    if (!/if \(!LAB\) selfUpdate\(r\);/.test(St)) why.push('register() never calls selfUpdate');
    if (!/W\.BOOT\.state !== 'gone'\) return void setTimeout\(wait/.test(St)) why.push('the update does not wait for the boot cover');
    if (!/r\.update\(\)/.test(St.slice(St.indexOf('function selfUpdate')))) why.push('selfUpdate never asks registration.update()');
    if (!/FR\.event\('worker'/.test(St)) why.push("no 'worker' log line");
    if (!/e\.data\.flydiy === 'build\?' && e\.ports && e\.ports\[0\]\) \{ try \{ e\.ports\[0\]\.postMessage\(\{ build: WORKER_BUILD \}\)/.test(B)) why.push("sw.js does not answer 'build?'");
    if (!/const WORKER_BUILD = '\$\{BUILD_ID\}';/.test(B) || !/\[swText, 'sw\.js', 2, 0\]/.test(B)) why.push('WORKER_BUILD / the slot count');
    row('WORKER', !why.length, 'the garage idle -> registration.update(); the worker tells its build; one \'worker\' log line (page / before / after)' + (why.length ? ' | ' + why.join('; ') : ''));
  } catch (e) { row('BUILD', false, String(e.message)); }
  return rows;
}

const FILES = {};
for (const d of ['src/viewer', 'src/viewer/handbook', 'src']) for (const f of fs.readdirSync(path.join(ROOT, d))) if (/\.js$/.test(f)) FILES[d + '/' + f] = rd(d + '/' + f);
const SRC = { planeThumb: rd('src/viewer/plane_thumb.js'), build: rd('tools/build.js'), storage: rd('src/viewer/storage.js'), files: FILES };
console.log('GATE PICADDR: the lists\' pictures, indexes and plane lists at an address no older cache has seen');
const rows = run(SRC, false);
let red = rows.filter(r => !r.ok).length;
if (SELF) {
  const mut = (name, fn, want) => { const s = fn(JSON.parse(JSON.stringify(SRC))); const r = run(s, true); const got = r.filter(x => !x.ok).map(x => x.id);
    const ok = want.every(w => got.includes(w)); console.log('  selftest: "' + name + '" -> ' + (ok ? 'red (' + got.join(', ') + ')' : 'NOT RED (' + got.join(', ') + ')')); if (!ok) red++; };
  mut('addr that leaves every path plain (the old address)', s => { s.build = s.build.replace("if (h) return p + '?h=' + h;", "if (h) return p;").replace("? p + '?v=' + b : p;", "? p : p;"); return s; }, ['ADDR', 'STALE']);
  mut('the scenery index read raw', s => { s.files['src/viewer/world_boot.js'] = s.files['src/viewer/world_boot.js'].replace(/getSync\(\(window\.FLYDIY_ADDR[^;]*?index\.json'\)\)/, "getSync('media/scenery/' + ISL_ID + '/index.json')"); return s; }, ['BUILDERS']);
  mut('no idle update of the worker', s => { s.storage = s.storage.replace('if (!LAB) selfUpdate(r);', ''); return s; }, ['WORKER']);
  mut('the thumbs index fetched raw again', s => { s.files['src/viewer/plane_thumb.js'] = s.files['src/viewer/plane_thumb.js'].replace("fetch(addr(file)", "fetch(file"); return s; }, ['BUILDERS']);
  mut('a fiche picture built raw', s => { s.files['src/viewer/fiche_board.js'] = s.files['src/viewer/fiche_board.js'].replace(/pics\[v\] = \(window\.FLYDIY_ADDR[^;]*;/, 'pics[v] = BAKED + b.pics[v];'); return s; }, ['BUILDERS']);
  mut('build.js without the map in the pages', s => { s.build = s.build.replace('window.FLYDIY_MEDIA_H=${JSON.stringify(MEDIA_H)};', ''); return s; }, ['BUILD']);
}
console.log('GATE PICADDR: ' + (red ? 'FAIL (' + red + ')' : 'PASS'));
process.exitCode = red ? 1 : 0;
