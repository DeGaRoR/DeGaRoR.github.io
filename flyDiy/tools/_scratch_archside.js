// SCRATCH (WS-561, never lands): an archetype's PRE-JOIN spec (designBake + the drawn tail, as GATE ARCHETYPES flies it)
// side by side with its CARD (the joined build file the player flies), to find which derived rows carry the static
// margin's difference (A0, 24 Dec: "which derived row carries the 37 points: tail arm, stab station, cabin box").
//   1 the shakedown of each: SM drawn, worst corner, CG / NP % MAC, xLEmac, cBar, mass
//   2 every numeric leaf of the spec (cage excluded) that differs by more than 1 %, A vs card
//   3 THE SWAP: the archetype with ONE top-level group (or one leaf of fuselage / cab / tail / wings[0]) taken from the
//     card, its SM - the group whose swap closes the gap is the one the derivation gets wrong
// run from flyDiy/: node tools/_scratch_archside.js [key=cardfile ...]   (default: archaeopteryx and spitfire)
'use strict';
const path = require('path'), T = __dirname;
const C = require(path.join(T, 'flight_core.js'));
for (const k of Object.keys(C)) global[k] = C[k];
require(path.join(T, 'pilot_trace.js')).loadPanel();
const D = require(path.join(T, '_cage_design.js'));
const TH = require(path.join(T, '_tail_headless.js'));
const LB = require(path.join(T, '_load_build.js'));
const clone = o => JSON.parse(JSON.stringify(o));
const pc = v => (Number.isFinite(v) ? (100 * v).toFixed(1) + ' %' : '-');
const pairs = process.argv.slice(2).filter(a => a.includes('=')).map(a => a.split('='));
const JOBS = pairs.length ? pairs : [['archaeopteryx', 'builds/archaeopteryx_2026-11-10.json'], ['spitfire', 'builds/player/spitfire_wip_2026-12-04.json'], ['p38', ''], ['jodel', 'builds/jodel_2026-09-20_corrected.json']];

function bake(a) {
  const spec = D.designBake(a.sel, a.over);
  let note = 'rule tail';
  try {
    const tb = TH.tailBuild(D.designFull(a.sel, a.over).full, { level: 2 });
    if (!tb.approx.length) { TH.tailApply(spec, TH.tailRows(tb)); note = 'DRAWN tail'; } else note = 'rule tail: ' + tb.approx.join('; ');
  } catch (e) { note = 'rule tail (headless threw: ' + e.message + ')'; }
  return { spec, note };
}
function sm(spec) {
  try {
    const def = C.buildGen(clone(spec)), M = def.nodes.reduce((a, n) => a + n.m, 0);
    const sh = C.genShakedown(C.buildGen(clone(spec))), E = sh.envelope || {};
    return { sm: sh.staticMargin, aft: E.staticMarginAft, worst: E.worst && E.worst.label, cg: (sh.cgX - sh.xLEmac) / sh.cBar,
             np: (sh.npX - sh.xLEmac) / sh.cBar, cgX: sh.cgX, npX: sh.npX, xLE: sh.xLEmac, cBar: sh.cBar, M };
  } catch (e) { return { err: e.message }; }
}
const show = (tag, r) => r.err ? console.log('  ' + tag.padEnd(30), 'ERROR', r.err)
  : console.log('  ' + tag.padEnd(30), 'SM', pc(r.sm).padStart(8), '| worst', pc(r.aft).padStart(8), (r.worst || '').padEnd(26), '| CG', pc(r.cg).padStart(7),
      'NP', pc(r.np).padStart(7), '| cgX', r.cgX.toFixed(3), 'npX', r.npX.toFixed(3), 'xLEmac', r.xLE.toFixed(3), 'cBar', r.cBar.toFixed(3), '| mass', r.M.toFixed(1));
function leaves(o, pre, out) {
  if (o == null) return out;
  if (typeof o === 'number') { out[pre] = o; return out; }
  if (typeof o !== 'object') return out;
  for (const k of Object.keys(o)) { if (!pre && k === 'cage') continue; leaves(o[k], pre ? pre + '.' + k : k, out); }
  return out;
}
const getP = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
function setP(o, p, v) { const ks = p.split('.'); let a = o; for (let i = 0; i < ks.length - 1; i++) { if (a[ks[i]] == null || typeof a[ks[i]] !== 'object') a[ks[i]] = {}; a = a[ks[i]]; } a[ks[ks.length - 1]] = v; }

for (const [key, file] of JOBS) {
  const a = D.ARCHETYPES.find(x => x.key === key);
  if (!a) { console.log('\n=== ' + key + ': no such archetype'); continue; }
  const A = bake(a);
  console.log('\n=== ' + key + ' (' + a.name + ') - archetype ' + A.note + (file ? ', card ' + file : ', no card'));
  const rA = sm(A.spec); show('ARCHETYPE (pre-join)', rA);
  const rRule = sm(D.designBake(a.sel, a.over)); show('ARCHETYPE, rule tail', rRule);
  if (!file) continue;
  let B;
  try { B = LB.loadBuild(file).spec; } catch (e) { console.log('  card load ERROR', e.message); continue; }
  const rB = sm(B); show('CARD (joined)', rB);
  if (rA.err || rB.err) continue;
  console.log('  the gap: SM', pc(rB.sm - rA.sm), '| CG moves', ((rB.cgX - rA.cgX) * 100).toFixed(1), 'cm, NP moves', ((rB.npX - rA.npX) * 100).toFixed(1),
    'cm, xLEmac', ((rB.xLE - rA.xLE) * 100).toFixed(1), 'cm, cBar', ((rB.cBar - rA.cBar) * 100).toFixed(1), 'cm');
  // 2 the leaves that differ
  const LA = leaves(A.spec, '', {}), LBv = leaves(B, '', {});
  const diff = Object.keys(Object.assign({}, LA, LBv)).filter(k => {
    const x = LA[k], y = LBv[k];
    if (x === undefined || y === undefined) return true;
    return Math.abs(x - y) > Math.max(1e-6, 0.01 * Math.max(Math.abs(x), Math.abs(y)));
  });
  console.log('  ' + diff.length + ' numeric leaves differ (>1 %), cage excluded:');
  for (const k of diff.slice(0, 120)) console.log('    ' + k.padEnd(52), String(LA[k]).padStart(12), '->', String(LBv[k]).padStart(12));
  if (diff.length > 120) console.log('    ... ' + (diff.length - 120) + ' more');
  // 3 the swaps: whole top-level groups, then single leaves of the geometry groups
  console.log('  SWAPS (the archetype with this taken from the card):');
  const groups = Object.keys(B).filter(k => k !== 'cage' && k !== 'v' && typeof B[k] === 'object');
  for (const g of groups) { const s = clone(A.spec); s[g] = clone(B[g]); const r = sm(s); show('group ' + g, r); }
  const geo = diff.filter(k => /^(fuselage|fuse|cab|cabin|tail|wings\.0|engines\.0|gear|place|crew|pax|energy)\b/.test(k));
  const rows = [];
  for (const k of geo) {
    const s = clone(A.spec); const v = getP(B, k); if (v === undefined) continue; setP(s, k, v);
    const r = sm(s); if (!r.err) rows.push({ k, d: r.sm - rA.sm, r });
  }
  rows.sort((p, q) => Math.abs(q.d) - Math.abs(p.d));
  console.log('  SINGLE LEAVES, by the SM they move (top 25):');
  for (const x of rows.slice(0, 25)) console.log('    ' + x.k.padEnd(52), 'dSM', pc(x.d).padStart(8), '-> SM', pc(x.r.sm), '| CG', pc(x.r.cg), 'NP', pc(x.r.np));
}
