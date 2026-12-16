#!/usr/bin/env node
// GATE GENFUEL (15 Dec 2026, * Planes with REDS): AN AEROPLANE FLIES WITH THE FUEL IT WAS GIVEN, IN ITS OWN TANK.
// The load door called the energy layer without the spec, so a build that names `fuel.litres` and no vessel list got the
// default 45 L nose tank: nine generated designs in ten (5, 20, 50, 65, 70, 90 or 120 L asked, 45 carried).
//   A  OFFICIAL    static: every official plane's file (builds/lists/official_planes.json) that names litres carries its tanks
//   B  GENERATED   one design per litres the generator writes, found by a fixed seed walk, opened through the game's own door
//                  (_load_build.js gameSpecFull, the birth flag): the litres, the bays and the fuel's weight are the design's
//   C  HEAVY      the PC-6 on skis (a test copy) asked for 1257 L with no tank list, as its file read until 16 Dec: it carries them
//                  in its wing, up to the 1000 L one tank takes (60_gen_spec), not in the default nose tank
// The procedural cards are not opened here: they leave the game (the user, 15 Dec).
// node tools/_genfuel_check.js [--shard=i/n] [--only=<litres>] [--selftest]
'use strict';
const fs = require('fs'), path = require('path'), T = __dirname, ROOT = path.join(T, '..');
const C = require('./flight_core.js');
const arg = k => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : null; };
const cl = o => JSON.parse(JSON.stringify(o)), f = (x, n) => x == null || !isFinite(x) ? '?' : (+x).toFixed(n == null ? 0 : n);
const live = s => ((s.energy || {}).vessels || []).filter(v => v && +v.capacity > 0 && !v.unmounted);
const TOL = 0.03;

// the judges, apart from the measuring: the selftest feeds them the faults
function judge(m) {
  const bad = [], near = (a, b) => Math.abs(a - b) <= Math.max(0.5, TOL * Math.max(a, b));
  if (m.threw) return [['OPEN', 'the load door threw: ' + m.threw]];
  if (!near(m.asked.litres, m.open.litres)) bad.push(['FUEL', f(m.asked.litres) + ' L asked, ' + f(m.open.litres) + ' L in the aeroplane']);
  if (m.asked.bays.join() !== m.open.bays.join()) bad.push(['TANK', m.asked.bays.join('+') + ' asked, ' + (m.open.bays.join('+') || 'none') + ' in the aeroplane']);
  if (!near(m.asked.fuelKg, m.open.fuelKg)) bad.push(['MASS', f(m.asked.fuelKg) + ' kg of fuel asked, ' + f(m.open.fuelKg) + ' kg aboard']);
  return bad;
}
const fileOk = s => !(s.fuel && +s.fuel.litres > 0) || (s.energy || {}).kind === 'battery' || live(s).length > 0;
const HEAVY = { file: 'tools/fixtures/test_copies/pc6_skis.json', litres: 1257, oneTank: 1000 };
const heavyOk = o => !!o && o.bays.join() === 'wingRoot' && Math.abs(o.litres - HEAVY.oneTank) <= 0.5 && o.fuelKg > 0.65 * HEAVY.oneTank;
function tanks(spec) {
  const def = C.buildGen(cl(spec)), S = def.spec, sim = C.makeSim(def, C.makeWorld()); sim.reset(0);
  return { litres: (S.fuel && S.fuel.litres) || 0, bays: [...new Set(live(S).map(v => v.bay))].sort(), fuelKg: sim.fuel ? +sim.fuel.kg || 0 : 0, kg: def.nodes.reduce((a, n) => a + n.m, 0) };
}

if (process.argv.includes('--selftest')) {
  const good = { asked: { litres: 120, bays: ['nose'], fuelKg: 86 }, open: { litres: 120, bays: ['nose'], fuelKg: 86 } };
  const V = (o, want) => { const m = cl(good); Object.assign(m.open, o); const got = judge(m).map(b => b[0]).sort().join(), ok = got === want; console.log((ok ? '  ok   ' : '  FAIL ') + JSON.stringify(o) + ' -> ' + (got || 'green')); return ok; };
  const F = (s, want, what) => { const ok = fileOk(s) === want; console.log((ok ? '  ok   ' : '  FAIL ') + what); return ok; };
  const ok = [V({}, ''), V({ litres: 45, fuelKg: 32 }, 'FUEL,MASS'), V({ bays: ['wingRoot'] }, 'TANK'), V({ litres: 0, bays: [], fuelKg: 0 }, 'FUEL,MASS,TANK'),
    F({ fuel: { litres: 45 } }, false, 'a file naming litres with no tank is caught'), F({ fuel: { litres: 45 }, energy: { vessels: [{ bay: 'nose', capacity: 45 }] } }, true, 'a file with its tank passes'),
    F({ fuel: { litres: 0 } }, true, 'a sailplane\'s file passes'),
    ...[[{ litres: 1000, bays: ['wingRoot'], fuelKg: 720 }, true, 'the heavy load in the wing passes'], [{ litres: 144, bays: ['nose'], fuelKg: 104 }, false, 'the heavy load cut to a nose tank is caught']]
      .map(([o, want, what]) => { const ok = heavyOk(o) === want; console.log((ok ? '  ok   ' : '  FAIL ') + what); return ok; })].every(Boolean);
  console.log('GATE GENFUEL selftest: ' + (ok ? 'PASS' : 'FAIL')); process.exit(ok ? 0 : 1);
}
const SHD = require('./_shard.js');
let red = 0;
const say = (ok, m) => { console.log((ok ? '  ok   ' : '  FAIL ') + m); if (!ok) red++; };
if (SHD.take()) {
  const rows = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds/lists/official_planes.json'), 'utf8')).rows;
  const all = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds/lists/plane_lists.json'), 'utf8')).planes, bad = []; let n = 0;
  for (const r of rows) { const p = all.find(q => q.n === r); if (!p || !p.file) continue; n++;
    const j = JSON.parse(fs.readFileSync(path.join(ROOT, p.file), 'utf8')); if (!fileOk(j.spec || j)) bad.push(r + ' ' + p.name); }
  say(n > 20 && !bad.length, 'A every official plane that names litres carries its own tanks (' + n + ' files' + (bad.length ? '; without: ' + bad.join(', ') : '') + ')');
}
require('./_bake_joined.js').loadPanel();
const NP = require('./_new_plane.js'), LB = require('./_load_build.js'), found = new Map();
for (let i = 1; i <= 400; i++) {
  const s = NP.bake(NP.complete(NP.randomChoices(i * 7919)).choices).spec, L = (s.fuel && +s.fuel.litres) || 0;
  if (L > 0 && (s.energy || {}).kind !== 'battery' && !live(s).length && !found.has(L)) found.set(L, { seed: i * 7919, s });
}
say(found.size >= 5, 'B the seed walk found ' + found.size + ' fuel loads the generator writes: ' + [...found.keys()].sort((a, b) => a - b).join(', ') + ' L');
for (const [L, { seed, s }] of [...found].sort((a, b) => a[0] - b[0])) {
  if (!SHD.take() || (arg('only') && +arg('only') !== L)) continue;
  const m = {};
  try { m.asked = tanks(C.genMigrateSpec(cl(s))); m.open = tanks(C.genMigrateSpec(LB.gameSpecFull({ v: s.v, birth: 1, spec: s }).spec)); } catch (e) { m.threw = String((e && e.message) || e).slice(0, 300); }
  const bad = judge(m), o = m.open;
  say(!bad.length, 'B a generated design with ' + L + ' L (seed ' + seed + ')' + (o ? ': ' + f(o.litres) + ' L in ' + (o.bays.join('+') || 'no tank') + ', ' + f(o.fuelKg) + ' kg of fuel, ' + f(m.asked.kg) + ' -> ' + f(o.kg) + ' kg' : ''));
  for (const b of bad) console.log('         ' + b[0] + '  ' + b[1]);
}
if (!arg('only') && SHD.take()) {
  const j = JSON.parse(fs.readFileSync(path.join(ROOT, HEAVY.file), 'utf8')), s = cl(j.spec || j); let o = null, threw = '';
  s.fuel = Object.assign({}, s.fuel, { litres: HEAVY.litres }); delete s.energy;
  try { o = tanks(LB.gameSpec(s)); } catch (e) { threw = String((e && e.message) || e).slice(0, 200); }
  say(heavyOk(o), 'C the PC-6 on skis asked for ' + HEAVY.litres + ' L with no tank: ' + (o ? f(o.litres) + ' L in ' + (o.bays.join('+') || 'no tank') + ', ' + f(o.fuelKg) + ' kg of fuel, ' + f(o.kg) + ' kg' : threw));
}
console.log('GATE GENFUEL: ' + (red ? 'FAIL (' + red + ')' : 'PASS')); process.exit(red ? 1 : 0);
