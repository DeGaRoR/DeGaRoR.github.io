#!/usr/bin/env node
// GATE TAXICLEAR (G710) — THE WAY OUT CLEARS THE PARKED AEROPLANES.
//
// The Jolene playtest (2026-09-26): "the autopilot gets a collision with the
// wing of the cub when getting out of the hangar". HOME's stand (-154, 712),
// its first taxi point (-135, 655) and the Cub o1 parked at (-150, 670) nose
// to the hangar: flown before G710 the stock build's wingtip went 0.76 m INTO
// the Cub's footprint. The site's declared way out is now bent round every
// parked aeroplane when the pattern is built (25_airfield.js gpClearWay), for
// the span that taxis it.
//
//   node tools/_taxiclear_check.js            -> "GATE TAXICLEAR: PASS|FAIL"
//   node tools/_taxiclear_check.js --show     -> every line, passed ones too
//   node tools/_taxiclear_check.js --calmutant -> 11's two calibrations fly their 17 Nov poses (before the user's AFB (30)
//                                               turned the summit): both calibration rows must go red
//
// WHAT IT ASSERTS
//   1 the footprint table (GP_PARKED_FOOT) holds every DEFAULT-LIST card's own nodes
//     as the game loads it (tools/parked_feet.js: loadBuild -> buildGen): half-span,
//     nose + 0.3 m of propeller, tail - a table that drifted under a real aeroplane
//     would plan a way through it; and every card fits FLEET_SPOT_FOOT (held at the
//     archetypes' envelope, ARCHETYPES RETIRED 24 Dec: no tie-down spot moves)
//   2 every parked aeroplane on Jolene is known by key (list:<n> in the table)
//     and within 400 m of a stand's way is on that site's `parked` list
//   3 PLANNED: every Jolene stand's routes out[0] and out[1], built for the
//     stock build's and the aluminium C172's span (bugReports/cessnaMetal (1)
//     .json = bugReports/cessnaMetal (1).json), keep the
//     CG track GP_CLEAR (1.5 m) + the half-span off every footprint, and
//     sitePatternIssues is empty
//   4 CALIBRATION: the same site with its parked list withheld plans the old
//     straight way, and THAT route comes inside the Cub's clearance - the
//     check in 3 can see the fault it guards (G772: HOME's authored ways now
//     thread the apron's gap, so the calibration replays the pre-G772 way)
//   5 FLOWN: both aeroplanes flown by THE PILOT (43_pilot.js) from HOME's
//     stand until they are 30 m past the farthest parked aeroplane: the wing
//     (the CG +- the half-span along the right axis, every 1/60 s) never
//     comes within 0.5 m of a footprint, and the taxi reaches that point
// MILL-TAXI (G1925-G1929, the user 2026-10-05: "In the old mill, the taxi circuit is too close from buildings, and an
// attempt to launch from there hits a building on the right"): 1-5 held the ways out off the PARKED AEROPLANES only;
// nothing held a route off a house. 6-9 are the other half - every solid thing the game registers (tools/_taxiclear_lib.js:
// the cooked places' obstacle grids, their props, cars and objects, the premises' trunks; the analytic world's houses):
//   6 THE CENSUS, Jolene: every stand x every validated build (the stock build, the aluminium C172 - 11 m, the widest -
//     and the user's Cub, builds/cub_2026-09-20_corrected.json), each on its own pattern: the stand, every route the
//     pattern hands the pilot (out[0], out[1], back[0], back[1], sampled as THE PILOT's path) keeps the build's half-span
//     + MARGIN (3 m) off every footprint, and the parked box (the build's own nodes at the stand) MARGIN; the roll printed
//   7 THE CENSUS, the procedural world: seed 0 (the game's) and the seeds that had a house on a strip (1, 6, 12, 42)
//   8 CALIBRATION: Jumbo Mine Street's pattern as it was (the lane up the street, the U-turn into the clinic, the stand
//     by the air taxi office) reads as the faults the user flew into - the mill inside 2 m of the way out's centreline
//   9 FLOWN: the Cub and the C172 by THE PILOT from the mill's stand to 30 m up, the obstacles IN the world: no node
//     inside an obstacle, no trunk hit, no crash, the wing's plan clearance to every footprint >= 1.5 m
//  10 THE FLEET'S TIE-DOWN SPOTS (G2223): every Jolene runway's spots (25_airfield.js fleetSpots) for every archetype
//     footprint that fits: in the field, flat, dry / afloat, 3 m off solids, every validated build's routes half + 3 m off,
//     no overlap; deterministic; HOME's painted stands first; a calibration (a box on the stand, on the mill: faults)
//  12 THE PLOTS (G2310 PREM-S3): every plot of Jolene's record (premises contract v1.34) off solids, the strip, the routes
//     and the tie-down spots; every plot's own way out censused as a stand's; calibrated (the mine's shed's would-be way)
// ~3-5 min (the island world, the cook read twice, four taxis); 11 (G2490) ~20 min more of one core - in 4 shards ~7 min wall.
// SIXTEEN HEAVY JOBS (REDS 14 Dec, A0: run alone on the cloud the gate was cut at 1800 s on both sides, hotfix 173; its shard
// 0 - sections 1-10 as one job + two of 11's - took 1616-1642 s there and 1743 s on the box). Measured on the box (master
// aa4c9e6d2): 1-5 115 s, 6-8 and the Cessna's mill flight 982 s, the Cub's 71 s, the Jodel's 224 s, 10 and 12 ~3 s. So: 1-5
// one job, 6-8 one, each of 9's three flights one, 10 one, then 11's nine as before, then 12 one - dealt round-robin, every
// row in exactly one shard. 9 puts the mill's solid things in the world in the shard(s) that fly from the mill (MILL_IN),
// and 11 then adds the rest (with the mill where 9 did not run) - each flight sees the world it saw before. Unsharded, all
// of it runs here in file order, as before
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname;
const PT = require(path.join(T, 'pilot_trace.js'));
PT.loadPanel();
const C = require(path.join(T, 'flight_core.js'));
const IN = require(path.join(T, 'island_node.js'));
const PF = require(path.join(T, 'parked_feet.js'));   // the default-list cards and their footprints (ARCHETYPES RETIRED)
const SHOW = process.argv.includes('--show');
let bad = 0;
const check = (ok, what, detail) => {
  if (!ok) bad++;
  if (!ok || SHOW) console.log((ok ? '  ok   ' : '  FAIL ') + what + (detail ? '  (' + detail + ')' : ''));
  return ok;
};
const FX = path.join(T, 'fixtures', 'island_jolene.json');
const METAL = path.join(T, '..', 'builds', 'cessna172r_2026-11-08.json');   // CANON-C172-GATES (A0 12 Nov): the canon Cessna 172, F-HCSN (builds/cessna172r_2026-11-08.json, plane-canon list:50) - the tour fixture bugReports/cessnaMetal (1).json is a test copy ("Test copy: aluminium C172 (2026-09-26)"): it never sets a flap (the w8 diag 12 Nov: fast 32-33 m/s at the gate, two go-arounds, a divert; F-HCSN landed first time)
const BUILDS = [{ key: 'stock', name: 'stock build' }, { key: METAL, name: 'Cessna 172 (F-HCSN)' }];
// G3074: THE METAL CESSNA BY THE MILL'S HOUSES (house3 / house4) - its rotation swings 2.9 deg right as the nosewheel unloads
// since JODEL-PITCH G2470 measured the Munk body couple along the body: the wing reads 1.49 m off (the base's 1.5+ was a
// fictitious couple's margin). The user, 13 Oct, BY NAME: "the 2 first issues are simple margins to recalibrate" - 1.45 m
// for that aeroplane at those two houses only; every other build and footprint keeps 1.5
// (G3077: declared at the top - inside sections 1-10's block shards 1-3 never had it and threw at 11c's wing row; and its
// regex held a backspace character where \b was meant, so the 1.45 m never applied)
const wingNeed = (B, at) => (B.key === METAL && /house[34]\b/.test(at || '')) ? 1.45 : 1.5;
// G2490 (ALTIPORT-TAXI): THE GATE IN SHARDS (run_gates `shards: 4`, REDS 14 Dec: sixteen heavy jobs - the header). Heavy job 1
// is sections 1-5 (and 11a's through-strip row); 6-8, each of 9's flights, 10, 11's plans and flights and 12 are jobs of their
// own, dealt round-robin. Unsharded, everything runs here, as before
const SHD = require(path.join(T, '_shard.js'));
const BASE = SHD.take();   // heavy job 1: sections 1-5

// 1 the footprint table against the default-list cards' own nodes, as the game loads each (ARCHETYPES RETIRED, 24 Dec)
if (BASE) {
  const LB = require(path.join(T, '_load_build.js'));
  const E = C.FLEET_SPOT_FOOT, cards = PF.cards();
  // THE CARDS A TIE-DOWN SPOT IS TOO SMALL FOR, by name (ARCHETYPES RETIRED, 24 Dec: FLEET_SPOT_FOOT is held at the archetypes'
  // envelope so no spot moves; the default list holds bigger aeroplanes than any archetype was). Each is printed every run with
  // its footprint; the based fleet (on hold since 22 Nov) must not stand one on a spot. A card that grows past the spot, or
  // one of these that shrinks into it, turns the row red until this list says so.
  const NOFIT = { 4: 'the career C172 on floats: nose 2.5 m (its float bows)', 12: 'the DC-3-alike: 29 m span, 17.2 m tail',
    24: 'the Pawnee: nose 2.3 m', 57: 'the PC-6: nose 3.0 m, tail 7.5 m', 58: 'the PC-6 on Wiplines: nose 3.7 m (its floats), tail 7.5 m',
    102: 'the Beaver: tail 7.6 m', 106: 'the Spitfire (WIP): nose 2.8 m',
    // (TAXICLEAR-FEET, 28 Dec: the two big cards that joined the shown set after T2, named for A0 as a finding - no number moved)
    128: 'the Twin Otter v2: 19.8 m span (half 9.9), tail 12.1 m', 129: 'the Beaver C-IYUK: tail 8.0 m' };
  // a card joined or left the shown set: the table is REFRESHED by the tool, never hand-typed, and never as the cure for any other red
  const REFRESH = 'if a card joined/left the shown set: re-run node tools/parked_feet.js --write and name the card in the commit';
  let worst = null, n = 0;
  for (const c of cards) {
    const k = 'list:' + c.n, F = C.GP_PARKED_FOOT[k];
    if (!check(!!F, '1 ' + k + ' (' + c.name + ') has a footprint row', REFRESH)) continue;
    let r;
    try { r = PF.footOf(C, LB.loadBuild(c.file).spec).raw; } catch (e) { check(false, '1 ' + k + ' (' + c.name + ') loads', String(e && e.message || e).slice(0, 160)); continue; }
    const short = Math.max(r[0] - F[0], r[1] - F[1], r[2] - F[2]);
    if (!worst || short > worst.s) worst = { s: short, k };
    check(short <= 0.01, '1 ' + k + ' footprint holds its nodes', 'half ' + r[0].toFixed(2) + '/' + F[0] + ', nose ' + r[1].toFixed(2) + '/' + F[1] + ', tail ' + r[2].toFixed(2) + '/' + F[2] + ' - ' + c.name);
    const fits = F[0] <= E.half + 1e-9 && F[1] <= E.fwd + 1e-9 && F[2] <= E.aft + 1e-9;
    if (NOFIT[c.n]) { check(!fits, '1 ' + k + ' is too big for a tie-down spot, as named', F.join(' / ') + ' - ' + NOFIT[c.n]); if (!fits) console.log('  KNOWN ' + k + ' parks on no tie-down spot: ' + F.join(' / ') + ' over ' + E.half + ' / ' + E.fwd + ' / ' + E.aft + ' (' + NOFIT[c.n] + ')'); }
    else check(fits, '1 ' + k + ' fits the tie-down spot (FLEET_SPOT_FOOT ' + E.half + ' / ' + E.fwd + ' / ' + E.aft + ')', F.join(' / ') + ' - ' + c.name);
    n++;
  }
  check(n === cards.length && n >= 40, '1 the table was checked against ' + n + ' of ' + cards.length + ' default-list cards', worst ? 'tightest ' + worst.k + ' ' + worst.s.toFixed(2) + ' m' : '');
  const extra = Object.keys(C.GP_PARKED_FOOT).filter(k => !cards.some(c => 'list:' + c.n === k));
  check(!extra.length, '1 the table holds no row for a card the list does not show', extra.length ? extra.join(', ') + ' - ' + REFRESH : '');
}

const txt = fs.readFileSync(FX, 'utf8'), REC = JSON.parse(txt);
const WI = IN.islandWorld('jolene', { premises: txt });
const planes = REC.layers.objects.filter(o => o.kind === 'aircraft');
const stands = WI.aerodromes.filter(a => { const s = C.siteOf(a.id); return s && s.stand && s.taxiOut; });

// 2 the parked records on the sites
if (BASE) {
  check(planes.length >= 5 && stands.length >= 4, '2 Jolene has its parked aeroplanes and its stands', planes.length + ' parked, ' + stands.length + ' stands');
  for (const o of planes) check(/^list:\d+$/.test(o.key) && !!C.GP_PARKED_FOOT[o.key], '2 parked ' + o.id + ' (' + o.key + ') has a footprint of its own');
  for (const a of stands) {
    const s = C.siteOf(a.id), way = [[s.stand.x, s.stand.z]].concat(s.taxiOut);
    const want = planes.filter(o => way.some(q => Math.hypot(q[0] - o.x, q[1] - o.z) < 400)).map(o => o.id).sort();   // the frame is the identity on Jolene
    const have = (s.parked || []).map(p => p.id).sort();
    check(JSON.stringify(want) === JSON.stringify(have), '2 ' + a.id + ' carries its parked aeroplanes', have.join(' ') || 'none');
  }
}

// the samples of a route closer than `need` to a footprint: the worst, or null
if (BASE) {   // sections 3-5 (G2490: shard 0)
const worstOf = (P, parked, ids, need) => {
  if (!ids || !parked || !parked.length) return null;
  const path_ = C.patternPath(P, ids, 1.0);
  let w = null;
  for (const q of path_.pts) for (const p of parked) { const d = C.gpParkedDist(p, q.x, q.z) - need; if (!w || d < w.d) w = { d, x: q.x, z: q.z, id: p.id }; }
  return w;
};
const spanOf = key => { const def = C.buildGen(PT.specOf(key).spec); return def.params.gen.span; };

// 3 planned, 4 calibration
for (const B of BUILDS) {
  const half = spanOf(B.key) / 2, need = half + C.GP_CLEAR;
  for (const a of stands) {
    const s = C.siteOf(a.id), P = C.sitePattern(a, s, { half });
    const iss = C.sitePatternIssues(P, a, s, 6, C.patternPath);
    check(!iss.length, '3 ' + B.name + ' ' + a.id + ' pattern sound', iss[0] || '');
    for (const T_ of [0, 1]) {
      const w = worstOf(P, s.parked, P.routes.out[T_], need);
      check(!w || w.d >= -0.05, '3 ' + B.name + ' ' + a.id + ' out[' + T_ + '] clears the parked aeroplanes by ' + need.toFixed(1) + ' m',
            w ? 'nearest ' + w.id + ' at ' + (w.d + need).toFixed(2) + ' m, (' + w.x.toFixed(1) + ', ' + w.z.toFixed(1) + ')' : 'none near');
    }
    if (a.id === 'HOME') {
      // G772: HOME's ways out were re-authored through the apron's gap (taxiOut for 13, taxiOut1 for 31), so a
      // narrow wing needs no bend and a wide one a small one: the way is CLEAR, as authored or as bent
      check(!!(P.clearance && P.clearance.ok), '3 ' + B.name + ' HOME way out is clear (as authored or bent)', JSON.stringify(P.clearance));
      // ...and the calibration replays the way that was authored before G772 (the straight leg to the NE arm's
      // mouth, G710's own fault case), unbent: it must still read as the fault check 3 guards
      const s0 = Object.assign({}, s, { taxiOut: [[-135, 655], [-133, 590], [-120, 500], [-92, 442]] }); delete s0.parked; delete s0.taxiOut1;
      const P0 = C.sitePattern(a, s0, { half });
      // (G1926: o1 stands 2.5 m further west, off the authored ways by the census's half-span + 3 m: the old way is
      // measured against that law, half + 3 m, and still reads as the fault)
      const need4 = half + 3;
      // (t53, SCENERY-ED-1 G2893: the user's rev 28 moved their Cub o1 off that old way - the calibration stands its OWN Cub
      //  on the unbent way's second leg, so the row keeps proving the clearance check reads the fault whatever the user parks)
      const cal = [{ id: 'o1', key: 'list:1', x: -134, z: 622, ry: -1.5708 }].concat((s.parked || []).filter(q => q.id !== 'o1'));
      const w0 = worstOf(P0, cal, P0.routes.out[0], need4);
      check(!!w0 && w0.d < -1 && w0.id === 'o1', '4 ' + B.name + ' calibration: the unbent HOME way passes inside the Cub o1\'s clearance',
            w0 ? w0.id + ' at ' + (w0.d + need4).toFixed(2) + ' m of ' + need4.toFixed(1) : 'nothing near');
    }
  }
}

// 5 flown
for (const B of BUILDS) {
  const a = WI.aerodromes.find(q => q.id === 'HOME'), s = C.siteOf('HOME');
  const def = C.buildGen(PT.specOf(B.key).spec), half = def.params.gen.span / 2;
  const sim = C.makeSim(def, WI); sim.reset(0); if (sim.stance) sim.stance(); C.placeAtStand(sim, a, s.stand);
  for (let i = 0; i < 600; i++) sim.step(1 / 60);
  const ap = C.makePilot(sim, def, WI, { style: 'normal' }); ap.setRoute(a, a); ap.departFrom(a, a, s);
  const far = Math.max(...s.parked.map(p => Math.hypot(p.x - s.stand.x, p.z - s.stand.z))) + 30;
  let minD = Infinity, at = null, t = 0, past = false;
  for (let k = 0; k < 60 * 180 && !past; k++) {
    ap.update(1 / 60); sim.step(1 / 60); t += 1 / 60;
    const cg = sim.cgPos(), zR = sim.axes()[2], rl = Math.hypot(zR[0], zR[2]) || 1;
    for (let f = -1; f <= 1.0001; f += 0.1) {
      const x = cg[0] + zR[0] / rl * half * f, z = cg[2] + zR[2] / rl * half * f;
      for (const p of s.parked) { const d = C.gpParkedDist(p, x, z); if (d < minD) { minD = d; at = p.id + ' at (' + cg[0].toFixed(1) + ', ' + cg[2].toFixed(1) + ') in ' + ap.phase; } }
    }
    past = Math.hypot(cg[0] - s.stand.x, cg[2] - s.stand.z) > far;
  }
  check(past, '5 ' + B.name + ' taxied 30 m past the parked aeroplanes', 't ' + t.toFixed(0) + ' s, ' + ap.phase);
  check(minD >= 0.5, '5 ' + B.name + ' wingtip kept 0.5 m off every parked footprint', 'nearest ' + minD.toFixed(2) + ' m, ' + at);
  console.log('  ' + B.name.padEnd(15) + ' span ' + (2 * half).toFixed(1) + ' m: flown, nearest wing to a parked footprint ' + minD.toFixed(2) + ' m (' + at + ')');
}
}   // (BASE: sections 3-5)

// 6-9 MILL-TAXI (G1925-G1929): every stand and route against every solid thing
const L = require(path.join(T, '_taxiclear_lib.js'));
const VB = L.BUILDS.map(B => { const def = C.buildGen(PT.specOf(B.key).spec); return Object.assign({}, B, { def, dims: L.buildDims(C, def) }); });
check(Math.max(...VB.map(B => B.dims.half)) >= 5.49, '6 the widest validated build is the 11 m C172', VB.map(B => B.name + ' ' + (2 * B.dims.half).toFixed(2)).join(', '));
const SH = L.islandObstacles(C, 'jolene', 'town').concat(L.treeTrunks(WI)).concat(L.registryObstacles(WI));
const IX = L.index(SH);
const tags = {}; for (const q of SH) tags[q.tag] = (tags[q.tag] || 0) + 1;
check(tags.item > 50 && tags.house > 100 && tags.prop > 1000 && tags.tree > 1000 && tags.aircraft >= 5, '6 the obstacle set is the shipped one', Object.entries(tags).map(e => e.join(' ')).join(', '));
const J68 = SHD.take();   // heavy job 2: sections 6-8 (REDS 14 Dec)
if (J68) {   // sections 6-8
const showRows = (rows, label) => {
  let n = 0;
  for (const r of rows) {
    if (r.need === null) { if (SHOW) console.log('       ' + label + ' ' + r.id + ' ' + r.build + ' ' + r.what + ' ' + r.d.toFixed(2) + ' m (' + r.near + ')'); continue; }
    n++;
    check(r.ok, label + ' ' + r.id + ' ' + r.build + ' ' + r.what + ' keeps ' + r.need.toFixed(2) + ' m', r.d.toFixed(2) + ' m to ' + r.near + ' at (' + r.at[0].toFixed(1) + ', ' + r.at[1].toFixed(1) + ')');
  }
  return n;
};
{
  const rows = L.census(C, WI, IX, VB);
  const n = showRows(rows, '6 Jolene');
  const ids = new Set(rows.map(r => r.id));
  check(n >= 60 && ['HOME', 'w3', 'mn_strip', 'nv_strip', 'tw_ski'].every(id => ids.has(id)), '6 every Jolene stand was censused', n + ' rows, ' + Array.from(ids).join(' '));
  const mn = rows.filter(r => r.id === 'mn_strip' && r.need !== null).reduce((m, r) => Math.min(m, r.d - r.need), Infinity);
  console.log('  Jolene: ' + n + ' stand / parked / route rows, Jumbo Mine Street\'s tightest ' + mn.toFixed(2) + ' m over its need');
}
for (const seed of [0, 1, 6, 12, 42]) {
  const W = C.makeWorld(seed), I = L.index(L.registryObstacles(W));
  const rows = L.census(C, W, I, VB.filter(B => B.dims.half === Math.max(...VB.map(b => b.dims.half))));
  const n = showRows(rows, '7 seed ' + seed);
  check(n >= 20, '7 seed ' + seed + ' censused', n + ' rows, ' + W.obstacles.count + ' houses');
  const roll = rows.filter(r => r.need === null).reduce((m, r) => Math.min(m, r.d), Infinity);
  check(roll >= 8.5, '7 seed ' + seed + ' no strip\'s roll within 8.5 m of a house', roll.toFixed(2) + ' m');
}
// 8 calibration: the mill's pattern before G1925 (the nodes it moved, as they were)
{
  const a = WI.aerodromes.find(q => q.id === 'mn_strip'), s = C.siteOf('mn_strip');
  const P0 = JSON.parse(JSON.stringify(C.sitePattern(a, s, {})));
  const by = {}; for (const q of P0.nodes) by[q.id] = q;
  Object.assign(by.stand, { x: 7281.85, z: -15319.76 }); Object.assign(by.c1, { x: 7263.829, z: -15342.268 });
  Object.assign(by.l0a, { x: 7270.84, z: -15313.775 }); Object.assign(by.l0b, { x: 7248.923, z: -15311.856 }); Object.assign(by.l0c, { x: 7247.005, z: -15333.773 }); Object.assign(by.d0, { x: 7257.092, z: -15344.694 });
  P0.routes = { out: [['stand', 'tx0', 'c0', 'hold0'], ['stand', 'tx0', 'c1', 'l1a', 'l1b', 'l1c', 'd1', 'hold1']], back: [['l0a', 'l0b', 'l0c', 'd0', 'hold0'], ['l1a', 'l1b', 'l1c', 'd1', 'hold1']] };
  const r = L.censusSite(C, IX, a, P0, 8.5), o1 = r.routes.find(q => q.name === 'out[1]'), b0 = r.routes.find(q => q.name === 'back[0]');
  check(o1.worst.d < 2 && /mill$/.test(o1.worst.what.id), '8 calibration: the old way up the street passes the mill inside 2 m', o1.worst.d.toFixed(2) + ' m to ' + L.fmtWhat(o1.worst.what));
  check(b0.worst.d < 2 && /clinic$/.test(b0.worst.what.id), '8 calibration: the old south U-turn passes the clinic inside 2 m', b0.worst.d.toFixed(2) + ' m to ' + L.fmtWhat(b0.worst.what));
  check(r.stand.d < 8.5 && /airtaxi$/.test(r.stand.what.id), '8 calibration: the old stand stood inside 8.5 m of the air taxi office', r.stand.d.toFixed(2) + ' m');
}
}   // (J68: sections 6-8)
// 9 flown from the mill (REDS 14 Dec: a heavy job a flight - 3, 4, 5; the mill's solid things go into the world in a shard
// that flies one, MILL_IN, and the obstacle row prints in the Cessna's)
const JODEL = (() => { const key = path.join(T, '..', 'builds', 'jodel_2026-09-20_corrected.json'); return { key, name: 'the Jodel', def: C.buildGen(PT.specOf(key).spec) }; })();
const B9 = VB.filter(b => b.key !== 'stock').concat([JODEL]), J9 = B9.map(() => SHD.take()), MILL_IN = J9.some(Boolean);
if (MILL_IN) {
  const a = WI.aerodromes.find(q => q.id === 'mn_strip'), s = C.siteOf('mn_strip');
  const put = L.intoWorld(C, WI, SH, a.x, a.z, 600);
  if (J9[0]) check(put.obstacles > 150 && WI.obstacles.count >= put.obstacles, '9 the mill\'s obstacles are in the world', put.obstacles + ' obstacles, ' + put.trunks + ' trunks');
  // PILOT-UNIFY (the user, 13 Nov via A0: "It doesn't matter that the Cessna can't take off from Jumbo Mine. But the CUB must be
  // able to do it, and the JODEL must be able to do it"): THE JODEL FLIES FROM THE MILL TOO - the validated Jodel
  // (builds/jodel_2026-09-20_corrected.json), the same three rows, by the one autopilot. (The Cessna's case becomes its said
  // decline at the hold once the go / no-go reads the surface and the slope - L40c)
  // (JODEL and B9 above, before the takes)
  for (let i9 = 0; i9 < B9.length; i9++) {
    if (!J9[i9]) continue;
    const B = B9[i9];
    const F = L.flyOut(C, WI, IX, B.def, a, s);
    // PILOT-GONOGO (THE USER'S RULING, 13 Nov, via A0: "It doesn't matter that the Cessna can't take off from Jumbo Mine. But the CUB must
    // be able to do it, and the JODEL must be able to do it"): THE CESSNA'S ROW ALONE passes on a take-off DECLINED AT THE HOLD, said
    // with its numbers (43_pilot.js HOLD's go / no-go: 'not taking off from ...: the take-off run needs N m, M m of strip - too short');
    // an abort mid-roll (the old 'will not reach Vr' at 78 s) stays red, and the Cub's and the Jodel's rows ask the take-off as before
    // DARE (the user, 17 Nov: 'it can go and crash, but it shouldn't decline too politely'): the hold no longer declines (43 holdDecline):
    // THE CESSNA TRIES - it rolls, and either flies or the roll's own law rejects it, SAID with its numbers ('will not reach Vr ...') and
    // stopped (the row below: nothing touched, not crashed). A decline at the hold is red now; the Cub's and the Jodel's rows ask the take-off
    const cessTried = B.key === METAL && !F.air && F.phases.includes('ROLL') && F.phases.includes('ABORT') && !!F.rejected && !F.declined;
    check(F.air || cessTried, '9 ' + B.name + ' taxied from the mill and took off' + (B.key === METAL ? ', or tried and rejected on the roll, its reason said (the user\'s dare, 17 Nov)' : ''),
      't ' + F.t.toFixed(0) + ' s, ' + F.phases.join('>') + (F.rejected ? ' | ' + F.rejected : '') + (F.declined ? ' | declined: ' + F.declined : ''));
    if (cessTried) console.log('  KNOWN 9 ' + B.name + ' from the mill: tried, rejected on the roll - ' + F.rejected);
    check(F.contacts === 0 && F.trunkHits === 0 && !F.crashed, '9 ' + B.name + ' touched nothing', F.contacts + ' node contacts' + (F.cWhat ? ' (' + F.cWhat + ')' : '') + ', ' + F.trunkHits + ' trunk hits, crashed ' + F.crashed);
    check(F.minWing >= wingNeed(B, F.at), '9 ' + B.name + ' wing kept ' + wingNeed(B, F.at) + ' m off every footprint', F.minWing.toFixed(2) + ' m, ' + F.at);
    console.log('  ' + B.name.padEnd(15) + ' span ' + F.span.toFixed(1) + ' m from the mill: ' + (F.air ? 'airborne' : 'NOT airborne') + ' at ' + F.t.toFixed(0) + ' s, the wing ' + F.minWing.toFixed(2) + ' m off the nearest footprint (' + F.at + ')' + (Number.isFinite(F.overMin) ? '; flew over a footprint ' + F.overMin.toFixed(1) + ' m above its top (' + F.overAt + ')' : '') + ', ' + F.contacts + ' contacts, ' + F.trunkHits + ' trunk hits');
  }
}

// 10 THE FLEET'S TIE-DOWN SPOTS (G2223, FLEET-PROPS A): every Jolene runway's ordered spots (25_airfield.js fleetSpots:
// the painted stands first, then the apron ring), held by spotCensus to the census's rules, independently of the planner:
// for every spot and every archetype footprint that fits it - inside the field, flat, dry (afloat on the water fields),
// 3 m off every solid thing, every validated build's routes its half-span + 3 m off - and no two spots overlapping; the
// list the same on a second call; HOME's first spots its painted stands; a CALIBRATION: the stand's own box and a box
// on the mill read as faults
if (SHD.take()) {   // heavy job 6 (REDS 14 Dec)
  // (ARCHETYPES RETIRED: the footprint set the spots are cooked against, frozen - FLEET_SPOT_FEET, fleetSpots' flatness test's own)
  const foots = {}; for (const k in C.FLEET_SPOT_FEET) { const f = C.FLEET_SPOT_FEET[k]; foots[k] = { half: f[0], fwd: f[1], aft: f[2] }; }
  foots.default = { half: C.GP_PARKED_DEFAULT[0], fwd: C.GP_PARKED_DEFAULT[1], aft: C.GP_PARKED_DEFAULT[2] };
  const t0 = Date.now(), SC = L.spotCensus(C, WI, IX, VB, foots);
  // (G3014: the user's rev 26 shipped strips 10 and 11 (w5, w6) - ten runways; the count is the shipped record's)
  // (the user's Jolene AFB (39) save, 5 Dec, landed at their word 6 Dec: + w20 Pacific Airfield, w21 its gravel, w22 Long Lake, w23 Glider Field - 28 -> 32)
  // (the user's Jolene AFB (41) save, map rev 40: + w24 Deer's Bar - 32 -> 33)
  const NRW = 33;   // (rev 27: w7, the North East strip; rev 28: w4 strip 9, w8 strip 13; G3097: w1 the Cabin Strip; CABIN-LAKE: cb_sea; OBSERVATORY-SITE: mt_strip; AFB-0220: xw_rough; SCENERY-SHIP-23, the user's Jolene AFB (23) save 30 Nov: + w9-w14; the user's AFB (24) export: + w15; the user's AFB (30) export, merged on (24): + w16-w19)
  check(WI.aerodromes.length === NRW && SC.per.length === NRW, '10 Jolene\'s ' + NRW + ' runways', SC.per.map(p => p.id).join(' '));
  for (const p of SC.per) {
    // a field with no room stands no spot (never a bad one): every candidate it had was refused by a rule
    const refused = Object.values(p.why).reduce((a, b) => a + b, 0);
    // (AFB-0220: a field whose record says `ties: false` - 27_premises stageAero, 02/20's unmaintained rough lane - stands none by its own
    //  word: fleetSpots answers { stage: 1 } and nothing else)
    const tiesOff = p.n === 0 && p.why && p.why.stage === 1 && Object.keys(p.why).length === 1;
    check(p.n >= 1 || refused >= 20 && !tiesOff || tiesOff, '10 ' + p.id + (p.n ? ' has tie-down spots' : tiesOff ? ' has none: its record says ties: false' : ' has no room: every candidate refused by the rules'), p.n + ' (' + p.kinds + '); refused: ' + JSON.stringify(p.why));
    check(p.same, '10 ' + p.id + ' spots are deterministic (the same list on a second call)');
  }
  check(SC.per.filter(p => p.n >= 1).length >= 6 && SC.per.reduce((a, p) => a + p.n, 0) >= 50, '10 the fleet has room on six or more of the ' + NRW + ' runways', SC.per.filter(p => p.n >= 1).length + ' runways, ' + SC.per.reduce((a, p) => a + p.n, 0) + ' spots');
  const home = SC.per.find(p => p.id === 'HOME');
  check(!!home && home.n >= 8 && /^s+a/.test(home.kinds) && home.spots[0].id.indexOf('stand:af_m_park:') === 0, '10 HOME: its painted stands (af_m_park) first, then the apron round the stand', home ? home.n + ' ' + home.kinds + ' ' + home.spots.slice(0, 3).map(q => q.id).join(' ') : 'none');
  let n = 0;
  for (const r of SC.rows) { n++; if (!r.ok || SHOW) check(r.ok, '10 ' + r.id + ' ' + r.spot + ' [' + r.foot + '] ' + r.what, (r.d != null ? r.d.toFixed(2) + ' m' + (r.need != null ? ' of ' + r.need.toFixed(2) : '') : '') + (r.near ? ' (' + r.near + ')' : '')); }
  check(n > 500 && SC.rows.every(r => r.ok), '10 every spot x every archetype footprint that fits: in the field, flat, dry / afloat, clear; no overlap', n + ' rows, ' + SC.rows.filter(r => !r.ok).length + ' failing');
  // G2225 (FLEET-STAND): the page stands the fleet on src/viewer/fleet_spots_pack.js - it must be THIS census, byte for byte
  {
    let src = ''; try { src = fs.readFileSync(path.join(T, '..', 'src', 'viewer', 'fleet_spots_pack.js'), 'utf8'); } catch (e) {}
    const m = /window\.FLEET_SPOTS_PACK = (\{.*\});/.exec(src), fresh = JSON.stringify(L.spotPack(C, SC, 'jolene', 'town'));
    check(!!m && m[1] === fresh, "10 the page's fleet pack (src/viewer/fleet_spots_pack.js) is this census", !m ? 'no pack' : m[1] === fresh ? 'fresh' : 'STALE - re-cook: node tools/fleet_spots.js --cook');
  }
  // calibration: the spot rules see a fault - a box on HOME's stand (its routes start there), a box on the mill
  const a = WI.aerodromes.find(q => q.id === 'HOME'), s = C.siteOf('HOME'), inp = L.spotInputs(WI, IX, SC.pave);
  const st = s.stand, f0 = foots.c172, bx = { x: st.x, z: st.z, ry: 0, half: f0.half, fwd: f0.fwd, aft: f0.aft };
  const P = C.sitePattern(a, s, { half: 5.5 }), pts = L.routesOf(C, P).reduce((l, r) => l.concat(r.pts), []);
  const wr = pts.reduce((m, q) => Math.min(m, C.fleetSpotDist(bx, q.x, q.z)), Infinity);
  check(wr < 8.5, '10 calibration: a box on HOME\'s stand reads inside its routes\' 8.5 m', wr.toFixed(2) + ' m');
  const mill = SH.find(q => /mill$/.test(q.id));
  const bm = mill ? { x: mill.x, z: mill.z, ry: 0, half: f0.half, fwd: f0.fwd, aft: f0.aft } : null;
  const wm = bm ? C.fleetSpotPts(bm, 0.25, true).reduce((m, q) => Math.min(m, inp.solid(q[0], q[1], 30)), Infinity) : null;
  check(bm && wm < 3, '10 calibration: a box on the mill reads inside 3 m of a solid thing', bm ? wm.toFixed(2) + ' m' : 'no mill');
  console.log('  10 the fleet\'s spots: ' + SC.per.map(p => p.id + ' ' + p.n + ' (' + p.kinds + ')').join(', ') + '; ' + n + ' rows in ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
}

// 11 THE TURN-AROUND FROM WHERE A LANDING STOPPED (G2490, ALTIPORT-TAXI). The game, 8 Oct (train 40, the user's Cub, the
// 8 kt day, damage on): landed uphill at the Skyline altiport, the slope roll-on stopped it on the level part 33 m from the
// top end - 6 m short of the U-turn the pattern draws there - and the route back down, joined from that pose (a 2.7 m
// fillet for wheels that steer 11.3 m), ran the Cub 8 m wide into the tram station's corner: 'a fus member broke', 22 s
// into the leg. 6 holds the pattern's routes from their own first node, on the drawn centreline; nothing held the join
// from where a landing stops, nor the swing of a bend the wheels cannot steer. 43_pilot.js turnAtPose (G2490) sweeps a
// turn-around against the solid things the world holds and turns on the spot where the wings clear. Held here:
//   a PLANNED: every Jolene land strip x the validated land builds (the user's Cub, the Jodel, the metal Cessna) x poses
//     on the centreline facing either end 15-150 m from it, the island's solid things in the world: the plan DEPART makes
//     (tools/_taxiclear_lib.js planAt) keeps, on the census's own footprints - its CG track the half-span + MARGIN off
//     every footprint (the drawn line); a route it keeps, its bends tighter than the wheels widened by the shortfall (the
//     driven line); a turn on the spot, its disc (the airframe's reach + the CG's walk) MARGIN off
//   b CALIBRATION: the altiport's pose with the pilot blind to the obstacles (the planner as it was) plans the route the
//     game flew - its drawn line passes 6's rule, its driven line comes inside the tram station's margin
//   c FLOWN: the altiport's apron after the slope roll-on (the game's stop, 8 Oct: (335.7, -7843.8), the nose up the
//     strip) and Jumbo Mine's street 45 m from its south end: the three builds by THE PILOT (the chained leg the page
//     gives - departFrom, no site) - off the altiport to 30 m up, at Jumbo Mine to the take-off run - no node inside an
//     obstacle, no trunk, no crash, the wing 1.5 m off every footprint (9's bound, and 9's rule since G2530: a footprint
//     flown over with 15 m under the lowest node is cleared - _taxiclear_lib wingSpan); and the calibration flown: the Cub at
//     the altiport with the pilot blind goes into the station
//   (run_gates `shards: 4`: each plan census, the calibration and each flight a job - jobs 7-15 of the sixteen, the header)
{
  const t0 = Date.now();
  const LB = [{ key: path.join(T, '..', 'builds', 'cub_2026-09-20_corrected.json'), name: "the user's Cub" },
              { key: path.join(T, '..', 'builds', 'jodel_2026-09-20_corrected.json'), name: 'the Jodel' },
              { key: METAL, name: 'the Cessna 172 (F-HCSN)' }]
    .map(B => { const sp = PT.specOf(B.key).spec; return Object.assign({}, B, { def: C.buildGen(C.genMigrateSpec ? C.genMigrateSpec(sp) : sp) }); });
  // the solid things near every land strip into the world (9, where it flew in this process - MILL_IN - put the mill's: the
  // rest, and every strip's trunks again - intoWorld's trunks are one set)
  const mn = WI.aerodromes.find(q => q.id === 'mn_strip');
  const land = WI.aerodromes.filter(q => !q.water && q.kind !== 'water');
  const keep = SH.filter(s => land.some(q => Math.hypot(s.x - q.x, s.z - q.z) - (s.r || 0) < 700 + q.len / 2) && (!MILL_IN || s.tag === 'tree' || Math.hypot(s.x - mn.x, s.z - mn.z) - (s.r || 0) > 600));
  const put = L.intoWorld(C, WI, keep, 0, 0, Infinity);
  check(WI.obstacles.count > 300, '11 every land strip\'s solid things are in the world', WI.obstacles.count + ' obstacles, ' + put.trunks + ' trunks');
  const fmt = q => (isFinite(q.d) ? q.d.toFixed(2) + ' m (' + q.what + ')' : 'nothing near');
  // a: the census of the plans (a job per build)
  // THROUGH STRIPS (SCENERY-CLEANUP-2, the user 1 Dec, on New Community Runway w7 - 5 m wide since their AFB (30), its worksite
  //  drawn beside it: "that narrow zone is for going through, not turning around, that's done in the bush"): no turn-around is
  //  planned ON such a strip, so 11a does not ask one there. By name, for that strip alone - every other strip keeps its poses
  const THROUGH = { w7: 'no turn-around on w7 (a through strip): the user, 1 Dec' };
  if (BASE) check(Object.keys(THROUGH).join() === 'w7' && REC.layers.runways.some(q => q.id === 'w7' && q.wid <= 6), '11a the one through strip is the user\'s 5 m w7 (no other strip loses its turn-arounds)', Object.keys(THROUGH).join() + ', w7 ' + ((REC.layers.runways.find(q => q.id === 'w7') || {}).wid) + ' m');
  for (const B of LB) {
    if (!SHD.take()) continue;
    let n = 0, worst = null;
    for (const a of land) {
      if (THROUGH[a.id]) { console.log('  11a ' + a.id + ' ' + B.name + ': not planned - ' + THROUGH[a.id]); continue; }
      const b = land.find(q => q.id !== a.id), ux = Math.cos(a.hdg), uz = Math.sin(a.hdg);
      for (const sg of [1, -1]) for (const dEnd of [15, 25, 33, 45, 60, 90, 150]) {
        if (dEnd > a.len - 20) continue;
        const s = sg * (a.len / 2 - dEnd), pose = { x: a.x + ux * s, z: a.z + uz * s, hdg: Math.atan2(sg * uz, sg * ux) };
        const r = L.planAt(C, WI, IX, B.def, a, b, pose);
        const where = a.id + ' ' + (sg > 0 ? 'end1' : 'end0') + ' -' + dEnd + ' m ' + B.name;
        n++;
        const m = Math.min(r.drawn.d - L.MARGIN, r.driven.d, r.disc ? r.disc.d - L.MARGIN : Infinity);
        if (!worst || m < worst.m) worst = { m, where };
        const det = r.phase + ' ' + (r.turn ? 'turn' + (r.roll ? ' after ' + r.roll.toFixed(0) + ' m' : ' here') + ': ' : '') + r.ids + ' | drawn ' + fmt(r.drawn) + ', driven ' + fmt(r.driven) + (r.disc ? ', the turn\'s disc ' + fmt(r.disc) : '');
        // (the driven line's widening is the wheels' whole shortfall - an upper bound on the swing: held off the footprint)
        check(r.drawn.d >= L.MARGIN - 1e-9 && r.driven.d >= 0 && (!r.disc || r.disc.d >= L.MARGIN - 1e-9), '11a ' + where + ' the turn-around: drawn and turned ' + L.MARGIN + ' m off, driven off every footprint', det);
      }
    }
    check(n >= 70, '11a ' + B.name + ': every land strip x pose planned', n + ' plans; the tightest ' + (worst ? worst.m.toFixed(2) + ' m over its need at ' + worst.where : '-'));
    console.log('  11a ' + B.name.padEnd(16) + ' ' + n + ' turn-around plans, the tightest ' + (worst ? worst.m.toFixed(2) + ' m over its need (' + worst.where + ')' : '-'));
  }
  // b: the calibration - the altiport's game pose, the planner blind
  const tw = WI.aerodromes.find(q => q.id === 'tw_ski'), nv = WI.aerodromes.find(q => q.id === 'nv_strip');
  const POSE = { x: 335.69, z: -7843.75, hdg: -1.05 };
  // (SKYLINE-RESORT 13 Nov: the altiport halved, 380 x 18 -> 190 x 9 m. The game's stop of 8 Oct above, on the old strip's
  //  centreline 32.6 m from its top, now leaves the station's corner 3.5 m outside the narrower strip: no route from it meets
  //  the station, blind or seeing, so the two CALIBRATIONS lost their subject (the flights below still fly that stop). Each
  //  calibration flies the nearest pose that still reproduces the game's collision, searched with planAt / flyTurn over the
  //  apron 20-80 m from the top, 0-9 m toward the station, 3 headings; no single pose does both now:
  //  CAL_B (38 m from the top, 5 m toward the station): blind, drawn 6.5 m clear and driven 3.2 m into the station; seeing, a
  //  turn on the spot. CAL_C (28 m, 7 m toward it): the blind Cub flown (taxiPivAll false) into the station, 13 contacts)
  // (SKYLINE-RESORT 17 Nov: the 280 x 6 m strip's way out runs up the apron round the tram station's structure (tw_ski.taxiOut,
  //  the wingtip >= 4.4 m from every solid), so from 28 m the blind Cub now stops with its wing on the station's edge, 0 node
  //  contacts. Re-searched as this row flies it (dBl: taxiPivAll false, every land strip's solids in the world; a 14-34 m
  //  from the top, c -10..-14 toward the station, 3 headings): CAL_C 18 m down, 10 m toward it, nose 0.5 rad further round
  //  (-1.55) - the blind Cub into the station, 17 contacts at t 2 s (6 poses of the search hit; this the strongest that drives)
  // (PILOT-REDS 23 Dec, the Pilot coordinator's step 3a: THE THIRD TIME. The user's Jolene AFB (30) save, merged by train L40T
  //  (50b258b96, SCENERY-SHIP-30, 1 Dec), turned the summit site tw_s_summit 10 deg (yaw 0 -> 0.1745) and re-drew tw_ski's
  //  way out (taxiOut [328.5,-7839.4]... -> [323.2,-7846.5]...). From the 17 Nov poses, the blind pilot's route then ran
  //  2.09 m clear of a bin beside the pilot hut (11b: driven 1.94 m from tw_s_summit/pilothut on master 28eb53644), and the
  //  blind Cub stopped 0.01 m short of the station with 0 node contacts (11c). The rows were red from 50b258b96 on (bisected,
  //  each commit's own core: green at 6c43b5db8, red at 50b258b96). Nothing in the pilot changed. The rows still ask what
  //  they asked; only the poses moved, re-searched as the rows fly them, in the strip's frame (along from the centre toward
  //  the top end, across toward the station, the nose off the strip's heading). 11b: along 96-170 m, across -16..16, 6 noses,
  //  29 poses do both (blind into the station, seeing a turn on the spot); CAL_B the one that drives deepest at the game's
  //  own heading: 152 m, 5 m toward the station, -2.88 m into it. 11c: 24 poses flown; 7 hit the station (contacts, the wing
  //  on it); CAL_C the one that drives into it hardest: 144 m, 12 m toward it, nose 0.5 rad round - 55 contacts, not crashed.
  //  --calmutant flies the 17 Nov poses: both calibration rows go red, as on master (the instrument still sees a lost subject)
  const CAL_OLD = process.argv.includes('--calmutant');
  const CAL_B = CAL_OLD ? { x: 328.67, z: -7841.60, hdg: -1.05 } : { x: 340.09, z: -7861.74, hdg: -1.031 };
  const CAL_C = CAL_OLD ? { x: 334.34, z: -7861.42, hdg: -1.55 } : { x: 329.97, z: -7858.48, hdg: -1.531 };
  if (SHD.take()) {
    const r0 = L.planAt(C, WI, IX, LB[0].def, tw, nv, CAL_B, { blindPilot: true }), r1 = L.planAt(C, WI, IX, LB[0].def, tw, nv, CAL_B);
    check(!r0.turn && r0.drawn.d >= L.MARGIN && r0.driven.d < 0 && /station$/.test(r0.driven.what || ''), '11b calibration: the altiport pose, the pilot blind: the route the game flew - drawn ' + L.MARGIN + ' m clear, driven into the tram station',
      r0.ids + ' | drawn ' + fmt(r0.drawn) + ', driven ' + fmt(r0.driven));
    check(r1.turn && !r1.roll, '11b the altiport pose, the pilot seeing: the turn on the spot there', r1.ids + ' | disc ' + (r1.disc ? fmt(r1.disc) : '-'));
  }
  // c: flown (a job a flight)
  const flights = [{ a: tw, b: nv, pose: POSE, what: 'the altiport apron after the slope roll-on' }];
  { const ux = Math.cos(mn.hdg), uz = Math.sin(mn.hdg), s = -(mn.len / 2 - 45); flights.push({ a: mn, b: WI.aerodromes.find(q => q.id === 'w2'), pose: { x: mn.x + ux * s, z: mn.z + uz * s, hdg: Math.atan2(-uz, -ux) }, what: 'Jumbo Mine\'s street 45 m from its south end' }); }
  // G3077 (TORQUE-RETUNE-66): THE CUB IS THE REFERENCE FOR SHORT STRIPS (the user, 14 Oct: "Stop testing the Jodel, the cub is
  // the reference for short strips") - 11c's two flights are short strips' (the altiport's apron to East Point's 150 m,
  // Jumbo Mine's 250 m street): the Jodel's rows are dropped, check-only (it is still planned in 11a, as every land build)
  const LBc = LB.filter(B => B.name !== 'the Jodel');
  for (const Fl of flights) for (const B of LBc) {
    if (!SHD.take()) continue;
    let F = L.flyTurn(C, WI, IX, B.def, Fl.a, Fl.b, Fl.pose, { tMax: 150 });
    const tag = '11c ' + B.name + ' from ' + Fl.what;
    // G2540 (TORQUE-BUNDLE-45, with G2450 EAST-POINT-DEPART): East Point (150 m) is no destination for an aeroplane whose
    // sheet landing run is longer (the Jodel 183 m, the metal Cessna 249 m) - the pilot says so and does not go. The
    // refusal is held (said, with the reason) and the turn-around is flown to the next strip of the island's order, 02/20
    if (Fl.a === tw && !F.air && F.verdicts.some(v => /^strip-too-short/.test(v))) {
      const why = F.verdicts.find(v => /^strip-too-short/.test(v));
      check(/not going there/.test(why) && !F.phases.includes('ROLL'), tag + ': East Point refused before going, the reason said', why);
      F = L.flyTurn(C, WI, IX, B.def, Fl.a, WI.aerodromes.find(q => q.id === 'w2'), Fl.pose, { tMax: 150 });
      console.log('  11c ' + B.name.padEnd(16) + ' declines East Point (' + why + ') - flown to 02/20');
    }
    // the altiport's 280 m (SKYLINE-RESORT: 380 m, then 190 m, then the C172's limit) is left by every one; Jumbo Mine's 250 m is held to its taxi (the roll begun) - the take-off
    // there is the roll's own call (G531: a short field's reserve), printed
    // SKYLINE-RESORT (A0's call, 15 Nov): THE CANON CESSNA DOES NOT LEAVE THE 190 m ALTIPORT. F-HCSN (CANON-C172-GATES) needs
    // a 386 m take-off on the flat - ~290 m with CONTRACT_FIT.altiK - and is refused tw_ski at dispatch (its 237-249 m landing
    // run). Placed on the apron here it lines up 30 m below the top end and rejects 5 s into the roll ('will not reach Vr:
    // 1.30 m/s^2 needs 168 m more, 126 m left'); with that rule off (a scratch core) it ran off the low end on its wheels and
    // broke up 50 m down the hill - the rejection is right. Held: the rejection SAID, stopped ON the strip, nothing touched (the
    // rows below). OWED TO PILOT: "go/no-go misses the altiport credit case" - L40d's go/no-go declines at the HOLD elsewhere
    // (Jumbo Mine for the Cessna, East Point for the Jodel) but rolls here; when it declines at the hold, this row holds that
    if (Fl.a === tw && !F.air && B.key === METAL && tw.len < 300) {
      const rj = F.verdicts.find(v => /^rejected-takeoff/.test(v)), p = F.track[F.track.length - 1];
      const ux = Math.cos(tw.hdg), uz = Math.sin(tw.hdg), along = (p[0] - tw.x) * ux + (p[1] - tw.z) * uz, lat = -(p[0] - tw.x) * uz + (p[1] - tw.z) * ux;
      check(!!rj && F.phases.includes('ABORT') && p[2] === 'STOPPED' && Math.abs(along) <= tw.len / 2 && Math.abs(lat) <= (tw.wid || 9) / 2 + 1,
        tag + ': the altiport (' + tw.len + ' m) too short for it from where it lines up - the take-off rejected, said, and stopped on the strip',
        (rj || 'no rejection said') + ' | ' + F.phases.join('>') + ', stopped ' + along.toFixed(1) + ' m along / ' + lat.toFixed(1) + ' m across the strip (len ' + tw.len + ')');
    } else if (Fl.a === tw) check(F.air, tag + ': airborne', 't ' + F.t.toFixed(0) + ' s, ' + F.phases.join('>'));
    // PILOT-GONOGO (the user's ruling, 13 Nov - row 9's): the Cessna alone may end this taxi at the HOLD, lined up, with the take-off
    // declined and said with its numbers (the go / no-go's 'needs N m, M m of strip - too short'); the taxi to the run is what this
    // row holds, and a hold reached is that run reached. Any other build, or a decline without its numbers, still asks the roll
    else check(F.phases.includes('ROLL') || (B.key === METAL && F.phases.includes('HOLD') && F.verdicts.some(v => /^takeoff-declined: .*needs \d+ m, \d+ m of strip.*too short/.test(v))),
      tag + ': taxied to the take-off run' + (B.key === METAL ? ' (or to its hold, the take-off declined and said - the user, 13 Nov)' : ''), 't ' + F.t.toFixed(0) + ' s, ' + F.phases.join('>') + (F.air ? ', airborne' : ', ' + (F.verdicts.find(v => /reject|abort|declin/i.test(v)) || 'not airborne')));
    check(F.contacts === 0 && F.trunkHits === 0 && !F.crashed, tag + ': touched nothing', F.contacts + ' node contacts' + (F.cWhat ? ' (' + F.cWhat + ')' : '') + ', ' + F.trunkHits + ' trunk hits, crashed ' + F.crashed);
    check(F.minWing >= wingNeed(B, F.at), tag + ': the wing ' + wingNeed(B, F.at) + ' m off every footprint', F.minWing.toFixed(2) + ' m, ' + F.at);
    console.log('  11c ' + B.name.padEnd(16) + ' from ' + Fl.what + ': ' + (F.air ? 'airborne' : 'NOT airborne') + ' at ' + F.t.toFixed(0) + ' s, the wing ' + F.minWing.toFixed(2) + ' m off (' + F.at + ')' + (Number.isFinite(F.overMin) ? '; flew over a footprint ' + F.overMin.toFixed(1) + ' m above its top (' + F.overAt + ')' : '') + ', ' + F.contacts + ' contacts | ' + F.verdicts.filter(v => /pivot|taxi-clearance/.test(v)).join('; '));
  }
  if (SHD.take()) {
    // (G3800 TAILWHEELS: the calibration flies the path it was calibrated on - the route pivot the big airframe's alone
    // (ap.taxiPivAll false, an instrument's): with every taildragger's pivot the blind Cub turned round short of the tram
    // station, 4.2-4.6 m off it, and the instrument's control had nothing to see; measured: that pivot, not the wheel's law)
    const dBl = Object.assign({}, LB[0].def, { params: Object.assign({}, LB[0].def.params, { ap: Object.assign({}, LB[0].def.params.ap, { taxiPivAll: false }) }) });
    const F = L.flyTurn(C, WI, IX, dBl, tw, nv, CAL_C, { blindPilot: true, tMax: 30 });
    check(F.contacts > 0 && /station/.test(F.at || '') && F.minWing < 0.5, '11c calibration: the Cub from the altiport apron, the pilot blind: into the tram station', F.contacts + ' node contacts (' + F.cWhat + '), the wing ' + F.minWing.toFixed(2) + ' m (' + F.at + '), crashed ' + F.crashed);
  }
  console.log('  11 the turn-around' + SHD.tag + ' in ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s');
}

// 12 THE PLOTS (G2310 PREM-S3, sections in shard 0 with 1-10 - G2490 put 11 in shards), premises contract v1.34): every plot Jolene's record places, the footprint of the largest
// shell it is offered with: 3 m off every solid thing, off the strip's box by 15 m, every validated build's routes on the
// field's own pattern its half-span + 3 m off, and off the fleet's tie-down spots (FLEET_SPOT.gap); every plot with a way of
// its own (playerPlotSite: its stand and taxiOut) censused as a stand is (6): the stand, its parked box, every route
// half + 3 m off every solid thing, the pattern sound. CALIBRATION: the mine's shed given a way of its own (a stand off its
// door, down the street) reads MILL-TAXI's faults - which is why its plot has none; a plot moved onto the hut is seen.
// JOLENE-FOLD (the user, 25 Oct, on the base plot w1 and the AFB (19) cabin dressing: "2c and keep my props where they are,
// as long as they don't collide with a plane"): a prop by the plot's footprint is NOT a fault - the plot's solid row reads
// every solid thing BUT the props (IXP); a prop fails only where it meets a plane, and those rows stand on the full index
// (IX, props in): the fleet's spots (10, and the spots row below), every stand and route (6), a plot's own way (below).
if (SHD.take()) {   // heavy job 16 (REDS 14 Dec)
  const pave = L.paveOf(WI), inp = L.spotInputs(WI, IX, pave), IXP = L.index(SH.filter(q => q.tag !== 'prop' && q.tag !== 'prop?'));   // ('prop?': a prop whose key has no box, a 0.6 m disc)
  const foot = id => { for (const a in C.BASE_OFFERS) { const P = C.BASE_OFFERS[a].plots[id]; if (!P) continue; let HW = 0, HD = 0;
    for (const sh of P.shells) { const d = (P.dims && P.dims[sh]) || C.SHELLS[sh].dims; HW = Math.max(HW, d.HW); HD = Math.max(HD, d.HD); } return { HW, HD }; } return null; };
  const outline = (p, F, m) => { const fx = Math.cos(p.hdg), fz = Math.sin(p.hdg), nx = -fz, nz = fx, A = F.HD + m, B = F.HW + m, pts = [];
    for (let u = -A; u <= A + 1e-9; u += 0.5) for (let v = -B; v <= B + 1e-9; v += 0.5) if (Math.abs(Math.abs(u) - A) < 1e-9 || Math.abs(Math.abs(v) - B) < 1e-9 || (Math.abs(u % 2) < 1e-9 && Math.abs(v % 2) < 1e-9)) pts.push([p.x + fx * u + nx * v, p.z + fz * u + nz * v]);
    return pts; };
  const plotRows = (p, a, s) => {
    const F = foot(p.id), pts = outline(p, F, 0), R = C.siteRunway(a), rows = [];
    let sol = Infinity, what = null; for (const q of pts) { const n = IXP.nearest(q[0], q[1], 25); if (n && n.d < sol) { sol = n.d; what = n.s; } }
    rows.push(['3 m off every solid thing but a prop', sol >= L.MARGIN - 1e-9, sol.toFixed(2) + ' m' + (what ? ' to ' + L.fmtWhat(what) : '')]);
    const inR = pts.some(q => { const dx = q[0] - R.cx, dz = q[1] - R.cz, al = dx * R.dx + dz * R.dz, cr = dx * R.nx + dz * R.nz; return Math.abs(al) <= R.len / 2 + 15 && Math.abs(cr) <= R.half + 15; });
    rows.push(['15 m off the strip', !inR, '']);
    if (!a.water) for (const B of VB) {
      const P = C.sitePattern(a, s, { half: B.dims.half }), need = B.dims.half + L.MARGIN;
      let w = Infinity; for (const r of L.routesOf(C, P)) for (const q of r.pts) { if (Math.abs(q.x - p.x) > 90 || Math.abs(q.z - p.z) > 90) continue; for (const o of pts) w = Math.min(w, Math.hypot(q.x - o[0], q.z - o[1])); }
      rows.push(['off ' + B.name + "'s routes by " + need.toFixed(1) + ' m', w >= need - 1e-9, (w === Infinity ? '>90' : w.toFixed(2)) + ' m']);
    }
    const spots = C.fleetSpots(a, s, inp).spots;
    let sp = Infinity; for (const S of spots) for (const o of pts) sp = Math.min(sp, C.fleetSpotDist(S, o[0], o[1]));
    rows.push(['off the fleet\'s tie-down spots', sp >= C.FLEET_SPOT.gap - 1e-9, (sp === Infinity ? 'none' : sp.toFixed(2)) + ' m']);
    return rows;
  };
  let n = 0, nWay = 0;
  for (const a of WI.aerodromes) {
    const s = C.siteOf(a.id); if (!s || !s.plots) continue;
    for (const p of s.plots) {
      if (p.main) continue;
      n++;
      for (const [what, okr, d] of plotRows(p, a, s)) check(okr, '12 plot ' + p.id + ' ' + what, d);
      const PS = C.playerPlotSite(s, p.id, null);
      if (!PS.own || a.water || !PS.site.taxiOut) continue;
      nWay++;
      for (const B of VB) {
        const P = C.sitePattern(a, PS.site, { half: B.dims.half }), iss = C.sitePatternIssues(P, a, PS.site, 6, C.patternPath);
        check(!iss.length, '12 plot ' + p.id + ' ' + B.name + ' its way out is a sound pattern', iss[0] || '');
        const need = B.dims.half + L.MARGIN, r = L.censusSite(C, IX, a, P, need);
        check(r.stand && r.stand.d >= need - 1e-9, '12 plot ' + p.id + ' ' + B.name + ' its stand keeps ' + need.toFixed(2) + ' m', r.stand ? r.stand.d.toFixed(2) + ' m' : 'none');
        const st = P.nodes.find(q => q.kind === 'stand'), fst = P.routes.out[0] && P.nodes.find(q => q.id === P.routes.out[0][1]);
        const pc = L.parkedClear(IX, { x: st.x, z: st.z, hdg: Math.atan2(fst.z - st.z, fst.x - st.x) }, B.dims, L.MARGIN + 25);
        check(pc.d >= L.MARGIN - 1e-9, '12 plot ' + p.id + ' ' + B.name + ' parked box keeps ' + L.MARGIN + ' m', pc.d.toFixed(2) + ' m to ' + L.fmtWhat(pc.s));
        for (const q of r.routes) check(q.worst.d >= need - 1e-9, '12 plot ' + p.id + ' ' + B.name + ' route ' + q.name + ' keeps ' + need.toFixed(2) + ' m', q.worst.d.toFixed(2) + ' m to ' + L.fmtWhat(q.worst.what));
      }
    }
  }
  // (t53, A0's ruling (a), 13 Oct: HOME.2's own way out was dropped - it crossed rev 28's new main hangar - and it takes the
  //  field's until the user places it; one plot with a way of its own remains)
  check(n >= 5 && nWay >= 1, '12 Jolene\'s plots were censused', n + ' plots, ' + nWay + ' with a way of their own');
  // calibration: the mine's shed with a way of its own reads MILL-TAXI's faults; a plot on the hut is seen
  {
    const a = WI.aerodromes.find(q => q.id === 'mn_strip'), s = C.siteOf('mn_strip'), p = s.plots.find(q => q.id === 'mn_strip');
    const fake = Object.assign({}, s, { plots: [Object.assign({}, p, { stand: { x: 7274, z: -15201, hdg: -1.7326 }, taxiOut: [[7266, -15250], [7259.5, -15320]] })] });
    const PS = C.playerPlotSite(fake, 'mn_strip', null), B = VB.find(b => b.dims.half >= 5.49);
    // (the user's bumps on mn_strip, afb-0220-b2 17 Nov: a strip with micro is patterned on the rough lane, which keeps this
    //  way 8.68 m off the street's buildings - MILL-TAXI's fault no longer exists in it. The CALIBRATION is of the census, not
    //  of the bumps: it is patterned on the strip without its micro, the lane MILL-TAXI faulted on, and must still read < 4 m.
    //  The plots' own rows above keep the strip as it is)
    const aCal = Object.assign({}, a, { micro: null });
    const P = C.sitePattern(aCal, PS.site, { half: B.dims.half }), r = L.censusSite(C, IX, aCal, P, B.dims.half + L.MARGIN);
    const worst = r.routes.reduce((m, q) => Math.min(m, q.worst.d), Infinity);
    check(worst < 4, '12 calibration: a way of its own for the mine\'s shed comes inside 4 m of a building (MILL-TAXI\'s fault)', worst.toFixed(2) + ' m');
    const aw = WI.aerodromes.find(q => q.id === 'w3'), sw = C.siteOf('w3'), hut = SH.find(q => /s_strip\/hut$/.test(q.id));
    const onHut = Object.assign({}, sw.plots.find(q => q.id === 'w3'), { x: hut.x, z: hut.z });
    const rows = plotRows(onHut, aw, sw);
    check(!rows[0][1], '12 calibration: a plot moved onto Tamgas Hill\'s hut reads inside 3 m of a solid thing', rows[0][2]);
  }
  console.log('  12 the plots: ' + n + ' censused, ' + nWay + ' with a way of their own');
}

console.log('GATE TAXICLEAR: ' + (bad ? 'FAIL (' + bad + ')' : 'PASS'));
process.exit(bad ? 1 : 0);
