#!/usr/bin/env node
// GATE LIVERY10 (LIVERY-10, 16 Dec 2026) - ten livery layers in 22 marking slots of three vec4.
//
//   node tools/_livery10_check.js [--verbose]   -> "GATE LIVERY10: PASS|FAIL", non-zero on FAIL
//
// THE USER'S ASK (10 Dec): "Let's go to 10 ... Chop off a couple of test or stickers slots if required." The panel offers ten
// layers, four texts and two stickers; what a saved build wears beyond that (texts 5-6, stickers 3-4) is still read and drawn.
//
// WHAT IS PROVEN, in node (aeroskin.js itself, its canvas a stub that remembers which painter last owned each part of it):
//   1  the numbers: 22 slots in the module and the shader, three vec4 a slot, the offer adds up to 22
//   2  layers 1-5 alone are placed as before, whichever are on (their own pages, no rect)
//   3  every combination of layers, texts, shadow and stickers: each layer has a place, no two overlap, none is on a page
//      another marking of the same aeroplane uses, a page is cut only when the pages run out
//   4  nothing is dropped: the panel's whole offer (22), and the fullest build of before (21)
//   5  a slot's switches survive the packing, all 2048 of them, with the metal
//   6  a parked copy's page list (parked.js usedPages) holds every page the cells are on
//   7  A PAGE CHANGES HANDS: 400 steps of switching layers, texts, the shadow and stickers on and off; after each, every
//      marking's part of the atlas holds that marking's own paint (and after a lost canvas is repainted too)
//   8  the panel: ten layers, four texts and two stickers offered, the rest shown on a build that wears them
//   9  the mutants: each rule above, broken in the source, is caught
'use strict';
const fs = require('fs'), path = require('path'), Module = require('module');
const ROOT = path.join(__dirname, '..');
const rd = p => fs.readFileSync(path.join(ROOT, p), 'utf8').replace(/\r\n/g, '\n');
const VERBOSE = process.argv.includes('--verbose');
const FILE = path.join(ROOT, 'src', 'viewer', 'aeroskin.js');
const SRC = { skin: rd('src/viewer/aeroskin.js'), ui: rd('tools/_cage_ui.js'), ed: rd('src/viewer/editor.js'), parked: rd('src/viewer/parked.js') };

// ---- the canvas: 32 x 32 tiles of 16 px, each holding the name of what was drawn there last ----------------------------
const PX = 512, T = 32;
let tiles, box;
const wipe = () => { tiles = Array(T * T).fill(null); box = null; };
const each = (b, f) => { const q = PX / T; for (let y = Math.round(b[1] / q); y < Math.round((b[1] + b[3]) / q); y++) for (let x = Math.round(b[0] / q); x < Math.round((b[0] + b[2]) / q); x++) f(y * T + x); };
const paint = name => { if (box) each(box, i => { tiles[i] = name; }); };
const ctx = () => {
  const c = { font: '', letterSpacing: '0px' };
  for (const k of ['save', 'restore', 'translate', 'scale', 'transform', 'strokeText', 'putImageData', 'fillRect', 'beginPath', 'moveTo', 'lineTo', 'closePath', 'fill', 'stroke', 'arc', 'rect', 'clip', 'setTransform', 'drawImage', 'bezierCurveTo', 'quadraticCurveTo'])
    c[k] = () => {};
  c.clearRect = (x, y, w, h) => { box = [x, y, w, h]; paint(w <= PX / 8 && y >= PX * 3 / 4 && x >= PX * 3 / 4 ? 'cell' : null); };
  c.measureText = t => ({ width: 48 * String(t || '').length, actualBoundingBoxAscent: 70, actualBoundingBoxDescent: 20 });
  c.fillText = t => paint('text ' + t);
  c.getImageData = (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) });
  c.createLinearGradient = c.createRadialGradient = () => ({ addColorStop() {} });
  return c;
};
global.window = { GFX: { budget: () => ({ aeroAtlas: PX }) }, dispatchEvent() {} };
global.FontFace = class { load() { return new Promise(() => {}); } };   // (no face ever arrives: the stand-in draws)
global.document = { createElement: () => ({ width: 0, height: 0, getContext() { return this._c || (this._c = ctx()); } }), fonts: { add() {} } };
const THREE = require(path.join(ROOT, 'vendor', 'three.min.js'));
function load(src) {
  delete window.AEROSKIN;
  const m = new Module(FILE, module); m.filename = FILE; m.paths = module.paths;
  m._compile(src + '\nmodule.exports.aeroAtlasRepaint = aeroAtlasRepaint;\n', FILE);   // (not on the page's door)
  const A = Object.assign({}, m.exports, window.AEROSKIN || {});
  for (const k of A.AERO_KIT) k.draw = (g, P, o) => paint('kit ' + o.a);   // (which layer, by its colour; the patterns are GATE SKINMAT's)
  return A;
}
const hex = v => '#' + (v >>> 0).toString(16).padStart(6, '0');

function run(S, quick) {
  const bad = []; let n = 0;
  const ok = (c, m, x) => { n++; if (!c) bad.push(m + (x != null ? ' - ' + x : '')); else if (VERBOSE && !quick) console.log('  ok   ' + m); return c; };
  wipe();
  const A = load(S.skin), N = A.AERO_ATLAS_N, KL = A.AERO_KIT_LAYERS;
  const D = o => A.aeroDecalMerge({ finish: { decals: o } });
  const conf = (layers, texts, shd, vny) => { const o = {};
    layers.forEach(i => { o['m' + i + 'On'] = 1; o['m' + i + 'A'] = 0x100000 + i; }); texts.forEach(i => { o['t' + i + 'On'] = 1; o['t' + i + 'Txt'] = 'LINE ' + i; });
    if (shd) o.regShd = 1; vny.forEach(i => { o['vn' + i + 'On'] = 1; }); return o; };
  const upto = k => Array.from({ length: k }, (_, i) => i + 1);

  // 1 the numbers
  ok(A.AERO_MAXD === 22 && /#define AERO_MAXD 22\n/.test(S.skin), '1 twenty-two slots, the module and the shader agree', A.AERO_MAXD);
  ok(KL === 10 && A.AERO_TXT_OFFER === 4 && A.AERO_VINYL_OFFER === 2 && A.AERO_TXT_N === 6 && A.AERO_VINYL_N === 4, '1 ten layers, four texts and two stickers offered; six and four still read');
  ok(KL + A.AERO_TXT_OFFER + A.AERO_VINYL_OFFER + 4 + 2 === A.AERO_MAXD, '1 the offer, the four fixed markings and the shadow\'s two are the slots there are');
  { const u = S.skin.match(/uniform vec4 uDec\w+\[AERO_MAXD\]/g) || []; ok(u.length === 3 && !/uniform \w+ uDec[A-Z]\w*\[(?!AERO_MAXD)/.test(S.skin), '1 a slot is three vec4', u.length); }

  // 2 + 3 the places
  let old = '', hole = '', over = '', clash = '', cutBad = '', combos = 0;
  for (let mask = 0; mask < (1 << KL); mask++) {
    const ls = upto(KL).filter(i => mask >> (i - 1) & 1);
    for (let t = 0; t <= 6; t++) for (const shd of [0, 1]) for (const v of [0, 1]) {
      if (quick && (mask * 7 + t * 3 + shd + v) % 11) continue;
      combos++;
      const d = Object.assign({}, conf(ls, upto(t), shd, v ? [1] : [])), P = A.aeroKitPlaces(d);
      const tag = ls.join('.') + ' t' + t + ' s' + shd + ' v' + v;
      if (P.length !== ls.length || P.some(p => !p)) { hole = hole || tag; continue; }
      if (mask < 32 && P.map(p => p.page + ':' + p.cell).join() !== ls.map(i => [3, 4, 5, 1, 2][i - 1] + ':-1').join()) old = old || tag;
      const taken = new Set([0, 6, 7].concat(upto(t).map(i => A.AERO_TXT_PAGES[i - 1]), shd ? [14] : [], v ? [15] : []));
      const seen = new Set();
      for (const p of P) {
        if (taken.has(p.page) || p.page < 0 || p.page >= N * N) clash = clash || tag + ' page ' + p.page;
        for (const c of p.cell < 0 ? [0, 1, 2, 3] : [p.cell]) { const k = p.page + '.' + c; if (seen.has(k)) over = over || tag + ' ' + k; seen.add(k); }
      }
      const free = N * N - taken.size, cut = P.some(p => p.cell >= 0);
      if (cut !== (ls.length > free)) cutBad = cutBad || tag + ' free ' + free;
    }
  }
  ok(!old, '2 layers 1-5 alone keep their own pages', old);
  ok(!hole, '3 every layer that is on has a place (' + combos + ' combinations)', hole);
  ok(!over, '3 no two layers share a part of the atlas', over);
  ok(!clash, '3 no layer is on a page another marking uses', clash);
  ok(!cutBad, '3 a page is cut in four only when the pages run out', cutBad);
  for (const p of [0, 5, 15]) { ok(A.aeroKitRect(p, -1).join() === A.aeroPageRect(p).join(), '3 a whole page\'s rect is the page\'s own (' + p + ')');
    const cs = [0, 1, 2, 3].map(c => A.aeroKitRect(p, c)), R = A.aeroPageRect(p);
    ok(cs.every(r => r[2] === R[2] / 2 && r[3] === R[3] / 2 && r[0] >= R[0] && r[1] >= R[1] && r[0] + r[2] <= R[0] + R[2] && r[1] + r[3] <= R[1] + R[3]) && new Set(cs.map(String)).size === 4, '3 four cells in page ' + p); }

  // 4 nothing dropped
  const extra = () => [{ page: 6, sL: 0, sC: 0, w: 0.4, h: 0.1 }, { page: 7, sL: 0, sC: 0, w: 0.2, h: 0.2 }];
  const full = o => { window.AERO_EXTRA_DECALS = extra; const r = A.aeroDecalsFor(THREE, D(Object.assign({ wregOn: 1 }, o)), { reg: 'F-FULL', trim: 0 }); window.AERO_EXTRA_DECALS = null; return r; };
  const offer = full(conf(upto(10), upto(4), 1, [1, 2])), was = full(conf(upto(5), upto(6), 1, [1, 2, 3, 4]));
  ok(offer.list.length === 22 && offer.dropped === 0, '4 the panel\'s whole offer fits', offer.list.length + ' dropped ' + offer.dropped);
  ok(was.list.length === 21 && was.dropped === 0, '4 the fullest build of before fits whole', was.list.length + ' dropped ' + was.dropped);
  ok(was.list.slice(0, 5).map(d => d.page).join() === '3,4,5,1,2' && was.list.slice(0, 5).every(d => !d.rect), '4 ...with its five layers on their own pages');

  // 5 the packing
  let pk = '';
  for (let b = 0; b < 2048; b++) for (const metal of [0, 0.37, 1]) {
    const w = { body: b & 1, wing: b >> 1 & 1, tail: b >> 2 & 1, stab: b >> 3 & 1, mode: b >> 4 & 3, noMirror: b >> 6 & 1, sdf: b >> 7 & 3, one: b >> 9 & 3, metal };
    const q = A.aeroDecUnpack(Math.fround(A.aeroDecPack(w)));
    for (const k of Object.keys(w)) if (Math.abs(q[k] - w[k]) > (k === 'metal' ? 1.3e-4 : 0)) pk = pk || b + ' ' + k + ' ' + q[k];
  }
  ok(!pk, '5 a slot\'s switches and its metal survive the packing in a 32-bit float', pk);

  // 6 the parked copy
  { const at = S.parked.indexOf('function usedPages('), end = S.parked.indexOf('\n  }', at);
    const used = eval('(' + S.parked.slice(at, end + 4) + ')');
    A.aeroSetDecals(THREE, offer.list);
    const got = used(A, A.aeroSharedU(THREE)), want = [...new Set(offer.list.map(d => d.page))].sort((a, b) => a - b);
    ok(got.join() === want.join(), '6 a parked copy takes every page the cells are on', got + ' vs ' + want); }

  // 7 a page changes hands
  let wrong = '', seed = 7; const rnd = k => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 16) % k; };
  const on = { m: new Set([1, 2]), t: new Set(), v: new Set(), s: 0 };
  const flip = (s, i) => (s.has(i) ? s.delete(i) : s.add(i));
  const look = (r, o, when) => { r.list.forEach((d, j) => { if (wrong || d.page === 6 || d.page === 7) return;
    const R = d.rect || A.aeroPageRect(d.page), b = [R[0] * PX, (1 - R[1] - R[3]) * PX, R[2] * PX, R[3] * PX];
    const want = d.page === 0 || (d.page === 14 && d.sdf) ? 'text N7' : d.sdf === 2 ? 'cell' : d.sdf ? 'text LINE ' + (d.page - 7) : 'kit ' + hex(0x100000 + o[j]);
    each(b, i => { if (tiles[i] !== want) wrong = wrong || when + ': page ' + d.page + ' holds ' + tiles[i] + ', not ' + want; }); }); };
  // (by name first, the walk does not always get there: a sticker, then layers on its page, then the same sticker again)
  for (const [k, ls, v] of [['a sticker', [1], [1, 2]], ['layers on its page', upto(10), []], ['the sticker back', [1], [1, 2]]])
    look(A.aeroDecalsFor(THREE, D(conf(ls, [], 0, v)), { reg: 'N7', trim: 0 }), ls, k);
  for (let step = 0; step < (quick ? 120 : 400) && !wrong; step++) {
    const w = rnd(10);
    if (w < 5) flip(on.m, 1 + rnd(10)); else if (w < 7) flip(on.t, 1 + rnd(6)); else if (w < 8) on.s = 1 - on.s; else flip(on.v, 1 + rnd(4));
    if (step % 40 === 39) for (let i = 1; i <= 10; i++) on.m.add(i);
    const ls = [...on.m].sort((a, b) => a - b), r = A.aeroDecalsFor(THREE, D(conf(ls, [...on.t], on.s, [...on.v])), { reg: 'N7', trim: 0 });
    look(r, ls, 'step ' + step);
    if (step % 25 === 24 && !wrong) { wipe(); A.aeroAtlasRepaint(); look(r, ls, 'repaint at step ' + step); }
  }
  ok(!wrong, '7 every marking\'s part of the atlas holds its own paint, through every change of hands', wrong);

  // 8 the panel
  // (run, not read: the panel's own offer lines, then the editor's own pass over a Finish group, which writes every row's
  // display last - on the card, 20 Dec, it was showing the rows the panel had just put away)
  const cut = (t, a, b) => { const i = t.indexOf(a), j = i < 0 ? -1 : t.indexOf(b, i); return j < 0 ? '' : t.slice(i, j); };
  const put = cut(S.ui, 'const offered = (det, yes) =>', '\n'), tx = cut(S.ui, 'const offer = () => offered(det, ti', '\n'), vn = cut(S.ui, 'const offer = () => offered(det, li', '\n');
  const pass = cut(cut(S.ed, '  function applyVis() {', '\n  }\n'), '      if (g.finish) {', '\n      }\n');
  if (ok(put && tx && vn && pass && (S.ui.match(/offer\(\); DEC_RELOAD\.push\(offer\);/g) || []).length === 2, '8 the panel\'s two offers and the editor\'s pass are where they were')) {
    const el = () => ({ dataset: {}, style: { display: '' } });
    const seen = (DEC, shut, again) => { // the rows shown for a build: text 1-6, sticker 1-4; again: the build before it, in the same rows
      const E = { t: upto(6).map(el), v: upto(4).map(el) }, g = { finish: true, part: {}, els: E.t.concat(E.v), head: { classList: { toggle() {} } } }; let count = null, end = null;
      for (const D of again ? [again, DEC] : [DEC]) {
        E.t.forEach((det, k) => new Function('det', 'ti', 'q', 'A', 'DEC', put + '\n' + tx + '\noffer();')(det, k + 1, 't' + (k + 1), A, D));
        E.v.forEach((det, k) => new Function('det', 'li', 'q', 'A', 'DEC', put + '\n' + vn + '\noffer();')(det, k + 1, 'vn' + (k + 1), A, D));
        new Function('g', 'ex', 'partOk', 'underShut', 'guideOnly', 'secShutFinish', 'secPaint', 'endsWith', 'for (const _ of [0]) {' + pass + '\n}}')(g, false, true, false, null, () => shut, (h, s, n) => { count = n; }, (h, e) => { end = g.els.indexOf(e); });
      }
      return [E.t, E.v].map(L => L.map((e, k) => e.style.display === 'none' ? '' : k + 1).join('')).join('/') + ' ' + count + ' ' + end; };
    const is = (got, want, m) => ok(got === want, '8 ' + m, got + ', not ' + want);
    is(seen({}, false), '1234/12 6 7', 'a build without text 5-6 and sticker 3-4: four texts and two stickers on the panel, after the editor\'s pass');
    is(seen({ t5On: 1, t5Txt: 'X', vn4On: 1 }, false), '12345/124 8 9', 'a build that wears text 5 and sticker 4 has their rows');
    is(seen({ t6Txt: 'KEPT' }, false), '12346/12 7 7', 'a text written and switched off keeps its rows');
    is(seen({ t5On: 1, t5Txt: 'X', vn4On: 1 }, false, {}), '12345/124 8 9', 'loaded after a build without them, they come back');
    is(seen({}, true), '/ 6 -1', 'a folded section shows no row');
  }
  ok(/for \(let li = 1; li <= A\.AERO_KIT_LAYERS; li\+\+\)/.test(S.ui), '8 the panel builds every layer\'s rows from the count');
  return { bad, n };
}

const M = run(SRC, false);
for (const b of M.bad) console.log('  FAIL ' + b);
let fails = M.bad.length;
// 9 the mutants
const rep = (a, b) => s => { if (s.split(a).length < 2) throw new Error('mutant not in the source: ' + a); return s.replace(a, () => b); };
const MUT = [
  ['the shader left at 15', { skin: rep('#define AERO_MAXD 22\n', '#define AERO_MAXD 15\n') }],
  ['a page taken without dropping the text\'s memory', { skin: rep('  delete AERO_TEXT_SIG[page];\n  for (const k of [page, page +', '  for (const k of [page, page +') }],
  ['a page taken without dropping the layers\' memory', { skin: rep("{ delete AERO_PAGE_LAST[k]; delete AERO_KIT_SIG[k]; }", '{ delete AERO_PAGE_LAST[k]; }') }],
  ['a lost canvas repainted from an old owner', { skin: rep("{ delete AERO_PAGE_LAST[k]; delete AERO_KIT_SIG[k]; }", '{ delete AERO_KIT_SIG[k]; }') }],
  ['the sticker cells\' memory kept', { skin: rep('{ delete AERO_VINYL_LAST[k]; delete AERO_VINYL_SIG[k]; }', '{}') }],
  ['a layer on the shadow\'s page', { skin: rep('  if (+D.regShd) used.add(AERO_REG_SHADOW_PAGE);\n', '') }],
  ['a layer on a text\'s page', { skin: rep('used.add(AERO_TXT_PAGES[i - 1]);', ';') }],
  ['cells without their own rect', { skin: rep('...(cell >= 0 ? { rect: aeroKitRect(page, cell) } : null),', '') }],
  ['the last pages not cut', { skin: rep('const cut = Math.max(0, Math.ceil((on.length - pool.length) / 3))', 'const cut = 0') }],
  ['the metal carrying into the switches', { skin: rep('q.one << 9) + q.metal * 0.5', 'q.one << 9) + q.metal') }],
  ['text 5 hidden on a build that wears it', { ui: rep("ti <= (A.AERO_TXT_OFFER || 6) || DEC[q + 'On'] || String(DEC[q + 'Txt'] || '').trim()", 'ti <= (A.AERO_TXT_OFFER || 6)') }],
  ['the editor showing what the panel put away', { ed: rep("w = off ? 'none' : want", 'w = want') }],
  ['a row put away for good', { ui: rep('delete det.dataset.off; else', '; else') }],
];
for (const [name, m] of MUT) {
  let r; try { r = run(Object.assign({}, SRC, ...Object.keys(m).map(k => ({ [k]: m[k](SRC[k]) }))), true); } catch (e) { r = { bad: [/mutant not in/.test(e.message) ? '' : 'threw ' + e.message] }; if (!r.bad[0]) r.bad = []; }
  if (!r.bad.length) { fails++; console.log('  FAIL 9 the mutant passed: ' + name); } else if (VERBOSE) console.log('  ok   9 caught: ' + name + ' (' + r.bad[0].slice(0, 110) + ')');
}
console.log('livery 10: ' + M.n + ' checks and ' + MUT.length + ' mutants, ' + fails + ' failed');
console.log('GATE LIVERY10: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);
