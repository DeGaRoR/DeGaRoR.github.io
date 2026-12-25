// GATE ENGHEADS - THE FLAT ENGINES' HEADS: REAL, WITHIN THE MAKER'S ENVELOPE, AND PAINTED ON THEIR OWN (the user, 21 Dec).
//
// The user, on the Cherokee's IO-360 poking through its cowl: "And maybe these cylinder heads could be slightly
// flatter?", then "if realistic, these are the ones always sticking out", then "these are the most recognizable parts
// of the engine. Ensure a great quality model, better than now, and the ability to color individually from the finish
// section". So the air-cooled flat four-strokes draw a real head (a finned casting with a box on top) and a real rocker
// cover (a flat box with its flange and screws), sized from the sources in _eng_mesh.js COVER_REAL, inside the maker's
// width and height; and the heads are a finish row of their own (engHead, under the cylinders: absent = as before).
// Round 2 (the user): "the octagonal ones do not line up with the cylinders" - every plate on its cylinder's axis;
// the shapes are engine editor rows (coverStyle + coverW/H/D/Top/Screws, 0 = the shape's own); a Rotax plate; 13 % slimmer.
//
//   MESH (node, _eng_mesh.js on the five maker-width presets, _eng_page.js PRESETS):
//     1 the dressed width (the rocker covers' outer faces) is the maker's width, as the width fix left it (1 %);
//     2 every preset with a plate (coverStyle): its plate is its shape's box in COVER_REAL - across the bank, along the
//       crank and its depth (5 %); and the editor's plate width row moves it (coverW);
//     A every plate's centre is on ITS cylinder's axis (the barrel's centre line) within 1 mm, every cylinder, every
//       preset with a plate;
//     3 the head and its parts are there: the casting, its fins, the cover, the cover's screws, two plugs (five makers);
//     4 the cost: the plates (box + plate + screws) of one engine stay under PLATE_TRIS a cylinder (no dearer than the
//       generic cover they replace);
//   FINISH (node, the garage's layers headless, tools/_scene_headless.js, on the Cherokee):
//     5 absent: the head castings and their fins wear the colours they wore before the row (each part's own);
//     6 the cylinders set, the heads absent: the heads follow the cylinders (as before the row);
//     7 the heads set: the heads and their fins wear it, the barrels and the covers keep the cylinders';
//   SAVE (the real page in node, tools/_page_node.js):
//     8 a card with the heads' colour boots with the row in the Finish page's engine block, and the build the page
//       writes back (flydiy.wip) still carries it; booted again from that, it carries it still;
//   --selftest: the heads' row hung under the crankcase (5/6 must fail), the generic cover on every preset (2 must
//     fail), the parallel-valve plate hung at the drawing's +0.185 bore above the axis (A must fail).
//
//   node tools/_engheads_check.js [--selftest] [--no-page]   -> "GATE ENGHEADS: PASS|FAIL"
//   node tools/_engheads_check.js --page-only                -> "GATE ENGHEADS-PAGE: PASS|FAIL" (8 alone)
// heads-3 (A0, 23 Dec): the two page boots of 8 took the gate past 900 s on a 4-core cloud box, so run_gates runs it as
// two gates: ENGHEADS = 1-7, A and the selftest (--selftest --no-page, quick), ENGHEADS-PAGE = 8 alone (--page-only,
// both boots, its own time limit). Every check is kept; each half has its own GATE line.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const T = __dirname, ROOT = path.join(T, '..');
const SELF = process.argv.includes('--selftest');
const NOPAGE = process.argv.includes('--no-page');
const PAGEONLY = process.argv.includes('--page-only');   // heads-3: 8 alone (GATE ENGHEADS-PAGE)
let bad = 0;
const check = (ok, label, why) => { console.log((ok ? '  PASS ' : '  FAIL ') + label + (ok || !why ? '' : '  (' + why + ')')); if (!ok) bad++; return ok; };
const IN = 0.0254, mm = v => (v * 1000).toFixed(1);

// ---- MESH ------------------------------------------------------------------------------------------------------------
global.window = global.window || global;
window.ENG_GEN = require('./_eng_gen.js');
const EM = require('./_eng_mesh.js'); window.ENG_MESH = EM;
require('./_eng_page.js');
const EP = window.ENG_PAGE;
// the makers' widths (the width fix's table, HANDOVER "## ENGINES (width-1)"), inches
const MAKER_W = { 'lycoming O-320': 32.24, 'lycoming IO-360': 33.37, 'lycoming O-540': 33.37, 'continental IO-550': 34.04,
                  'lycoming IO-720': 34.25 };
const PLATE_TRIS = EM.PLATE_TRIS || 0;
const boxOf = (m, re) => {
  const s = new Set(); let tr = 0;
  for (const p of m.parts) if (re.test(p.name)) {
    for (let i = p.v0; i < p.v1; i++) s.add(i);
    for (let f = p.f0; f < p.f1; f++) tr += new Set(m.F[f].v).size >= 4 ? 2 : 1;
  }
  if (!s.size) return null;
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const i of s) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], m.V[i][k]); hi[k] = Math.max(hi[k], m.V[i][k]); }
  return { lo, hi, sz: [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]], tr };
};
function meshChecks(tag, over) {
  const real = EM.COVER_REAL;
  if (!check(!!real, tag + 'the sourced plate table (COVER_REAL) is exported by _eng_mesh.js')) return;
  const withPlate = Object.keys(EP.PRESETS).filter(n => +EP.PRESETS[n].coverStyle > 0);
  check(withPlate.length >= 9, tag + 'the makers\' plates are on their presets (Lycoming, Continental, Rotax)', withPlate.join(', '));
  for (const n of withPlate) {
    const pre = EP.PRESETS[n], m = EM.engMeshBuild(Object.assign({}, pre, over || {}));
    const b = m.resolved.P.bore || pre.bore, sty = Math.round(+m.resolved.P.coverStyle || 0), R = real[sty];
    // 2: cylinder 0's plate = its shape's box
    const c0 = boxOf(m, /^rocker0$/);
    if (check(!!R && !!c0, tag + n + ': 2 a sourced plate is drawn (style ' + sty + ')')) {
      const up = c0.sz[1], fa = c0.sz[2], dep = c0.sz[0], ok = (v, w) => Math.abs(v - w) <= 0.05 * w;
      check(ok(up, R.up * b) && ok(fa, R.fa * b), tag + n + ': 2 the plate is its shape\'s box across x along',
        mm(up) + ' x ' + mm(fa) + ' mm vs ' + mm(R.up * b) + ' x ' + mm(R.fa * b));
      check(ok(dep, R.depth * b), tag + n + ': 2 the plate stands its shape\'s depth', mm(dep) + ' mm vs ' + mm(R.depth * b));
    }
    // A: every plate on its cylinder's axis (across the bank and along the crank: the barrel's centre)
    let worst = -1, at = '';
    for (let i = 0; i < 16; i++) {
      const r = boxOf(m, new RegExp('^rocker' + i + '$')), br = boxOf(m, new RegExp('^barrel' + i + '$'));
      if (!r || !br) continue;
      const d = Math.max(Math.abs((r.lo[1] + r.hi[1]) - (br.lo[1] + br.hi[1])), Math.abs((r.lo[2] + r.hi[2]) - (br.lo[2] + br.hi[2]))) / 2;
      if (d > worst) { worst = d; at = 'cyl ' + i; }
    }
    check(worst >= 0 && worst <= 0.001, tag + n + ': A every plate is on its cylinder\'s axis (1 mm)', 'worst ' + (worst * 1000).toFixed(2) + ' mm, ' + at);
  }
  // 2: the editor's plate width row reaches the plate (a catalogue engine draws its preset's rows)
  if (!over) {
    const pre = EP.PRESETS['lycoming IO-360'], R = real[1], w = R.fa * 0.8;
    const m = EM.engMeshBuild(Object.assign({}, pre, { coverW: w })), c0 = boxOf(m, /^rocker0$/), b = pre.bore;
    check(!!c0 && Math.abs(c0.sz[2] - w * b) <= 0.05 * w * b, tag + 'lycoming IO-360: 2 the editor\'s plate width row moves the plate',
      c0 ? mm(c0.sz[2]) + ' mm vs ' + mm(w * b) : 'no plate');
  }
  for (const n of Object.keys(MAKER_W)) {
    const pre = EP.PRESETS[n];
    if (!check(!!pre, tag + n + ': the preset is there')) continue;
    const m = EM.engMeshBuild(Object.assign({}, pre, over || {}));
    const b = m.resolved.P.bore || pre.bore, cyl = m.resolved.P.cyl || pre.cyl || 4;
    const cov = boxOf(m, /^rocker\d+$/), head = boxOf(m, /^head\d+$/);
    // 1: the dressed width
    const W = cov ? cov.hi[0] - cov.lo[0] : 0, Wm = MAKER_W[n] * IN;
    check(Math.abs(W - Wm) <= 0.01 * Wm, tag + n + ': 1 the dressed width is the maker\'s', mm(W) + ' mm vs ' + mm(Wm));
    // 3: the parts
    const need = ['head0', 'headFins0', 'rocker0', 'rockerScrew0', 'plug0'];
    const miss = need.filter(p => !m.parts.some(q => q.name === p && q.f1 > q.f0));
    check(!miss.length, tag + n + ': 3 the head, its fins, the cover, its screws and the plugs are drawn', miss.join(', '));
    // 4: the cost
    const hd = boxOf(m, /^(rockerBox|rocker|rockerScrew)\d+$/);
    check(PLATE_TRIS > 0 && hd && hd.tr <= PLATE_TRIS * cyl, tag + n + ': 4 the plates (box + plate + screws) under ' + PLATE_TRIS + ' tris a cylinder',
      (hd ? hd.tr : 0) + ' tris for ' + cyl + ' cylinders');
  }
}
if (!PAGEONLY) meshChecks('');

// ---- FINISH ----------------------------------------------------------------------------------------------------------
const SH = require('./_scene_headless.js');
const CARD = 'builds/player/pa28_cherokee_2026-12-04.json';
const doc0 = JSON.parse(fs.readFileSync(path.join(ROOT, CARD), 'utf8'));
let C = null;
const engMats = (spec) => {
  C = C || SH.context({ whole: true });
  const r = SH.sceneBuild(spec, { garage: spec });
  const by = {};
  r.scene.traverse(o => {
    if (!o.isMesh) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      const s = m && m.userData && m.userData.sec;
      if (!s || !/^eng(Jug|Head|Cover)$/.test(s.name) || !m.color) continue;
      (by[s.name] = by[s.name] || new Set()).add(m.color.getHexString());
    }
  });
  return by;
};
const withSec = (secs) => { const d = JSON.parse(JSON.stringify(doc0)), s = d.spec || d; s.finish = s.finish || {};
  s.finish.sections = Object.assign({}, s.finish.sections || {}, secs); return s; };
const hexOf = c => (typeof c === 'number' ? c.toString(16) : String(c).replace('#', '')).padStart(6, '0').toLowerCase();
const J = 0x2b3a4c, H = 0xd8dcdf;
function finishChecks(tag) {
  const base = JSON.parse(JSON.stringify(doc0)), bs = base.spec || base;
  if (bs.finish && bs.finish.sections) { delete bs.finish.sections.engHead; delete bs.finish.sections.engJug; }
  const a = engMats(bs);
  const own = new Set([hexOf(EP.COL.emHead), hexOf(EP.COL.emHeadFin)]);
  check(!!a.engHead && [...a.engHead].every(h => own.has(h)) && a.engHead.size === own.size, tag + '5 absent: the heads and their fins wear their own colours, as before',
    'engHead ' + (a.engHead ? [...a.engHead].join(',') : 'none') + ' vs ' + [...own].join(','));
  check(hexOf(EP.COL.emHeadFin) === hexOf(EP.COL.emFin), tag + '5 absent: the head fins\' own colour is the fins\' (as they were drawn)', EP.COL.emHeadFin + ' vs ' + EP.COL.emFin);
  const b = engMats(withSec({ engJug: { tint: J } }));
  check(!!b.engHead && [...b.engHead].every(h => h === hexOf(J)), tag + '6 the cylinders set, the heads absent: the heads follow the cylinders',
    'engHead ' + (b.engHead ? [...b.engHead].join(',') : 'none'));
  const c = engMats(withSec({ engJug: { tint: J }, engHead: { tint: H } }));
  check(!!c.engHead && [...c.engHead].every(h => h === hexOf(H)), tag + '7 the heads set: the heads and their fins wear it',
    'engHead ' + (c.engHead ? [...c.engHead].join(',') : 'none'));
  check(!!c.engJug && [...c.engJug].every(h => h === hexOf(J)) && !!c.engCover && [...c.engCover].every(h => h === hexOf(J)),
    tag + '7 the heads set: the barrels and the covers keep the cylinders\'',
    'engJug ' + (c.engJug ? [...c.engJug].join(',') : 'none') + ', engCover ' + (c.engCover ? [...c.engCover].join(',') : 'none'));
}
if (!PAGEONLY) finishChecks('');

// ---- SELFTEST --------------------------------------------------------------------------------------------------------
if (SELF && !PAGEONLY) {
  const n0 = bad;
  // the heads' row under the crankcase: with the cylinders set and the heads absent, the heads no longer follow them
  const A = C.ctx.AEROSKIN, keep = A.AERO_SEC.engHead.parent;
  A.AERO_SEC.engHead.parent = 'engBlock';
  const b = engMats(withSec({ engJug: { tint: J } }));
  A.AERO_SEC.engHead.parent = keep;
  check(!(b.engHead && [...b.engHead].every(h => h === hexOf(J))), 'selftest: the heads\' row under the crankcase is caught by 6');
  // the generic cover on every preset: 2 must catch it
  let before = bad; console.log('  (selftest: the mesh checks on the generic cover, FAILs expected)');
  meshChecks('selftest generic cover: ', { coverStyle: 0 });
  let caught = bad > before; bad = before;
  check(caught, 'selftest: the generic cover is caught by 2');
  // the parallel-valve plate hung where the drawing has it (+0.185 bore above the axis): A must catch it
  before = bad; console.log('  (selftest: the parallel-valve plate off its axis, FAILs expected)');
  EM.COVER_REAL[1].off = 0.185; meshChecks('selftest off axis: ', { coverW: 0 }); delete EM.COVER_REAL[1].off;
  caught = bad > before; bad = before;
  check(caught, 'selftest: a plate off its cylinder\'s axis is caught by A');
  if (bad > n0) console.log('  (selftest above)');
}

// ---- SAVE ------------------------------------------------------------------------------------------------------------
(async () => {
  if (!NOPAGE) {
    const { openPage } = require('./_page_node.js');
    const card = withSec({ engHead: { tint: H } });
    const txt = JSON.stringify(doc0.spec ? Object.assign({}, doc0, { spec: card }) : card);
    let wip = null;
    for (const round of [1, 2]) {
      let P = null;
      try {
        P = await openPage({ quiet: true, storage: { 'flydiy.wip': round === 1 ? txt : wip }, query: 'fleet=0' });
        const W = P.win, D = W.document;
        await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
        await P.until(() => !!W.CAGE_UI && !!W.EDITOR_SET_VIEW && !!W.EDITOR_SELECT, 60000);
        await P.until(() => false, 6000);
        const PB = (W.CAGE_PARTS && W.CAGE_PARTS.partByKey) || {};
        const ek = Object.keys(PB).find(k => PB[k] && Array.isArray(PB[k].sections) && PB[k].sections.includes('engHead'));
        if (round === 1 && check(!!ek, '8 the engine part claims the heads\' section')) {
          W.EDITOR_SET_VIEW('finish'); await P.until(() => false, 400);
          W.EDITOR_SELECT(ek); await P.until(() => false, 600);
          const rows = D.getElementById('edRows');
          // the section's own row (the materials panel's, moved under the part that claims the section): it is labelled
          // by its key, so it is found by its data-sec, and it must be on screen (no hidden ancestor up to the column)
          const shown = el => { for (let e = el; e && e !== rows; e = e.parentElement) if (e.style && e.style.display === 'none') return false; return true; };
          const secs = rows ? Array.from(rows.querySelectorAll('.r[data-sec]')).filter(e => !e.classList.contains('dial')) : [];
          const hd = secs.find(e => e.dataset.sec === 'engHead');
          check(!!hd && shown(hd), '8 the Finish page\'s engine block has the heads\' own row (engHead), on screen', 'rows: ' + secs.map(e => e.dataset.sec + (shown(e) ? '' : ' (hidden)')).slice(0, 12).join(' | '));
        }
        W.CAGE_UI.build && W.CAGE_UI.build(); await P.until(() => false, 3000);
        wip = W.localStorage.getItem('flydiy.wip');
        let t = null; try { const j = JSON.parse(wip); const s = j.spec || j; t = s.finish && s.finish.sections && s.finish.sections.engHead && s.finish.sections.engHead.tint; } catch (e) {}
        check(t === H, '8 boot ' + round + ': the build the page writes back carries the heads\' colour', 'engHead tint ' + t);
      } catch (e) { check(false, '8 boot ' + round + ': the page booted', String(e && e.stack || e).split('\n').slice(0, 3).join(' / ')); }
      finally { try { P && P.close && P.close(); } catch (e) {} }
      if (!wip) break;
    }
  }
  console.log('GATE ' + (PAGEONLY ? 'ENGHEADS-PAGE' : 'ENGHEADS') + ': ' + (bad ? 'FAIL (' + bad + ')' : 'PASS'));
  process.exit(bad ? 1 : 0);
})();
