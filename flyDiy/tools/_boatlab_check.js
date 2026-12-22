#!/usr/bin/env node
// GATE BOATLAB - THE BOAT LAB'S PROTOTYPES (the user, 15 Dec: "Basic testing in nodes will suffice, I'll test them, and
// they should not appear in the beta"). Nine flying-boat prototypes off the hull matrix (tools/hull_matrix.js
// --one=classic:<cfg> --fitonly=1 --save: the tiles through designApply, the game's load chain, the hull fit - nothing
// placed by hand) stand as cards on builds/boatlab/, rows of plane_lists.json in their own class 'boatlab' (the Fleet's
// "Boat lab" section). Uncertified prototypes: the user flies them. This gate holds the basics, per card:
//   B1 it LOADS through the game's chain (_load_build.js loadBuild: the join) with no error line
//   B2 no NaN / Infinity anywhere in the joined spec, and the built aeroplane (buildGen) has finite nodes and a mass
//   B3 it FLOATS: dropped 0.2 m on the sea at idle (hull_matrix.js's SETTLE, 10 s at 60 Hz), it neither diverges nor
//      capsizes, the water carries its weight (lift / weight within 5 %), the deck stays over the water and it sits level
//      (roll under 6 deg); the propellers stay dry
//      A PROTOTYPE THAT DOES NOT FLOAT IS SHIPPED AND SAID, never hidden (the ruling on this class: ship it with a line on
//      its card): OVER names it, its player's line must say it in so many words, and the day it floats the row here is
//      stale and the gate says so. Any other card that fails B3 is red
//   B4 THE DRAWN KEEL IS THE FLOWN KEEL (A0-BOATHULL, the user 22 Dec: the lab's boats "hover 1 m over the water in game",
//      the Super Petrel does not): the join's own snapshot (tools/_dmg_wall_lib.js snapshotOf: the flown visual, the
//      sheet and every layer, in the model frame app.js poses) against the physics' hull keel at the step (the frame's
//      HLK node at the step, carried into the same frame as app.js brkCage does): the lowest drawn point on the keel
//      line there (within 0.25 m along, 0.12 m across) stands within 3 cm of the node. Master read +0.59 m on every
//      card: the join pinned the frame's mains (the step's GUNWALES) to the drawn CHINE. The Super Petrel (row 41, the
//      amphibian: its join stands on its wheels) is held to the same 3 cm as the control
// and for the list:
//   L1 the nine rows are there, class 'boatlab', each its own file, named "Boat lab: ...", the developer's note and the
//      player's line (`say`, what the Fleet prints) both saying uncertified
//   L2 NEVER ON THE BETA: no boatlab row is on official_planes.json (the beta's whole list, garage.js planeLists under
//      ?beta=1), and garage.js's planeLists itself, run under ?beta=1 (dev page and player page), returns none of them;
//      the normal game (index.html, player or dev) and dev.html DO list all nine, in their own class (the user tests them there)
//
//   node tools/_boatlab_check.js            (~1 min, B4 a snapshot per card)
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const T = __dirname, ROOT = path.join(T, '..');
// the twin-boom pusher: its engine and booms put the CG aft of what this hull carries (the hull fit ends at the stops:
// "rests 25.0 deg bow UP with the afterbody at its shallowest"); it sits on its tail and goes over
const OVER = { pushAft: 'turns over on the water' };
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m); } };

const CARDS = ['aftBlade', 'seawind', 'pylonTractor', 'be103', 'tandem', 'rodBoat', 'twoStep', 'fourBare', 'pushAft'];
const L = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds/lists/plane_lists.json'), 'utf8')).planes;
const OFF = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds/lists/official_planes.json'), 'utf8')).rows.map(Number);
const rows = L.filter(p => p.list === 'boatlab');

console.log('L1 the list');
ok(rows.length === CARDS.length, 'the boat lab holds ' + rows.length + ' rows (' + CARDS.length + ' cards)');
for (const c of CARDS) {
  const r = rows.find(p => p.file === 'builds/boatlab/' + c + '.json');
  ok(!!r && /^Boat lab: /.test(r.name) && /uncertified/i.test(r.note || '') && /uncertified/i.test(r.say || ''), c + ': row ' + (r ? r.n + ' "' + r.name + '"' : 'missing') + ', named and noted uncertified');
}

console.log('L2 never on the beta');
ok(!rows.some(p => OFF.includes(p.n)), 'no boatlab row on official_planes.json');
{
  const src = fs.readFileSync(path.join(ROOT, 'src/viewer/garage.js'), 'utf8');
  const m = src.match(/const PLAYER_CLASSES = (\[[^\]]*\]);/);
  ok(!!m && JSON.parse(m[1].replace(/'/g, '"')).includes('boatlab'), 'the normal game\'s classes hold it: ' + (m ? m[1] : 'PLAYER_CLASSES not found'));
  // garage.js's planeLists, cut out and run as the page runs it, against the real list files
  const a = src.indexOf('  const LISTS_FILE = '), b = src.indexOf('  // CAR (13 Nov;');
  ok(a > 0 && b > a, 'planeLists found in garage.js');
  const body = src.slice(a, b);
  const files = { 'builds/lists/plane_lists.json': path.join(ROOT, 'builds/lists/plane_lists.json'), 'builds/lists/official_planes.json': path.join(ROOT, 'builds/lists/official_planes.json') };
  const run = (pathname, search, dev) => {
    const box = { window: { location: { pathname, search }, WELCOME: { mode: { dev } } },
      localStorage: { removeItem() {} }, labOk: () => true, Object, Array, Promise, Number, Map, Set, JSON,
      fetch: f => Promise.resolve({ ok: true, json: () => Promise.resolve(JSON.parse(fs.readFileSync(files[f], 'utf8'))) }) };
    box.window.localStorage = box.localStorage;
    vm.createContext(box);
    return vm.runInContext('(function(){' + body.replace(/window\.location/g, 'window.location') + '; return planeLists(); })()', box);
  };
  const cases = [['/flyDiy/dev.html', '?beta=1', true, 0], ['/flyDiy/index.html', '?beta=1', false, 0], ['/flyDiy/index.html', '', false, CARDS.length], ['/flyDiy/dev.html', '', true, CARDS.length]];
  Promise.all(cases.map(c => run(c[0], c[1], c[2]).then(l => [c, l]))).then(res => {
    for (const [c, l] of res) {
      const n = l.filter(p => p.list === 'boatlab').length;
      ok(n === c[3] && l.length > 0, c[0] + (c[1] || '') + (c[2] ? ' (dev)' : '') + ': ' + n + ' boat lab rows of ' + l.length + ' (want ' + c[3] + ')');
    }
    cards();
  }, e => { ok(false, 'planeLists threw: ' + e.message); cards(); });
}

function nanPath(o, p = '') {
  if (typeof o === 'number') return Number.isFinite(o) ? null : p;
  if (o && typeof o === 'object') for (const k of Object.keys(o)) { const r = nanPath(o[k], p + '.' + k); if (r) return r; }
  return null;
}
function cards() {
  const C = require('./flight_core.js'), LB = require('./_load_build.js');
  for (const c of CARDS) {
    console.log('card ' + c);
    const file = 'builds/boatlab/' + c + '.json';
    let got = null;
    try { got = LB.loadBuild(file); } catch (e) { ok(false, c + ': B1 loadBuild threw ' + e.message); continue; }
    ok(!(got.errors || []).length, c + ': B1 loads, joins, ' + (got.errors || []).length + ' error lines' + ((got.errors || []).length ? ': ' + got.errors.slice(0, 3).join(' | ') : ''));
    const bad = nanPath(got.spec);
    ok(!bad, c + ': B2 the joined spec is finite' + (bad ? ' (NaN at ' + bad + ')' : ''));
    let def = null;
    try { def = C.buildGen(C.genMigrateSpec(JSON.parse(JSON.stringify(got.spec)))); } catch (e) { ok(false, c + ': B2 buildGen threw ' + e.message); continue; }
    let M = 0, finite = true; for (const n of def.nodes) { M += n.m; if (!n.p.every(Number.isFinite) || !Number.isFinite(n.m)) finite = false; }
    ok(finite && M > 100 && M < 3000, c + ': B2 built, ' + def.nodes.length + ' finite nodes, ' + M.toFixed(0) + ' kg');
    const fl = def.parts.floats || [];
    if (!fl.length || !got.spec.gear || !got.spec.gear.hull) { ok(false, c + ': B3 no hull to float on'); continue; }
    // SETTLE (hull_matrix.js's: the sea south of home, 0.2 m drop, idle, 10 s; the last 2 s read)
    const world = C.makeWorld(), X0 = 0, Z0 = 1600, h = world.waterH(X0, Z0), Wt = M * 9.81;
    const sim = C.makeSim(def, world); sim.reset(0);
    { const p = sim.p, v = sim.v, iK = fl[0].K[2]; const dx = X0 - p[iK * 3], dz = Z0 - p[iK * 3 + 2], dy = h + 0.2 - p[iK * 3 + 1];
      for (let i = 0; i < sim.n; i++) { p[i * 3] += dx; p[i * 3 + 1] += dy; p[i * 3 + 2] += dz; v[i * 3] = v[i * 3 + 1] = v[i * 3 + 2] = 0; } }
    sim.ctl.thr = 0;
    let n = 0, rl = 0, Fy = 0, bow = Infinity, upMin = 1, wet = 0, div = false;
    for (let s = 0; s < 600; s++) {
      sim.step(1 / 60);
      const [xA, yU] = sim.axes();
      if (![...xA, ...yU].every(Number.isFinite)) { div = true; break; }
      upMin = Math.min(upMin, yU[1]);
      if (sim.out && sim.out.propWet) wet |= sim.out.propWet;
      if (s >= 480) {
        const z1 = xA[2] * yU[0] - xA[0] * yU[2];
        rl += Math.abs(Math.asin(Math.max(-1, Math.min(1, z1))) * 180 / Math.PI); n++;
        Fy += sim.hydro.floats.reduce((a, x) => a + x.out.F[1], 0) / Wt;
        const hu = sim.hydro.floats[0], dk = hu.F.sta[0]; bow = Math.min(bow, Math.min(...[dk.Dm, dk.Dp].map(i => hu.out.W[i][1])) - hu.h);
      }
    }
    if (div) { ok(false, c + ': B3 the settle diverged'); continue; }
    const LW = Fy / n, roll = rl / n;
    if (OVER[c]) {
      const row = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds', 'lists', 'plane_lists.json'), 'utf8')).planes.find(p => p.file === file);
      ok(upMin < 0.5, c + ': B3 known not to float (up axis ' + upMin.toFixed(2) + ')' + (upMin < 0.5 ? '' : ' - it does now: take it out of OVER'));
      ok(!!row && String(row.say || '').includes(OVER[c]), c + ': B3 and its card says so: "' + (row && row.say) + '"');
      continue;
    }
    ok(upMin >= 0.5, c + ': B3 upright (up axis ' + upMin.toFixed(2) + ')');
    ok(Math.abs(LW - 1) < 0.05, c + ': B3 the water carries it (lift/weight ' + LW.toFixed(3) + ')');
    ok(bow > 0.1 && roll < 6, c + ': B3 deck ' + bow.toFixed(2) + ' m over the water, roll ' + roll.toFixed(1) + ' deg');
    ok(!wet, c + ': B3 the propellers stay dry');
  }
  keels();
}
// B4: the drawn keel vs the flown keel at the step (every card, the one that turns over too: the look is the look)
function keels() {
  const WL = require('./_dmg_wall_lib.js');
  // (the Super Petrel, row 41, the amphibian hull that floats right - its join stands on its wheels: the control)
  for (const c of CARDS.concat(['superpetrel_V4_2'])) {
    let R = null;
    try { R = WL.snapshotOf(c === 'superpetrel_V4_2' ? 'builds/candidates/' + c + '.json' : 'builds/boatlab/' + c + '.json'); } catch (e) { ok(false, c + ': B4 the snapshot builds (' + e.message + ')'); continue; }
    const fl = R.def.parts.floats || [], hull = fl.find(x => x.hull);
    if (!hull) { ok(false, c + ': B4 no hull in the flown def'); continue; }
    const k = hull.K[2], kx = R.rest[k * 3], ky = R.rest[k * 3 + 1], kz = R.rest[k * 3 + 2];
    let lo = Infinity, nv = 0;
    for (const g of R.groups) for (let i = 0; i < g.nv; i++) {
      const x = g.pos[i * 3], y = g.pos[i * 3 + 1], z = g.pos[i * 3 + 2];
      if (Math.abs(x - kx) < 0.25 && Math.abs(z - kz) < 0.12) { nv++; if (y < lo) lo = y; }
    }
    const gap = lo - ky;
    ok(nv > 0 && Math.abs(gap) < 0.03, c + ': B4 the drawn keel at the step ' + (nv ? (gap >= 0 ? '+' : '') + (100 * gap).toFixed(1) + ' cm' : 'NOT FOUND') + ' from the flown keel (HLK, ' + nv + ' drawn points; within 3 cm)');
  }
  console.log('BOATLAB: ' + pass + ' ok, ' + fail + ' failed');
  console.log(fail ? 'GATE BOATLAB: FAIL' : 'GATE BOATLAB: PASS');
  process.exit(fail ? 1 : 0);
}
