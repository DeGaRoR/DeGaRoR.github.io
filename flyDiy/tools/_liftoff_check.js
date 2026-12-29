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
//   node tools/_liftoff_check.js --mine       -> the C172 at the mine light / as saved / full, the plan's numbers
//   --drawn=<file> (tools/_liftoff_trees.js) the CG over the game's drawn trees too; --strip=a,b --plane=A,B a part of the fleet (no --shard)
//   Ardent (mt_strip) is flown both ways: 'mt_strip>up' and '>down'
//   --shard=i/N: run_gates' shards, one aeroplane's flights round-robin
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname, FD = path.join(T, '..');
const C = require(path.join(T, 'flight_core.js')), IN = require(path.join(T, 'island_node.js')), LB = require(path.join(T, '_load_build.js'));
const SHD = require(path.join(T, '_shard.js'));
const argOf = k => { const a = process.argv.find(q => q.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3).split(',') : null; };
const ONLY_S = argOf('strip'), ONLY_P = argOf('plane');   // e.g. --strip=w14 --plane=C172,DC-3
const SHOW = process.argv.includes('--show'), SELF = process.argv.includes('--selftest'), CMP = process.argv.includes('--compare');
const t0 = Date.now();

const PLANES = [
  ['C172', 'builds/cessna172r_2026-11-08.json'], ['Cub', 'builds/cub_2026-09-20_corrected.json'], ['Jodel', 'builds/jodel_2026-09-20_corrected.json'],
  ['PC-6', 'builds/candidates/pc6_drafting_2026-11-11.json'], ['Beaver', 'builds/player/beaver_c-iyuk_2026-12-10.json'],
  ['Twin Otter', 'builds/player/twin_otter_v2_2026-12-24.json'], ['DC-3', 'builds/candidates/dc3_2026-10.json'],
  ['STOL Cub', 'builds/candidates/stol_cub_showcase.json']];
// (A0 28 Dec, the user's airstrip test: the mine (the C172 aborted), Hiking Strip w8 (the same), Forest Air Club w14 ("the trickiest: trees
// almost everywhere") and tw_ski - first in the table; flown by the C172 and the heavier planes, every strip below by the whole fleet)
// (...and Ardent Altiport, mt_strip - the C172 gave up there uphill: flown BOTH WAYS, 'mt_strip>up' / '>down' (the gate's own choice of
// the way - the altiport's landHdg set for the flight, restored after; the slope is in the run model as it is). The table's order:
// the mine, Hiking Strip, Ardent, Forest Air Club, Skyline)
const HARD = new Set(['w8', 'mt_strip>up', 'mt_strip>down', 'w14', 'tw_ski']), HEAVY = new Set(['C172', 'PC-6', 'Beaver', 'Twin Otter', 'DC-3']);   // (the mine: the whole fleet)
const STRIPS = ['mn_strip', 'w8', 'mt_strip>up', 'mt_strip>down', 'w14', 'tw_ski', 'HOME', 'w9', 'w20', 'w15', 'w4'];
// --drawn=<file> (tools/_liftoff_trees.js: the trees the game draws under a strip's climb-outs, TREE_FILL.census): the CG's least height
// over any of them within 15 m, on every flight from that strip (A0 28 Dec: Forest Air Club, the C172 and a heavier plane)
const DRAWN = (() => { const a = process.argv.find(q => q.startsWith('--drawn=')); if (!a) return null;
  const J = JSON.parse(fs.readFileSync(a.slice(8), 'utf8')), G = new Map();
  for (const t of J.trees) { const k = Math.floor(t[0] / 10) + ',' + Math.floor(t[1] / 10); let L = G.get(k); if (!L) G.set(k, L = []); L.push(t); }
  return { id: J.id, n: J.n, nRec: J.nRec || 0, G }; })();
const drawnTop = (x, z, r) => { let top = -Infinity, at = null; const i0 = Math.floor((x - r) / 10), i1 = Math.floor((x + r) / 10), j0 = Math.floor((z - r) / 10), j1 = Math.floor((z + r) / 10);
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (const t of (DRAWN.G.get(i + ',' + j) || [])) if (Math.hypot(t[0] - x, t[1] - z) <= r && t[2] > top) { top = t[2]; at = t; }
  return { top, at }; };
const LONG = new Set(['HOME', 'w9', 'w20']);
const WINDS = [['calm', 0], ['x4', 4]];
// (A0 28 Dec: the change of ends covered both ways at the mine, Hiking Strip and Forest Air Club - a 3 m/s wind along the strip each way, so
// the planner and wayTO choose either end; a wind is [across, along +hdg] or a number across)
const ALONG = new Set(['mn_strip', 'w8', 'w14']), WINDS_A = [['along+3', [0, 3]], ['along-3', [0, -3]]];
const POH15 = { C172: 514 };   // the C172S POH's take-off distance over 50 ft (A0 22 Nov: GATE TAKEOFF's 794 m against it)

const W = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });
const defs = {};
const defOf = (f, patch) => { const key = f + (patch ? '#' + patch.name : ''); if (defs[key]) return defs[key]; const sp = C.genMigrateSpec(LB.loadBuild(path.join(FD, f)).spec); if (patch) patch(sp); return (defs[key] = C.buildGen(sp)); };

function fly(card, id, wind, old, patch, mid) {
  const prev = process.env.FLYDIY_LIFTOFF;
  if (old) process.env.FLYDIY_LIFTOFF = 'old'; else delete process.env.FLYDIY_LIFTOFF;
  const [aid, way] = id.split('>');
  const a = W.aerodromes.find(q => q.id === aid);
  const keepA = a ? { altiport: a.altiport, landHdg: a.landHdg } : null;
  try {
    if (!a) return { err: 'no aerodrome ' + aid };
    if (way) {
      // the way asked: the take-off goes -landHdg (43_pilot GTRAM: an altiport is left the way it is not landed); +hdg's end lower = downhill along +hdg
      const e1 = W.terrainH(a.x + Math.cos(a.hdg) * a.len / 2, a.z + Math.sin(a.hdg) * a.len / 2), e0 = W.terrainH(a.x - Math.cos(a.hdg) * a.len / 2, a.z - Math.sin(a.hdg) * a.len / 2);
      const alongPlus = (way === 'down') === (e1 < e0);
      a.altiport = true; a.landHdg = alongPlus ? a.hdg + Math.PI : a.hdg;
    }
    const ux = Math.cos(a.hdg), uz = Math.sin(a.hdg);
    const [wc, wa] = Array.isArray(wind) ? wind : [wind, 0];
    W.setWeather({ wind: { base: [-uz * wc + ux * wa, 0, ux * wc + uz * wa], gust: (wc || wa) ? 1 : 0, refH: 10 } });
    const def = defOf(card, patch), site = C.siteOf(a.id);
    let sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance();
    if (site && site.stand) C.placeAtStand(sim, a, site.stand); else C.placeAtAerodrome(sim, a);
    C.seatOnGround(sim, (x, z) => W.terrainH(x, z), def.refs);
    let ap = C.makePilot(sim, def, W, {}); ap.setRoute(a, a); ap.departFrom(a, a, site);
    let pose = ap.lineupPose();
    // MID (WS-811, A0 28 Dec): a hold MID-STRIP, where a taxi time-out stops it - placed on the centreline, facing the way chosen, with
    // `mid` of the strip ahead (the far end at mid x len)
    // AT (the Plateau case, A0 28 Dec): mid = { x, z, sg } - the hold at that point on the centreline, facing along +hdg (sg 1) or -hdg (-1)
    // STAND (Engines-heat via A0, 29 Dec, w17: the live page's C172R stopped after a 15 s roll at 1.2-1.7 m/s and said nothing): mid
    // 'stand' keeps the flight as departFrom planned it from the stand - its own taxi, line-up and roll, no hold placed
    if (mid === 'stand') { if (!pose) pose = { hdg: a.hdg }; pose = Object.assign({}, pose, { how: 'from the stand' }); }
    else if (mid && typeof mid === "object") { const ux_ = Math.cos(a.hdg), uz_ = Math.sin(a.hdg), sA = (mid.x - a.x) * ux_ + (mid.z - a.z) * uz_; pose = Object.assign({}, pose, { x: a.x + ux_ * sA, z: a.z + uz_ * sA, hdg: mid.sg > 0 ? a.hdg : a.hdg + Math.PI, how: "at " + Math.round(sA) + " m along, " + (mid.sg > 0 ? "+hdg" : "-hdg") }); }
    else if (mid) { const hx = Math.cos(pose.hdg), hz = Math.sin(pose.hdg), sM = a.len / 2 - mid * a.len; pose = Object.assign({}, pose, { x: a.x + hx * sM, z: a.z + hz * sM, how: "mid " + Math.round(mid * a.len) + " m ahead" }); }
    if (mid !== 'stand') { sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance();
    C.placeAtLineup(sim, a, pose, W, def.refs);
    ap = C.makePilot(sim, def, W, {}); ap.setRoute(a, a); ap.departFrom(a, a, site, { atHold: pose }); }
    const tx = Math.cos(pose.hdg), tz = Math.sin(pose.hdg);
    // the way flown: along +hdg or -hdg, and the strip's fall that way end to end (+ downhill)
    const wayS = (tx * Math.cos(a.hdg) + tz * Math.sin(a.hdg)) > 0 ? '+hdg' : '-hdg';
    const fallPct = 100 * (W.terrainH(a.x - tx * a.len / 2, a.z - tz * a.len / 2) - W.terrainH(a.x + tx * a.len / 2, a.z + tz * a.len / 2)) / a.len;
    const wayTxt = wayS + ' (' + (fallPct >= 0 ? 'down ' : 'up ') + Math.abs(fallPct).toFixed(1) + ' %)';
    let prof = {}, liftAgl = null, maxPit = -Infinity, minV = Infinity, airT = 0, rollLeft = null, trC = null, tmC = null, tdC = null, p0 = null, h0 = null, lift = null, off = false, touch = null, peak = -Infinity, fall = null, d15 = null, lvl = null, end = null;
    const hist = [];
    for (let s = 0; s < (mid === 'stand' ? 400 : 150) * 60; s++) {
      ap.update(1 / 60); sim.step(1 / 60);
      const t = s / 60, c = sim.cgPos(), v = sim.cgVel(), V = Math.hypot(v[0], v[1], v[2]);
      if (ap.phase === 'ROLL' && !p0) { p0 = [c[0], c[2]]; h0 = c[1]; rollLeft = a.len / 2 - ((c[0] - a.x) * tx + (c[2] - a.z) * tz); }
      const al = p0 ? (c[0] - p0[0]) * tx + (c[2] - p0[1]) * tz : 0;
      if (global.__LIFTOFF_TRACE && (s % 15) === 0) { const xT = sim.axes()[0]; global.__LIFTOFF_TRACE.push({ t: +t.toFixed(2), ph: ap.phase, V: +V.toFixed(1), agl: +(c[1] - W.terrainH(c[0], c[2])).toFixed(2), pit: +(57.3 * Math.asin(Math.max(-1, Math.min(1, -xT[1])))).toFixed(1), onG: sim.wheelsOnGround(), de: sim.ctl.de != null ? +(+sim.ctl.de).toFixed(3) : null, thr: sim.ctl.thr != null ? +(+sim.ctl.thr).toFixed(2) : null, flap: sim.ctl.flap != null ? +(+sim.ctl.flap).toFixed(2) : null, vs: +v[1].toFixed(2), lab: String(ap.status && ap.status.label || '').slice(0, 90), x: Math.round(c[0]), z: Math.round(c[2]) }); }
      if (!lift && ap.phase === 'LIFTOFF') { lift = { t, V, al, h: c[1] }; liftAgl = c[1] - W.terrainH(c[0], c[2]); }
      if (lift) {
        const onG = sim.wheelsOnGround();
        // OFF = airborne half a second without a break (the pilot's own selfOff law): a wheel still settling at the rotation is not a
        // second touch; a lift to a metre and back (the user's complaint) is
        airT = onG === 0 ? airT + 1 / 60 : 0;
        if (!off && airT >= 0.5) off = true;
        if (off && onG > 0 && !touch) touch = { t: +(t - lift.t).toFixed(1), V: +V.toFixed(1) };
        if (off && c[1] > peak) peak = c[1];
        // PROFILE (A0 28 Dec: what the user would notice): the height over the ground 100 / 200 / 300 m past the lift-off (over the CG's at
        // the lift-off), the highest nose angle and the lowest speed in the first 30 s airborne
        if (off) {
          const xA_ = sim.axes()[0], pit = Math.asin(Math.max(-1, Math.min(1, -xA_[1])));
          if (t - lift.t < 30) { if (pit > maxPit) maxPit = pit; if (V < minV) minV = V; }
          const dA = al - lift.al, hg = c[1] - W.terrainH(c[0], c[2]) - liftAgl;
          for (const k of [100, 200, 300]) if (prof[k] == null && dA >= k) prof[k] = +hg.toFixed(1);
        }
        if (off && !fall && c[1] < peak - 0.3) fall = { t: +(t - lift.t).toFixed(1), h: +(c[1] - h0).toFixed(1), by: +(peak - c[1]).toFixed(2) };
        if (d15 == null && c[1] - h0 >= 15) d15 = al;
        // THE TREES UNDER THE CLIMB-OUT (A0 28 Dec, w14): the CG over the tallest top within 15 m - the record (the woodland, houses, props)
        // and the canopy map the drawn trees are planted from (outside the runways' cleared fans; coarse, so a bound), every 0.5 s airborne
        if (off && (s % 30) === 0 && sim.wheelsOnGround() === 0) {
          const r0 = c[1] - C.VPROFILE.topAt(W, c[0], c[2], 15, false), r1 = c[1] - C.VPROFILE.topAt(W, c[0], c[2], 15, true);
          if (!trC || r0 < trC.m) trC = { m: +r0.toFixed(1), at: Math.round(al) };
          if (!tmC || r1 < tmC.m) tmC = { m: +r1.toFixed(1), at: Math.round(al) };
          if (DRAWN && DRAWN.id === aid) { const q = drawnTop(c[0], c[2], 15);
            if (q.at && (!tdC || c[1] - q.top < tdC.m)) tdC = { m: +(c[1] - q.top).toFixed(1), at: Math.round(al), tree: q.at.slice(0, 2), h: +(q.top - W.terrainH(q.at[0], q.at[1])).toFixed(1), rec: q.at[3] === 'rec' }; }
        }
        hist.push([t, c[1]]);
        if (c[1] - h0 >= 15) {
          while (hist.length && hist[0][0] < t - 4) hist.shift();
          if (!lvl && hist.length && t - hist[0][0] > 3.9 && c[1] - hist[0][1] < 0.5) lvl = { t: +(t - lift.t).toFixed(1), h: +(c[1] - h0).toFixed(1) };
        }
      }
      if (lift && ap.phase !== 'LIFTOFF' && ap.phase !== 'CLIMB') { end = ap.phase; break; }
      // (the damage model's word: crashed (GATE DESTTO's), or ANY member broken - a branch through a wing counts, REDS 28 Dec)
      const dmS = sim.damage ? sim.damage() : null, crashed = !!(dmS && (dmS.crashed || dmS.breaks > 0 || (dmS.broken && dmS.broken.length > 0)));
      if (ap.phase === 'STOPPED' || ap.phase === 'ABORT' || crashed) { end = crashed ? 'BROKEN' : ap.phase; break; }
    }
    const dep = ap.report.dep || {}, P = dep.plan || {};
    const vsF = P.mode === 'stol' || P.mode === 'refuse' ? P.vsStol : P.vsTO;
    const back = (ap.report.verdicts || []).some(q => q.code === 'backtrack');
    const said = (ap.report.verdicts || []).filter(q => /declined|rejected|stol-takeoff|takeoff-way/.test(q.code)).map(q => q.code + ': ' + (q.note || q.text || q.msg || '')).slice(0, 2);
    return { verdicts: (ap.report.verdicts || []).slice(-12), phases: (ap.report.phases || []).slice(-16), status: ap.status && ap.status.label, mode: P.mode || dep.technique, k: dep.k, vr: dep.vr, vsF, lift, touch, fall, lvl, d15, end: end || ap.phase, outcome: ap.report.outcome, said, plan: P, mass: Math.round(sim.totalM), how: pose.how, trC, tmC, tdC, way: wayTxt, back, rollLeft, prof, maxPitDeg: isFinite(maxPit) ? +(maxPit * 57.3).toFixed(1) : null, minVs: isFinite(minV) && vsF ? +(minV / vsF).toFixed(2) : null, minV: isFinite(minV) ? +minV.toFixed(1) : null };
  } finally { if (a && keepA) { if (keepA.altiport === undefined) delete a.altiport; else a.altiport = keepA.altiport; if (keepA.landHdg === undefined) delete a.landHdg; else a.landHdg = keepA.landHdg; }
    if (prev == null) delete process.env.FLYDIY_LIFTOFF; else process.env.FLYDIY_LIFTOFF = prev; W.setWeather({ wind: { base: [0, 0, 0], gust: 0, refH: 10 } }); }
}

const fails = [];
const line = (r) => r.err ? r.err : (r.way ? '[' + r.way + '] ' : '') + (r.mode || '-') + (r.k ? ' k ' + r.k : '') + (r.vr ? ' Vr ' + r.vr : '') +
  (r.lift ? ' | off at ' + r.lift.V.toFixed(1) + ' m/s' + (r.vsF ? ' (' + (r.lift.V / r.vsF).toFixed(2) + ' Vs)' : '') + ' in ' + Math.round(r.lift.al) + ' m, 15 m in ' + (r.d15 != null ? Math.round(r.d15) + ' m' : '-') : ' | not airborne') +
  ' | ' + r.end + (r.outcome ? ' (' + r.outcome + ')' : '') + (r.touch ? ' | TOUCH ' + JSON.stringify(r.touch) : '') + (r.fall ? ' | FALL ' + JSON.stringify(r.fall) : '') + (r.lvl ? ' | LEVEL ' + JSON.stringify(r.lvl) : '') +
  (r.trC ? ' | over the tops: record ' + r.trC.m + ' m (at ' + r.trC.at + '), canopy map ' + r.tmC.m + ' m (at ' + r.tmC.at + ')' : '') +
  (r.tdC ? ', DRAWN TREES ' + r.tdC.m + ' m (at ' + r.tdC.at + ', a ' + r.tdC.h + ' m ' + (r.tdC.rec ? 'record' : 'drawn') + ' tree at ' + r.tdC.tree.join(',') + ')' : '');

// --mine (A0 28 Dec, not a gate row): the C172 at the mine strip (mn_strip, 250 m of gravel) light (half fuel, no baggage), as saved,
// and full (baggage to the C172R's 1111 kg gross), calm: the plan's numbers (the run left from the pose, the 1.25 / 1.4 / STOL runs,
// the STOL reserve, what is missing) and the flight
if (process.argv.includes('--mine')) {
  const C172 = 'builds/cessna172r_2026-11-08.json';
  const m0 = (() => { const d = defOf(C172), s = C.makeSim(d, W); s.reset(0); return s.totalM; })();
  const LOADS = [
    ['light', sp => { if (sp.fuel && sp.fuel.litres > 0) sp.fuel.litres *= 0.5; if (sp.cabin) sp.cabin.baggage = 0; }],
    ['as saved', null],
    ['full', sp => { if (sp.cabin) sp.cabin.baggage = (+sp.cabin.baggage || 0) + Math.max(0, 1111 - m0); }],
    // (A0: "the C172 with one pilot and a quarter of fuel") - cabin.occupied, one 0/1 per seat (G180), the pilot's chair only
    ['pilot + 1/4 fuel', sp => { if (sp.fuel && sp.fuel.litres > 0) sp.fuel.litres *= 0.25; if (sp.cabin) { sp.cabin.baggage = 0; const n = Math.max(4, +sp.cabin.seats || 0); sp.cabin.occupied = Array.from({ length: n }, (_, i) => i ? 0 : 1); } }]];
  let Psaved = null;
  for (const [nm, p] of LOADS) {
    if (p) Object.defineProperty(p, 'name', { value: nm });
    const r = fly(C172, 'mn_strip', 0, false, p);
    if (nm === 'as saved') Psaved = r.plan;
    console.log('  C172 mn_strip ' + nm + ': ' + r.mass + ' kg, pose ' + r.how + ' | plan ' + JSON.stringify(r.plan || {}) + ' | ' + line(r) + (r.said && r.said.length ? ' | ' + r.said.join(' / ') : ''));
  }
  // --surf (A0 28 Dec: "print the figures of GROUND_SURF ... and the run each gives the C172"): the as-saved C172's STOL run (1.1 Vs, full
  // flap) on each surface row, LEVEL, by the plan's own law - the run over its surface-and-grade factor at the mine, times each row's factor
  // (kS = (0.7 T/W - CRR) / (0.7 T/W - crr), CRR the grass datum the sheet's run is measured on). The rows are World's: reported, not changed
  if (Psaved && Psaved.kS > 0) {
    const d = defOf(C172), s = C.makeSim(d, W); s.reset(0);
    const PP = C.POWERPLANTS[d.params.powerplant], PR = d.params.prop || PP.prop;
    const tw = 0.7 * Math.max(1, PR.Tstatic * (d.params.nEngines || 1)) / (Math.max(1, Psaved.mass || s.totalM) * 9.81), CRR0 = C.GROUND_SURF[0][0];
    const base = Psaved.nStol / Psaved.kS;
    console.log('  surfaces (C172 as saved, ' + Psaved.mass + ' kg, 0.7 T/W ' + tw.toFixed(3) + ', the sheet\'s run ' + Psaved.toRun + ' m on grass; STOL run on the level):');
    for (const k of Object.keys(C.GROUND_SURF)) {
      const row = C.GROUND_SURF[k], kS = Math.min(4, Math.max(0.5, (tw - CRR0) / Math.max(0.02, tw - row[0])));
      console.log('    row ' + k + ': rolling ' + row[0] + ', braking ' + row[1] + ', side ' + row[2] + ' -> x ' + kS.toFixed(3) + ' = ' + Math.round(base * kS) + ' m');
    }
  }
  console.log('GATE LIFTOFF (mine): DONE');
  process.exit(0);
}

// --plateau (A0 28 Dec, WS-811; not a gate row): the 3080 Gamer departure Perf recorded at Plateau Wild Strip - held at x 554 z -8958
// (the line-up its taxi reached), rolled EAST (+hdg) - flown by the new law and the old, calm; and the node's own choice from the
// skip's pose, both laws. Does the C172 climb from there, or refuse, or (the old law) hover low into the crash?
if (process.argv.includes('--plateau')) {
  const C172 = 'builds/cessna172r_2026-11-08.json', AT = { x: 554, z: -8958, sg: 1 };
  for (const [nm, card] of [['C172', C172], ['Cub', 'builds/cub_2026-09-20_corrected.json']]) {
    for (const old of [false, true]) {
      const r = fly(card, 'w15', 0, old, null, AT);
      console.log('  ' + nm + ' w15 east from x 554 (' + (old ? 'OLD law' : 'new law') + '): ' + r.how + ' | rolled with ' + (r.rollLeft != null ? Math.round(r.rollLeft) + ' m ahead' : '-') + ' | plan ' + JSON.stringify(r.plan || {}) + ' | ' + line(r) + (r.said && r.said.length ? ' | ' + r.said.join(' / ') : ''));
      const r2 = fly(card, 'w15', 0, old, null, null);
      console.log('  ' + nm + ' w15 the skip\'s own pose (' + (old ? 'OLD law' : 'new law') + '): ' + r2.how + ' | rolled with ' + (r2.rollLeft != null ? Math.round(r2.rollLeft) + ' m ahead' : '-') + ' | ' + line(r2) + (r2.said && r2.said.length ? ' | ' + r2.said.join(' / ') : ''));
    }
  }
  console.log('GATE LIFTOFF (plateau): DONE');
  process.exit(0);
}

// --trace=PLANE:strip[:wind] (not a row): one flight, a line every 0.25 s from the roll's last 3 s to 40 s past the lift-off - the
// phase, V and V / Vs, the height over the ground, the nose angle, the wheels down, the elevator, the throttle, the flap - the
// second touches of liftoff-13 (Jodel w9, Beaver w14, PC-6 tw_ski) read frame by frame
// ':stand' as the wind (29 Dec, w17): from the stand as departFrom plans it (taxi, line-up, roll; 400 s), and every trace prints the report's
// phases, the status and the pilot's said lines - a stop that said nothing shows as an empty list
const TRACE = (process.argv.find(q => q.startsWith('--trace=')) || '').slice(8);
if (TRACE) {
  const PL = PLANES.concat([['PC-6', 'builds/candidates/pc6_drafting_2026-11-11.json']]);
  for (const one of TRACE.split(',')) {
    const [nm, id, wn] = one.split(':'), card = (PL.find(p => p[0] === nm) || [])[1];
    if (!card) { console.log('  no plane ' + nm); continue; }
    const wind = wn === 'x4' ? 4 : wn === 'along+3' ? [0, 3] : wn === 'along-3' ? [0, -3] : 0, rows = [];
    global.__LIFTOFF_TRACE = rows;
    // ':plateau' = held at the 3080 Gamer line-up point of w15 (x 554, facing +hdg), as --plateau
    const r = fly(card, id, wind, process.argv.includes('--old'), null, wn === 'plateau' ? { x: 554, z: -8958, sg: 1 } : wn === 'stand' ? 'stand' : undefined);
    global.__LIFTOFF_TRACE = null;
    console.log('  TRACE ' + nm + ' ' + id + ' ' + (wn || 'calm') + ': ' + line(r));
    // (':stand', and every trace: the phases the report holds and the pilot's last words - what a silent stop said, or that it said nothing)
    console.log('    phases ' + (r.phases || []).map(q => q.t + ' ' + q.phase).join(' > ') + ' | status [' + (r.status || '') + '] | outcome ' + (r.outcome || '-'));
    for (const q of (r.verdicts || [])) console.log('    said t ' + q.t + ' ' + q.code + ': ' + String(q.note || '').slice(0, 300));
    const liftT = rows.find(q => q.ph === 'LIFTOFF'), t0_ = liftT ? liftT.t : 0;
    // (never airborne: the whole run once a second, with the pilot's own status - what it waited for)
    if (!liftT) for (const q of rows) { if (Math.abs(q.t * 4 - Math.round(q.t) * 4) < 0.01) console.log('    t ' + q.t.toFixed(0) + ' ' + q.ph + ' [' + q.lab + '] V ' + q.V + ' agl ' + q.agl + ' thr ' + q.thr + ' x ' + q.x + ' z ' + q.z); }
    if (liftT) for (const q of rows) if (q.t >= t0_ - 3 && q.t <= t0_ + 40) console.log('    t ' + (q.t - t0_).toFixed(2) + ' ' + q.ph + ' V ' + q.V + ' (' + (r.vsF ? (q.V / r.vsF).toFixed(2) : '-') + ' Vs) agl ' + q.agl + ' nose ' + q.pit + ' deg gear ' + q.onG + ' de ' + q.de + ' thr ' + q.thr + ' flap ' + q.flap + ' vs ' + q.vs);
  }
  console.log('GATE LIFTOFF (trace): DONE');
  process.exit(0);
}

// --profile (A0 28 Dec, for the user's table; not a row): the C172, the Cub, the DC-3 and the PC-6 at HOME, w9 and w15, calm, the old
// law against the new: the height 100 / 200 / 300 m past the lift-off, 15 m at, the highest nose angle and the lowest V / Vs in the
// first 30 s airborne (Vs in the take-off flap: the flaps come up later, so the margin is read early), any second touch, the end
if (process.argv.includes('--profile')) {
  const PP = [['C172', 'builds/cessna172r_2026-11-08.json'], ['Cub', 'builds/cub_2026-09-20_corrected.json'], ['DC-3', 'builds/candidates/dc3_2026-10.json'], ['PC-6', 'builds/candidates/pc6_drafting_2026-11-11.json']];
  console.log('  plane strip law | mode, lift-off V/Vs at m | h +100 / +200 / +300 m | 15 m at | max nose | min V/Vs | touch | end');
  // (the new law first: the old law plans nothing, so its V / Vs is read against the new law's take-off Vs on the same strip; the
  // end is the phase the climb handed over to - CROSSWIND = the circuit's first turn reached, the normal end)
  let vsN = null;
  for (const [nm, card] of PP) for (const id of ['HOME', 'w9', 'w15']) for (const old of [false, true]) {
    const r = fly(card, id, 0, old);
    if (!old) vsN = r.vsF || null; else if (!r.vsF && vsN) { r.vsF = vsN; if (r.minV != null) r.minVs = +(r.minV / vsN).toFixed(2); }
    const p = r.prof || {};
    console.log('  ' + nm + ' ' + id + ' ' + (old ? 'old' : 'new') + ' | ' + (r.err ? r.err : (r.mode || '-') + ', ' + (r.lift ? (r.vsF ? (r.lift.V / r.vsF).toFixed(2) : '-') + ' Vs at ' + Math.round(r.lift.al) + ' m' : 'not airborne') +
                ' | ' + [100, 200, 300].map(k => p[k] != null ? p[k] + ' m' : '-').join(' / ') + ' | ' + (r.d15 != null && r.lift ? Math.round(r.d15 - r.lift.al) + ' m past' : '-') +
                ' | ' + (r.maxPitDeg != null ? r.maxPitDeg + ' deg' : '-') + ' | ' + (r.minVs != null ? r.minVs : '-') + ' | ' + (r.touch ? 'TOUCH ' + r.touch.t + ' s' : 'no') + ' | ' + r.end + (r.said && r.said.length ? ' | ' + r.said.join(' / ') : '')));
  }
  console.log('GATE LIFTOFF (profile): DONE');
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
  for (const id of STRIPS) for (const [wn, w] of (ALONG.has(id) ? WINDS.concat(WINDS_A) : WINDS)) {
    if (HARD.has(id) && !HEAVY.has(name)) continue;   // (the same skip in every shard, before take: the partition holds)
    if ((ONLY_S && !ONLY_S.includes(id.split('>')[0])) || (ONLY_P && !ONLY_P.includes(name))) continue;   // (--strip= / --plane=, by hand or a probe: never with --shard)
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
// F. AFTER A TAXI TIME-OUT (WS-811, A0 28 Dec, the Plateau C172 on the 3080: "after a taxi time-out the autopilot never takes off from where
// it stopped unless the runway ahead satisfies your own take-off plan ... otherwise it backtracks or says plainly why it won't go"): held
// MID-STRIP, 45 % of the strip ahead, calm. It rolls only with its plan met - lifted off inside 90 % of the run it had - or it backtracks
// to the end first, or it says why it does not go; never broken, never a second touch
const MIDS = ['w15', 'HOME', 'w9'], MIDP = new Set(['C172', 'DC-3', 'Cub']);
for (const [name, card] of PLANES) {
  if (!MIDP.has(name)) continue;
  for (const id of MIDS) {
    if ((ONLY_S && !ONLY_S.includes(id)) || (ONLY_P && !ONLY_P.includes(name))) continue;
    if (!SHD.take()) continue;
    const r = fly(card, id, 0, false, null, 0.45), tag = name + ' ' + id + ' mid-strip hold';
    let ok = true;
    if (r.err) { fails.push(tag + ': ' + r.err); ok = false; }
    else {
      if (r.end === 'BROKEN') { fails.push(tag + ': F. broken (the hold mid-strip)'); ok = false; }
      if (r.touch) { fails.push(tag + ': F. touched again ' + r.touch.t + ' s after the lift-off'); ok = false; }
      if (r.rollLeft != null && (!r.lift || r.lift.al > 0.9 * r.rollLeft)) {
        fails.push(tag + ': F. rolled with ' + Math.round(r.rollLeft) + ' m ahead and ' + (r.lift ? 'lifted off ' + Math.round(r.lift.al) + ' m in' : 'never lifted off') +
                   (r.back ? ' (after its backtrack)' : ' (no backtrack)') + ' - ' + r.end + (r.said.length ? ' ' + r.said.join(' / ') : '')); ok = false;
      }
      if (r.rollLeft == null && !r.said.length) { fails.push(tag + ': F. did not roll and said nothing - ' + r.end); ok = false; }
    }
    if (SHOW || !ok) console.log('  ' + (ok ? 'ok  ' : 'BAD ') + tag + ': ' + (r.err ? r.err : 'backtrack ' + (r.back ? 'yes' : 'no') + ', rolled with ' + (r.rollLeft != null ? Math.round(r.rollLeft) + ' m ahead' : '- (no roll)') + ' | ' + line(r)) +
                                 (r.said && r.said.length ? ' | ' + r.said.join(' / ') : ''));
  }
}
for (const f of fails) console.log('  FAIL ' + f);
console.log(`(${Math.round((Date.now() - t0) / 1000)} s)${SHD.tag}`);
console.log('GATE LIFTOFF: ' + (fails.length ? 'FAIL (' + fails.length + ')' : 'PASS'));
process.exit(fails.length ? 1 : 0);
