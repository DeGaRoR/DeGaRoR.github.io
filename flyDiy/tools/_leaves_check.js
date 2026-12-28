#!/usr/bin/env node
// GATE LEAVES (WS-237, 7 Dec 2026) - THE TAIL SPRING'S LEAF PACK IS PHYSICS, NOT A LOOK.
//
// A0 (6 Dec, Beta-1): "the tailwheel leaf count in physics, with a gate row: 1 vs 3 vs 5 leaves must give monotonically
// stiffer springs and less static sag; default cards unchanged, or each change named". The garage's s2_twLeaves (the
// gear page's "leaves" row, 1-4) was drawn only; the join now writes gear.twLeaves 2-4 on a leaf-spring taildragger
// (s2On, s2Leg 3, no PC-6 oleo), the clamp keeps it nowhere else, and 61_gen_frame's tail spring member takes k and c
// times the leaves (LEAF). The damper stays under the integrator's cap (62_ atCap), so the substeps never rise.
//
//   node tools/_leaves_check.js             -> "GATE LEAVES: PASS|FAIL"
//   node tools/_leaves_check.js --show      -> every row's numbers
//   node tools/_leaves_check.js --selftest  -> the gate on a core whose leaves do nothing: must FAIL
//
//   1 THE SPRING: on the Cub, Jodel and Beaver archetypes the tail spring member's k is n times the one leaf's (n 1-4)
//   2 THE SAG: parked, the Cub's tail spring squeezes strictly less with each leaf more
//   3 THE COST: the substeps are the same for every n (the damper capped, never the integrator's step)
//   4 AS IT WAS: no key is one leaf to the bit (k and c); the clamp drops the key on a tricycle, on the PC-6 oleo
//     tail and under 2
//   5 THE CARDS THAT MOVE, NAMED: every saved build whose garage writes the key (s2On, s2Leg 3, s2_twLeaves >= 2, no
//     oleo) is on the list below - a new one fails until it is named here
// ~20 s.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const TPL = require('./_test_planes.js');   // the test planes (archetypes retired, tools only)
const T = __dirname;
const SHOW = process.argv.includes('--show'), SELF = process.argv.includes('--selftest');
let C = require(path.join(T, 'flight_core.js'));
if (SELF) {
  const src = fs.readFileSync(path.join(T, 'flight_core.js'), 'utf8'), a = '{ kG *= LEAF; cG *= LEAF; }';
  if (!src.includes(a)) { console.log('GATE LEAVES selftest: FAIL (the leaf line is not in the core)'); process.exit(1); }
  const f = path.join(os.tmpdir(), 'leaves_selftest_core_' + process.pid + '.js');
  fs.writeFileSync(f, src.replace(a, '{ }'));
  try { C = require(f); } finally { try { fs.unlinkSync(f); } catch (e) {} }
}
require(path.join(T, 'pilot_trace.js')).loadPanel();   // (the garage panel's globals: designBake needs CAGE2, as GATE SLOPE loads it)
const DS = require(path.join(T, '_cage_design.js'));
const L = require(path.join(T, '_treecrash_lib.js'));
const F = [], lines = [];
const ok = (cond, label, info) => { lines.push((cond ? '  ok   ' : '  FAIL ') + label + (info ? ' - ' + info : '')); if (!cond) F.push(label); };

// the cards that move (WS-237's report: beaver and spitfire_wip 3 leaves, the DC-3 candidate 4)
// (REGROUP, 24 Dec: list:102, the 4 Dec Beaver, dropped by the user - its card left builds/ for tools/fixtures/test_copies/; list:129,
// the user's 10 Dec Beaver C-IYUK, takes its place on the list - its tail spring 3 leaves, as the 4 Dec card's)
const MOVED = ['builds/candidates/dc3_2026-10.json', 'builds/player/beaver_c-iyuk_2026-12-10.json', 'builds/player/spitfire_wip_2026-12-04.json'];

const baked = {};
const specOf = (key, n) => {
  if (!baked[key]) { const A = TPL.of(DS).TEST_PLANES.find(x => x.key === key); baked[key] = JSON.stringify(DS.designBake(A.sel, A.over)); }
  const S = JSON.parse(baked[key]); if (n == null) delete S.gear.twLeaves; else S.gear.twLeaves = n; return S;
};
const legOf = d => { const tw = d.refs.tw; return d.beams.find(b => b.cls === 'gear' && b.vis === 'leg' && (b.a === tw || b.b === tw)); };

// 1 THE SPRING, 3 THE COST
for (const key of ['cub', 'jodel', 'beaver']) {
  const ds = [1, 2, 3, 4].map(n => C.buildGen(specOf(key, n))), legs = ds.map(legOf);
  if (!legs[0]) { ok(false, '1 ' + key + ': a tail spring member', 'none found'); continue; }
  const r = legs.map(b => b.k / legs[0].k);
  lines.push('       ' + key.padEnd(7) + ' k ' + legs.map(b => (+b.k).toExponential(2)).join(' ') + ' | c ' + legs.map(b => (+b.c).toFixed(0)).join(' ') + ' | substeps ' + ds.map(d => d.params.substeps).join(' '));
  ok(r.every((x, i) => Math.abs(x - (i + 1)) < 1e-9), '1 ' + key + ': the spring\'s k is n times one leaf\'s', r.map(x => x.toFixed(3)).join(' '));
  ok(ds.every(d => d.params.substeps === ds[0].params.substeps), '3 ' + key + ': the substeps the same for 1-4 leaves', ds.map(d => d.params.substeps).join(' '));
}

// 2 THE SAG
{
  const sq = [1, 2, 3, 4].map(n => {
    const d = C.buildGen(specOf('cub', n)), leg = legOf(d);
    const { W, strip } = L.flatWorld(0), s = C.makeSim(d, W); s.reset(0); if (s.stance) s.stance();
    C.placeAtAerodrome(s, Object.assign({}, strip, { elev: 0, spawnElev: 0 })); s.ctl.brake = 1;
    for (let i = 0; i < 240; i++) s.step(1 / 60);
    const len = Math.hypot(s.p[leg.a*3] - s.p[leg.b*3], s.p[leg.a*3+1] - s.p[leg.b*3+1], s.p[leg.a*3+2] - s.p[leg.b*3+2]);
    return ((leg.L0 || leg.l0 || leg.L) - len) * 1000;
  });
  lines.push('       cub squeeze at rest ' + sq.map(x => x.toFixed(2)).join(' > ') + ' mm');
  ok(sq.every(x => x === x) && sq.every((x, i) => i === 0 || x < sq[i - 1] - 0.05), '2 the Cub parked: less squeeze with each leaf more', sq.map(x => x.toFixed(2)).join(' ') + ' mm');
}

// 4 AS IT WAS
{
  const a = legOf(C.buildGen(specOf('cub', null))), b = legOf(C.buildGen(specOf('cub', 1)));
  ok(a.k === b.k && a.c === b.c, '4 no key is one leaf, to the bit', a.k + '/' + a.c + ' vs ' + b.k + '/' + b.c);
  const cl = (key, n, extra) => { const S = specOf(key, n); Object.assign(S.gear, extra || {}); return C.clampSpec(S) || S; };
  const tri = cl('c172', 3), one = cl('cub', 1), ole = (() => { const S = specOf('cub', 3); S.cage = Object.assign({}, S.cage, { s2_twStyle: 1 }); S.gear.twOleo = { len: 0.4 }; return C.clampSpec(S) || S; })(),   // (19 Dec, WS-397: the cage says the strut, as the join writes it - a strut the cage doesn't draw is dropped at the load)
        stale = cl('cub', 3, { twOleo: { len: 0.4 } }), keep = cl('cub', 3), big = cl('cub', 9);
  ok(tri.gear.twLeaves == null, '4 the clamp drops the key on a tricycle');
  ok(one.gear.twLeaves == null, '4 the clamp drops a one-leaf key');
  ok(ole.gear.twLeaves == null, '4 the clamp drops the key on the PC-6 oleo tail');
  ok(ole.gear.twOleo && !stale.gear.twOleo && stale.gear.twLeaves === 3, '4 the strut stays where the cage draws it; a stale one goes and the leaves fly', JSON.stringify([!!ole.gear.twOleo, !!stale.gear.twOleo, stale.gear.twLeaves]));
  ok(keep.gear.twLeaves === 3 && big.gear.twLeaves === 4, '4 the clamp keeps 2-4 on a leaf-spring taildragger (9 -> 4)', keep.gear.twLeaves + ', ' + big.gear.twLeaves);
}

// 5 THE CARDS THAT MOVE, NAMED (the join's own rule on the saved rows)
{
  const ROOT = path.join(T, '..'), found = [];
  const walk = dir => { for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const rel = dir + '/' + e.name; if (e.isDirectory()) walk(rel); else if (e.name.endsWith('.json')) {
      let j; try { j = JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8')); } catch (er) { continue; }
      const P = (j.spec || j).cage || {}, sp = j.spec || j;
      if (+P.s2On && Math.round(+P.s2Leg) === 3 && Math.round(+P.s2_twLeaves || 1) >= 2 && !(sp.gear && sp.gear.twOleo) && !(+P.s2_twStyle >= 1)) found.push(rel); } } };
  walk('builds');
  const extra = found.filter(f => !MOVED.includes(f)), gone = MOVED.filter(f => !found.includes(f));
  lines.push('       cards that move: ' + found.join(', '));
  ok(!extra.length && !gone.length, '5 the cards that move are the named ones', (extra.length ? 'unnamed: ' + extra.join(', ') : '') + (gone.length ? ' no longer: ' + gone.join(', ') : ''));
}

if (SHOW || F.length) console.log(lines.join('\n'));
if (SELF) {
  console.log('GATE LEAVES selftest: ' + (F.length ? 'PASS (the mutant failed ' + F.length + ' law' + (F.length > 1 ? 's' : '') + ')' : 'FAIL (the mutant passed)'));
  process.exit(F.length ? 0 : 1);
}
console.log('GATE LEAVES: ' + (F.length ? 'FAIL (' + F.length + ')' : 'PASS'));
process.exit(F.length ? 1 : 0);
