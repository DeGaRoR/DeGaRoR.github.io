// GATE PROPCLEAR (WS-333, * Deform for A0, 13 Dec) - EVERY PROPELLER CLEARS THE GROUND AT REST. The joined Beaver's
// taxi break (Pilot's taxi-4, The Ridge, a slow braked circle) was no load: its disc sat 11-15 cm INTO the ground in
// the three-point attitude (the PERF STUDY's 2.59 m 2B20 on the cage's default leg, s1Drop 0.45), the soft turf's
// 10 cm allowance (genDriveTurf) took it to t 25 s, a brake and the power ramp tipped the nose 4 cm, the drive struck
// (30_solver driveFrame: brush, then separation - 35 % of a blade) and the lost blade's m e w^2 (87 kN at 1580 rpm)
// shook the engine mount apart. On master the card dug standing still.
// Per card (every archetype with a disc, the validated builds): settled on the flat analytic world, braked, 4 s; then
// the disc's least clearance over the ground for 0.5 s - the drive's own reading (damage().drive[k].gapMin, the disc's
// lowest point in its plane over terrainH). Each must clear MIN (soft turf's allowance: a disc under it digs on the first
// bump). PINNED: a card already known short, by name, with its owner and the gap it stands at - never a lowered bar;
// a pinned card that now clears FAILS until its pin is dropped. The Beaver also holds its type's three-point clearance.
// Floats sit on the water: not this row. ~2 min. node tools/_propclear_check.js
'use strict';
const L = require('./_treecrash_lib.js'), C = L.core(), LB = require('./_load_build.js'), DS = require('./_cage_design.js');
const TPL = require('./_test_planes.js');   // the test planes (archetypes retired, tools only)
const MIN = 0.10;
// the type's own figure where the card is a recreation of one (A0 13 Dec: "keep 'beaver' looking like a DHC-2"): the
// DHC-2's 8 ft 6 in prop clears ~25 cm in the three-point attitude; the row holds 0.22 (the tyres' and oleos' sag)
const TYPE = { beaver: 0.22 };
// WS-335 (* Planes, A0 13 Dec): each checked on the game's own taxi rig first, then a fix or a reason of its own
const PIN = {
  da62: { gap: -0.13, why: 'the wing engines\' discs (WS-335)' },
  ls4: { gap: -0.30, why: 'folding prop not modelled, garage gap (A0) - WS-335' },
  caravan: { gap: -0.32, why: 'struck in the settle (separation) - WS-335' },
  spitfire: { gap: -0.89, why: 'WIP card: its gear lands with the Spitfire match (REF_MATCH s10) - WS-335' },
  pittsAlike: { gap: -0.67, why: 'noses over under the brakes in this rig - WS-335' },
  skymaster: { gap: -0.03, why: 'the rear (pusher) disc, three-point - WS-335' },
};
// a CAR (CAR-1: it drives on the ground vehicle's physics, its drive disc is no propeller - * Planes / A0 13 Dec): out
// of this row while its card says it is a car; a card no longer blocked as one comes back in
const CARS = { roadster: /\bcar\b/i };
const FLOATS = new Set(['floats', 'twinFloats']);   // (the validated floatplanes: on the water, not built here)
let fails = 0;
const row = (id, ok, msg) => { console.log((ok ? 'ok   ' : 'FAIL ') + id.padEnd(14) + ' ' + msg); if (!ok) fails++; };
const fromArch = a => { const s0 = DS.designBake(a.sel, a.over); return C.buildGen(C.genMigrateSpec(LB.gameSpecFull({ v: s0.v, birth: 1, spec: s0 }).spec)); };
const CARDS = [
  ...TPL.of(DS).TEST_PLANES.map(a => ({ id: a.key, def: () => fromArch(a) })),
  ...Object.keys(LB.VALIDATED).filter(k => !TPL.of(DS).TEST_PLANES.some(a => a.key === k)).map(k => ({ id: k, def: () => L.defOf(k) })),
];
console.log('GATE PROPCLEAR: ' + CARDS.length + ' cards, each disc >= ' + MIN + ' m over the ground braked at rest');
const seen = new Set();
for (const cd of CARDS) {
  if (CARS[cd.id]) { const a = TPL.of(DS).TEST_PLANES.find(x => x.key === cd.id), still = a && CARS[cd.id].test(a.blocked || '');
    if (still) { console.log('  --   ' + cd.id.padEnd(14) + ' a car (CAR-1, no propeller): not this row'); continue; }
    row(cd.id, false, 'no longer blocked as a car: drop it from CARS'); continue; }
  if (FLOATS.has(cd.id)) { console.log('  --   ' + cd.id.padEnd(14) + ' on floats (the water): not this row'); continue; }
  let def;
  try { def = cd.def(); } catch (e) { row(cd.id, false, 'did not build: ' + e.message); continue; }
  if (def.parts && def.parts.floats) { console.log('  --   ' + cd.id.padEnd(14) + ' on floats (the water): not this row'); continue; }
  const s = C.makeSim(Object.assign({}, def, { params: Object.assign({}, def.params, { damage: true }) }), C.makeWorld());
  s.reset(0); if (s.stance) s.stance();
  const dr = s.damage() && s.damage().drive;
  if (!dr || !dr.length) { console.log('  --   ' + cd.id.padEnd(14) + ' no disc'); continue; }
  for (let i = 0; i < 240; i++) { s.ctl.brake = 1; s.step(1 / 60); }
  const settle = dr.map(d => d.gapMin);
  for (const d of dr) d.gapMin = Infinity;
  for (let i = 0; i < 30; i++) { s.ctl.brake = 1; s.step(1 / 60); }
  // (a disc that struck and stopped in the settle is read no more - driveFrame skips a separated, seized one: its
  // settle's least clearance stands)
  const gaps = dr.map((d, k) => Number.isFinite(d.gapMin) ? d.gapMin : settle[k]), g = Math.min(...gaps), pin = PIN[cd.id], need = Math.max(MIN, TYPE[cd.id] || 0);
  const ax = s.axes(), pitch = -Math.asin(Math.max(-1, Math.min(1, ax[0][1]))) * 180 / Math.PI;
  const msg = 'disc ' + (gaps.length > 1 ? gaps.map(x => x.toFixed(3)).join(' / ') : g.toFixed(3)) + ' m over the ground, pitch ' + pitch.toFixed(1) + ' deg' +
    (dr.some(d => d.strike) ? ', struck (' + dr.map(d => d.strike || '-').join(' / ') + ')' : '');
  seen.add(cd.id);
  if (pin) row(cd.id, g < need && g >= pin.gap - 0.02,
    msg + '; PINNED at ' + pin.gap + ' (' + pin.why + ')' + (g >= need ? ' - it clears now: drop the pin' : g < pin.gap - 0.02 ? ' - WORSE than its pin' : ''));
  else row(cd.id, g >= need, msg + '; needs >= ' + need + (TYPE[cd.id] ? ' (its type\'s three-point clearance)' : ''));
}
for (const k of Object.keys(PIN)) if (!seen.has(k)) row(k, false, 'pinned but not measured (renamed or gone): drop the pin');
console.log('GATE PROPCLEAR: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);
