#!/usr/bin/env node
// GATE SPAWNSEAT (14 Dec, the user's 1660 log) - A START STANDS ON ITS WHEELS, ON THE STRIP'S HEADING, FROM THE FIRST FRAME.
//
//   node tools/_spawnseat_check.js          -> "GATE SPAWNSEAT: PASS|FAIL"
//   node tools/_spawnseat_check.js --show   -> every start's numbers
//
// The bug: a Cub started at Jolene's w6 (no site, no stand) stood 2.07 m up through the 25 s load and fell 1.3 m onto the
// strip at the reveal; the pilot then rejected the take-off. app.js applyRoute's last branch put it on the strip's spawn
// identity with placeAtAerodrome - the record's ONE height (spawnElev, else elev) - and never seated it; the stand
// (G700) and line-up (G771) starts did. The branch now seats it too (39c_placement seatOnGround on world.terrainH, the mains rolled level across the slope: w6's spawn is a 9.5 %
// cross-fall, one main stood 18 cm up when only pitched).
//   1 THE PAGE: every land start in applyRoute (the stand, the spawn identity) goes through placeStart (39c_placement: placed, then
//     seated; the physics worker calls the same, GATE SIMWORKER-START), before the pilot is handed the route
//   2 THE START, the page's own steps (reset, stance, placeStart on W.terrainH), for a tailwheel (cub)
//     and a tricycle (c172), at w6 (no stand; its ground runs -1.69 m to +1.71 m about its datum), w3 (the sloped one:
//     14.5 m over its length) and w15:
//     a every wheel's contact (node minus radius) is 0-2 cm over the ground under it, and no node is in the ground
//     b the heading is the strip's (within 0.5 deg) at the first frame (what the start put there; braked on w6's 9.5 %
//       cross-fall the cub then slews ~1 deg in a second on its free tailwheel - the aeroplane, not the start)
//     c nothing falls: over the first 1.0 s, brakes on, engine off, the CG moves no more than 2 cm past the same
//       aeroplane's own sag onto its springs at HOME (flat, its datum)
//   3 THE CALIBRATION: without the seat (placeAtAerodrome alone, the old branch) the cub at w6 stands off its ground by
//     more than 0.3 m - row 2 can tell
// ~30 s (the island loaded once, twelve starts of 1 s).
'use strict';
const fs = require('fs'), path = require('path');
const TPL = require('./_test_planes.js');   // the test planes (archetypes retired, tools only)
const T = __dirname;
const PT = require(path.join(T, 'pilot_trace.js'));
PT.loadPanel();
const C = require(path.join(T, 'flight_core.js'));
const IN = require(path.join(T, 'island_node.js'));
const DS = require(path.join(T, '_cage_design.js'));
const SHOW = process.argv.includes('--show');

const F = [], lines = [];
const ok = (cond, label, info) => { lines.push((cond ? '  ok   ' : '  FAIL ') + label + (info ? ' - ' + info : '')); if (!cond) F.push(label); };

// 1 THE PAGE
const A = fs.readFileSync(path.join(T, '..', 'src', 'viewer', 'app.js'), 'utf8');
const fnBody = (src, name) => { const i = src.indexOf('function ' + name + '('); if (i < 0) return ''; const j = src.indexOf('\n  }\n', i); return src.slice(i, j < 0 ? i + 12000 : j); };
const AR = fnBody(A, 'applyRoute');
// (182c: both branches call 39c_placement placeStart, the worker's too; row 2 runs that same function)
const before = (body, call) => { const i = body.indexOf(call); return i >= 0 && /^[^\n]*\n\s*ap\.setRoute\(/.test(body.slice(i)); };
ok(AR.length > 1000, '1 the page: applyRoute found');
ok(before(AR, 'placeStart(sim, from, stand, stGround, def.refs)'), '1 the page: the stand start is seated before the route');
ok(before(AR, 'placeStart(sim, from, null, stGround, def.refs)') && AR.indexOf('placeAtAerodrome(sim, from)') < 0, '1 the page: the spawn-identity start (no stand) is seated before the route');

// 2 THE STARTS
const W = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });
if (!W) { console.log('GATE SPAWNSEAT: FAIL (the island world did not load)'); process.exit(1); }
const defOf = key => { const a = TPL.of(DS).TEST_PLANES.find(x => x.key === key); return C.buildGen(DS.designBake(a.sel, a.over)); };
const wrap = a => { let d = a % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; };
const D2R = Math.PI / 180;
function start(def, a, seat) {
  const sim = C.makeSim(def, W); sim.reset(0);
  if (typeof sim.stance === 'function') sim.stance();
  C.placeStart(sim, a, null, seat ? (x, z) => W.terrainH(x, z) : null, def.refs);
  const clr = i => sim.p[i * 3 + 1] - (sim.r[i] || 0) - W.terrainH(sim.p[i * 3], sim.p[i * 3 + 2]);
  const R = def.refs || {}, wheels = (R.mains || []).concat(R.tw != null && R.tw >= 0 ? [R.tw] : []);
  const wc = wheels.map(clr);
  let minAll = Infinity; for (let i = 0; i < sim.n; i++) minAll = Math.min(minAll, clr(i));
  return { sim, wc, minAll };
}
// one second, brakes on, engine off: the CG's largest vertical move (sim._dy). A start always sinks onto its springs (reset
// leaves them unloaded, 1 cm over the floor): the same aeroplane's sink at HOME (flat, its datum) is that sag; a fall is
// what comes on top of it
function settle(sim) {
  for (let i = 0; i < (sim.nEng || 4); i++) try { sim.setEngine(i, { key: 'off' }); } catch (e) {}
  sim.ctl.thr = 0; sim.ctl.brake = 1;
  const y0 = sim.cgPos()[1]; let d = 0;
  for (let fr = 0; fr < 60; fr++) { sim.step(1 / 60); if (fr === 0) sim._hdg0 = sim.out.hdg; d = Math.max(d, Math.abs(sim.cgPos()[1] - y0)); }
  sim._dy = d; return sim;
}
const SAG = {};
const sagOf = (key, def) => SAG[key] !== undefined ? SAG[key] : (SAG[key] = settle(start(def, W.aerodromes.find(q => q.id === 'HOME'), true).sim)._dy);
for (const key of ['cub', 'c172']) {
  const def = defOf(key);
  for (const id of ['w6', 'w3', 'w15']) {
    const a = W.aerodromes.find(q => q.id === id);
    if (!a) { ok(false, '2 ' + key + ' at ' + id + ': no such strip'); continue; }
    const S = start(def, a, true), sim = S.sim, where = '2 ' + key + ' at ' + id;
    ok(S.wc.length >= 3 && S.wc.every(c => c >= -1e-3 && c <= 0.02) && S.minAll >= -1e-3, where + 'a the wheels on the ground (0-2 cm)',
      'wheels ' + S.wc.map(c => (c * 100).toFixed(1)).join(' / ') + ' cm, lowest node ' + (S.minAll * 100).toFixed(1) + ' cm');
    const hd = wrap((settle(sim), sim._hdg0) - a.hdg), dyMax = sim._dy, sag = sagOf(key, def);
    ok(Math.abs(hd) < 0.5 * D2R, where + 'b on the strip\'s heading', 'off by ' + (hd / D2R).toFixed(2) + ' deg');
    ok(dyMax <= sag + 0.02, where + 'c nothing falls in the first second', 'CG moved ' + (dyMax * 100).toFixed(1) + ' cm, its own sag on flat HOME ' + (sag * 100).toFixed(1) + ' cm');
    if (SHOW) console.log('    ' + key + ' ' + id + ': elev ' + a.elev + (a.spawnElev !== undefined ? ' spawnElev ' + a.spawnElev : '') + ', ground at the spawn '
      + W.terrainH(a.spawn[0], a.spawn[1]).toFixed(2) + ', wheels ' + S.wc.map(c => c.toFixed(3)).join(' ') + ', hdg off ' + (hd / D2R).toFixed(2) + ', dy ' + dyMax.toFixed(3));
  }
}

// 3 THE CALIBRATION
{
  const a = W.aerodromes.find(q => q.id === 'w6'), S = start(defOf('cub'), a, false), lo = Math.min(...S.wc.map(Math.abs));
  ok(lo > 0.3, '3 calibration: unseated, the cub at w6 stands off its ground by more than 0.3 m', 'nearest wheel ' + (lo * 100).toFixed(0) + ' cm');
}

if (SHOW || F.length) for (const l of lines) console.log(l);
console.log(lines.length + ' checks, ' + F.length + ' failed');
console.log('GATE SPAWNSEAT: ' + (F.length ? 'FAIL (' + F.length + ': ' + F.slice(0, 4).join('; ') + ')' : 'PASS'));   // (run_gates takes a line that ends here, nothing after PASS)
process.exit(F.length ? 1 : 0);
