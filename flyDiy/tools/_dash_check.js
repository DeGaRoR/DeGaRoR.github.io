#!/usr/bin/env node
// GATE DASH - THE ARCH DASH (G3340, DASH-REDESIGN 2026-10-18).
//
// The user: "the whole top and front parts are OK, the sides and bottom are
// not, and being able to fit fuel tanks without collisions in there feels
// imperative." `dashStyle 1` (the arch: _cage_gen.js's dash pass) keeps the
// glareshield, the roll, the lip and the flat plate, and rebuilds the sides
// and the bottom. This judges, on the validated saved builds (the Cub, the
// Jodel, the Cessna) built with the arch opted in:
//   load      a saved build from before the switch (no dashV) takes the arch
//             once, the dash it had kept as dashWas (G3451), and its sheet is
//             the arch's byte for byte against an explicit 1; a new build (no
//             file / a birth spec) gets the arch; a dash picked after the
//             switch (dashV 1) stands
//   open      no dash face between the legs under the plate
//   edge      the cheeks' forward edge is ONE vertical line at zFront, from
//             the legs' foot to just under the glareshield
//   skin      no arch vertex further out through the skin than the box's
//             worst (or 2 mm)
//   tanks     the energy layer's own fit, the builds' REAL tanks: 0 points
//             through the arch's dash, and the box's count > 0 (the test is
//             not vacuous: the box's slanted bottom stood through them)
//   physics   the joined card flies the same mass and CG with either dash
//   spread    CROWN SPREAD (26 Dec, the user: "a slider controlling the spread, until it gets almost squarish"):
//             ABSENT - no saved build carries dashCrownS, and 0 draws today's sheet byte for byte with nothing new on
//             it; SHAPE - at a spread the ends stay at 0, the middle at the crown, no point under today's lift, the
//             shoulders filled (1: >= 85 % of the crown between u 0.1 and 0.9); GLASS - no crown point within the
//             clearance of the first face above it; SMOOTH - the top line turns <= 35 deg between segments (its wall
//             segment at each end aside). --selftest breaks each row once
// One child process per (build, style) for the energy layer: the layers keep
// module state across builds (GATE TANKMOUNT's measured trap).
//
//   node tools/_dash_check.js
'use strict';
const fs = require('fs');
const TPL = require('./_test_planes.js');   // the test planes (archetypes retired, tools only)
const path = require('path');
const crypto = require('crypto');
const { spawnSync, spawn } = require('child_process');
const T = __dirname;
const argv = process.argv.slice(2);
const BUILDS = ['cub_2026-09-20_corrected.json', 'jodel_2026-09-20_corrected.json', 'cessna172r_2026-11-08.json']
  .map(f => path.join(T, '..', 'builds', f));
// DASH-FIX (22 Nov, A0 for L40J): THE MIGRATION ROWS READ FILES SAVED BEFORE THE ROW (G3451). The refitted 172 (list:50, the
// user's final 16 Nov) is saved WITH the dash rows (dashStyle 1, dashLegs 1, dashV 1, dashWas 0): it is no longer a file from
// before the switch. Its place in the load rows is the pre-row copy of the metal 172 (B-CESS, list:40, a test copy that
// still carries none of them); list:50 stays in the GEOMETRY rows below - the official Cessna's own arch is judged there
const LOAD_BUILDS = ['cub_2026-09-20_corrected.json', 'jodel_2026-09-20_corrected.json'].map(f => path.join(T, '..', 'builds', f))
  .concat([path.join(T, 'fixtures', 'test_copies', 'cessnaMetal (1).json')]);

// ---- the child: one build, one style, the energy layer's verdict
if (argv[0] === '--tank') {
  const SH = require(path.join(T, '_scene_headless.js'));
  for (const f of ['_bay_site.js', '_vessel_gen.js', '_vessel_mesh.js', '_cage_energy.js',
                   '_cage_crew.js', '_cage_char.js', '_panel_gen.js', '_cage_panel.js']) SH.EXCLUDE.delete(f);
  const BJ = require(path.join(T, '_bake_joined.js'));
  const { C } = BJ.loadPanel();
  const W = SH.context().ctx;
  SH.stubCanvas();
  console.error = () => {};
  // TANK-FIT (the user, 3 Nov): a saved nose tank with no station of its own is now FITTED to the nose (noseAuto),
  // round whichever dash is drawn - so the box-vs-arch question below is asked of the tank the bay rule shaped (the
  // old shaping, TANK_NOSE_AUTO_ALL = false), and `auto` children ask the fitted tank of both dashes
  if (argv[3] !== 'auto') W.TANK_NOSE_AUTO_ALL = false;
  const spec = JSON.parse(JSON.stringify(SH.loadFixture(argv[1]).spec));
  spec.cage = Object.assign({}, spec.cage, { dashStyle: +argv[2], dashV: 1 });   // (G3451: the style stands)
  const def = C.buildGen(JSON.parse(JSON.stringify(spec)));
  W.CAGE_ENERGY.fromSpec(spec.energy, spec);
  SH.sceneBuild(spec, { garage: spec, resolved: () => def.spec, inGame: true });
  const rows = (W.CAGE_ENERGY.results() || []).map(r => ({ bay: r.v && r.v.bay, L: r.v && +r.v.capacity, ok: !!r.ok,
    // (TANK-FIT: the drawn clearance names the dash by depth - "N mm into the dash" - not by a point count: a
    // contact with it counts as one)
    dash: +(((r.why || []).join(' ').match(/through the dash \((\d+)/) || [])[1] || 0) ||
          (/\d+ mm (?:into|through) the dash|no room for the pads: \d+ mm to the dash/.test((r.why || []).join(' ')) ? 1 : 0) }));
  process.stdout.write(JSON.stringify(rows));
  process.exit(0);
}

const fail = [];
let checks = 0;
const check = (ok, what, info) => { checks++; if (!ok) fail.push(what + (info != null ? ' (' + info + ')' : '')); return ok; };

const SH = require(path.join(T, '_scene_headless.js'));
const BJ = require(path.join(T, '_bake_joined.js'));
const { C } = BJ.loadPanel();
const CG2 = SH.context().ctx.CAGE2;
const hashOf = M => { const h = crypto.createHash('md5');
  for (const f of M.F) h.update(f.m + ':' + f.v.map(v => M.V[v].map(x => x.toFixed(7)).join(',')).join(';') + '|');
  return h.digest('hex'); };
// (G3451: a style picked after the switch carries dashV 1, so the box stands; rawStyle is a file from before it)
const withStyle = (spec, st) => Object.assign(JSON.parse(JSON.stringify(spec)), { cage: Object.assign({}, spec.cage, { dashStyle: st, dashV: 1 }) });
const rawStyle = (spec, st) => Object.assign(JSON.parse(JSON.stringify(spec)), { cage: Object.assign({}, spec.cage, { dashStyle: st }) });

// the tank children run while the geometry is judged here
const kids = [];
for (const b of BUILDS.slice(0, 2)) for (const st of [0, 1]) for (const md of ['', 'auto']) kids.push(new Promise(res => {
  const ch = spawn(process.execPath, [__filename, '--tank', b, String(st)].concat(md ? [md] : []), { stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '', err = '';
  ch.stdout.on('data', d => { out += d; }); ch.stderr.on('data', d => { err += d; });
  ch.on('close', code => { let j = null; try { j = JSON.parse(out); } catch (e) {} res({ b: path.basename(b), st: st + md, code, j, err }); });
}));

// ---- load: the migration at the one door
check(CG2.cageFromSpec(null).dashStyle === 1, 'load: a new build (no file) gets the arch');
for (const b of LOAD_BUILDS) {
  const { spec } = SH.loadFixture(b);
  // G3451: every file saved before the switch takes the arch once, the dash it had kept as dashWas
  { const L = CG2.cageFromSpec(spec);
    check(spec.cage.dashStyle == null && L.dashStyle === 1 && L.dashWas === 0 && L.dashV === 1, 'load: ' + path.basename(b) + ' (saved before the row) takes the arch, was the box (G3451)', [L.dashStyle, L.dashWas, L.dashV]); }
  { const L = CG2.cageFromSpec(rawStyle(spec, 0));
    check(L.dashStyle === 1 && L.dashWas === 0 && L.dashLegs === 1, 'load: a file carrying the box (dashStyle 0, no dashV) takes the arch (G3451)', [L.dashStyle, L.dashWas]); }
  check(CG2.cageFromSpec(rawStyle(spec, 1)).dashStyle === 1 && CG2.cageFromSpec(rawStyle(spec, 1)).dashWas === 1, 'load: a file carrying dashStyle 1 keeps the arch');
  { const s0 = withStyle(spec, 0); s0.cage.dashV = 1; const L = CG2.cageFromSpec(s0);
    check(L.dashStyle === 0 && L.dashWas == null, 'load: a box picked after the switch (dashV 1) stands', [L.dashStyle, L.dashWas]); }
  { const L = CG2.cageFromSpec(spec), L2 = CG2.cageFromSpec({ cage: CG2.cageToSpec(L) });
    check(L2.dashStyle === 1 && L2.dashWas === 0 && L2.dashV === 1, 'load: the switch happens once - a save after it reloads the same (dashWas kept)'); }
}
{
  const birth = BJ.loadPanel().D.designBake(TPL.of(BJ.loadPanel().D).TEST_PLANES[0].sel, TPL.of(BJ.loadPanel().D).TEST_PLANES[0].over);
  check(birth.cage && birth.cage.dashStyle === 1, 'load: a birth spec (the new-aircraft flow) states the arch', birth.cage && birth.cage.dashStyle);
}

// ---- the geometry, per build
const SKINX = f => !/^(dash|dashFace|tube|joint|woodFrame|beam|fire|bulkhead|shoulder)/.test(f.m) && !/window|windshield|glass|pane/i.test(f.m);
function skinOut(M, FS) {                       // dash vertices past the outer skin: [count > 1 mm, worst mm]
  const dv = new Set(); for (const f of M.F) if (f.m === 'dash' || f.m === 'dashFace') for (const v of f.v) dv.add(v);
  const pts = [...dv].map(v => M.V[v]); let zl = 1e9, zh = -1e9; for (const p of pts) { zl = Math.min(zl, p[2]); zh = Math.max(zh, p[2]); }
  const tris = [];
  for (const f of M.F) { if (!SKINX(f)) continue; const v = f.v; for (let i = 1; i + 1 < v.length; i++) { const Q = [M.V[v[0]], M.V[v[i]], M.V[v[i + 1]]];
    if (Math.max(Q[0][2], Q[1][2], Q[2][2]) < zl - 0.05 || Math.min(Q[0][2], Q[1][2], Q[2][2]) > zh + 0.05) continue; tris.push(Q); } }
  let n = 0, worst = 0;
  for (const p of pts) {
    const s = Math.sign(p[0]) || 1; let xb = -Infinity;
    for (const Q of tris) { const seg = [];
      for (let e = 0; e < 3; e++) { const a = Q[e], b = Q[(e + 1) % 3]; if ((a[2] - p[2]) * (b[2] - p[2]) < 0) { const t = (p[2] - a[2]) / (b[2] - a[2]); seg.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]); } }
      if (seg.length !== 2 || (seg[0][1] - p[1]) * (seg[1][1] - p[1]) > 0 || seg[0][1] === seg[1][1]) continue;
      const t = (p[1] - seg[0][1]) / (seg[1][1] - seg[0][1]), x = s * (seg[0][0] + t * (seg[1][0] - seg[0][0])); if (x > xb) xb = x; }
    if (!(xb > 0.25 * Math.abs(p[0]))) continue;   // no skin of its own side there (a window, an opening)
    const out = (s * p[0] - xb) * FS; if (out > 0.001) { n++; worst = Math.max(worst, out); }
  }
  return [n, +(worst * 1000).toFixed(1)];
}
// (the three saved builds all have a door whose opening runs ahead of the
// panel, so their legs end at the plate; the LS4's birth spec has none, and
// its legs go down to its rail - the arch's lower half judged too. 9 Dec: the
// Chinook-alike was that card until its stock became its corrected file, a
// 3.4 cm panel 3.8 cm deep with no rail at the wall in that depth - its legs
// end at the plate by the arch's own rule; it stays for every other row: the
// shallow panel is where the lip's inset once folded the plate)
const GEO = BUILDS.map(b => ({ nm: path.basename(b).split('_')[0], spec: SH.loadFixture(b).spec, saved: true }));
{
  const D = BJ.loadPanel().D;
  for (const [key, legs] of [['ls4', true], ['chinook', false]]) {
    const a = TPL.of(D).TEST_PLANES.find(x => x.key === key);
    if (check(!!a, 'the ' + key + ' card exists')) GEO.push({ nm: key + ' (birth)', spec: D.designBake(a.sel, a.over), legs });
  }
}
for (const g of GEO) {
  const nm = g.nm, spec = g.spec;
  const r0 = SH.sceneBuild(spec, {}), rB = SH.sceneBuild(withStyle(spec, 0), {}), rA = SH.sceneBuild(withStyle(spec, 1), {});
  if (g.saved) check(hashOf(r0.built.sheet) === hashOf(rA.built.sheet), nm + ': the saved build\'s sheet is the arch\'s, byte for byte (G3451: it takes the arch on load)');
  if (g.legs) check(rA.built.sheet.dashArch && rA.built.sheet.dashArch.yFoot < rA.built.sheet.dashArch.yPlate - 0.02,
    nm + ': no door - the legs run below the plate to a rail');
  const M = rA.built.sheet, FS = rA.FS, DA = M.dashArch;
  if (!check(!!DA && !(rB.built.sheet.dashArch), nm + ': the arch is published (and the box publishes none)')) continue;
  const dv = []; for (const f of M.F) if (f.m === 'dash' || f.m === 'dashFace') for (const v of f.v) dv.push(M.V[v]);
  const xW = Math.max(...dv.map(p => Math.abs(p[0])));
  // open: nothing between the legs under the plate (the legs' own lips are 1.5 lips in)
  const lipU = +(rA.P.dashLip != null ? rA.P.dashLip : 0.035);
  // (the leg's own width at a height: where the wall turns in, the leg
  // follows it, and between the legs is inboard of THAT)
  const legW = y => Math.max(...dv.filter(q => Math.abs(q[1] - y) < 0.012).map(q => Math.abs(q[0])));
  const under = dv.filter(p => p[1] < DA.yPlate - 1e-4 && Math.abs(p[0]) < legW(p[1]) - 2.5 * lipU);
  check(under.length === 0, nm + ': open under the plate - no dash between the legs', under.length + ' vertices');
  // edge: the cheeks' forward-most points are at zFront at every height
  // (the cheeks: outboard, from the feet up to the forward edge's own top -
  // above it the glareshield's base line may bow ahead, as it always did)
  const cheek = dv.filter(p => Math.abs(p[0]) > xW - 0.6 * lipU && p[1] <= DA.yEdge + 1e-6 && p[1] >= DA.yFoot - 1e-6);
  const zMax = Math.max(...cheek.map(p => p[2]));
  check(Math.abs(zMax - DA.zFront) < 0.001 / FS, nm + ': nothing on the cheeks stands ahead of the forward edge', ((zMax - DA.zFront) * FS * 1000).toFixed(1) + ' mm');
  // ...and the points ON it run from the foot to above the plate's middle
  // height, both sides (zFront, to the millimetre: one vertical line)
  const yNeed = DA.yPlate + 0.9 * (DA.yEdge - DA.yPlate);
  for (const sd of [-1, 1]) {
    const on = dv.filter(p => p[0] * sd > 0 && Math.abs(p[2] - DA.zFront) < 0.001 / FS).map(p => p[1]);
    check(on.length && Math.min(...on) <= DA.yFoot + 0.001 / FS && Math.max(...on) >= yNeed,
      nm + ': the forward edge is one vertical line from the foot up (' + (sd > 0 ? 'left' : 'right') + ')',
      on.length ? (Math.min(...on) * FS).toFixed(3) + '..' + (Math.max(...on) * FS).toFixed(3) + ' m' : 'none');
  }
  // the plate: flat, unfolded (its projected area signed one way only), and
  // the face the user called OK
  const plateA = sh => { let a = 0, sg = 0; for (const f of sh.F) { if (f.m !== 'dashFace') continue; const v = f.v.map(i => sh.V[i]);
    for (let i = 1; i + 1 < v.length; i++) { const c = ((v[i][0] - v[0][0]) * (v[i + 1][1] - v[0][1]) - (v[i + 1][0] - v[0][0]) * (v[i][1] - v[0][1])) / 2; a += Math.abs(c); sg += c; } }
    return [a * FS * FS, Math.abs(sg) * FS * FS]; };
  const [aA, sA] = plateA(M), [aB, sB] = plateA(rB.built.sheet);
  // (9 Dec: the box's plate too - the stock Chinook draws the box, and on its 3.4 cm panel the lip's inset had folded
  // 60 of its 314 cm2 backwards, unseen: only the arch's plate was held unfolded)
  check(sB > 0.995 * aB, nm + ': the box\'s plate is unfolded', 'box ' + aB.toFixed(4) + ' (signed ' + sB.toFixed(4) + ') m2');
  // (the arch's plate runs down to the box's bottom line: the box's black
  // border under it is gone, so it is never smaller and at most a lip taller)
  check(sA > 0.995 * aA && aA >= 0.995 * aB && aA <= aB + 1.05 * 2 * xW * lipU * FS * FS, nm + ': the plate is the box\'s or a lip more, unfolded', 'arch ' + aA.toFixed(4) + ' (signed ' + sA.toFixed(4) + ') vs box ' + aB.toFixed(4) + ' m2');
  // skin
  const [nB, wB] = skinOut(rB.built.sheet, rB.FS), [nA, wA] = skinOut(M, FS);
  check(wA <= Math.max(wB, 2), nm + ': the arch stands no further through the skin than the box did', 'arch ' + nA + ' @ ' + wA + ' mm, box ' + nB + ' @ ' + wB + ' mm');
  console.log('  ' + nm + ': plate bottom ' + (DA.yPlate * FS).toFixed(3) + ' m, feet ' + (DA.yFoot * FS).toFixed(3) + ' m, forward edge ' + (DA.zFront * FS).toFixed(3) +
              ' m; skin: box ' + nB + ' @ ' + wB + ' mm, arch ' + nA + ' @ ' + wA + ' mm');
}

// ---- physics: the joined card, either dash
for (const key of ['cub', 'c172']) {
  const D = BJ.loadPanel().D, a = TPL.of(D).TEST_PLANES.find(x => x.key === key);
  if (!check(!!a, 'physics: the ' + key + ' card exists')) continue;
  const mc = st => { const s0 = D.designBake(a.sel, a.over); s0.cage.dashStyle = st; const j = BJ.bakeJoined(s0);
    const g = C.buildGen(JSON.parse(JSON.stringify(j.spec))); let m = 0; const c = [0, 0, 0];
    for (const n of g.nodes) { m += n.m || 0; for (let k = 0; k < 3; k++) c[k] += (n.m || 0) * n.p[k]; }
    return [m, c.map(v => v / m)]; };
  // (a warm-up bake first: the first joined bake in a process reads 41 g
  // off every later one, whatever the dash - the layers' module state, the
  // carry-over GATE TANKMOUNT measured; not this gate's to fix)
  mc(1);
  const [m0, c0] = mc(0), [m1, c1] = mc(1);
  check(Math.abs(m0 - m1) < 1e-9 && c0.every((v, k) => Math.abs(v - c1[k]) < 1e-9), 'physics: ' + key + ' flies the same mass and CG with either dash',
    m0.toFixed(4) + ' vs ' + m1.toFixed(4) + ' kg');
}

// ---- spread: the crown's spread row (dashCrownS), ABSENT at 0
const SPREAD = {
  absent(files, hash0, hashS0, rec0) {
    const bad = [];
    if (files.length) bad.push('saved builds carry dashCrownS: ' + files.slice(0, 3).join(', '));
    if (hash0 !== hashS0) bad.push('spread 0 moves the sheet');
    if (rec0) bad.push('spread 0 publishes a crown record');
    return bad;
  },
  shape(R, full) {
    const bad = [], P = (R && R.pts) || [];
    if (P.length < 5) return ['no crown record at a spread'];
    const e0 = P[0], e1 = P[P.length - 1];
    if (Math.abs(e0.lift) > 1e-9 || Math.abs(e1.lift) > 1e-9) bad.push('an end lifted: ' + e0.lift.toFixed(5) + ' / ' + e1.lift.toFixed(5));
    const mid = P.reduce((a, p) => Math.abs(p.u - 0.5) < Math.abs(a.u - 0.5) ? p : a, P[0]);
    if (Math.abs(mid.lift - mid.want) > 1e-9 && mid.yc == null) bad.push('the middle moved off the crown');
    if (P.some(p => p.lift > R.crown + 1e-9)) bad.push('a point above the crown');
    if (P.some(p => p.lift < p.today - 1e-9)) bad.push('a point cut under today\'s crown');
    if (full) {
      const sh = P.filter(p => p.u >= 0.1 && p.u <= 0.9), fill = sh.reduce((a, p) => a + p.lift, 0) / Math.max(1, sh.length) / R.crown;
      if (!(fill >= 0.85)) bad.push('the shoulders are not filled: ' + (fill * 100).toFixed(0) + ' % of the crown');
    }
    return bad;
  },
  glass(R) {
    const P = (R && R.pts) || [], over = P.filter(p => p.yc != null && p.y0 + p.lift > p.yc - R.clr + 1e-9);
    return over.length ? [over.length + ' crown points within ' + (R.clr * 1000).toFixed(0) + ' mm of the face above'] : [];
  },
  smooth(R) {
    const P = (R && R.pts) || [], q = P.map(p => [p.x, p.y0 + p.lift]);
    let worst = 0;
    for (let i = 2; i + 2 < q.length; i++) {
      const a = Math.atan2(q[i][1] - q[i - 1][1], q[i][0] - q[i - 1][0]), b = Math.atan2(q[i + 1][1] - q[i][1], q[i + 1][0] - q[i][0]);
      let d = Math.abs(b - a); if (d > Math.PI) d = 2 * Math.PI - d;
      worst = Math.max(worst, d * 180 / Math.PI);
    }
    return worst > 35 ? ['the top line breaks by ' + worst.toFixed(0) + ' deg'] : [];
  },
};
{
  const files = [];
  const scan = dir => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name);
    if (e.isDirectory()) scan(p); else if (e.name.endsWith('.json') && fs.readFileSync(p, 'utf8').includes('"dashCrownS"')) files.push(path.relative(path.join(T, '..'), p)); } };
  scan(path.join(T, '..', 'builds'));
  const SPR = [['jodel', SH.loadFixture(BUILDS[1]).spec, null], ['c172', SH.loadFixture(BUILDS[2]).spec, 0.12]];
  const recs = [];
  for (const [nm, spec, crown] of SPR) {
    const base = crown != null ? { dashCrown: crown } : {};
    const r0 = SH.sceneBuild(spec, { over: base }), rS0 = SH.sceneBuild(spec, { over: Object.assign({ dashCrownS: 0 }, base) });
    const bad = SPREAD.absent(nm === 'jodel' ? files : [], hashOf(r0.built.sheet), hashOf(rS0.built.sheet), rS0.built.sheet.dashCrownRec);
    check(!bad.length, 'spread ABSENT: ' + nm + ' - no saved build carries it, 0 draws today\'s sheet byte for byte', bad.join('; '));
    for (const sp of [0.5, 1]) {
      const R = SH.sceneBuild(spec, { over: Object.assign({ dashCrownS: sp }, base) }).built.sheet.dashCrownRec;
      recs.push([nm, sp, R]);
      const shp = SPREAD.shape(R, sp === 1);
      check(!shp.length, 'spread SHAPE: ' + nm + ' at ' + sp + ' - ends at 0, the middle at the crown, nothing under today' + (sp === 1 ? ', the shoulders filled' : ''), shp.join('; '));
      const gl = SPREAD.glass(R);
      check(!gl.length, 'spread GLASS: ' + nm + ' at ' + sp + ' - nothing within the clearance of the glass above', gl.join('; '));
      const sm = SPREAD.smooth(R);
      check(!sm.length, 'spread SMOOTH: ' + nm + ' at ' + sp + ' - the top line turns <= 35 deg', sm.join('; '));
      if (R) console.log('  spread ' + nm + ' ' + sp + ': ' + R.pts.length + ' top points, ' + R.pts.filter(p => p.lift < p.want - 1e-9).length + ' held under the glass, crown ' + (R.crown * 1000).toFixed(0) + ' mm');
    }
  }
  if (argv.includes('--selftest')) {
    const R1 = (recs.find(r => r[0] === 'c172' && r[1] === 1) || [])[2];
    const cp = () => JSON.parse(JSON.stringify(R1 || { pts: [] }));
    const red = (what, bad) => check(bad.length > 0, 'selftest ' + what + ': red', 'stayed green');
    red('a saved build with a spread', SPREAD.absent(['builds/x.json'], 'a', 'a', null));
    red('spread 0 moving the sheet', SPREAD.absent([], 'a', 'b', null));
    red('an end lifted', SPREAD.shape((r => { r.pts[0].lift = 0.01; return r; })(cp()), true));
    red('a point under today\'s crown', SPREAD.shape((r => { const p = r.pts[Math.floor(r.pts.length / 2)]; p.lift = p.today - 0.01; return r; })(cp()), true));
    red('the shoulders left as the ellipse', SPREAD.shape((r => { r.pts.forEach(p => { p.lift = p.today; }); return r; })(cp()), true));
    red('a point through the glass', SPREAD.glass((r => { const p = r.pts[3]; p.yc = p.y0 + p.lift; return r; })(cp())));
    red('a kink in the top line', SPREAD.smooth((r => { const p = r.pts[Math.floor(r.pts.length / 2)]; p.lift += 0.05; return r; })(cp())));
  }
}

Promise.all(kids).then(res => {
  const by = {};
  for (const r of res) { if (!check(!!r.j, 'tanks: ' + r.b + ' style ' + r.st + ' reported', r.err.split('\n').slice(-2).join(' | '))) continue; by[r.b + r.st] = r.j; }
  for (const b of BUILDS.slice(0, 2)) {
    const nm = path.basename(b), box = by[nm + 0], arch = by[nm + 1];
    if (!box || !arch) continue;
    check(arch.length > 0 && arch.every(t => t.dash === 0), 'tanks: ' + nm + ' - the real tanks stand clear of the arch', JSON.stringify(arch));
    check(box.some(t => t.dash > 0), 'tanks: ' + nm + ' - the box stood through them (the test is not vacuous)', JSON.stringify(box));
    // TANK-FIT: the nose tank as the game now draws it (fitted to the nose) clears either dash
    for (const st of ['0auto', '1auto']) { const A = by[nm + st];
      if (A) check(A.length > 0 && A.every(t => t.dash === 0 && t.ok), 'tanks: ' + nm + ' - the fitted nose tank clears the ' + (st[0] === '0' ? 'box' : 'arch') + ' and fits', JSON.stringify(A)); }
    console.log('  ' + nm.split('_')[0] + ' tanks: box ' + box.map(t => t.bay + ' ' + t.L + ' L ' + t.dash + ' pts').join(', ') +
                ' / arch ' + arch.map(t => t.bay + ' ' + t.L + ' L ' + t.dash + ' pts').join(', '));
  }
  for (const f of fail) console.log('  FAIL ' + f);
  console.log(checks + ' checks');
  console.log('GATE DASH: ' + (fail.length ? 'FAIL (' + fail.length + ')' : 'PASS'));
  process.exit(fail.length ? 1 : 0);
});
