#!/usr/bin/env node
// GATE CARDOPEN (15 Dec 2026, * Planes with REDS): EVERY STOCK CARD, OPENED THROUGH THE LOAD DOOR, IS THE AEROPLANE ITS CARD ASKS FOR.
// Two faults stood behind a Caravan that would not move, and no gate opened every card as the game does:
//   - a card that names `fuel.litres` and no vessel list was given the default 45 L nose tank (the load door called the energy
//     layer without the spec): 1257 L in the wing became 46 L in the nose, 1793 -> 1078 kg;
//   - its drawn gear stood the 2.7 m propeller 0.31 m into the ground: the engine seized on the first step.
// ROWS, per card (tools/_load_build.js gameSpecFull with the birth flag - the game's own door - then the core):
//   FUEL   the litres the joined aeroplane carries against the litres the core resolves the card to (within 3 %)
//   TANK   the bays they are in: the card's own
//   MASS   the fuel's weight aboard against the card's (within 3 %): weight goes wrong with either of the two above
//   PROP   after 600 settling steps no propeller has struck the ground and no engine is seized
// A card over the core's cap per tank is judged against the capped litres and SAID (the cap is the core's rule, not the door's).
// node tools/_cardopen_check.js [--only=caravan,rv] [--shard=i/n] [--json out.json] [--selftest]
'use strict';
const fs = require('fs'), path = require('path'), T = __dirname;
const C = require('./flight_core.js');
let D = null;   // the cards, with the panel's rows loaded (the bake composes the cage): _bake_joined.js loadPanel
const arg = k => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : null; };
const cl = o => JSON.parse(JSON.stringify(o)), f = (x, n) => x == null || !isFinite(x) ? '?' : (+x).toFixed(n == null ? 0 : n);
const bays = s => [...new Set(((s.energy || {}).vessels || []).filter(v => v && +v.capacity > 0 && !v.unmounted).map(v => v.bay))].sort();
const TOL = 0.03;

// the judge, apart from the measuring: the selftest feeds it the faults
function judge(m) {
  const bad = [], near = (a, b) => Math.abs(a - b) <= Math.max(0.5, TOL * Math.max(a, b));
  if (m.threw) { bad.push(['OPEN', 'the load door threw: ' + m.threw]); return bad; }
  if (!near(m.card.litres, m.open.litres)) bad.push(['FUEL', f(m.card.litres) + ' L on the card, ' + f(m.open.litres) + ' L in the aeroplane']);
  if (m.card.litres > 0 && m.card.bays.join() !== m.open.bays.join()) bad.push(['TANK', 'the card\'s ' + m.card.bays.join('+') + ', the aeroplane\'s ' + (m.open.bays.join('+') || 'none')]);
  if (!near(m.card.fuelKg, m.open.fuelKg)) bad.push(['MASS', f(m.card.fuelKg) + ' kg of fuel on the card, ' + f(m.open.fuelKg) + ' kg aboard (' + f(m.card.kg) + ' -> ' + f(m.open.kg) + ' kg)']);
  // (no engine, no propeller to ask about: the strike the solver recorded for one is GATE ENGINELESS's row C2)
  if (!m.none && m.open.strike) bad.push(['PROP', 'the propeller is in the ground at t ' + f(m.open.strike.t, 3) + ' s' + (m.open.strike.bite ? ', ' + f(100 * m.open.strike.bite) + ' cm in' : '')]);
  if (!m.none && m.open.seized) bad.push(['PROP', 'an engine is seized before the flight starts']);
  return bad;
}
function stand(spec) {
  const def = C.buildGen(cl(spec)), S = def.spec, sim = C.makeSim(def, C.makeWorld());
  sim.reset(0);
  const kg = def.nodes.reduce((a, n) => a + n.m, 0), fuelKg = sim.fuel ? +sim.fuel.kg || 0 : 0, cg = def.nodes.reduce((a, n) => a + n.m * n.p[0], 0) / kg;
  for (let i = 0; i < 600; i++) sim.step(1 / 60);
  const d = typeof sim.damage === 'function' ? sim.damage() : sim.damage, p = (d && d.prop) || d || {};
  const at = p.noseAt || p.propNoseAt || p.at || p.propAt || null;
  return { litres: (S.fuel && S.fuel.litres) || 0, bays: bays(S), kg, fuelKg, cg, strike: at ? { t: at.t, bite: at.bite || 0, what: at.what, tier: at.tier } : null,
    seized: (sim.eng || []).some(e => e && e.seized), clear: C.genShakedown ? (C.genShakedown(def) || {}).propClear : null };
}
function measure(a) {
  const m = { key: a.key, name: a.name };
  try {
    const s0 = D.designBake(a.sel, a.over), asked = (s0.fuel && +s0.fuel.litres) || 0;
    m.card = stand(C.genMigrateSpec(cl(s0))); m.card.asked = asked;
    const sp = C.genMigrateSpec(require('./_load_build.js').gameSpecFull({ v: s0.v, birth: 1, spec: s0 }).spec);
    m.open = stand(sp);
    // a sailplane (the LS4: engines[0].none) carries no tank whatever its card's starter litres say: GEN_NO_POWERPLANT
    if (sp.engines && sp.engines[0] && sp.engines[0].none) { m.none = true; Object.assign(m.card, { litres: 0, bays: [], fuelKg: 0 }); }
  } catch (e) { m.threw = String((e && e.message) || e).slice(0, 300); }
  return m;
}

if (process.argv.includes('--selftest')) {
  const good = { key: 'x', card: { litres: 1000, bays: ['wingRoot'], fuelKg: 720, kg: 1793 }, open: { litres: 1000, bays: ['wingRoot'], fuelKg: 720, kg: 1793, strike: null, seized: false } };
  const V = (o, want, top) => { const m = Object.assign(cl(good), top); Object.assign(m.open, o); const got = [...new Set(judge(m).map(b => b[0]))].sort().join(); const ok = got === want; console.log((ok ? '  ok   ' : '  FAIL ') + JSON.stringify(o) + ' -> ' + (got || 'green')); return ok; };
  const ok = [V({}, ''), V({ litres: 46, bays: ['nose'], fuelKg: 33, kg: 1078 }, 'FUEL,MASS,TANK'), V({ litres: 900, fuelKg: 648 }, 'FUEL,MASS'), V({ bays: ['nose'] }, 'TANK'),
    V({ strike: { t: 0.017, bite: 0.315 } }, 'PROP'), V({ seized: true }, 'PROP'),
    V({ strike: { t: 0.017, bite: 0.458 }, seized: true }, '', { none: true }), V({ litres: 46, fuelKg: 33 }, 'FUEL,MASS', { none: true })].every(Boolean);
  console.log('GATE CARDOPEN selftest: ' + (ok ? 'PASS' : 'FAIL')); process.exit(ok ? 0 : 1);
}
D = require('./_bake_joined.js').loadPanel().D;
const SHD = require('./_shard.js'), only = arg('only') ? arg('only').split(',') : null;
const list = D.ARCHETYPES.filter(a => !only || only.includes(a.key)).filter(() => SHD.take()), out = [];
let red = 0;
if (!list.length) { console.log('GATE CARDOPEN: FAIL (no card to open)'); process.exit(1); }
for (const a of list) {
  const m = measure(a), bad = judge(m); out.push(m); red += bad.length;
  const o = m.open, c = m.card;
  console.log((bad.length ? '  FAIL ' : '  ok   ') + a.key.padEnd(15) + (o ? f(c.litres) + ' -> ' + f(o.litres) + ' L, ' + (c.bays.join('+') || 'none') + ' -> ' + (o.bays.join('+') || 'none') + ', ' + f(c.kg) + ' -> ' + f(o.kg) + ' kg, CG ' + f(c.cg, 3) + ' -> ' + f(o.cg, 3) +
    ' m, propeller ' + f(o.clear, 2) + ' m off the ground' + (m.none ? '  [no engine]' : '') + (!m.none && c.asked > c.litres + 1 ? '  [the card asks ' + f(c.asked) + ' L: the core caps the tank]' : '') : ''));
  for (const b of bad) console.log('         ' + b[0] + '  ' + a.key + ': ' + b[1]);
}
if (arg('json')) fs.writeFileSync(arg('json'), JSON.stringify(out, null, 1));
console.log('GATE CARDOPEN: ' + (red ? 'FAIL (' + red + ')' : 'PASS') + ', ' + list.length + ' cards opened' + SHD.tag);
process.exit(red ? 1 : 0);
