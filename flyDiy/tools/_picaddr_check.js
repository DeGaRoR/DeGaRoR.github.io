#!/usr/bin/env node
// GATE PICADDR (A0 27 Dec, THE RETURNING PLAYER): the lists' pictures, their indexes and the plane lists are asked at an
// address no older cache has seen. The picjourney on the box (one kept profile, localhost, the worker on): Brutus-3's
// cache-first worker served Brutus-2's picture index for good - 11 list rows on their glyph through four live visits -
// and the live worker never took over, so a network-first rule in the NEW worker cannot reach that player. The cure is
// the address: PLANE_THUMB.addr(path) = path?h=<8 hex of the bytes> (build.js's FLYDIY_MEDIA_H), else path?v=<build id>.
//   ADDR      addr() lifted from src/viewer/plane_thumb.js: a mapped file -> ?h=, an unmapped one -> ?v=<build>, an unbuilt
//             page (no map, '@@' id) -> the plain path; data:/blob: and a url with a query untouched
//   STALE     a cache keyed by the old addresses (the old worker's) answers NONE of the new ones: a re-baked picture and a
//             grown index get new addresses, an unchanged picture keeps its own (no re-download)
//   BUILDERS  every fetch / picture url of media/thumbs|heroes|fiches and builds/lists in src/ goes through addr (a raw one
//             is named, file:line)
//   BUILD     build.js hashes every file under the three media dirs into FLYDIY_MEDIA_H and writes it into the pages; its
//             walk, lifted and run on this tree, gives 8-hex hashes that match the files' own sha256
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
    const a = P.indexOf('  function addr(p) {'), b = P.indexOf('\n  }\n', a);
    if (a < 0 || b < 0) throw new Error('no addr() in plane_thumb.js');
    addr = (win) => new Function('window', P.slice(a, b + 4) + '\nreturn addr;')(win);
  } catch (e) { row('ADDR', false, String(e.message)); }
  if (addr) {
    const MH = { 'media/thumbs/list_7.webp': 'aaaa1111', 'media/thumbs/index.json': 'bbbb2222' };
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
    ];
    const bad = c.filter(([x, y]) => x !== y);
    row('ADDR', !bad.length, 'mapped -> ?h=, unmapped -> ?v=<build>, unbuilt -> plain, data:/blob:/query untouched' + (bad.length ? ' | WRONG ' + bad.map(([x, y]) => x + ' (want ' + y + ')').join('; ') : ''));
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
  const RAW = /media\/(thumbs|heroes|fiches)\/|builds\/lists\/|\bBAKED\b|\bHEROES\b|\bLISTS_FILE\b|\bOFFICIAL_FILE\b|\bVEHICLES_FILE\b|CAND_DIR \+ 'index\.json'|refsUrl\(\)/;
  const raw = [];
  for (const [f, txt] of Object.entries(files)) {
    txt.split('\n').forEach((l, i) => {
      const code = l.replace(/\/\/.*$/, '');
      if (!RAW.test(code)) return;
      const isFetch = /\bfetch\(/.test(code), isPic = /=\s*(BAKED|HEROES)\s*\+|\?\s*(BAKED|HEROES)\s*\+/.test(code);
      if ((isFetch || isPic) && !/\baddr\(/.test(code) && !/\bua\)/.test(code)) raw.push(f + ':' + (i + 1));
    });
  }
  row('BUILDERS', !raw.length, Object.keys(files).length + ' files read: every picture / index / list address through PLANE_THUMB.addr' + (raw.length ? ' | RAW ' + raw.join(' ') : ''));
  // BUILD
  try {
    const a = B.indexOf('  (function mediaHashes() {'), b = B.indexOf('  })();\n', a);
    if (a < 0 || b < 0) throw new Error('no mediaHashes walk in build.js');
    if (B.indexOf('window.FLYDIY_MEDIA_H=${JSON.stringify(MEDIA_H)}') < 0) throw new Error('FLYDIY_MEDIA_H is not written into the pages');
    const MEDIA_H = new Function('fs', 'path', 'crypto', 'ROOT', 'const MEDIA_H = {};\n' + B.slice(a, b + 8) + '\nreturn MEDIA_H;')(fs, path, crypto, ROOT);
    const ks = Object.keys(MEDIA_H), dirs = ['media/thumbs/', 'media/heroes/', 'media/fiches/'];
    const each = dirs.every(d => ks.some(k => k.startsWith(d)) && ks.includes(d + 'index.json'));
    const shape = ks.every(k => /^[0-9a-f]{8}$/.test(MEDIA_H[k]));
    const spot = ['media/thumbs/index.json', ks.find(k => /\.webp$/.test(k))].filter(Boolean).every(k => MEDIA_H[k] === crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, k))).digest('hex').slice(0, 8));
    row('BUILD', each && shape && spot, ks.length + ' files hashed (thumbs ' + ks.filter(k => k.startsWith(dirs[0])).length + ', heroes ' + ks.filter(k => k.startsWith(dirs[1])).length + ', fiches ' + ks.filter(k => k.startsWith(dirs[2])).length + '), 8 hex each, matching the bytes; written into the pages');
  } catch (e) { row('BUILD', false, String(e.message)); }
  return rows;
}

const FILES = {};
for (const d of ['src/viewer', 'src']) for (const f of fs.readdirSync(path.join(ROOT, d))) if (/\.js$/.test(f)) FILES[d + '/' + f] = rd(d + '/' + f);
const SRC = { planeThumb: rd('src/viewer/plane_thumb.js'), build: rd('tools/build.js'), files: FILES };
console.log('GATE PICADDR: the lists\' pictures, indexes and plane lists at an address no older cache has seen');
const rows = run(SRC, false);
let red = rows.filter(r => !r.ok).length;
if (SELF) {
  const mut = (name, fn, want) => { const s = fn(JSON.parse(JSON.stringify(SRC))); const r = run(s, true); const got = r.filter(x => !x.ok).map(x => x.id);
    const ok = want.every(w => got.includes(w)); console.log('  selftest: "' + name + '" -> ' + (ok ? 'red (' + got.join(', ') + ')' : 'NOT RED (' + got.join(', ') + ')')); if (!ok) red++; };
  mut('addr that leaves every path plain (the old address)', s => { s.planeThumb = s.planeThumb.replace("if (h) return p + '?h=' + h;", "if (h) return p;").replace("? p + '?v=' + b : p;", "? p : p;"); return s; }, ['ADDR', 'STALE']);
  mut('the thumbs index fetched raw again', s => { s.files['src/viewer/plane_thumb.js'] = s.files['src/viewer/plane_thumb.js'].replace("fetch(addr(BAKED + 'index.json')", "fetch(BAKED + 'index.json'"); return s; }, ['BUILDERS']);
  mut('a fiche picture built raw', s => { s.files['src/viewer/fiche_board.js'] = s.files['src/viewer/fiche_board.js'].replace(/pics\[v\] = \(window\.PLANE_THUMB[^;]*;/, 'pics[v] = BAKED + b.pics[v];'); return s; }, ['BUILDERS']);
  mut('build.js without the map in the pages', s => { s.build = s.build.replace('window.FLYDIY_MEDIA_H=${JSON.stringify(MEDIA_H)};', ''); return s; }, ['BUILD']);
}
console.log('GATE PICADDR: ' + (red ? 'FAIL (' + red + ')' : 'PASS'));
process.exitCode = red ? 1 : 0;
