#!/usr/bin/env node
// GATE ROCKS (WS-142, the user 30 Nov: "please make rocks placeable manually as assets").
//
// A placed rock is AFB-0220's GROUND PIECE: an objects[] record of kind 'tree' whose key names the tree pack's ROCK kind
// (src/core/trees_pack.json: coast_rocks_03/05, coast_land_rocks_02/03/04, sand_rocks_small_01 - Poly Haven CC0 - and the
// 'rocks' pack's stones). WS-142 gives the editor a 'rock' tool and inspector (premises_ui.js: the palette, size, turn,
// sink, lean, scatter n in r), the record a lean (`tilt` [rx, rz]) and a sink, the cells the lean, the hit chain its lift.
//   1 THE RECORD     compose carries sink and tilt (and nothing for a record without them); issues() refuses a wild lean
//                    or sink; the envelope round-trips every rock byte for byte
//   2 THE SCATTER    PG.rockScatter: n records within r, seeded (twice the same), the pool's keys, sizes 0.6-1.3 x
//   3 THE DRAW       PG.treeCellsOf (render_premises treeCells' grouping): N rocks of one kind in one 64 m cell are ONE list
//                    - one InstancedMesh a rung part - and their leans ride in it
//   4 THE HIT        TREE_HITS.lyingTilt: the chain over the rock's real footprint and height (a leaning one taller by its
//                    lift); and the solver: the stock aeroplane taxiing at a placed boulder on the analytic world is
//                    stopped by it (world.treeHits, as the page registers it) and runs on past the same spot without it
//   5 THE EDITOR     the objects section's 'rock' tool, its palette select, the inspector's rows, the scatter, the cells'
//                    lean and the hit chain's lift wired in the page's files
// On master none of it exists: every section fails.
//   node tools/_rocks_check.js
'use strict';
require('./_core_math_global.js');
const fs = require('fs'), path = require('path');
const T = __dirname;
const C = require(path.join(T, 'flight_core.js'));
const PG = require(path.join(T, '..', 'src', 'core', '27_premises.js'));
let bad = 0;
const check = (ok, label, note) => { console.log((ok ? '  ok   ' : '  FAIL ') + label + (note != null ? '  (' + note + ')' : '')); if (!ok) bad++; return ok; };
const f2 = (v, n = 2) => (typeof v === 'number' && isFinite(v)) ? v.toFixed(n) : String(v);

// the pack's rocks (the same table trees.js lists: key = collection | subject)
const PACK = JSON.parse(fs.readFileSync(path.join(T, '..', 'src', 'core', 'trees_pack.json'), 'utf8'));
const ROCKS = [];
for (const c of PACK.collections) if (c.kind === 'rock') for (const s of c.subjects || []) ROCKS.push({ key: c.name + '|' + s.name, bb: s.bb, col: c.name });
const boulder = ROCKS.find(r => r.col === 'coast_rocks_05'), slab = ROCKS.find(r => r.col === 'sand_rocks_small_01');
check(ROCKS.length >= 6 && !!boulder && !!slab, 'the tree pack has its rocks (' + [...new Set(ROCKS.map(r => r.col))].join(', ') + ')', ROCKS.length + ' subjects');

// ---- 1 THE RECORD ---------------------------------------------------------------------------------------------------
console.log('1 THE RECORD');
const synth = { id: 'synth', terrainH: (x, z) => 2 + 0.01 * x, waterH: () => -10 };
const rec0 = { v: 2, seed: 3, frame: { kind: 'free', extent: null, anchors: { '*': { x: 0, z: 0, yaw: 0 } } }, layers: { objects: [
  { id: 'o1', kind: 'tree', key: boulder.key, x: 10, z: 5, size: 1.2, yaw: 0.5 },
  { id: 'o2', kind: 'tree', key: boulder.key, x: 20, z: 8, size: 0.8, yaw: 1.1, sink: 0.25 },
  { id: 'o3', kind: 'tree', key: slab.key, x: 30, z: 12, size: 1.5, yaw: 2.0, tilt: [0.2, -0.1] },
  { id: 'o4', kind: 'tree', key: 'sapling_deciduous|x', x: 40, z: 3, yaw: 0.3 } ] } };
const rec = PG.normalise(JSON.parse(JSON.stringify(rec0)));
check(PG.issues(rec).length === 0, 'a record of placed rocks has no issue', PG.issues(rec).join(' / '));
let O = null; try { O = PG.compose(rec, synth, {}); } catch (e) { check(false, 'the record composes', e.message); }
if (O) {
  const T1 = id => O.records.trees.find(t => t.id === id);
  check(T1('o1') && T1('o1').sink === 0 && !('tilt' in T1('o1')) && T1('o1').size === 1.2, 'a rock without sink or lean composes as before (sink 0, no tilt key)', JSON.stringify(T1('o1')));
  check(T1('o2') && T1('o2').sink === 0.25, 'its sink reaches the composed record', T1('o2') && T1('o2').sink);
  check(T1('o3') && Array.isArray(T1('o3').tilt) && T1('o3').tilt[0] === 0.2 && T1('o3').tilt[1] === -0.1, 'its lean reaches the composed record', JSON.stringify(T1('o3') && T1('o3').tilt));
  check(T1('o4') && !('tilt' in T1('o4')) && T1('o4').sink === 0, 'a tree record is untouched');
}
const wild = JSON.parse(JSON.stringify(rec)); wild.layers.objects[2].tilt = [1.2, 0]; wild.layers.objects[1].sink = -1;
const wi = PG.issues(wild);
check(wi.some(t => /o3: tilt/.test(t)) && wi.some(t => /o2: sink/.test(t)), 'issues() refuses a wild lean and a negative sink', wi.join(' / '));
const text = PG.envelope('rocks', rec, null, null), back = PG.unwrap(text).rec;
check(JSON.stringify(back.layers.objects) === JSON.stringify(rec.layers.objects), 'the save round-trips every rock byte for byte (envelope -> unwrap)');

// ---- 2 THE SCATTER --------------------------------------------------------------------------------------------------
console.log('2 THE SCATTER');
const hasScatter = typeof PG.rockScatter === 'function';
check(hasScatter, 'PG.rockScatter exists');
if (hasScatter) {
  const base = rec.layers.objects[0], pool = ROCKS.filter(r => r.col === 'rocks').map(r => r.key);
  const A = PG.rockScatter(base, 12, 10, null), B = PG.rockScatter(base, 12, 10, null), M = PG.rockScatter(base, 9, 6, pool);
  check(A.length === 12 && JSON.stringify(A) === JSON.stringify(B), 'twelve records, the same twice (seeded by the rock\'s id)');
  check(A.every(r => Math.hypot(r.x - base.x, r.z - base.z) <= 10 + 1e-6 && r.kind === 'tree' && r.key === base.key && r.size >= 0.6 * base.size - 1e-6 && r.size <= 1.3 * base.size + 1e-6),
        'every one within 10 m, the base\'s rock, 0.6-1.3 x its size', 'farthest ' + f2(Math.max(...A.map(r => Math.hypot(r.x - base.x, r.z - base.z)))) + ' m');
  check(M.length === 9 && M.every(r => pool.indexOf(r.key) >= 0) && new Set(M.map(r => r.key)).size > 1, 'a mixed scatter draws its pool\'s rocks', new Set(M.map(r => r.key)).size + ' kinds');
  const R2 = PG.normalise(JSON.parse(JSON.stringify(rec))); A.forEach((r, i) => R2.layers.objects.push(Object.assign({ id: 's' + i }, r)));
  check(PG.issues(R2).length === 0, 'the scattered record has no issue', PG.issues(R2).slice(0, 2).join(' / '));
}

// ---- 3 THE DRAW -----------------------------------------------------------------------------------------------------
console.log('3 THE DRAW');
const hasCells = typeof PG.treeCellsOf === 'function';
check(hasCells, 'PG.treeCellsOf exists (render_premises treeCells\' grouping)');
if (hasCells) {
  const F = PG.frameOf({ frame: { anchors: { '*': { x: 0, z: 0, yaw: 0 } } } }, synth);
  const many = []; for (let i = 0; i < 25; i++) many.push({ id: 'r' + i, key: boulder.key, x: 2 + (i % 5) * 12, z: 2 + Math.floor(i / 5) * 12, size: 1, yaw: i, y: 2, sink: 0, tilt: i % 3 ? null : [0.1, 0] });
  many.push({ id: 'q', key: slab.key, x: 30, z: 30, size: 1, yaw: 0, y: 2 });
  const cells = PG.treeCellsOf(many, F, 64);
  const c = [...cells.values()][0];
  check(cells.size === 1 && c.keys.size === 2 && c.keys.get(boulder.key).length === 25, '25 boulders + a slab in one 64 m cell: ONE list a kind (one InstancedMesh a rung part each)', cells.size + ' cell(s), ' + (c ? c.keys.size : 0) + ' kind(s)');
  check(c.keys.get(boulder.key).filter(e => e[5]).length === 9, 'the leaning ones carry their lean into the instance list');
  const RP = fs.readFileSync(path.join(T, '..', 'src', 'viewer', 'render_premises.js'), 'utf8');
  check(/PG\.treeCellsOf\(trees, F, CELL\)/.test(RP) && /qt\.setFromEuler\(eu\.set\(e\[5\]\[0\], 0, e\[5\]\[1\]\)\)/.test(RP), 'the page\'s cells ARE that grouping, the lean turned after the yaw');
}

// ---- 4 THE HIT ------------------------------------------------------------------------------------------------------
console.log('4 THE HIT');
const TH = C.TREE_HITS, hasTilt = !!(TH && TH.lyingTilt);
check(hasTilt, 'TREE_HITS.lyingTilt exists');
if (hasTilt) {
  const bb = boulder.bb, s = 1.5, x = 100, z = 50, foot = 3;
  const L0 = TH.lying(bb, s, false, x, z, foot, 0.4), Lz = TH.lyingTilt(bb, s, false, x, z, foot, 0.4, null), Lt = TH.lyingTilt(bb, s, false, x, z, foot, 0.4, [0.3, 0]);
  check(JSON.stringify(L0) === JSON.stringify(Lz), 'unleant: lying\'s chain to the bit');
  const top = (bb[4] - bb[1]) * s, lift = 0.5 * Math.max(bb[3] - bb[0], bb[5] - bb[2]) * s * Math.sin(0.3);
  check(Lt.length === L0.length && Lt.every((q, i) => Math.abs(q[4] - L0[i][4] - lift) < 1e-9), 'leaning 0.3 rad: the same chain, its top lifted ' + f2(lift) + ' m');
  const H = TH.make(); H.set('prem', [].concat(...L0));
  const ext = Math.max(bb[3] - bb[0], bb[5] - bb[2]) * s / 2;
  check(H.at(x, foot + 0.5 * top, z) > 0 && H.at(x, foot + 0.9 * top + 0.5, z) === 0 && H.at(x + ext + 2.5, foot + 0.5, z + ext + 2.5) === 0,
        'the chain holds the rock\'s middle, not the air over it nor the ground beside it', 'footprint ' + f2(2 * ext) + ' m, top ' + f2(0.9 * top) + ' m');
  // the solver: the stock aeroplane at taxi power at a boulder 40 m ahead on HOME (nose -x) - stopped by it; without it, past
  const runAt = rock => {
    const W = C.makeWorld(), d = C.buildGen(C.genMigrateSpec(JSON.parse(JSON.stringify(C.GEN_DEFAULT))));
    const sim = C.makeSim(d, W); sim.reset(0);
    if (rock) { const g = W.terrainH(-40, 0); W.treeHits.set('prem', [].concat(...TH.lyingTilt(boulder.bb, 1.5, false, -40, 0, g - 0.05, Math.PI / 2, null))); }
    let xMin = Infinity, hit = 0;
    for (let k = 0; k < 40 * 60; k++) { sim.ctl.thr = 0.35; sim.ctl.brake = 0; sim.step(1 / 60); const c = sim.cgPos(); xMin = Math.min(xMin, c[0]); if (xMin < -60) break; }
    const D = sim.damage ? sim.damage() : null;
    return { xMin, breaks: D ? D.breaks : 0, yields: D ? D.yields : 0 };
  };
  const free = runAt(false), met = runAt(true);
  check(free.xMin < -50, 'without the rock the aeroplane taxies past its spot', 'CG reaches x ' + f2(free.xMin, 1));
  check(met.xMin > -45 || met.breaks > 0, 'with the rock it is stopped by it (or breaks on it): the solver meets a placed rock', 'CG reaches x ' + f2(met.xMin, 1) + ', ' + met.breaks + ' members broken, ' + met.yields + ' yielded');
}

// ---- 5 THE EDITOR ---------------------------------------------------------------------------------------------------
console.log('5 THE EDITOR');
const UI = fs.readFileSync(path.join(T, '..', 'src', 'viewer', 'premises_ui.js'), 'utf8');
check(/tools: \['select', 'prop', 'rock',/.test(UI) && /if \(kind === 'rock'\)/.test(UI) && /for \(const kind of \['prop', 'rock',/.test(UI), 'the OBJECTS section has a rock tool, its keys (treeList(\'rock\')) and its palette select');
check(/function rockRows\(e, id, ed\)/.test(UI) && /'sink into the ground \(m\)'/.test(UI) && /lean forward \/ back/.test(UI) && /PG\.rockScatter\(e, SCAT\.n, SCAT\.r, pool\)/.test(UI), 'the inspector: rock, size, turn, sink, lean, scatter n in r');
const RP2 = fs.readFileSync(path.join(T, '..', 'src', 'viewer', 'render_premises.js'), 'utf8');
check(/TREE_HITS\.lyingTilt \|\| TREE_HITS\.lying\)\(g\.bb, s, g\.sticks/.test(RP2), 'the page\'s hit chain for a placed rock takes its lean');

console.log('GATE ROCKS: ' + (bad ? 'FAIL (' + bad + ')' : 'PASS'));
process.exit(bad ? 1 : 0);
