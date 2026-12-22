#!/usr/bin/env node
// GATE STICKERFIT - WS-071 (the user, 30 Nov, on the certification stickers: "on all planes as far as I know, but you can
// check on the Chinook ... the leftmost one ... is clipped"; measured: the six-cell strip, 0.87 m, hung on the fin's
// 0.81 m chord, its first cell half past the leading edge; the Cessna's fin measured 6 mm wide). Node, the garage's own
// layers built headless (tools/_scene_headless.js, the quickshot door: every material tagged with its surface class and
// whether it takes a marking), stickers.js's own landmarks and fit:
//   FIT     on every bundled card (the plane list's player classes with a file), with 1 to every cell that can be
//           worn (STICKER_ORDER, + the master in the row while STICKER_MASTER_ON - the user 6 Dec: "2 stickers only: bench
//           check and test flight", so 1-2 today; it was 1-7, six tests + the master), every cell of the block lies on the fin's faces that take the
//           marking - 13 points of each roundel (its centre and twelve round its rim, at 0.95 of the radius), each where
//           the FRONT face seen from the strip's side (+x) is a tail-class face that takes markings - not the rudder, the
//           fuselage, a hinge in front of it - in the side projection the decal paints through
//   FULL    at the default size: the roundels keep 120 mm wherever a two- or three-row block fits (printed per card)
//   NO FIN  a card whose measured scene has no fin faces (a V tail: the Lazair's, the Risen's) puts the strip on the rear
//           fuselage (place aft), never hung off a fin that is not there (STICKERFIT 7 Dec)
//   MASTER  the master's default is the row (resolve -> { row: true }); in it, a cell's size
//   node tools/_stickerfit_check.js [--selftest] [--only <file,...>]  -> "GATE STICKERFIT: PASS|FAIL"
//   --selftest: the old strip (no fit: the measured band, all six places kept) must go red on the Chinook
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const SELF = process.argv.includes('--selftest');
const only = (() => { const i = process.argv.indexOf('--only'); return i > 0 ? process.argv[i + 1].split(',') : null; })();
const SH = require('./_scene_headless.js');
SH.context({ whole: true });
const C = SH.context({ whole: true }), W = C.ctx;
const STK_SRC = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'stickers.js'), 'utf8');
// stickers.js in its own function scope (so a mutated copy can load beside it): its resolve, landmarks and order
const loadStickers = src => vm.runInContext('(function () {\n' + src + '\n;return { stickerResolve, stickerLandmarks, stickerAvoid, STICKER_ORDER, STICKER_MASTER, STICKER_MASTER_ROW, STICKER_MASTER_ON: typeof STICKER_MASTER_ON === \'undefined\' ? true : STICKER_MASTER_ON };\n})()', W, { filename: 'stickers.js' });
const ST = loadStickers(STK_SRC);
const A = W.AEROSKIN;

const rows = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds', 'lists', 'plane_lists.json'), 'utf8')).planes;
const files = [...new Set(rows.filter(p => ['reproduction', 'story', 'original', 'wip'].includes(p.list) && p.file && fs.existsSync(path.join(ROOT, p.file))).map(p => p.file))]
  .filter(f => !only || only.some(o => f.includes(o)));
const nameOf = f => (rows.find(p => p.file === f) || {}).name || f;

const inTri = (pa, pu, t) => { const s = (ax, ay, bx, by, cx, cy) => (ax - cx) * (by - cy) - (bx - cx) * (ay - cy);
  const d1 = s(pa, pu, t[0], t[1], t[3], t[4]), d2 = s(pa, pu, t[3], t[4], t[6], t[7]), d3 = s(pa, pu, t[6], t[7], t[0], t[1]);
  return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0)); };
// the cells' centres, as stickerStripPlacements draws them (rows, a short last row centred), in the side frame
function cellsOf(R, n) {
  const out = [];
  for (let j = 0; j < n; j++) {
    const row = Math.floor(j / R.cols), col = j % R.cols, inRow = Math.min(R.cols, n - row * R.cols);
    const x = R.d / 2 + col * (R.d + R.gap) + (R.cols - inRow) * (R.d + R.gap) / 2, y = R.d / 2 + row * (R.d + R.gap);
    out.push([R.sL - R.w / 2 + x, R.sC + R.h / 2 - y]);
  }
  return out;
}
function checkCard(STK, f) {
  const doc = JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')), spec = doc.spec || doc;
  const r = SH.sceneBuild(spec, { garage: spec });
  W.CAGE_UI_SCENE = r.scene;
  const L = STK.stickerLandmarks();
  const D = A.aeroDecalMerge(spec);
  const res = { f, name: nameOf(f), bad: [], rows: [], place: null, faces: L ? L.finFaces || 0 : 0,
                span: L && isFinite(L.finTop2) ? `fin ${L.finBot2.toFixed(2)}-${L.finTop2.toFixed(2)} m up` : 'no fin span' };
  const Rm = STK.stickerResolve(D, null, 'master');
  res.masterRow = !!(Rm && Rm.row);
  // WHAT THE STRIP'S SIDE SEES at a point, from the triangles themselves (not stickers.js's raster): of every face over the
  // point in the side projection - the fin's marking faces and every other opaque face near the tail - the front one
  // (the largest x: the strip is painted on the +x side); 'fin' when it is a fin marking face
  const fin = (L && L.finTris) || [];
  let A0 = Infinity, A1 = -Infinity, Y0 = Infinity, Y1 = -Infinity;
  for (const t of fin) for (let j = 0; j < 3; j++) { A0 = Math.min(A0, t[3 * j]); A1 = Math.max(A1, t[3 * j]); Y0 = Math.min(Y0, t[3 * j + 1]); Y1 = Math.max(Y1, t[3 * j + 1]); }
  const cover = ((L && L.coverTris) || []).filter(t => Math.max(t[0], t[3], t[6]) >= A0 && Math.min(t[0], t[3], t[6]) <= A1 && Math.max(t[1], t[4], t[7]) >= Y0 && Math.min(t[1], t[4], t[7]) <= Y1);
  const xAt = (pa, pu, t) => { const den = (t[4] - t[7]) * (t[0] - t[6]) + (t[6] - t[3]) * (t[1] - t[7]); if (Math.abs(den) < 1e-14) return -Infinity;
    const w0 = ((t[4] - t[7]) * (pa - t[6]) + (t[6] - t[3]) * (pu - t[7])) / den, w1 = ((t[7] - t[1]) * (pa - t[6]) + (t[0] - t[6]) * (pu - t[7])) / den;
    return w0 * t[2] + w1 * t[5] + (1 - w0 - w1) * t[8]; };
  const front = (pa, pu) => { let best = -Infinity, who = null;
    for (const t of fin) if (inTri(pa, pu, t)) { const x = xAt(pa, pu, t); if (x > best) { best = x; who = 'fin'; } }
    for (const t of cover) if (inTri(pa, pu, t)) { const x = xAt(pa, pu, t); if (x > best + 1e-4) { best = x; who = 'other'; } }
    return who; };
  // CLEAR OF THE MARKINGS (the Chinook's registration is on its fin): the card's own fixed markings, as aeroskin lists
  // them before it asks the stickers (aeroDecalsFor with the hook off); each cell 1 cm clear of each fin marking's box
  const hook = W.AERO_EXTRA_DECALS; W.AERO_EXTRA_DECALS = null;
  let fixed = [];
  try { fixed = A.aeroDecalsFor(W.THREE, D, { reg: (spec.meta && spec.meta.reg) || spec.reg || null, trim: (spec.paint || {}).trim, base: (spec.paint || {}).base }).list; }
  catch (e) { res.bad.push('the markings: ' + (e && e.message)); }
  W.AERO_EXTRA_DECALS = hook;
  const avoid = STK.stickerAvoid(fixed);
  res.marks = avoid.length;
  const NMAX = STK.STICKER_ORDER.length + (STK.STICKER_MASTER_ON ? 1 : 0);
  for (let n = 1; n <= NMAX; n++) {
    const R = STK.stickerResolve(D, L, 'strip', n, avoid);
    if (!R) { res.bad.push(n + ' cells: no strip'); continue; }
    res.place = R.place;
    if (!res.faces && R.place !== 'aft') res.bad.push(n + ' worn: no fin faces, yet the strip is placed ' + R.place + ' (not the rear fuselage)');
    if (R.mode !== 'side') { res.rows.push(n + ':' + R.place); continue; }   // (a card that moved its strip off the fin: not this check's)
    res.rows.push(n + ':' + R.rows + 'x' + R.cols + (R.d < 0.1199 ? '@' + Math.round(R.d * 1000) + 'mm' : ''));
    cellsOf(R, n).forEach(([ca, cu], j) => {
      let miss = 0;
      for (let i = 0; i < 13; i++) {
        const a = i ? 2 * Math.PI * i / 12 : 0, rr = i ? 0.95 * R.d / 2 : 0, pa = ca + rr * Math.cos(a), pu = cu + rr * Math.sin(a);
        if (front(pa, pu) !== 'fin') miss++;
      }
      if (miss) res.bad.push(`${n} worn: cell ${j + 1} at ${ca.toFixed(3)} along, ${cu.toFixed(3)} up - ${miss} of 13 points not on a fin face seen from the strip's side`);
      for (const b of avoid) { const qx = Math.max(b[0], Math.min(ca, b[1])), qy = Math.max(b[2], Math.min(cu, b[3]));
        if (Math.hypot(ca - qx, cu - qy) < R.d / 2 + 0.01) res.bad.push(`${n} worn: cell ${j + 1} over a marking on the fin (its box ${b.map(v => v.toFixed(2)).join(' ')})`); }
    });
  }
  return res;
}

const fails = [];
let full = 0;
for (const f of files) {
  let r;
  try { r = checkCard(ST, f); } catch (e) { fails.push(f + ': threw ' + (e && e.message)); console.log('  FAIL ' + f + ': threw ' + (e && e.stack || e)); continue; }
  const ok = !r.bad.length;
  if (ok && !r.rows.some(x => /mm/.test(x))) full++;
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${r.name} (${path.basename(f)}): ${r.faces} fin faces (${r.span}), ${r.marks || 0} fin marking(s), ${r.place}; cells:rows x cols ${r.rows.join(' ')}${r.masterRow ? '' : ' - the master NOT in the row'}`);
  for (const b of r.bad.slice(0, 4)) console.log('         ' + b);
  if (!ok) fails.push(r.name + ': ' + r.bad.length + ' cell(s) off the fin');
  if (!r.masterRow) fails.push(r.name + ': the master is not in the row by default');
}
console.log(`  FIT: ${files.length} cards, ${files.length - fails.length} with every cell on the fin; FULL: ${full} at 120 mm for every count`);
const M = ST.STICKER_MASTER;
if (!(M.d === 0.12 && /^#[0-9a-f]{6}$/i.test(M.accent || ''))) fails.push('MASTER: not a cell\'s size with a coloured logo');
if (SELF) {
  // the old strip: no fit (the measured band, every place kept) - the Chinook goes red
  const old = loadStickers(STK_SRC.replace("const fit = p.land === 'fin' && L ? stickerFit(L, cells, d, gap, rowsWant, avoid) : null;", 'const fit = null;'));
  const ch = files.find(f => /chinook/.test(f)) || 'builds/chinook_2026-09-21_corrected.json';
  const r = checkCard(old, ch);
  const red = r.bad.length > 0 && STK_SRC.includes("const fit = p.land === 'fin' && L ? stickerFit(L, cells, d, gap, rowsWant, avoid) : null;");
  console.log('  selftest the old strip on the Chinook: ' + (red ? 'red (ok) - ' + r.bad[r.bad.length - 1] : 'GREEN - the check is blind'));
  if (!red) fails.push('selftest: the old strip passes');
}
for (const f of fails) console.log('  FAIL ' + f);
console.log('GATE STICKERFIT: ' + (fails.length ? 'FAIL (' + fails.length + ')' : 'PASS'));
process.exit(fails.length ? 1 : 0);
