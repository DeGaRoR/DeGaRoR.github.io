#!/usr/bin/env node
// GATE TREEROOM (WS-836, Perf Lead 29 Dec 2026) - the forest fill's 'room' mode takes the room left in the picture, never more.
//
// A0's evenness study (29 Dec) found the flat 4 ms fill on 90-97 % of the pictures for the first ~2 min after every start, pushing the average
// over the 33-ms line; the 3080's 5K seat taxi went 88 -> 94 % on time at 1 ms. ?treepace=room (render_world.js fillRoomGrant, cut whole from
// the file between ROOM-GRANT BEGIN / END) gives the fill the room left instead - the opposite of TREE-PACE, which the user refused on 24 Dec
// because it gave a SLOW picture MORE fill. The default is TREE_PACE_DEFAULT (the user's call: 'flat' 24 Dec, 'room' since TV3 30 Dec): this gate reads it, never sets it.
//   1. NO READING - before the pacer's first frame (work 0) the flat budget, as before
//   2. MOVING - a light picture gets the flat 4 at most; a heavy one the floor (1 ms); between, exactly the room (share x picture - other work)
//   3. STANDING - up to TREE-PACE's paceMaxMs, never past the room
//   4. NEVER MORE FOR A SLOWER PICTURE - over a sweep of work the grant never rises (moving and standing), and stays in [1, 4] moving
//   5. THE WIRING - fillUpdate asks fillRoomGrant only in 'room' mode, with the pacer's workAvg / frameMs; the pacer exposes both
//   6. THE CONTROLS - a grant that ignores the room (always the flat 4), and TREE-PACE's sign (more for a slower picture), must both be caught
//   7. UNDER THE LOADING SCREEN (WS-886, 31 Dec) - while app.js worldAtRest's slice runs (FLYDIY_SLICE.until) the fill asks no room and keeps no
//      room reading: the flat budget as before WS-836; the room starts when the picture shows. TREEROOM_CONTROL=screen (the room asked under the
//      screen, as WS-836 shipped) must be caught
//
// node tools/_treeroom_check.js
'use strict';
const fs = require('fs'), path = require('path');
let fails = 0; const verdict = (ok, s) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + s); };
const RW = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'render_world.js'), 'utf8');
const APP = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'app.js'), 'utf8');
const i = RW.indexOf('// ROOM-GRANT BEGIN'), j = RW.indexOf('// ROOM-GRANT END');
if (i < 0 || j < i) { console.log('FAIL fillRoomGrant: the ROOM-GRANT markers not found in render_world.js'); console.log('GATE TREEROOM: FAIL (1)'); process.exit(1); }
const grantOf = new Function(RW.slice(i, j) + '\nreturn fillRoomGrant;')();
const F = { budgetMs: 4, paceMaxMs: 10, roomShare: 0.85, roomMinMs: 1, roomAvg: 4 }, FR = 1000 / 30, near = (a, b) => Math.abs(a - b) < 1e-9;
const rows = g => {
  const r = {};
  r.none = g(F, 0, FR, true) === 4 && g(F, 20, 0, true) === 4;
  r.light = g(F, 20, FR, true) === 4;                                   // room 28.3 - 16 = 12.3 -> the flat 4
  r.heavy = g(F, 34, FR, true) === 1;                                   // room 28.3 - 30 < 0 -> the floor
  r.mid = near(g(F, 29, FR, true), 0.85 * FR - 25);                     // room 28.3 - 25 = 3.33
  r.standLight = g(F, 15, FR, false) === 10;                            // room 17.3 -> paceMaxMs
  r.standMid = near(g(F, 30, FR, false), 0.85 * FR - 26);               // room 2.33, never the 10
  let up = 0, out = 0;
  for (const moving of [true, false]) { let last = Infinity;
    for (let w = 1; w <= 80; w += 0.25) { const v = g(F, w, FR, moving); if (v > last + 1e-12) up++; last = v; if (moving && (v < 1 || v > 4)) out++; } }
  r.up = up; r.out = out;
  return r;
};
const r = rows(grantOf);
verdict(r.none, 'no reading: the flat 4 ms before the pacer\'s first frame (work 0) or without a picture length');
verdict(r.light && r.heavy && r.mid, 'moving: a light picture (work 20 of 33.3 ms) 4 ms, a heavy one (34) the floor 1 ms, between (29) exactly the room ' + (0.85 * FR - 25).toFixed(2) + ' ms');
verdict(r.standLight && r.standMid, 'standing: up to paceMaxMs (10) in a light picture, the room (' + (0.85 * FR - 26).toFixed(2) + ' ms) in a heavy one - never past it');
verdict(r.up === 0 && r.out === 0, 'never more for a slower picture: over work 1-80 ms the grant rose ' + r.up + ' times; moving outside [1, 4] ' + r.out + ' times');
// 5. the wiring
const fu = RW.indexOf('fillUpdate = cg => {'), fuEnd = fu < 0 ? -1 : RW.indexOf('\n      };', fu), body = fu < 0 ? '' : RW.slice(fu, fuEnd);
const wired = /paceMode === 'room'/.test(body) && /fillRoomGrant\(FILL, PCr\.workAvg\(\), PCr\.frameMs\(\)/.test(body) && /FILL\.roomAvg \+=/.test(body)
  && /workAvg: \(\) => ST\.work/.test(APP) && /frameMs: \(\) =>/.test(APP) && /v === 'room' \? 'room'/.test(RW);
const def = (/const TREE_PACE_DEFAULT = '(\w+)'/.exec(RW) || [])[1];
verdict(wired && (def === 'flat' || def === 'room' || def === 'pace'), 'the wiring: fillUpdate asks fillRoomGrant only in \'room\' mode with the pacer\'s workAvg / frameMs, the fill\'s own average kept; ?treepace=room read; the default as set: \'' + def + '\' (the user\'s call)');
// 6. the controls
const flat = rows(() => 4), pace = rows((G, w, fr, mv) => Math.max(1, Math.min(mv ? 4 : 10, w / 8)));
const caught = !(flat.none && flat.light && flat.heavy && flat.mid && flat.standLight && flat.standMid && flat.up === 0 && flat.out === 0)
  && !(pace.up === 0 && pace.out === 0);
verdict(caught, 'the controls: a grant that ignores the room (always 4: heavy ' + flat.heavy + ', mid ' + flat.mid + ') and TREE-PACE\'s sign (rose ' + pace.up + ' times) are both caught');
// 7. under the loading screen (WS-886): the PCr that asks the room is null while the slice runs - and the slice is the one worldAtRest sets
{ const B = process.env.TREEROOM_CONTROL === 'screen' ? body.replace(/ && !underScreen/, '') : body;
  const scr = /const underScreen = [^\n]*window\.FLYDIY_SLICE\.until/.test(B) && /const PCr = FILL\.paceMode === 'room' && !underScreen && /.test(B)
    && /SL\.until = t0 \+ SLms; window\.FLYDIY_SLICE = SL;/.test(APP) && /window\.FLYDIY_SLICE = null;/.test(APP);
  verdict(scr, 'under the loading screen (worldAtRest\'s slice, FLYDIY_SLICE.until) the fill asks no room and keeps no room reading - the flat budget there, the room once the picture shows (WS-886)' + (process.env.TREEROOM_CONTROL ? ' (CONTROL ' + process.env.TREEROOM_CONTROL + ')' : '')); }
console.log('GATE TREEROOM: ' + (fails ? 'FAIL (' + fails + ')' : 'PASS'));
process.exit(fails ? 1 : 0);
