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
//      sheet and every layer, in the model frame app.js poses) against the hull the WATER floats - the hydro's station
//      table placed where the frame puts it (gear.hull x/y: HYDRO.sectionOf's keel, carried into the same frame as app.js
//      brkCage does). At every 10 cm from the bow station to the stern one, the lowest drawn point on the keel line (4 cm
//      along, 12 cm across) against that keel: the median gap within 3 cm. Each card in its own process (a context's
//      later builds are not its first: the same card read -6 cm after nine others, -3 cm alone). Master read +55..+59 cm
//      on every card: the join pinned the frame's mains (the step's GUNWALES) to the drawn CHINE. The Super Petrel (row
//      41, the amphibian: its join stands on its wheels) is held to the same 3 cm as the control. KEEL_OPEN names a residual
//      left open on its board item, held within its measured bound, red when it is stale or worse
// and for the list:
//   L1 the nine rows are there, class 'boatlab', each its own file, named "Boat lab: ...", the developer's note and the
//      player's line (`say`, what the Fleet prints) both saying uncertified
//   L2 NEVER ON THE BETA: no boatlab row is on official_planes.json (the beta's whole list, garage.js planeLists under
//      ?beta=1), and garage.js's planeLists itself, run under ?beta=1 (dev page and player page), returns none of them;
//      the normal game (index.html, player or dev) and dev.html DO list all nine, in their own class (the user tests them there)
//
//   node tools/_boatlab_check.js            (~4 min: B4 a snapshot per card, each in its own process)
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const T = __dirname, ROOT = path.join(T, '..');
// the twin-boom pusher: its engine and booms put the CG aft of what this hull carries (the hull fit ends at the stops:
// "rests 25.0 deg bow UP with the afterbody at its shallowest"); it sits on its tail and goes over
// (REGROUP, the user 24 Dec on the plane-list review page: list:122, the twin-boom pusher, DROPPED - its card archived in
// archive/2026-12-24-retired/planes/pushAft.json; the boat lab holds eight since. The rule stays for the next card that goes over.)
const OVER = {};
// B4's OPEN RESIDUALS, each with its board item and its measured bound (A0, 22 Dec: the ready lands the 59-65 cm fix for all
// nine and leaves this one open): the row holds it within its bound, says it is open, and turns red the day it reads
// within 3 cm (stale: take it out) or past its bound (worse)
const KEEL_OPEN = { seawind: { ws: 'WS-502', bound: 0.08, why: 'the drawn keel stands ~6 cm over the floated keel (master +64.6 cm): the join calibrates on its own frame, 7.4 kg lighter than the game def, its CG 5 cm aft and 5 cm up - WS-504' } };
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m); } };

// (B4's child: one card's keel in a fresh context - 'joined' (default): the spec the load chain joined from the file
// (what the game builds and draws after its second build and the hull fit), its own snapshot; 'raw': the file as saved)
if (process.argv[2] === '--keel') {
  const one = file => {
    const WL = require('./_dmg_wall_lib.js'), C = require('./flight_core.js');
    const R = WL.snapshotOf(file);
    const hull = (R.def.parts.floats || []).find(f => f.hull);
    if (!hull) throw new Error('no hull in the flown def');
    const P = hull.P, xS = hull.pos[0], yS = hull.pos[1], xBow = -P.xs, xSt = P.L - P.xs, v = [0, 0, 0], g = [];
    for (let xs = 0.9 * xBow; xs <= 0.85 * xSt + 1e-9; xs += 0.1) {
      const sc = C.HYDRO.sectionOf(P, Math.abs(xs) < 1e-6 ? -1e-9 : xs);
      R.toVis([xS + xs, yS + sc.yk, 0], v, 0);
      let lo = Infinity;
      for (const q of R.groups) for (let i = 0; i < q.nv; i++) if (Math.abs(q.pos[i * 3] - v[0]) < 0.04 && Math.abs(q.pos[i * 3 + 2] - v[2]) < 0.12) lo = Math.min(lo, q.pos[i * 3 + 1]);
      if (lo < Infinity) g.push(lo - v[1]);
    }
    g.sort((p, q) => p - q);
    return { n: g.length, med: g[g.length >> 1], p10: g[Math.floor(g.length * 0.1)], p90: g[Math.floor(g.length * 0.9)], hullY: yS };
  };
  const out = { mode: process.argv[4] || 'joined' };
  try {
    if (out.mode === 'raw') Object.assign(out, one(process.argv[3]));
    else {
      const LB = require('./_load_build.js'), os = require('os');
      const tmp = path.join(os.tmpdir(), 'boatlab_keel_' + process.pid + '.json');
      fs.writeFileSync(tmp, JSON.stringify({ spec: LB.loadBuild(process.argv[3]).spec }));
      try { Object.assign(out, one(tmp)); } finally { try { fs.unlinkSync(tmp); } catch (e) {} }
    }
  } catch (e) { out.error = String(e && e.message || e).slice(0, 200); }
  console.log('KEEL ' + JSON.stringify(out));
  process.exit(0);
}
const CARDS = ['aftBlade', 'seawind', 'pylonTractor', 'be103', 'tandem', 'rodBoat', 'twoStep', 'fourBare'];   // (REGROUP: pushAft dropped by the user 24 Dec)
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
// B4: the drawn keel vs the floated keel (each card its own process: --keel <file> prints one KEEL line)
function keels() {
  const { spawnSync } = require('child_process');
  // (the Super Petrel, row 41, the amphibian hull that floats right - its join stands on its wheels: the control)
  for (const c of CARDS.concat(['superpetrel_V4_2'])) {
    const file = c === 'superpetrel_V4_2' ? 'builds/candidates/' + c + '.json' : 'builds/boatlab/' + c + '.json';
    const r = spawnSync(process.execPath, ['--max-old-space-size=4096', __filename, '--keel', file], { encoding: 'utf8', cwd: ROOT, maxBuffer: 1 << 26 });
    const m = String(r.stdout || '').match(/^KEEL (.*)$/m);
    let K = null; try { K = m && JSON.parse(m[1]); } catch (e) {}
    if (!K || K.error) { ok(false, c + ': B4 the snapshot measured (' + (K ? K.error : 'exit ' + r.status + ' ' + String(r.stderr || '').split('\n').slice(-3).join(' | ')) + ')'); continue; }
    const cm = v => (v >= 0 ? '+' : '') + (100 * v).toFixed(1);
    const at = c + ': B4 the drawn keel ' + cm(K.med) + ' cm from the keel the water floats (median of ' + K.n + ' stations, p10 ' + cm(K.p10) + ', p90 ' + cm(K.p90);
    const OPEN = KEEL_OPEN[c];
    if (OPEN) ok(K.n >= 10 && Math.abs(K.med) >= 0.03 && Math.abs(K.med) < OPEN.bound, at + '; OPEN ' + OPEN.ws + ', held within ' + (100 * OPEN.bound).toFixed(0) + ' cm: ' + OPEN.why + ')' + (Math.abs(K.med) < 0.03 ? ' - within 3 cm now: STALE, take it out of KEEL_OPEN' : ''));
    else ok(K.n >= 10 && Math.abs(K.med) < 0.03, at + '; within 3 cm)');
  }
  console.log('BOATLAB: ' + pass + ' ok, ' + fail + ' failed');
  console.log(fail ? 'GATE BOATLAB: FAIL' : 'GATE BOATLAB: PASS');
  process.exit(fail ? 1 : 0);
}
