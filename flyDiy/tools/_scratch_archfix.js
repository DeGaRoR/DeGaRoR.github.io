// SCRATCH (WS-561, never lands): the smallest change that puts the Archaeopteryx-alike's static margin at >= +5 % MAC at
// the drawn loading (A0, 24 Dec: "the battery or pilot station moved forward (cm), or nose ballast (kg and what it costs in
// climb), with the shakedown + the launch circuits re-flown"). Reads the archetype exactly as GATE ARCHETYPES does
// (designBake + the drawn tail, headless), then tries, one at a time:
//   A  the traction pack's vessel: every bay the aeroplane has, at along 0 / 0.5 / 1 (the station the garage moves)
//   B  the 12 V battery placed by hand (systems.battPlace st 0..0.85, floor)
//   C  the wing's station (cage.wgDx, the drawn 0.5 -> forward... both ways, 0.1 steps) - moves the drawing, information
//   D  a point mass at the nose (no ballast row exists since the water tanks replaced it, 15 Nov): kg for +5 %, analytic
// and for every option that reaches +5 %: the shakedown (climb, take-off run) and the gate's own circuit, flown.
// run from flyDiy/: node tools/_scratch_archfix.js [--fly]
'use strict';
const path = require('path'), T = __dirname;
const C = require(path.join(T, 'flight_core.js'));
for (const k of Object.keys(C)) global[k] = C[k];
require(path.join(T, 'pilot_trace.js')).loadPanel();
const D = require(path.join(T, '_cage_design.js'));
const TH = require(path.join(T, '_tail_headless.js'));
const A = D.ARCHETYPES.find(a => a.key === 'archaeopteryx');
const FLY = process.argv.includes('--fly');
const clone = o => JSON.parse(JSON.stringify(o));
const pc = v => (Number.isFinite(v) ? (100 * v).toFixed(2) + ' %' : '-');

function bake(over) {
  const spec = D.designBake(A.sel, over || A.over);
  let note = 'rule tail';
  try {
    const full = D.designFull(A.sel, over || A.over).full;
    const tb = TH.tailBuild(full, { level: 2 });
    if (!tb.approx.length) { TH.tailApply(spec, TH.tailRows(tb)); note = 'DRAWN tail'; } else note = 'rule tail: ' + tb.approx.join('; ');
  } catch (e) { note = 'rule tail (headless threw: ' + e.message + ')'; }
  return { spec, note };
}
function measure(spec) {
  const def = C.buildGen(clone(spec));
  const M = def.nodes.reduce((a, n) => a + n.m, 0);
  const sh = C.genShakedown(C.buildGen(clone(spec)));
  const E = sh.envelope || {};
  return { sm: sh.staticMargin, aft: E.staticMarginAft, worst: E.worst && E.worst.label, climb: sh.climbRate, TO: sh.TORun,
           circuit: !!sh.flyableCircuit, M, cgX: sh.cgX, npX: sh.npX, cBar: sh.cBar, xLE: sh.xLEmac,
           noseX: Math.min(...def.nodes.map(n => n.p[0])) };
}
const line = (tag, r) => console.log(tag.padEnd(44), 'SM', pc(r.sm).padStart(9), '| worst', pc(r.aft).padStart(9), (r.worst || '').padEnd(28),
  '| climb', (+r.climb).toFixed(2), 'm/s | TO', Math.round(r.TO), 'm | mass', r.M.toFixed(1), 'kg | circuit', r.circuit ? 'cleared' : 'REFUSED');

function fly(spec, maxS) {
  const world = makeWorld(), def = buildGen(spec), sim = makeSim(def, world);
  sim.reset(0);
  for (let i = 0; i < 600; i++) sim.step(1 / 60);
  const ap = makePilot(sim, def, world);
  let tEnd = maxS, nan = false;
  for (let s = 0; s < maxS * 60; s++) {
    ap.update(1 / 60); sim.step(1 / 60);
    if (sim.stats().bad) { nan = true; tEnd = s / 60; break; }
    if (ap.phase === 'STOPPED' && ap.t > 5) { tEnd = s / 60; break; }
  }
  return { outcome: ap.report.outcome, phase: ap.phase, t: tEnd, nan, verdicts: (ap.report.verdicts || []).map(v => v.t + ' s ' + v.code + ' ' + v.note) };
}
const winners = [];
function tryIt(tag, spec) {
  let r;
  try { r = measure(spec); } catch (e) { console.log(tag.padEnd(44), 'ERROR', e.message); return null; }
  line(tag, r);
  if (r.sm >= 0.05) winners.push({ tag, spec, r });
  return r;
}

const base = bake();
console.log('ARCHETYPE', A.name, '-', base.note);
const B0 = tryIt('BASE (the card as drawn)', base.spec);
console.log('  cgX', B0.cgX.toFixed(3), 'npX', B0.npX.toFixed(3), 'cBar', B0.cBar.toFixed(3), 'xLEmac', B0.xLE.toFixed(3), 'noseX', B0.noseX.toFixed(3),
  '| CG', pc((B0.cgX - B0.xLE) / B0.cBar), 'MAC, NP', pc((B0.npX - B0.xLE) / B0.cBar), 'MAC');
const cgFor5 = B0.npX - 0.05 * B0.cBar;
console.log('  for +5 % the CG must move', ((B0.cgX - cgFor5) * 100).toFixed(1), 'cm forward, a moment of', (B0.M * (B0.cgX - cgFor5)).toFixed(1), 'kg.m');

// A the traction pack
const E = base.spec.energy || {};
console.log('\nA. ENERGY', E.kind, 'vessels', JSON.stringify(E.vessels));
const bays = Object.keys(C.GEN_BAYS || {});
(E.vessels || []).forEach((v, vi) => {
  for (const bay of bays) for (const along of [0, 0.5, 1]) {
    const s = clone(base.spec); Object.assign(s.energy.vessels[vi], { bay, along });
    tryIt('A vessel ' + vi + ' -> ' + bay + ' along ' + along, s);
  }
});
// B the 12 V battery by hand
console.log('\nB. 12 V battery (systems.battPlace)', JSON.stringify((base.spec.systems || {}).battPlace || null), '| elec', JSON.stringify((base.spec.systems || {}).elec || null));
for (const st of [0, 0.1, 0.2, 0.3, 0.5, 0.85]) {
  const s = clone(base.spec); s.systems = s.systems || {}; s.systems.battPlace = { st, y: 0 };
  tryIt('B battPlace st ' + st, s);
}
// C the wing's station (moves the drawing: information only)
const c0 = (A.over.cage || {}).wgDx;
console.log('\nC. the wing station, cage.wgDx (drawn', c0, ') - moves the drawing');
for (const dx of [0.0, 0.1, 0.2, 0.3, 0.4, 0.6, 0.7, 0.8]) {
  const o = clone(A.over); o.cage = Object.assign({}, o.cage, { wgDx: dx });
  try { tryIt('C wgDx ' + dx, bake(o).spec); } catch (e) { console.log('C wgDx ' + dx, 'ERROR', e.message); }
}
// D a point mass at the nose, analytic
const xn = B0.noseX + 0.05, mD = B0.M * (B0.cgX - cgFor5) / (cgFor5 - xn);
console.log('\nD. a point mass 5 cm inside the nose (x', xn.toFixed(3), '):', mD.toFixed(1), 'kg for +5 % (no ballast row: the water tanks replaced it, 15 Nov)');
console.log('   climb, roughly: the climb rate scales as excess power over weight -', (B0.climb * B0.M / (B0.M + mD)).toFixed(2), 'm/s if the excess power held (it falls further with the induced drag)');

console.log('\nWINNERS (>= +5 % drawn):', winners.length ? winners.map(w => w.tag).join(' | ') : 'none');
if (FLY) {
  console.log('\nFLIGHTS (the gate\'s circuit, 900 s bound for a glider role):');
  const r0 = fly(base.spec, 900); console.log('  BASE ->', r0.outcome, r0.phase, r0.t.toFixed(0), 's', r0.nan ? 'NaN' : ''); r0.verdicts.slice(0, 6).forEach(v => console.log('     ', v));
  for (const w of winners.slice(0, 6)) {
    const r = fly(w.spec, 900); console.log('  ' + w.tag + ' ->', r.outcome, r.phase, r.t.toFixed(0), 's', r.nan ? 'NaN' : '');
    r.verdicts.slice(0, 6).forEach(v => console.log('     ', v));
  }
}
