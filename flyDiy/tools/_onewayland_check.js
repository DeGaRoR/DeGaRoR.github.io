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
//   1 THE PILOT: five aeroplanes x every one-way strip of Jolene (landHdg) x calm and 1 kt, arriving from HOME: ap.landWayFrom (the very
//     call its plan makes) answers the named way
//   2 ...AND ITS PLAN SAYS SO: no case is refused (an answer every time), and where the go-around is too steep the reason names it
//   3 THE STORY's skip (79_story storyFinalWay) poses its final on the same way
//   4 THE CALIBRATION: a strip that names no way is still turned round by a go-around it cannot climb (the score keeps its -1000 there)
//   5 ...AND LEFT BY ITS OWN WAY OUT (A0 16 Dec): the same aeroplanes, strips and winds, the nose either way along the strip (it landed, it
//     turned): the take-off way ap.landWayFrom(.., 'takeoff') answers is the record's - takeoffHdg where the strip names one, an altiport's
//     downhill, else the way it is landed - never where the aeroplane happens to stand. Planned only, no flight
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
// the record's way out (27_premises takeoffHdg's own comment): `departure` names it; an altiport is left downhill; else as it is landed
const outOf = a => typeof a.takeoffHdg === 'number' ? [Math.cos(a.takeoffHdg), Math.sin(a.takeoffHdg)] : named(a).map(v => a.altiport ? -v : v);
let n = 0, wrong = 0, steep = 0, strips = 0, nOut = 0, wrongOut = 0, rev = 0;
for (const [nm, f] of CARDS) {
  const def = C.buildGen(J.loadBuild(path.join(B, f)).spec);
  for (const kts of [0, 1]) {
    const W = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });
    W.setDay({ wind: { kts, dirDeg: 131, gust: 0, refH: 10, breeze: 0 } });
    const H = W.aerodromes.find(q => q.id === 'HOME'), S = W.aerodromes.filter(q => typeof q.landHdg === 'number' && q.id !== 'HOME');
    strips = S.length;
    const sim = C.makeSim(def, W); sim.reset(0);
    C.placeAtLineup(sim, H, { x: H.x, z: H.z, hdg: H.hdg }, W, def.refs);
    const ap = C.makePilot(sim, def, W, { style: 'normal', profile: 'expert' });
    for (const a of S) {
      ap.setRoute(H, a);
      const r = ap.landWayFrom(a, H.x, H.z, 'land'), L = named(a); n++;
      const good = !!r && r.u[0] * L[0] + r.u[1] * L[1] > 0; if (!good) wrong++;
      if (r && /the one way in, its go-around needs/.test(r.why || '')) steep++;
      ok(good, '1 ' + nm + ' ' + kts + ' kt at ' + a.id + ' lands the named way', r ? r.why : 'no answer');
      const O = outOf(a); if (O[0] * L[0] + O[1] * L[1] < 0) rev++;
      for (const sg of [1, -1]) {   // the nose along +hdg, then against it: dirAt reads (a.x - x, a.z - z)
        const q = ap.landWayFrom(a, a.x - sg * 100 * Math.cos(a.hdg), a.z - sg * 100 * Math.sin(a.hdg), 'takeoff'); nOut++;
        const g2 = !!q && q.u[0] * O[0] + q.u[1] * O[1] > 0; if (!g2) wrongOut++;
        ok(g2, '5 ' + nm + ' ' + kts + ' kt leaves ' + a.id + ' by its own way out, the nose ' + (sg > 0 ? 'along' : 'against') + ' the strip', q ? q.why : 'no answer');
      }
      if (nm === 'Cub' && typeof C.storyFinalWay === 'function') {
        const w = C.storyFinalWay(a, W, 0), along = Math.cos(a.hdg) * L[0] + Math.sin(a.hdg) * L[1] > 0 ? 1 : -1;
        ok(w === along, '3 the story\'s final at ' + a.id + ', ' + kts + ' kt, is on the named way', 'way ' + w + ', named ' + along);
      }
    }
  }
}
ok(strips > 0 && n === strips * CARDS.length * 2, '2 every case is answered', n + ' cases, ' + strips + ' strips');
ok(nOut === 2 * n && rev > 0, '5 every way out is answered, some opposite to the way in', nOut + ' cases, ' + rev + ' of ' + n + ' opposite');
ok(steep > 0, '2 the reason names the go-around the aeroplane cannot climb', steep + ' of ' + n);
ok(typeof C.storyFinalWay === 'function', '3 the story\'s way is read');
{
  const D = (k, u, reqClimb) => ({ k, u, reqGs: 0.05, grade: 0, reqClimb, climbTurn: 0 }), M = { R: { len: 800 }, dir: [D(0, [1, 0], 0.3), D(1, [-1, 0], 0.01)] };
  const two = C.siteScoreDirections(M, [0, 0], { mode: 'land' }, [1, 0], false), one = C.siteScoreDirections(M, [0, 0], { mode: 'land' }, [1, 0], true);
  ok(two.k === 1 && one.k === 0, '4 calibration: the same 30 % go-around turns a two-way strip round and not a one-way', 'two-way ' + two.score.join(' / ') + ', one-way ' + one.score.join(' / '));
}
console.log('  ' + (n - wrong) + ' of ' + n + ' land the named way');
console.log('  ' + (nOut - wrongOut) + ' of ' + nOut + ' leave by the strip\'s own way out');
console.log('GATE ONEWAYLAND: ' + (nF ? 'FAIL (' + nF + ')' : 'PASS'));
process.exit(nF ? 1 : 0);
