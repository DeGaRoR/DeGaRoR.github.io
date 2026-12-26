#!/usr/bin/env node
// _approach_check.js - GATE APPROACH (WS-546, 23 Dec 2026). The user (via A0): approaches set in the editor for every runway
// end, paved strips too; one slope per end (kit.papiGs); the autopilot flies the steep slope; the touchdown point and the base
// point set by hand; drawn in the editor.
//   node tools/_approach_check.js [--selftest]      -> "GATE APPROACH: PASS|FAIL"
//
// Holds, through PREMISES_GEN (27_premises.js), on the island record (tools/fixtures/island_jolene.json) with an approach
// block written on EVERY runway end:
//   1 THE BLOCK IS VALIDATED: a well-made block on every end gives no issue; each bad field (an unknown key such as `gs`, an aim
//     past half the length, a faf out of 300-6000, a base or ga not a point/heading) is named; papiGs 12 deg holds, 13 is refused;
//   2 THE PILOT GETS IT IN THE WORLD: flyEndsWorld turns base and ga into world points through the record's frame, a ga heading
//     into gaHdg in the aerodrome's convention (a heading along the runway = the aerodrome's hdg), gs = kit.papiGs[k];
//     a record without fly.ends gives no `ends` (the pilot's own plan, to the bit);
//   3 IT STALES NO COOK: recordForCook of the record with every block equals the record's own (the cooks' hash ignores it);
//   4 THE LINE IS THE RECORD'S: approachPath puts the aim `aim` m past runway END k along the landing direction (not the
//     displaced threshold), starts at the base point (or faf m out on the extended centreline), rises at the slope;
//   5 THE EDITOR HAS IT: premises_ui.js has the per-end rows (approachRows) with the slope and the final's length as two typed
//     numbers (the board 25 Dec; the slope written to kit.papiGs[k]), the point pick (T.endPick) and the profile, the
//     renderer draws the line (R.approach);
//   6 THE LIVE GAME DRAWS IT (the user: "optionally in the live game"): the patterns flyout's "glide slopes" layer (pattern_vis.js)
//     draws an end the record sets along the pilot's plan (core.planApproach, source 'record'), amber, at the plan's heights, kept
//     when the active end changes; without a plan (or a computed one) the two generic slopes as before; app.js hands it the planner.
// `--selftest`: doctored cases, each must go red.
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const SELF = process.argv.includes('--selftest');
require('./_core_math_global.js');
const PG = require(path.join(ROOT, 'src/core/27_premises.js'));
const REC = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/fixtures/island_jolene.json'), 'utf8'));
const UI = fs.readFileSync(path.join(ROOT, 'src/viewer/premises_ui.js'), 'utf8');
const RP = fs.readFileSync(path.join(ROOT, 'src/viewer/render_premises.js'), 'utf8');
const APP = fs.readFileSync(path.join(ROOT, 'src/viewer/app.js'), 'utf8');
const clone = o => JSON.parse(JSON.stringify(o));

// every runway end gets a block: aim 10 % of the length, end 0 a faf, end 1 a base point 1200 m out and 200 m aside, ga a heading / a point
function withEnds(rec) {
  const r2 = clone(rec);
  for (const r of r2.layers.runways) {
    const R = Object.assign({}, PG.RUNWAY_DEF, r), E = PG.runwayEnds(R), L = R.len;
    const b1 = [E.end1[0] + E.d[0] * 1200 + E.n[0] * 200, E.end1[1] + E.d[1] * 1200 + E.n[1] * 200];
    r.fly = Object.assign({}, r.fly || {}, { ends: [{ aim: Math.round(L * 0.1), faf: 1800, ga: Math.round(((R.hdg * 180 / Math.PI) % 360 + 360) % 360) },
      { aim: Math.round(L * 0.1), base: [+b1[0].toFixed(2), +b1[1].toFixed(2)], ga: [+(E.end0[0] - E.d[0] * 800).toFixed(2), +(E.end0[1] - E.d[1] * 800).toFixed(2)] }] });
    r.kit = Object.assign({}, r.kit || {}, { papiGs: [4.5, 9] });
  }
  return r2;
}
function check(rec, ui, rp, recordForCook, app, pvFile) {
  app = app || APP;
  const fails = [], fail = (n, m) => fails.push(n + ': ' + m);
  const rfc = recordForCook || PG.recordForCook;
  const A = withEnds(rec);
  // 1
  const I = PG.issues(A); if (I.length) fail(1, 'a well-made block gives issues: ' + I.slice(0, 3).join(' | '));
  const r0 = A.layers.runways[0].id;
  const bad = (mut, re, what) => { const B = clone(A); mut(B.layers.runways[0]); const J = PG.issues(B).filter(s => s.indexOf('runway ' + r0) === 0); if (!J.some(s => re.test(s))) fail(1, what + ' is not named'); };
  bad(r => { r.fly.ends[0].gs = 5; }, /no field `gs`/, 'an unknown key');
  bad(r => { r.fly.ends[0].aim = (r.len || PG.RUNWAY_DEF.len); }, /\.aim is/, 'an aim past half the length');
  bad(r => { r.fly.ends[0].faf = 100; }, /\.faf is/, 'a faf under 300 m');
  bad(r => { r.fly.ends[1].base = [1]; }, /\.base is/, 'a base not a point');
  bad(r => { r.fly.ends[1].ga = 'north'; }, /\.ga is/, 'a ga neither a point nor a heading');
  bad(r => { r.fly.ends = [null, null, null]; }, /fly\.ends is/, 'three ends');
  bad(r => { r.kit.papiGs = [13, null]; }, /papiGs/, 'a 13 deg slope');
  { const B = clone(A); B.layers.runways[0].kit.papiGs = [12, 2]; if (PG.issues(B).some(s => /papiGs/.test(s))) fail(1, 'a 12 deg slope is refused (the user: "fly the steep slope")'); }
  // 2
  const N = PG.normalise(A), F = PG.frameOf(N);
  let n2 = 0;
  for (const r of N.layers.runways) {
    const W = PG.flyEndsWorld(r, F); if (!W || W.length !== 2) { fail(2, r.id + ': no ends in the world'); continue; }
    const w0 = F.toWorld(r.fly.ends[1].base[0], r.fly.ends[1].base[1]);
    if (!W[1].base || Math.hypot(W[1].base[0] - w0[0], W[1].base[1] - w0[1]) > 0.02) fail(2, r.id + ': the base is not the frame\'s world point');
    if (!W[1].ga || W[0].ga) fail(2, r.id + ': ga point / heading mixed up');
    if (W[0].faf !== 1800 || W[1].faf !== undefined) fail(2, r.id + ': faf lost or kept beside a base');
    if (W[0].gs !== 4.5 || W[1].gs !== 9) fail(2, r.id + ': gs is not kit.papiGs[k]');
    // a heading along the runway (end 0's ga = the runway's hdg) comes out as the aerodrome's hdg in the world
    const rh = Math.atan2(-Math.cos(r.hdg) * Math.sin(F.yaw) + Math.sin(r.hdg) * Math.cos(F.yaw), Math.cos(r.hdg) * Math.cos(F.yaw) + Math.sin(r.hdg) * Math.sin(F.yaw));
    const dh = Math.abs(((W[0].gaHdg - rh) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI);
    if (!(dh < Math.PI / 180)) fail(2, r.id + ': a ga heading along the runway is ' + (dh * 180 / Math.PI).toFixed(1) + ' deg off its hdg');
    n2++;
  }
  { const r = PG.normalise(rec).layers.runways.find(q => !(q.fly && q.fly.ends)); if (r && PG.flyEndsWorld(r, F) !== null) fail(2, 'a runway without ends gets ends'); }
  // 3
  if (JSON.stringify(rfc(A)) !== JSON.stringify(rfc(rec)) && JSON.stringify(rfc(A)) !== JSON.stringify(rfc(stripKit(A, rec)))) fail(3, 'the cooks\' hash reads fly.ends');
  { const H = JSON.stringify(rfc(A)); if (/"ends"/.test(H)) fail(3, 'fly.ends is in the record the cooks hash'); }
  // 4
  for (const r of A.layers.runways) {
    const R = Object.assign({}, PG.RUNWAY_DEF, r), E = PG.runwayEnds(R);
    for (const k of [0, 1]) {
      const P = PG.approachPath(r, k); if (!P) { fail(4, r.id + ' end ' + k + ': no line'); continue; }
      const t = k === 0 ? E.end0 : E.end1, u = k === 0 ? E.d : [-E.d[0], -E.d[1]], aimM = r.fly.ends[k].aim;
      if (Math.hypot(P.aim[0] - (t[0] + u[0] * aimM), P.aim[1] - (t[1] + u[1] * aimM)) > 0.05) fail(4, r.id + ' end ' + k + ': the aim is not ' + aimM + ' m past the runway end');
      const st = k === 0 ? [t[0] - u[0] * 1800, t[1] - u[1] * 1800] : r.fly.ends[1].base;
      if (Math.hypot(P.start[0] - st[0], P.start[1] - st[1]) > 0.05) fail(4, r.id + ' end ' + k + ': the line does not start at the ' + (k ? 'base point' : 'faf'));
      const gs = k ? 9 : 4.5, p0 = P.pts[0], pl = P.pts[P.pts.length - 1];
      if (Math.abs(p0[2] - P.len * Math.tan(gs * Math.PI / 180)) > 0.1 || pl[2] !== 0) fail(4, r.id + ' end ' + k + ': the line does not rise at ' + gs + ' deg to the aim');
    }
  }
  // 5
  for (const [re, what] of [[/function approachRows\(/, 'the per-end rows'], [/rows\.number\(insp, 'slope \(deg, 2 to 12\)'[^\n]*x\.kit\.papiGs = g/, 'the slope as a typed number per end, written to kit.papiGs (WS-546 2: two plain numbers)'], [/rows\.number\(insp, 'length of the final \(m out[^\n]*o\.faf = /, 'the final\'s length as a typed number per end (fly.ends[k].faf)'], [/T\.endPick = \{ id, k, what: 'base' \}/, 'the base point pick'], [/what: 'ga'/, 'the go-around point pick'], [/function approachProfile\(/, 'the profile'], [/approachRows\(insp, e, id, ed\)/, 'the rows shown for every runway']])
    if (!re.test(ui)) fail(5, 'premises_ui.js lacks ' + what);
  if (!/function approach\(paths, margin\)/.test(rp) || !/ghostModel, approach,/.test(rp)) fail(5, 'render_premises.js does not draw the line (R.approach)');
  // 6 the live game's layer, on a doctored pattern (two opposite approaches) with a stub planner
  { const PVF = pvFile || require(path.join(ROOT, 'src/viewer/pattern_vis.js'));
    const THREE = require(path.join(ROOT, 'vendor/three.min.js')), gy = () => 10;
    const pat = { approaches: [{ k: 0, u: [1, 0], aimAP: [0, 0], td: [0, 0], gs: 0.05 }, { k: 1, u: [-1, 0], aimAP: [500, 0], td: [500, 0], gs: 0.05 }] };
    const tg = Math.tan(6 * Math.PI / 180), plan = (a, k) => k === 1 ? { source: 'record', path: [[-1500, 0, 10 + 1500 * tg], [0, 0, 10]] } : { source: 'computed', path: [[2000, 0, 0], [500, 0, 0]] };
    const amb = pv => { const o = []; pv.layers.slope.traverse(q => { if (q.isLineSegments && q.material.color.getHex() === 0xffd27a) o.push(q); }); return o; };
    const lines = pv => { let n = 0; pv.layers.slope.traverse(q => { if (q.isLineSegments) n++; }); return n; };
    let pv = PVF.buildPatternVis(THREE, pat, gy, { aero: {} });
    if (lines(pv) !== 2 || amb(pv).length) fail(6, 'without a plan the layer is not the two generic slopes'); pv.dispose();
    pv = PVF.buildPatternVis(THREE, pat, gy, { aero: {}, planApproach: plan });
    const A = amb(pv); if (lines(pv) !== 2 || A.length !== 1) fail(6, 'a record end is not drawn along its plan (' + A.length + ' amber of ' + lines(pv) + ')');
    else { const p = A[0].geometry.attributes.position.array; if (Math.abs(p[0] + 1500) > 0.5 || Math.abs(p[1] - (10 + 1500 * tg)) > 0.6) fail(6, 'the record line does not start at the plan\'s first point and height'); }
    pv.setActive(0, 0.12); if (amb(pv).length !== 1) fail(6, 'the record line is redrawn when the active end changes'); pv.dispose();
    if (!/planApproach: \(typeof planApproach === 'function'\) \? \(a, k\) => planApproach\(world, a, k\) : null/.test(app)) fail(6, 'app.js does not hand the layer the pilot\'s planner'); }
  return { fails, n2 };
}
// the kit's papiGs is ground-relevant only through the PAPI's lights; the hash comparison is made with the same kit both sides
function stripKit(A, rec) { const B = clone(rec); B.layers.runways.forEach((r, i) => { r.kit = A.layers.runways[i].kit; }); return B; }

const res = check(REC, UI, RP);
let ok = !res.fails.length;
console.log('APPROACH: ' + REC.layers.runways.length + ' runways, both ends each with a block; ' + res.n2 + ' handed to the pilot in the world');
for (const f of res.fails) console.log('  RED ' + f);
if (SELF) {
  const cases = [
    ['the cooks hash fly.ends', () => check(REC, UI, RP, r => r)],
    ['the editor loses its rows', () => check(REC, UI.replace(/function approachRows\(/g, 'function _x('), RP)],
    ['the renderer draws no line', () => check(REC, UI, RP.replace('ghostModel, approach,', 'ghostModel,'))],
    ['the live game is not handed the planner', () => check(REC, UI, RP, null, APP.replace('planApproach: (typeof planApproach', 'planApproachX: (typeof planApproach'))],
    ['the live layer ignores the plan', () => check(REC, UI, RP, null, APP, { buildPatternVis: (T, p, g, c) => require(path.join(ROOT, 'src/viewer/pattern_vis.js')).buildPatternVis(T, p, g, Object.assign({}, c, { planApproach: null })) })],
  ];
  for (const [what, fn] of cases) { const r = fn(); const red = r.fails.length > 0; console.log('  selftest ' + (red ? 'red  ' : 'GREEN') + ' ' + what); if (!red) ok = false; }
}
console.log('GATE APPROACH: ' + (ok ? 'PASS' : 'FAIL'));
process.exit(ok ? 0 : 1);
