#!/usr/bin/env node
// GATE ONEWAYLAND (15 Dec 2026) - A ONE-WAY STRIP IS LANDED ITS ONE WAY.
//
//   node tools/_onewayland_check.js          -> "GATE ONEWAYLAND: PASS|FAIL"
//   node tools/_onewayland_check.js --show   -> every case and the pilot's reason
//
// The bug: the pilot scores both ways of a strip (25_airfield siteScoreDirections). Landing against a one-way strip's named way cost 500,
// a go-around too steep for the aeroplane 1000 - and a one-way strip is one because a hill stands past it. 14 of these 160 cases chose the
// closed way: the C172 and the Jodel at w2, the Cub at w4 (down 21 %), the Cub, the STOL Cessna and the PC-6 at the mine, the STOL
// Cessna at w13.
//   1 THE PILOT: five aeroplanes x every one-way strip of Jolene (landHdg) x calm and 1 kt, arriving from EVERY other land field
//     (from HOME alone it missed the Cub in from East Point, landed over w2's closed end): ap.landWayFrom (the very call its plan makes)
//     answers the named way
//   2 ...AND ITS PLAN SAYS SO: no case is refused (an answer every time), and where the go-around is too steep the reason names it
//   3 THE STORY's skip (79_story storyFinalWay) poses its final on the same way
//   4 THE CALIBRATION: a strip that names no way is still turned round by a go-around it cannot climb (the score keeps its -1000 there)
//   6 ...AND NEVER LEFT PAST ITS CLOSED END (19 Dec): every one-way strip's way out is back the way it is landed, named or not
//   7 ...AND STARTED FROM THERE (19 Dec): no parking - the start stands at the closed end, facing the open one: ON THE ORANGE POINT where the user
//     set one (runways.hold, metres in from the closed end: 68 of 176 at Top of the World, 83 of 217 at Barely A Strip), within 2 m of it
//   5 ...AND LEFT BY ITS OWN WAY OUT (A0 16 Dec): the same aeroplanes, strips and winds, the nose either way along the strip (it landed, it
//     turned): where the record names the way out (takeoffHdg; an altiport's downhill) ap.landWayFrom(.., 'takeoff') answers it;
//     where it names none, the same answer whichever way the aeroplane stands, and the strip is listed. Planned only, no flight
// ~40 s, one process.
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname, B = path.join(T, '..', 'builds');
const C = require(path.join(T, 'flight_core.js')), IN = require(path.join(T, 'island_node.js')), J = require(path.join(T, '_load_build.js'));
const SHOW = process.argv.includes('--show');
let nF = 0; const ok = (c, l, i) => { if (!c) nF++; if (!c || SHOW) console.log((c ? '  ok   ' : '  FAIL ') + l + (i ? '  (' + i + ')' : '')); };
const CARDS = [['C172', 'cessna172r_2026-11-08.json'], ['Cub', 'cub_2026-09-20_corrected.json'], ['Jodel', 'jodel_2026-09-20_corrected.json'],
  ['STOL Cessna', 'cessna_stol_2026-12-07.json'], ['PC-6', 'candidates/pc6_drafting_2026-11-11.json']];
const named = a => [Math.cos(a.landHdg), Math.sin(a.landHdg)];
// the record's way out: `departure` (takeoffHdg) names it; an altiport is left downhill; null: the record names none, the pilot's score chooses
const outOf = a => a.altiport ? named(a).map(v => -v) : typeof a.takeoffHdg === 'number' ? [Math.cos(a.takeoffHdg), Math.sin(a.takeoffHdg)] : null, unnamed = {};
const REC = JSON.parse(fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8')).layers.runways;
const PARKED = new Set(REC.filter(r => r.stand || r.site).map(r => r.id)), HOLD = Object.fromEntries(REC.filter(r => typeof r.hold === 'number').map(r => [r.id, r.hold]));
let n = 0, wrong = 0, steep = 0, strips = 0, nStart = 0, nFrom = 0, steepIn = 0, nOut = 0, wrongOut = 0, rev = 0;
for (const [nm, f] of CARDS) {
  const def = C.buildGen(J.loadBuild(path.join(B, f)).spec);
  for (const kts of [0, 1]) {
    const W = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });
    W.setDay({ wind: { kts, dirDeg: 131, gust: 0, refH: 10, breeze: 0 } });
    const H = W.aerodromes.find(q => q.id === 'HOME'), S = W.aerodromes.filter(q => typeof q.landHdg === 'number' && q.id !== 'HOME'), FROM = W.aerodromes.filter(q => !q.water && q.id !== 'HOME');
    nFrom = S.reduce((k, a) => k + FROM.length + (FROM.some(q => q.id === a.id) ? 0 : 1), 0);   // (from every land strip but itself, and HOME: a water lane is not among them)
    strips = S.length;
    const sim = C.makeSim(def, W); sim.reset(0);
    C.placeAtLineup(sim, H, { x: H.x, z: H.z, hdg: H.hdg }, W, def.refs);
    const ap = C.makePilot(sim, def, W, { style: 'normal', profile: 'expert' });
    for (const a of S) {
      const L = named(a);
      for (const from of [...FROM.filter(q => q.id !== a.id), H]) {   // HOME last: section 5 reads that route
        ap.setRoute(from, a);
        const r = ap.landWayFrom(a, from.x, from.z, 'land'); n++;
        const good = !!r && r.u[0] * L[0] + r.u[1] * L[1] > 0; if (!good) wrong++;
        if (r && /the one way in, its go-around needs/.test(r.why || '')) steep++;
        if (r && /the one way in, its approach needs/.test(r.why || '')) steepIn++;
        ok(good, '1 ' + nm + ' ' + kts + ' kt from ' + from.id + ' at ' + a.id + ' lands the named way', r ? r.why : 'no answer');
      }
      const O = outOf(a), Q = [1, -1].map(sg => ap.landWayFrom(a, a.x - sg * 100 * Math.cos(a.hdg), a.z - sg * 100 * Math.sin(a.hdg), 'takeoff'));   // dirAt reads (a.x - x, a.z - z): the nose along +hdg, then against it
      // ONE-WAY-OUT (19 Dec): a one-way strip always has a way out (27_premises: its `departure`, else back out the way it is landed);
      // none of Jolene's goes on past the closed end - the Cub did at Bear Hilltop and hit the hill 365 m on (a tester's log, 18 Dec)
      ok(!!O && O[0] * L[0] + O[1] * L[1] < 0, '6 ' + a.id + ' is left back out the way it is landed', O ? 'the way out goes on past the closed end' : 'no way out');
      // ...and a strip with no parking STARTS at its closed end, the nose to the open one (the user's drawing, 19 Dec)
      if (!PARKED.has(a.id)) {
        const in0 = (a.spawn[0] - a.x) * L[0] + (a.spawn[1] - a.z) * L[1] + a.len / 2, fh = typeof a.spawnHdg === 'number' ? a.spawnHdg : a.hdg;
        const at = HOLD[a.id];   // (the orange point, else the last quarter)
        ok((at != null ? Math.abs(a.len - in0 - at) <= 2 : in0 > a.len * 0.75) && Math.cos(fh) * L[0] + Math.sin(fh) * L[1] < -0.99, '7 ' + a.id + ' starts at its closed end, facing the open one', in0.toFixed(0) + ' m in of ' + a.len.toFixed(0) + (at != null ? ', the orange point ' + at + ' m from the closed end' : ''));
        nStart++;
      }
      if (O) {
        if (O[0] * L[0] + O[1] * L[1] < 0) rev++;
        Q.forEach((q, i) => { const g2 = !!q && q.u[0] * O[0] + q.u[1] * O[1] > 0; nOut++; if (!g2) wrongOut++; ok(g2, '5 ' + nm + ' ' + kts + ' kt leaves ' + a.id + ' by its own way out, the nose ' + (i ? 'against' : 'along') + ' the strip', q ? q.why : 'no answer'); });
      } else {
        ok(Q[0] && Q[1] && Q[0].way === Q[1].way, '5 ' + nm + ' ' + kts + ' kt leaves ' + a.id + ' (no way out on its record) the same way wherever the nose points', Q.map(q => q ? q.way + ': ' + q.why : 'no answer').join(' / '));
        const u = unnamed[a.id] = unnamed[a.id] || { same: 0, back: 0 }; if (Q[0]) u[Q[0].u[0] * L[0] + Q[0].u[1] * L[1] > 0 ? 'same' : 'back']++;
      }
      if (nm === 'Cub' && typeof C.storyFinalWay === 'function') {
        const w = C.storyFinalWay(a, W, 0), along = Math.cos(a.hdg) * L[0] + Math.sin(a.hdg) * L[1] > 0 ? 1 : -1;
        ok(w === along, '3 the story\'s final at ' + a.id + ', ' + kts + ' kt, is on the named way', 'way ' + w + ', named ' + along);
      }
    }
  }
}
ok(strips > 0 && n === CARDS.length * 2 * nFrom, '2 every case is answered', n + ' cases, ' + strips + ' strips');
ok(nStart > 0, '7 starts are read', nStart + ' cases');
ok(nOut > 0 && rev > 0, '5 ways out are read, some opposite to the way in', nOut + ' cases, ' + rev + ' opposite');
ok(steepIn > 0, '2 the reason names the approach past the aeroplane\'s', steepIn + ' of ' + n);
ok(steep > 0, '2 the reason names the go-around the aeroplane cannot climb', steep + ' of ' + n);
ok(typeof C.storyFinalWay === 'function', '3 the story\'s way is read');
{
  const D = (k, u, reqClimb) => ({ k, u, reqGs: 0.05, grade: 0, reqClimb, climbTurn: 0 }), M = { R: { len: 800 }, dir: [D(0, [1, 0], 0.3), D(1, [-1, 0], 0.01)] };
  const two = C.siteScoreDirections(M, [0, 0], { mode: 'land' }, [1, 0], false), one = C.siteScoreDirections(M, [0, 0], { mode: 'land' }, [1, 0], true);
  ok(two.k === 1 && one.k === 0, '4 calibration: the same 30 % go-around turns a two-way strip round and not a one-way', 'two-way ' + two.score.join(' / ') + ', one-way ' + one.score.join(' / '));
}
console.log('  ' + (n - wrong) + ' of ' + n + ' land the named way');
console.log('  no way out on the record (the pilot chooses): ' + (Object.entries(unnamed).map(([k, u]) => k + ' ' + u.back + ' back the way it came, ' + u.same + ' on ahead').join('; ') || 'none'));
console.log('  ' + (nOut - wrongOut) + ' of ' + nOut + ' leave by the strip\'s own way out');
console.log('GATE ONEWAYLAND: ' + (nF ? 'FAIL (' + nF + ')' : 'PASS'));
process.exit(nF ? 1 : 0);
