#!/usr/bin/env node
// GATE FINALCLEAR (APPROACH-LEAST, 16 Dec 2026) - THE FINAL THE PILOT PLANS STANDS OVER THE GROUND, at every land strip.
// The user's Cabin Lake Meadow (w11) lies in a bowl: 330-450 m of hill 1.2 km out at BOTH ends. The pilot read it ("approach
// needs 16.4 deg"), has no way in under its own limit, and flew its 6 deg final through the hill: the Cub at 1148 s, 1.7 km short.
// No gate asked it. Held here, without flying: for every land strip x card x wind (calm, 8 kt from four sides) x bearing of arrival
// (eight), the pilot's OWN final (ap.finalFrom: planArrival's line, aim and slope), from 100 m out to where it begins:
//   A  the wheels WHEELS m over the ground, the water and the trees all the way (a row per strip x card: the worst of its 40 plans)
//   B  of a strip's two ways in, never the one whose final goes into the ground while the other's is clear
//   C  calibration: a hill put across a clear final is seen
//   D  BOWL-LAND: where it circles down inside the hills, the last turn of the spiral (2 m steps, 15 % either side of the circle) clears the
//      ground and the trees by CIRCLE m, and at least one strip is landed so
// A strip shorter than the sheet's landing run is not asked (the pilot declines it before it goes); nor is one with a drawn approach
// (fly.appr, Cabin Strip: its final is the drawing's). The rows red on master when this landed are the bowls, BY NAME in the output:
// no list of allowed strips here - they go green when the pilot circles down inside them.
// ~4 min. node tools/_finalclear_check.js [--only=<card,...>] [--show]
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname, r = f => require(path.join(T, f));
const C = r('flight_core.js'), IN = r('island_node.js'), J = r('_load_build.js');
const ONLY = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean), SHOW = process.argv.includes('--show');
// WHY a strip is red today, printed with its rows (they stay FAIL: no allowance). Empty: w11 and w17, the bowls, are landed by the circle (BOWL-LAND)
const WHY = {};
const WHEELS = 2, CIRCLE = 30, OUT0 = 100, STEP = 25;
const CARDS = { cub: 'cub_2026-09-20_corrected.json', c172: 'cessna172r_2026-11-08.json', jodel: 'jodel_2026-09-20_corrected.json', stol: 'cessna_stol_2026-12-07.json',
  chinook: 'chinook_2026-09-21_corrected.json', beaver: 'player/beaver_2026-12-04.json', rufus: 'rufus_2026-10-18_certified.json', dc3: 'candidates/dc3_2026-10.json' };
let fails = 0;
const check = (ok, what, info) => { if (!ok) fails++; if (!ok || SHOW) console.log('  ' + (ok ? 'ok  ' : 'FAIL') + ' ' + what + (info ? '  (' + info + ')' : '')); };
const W = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });
const day = (kts, dirDeg) => W.setDay({ wind: { kts, dirDeg, gust: 0, refH: 10, breeze: 0 } });
const DAYS = [[0, 0], [8, 0], [8, 90], [8, 180], [8, 270]];
const ground = (x, z) => Math.max(W.terrainH(x, z), W.waterH ? W.waterH(x, z) : -1e9) + (W.canopyH ? W.canopyH(x, z, 5) : 0);
// the lowest the wheels pass over `g` on a final q (finalFrom's): { c, d }
const lowest = (q, gear, g) => { let c = Infinity, at = 0; for (let d = OUT0; d <= q.dIaf; d += STEP) { const v = q.aimY - gear + d * q.gs - g(q.aim[0] - q.u[0] * d, q.aim[1] - q.u[1] * d); if (v < c) { c = v; at = d; } } return { c, d: at }; };
// the lowest the wheels pass on the last turn down of a bowl plan b (its circle, its sense, the height at the tangent point, 10 % of slope)
const turn = (b, gear) => { const a0 = Math.atan2(b.iz - b.z, b.ix - b.x); let c = Infinity, at = 0;
  for (let l = 0; l <= 2 * Math.PI * b.R; l += 2) for (const f of [0.85, 0.925, 1, 1.075, 1.15]) { const a = a0 - b.sg * l / b.R, v = b.hJ - gear + (b.G || 0.10) * l - ground(b.x + b.R * f * Math.cos(a), b.z + b.R * f * Math.sin(a)); if (v < c) { c = v; at = l; } } return { c, d: Math.round(at) }; };
const H = W.aerodromes.find(a => a.id === 'HOME'), land = W.aerodromes.filter(a => !a.water && a.kind !== 'water' && a.surface !== 4);
const t0 = Date.now(), bad = {}; let plans = 0, calib = null, bowls = {};
for (const key of Object.keys(CARDS)) {
  if (ONLY.length && !ONLY.includes(key)) continue;
  const def = C.buildGen(J.loadBuild(path.join(T, '..', 'builds', CARDS[key])).spec), sim = C.makeSim(def, W);
  sim.reset(0); if (sim.stance) sim.stance(); C.placeAtStand(sim, H, C.siteOf('HOME').stand); for (let i = 0; i < 120; i++) sim.step(1 / 60);
  const cg = sim.cgPos(), gear = cg[1] - W.terrainH(cg[0], cg[2]), ap = C.makePilot(sim, def, W, { style: 'normal', profile: 'expert' });
  const run = (C.machineSheet(def) || {}).LDGrun || 0;
  for (const a of land) {
    if (a.len < run) { if (SHOW) console.log('  --   ' + a.id + ' ' + key + ': ' + Math.round(a.len) + ' m for a ' + Math.round(run) + ' m landing run, declined'); continue; }
    if (a.fly && a.fly.appr) continue;
    ap.setRoute(a.id === 'HOME' ? land.find(b => b.id !== 'HOME') : H, a);
    const ways = {}; let worst = null;
    for (const [k, dir] of DAYS) {
      day(k, dir);
      for (let b = 0; b < 8; b++) {
        const q = ap.finalFrom(a, a.x + 10000 * Math.cos(b * Math.PI / 4), a.z + 10000 * Math.sin(b * Math.PI / 4)); if (!q) continue;
        const m = lowest(q, gear, ground); plans++;
        console.log('PLAN ' + a.id + ' ' + key + ' | ' + ('wind ' + k + '/' + dir + ' from ' + b * 45) + ' | way ' + q.way + ' final ' + q.dIaf.toFixed(1) + ' gs ' + q.gs.toFixed(4) + (q.bowl ? ' | CIRCLE R ' + q.bowl.R.toFixed(1) + ' d ' + q.bowl.d + ' side ' + q.bowl.sg + ' at ' + q.bowl.x.toFixed(1) + ',' + q.bowl.z.toFixed(1) + ' slope ' + (q.bowl.G || 0.10) + ' clear ' + q.bowl.clear.toFixed(1) : ' | straight'));
        if (q.bowl) { const t = turn(q.bowl, gear), k2 = a.id + ' ' + key; if (!bowls[k2] || t.c < bowls[k2].t.c) bowls[k2] = { t, b: q.bowl }; }
        if (!ways[q.way] || m.c < ways[q.way].c) ways[q.way] = m;
        if (!worst || m.c < worst.m.c) worst = { m, q, k, dir };
        if (!calib && m.c > 5 && q.dIaf > 900) calib = { q, gear, id: a.id, key };
      }
    }
    if (!worst) { check(false, 'A ' + a.id + ' ' + (a.name || '') + ' ' + key + ': a final is planned', 'none'); continue; }
    const say = m => m.c.toFixed(0) + ' m, ' + m.d + ' m out';
    check(worst.m.c >= WHEELS, 'A ' + a.id + ' ' + (a.name || '') + ' ' + key + ': the planned final ' + WHEELS + ' m over the ground and the trees',
      'lowest ' + say(worst.m) + ' of a ' + worst.q.dIaf.toFixed(0) + ' m final at ' + (Math.atan(worst.q.gs) * 57.3).toFixed(1) + ' deg, way ' + worst.q.way + ', wind ' + worst.k + ' kt / ' + worst.dir + '; ' + worst.q.why + (worst.m.c < WHEELS && WHY[a.id] ? ' | ' + WHY[a.id] : ''));
    if (worst.m.c < WHEELS) (bad[a.id + ' ' + (a.name || '')] = bad[a.id + ' ' + (a.name || '')] || []).push(key);
    if (ways[1] && ways[-1]) check(!(Math.min(ways[1].c, ways[-1].c) < 0 && Math.max(ways[1].c, ways[-1].c) >= WHEELS), 'B ' + a.id + ' ' + key + ': never the way into the ground while the other is clear', 'way 1 ' + say(ways[1]) + ', way -1 ' + say(ways[-1]));
  }
  day(0, 0);
}
if (calib) {
  const { q, gear } = calib, hx = q.aim[0] - q.u[0] * 800, hz = q.aim[1] - q.u[1] * 800;
  const m = lowest(q, gear, (x, z) => ground(x, z) + (Math.hypot(x - hx, z - hz) < 100 ? 200 : 0));
  check(m.c < -50, 'C calibration: a 200 m hill across ' + calib.id + "'s clear final (" + calib.key + ') is seen', m.c.toFixed(0) + ' m, ' + m.d + ' m out');
} else check(false, 'C calibration: a clear final to put a hill on', 'none');
for (const k in bowls) check(bowls[k].t.c >= CIRCLE, 'D ' + k + ': the circle down inside the hills clears them by ' + CIRCLE + ' m', 'lowest ' + bowls[k].t.c.toFixed(0) + ' m, ' + bowls[k].t.d + ' m of turn before the final; ' + Math.round(bowls[k].b.R) + ' m round onto a ' + Math.round(bowls[k].b.d) + ' m final');
if (!ONLY.length) check(Object.keys(bowls).length > 0, 'D a strip in a bowl is landed by the circle', Object.keys(bowls).length + ' strip x card');
check(plans > 300, 'every strip was asked', plans + ' plans');
console.log('  finals into the ground: ' + (Object.keys(bad).length ? Object.keys(bad).map(k => k + ' (' + bad[k].join(' ') + (WHY[k.split(' ')[0]] ? '; known, fix 2' : '; NEW') + ')').join('; ') : 'none') + ' | ' + plans + ' plans, ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s');
console.log('GATE FINALCLEAR: ' + (fails ? 'FAIL (' + fails + ')' : 'PASS'));
process.exit(fails ? 1 : 0);
