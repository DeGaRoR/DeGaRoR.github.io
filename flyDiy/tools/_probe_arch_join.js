#!/usr/bin/env node
// PROBE ONLY (* Planes, 10 Dec; never lands): GATE ARCHETYPES' two glider reds, each card flown twice by the gate's own fly():
//   BAKE   the gate's aeroplane: designBake + the headless drawn tail (pre-join)
//   JOINED the game's aeroplane: the same bake through the load door (_load_build.js gameSpecFull), GATE TOW's way
// node tools/_probe_arch_join.js --cards=archaeopteryx,ls4,motorglider
'use strict';
const fs = require('fs'), path = require('path'), GF = path.join(__dirname, '_arch_check.js');
let src = fs.readFileSync(GF, 'utf8').replace(/^#!.*\n/, '');
const cut = src.indexOf("if (!process.argv.includes('--selftest')) {");
if (cut < 0) throw new Error('the gate changed: no run block');
src = src.slice(0, cut);
const RQ = require('module').createRequire(GF);
const { D, TH, CORE, fly } = new Function('require', 'module', 'exports', '__dirname', '__filename', 'process',
  src + '\n;return { D, TH, CORE, fly };')(RQ, { exports: {} }, {}, __dirname, GF, process);
const LB = require('./_load_build.js');
const keys = (process.argv.find(x => x.startsWith('--cards=')) || '--cards=archaeopteryx,ls4,motorglider,caravan').slice(8).split(',');
const J = JSON.stringify, r3 = x => typeof x === 'number' ? +x.toFixed(3) : x;
function show(tag, spec) {
  const def = CORE.buildGen(spec), p = def.params || {}, g = spec.gear || {}, f = spec.fuselage || {};
  console.log(`  ${tag} engines ${J(spec.engines)} nEngines ${p.nEngines}`);
  console.log(`  ${tag} gear ${J({ type: g.type, mono: g.mono, ul: g.ul, track: r3(g.track), x: r3(g.x), y: r3(g.y), twX: r3(g.twX), twY: r3(g.twY), wheelR: r3(g.wheelR) })} hangX ${J(f.hangX)} tailArm ${r3(f.tailArm)}`);
  const sim = CORE.makeSim(def, CORE.makeWorld()); sim.reset(0);
  for (let i = 0; i < 600; i++) sim.step(1 / 60);
  let m = 0; const c = [0, 0, 0], M = sim.m || def.m;
  if (M && sim.p) { for (let i = 0; i < M.length; i++) { m += M[i]; for (let k = 0; k < 3; k++) c[k] += M[i] * sim.p[3 * i + k]; } }
  const xA = sim.axes()[0];
  console.log(`  ${tag} settled: mass ${m ? m.toFixed(1) : '?'} kg, nose axis ${J(Array.from(xA).map(r3))}, stats ${J(sim.stats()).slice(0, 260)}`);
  try { const s = CORE.genShakedown(def); console.log(`  ${tag} shakedown ${J(s, (k, v) => typeof v === 'number' ? r3(v) : v).slice(0, 900)}`); } catch (e) { console.log(`  ${tag} shakedown threw ${e.message}`); }
}
for (const key of keys) {
  const a = D.ARCHETYPES.find(x => x.key === key);
  console.log(`=== ${key}`);
  const variants = [
    ['BAKE', () => { const s = D.designBake(a.sel, a.over), full = D.designFull(a.sel, a.over).full, tb = TH.tailBuild(full, { level: 2 }); if (!tb.approx.length) TH.tailApply(s, TH.tailRows(tb)); return s; }],
    ['JOINED', () => { const s0 = D.designBake(a.sel, a.over); return CORE.genMigrateSpec(LB.gameSpecFull({ v: s0.v, birth: 1, spec: s0 }).spec); }],
  ];
  // FILE: the saved aeroplane a player gets from the card (15 Dec)
  const file = { archaeopteryx: "builds/archaeopteryx_2026-11-10.json" }[key];
  if (file) variants.push(["FILE", () => CORE.genMigrateSpec(LB.loadBuild(file).spec)]);
  if (process.argv.includes('--joined')) variants.splice(0, variants.length, variants[1]);
  for (const [tag, mk] of variants) {
    try {
      let spec = mk(); show(tag, spec); console.log(`  ${tag} FUEL ${J(spec.fuel)} ${J(((spec.energy || {}).vessels || []).map(v => [v.bay, Math.round(v.capacity)]))}`);
      if (process.argv.includes('--half') && spec.fuel && spec.fuel.litres > 0) spec = CORE.genSpecAtFuel(spec, spec.fuel.litres / 2);
      const r = fly(spec, 900);
      console.log(`  ${tag} FLIGHT outcome ${r.report.outcome} phase ${r.phase} t ${r.t.toFixed(0)} s nan ${r.nan}`);
      for (const v of r.report.verdicts) console.log(`  ${tag}   ${v.t} s  ${v.code}  ${v.note}`);
    } catch (e) { console.log(`  ${tag} THREW ${e.stack}`); }
  }
}
