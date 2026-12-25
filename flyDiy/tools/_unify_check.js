#!/usr/bin/env node
// GATE UNIFY (PILOT-UNIFY, 13 Nov; the user, 12 Nov: "one coherent pilot ... the modes are not new modes, they are
// abilities the pilot TRIGGERS ITSELF from its own assessment ... declined into the pilots of the story, their skills
// decide who can do what"): THE ONE PILOT, ITS ABILITIES AND THEIR TRIGGERS.
//   TABLE     the five persons (PILOT_PROFILES; the story's Stig = the expert, Megan = bush, Brian = club, Remy = student,
//             Bryce = ham-fist, 72_people's bases): STOL-qualified and glider-rated as the table says (the expert and the
//             bush pilot: both; the club pilot, the student, the ham-fist: neither)
//   STRIP     the strip decides, flown the game's way (TOUR's gameHost: the game's day, the shakedown, the line-up skip):
//             HOME > tw_ski (Skyline Altiport, short) > HOME (long). The user's Cub (list:1) and the archetype cub, the
//             expert: G1936's short law at tw_ski (a no-device taildragger: the feel stop ground-looped both Cubs there on
//             the td_probe of 13 Nov, so it is no default), the normal landing at HOME; the bush pilot and the club pilot
//             the same short law, neither STOL nor feel - each on its To, NO GROUND LOOP (the strip-decides STOL technique ground-looped both Cubs there:
//             FIT-PROCEDURE 25a25817), no fault. The Cessna 172 (list:50 F-HCSN, a trike), the expert, HOME > tw_ski
//             (380 m: short for it, longer than its landing run - East Point's 150 m is declined, G2450): the strip-decides STOL technique, no ground loop, landed there or a clean divert - flown in TAIL (below), one job
//   TAIL      the tailwind on Skyline's one way in (A0 13 Nov), list:50 HOME > tw_ski on its own 8 kt / 250 deg day - its CONTRACT
//             since WS-676 (A0 25 Dec: the user's DARE 17 Nov and WS-112 30 Nov): (a) said with its numbers before the final, (b) the
//             energy plan flown, (c) the landing measured - contact, nothing broken, on the strip; TAILK its three mutants (pure)
//   GLIDE     the glider rating decides: the motorglider, its motor off 280 m over Jolene, sent to Jolene - the expert
//             (rated) flies the glider's circuit to its To ('completed'); the club pilot (unrated) has an EMERGENCY
//             (said so, 'forced-landing') and lands on the field the glide reaches
//   EMERG     every person glides a powered aeroplane that loses its engine: the Cessna 172 (list:50) at 600 m, 2.6 km out
//             of Jolene for nv_strip - the expert and the student each land on the nearest field the glide reaches,
//             said as an emergency, nothing broken
//   ARCH      the Archaeopteryx card (builds/archaeopteryx_2026-11-10.json, when the tree has it - else said as owed):
//             the expert, motor off 360 m over Jolene, the glider's circuit, on the runway
// run_gates shards it (--shard=i/N); one row by hand: ONLY=<row id> node tools/_unify_check.js
'use strict';
const fs = require('fs'), path = require('path');
const TPL = require('./_test_planes.js');   // the test planes (archetypes retired, tools only)
const T = __dirname, ROOT = path.join(T, '..');
const PT = require(path.join(T, 'pilot_trace.js')); PT.loadPanel();
const C = require(path.join(T, 'flight_core.js'));
const IN = require(path.join(T, 'island_node.js'));
const TR = require(path.join(T, '_tour_lib.js'));
const DS = require(path.join(T, '_cage_design.js'));
const SHD = require(path.join(T, '_shard.js'));
const SH = require(path.join(ROOT, 'src', 'viewer', 'sim_host.js'));
const go = id => SHD.take() && (!process.env.ONLY || process.env.ONLY === id);
let fails = 0;
const row = (id, ok, msg) => { console.log((ok ? 'ok   ' : 'FAIL ') + id.padEnd(7) + ' ' + msg); if (!ok) fails++; };
const f = (x, n = 1) => x == null ? '-' : (+x).toFixed(n);
const CUB = path.join(ROOT, 'builds', 'cub_2026-09-20_corrected.json');
const C172 = path.join(ROOT, 'builds', 'cessna172r_2026-11-08.json');
const ARCHF = path.join(ROOT, 'builds', 'archaeopteryx_2026-11-10.json');

// ---- TABLE (pure) ----
{
  const want = { expert: [true, true], bush: [true, true], club: [false, false], student: [false, false], hamfist: [false, false] };
  const story = { expert: 'Stig', bush: 'Megan', club: 'Brian', student: 'Remy', hamfist: 'Bryce' };
  for (const n of Object.keys(want)) {
    const P = C.pilotProfile(n), q = n === 'expert' ? [true, true] : [!!P.stol, !!P.glider];   // (the expert: no profile hook - qualified in all)
    row('TABLE', q[0] === want[n][0] && q[1] === want[n][1], story[n] + ' (' + n + '): STOL ' + (q[0] ? 'yes' : 'no') + ', glider ' + (q[1] ? 'yes' : 'no'));
  }
}

// ---- the game's flight with a person: the host captured to read its pilot's plan per leg ----
let HOST = null;
const mk0 = SH.makeSimHost;
SH.makeSimHost = function () { const H = mk0.apply(this, arguments); HOST = H; return H; };
const TW = TR.tourWorld(C, IN, fs), W = TW.W;
function tour(file, profile, order, day) {
  const def = TR.defOf(C, PT, file), legs = [];
  const R = TR.flyTour(C, W, def, order, { game: Object.assign({ profile, lineup: true }, day !== undefined ? { day } : {}), roundOK: 'nv_strip', tMax: 1800, log: L => {
    const A = HOST && HOST.ap && HOST.ap.report && HOST.ap.report.appr;
    const Rp = HOST && HOST.ap && HOST.ap.report;
    legs.push({ L, appr: A ? { technique: A.technique, stol: !!A.stol, feel: !!A.feel, held: A.held || null, Vbase: A.Vbase ?? null, up: A.up ? { vT: A.up.vT, H: A.up.H, L: A.up.L, V0: A.up.V0 } : null } : null, phases: Rp ? (Rp.phases || []).slice() : [], verdicts: Rp ? (Rp.verdicts || []).slice() : [] });
  } });
  return { R, legs };
}
const legLine = x => x.L.from + '>' + x.L.to + ' on ' + x.L.landedOn + (x.appr ? ' [' + x.appr.technique + (x.appr.stol ? ', STOL' : '') + (x.appr.feel ? ', feel' : '') + ']' : '') +
  (x.L.faults.length ? ' FAULTS ' + x.L.faults.map(q => q.k).join(',') : '') + (x.L.groundLoop ? ' ground-loop' : '');
const clean = x => x.L.ok && x.L.landedOn === x.L.to && !x.L.groundLoop;

// ---- STRIP ----
// THE GROUND LOOP IS A FAIL (_tour_lib's rule: the nose over 30 deg off the strip's axis at over 5 m/s on the roll).
// FIT-PROCEDURE's evidence (claude/fit-procedure-strip-evidence 25a25817): the strip-decides STOL technique ground-looped
// the user's Cub (50.9 deg) and the archetype cub (89.9 deg) at tw_ski on the game's flight - and no other gate flies
// that leg. So the taildragger rows fly HOME > tw_ski (Skyline Altiport, short) and must land there; the Cessna 172
// (list:50, a trike) flies East Point (nv_strip), where a clean divert passes (the user: "if it can land it's good")
// [what, build, person, order, the plan asked per leg, must land on its To]
const STRIP = [
  ['the user\'s Cub, the expert (Stig)', CUB, undefined, ['HOME', 'tw_ski', 'HOME'], [{ technique: 'short', stol: false, feel: false }, { technique: 'normal', stol: false, feel: false }], true],
  ['the archetype cub, the expert', 'cub', undefined, ['HOME', 'tw_ski'], [{ technique: 'short', stol: false, feel: false }], true],
  ['the user\'s Cub, the bush pilot (Megan)', CUB, 'bush', ['HOME', 'tw_ski'], [{ technique: 'short', stol: false, feel: false }], true],
  ['the user\'s Cub, the club pilot (Brian)', CUB, 'club', ['HOME', 'tw_ski'], [{ technique: 'short', stol: false, feel: false }], true],
];
for (const [what, file, prof, order, want, mustLand] of STRIP) {
  if (!go('STRIP')) continue;
  let out;
  try { out = tour(file, prof, order); } catch (e) { row('STRIP', false, what + ': THREW ' + String(e.message).slice(0, 160)); continue; }
  // (a clean divert - declined / held off, no ground loop - passes a row that need not land on its To; its plan is judged)
  const fine = x => mustLand ? clean(x) : (!x.L.groundLoop && (clean(x) || x.L.declined || x.L.heldOff));
  const ok = out.legs.length === want.length && out.legs.every((x, i) => fine(x) && x.appr && x.appr.technique === want[i].technique && x.appr.stol === want[i].stol && x.appr.feel === want[i].feel);
  row('STRIP', ok, what + ': ' + out.legs.map(legLine).join(' | ') + ' (asked: ' + want.map(w => w.technique + (w.stol ? '+STOL' : '') + (w.feel ? '+feel' : '')).join(', ') + ')');
}

// ---- TAIL's CONTRACT (WS-676; A0 25 Dec via the Pilot: "it may follow the two later rulings without asking the user again") ----
// Written 13 Nov (below): "landed clean with the STOL plan, or refused before any flare and a clean divert". Two later rulings of
// the user's took both ways out away:
//   DARE (the user via A0, 17 Nov): "The autopilot shouldn't decline too easily ... it can go and crash, but it shouldn't decline
//     too politely ... You don't refuse it" - the short final is flown, said with its numbers, not refused (43 judgeHeld);
//   WS-112 ALTI-ENERGY (the user 30 Nov): "the technique for altiports is to land faster, and push the throttle directly when
//     touching down, sometimes max power. You can't let the plane slowdown" - an upslope is landed on the energy its climb to the
//     top needs (43 upE), never the short-field technique.
// So the row judges THREE things (A0's conditions), each printed:
//   a SAID: the pilot says it with its numbers (strip-short / held-speed-short-field, the metres in the note) BEFORE the final
//     that ends in the landing begins;
//   b THE ENERGY PLAN: flown (the approach's up record) and touched at its speed - the round-out onto the slope holds 0.95 of the
//     plan's approach speed on power (43 WS-112; appr.Vbase = vT / 0.95 inside V0 .. 1.4 V0), so the touch's airspeed at 0.9 of that
//     or more ("You can't let the plane slowdown"). (vT alone is no bar: where full power climbs the hill from a standstill it is the
//     formula's 3 m/s floor - the C172 here);
//   c THE LANDING, measured: the contact speed and sink printed; nothing broken, no ground loop, landed on tw_ski and stayed on
//     the strip. A break or a run off the strip is RED: "the ruling accepts a risk, it doesn't call a crash good" (A0).
// Its mutants (TAILK, pure, every run): a record that passes all three, then 'says nothing', 'lands slow' and 'breaks' - each red.
const TAIL_SAY = /^(strip-short|held-speed-short-field)$/;
const TAIL_BAD = /^(prop-strike|crash|yield|break|dent|ground-loop|off-strip|obstacle|trunk)$/;
function judgeTail(x) {
  const K = { a: false, b: false, c: false, ok: false, what: [] };
  if (!x) { K.what.push('no leg'); return K; }
  let tFin = null;                                   // the final that ends in the landing: the last FINAL before the first touch
  for (const q of x.phases || []) { if (q.phase === 'FINAL') tFin = q.t; if (q.phase === 'ROLLOUT' || q.phase === 'STOPPED') break; }
  const says = (x.verdicts || []).filter(v => TAIL_SAY.test(v.code) && /\d+ m\b/.test(String(v.note || '')));
  const before = says.filter(v => tFin != null && v.t < tFin);
  K.a = before.length > 0;
  K.what.push('a ' + (K.a ? 'said at t ' + before[0].t + ' (the final from ' + tFin + '): ' + String(before[0].note).slice(0, 120)
    : says.length ? 'said only at t ' + says[0].t + ', the final from ' + tFin : 'NOT SAID (no strip-short / held-speed-short-field with its numbers)'));
  const A = x.appr || {}, up = A.up, held = A.held, ld = x.L && x.L.arr ? x.L.arr.landing : null;
  const Vt = ld && ld.V != null ? ld.V : null, Vb = A.Vbase, Vmin = Vb != null ? 0.9 * 0.95 * Vb : null;
  K.b = !!up && Vt != null && Vmin != null && Vt >= Vmin;
  K.what.push('b ' + (up ? 'the energy plan (approach ' + Vb + ' m/s; vT ' + up.vT + ', ' + up.H + ' m up in ' + up.L + ' m)' : 'NO energy plan') + ', the touch ' + (Vt != null ? Vt + ' m/s' : '-') + (up && Vt != null && Vmin != null ? (K.b ? ' >= ' : ' UNDER ') + Vmin.toFixed(1) : '') + (held && held.tail ? ' (' + held.tail + ' m/s behind)' : ''));
  const bad = ((x.L && x.L.faults) || []).filter(q => TAIL_BAD.test(q.k));
  K.c = !!ld && ld.onStrip === true && x.L.landedOn === x.L.to && !x.L.groundLoop && !bad.length;
  K.what.push('c ' + (ld ? 'contact ' + ld.V + ' m/s, sink ' + ld.sink + ' m/s, run ' + ld.run + ' m, ' + (ld.onStrip ? 'on the strip' : 'OFF the strip') : 'NO LANDING') + ', on ' + (x.L && x.L.landedOn) +
    (bad.length ? ', FAULTS ' + bad.map(q => q.k).join(',') : '') + (x.L && x.L.groundLoop ? ', ground loop' : ''));
  K.ok = K.a && K.b && K.c;
  return K;
}
{
  const good = () => ({ L: { from: 'HOME', to: 'tw_ski', landedOn: 'tw_ski', ok: true, groundLoop: false, faults: [], arr: { landing: { V: 29.0, sink: 0.8, run: 160, offCentre: 0.4, onStrip: true } } },
    appr: { technique: 'normal', Vbase: 29.0, held: { Vtd: 28.5, tail: 4.3, need: 287, room: 175 }, up: { vT: 3.0, H: 15, L: 270, V0: 29.0 } },
    phases: [{ phase: 'INBOUND', t: 85 }, { phase: 'FINAL', t: 290 }, { phase: 'FLARE', t: 330 }, { phase: 'ROLLOUT', t: 338 }],
    verdicts: [{ t: 260, code: 'strip-short', note: 'tw_ski: the approach flies 28.5 m/s (32.8 over the ground: 4.3 m/s of wind behind) - the stop needs 287 m, 175 m are left' }] });
  const mut = {
    'says nothing': x => { x.verdicts = []; },
    'says it only on the final': x => { x.verdicts[0].t = 300; },
    'lands slow (off the energy plan)': x => { x.L.arr.landing.V = 23.5; },
    'no energy plan': x => { x.appr.up = null; },
    'breaks': x => { x.L.faults = [{ k: 'break', note: 'a member broke' }]; },
    'runs off the strip': x => { x.L.arr.landing.onStrip = false; x.L.faults = [{ k: 'off-strip', note: 'the landing roll left the box' }]; },
  };
  const g = judgeTail(good());
  const res = Object.keys(mut).map(k => { const x = good(); mut[k](x); return [k, judgeTail(x).ok]; });
  row('TAILK', g.ok && res.every(r => !r[1]), 'TAIL\'s contract on doctored records: the passing one ' + (g.ok ? 'passes' : 'FAILS (' + g.what.join(' | ') + ')') + '; ' + res.map(r => r[0] + (r[1] ? ' PASSED (should be red)' : ' red')).join(', '));
}

// ---- TAIL: the tailwind judged at the gate, not at the touch ----
// A0 13 Nov (TOW-LAUNCH, GATE ALTIPORT 4, found on the retired list:40 metal Cessna; flown here on THE Cessna, list:50 F-HCSN - the
// user: one Cessna): onto Skyline Altiport's one way
// in (uphill) on the game's day, 4.8 m/s behind, ~38 m/s over the ground onto 380 m - master ground-looped and broke up;
// with the slope fix and the re-bake it touched, rolled off the box, went round and only THEN refused. The final with wind
// behind it is judged before a flare (judgeHeld: appr.held on the record): landed clean on tw_ski, or 'strip-too-short'
// said with no FLARE before it there and a clean landing where it diverted (_tour_lib's 'declined'); never a ground loop
if (go('TAIL')) {
  {
    let out = null, err = null;
    // PILOT-REDS (22 Dec; A0's call, via the Pilot coordinator: "pin TAIL's OWN weather back explicitly, the wind behind it as its
    // header describes ... NOT an out-of-date re-pin; that would lose the test"): THIS ROW'S WEATHER IS ITS OWN. Its case is the
    // tailwind on Skyline's one way in, judged at the gate. The game's day was the 8 kt / 250 deg breeze when it was written (4.8
    // m/s behind); since the user's 4 Dec default it is 1 kt from 131 deg (src/viewer/day_clock.js GAME_DAY, commit 4f176f1f8),
    // with nothing behind to judge, so appr.held was never set and the row could not pass by construction (master and every
    // branch: 'judged NO'). The game's day here, with its wind put back to that breeze (DAY_CLOCK's LEGACY_WIND, word for word)
    const dayT = TR.gameDay(C); dayT.wind = { kts: 8, dirDeg: 250, gust: 0.15, refH: 10, breeze: 1 };
    try { out = tour(C172, undefined, ['HOME', 'tw_ski'], dayT); } catch (e) { err = String(e.message).slice(0, 160); }
    const x = out && out.legs[0];
    const K = judgeTail(x);
    row('TAIL', !!x && K.ok, 'the Cessna 172 (list:50) HOME>tw_ski, the game day with its own 8 kt / 250 deg breeze, the expert (DARE + WS-112: said before the final, the energy plan, the landing whole and on the strip): ' +
      (err ? 'THREW ' + err : x ? legLine(x) + ' | ' + K.what.join(' | ') : 'NO LEG'));
  }
}

// ---- in the air (GATE GLIDE's way): settled at a's line-up, moved to (x, z) h m up, heading hdg at V ----
const AD = id => W.aerodromes.find(a => a.id === id);
function airborne(def, a, x, z, h, hdg, V, keyOff) {
  // (THE CALM, GATE GLIDE's world - L40c, 15 Nov: the tours before these rows fly the game's day through the sim host,
  // which leaves it SET on the shared world (setDay persists: its breeze, 4.8 m/s at Jolene). Sharded, ARCH flew after
  // TAIL in it and its rollout drifted off the side (0.6 m off at the touch, stopped past the edge); alone it was calm.
  // setWeather(null): the standard day, the zero wind - every glide row as GLIDE flies it, whatever ran before)
  if (W.setWeather) W.setWeather(null);
  const sim = C.makeSim(def, W); sim.reset(0);
  C.placeAtLineup(sim, a, { x: a.x, z: a.z, hdg }, W, def.refs); for (let i = 0; i < 60; i++) sim.step(1 / 60);
  const P = Float64Array.from(sim.p), cg = sim.cgPos(), y = W.terrainH(x, z) + h;
  sim.reset(0);
  const fx = Math.cos(hdg), fz = Math.sin(hdg);
  for (let i = 0; i < sim.n; i++) {
    sim.p[i * 3] = P[i * 3] - cg[0] + x; sim.p[i * 3 + 1] = P[i * 3 + 1] - cg[1] + y; sim.p[i * 3 + 2] = P[i * 3 + 2] - cg[2] + z;
    sim.v[i * 3] = fx * V; sim.v[i * 3 + 1] = 0; sim.v[i * 3 + 2] = fz * V;
  }
  for (let i = 0; i < sim.eng.length; i++) sim.setEngine(i, keyOff ? { key: 'off' } : { key: 'both', running: true });
  return sim;
}
function fly(def, sim, from, to, T, profile, fail) {
  const ap = C.makePilot(sim, def, W, profile ? { profile } : undefined); ap.setRoute(from, to); ap.reEngage({ phase: 'CLIMB' });
  let bad = false;
  for (let fr = 0; fr < 60 * T; fr++) {
    if (fail && fr === fail.at * 60) fail.fn(sim);
    ap.update(1 / 60); sim.step(1 / 60);
    if (sim.stats().bad) { bad = true; break; }
    if (ap.phase === 'STOPPED') break;
  }
  const said = (ap.report.verdicts || []).find(v => v.code === 'out-of-energy');
  return { ap, bad, G: ap.report.glider, L: ap.report.landing, out: ap.report.outcome, said: said ? String(said.msg || said.text || said.note || JSON.stringify(said)).slice(0, 140) : null, broken: sim.damage ? sim.damage().broken.length : 0 };
}
// (the sink at the touch: GATE GLIDE's own limits - a glider's landing under 1.5 m/s, an emergency's under 3; ARCH passed at 7.16 without it)
const onRwy = (R, sinkMax) => !R.bad && R.L && R.L.onStrip && Math.abs(R.L.offCentre) < 20 && R.L.stopLeft > 0 && R.broken === 0 && R.L.sink < (sinkMax || 3);
const glideLine = R => (R.G ? R.G.field + ' (' + R.G.side + '-hand)' : 'no circuit') + '; ' + (R.L ? (R.L.onStrip ? 'on the runway' : 'OFF it') + ' ' + f(Math.abs(R.L.offCentre)) + ' m off, sink ' + f(R.L.sink, 2) : 'NO LANDING') +
  ', ' + R.out + (R.said ? ' - "' + R.said + '"' : '') + (R.broken ? ', ' + R.broken + ' broken' : '');
const archDef = key => { const A = TPL.of(DS).TEST_PLANES.find(x => x.key === key); return C.buildGen(DS.designBake(A.sel, A.over)); };
const H = AD('HOME');

// ---- GLIDE: the rating decides ----
for (const [who, prof] of [['the expert (rated)', undefined], ['the club pilot (unrated)', 'club']]) {
  if (!go('GLIDE')) continue;
  const def = archDef('motorglider'), R = fly(def, airborne(def, H, H.x, H.z, 280, H.hdg, 27, true), H, H, 600, prof);
  const ok = onRwy(R, prof ? 3 : 1.5) && (prof ? R.out === 'forced-landing' && !!R.said : R.out === 'completed' && !!R.G);
  row('GLIDE', ok, 'the motorglider, motor off 280 m over Jolene, sent to Jolene, ' + who + ': ' + glideLine(R));
}
// ---- EMERG: every person glides a powered aeroplane that loses its engine ----
{
  const To = AD('nv_strip'), hd = Math.atan2(To.z - H.z, To.x - H.x), sx = H.x + Math.cos(hd) * 2600, sz = H.z + Math.sin(hd) * 2600;
  for (const [who, prof] of [['the expert', undefined], ['the student', 'student']]) {
    if (!go('EMERG')) continue;
    const def = TR.defOf(C, PT, C172), sim = airborne(def, H, sx, sz, 600, hd, 50, false);
    const R = fly(def, sim, H, To, 700, prof, { at: 10, fn: s2 => { for (let i = 0; i < s2.eng.length; i++) s2.setEngine(i, { running: false }); } });
    row('EMERG', onRwy(R) && !!R.said && R.out === 'forced-landing', 'the Cessna 172 (list:50) 2.6 km out for ' + To.name + ', the engine stops at 600 m, ' + who + ': ' + glideLine(R));
  }
}
// ---- ARCH: the Archaeopteryx card ----
if (go('ARCH')) {
  if (!fs.existsSync(ARCHF)) console.log('owed   ARCH    builds/archaeopteryx_2026-11-10.json is not on this tree (its branch: claude/archaeopteryx-sailplane-study-q8tzz2)');
  else {
    const def = TR.defOf(C, PT, ARCHF), R = fly(def, airborne(def, H, H.x, H.z, 360, H.hdg, 25, true), H, H, 600);
    row('ARCH', onRwy(R, 1.5) && R.out === 'completed' && !!R.G, 'the Archaeopteryx card, motor off 360 m over Jolene, the expert: ' + glideLine(R));
  }
}
console.log('GATE UNIFY: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);
