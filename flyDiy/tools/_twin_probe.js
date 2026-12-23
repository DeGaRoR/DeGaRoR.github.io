#!/usr/bin/env node
// _twin_probe.js (scratch, * Livery, 23 Dec; never lands): GATE ARCHETYPES' own flow on ONE archetype (default twinBush), with
// an optional cage override, printing the shakedown's balance and the circuit's verdicts. The compose / tail / shakedown /
// half-tank flight are _arch_check.js's, copied line for line, so a pass here is a pass there.
//   node tools/_twin_probe.js [--key=twinBush] [--set=wgDx:0.04,engX:..]
'use strict';
const path = require('path');
const T = __dirname;
const arg = k => (process.argv.find(x => x.startsWith('--' + k + '=')) || '').slice(k.length + 3);
function loadPanel() {
  const CORE = require(path.join(T, 'flight_core.js'));
  for (const k of Object.keys(CORE)) global[k] = CORE[k];
  const noop = function () { return this; };
  class Obj { constructor() { this.children = []; this.position = { set: noop }; this.rotation = {}; this.scale = { set: noop, setScalar: noop }; }
    add() { return this; } remove() {} traverse() {} }
  global.THREE = new Proxy({}, { get: (t, k) => { if (k === 'Vector3') return function () { return { set: noop, x: 0, y: 0, z: 0 }; }; return class extends Obj {}; } });
  global.window = { THREE: global.THREE };
  for (const f of ['_cage_parts.js', '_cage_page5.js', '_cage_gen.js', '_cage_crew.js', '_gear_kit.js', '_gear_gen.js', '_gear_page.js',
    '_cage_gear.js', '_float_gen.js', '_cage_float.js', '_fit_site.js', '_fit_gen.js', '_eng_gen.js', '_eng_mesh.js', '_eng_page.js',
    '_cowl_gen.js', '_cowl_rows.js', '_cage_cowl.js', '_cage_eng.js', '_strut_gen.js', '_boom_gen.js', '_cage_wing.js', '_cage_brace.js',
    '_fin_gen.js', '_cage_fin.js', '_cage_stab.js', '_cage_access.js', '_cage_light.js'])
    require(path.join(T, f));
  global.window.CAGE_JOIN_ENGINES = require(path.join(T, '_cage_join.js')).CAGE_JOIN_ENGINES;
}
loadPanel();
const D = require(path.join(T, '_cage_design.js')), TH = require(path.join(T, '_tail_headless.js')), CORE = require(path.join(T, 'flight_core.js'));
const { makeSim, makePilot, makeWorld, buildGen, genShakedown, genSpecAtFuel } = CORE;
const key = arg('key') || 'twinBush';
const a0 = D.ARCHETYPES.find(x => x.key === key);
if (!a0) { console.log('no archetype ' + key); process.exit(2); }
const a = JSON.parse(JSON.stringify(a0));
const set = arg('set');
if (set) for (const kv of set.split(',')) { const [k, v] = kv.split(':'); a.over = a.over || {}; a.over.cage = a.over.cage || {}; a.over.cage[k] = +v; }
const spec = D.designBake(a.sel, a.over);
try { const full = D.designFull(a.sel, a.over).full; const tb = TH.tailBuild(full, { level: 2 }); if (!tb.approx.length) TH.tailApply(spec, TH.tailRows(tb)); } catch (e) { console.log('tail: ' + e.message); }
const def = buildGen(spec), sh = genShakedown(def);
const num = o => { const r = {}; for (const k of Object.keys(o || {})) if (typeof o[k] === 'number' && isFinite(o[k])) r[k] = +o[k].toFixed(4); return r; };
const eng = (spec.engines || []).map(e => e.type).join(',');
console.log('PROBE ' + key + (set ? ' set ' + set : ' as declared') + ' | engines ' + eng + ' | mass ' + def.nodes.reduce((s, n) => s + n.m, 0).toFixed(1) + ' kg');
console.log('SHAKEDOWN ' + JSON.stringify(num(sh)));
const half = spec.fuel && spec.fuel.litres > 0 ? genSpecAtFuel(spec, spec.fuel.litres / 2) : spec;
const world = makeWorld(), d2 = buildGen(half), sim = makeSim(d2, world);
sim.reset(0); for (let i = 0; i < 600; i++) sim.step(1 / 60);
const ap = makePilot(sim, d2, world);
let tEnd = 700, nan = false;
for (let s = 0; s < 700 * 60; s++) { ap.update(1 / 60); sim.step(1 / 60);
  if (sim.stats().bad) { nan = true; tEnd = s / 60; break; }
  if (ap.phase === 'STOPPED' && ap.t > 5) { tEnd = s / 60; break; } }
console.log('FLIGHT outcome ' + ap.report.outcome + ' | phase ' + ap.phase + ' at ' + tEnd.toFixed(0) + ' s | nan ' + nan +
  ' | PASS ' + (!nan && ap.report.outcome === 'completed' && ap.phase === 'STOPPED' && tEnd < 700));
for (const v of ap.report.verdicts) console.log('   ' + v.t + ' s  ' + v.code + '  ' + v.note);
