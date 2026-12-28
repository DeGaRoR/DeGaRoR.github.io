#!/usr/bin/env node
// GATE LIFTOFF (LIFTOFF-HOLD + STOL-TO, the user via A0, 28 Dec) - ONCE IT FLIES, IT CLIMBS.
//
// The user, watching the C172 at w9: "it just takes off, and then it looks like it pushes the stick forward after just like 1 meter
// off, and then it happens even that it bounces back. That's really bad ... if the Cessna lifts, it should hold the stick where it
// is." And on the speeds: 1.25 Vs normally, 1.4 Vs with plenty of runway, 1.1 Vs only in the STOL technique (full flap, full power
// on the brakes) on a strip too short for the normal take-off, and no roll at all - said, with the metres missing - when even
// that does not fit (43_pilot toPlan / LIFTOFF / CLIMB).
//
// The fleet (the validated aeroplanes and the big ones) placed at the line-up of Jolene's long, sloped and short strips (GATE
// LINEUP's own skip: lineupPose, placeAtLineup, departFrom { atHold }), in calm air and in 4 m/s straight across (gust 1), flown
// to the crosswind turn (CLIMB's end) or 150 s. Per flight:
//   A. NO SECOND TOUCH: once LIFTOFF has begun and the wheels have left, no wheel touches the ground again.
//   B. THE HEIGHT NEVER FALLS from the lift-off to the turn: the CG never 0.3 m under the highest it has been.
//   C. NO LEVEL-OFF: between 15 m over the lift-off and the turn, no 4 s gains less than 0.5 m (the C172's 5-6 s at 50 m).
//   D. A LONG STRIP IS LEFT: on HOME, w9 and w20 every aeroplane reaches LIFTOFF (no reject, no refusal).
//   E. NO HIT: never broken (a tree, the ground). The user's hard strips (the mine, Hiking Strip w8, Forest Air Club w14, tw_ski) come
//   first; w8 / w14 / tw_ski flown by the C172 and the heavier planes. Printed: the CG's least height over the tops under the climb-out,
//   the record's (woodland, houses, props) and the canopy map's the drawn trees are planted from (outside the cleared fans: a bound).
//   Printed, per plane and strip: the plan (mode, k, Vr), the speed at lift-off over Vs in the flap flown, the metres to lift-off
//   and to 15 m; with --compare the same flight under FLYDIY_LIFTOFF=old beside it (the old run-up), and the handbook's 15 m
//   figure where one is known.
//
//   node tools/_liftoff_check.js              -> "GATE LIFTOFF: PASS|FAIL"
//   node tools/_liftoff_check.js --show       -> one line a flight
//   node tools/_liftoff_check.js --compare    -> + the old law's flight on each line (twice the time)
//   node tools/_liftoff_check.js --selftest   -> the old law on the C172 at w9 must fail A, B or C (the detector sees the push)
//   --shard=i/N: run_gates' shards, one aeroplane's flights round-robin
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname, FD = path.join(T, '..');
const C = require(path.join(T, 'flight_core.js')), IN = require(path.join(T, 'island_node.js')), LB = require(path.join(T, '_load_build.js'));
const SHD = require(path.join(T, '_shard.js'));
const SHOW = process.argv.includes('--show'), SELF = process.argv.includes('--selftest'), CMP = process.argv.includes('--compare');
const t0 = Date.now();

const PLANES = [
  ['C172', 'builds/cessna172r_2026-11-08.json'], ['Cub', 'builds/cub_2026-09-20_corrected.json'], ['Jodel', 'builds/jodel_2026-09-20_corrected.json'],
  ['PC-6', 'builds/candidates/pc6_drafting_2026-11-11.json'], ['Beaver', 'builds/player/beaver_c-iyuk_2026-12-10.json'],
  ['Twin Otter', 'builds/player/twin_otter_v2_2026-12-24.json'], ['DC-3', 'builds/candidates/dc3_2026-10.json'],
  ['STOL Cub', 'builds/candidates/stol_cub_showcase.json']];
// (A0 28 Dec, the user's airstrip test: the mine (the C172 aborted), Hiking Strip w8 (the same), Forest Air Club w14 ("the trickiest: trees
// almost everywhere") and tw_ski - first in the table; flown by the C172 and the heavier planes, every strip below by the whole fleet)
const HARD = new Set(['w8', 'w14', 'tw_ski']), HEAVY = new Set(['C172', 'PC-6', 'Beaver', 'Twin Otter', 'DC-3']);   // (the mine: the whole fleet)
const STRIPS = ['mn_strip', 'w8', 'w14', 'tw_ski', 'HOME', 'w9', 'w20', 'w15', 'w4'];
const LONG = new Set(['HOME', 'w9', 'w20']);
const WINDS = [['calm', 0], ['x4', 4]];
const POH15 = { C172: 514 };   // the C172S POH's take-off distance over 50 ft (A0 22 Nov: GATE TAKEOFF's 794 m against it)

const W = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });
const defs = {};
const defOf = (f, patch) => { const key = f + (patch ? '#' + patch.name : ''); if (defs[key]) return defs[key]; const sp = C.genMigrateSpec(LB.loadBuild(path.join(FD, f)).spec); if (patch) patch(sp); return (defs[key] = C.buildGen(sp)); };

function fly(card, id, wind, old, patch) {
  const prev = process.env.FLYDIY_LIFTOFF;
  if (old) process.env.FLYDIY_LIFTOFF = 'old'; else delete process.env.FLYDIY_LIFTOFF;
  try {
    const a = W.aerodromes.find(q => q.id === id);
    if (!a) return { err: 'no aerodrome ' + id };
    const ux = Math.cos(a.hdg), uz = Math.sin(a.hdg);
    W.setWeather({ wind: { base: [-uz * wind, 0, ux * wind], gust: wind ? 1 : 0, refH: 10 } });
    const def = defOf(card, patch), site = C.siteOf(a.id);
    let sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance();
    if (site && site.stand) C.placeAtStand(sim, a, site.stand); else C.placeAtAerodrome(sim, a);
    C.seatOnGround(sim, (x, z) => W.terrainH(x, z), def.refs);
    let ap = C.makePilot(sim, def, W, {}); ap.setRoute(a, a); ap.departFrom(a, a, site);
    const pose = ap.lineupPose();
    sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance();
    C.placeAtLineup(sim, a, pose, W, def.refs);
    ap = C.makePilot(sim, def, W, {}); ap.setRoute(a, a); ap.departFrom(a, a, site, { atHold: pose });
    const tx = Math.cos(pose.hdg), tz = Math.sin(pose.hdg);
    let trC = null, tmC = null, p0 = null, h0 = null, lift = null, off = false, touch = null, peak = -Infinity, fall = null, d15 = null, lvl = null, end = null;
    const hist = [];
    for (let s = 0; s < 150 * 60; s++) {
      ap.update(1 / 60); sim.step(1 / 60);
      const t = s / 60, c = sim.cgPos(), v = sim.cgVel(), V = Math.hypot(v[0], v[1], v[2]);
      if (ap.phase === 'ROLL' && !p0) { p0 = [c[0], c[2]]; h0 = c[1]; }
      const al = p0 ? (c[0] - p0[0]) * tx + (c[2] - p0[1]) * tz : 0;
      if (!lift && ap.phase === 'LIFTOFF') lift = { t, V, al, h: c[1] };
      if (lift) {
        const onG = sim.wheelsOnGround();
        if (!off && onG === 0) off = true;
        if (off && onG > 0 && !touch) touch = { t: +(t - lift.t).toFixed(1), V: +V.toFixed(1) };
        if (c[1] > peak) peak = c[1];
        if (!fall && c[1] < peak - 0.3) fall = { t: +(t - lift.t).toFixed(1), h: +(c[1] - h0).toFixed(1), by: +(peak - c[1]).toFixed(2) };
        if (d15 == null && c[1] - h0 >= 15) d15 = al;
        // THE TREES UNDER THE CLIMB-OUT (A0 28 Dec, w14): the CG over the tallest top within 15 m - the record (the woodland, houses, props)
        // and the canopy map the drawn trees are planted from (outside the runways' cleared fans; coarse, so a bound), every 0.5 s airborne
        if (off && (s % 30) === 0 && sim.wheelsOnGround() === 0) {
          const r0 = c[1] - C.VPROFILE.topAt(W, c[0], c[2], 15, false), r1 = c[1] - C.VPROFILE.topAt(W, c[0], c[2], 15, true);
          if (!trC || r0 < trC.m) trC = { m: +r0.toFixed(1), at: Math.round(al) };
          if (!tmC || r1 < tmC.m) tmC = { m: +r1.toFixed(1), at: Math.round(al) };
        }
        hist.push([t, c[1]]);
        if (c[1] - h0 >= 15) {
          while (hist.length && hist[0][0] < t - 4) hist.shift();
          if (!lvl && hist.length && t - hist[0][0] > 3.9 && c[1] - hist[0][1] < 0.5) lvl = { t: +(t - lift.t).toFixed(1), h: +(c[1] - h0).toFixed(1) };
        }
      }
      if (lift && ap.phase !== 'LIFTOFF' && ap.phase !== 'CLIMB') { end = ap.phase; break; }
      const crashed = !!(sim.damage && sim.damage().crashed);   // (the damage model's own word, GATE DESTTO's)
      if (ap.phase === 'STOPPED' || ap.phase === 'ABORT' || crashed) { end = crashed ? 'BROKEN' : ap.phase; break; }
    }
    const dep = ap.report.dep || {}, P = dep.plan || {};
    const vsF = P.mode === 'stol' || P.mode === 'refuse' ? P.vsStol : P.vsTO;
    const said = (ap.report.verdicts || []).filter(q => /declined|rejected|stol-takeoff/.test(q.code)).map(q => q.code + ': ' + (q.text || q.msg || '')).slice(0, 2);
    return { mode: P.mode || dep.technique, k: dep.k, vr: dep.vr, vsF, lift, touch, fall, lvl, d15, end: end || ap.phase, outcome: ap.report.outcome, said, plan: P, mass: Math.round(sim.totalM), how: pose.how, trC, tmC };
  } finally { if (prev == null) delete process.env.FLYDIY_LIFTOFF; else process.env.FLYDIY_LIFTOFF = prev; W.setWeather({ wind: { base: [0, 0, 0], gust: 0, refH: 10 } }); }
}

const fails = [];
const line = (r) => r.err ? r.err : (r.mode || '-') + (r.k ? ' k ' + r.k : '') + (r.vr ? ' Vr ' + r.vr : '') +
  (r.lift ? ' | off at ' + r.lift.V.toFixed(1) + ' m/s' + (r.vsF ? ' (' + (r.lift.V / r.vsF).toFixed(2) + ' Vs)' : '') + ' in ' + Math.round(r.lift.al) + ' m, 15 m in ' + (r.d15 != null ? Math.round(r.d15) + ' m' : '-') : ' | not airborne') +
  ' | ' + r.end + (r.outcome ? ' (' + r.outcome + ')' : '') + (r.touch ? ' | TOUCH ' + JSON.stringify(r.touch) : '') + (r.fall ? ' | FALL ' + JSON.stringify(r.fall) : '') + (r.lvl ? ' | LEVEL ' + JSON.stringify(r.lvl) : '') +
  (r.trC ? ' | over the tops: record ' + r.trC.m + ' m (at ' + r.trC.at + '), canopy map ' + r.tmC.m + ' m (at ' + r.tmC.at + ')' : '');

// --mine (A0 28 Dec, not a gate row): the C172 at the mine strip (mn_strip, 250 m of gravel) light (half fuel, no baggage), as saved,
// and full (baggage to the C172R's 1111 kg gross), calm: the plan's numbers (the run left from the pose, the 1.25 / 1.4 / STOL runs,
// the STOL reserve, what is missing) and the flight
if (process.argv.includes('--mine')) {
  const C172 = 'builds/cessna172r_2026-11-08.json';
  const m0 = (() => { const d = defOf(C172), s = C.makeSim(d, W); s.reset(0); return s.totalM; })();
  const LOADS = [
    ['light', sp => { if (sp.fuel && sp.fuel.litres > 0) sp.fuel.litres *= 0.5; if (sp.cabin) sp.cabin.baggage = 0; }],
    ['as saved', null],
    ['full', sp => { if (sp.cabin) sp.cabin.baggage = (+sp.cabin.baggage || 0) + Math.max(0, 1111 - m0); }]];
  for (const [nm, p] of LOADS) {
    if (p) Object.defineProperty(p, 'name', { value: nm });
    const r = fly(C172, 'mn_strip', 0, false, p);
    console.log('  C172 mn_strip ' + nm + ': ' + r.mass + ' kg, pose ' + r.how + ' | plan ' + JSON.stringify(r.plan || {}) + ' | ' + line(r) + (r.said && r.said.length ? ' | ' + r.said.join(' / ') : ''));
  }
  console.log('GATE LIFTOFF (mine): DONE');
  process.exit(0);
}

if (SELF) {
  const r = fly('builds/cessna172r_2026-11-08.json', 'w9', 0, true);
  console.log('  selftest, the old law, C172 w9 calm: ' + line(r));
  const seen = !!(r.touch || r.fall || r.lvl);
  console.log('GATE LIFTOFF (selftest): ' + (seen ? 'PASS (the old run-up is caught)' : 'FAIL (the detector missed the old run-up)'));
  process.exit(seen ? 0 : 1);
}

for (const [name, card] of PLANES) {
  for (const id of STRIPS) for (const [wn, w] of WINDS) {
    if (HARD.has(id) && !HEAVY.has(name)) continue;   // (the same skip in every shard, before take: the partition holds)
    if (!SHD.take()) continue;
    const r = fly(card, id, w, false), tag = name + ' ' + id + ' ' + wn;
    let ok = true;
    if (r.err) { fails.push(tag + ': ' + r.err); ok = false; }
    else {
      if (r.touch) { fails.push(tag + ': A. touched again ' + r.touch.t + ' s after the lift-off at ' + r.touch.V + ' m/s'); ok = false; }
      if (r.fall) { fails.push(tag + ': B. the height fell ' + r.fall.by + ' m at ' + r.fall.h + ' m, ' + r.fall.t + ' s after the lift-off'); ok = false; }
      if (r.lvl) { fails.push(tag + ': C. levelled off at ' + r.lvl.h + ' m, ' + r.lvl.t + ' s after the lift-off (under 0.5 m in 4 s)'); ok = false; }
      // E. NO HIT: an aeroplane that rolls is never broken (a tree, the ground) - the user's w14: it goes or it says why it does not
      if (r.end === 'BROKEN') { fails.push(tag + ': E. broken after ' + (r.lift ? 'the lift-off' : 'the roll began') + (r.trC ? ', tops: record ' + r.trC.m + ' m / canopy map ' + r.tmC.m + ' m' : '')); ok = false; }
      if (LONG.has(id) && !r.lift) { fails.push(tag + ': D. not airborne from a long strip - ' + r.end + (r.outcome ? ' (' + r.outcome + ')' : '') + (r.said.length ? ' ' + r.said.join(' / ') : '')); ok = false; }
    }
    let cmp = '';
    if (CMP) { const o = fly(card, id, w, true); cmp = ' || old: ' + line(o); }
    if (SHOW || !ok) console.log('  ' + (ok ? 'ok  ' : 'BAD ') + tag + ': ' + line(r) + (POH15[name] && id === 'HOME' && w === 0 ? ' | POH 15 m: ' + POH15[name] + ' m' : '') + cmp +
                                 (r.said && r.said.length ? ' | ' + r.said.join(' / ') : ''));
  }
}
for (const f of fails) console.log('  FAIL ' + f);
console.log(`(${Math.round((Date.now() - t0) / 1000)} s)${SHD.tag}`);
console.log('GATE LIFTOFF: ' + (fails.length ? 'FAIL (' + fails.length + ')' : 'PASS'));
process.exit(fails.length ? 1 : 0);
