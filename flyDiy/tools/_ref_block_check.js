#!/usr/bin/env node
// GATE REFBLOCK — ONE REFERENCE, ONE PROJECTION (REF-WIZARD, WS-101; src/viewer/ref_block.js).
//
//   node tools/_ref_block_check.js            -> "GATE REFBLOCK: PASS|FAIL"
//   node tools/_ref_block_check.js --selftest -> negative verification
//
// The user (28 Nov): "Blueprints loaded from new plane from ref, or loaded via the reference section should be the same
// thing." They are one object - a build's `ref` block - and two editors write it: the blueprint desk (blueprint.js:
// a cut of the sheet, turned, mirrored, registered by its extent, at the sheet's scale x the view's size) and the
// drafting table (dt_core.js: the sheet pixel of the origin, pixels a metre, a turn, a mirror). ref_block.js turns one
// into the other; the garage's blueprint view, table.js and quickshot then read ONE projection. A wrong conversion puts
// every outline a few centimetres off the drawing and nobody can tell why, so every check here is a number:
//
//   TABLE -> DESK -> TABLE   the PC-6's registration (and turned, stretched and mirrored copies of it) seeded into a
//                            desk and read back maps every sheet pixel to the same metres (1e-9 m)
//   DESK -> TABLE            desk views at any turn, either mirror, a size, a nudge: the table's map of each view sends
//                            sheet pixels where the desk's own arithmetic does (1e-9 m)
//   THE DESK'S FIXTURE       GATE BLUEPRINT's synthetic Cub: the side view's nose is the table's origin, its length the
//                            desk's own layout length; the front view's hub at the side view's height over the ground
//   THE NUDGE                bvX / bvY move the drawing by exactly that many metres
//   FIGURES                  the form's parse (numbers, a decimal comma, ranges, words, empty = absent), set and clear,
//                            an alias answering (the PC-6's basic operating mass for its empty mass), partial blocks
//   THE ROOT FRAME           dt_build.collect read in a group's frame (the game's mount, pitched and parked in the
//                            shed) gives the triangles collect gives with the group at rest
//   THE GUIDE'S SUBSETS      (REF-WIZARD 4) every row key ref_wizard.js shows on a step is a row of the part table
//                            (tools/_cage_parts.js), every figure it asks is one of the form's, and the panel's own
//                            visibility pass is the one that cuts the column (editor.js EDITOR_GUIDE, applyVis)
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const R = require(path.join(ROOT, 'src', 'viewer', 'ref_block.js'));
const B = require(path.join(ROOT, 'src', 'viewer', 'blueprint.js'));
const C = require(path.join(ROOT, 'tools', 'drafting', 'dt_core.js'));
const DB = require(path.join(ROOT, 'tools', 'drafting', 'dt_build.js'));
const PC6 = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'drafting', 'refs', 'pc6.json'), 'utf8'));
const FIX = JSON.parse(fs.readFileSync(path.join(__dirname, '_blueprint_fixture.json'), 'utf8')).state;
const clone = o => JSON.parse(JSON.stringify(o));

function run(api, report) {
  const ok = (c, m) => report(!!c, m);
  const TOL = 1e-9;
  // ---- TABLE -> DESK -> TABLE ----
  let worst = 0, n = 0;
  const variants = [
    ['as fitted', v => v],
    ['tilted 4.8 deg', v => Object.assign(v, { rot: (v.rot || 0) + 4.8 })],
    ['stretched 3 % down the sheet', v => Object.assign(v, { ky: v.k * 1.03 })],
    ['mirrored', v => Object.assign(v, { flip: !v.flip })],
    ['turned a quarter more', v => Object.assign(v, { rot: (v.rot || 0) + 90 })],
  ];
  for (const [name, f] of variants) {
    const views = {};
    for (const k of ['side', 'top', 'front']) views[k] = f(clone(PC6.views[k]));
    const desk = api.viewsToDesk(views, { w: 1280, h: 1644, name: 'pc6' }, B, C);
    const back = api.deskToViews(desk, B, C);
    let w = 0;
    for (const k of ['side', 'top', 'front']) {
      if (!back[k]) { w = Infinity; continue; }
      for (const p of [[40, 60], [500, 300], [900, 1200], [1250, 1600]]) {
        const a = C.fromPx(views[k], p[0], p[1]), b = C.fromPx(back[k], p[0], p[1]);
        w = Math.max(w, Math.hypot(a[0] - b[0], a[1] - b[1])); n++;
      }
    }
    ok(w < TOL, `table -> desk -> table, the PC-6 ${name}: every pixel at the same metres (worst ${w.toExponential(1)} m)`);
    worst = Math.max(worst, w);
  }
  // ---- DESK -> TABLE, any desk view ----
  let wd = 0, m = 0;
  for (const rot of [0, 17.5, -49.5, 90, 133, 180]) for (const fh of [false, true]) for (const fv of [false, true]) {
    for (const kind of ['side', 'top', 'front']) {
      const desk = { scale: { a: [10, 10], b: [410, 10], len: 4, unit: 'm' }, views: [
        { id: 1, kind: 'side', pts: [[50, 40], [900, 40], [900, 400], [50, 400]], rot: 3, flipH: false, flipV: false,
          ext: [12, 20, 700, 300], size: 1, ground: { a: [100, 380], b: [700, 360] } },
        { id: 2, kind, pts: [[100, 500], [700, 520], [690, 1100], [90, 1080]], rot, flipH: fh, flipV: fv,
          ext: [30, 40, 400, 380], size: 1.07, bvX: 0.13, bvY: -0.21 }].filter((v, i) => i === 0 || kind !== 'side') };
      const T = api.deskToViews(desk, B, C);
      for (const v of desk.views) for (const p of [[300, 250], [600, 700], [150, 1000]]) {
        const a = api.deskMetres(desk, v, p, B), b = C.fromPx(T[v.kind], p[0], p[1]);
        wd = Math.max(wd, Math.hypot(a[0] - b[0], a[1] - b[1])); m++;
      }
    }
  }
  ok(wd < TOL, `desk -> table: ${m} sheet pixels over every turn and mirror map where the desk maps them (worst ${wd.toExponential(1)} m)`);
  // THE DRAWING'S OWN BOX: a view cut tilted on the sheet (the library's Chinook plan, -49.5 deg) shows its paper as a
  // STRAIGHT box in its own metres (A0 28 Nov: it stood as a diamond, the crop's rectangle turned)
  {
    let worst = 0;
    for (const rot of [-49.496, 17.5, 90, 133]) {
      const desk = { scale: { a: [0, 0], b: [100, 0], len: 1, unit: 'm' }, views: [{ id: 1, kind: 'top',
        pts: [[100, 100], [700, 100], [700, 600], [100, 600]], rot, flipH: false, flipV: false, ext: [40, 30, 380, 300], size: 1 }] };
      const T = api.deskToViews(desk, B, C).top;
      if (!T || !T.clip) { worst = Infinity; break; }
      const q = T.clip.map(p => C.fromPx(T, p[0], p[1]));
      worst = Math.max(worst, Math.abs(q[0][1] - q[1][1]), Math.abs(q[2][1] - q[3][1]), Math.abs(q[1][0] - q[2][0]), Math.abs(q[3][0] - q[0][0]));
    }
    ok(worst < 0.01, `a view's paper is its extent, straight in its own metres at any cut angle (worst ${worst === Infinity ? 'no clip' : (worst * 1000).toFixed(2) + ' mm'})`);
  }
  // ---- THE DESK'S FIXTURE ----
  const L = B.bpLayout(FIX), FT = api.deskToViews(FIX, B, C);
  ok(FT.side && FT.top && FT.front, 'the fixture\'s three views each have a table projection');
  if (FT.side) {
    const side = FIX.views.find(v => v.kind === 'side'), d = B.bpDims(side), e = B.bpExt(side, d);
    const nose = C.fromPx(FT.side, ...B.bpFromOriented(side, [e[0], (e[1] + e[3]) / 2], d));
    const tail = C.fromPx(FT.side, ...B.bpFromOriented(side, [e[2], (e[1] + e[3]) / 2], d));
    ok(Math.hypot(nose[0], nose[1]) < 1e-9, `the side view's origin is its nose, mid-height (${nose.map(x => x.toExponential(1))})`);
    ok(Math.abs(tail[0] - L.len) < 1e-9, `the side view's tail is the desk's own length aft (${tail[0].toFixed(4)} vs ${L.len.toFixed(4)} m)`);
  }
  if (FT.front && FT.side) {
    // the hub stands at the side origin's height over the ground, both read on their own ground lines
    const side = FIX.views.find(v => v.kind === 'side'), front = FIX.views.find(v => v.kind === 'front');
    const gS = side.ground ? Math.min(C.fromPx(FT.side, ...side.ground.a)[1], C.fromPx(FT.side, ...side.ground.b)[1]) : null;
    const fd = B.bpDims(front), gv = front.ground && front.ground.a ? (front.ground.b
      ? (B.bpToOriented(front, front.ground.a, fd)[1] + B.bpToOriented(front, front.ground.b, fd)[1]) / 2
      : B.bpToOriented(front, front.ground.a, fd)[1]) : B.bpExt(front, fd)[3];
    const sd = B.bpDims(side), sgv = (B.bpToOriented(side, side.ground.a, sd)[1] + B.bpToOriented(side, side.ground.b, sd)[1]) / 2;
    const hS = -C.fromPx(FT.side, ...B.bpFromOriented(side, [B.bpExt(side, sd)[0], sgv], sd))[1];
    const hF = -C.fromPx(FT.front, ...B.bpFromOriented(front, [(B.bpExt(front, fd)[0] + B.bpExt(front, fd)[2]) / 2, gv], fd))[1];
    ok(gS != null && Math.abs(hS - hF) < 1e-9, `the front view's hub stands as high over its ground as the side view's origin (${hF.toFixed(4)} vs ${hS.toFixed(4)} m)`);
  }
  // ---- THE NUDGE ----
  {
    const desk = clone(FIX), side = desk.views.find(v => v.kind === 'side');
    const a = C.fromPx(api.deskToViews(desk, B, C).side, 1000, 900);
    side.bvX = 0.037; side.bvY = -0.052;
    const b = C.fromPx(api.deskToViews(desk, B, C).side, 1000, 900);
    ok(Math.abs(b[0] - a[0] - 0.037) < 1e-9 && Math.abs(b[1] - a[1] + 0.052) < 1e-9,
      `the nudge moves the drawing by its metres (${(b[0] - a[0]).toFixed(6)}, ${(b[1] - a[1]).toFixed(6)})`);
  }
  // ---- FIGURES ----
  ok(api.parseFig('15.87') === 15.87 && api.parseFig('10,97') === 10.97 && api.parseFig('') === null && api.parseFig('  ') === null,
    'a figure typed: a number, a decimal comma, nothing');
  const rg = api.parseFig('2.51 - 2.57');
  ok(Array.isArray(rg) && rg[0] === 2.51 && rg[1] === 2.57 && api.figNum({ v: rg }) === 2.54, 'a range, and its middle');
  ok(api.parseFig('3608-3722 mm at 2800 kg') === '3608-3722 mm at 2800 kg', 'words are kept as typed');
  const blk = { figures: {} };
  api.setFig(blk, 'geometry.span', 10.7, null);
  ok(blk.figures['geometry.span'].unit === 'm' && blk.figures['geometry.span'].src === 'user', 'a new figure takes the form\'s unit and says who typed it');
  api.setFig(blk, 'geometry.span', null);
  ok(!('geometry.span' in blk.figures), 'an emptied box takes the figure away (partial, never a guess)');
  ok(api.figOf(PC6, 'specs.empty') === PC6.figures['specs.basicOperating'], 'the PC-6\'s basic operating mass answers for its empty mass');
  const shp = clone(PC6); api.setFig(shp, 'specs.power', 560, null);
  ok(shp.figures['specs.power'].unit === 'shp' && shp.figures['specs.power'].src === PC6.figures['specs.power'].src,
    'an edited figure keeps its own unit and source');
  // ---- THE PLAQUE'S COMPARISON (REF-WIZARD 2) ----
  if (api.compare) {
    const rows = api.compare(PC6, { span: 15.87, len: 11.45, hgt: 3.2, Sw: 30.15, empty: 1100, Vs: 107 / 3.6, VCruise: 232 / 3.6 * 1.2, climbRate: 5.13 });
    const by = k => rows.find(r => r.key === k);
    ok(by('geometry.span') && by('geometry.span').d === 0 && by('geometry.span').cls === 'ok', 'the plaque: a figure matched is a match');
    ok(by('geometry.length') && Math.abs(by('geometry.length').d - (11.45 - 10.9) / 10.9) < 1e-12 && by('geometry.length').cls === 'bad',
      'the plaque: 5 % long is red on a length (2 % plain, 5 % amber)');
    ok(by('specs.empty') && by('specs.empty').lo === 1250, 'the plaque: the empty mass read off its alias (the basic operating mass)');
    ok(!rows.some(r => r.key === 'geometry.chord'), 'the plaque: a figure the comparison has no number for is left out');
    const ft = { figures: { 'geometry.span': { v: 36, unit: 'ft' }, 'perf.Vs1': { v: [45, 48], unit: 'kt' }, 'geometry.length': { v: 'about 7 m' } } };
    const r2 = api.compare(ft, { span: 36 * 0.3048, len: 7, Vs: 46 * 1.852 / 3.6 });
    ok(r2.length === 2 && Math.abs(r2[0].d) < 1e-12 && r2[1].d === 0, 'the plaque: feet and knots converted, a range matched inside, words never compared');
    ok(api.compare({ figures: { 'geometry.span': { v: 10, unit: 'parsec' } } }, { span: 10 }).length === 0, 'the plaque: an unknown unit is left out, never guessed');
    ok(api.compare(null, { span: 1 }).length === 0 && api.compare({}, {}).length === 0, 'the plaque: no reference, no rows');
  }
  // ---- THE ROOT FRAME (dt_build.collect) ----
  {
    const THREE = require(path.join(ROOT, 'vendor', 'three.min.js'));
    const mk = () => {
      const g = new THREE.Group(), L1 = new THREE.Group(); L1.name = 'cageLayer:wing';
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(4, 0.1, 1)); mesh.position.set(0.3, 0.8, -0.5); L1.add(mesh);
      const L2 = new THREE.Group(); L2.name = 'cageLayer:eng';
      const e = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.6).rotateX(Math.PI / 2)); e.position.set(0, 0.1, 1.6); L2.add(e);
      g.add(L1); g.add(L2); return g;
    };
    const sh = { V: [[0, 0, 0], [0.2, 0, 1], [0, 0.3, 0.5]], F: [{ v: [0, 1, 2], m: 'body' }] };
    const atRest = new THREE.Scene(); atRest.add(mk()); atRest.updateMatrixWorld(true);
    const parked = new THREE.Scene(), mount = mk();
    mount.position.set(3, 0.7, -2); mount.rotation.set(0.21, 0.6, 0.02); parked.add(mount); parked.updateMatrixWorld(true);
    // the sheet is in the mount's frame in the game (its mesh is the mount's child): a parked scene's sheet is the same V
    const a = DB.collect({ THREE }, atRest, sh, 1), b = DB.collect({ THREE }, mount, sh, 1, mount);
    let w = a.tris.length === b.tris.length ? 0 : Infinity;
    for (let i = 0; i < a.tris.length && w < Infinity; i++) w = Math.max(w, Math.abs(a.tris[i] - b.tris[i]));
    ok(w < 1e-5, `collect in the mount's frame reads the parked aeroplane as the one at rest (worst ${w === Infinity ? 'count differs' : w.toExponential(1)} m)`);
    // THE SLICES (the blueprint view's instant swap): the read as a job in slices of no time at all, the raster in
    // slices of triangles, the edges in bands of rows - each the same bytes as the whole
    const big = new THREE.Scene(), g2 = mk();
    for (let k = 0; k < 6; k++) { const L = new THREE.Group(); L.name = 'cageLayer:fin';
      const m2 = new THREE.Mesh(new THREE.SphereGeometry(0.3 + k * 0.05, 24, 16)); m2.position.set(k * 0.2, 0.5, -3 - k * 0.3); L.add(m2); g2.add(L); }
    big.add(g2); big.updateMatrixWorld(true);
    const whole = DB.collect({ THREE }, big, sh, 1);
    const job = DB.collectJob({ THREE }, big, sh, 1); let n = 0;
    while (!job.step(0) && n < 1e6) n++;
    const sl = job.result();
    const same = (x, y) => x.length === y.length && x.every((q, i) => q === y[i]);
    ok(n > 3 && same(Array.from(sl.tris), Array.from(whole.tris)) && same(Array.from(sl.parts), Array.from(whole.parts)) &&
      sl.frame.tipZ === whole.frame.tipZ && sl.frame.hubY === whole.frame.hubY,
      `the read in ${n + 1} slices is the whole read, byte for byte (${whole.parts.length} triangles)`);
    const Vs = { ox: 40, oy: 160, k: 37, rot: 0, flip: false }, Wd = 420, Hd = 240;
    const idW = C.raster('side', whole.tris, whole.parts, Vs, Wd, Hd);
    const id = new Uint8Array(Wd * Hd), zb = new Float32Array(Wd * Hd).fill(-1e9);
    for (let t = 0; t < whole.parts.length; t += 97) C.raster('side', whole.tris, whole.parts, Vs, Wd, Hd, 0, 0, zb, id, t, t + 97);
    ok(same(Array.from(id), Array.from(idW)), 'the raster in slices of 97 triangles is the whole raster');
    const eW = C.edges(idW, Wd, Hd), eS = new Uint8Array(Wd * Hd);
    for (let y = 0; y < Hd; y += 13) C.edges(idW, Wd, Hd, eS, y, y + 13);
    ok(same(Array.from(eS), Array.from(eW)) && eW.some(Boolean), 'the edges in bands of 13 rows are the whole edges');
  }
  return { worst, n };
}

// THE GUIDE'S SUBSETS: the lists read out of ref_wizard.js's source (the file is a page script: it is not run here)
function guideLists(src) {
  const grab = name => { const m = src.match(new RegExp('var ' + name + ' = ([\\[{][\\s\\S]*?[\\]}]);')); return m ? Function('return ' + m[1])() : null; };
  return { ROWS: grab('ROWS'), QUICK: grab('QUICK') };
}
function guideCheck(wizSrc, edSrc, ok) {
  const PT = require(path.join(ROOT, 'tools', '_cage_parts.js'));
  const L = guideLists(wizSrc), owner = {};
  for (const p of PT.CAGE_PARTS) for (const g of (p.groups || [])) for (const k of g[1]) (owner[k] = owner[k] || []).push(p.key);
  ok(L.ROWS && L.ROWS.side && L.ROWS.top && L.ROWS.front, 'the guide names its rows for the side, top and front steps');
  if (L.ROWS) for (const v of Object.keys(L.ROWS)) {
    const lost = L.ROWS[v].filter(k => !owner[k]);
    ok(!lost.length && L.ROWS[v].length > 3, `the guide's ${v} step: ${L.ROWS[v].length} rows, each a row of the part table` + (lost.length ? ` - not there: ${lost.join(', ')}` : ''));
  }
  const figs = new Set(R.FIGS.map(f => f[0]));
  ok(L.QUICK && L.QUICK.length && L.QUICK.every(k => figs.has(k)), `the guide's ${L.QUICK ? L.QUICK.length : 0} quick figures are the form's own`);
  ok(/window\.EDITOR_GUIDE\s*=/.test(edSrc) && /guideOnly \? \(partOk && !g\.expert && guideOnly\.has\(m\.k\)\)/.test(edSrc),
    'the column is cut by the panel\'s own visibility pass (editor.js applyVis reads the guide\'s set)');
}
const WIZ = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'ref_wizard.js'), 'utf8');
const EDS = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'editor.js'), 'utf8');

let fails = 0;
const report = (c, m) => { console.log((c ? '  ok   ' : '  FAIL ') + m); if (!c) fails++; };
const res = run(R, report);
guideCheck(WIZ, EDS, report);   // (the guide's lists are the PARKED wizard's, WS-551: they still hold, for the day it comes back)
// WS-551: THE WIZARD IS PARKED (the user 23 Dec: "Get rid of new from ref under the plane menu, and Park that whole
// functionality, it did not work well"): no button opens it, open() refuses, and nothing else in the page calls it
function parkCheck(wizSrc, ok) {
  const body = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'body.html'), 'utf8');
  ok(!/id="gNewRef"/.test(body), 'WS-551 parked: the plane menu has no "new from ref" button (no #gNewRef in body.html)');
  ok(/var REF_WIZARD_PARKED = true;/.test(wizSrc) && /function open\(\) \{\s*if \(REF_WIZARD_PARKED\) return false;/.test(wizSrc),
    'WS-551 parked: ref_wizard.js stays, REF_WIZARD_PARKED is true and open() refuses while it is');
  const dir = path.join(ROOT, 'src', 'viewer'), callers = [];
  const walk = d => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) walk(p); else if (/\.(js|html)$/.test(f) && f !== 'ref_wizard.js' && /REF_WIZARD\.open\(/.test(fs.readFileSync(p, 'utf8'))) callers.push(path.relative(dir, p)); } };
  walk(dir);
  ok(callers.length === 1 && callers[0] === 'garage.js', 'WS-551 parked: the only caller of REF_WIZARD.open is garage.js\'s handler on the absent #gNewRef (' + (callers.join(', ') || 'none') + ')');
}
parkCheck(WIZ, report);

if (process.argv.includes('--selftest')) {
  // the conversions broken the ways they could be: a turn's sign, a forgotten size, a nudge the wrong way
  const cases = [
    ['the desk\'s turn taken with the wrong sign', Object.assign({}, R, {
      deskToViews: (d, b, c) => { const o = R.deskToViews(d, b, c); for (const k in o) o[k].rot = -o[k].rot + 0.5; return o; } })],
    ['a view\'s size forgotten', Object.assign({}, R, {
      deskToViews: (d, b, c) => { const dd = clone(d); dd.views.forEach(v => { v.size = 1; }); return R.deskToViews(dd, b, c); } })],
    ['the nudge pushed the other way', Object.assign({}, R, {
      deskToViews: (d, b, c) => { const dd = clone(d); dd.views.forEach(v => { if (v.bvX) v.bvX = -v.bvX; if (v.bvY) v.bvY = -v.bvY; }); return R.deskToViews(dd, b, c); } })],
    ['an emptied figure kept', Object.assign({}, R, { setFig: (r, k, v, u) => (v == null ? r : R.setFig(r, k, v, u)) })],
  ];
  let bad = 0;
  // the guide's lists: a row renamed in the part table (the step loses it unseen), a figure the form does not have
  for (const [name, src, ed] of [
    ['a guide row the part table does not have', WIZ.replace("'boomLen'", "'boomLength'"), EDS],
    ['a quick figure the form does not have', WIZ.replace("'specs.mtow'", "'specs.mtowKg'"), EDS],
    ['the column cut somewhere else than applyVis', WIZ, EDS.replace('guideOnly ? (partOk && !g.expert && guideOnly.has(m.k))', 'false ? 0')]]) {
    let red = 0;
    try { guideCheck(src, ed, c => { if (!c) red++; }); } catch (e) { red++; }
    console.log(`  selftest ${red ? 'caught ' : 'MISSED '} ${name}${red ? ` (${red} red)` : ''}`);
    if (!red) bad++;
  }
  for (const [name, api] of cases) {
    let red = 0;
    try { run(api, c => { if (!c) red++; }); } catch (e) { red++; }
    console.log(`  selftest ${red ? 'caught ' : 'MISSED '} ${name}${red ? ` (${red} red)` : ''}`);
    if (!red) bad++;
  }
  report(bad === 0, `${bad} sabotage(s) passed unseen`);
}
console.log(`  ${res.n} table pixels round-tripped, worst ${res.worst.toExponential(1)} m`);
console.log(fails ? 'GATE REFBLOCK: FAIL' : 'GATE REFBLOCK: PASS');
process.exit(fails ? 1 : 0);
