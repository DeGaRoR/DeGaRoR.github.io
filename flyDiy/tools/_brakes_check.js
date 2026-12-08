#!/usr/bin/env node
// GATE BRAKES (WS-240, 7 Dec 2026) - THE BRAKE IS A TORQUE ON A SPINNING WHEEL, ONE MODEL A KIND.
//
// The user (A0, 6 Dec): the brakes "modelled again with pro quality, and different models for the different options".
// 30_solver.js gives every main of a build WITH brakes chosen (gear.brakes, GEN_BRAKES) a spin state: the hub torque
// (GEN_BRAKES.torqueNm, through its line: hydraulic toe/heel, a cable's 0.7, dead band and lag, a hand lever both wheels
// at once) against the tyre's grip on a slip curve (peak at s 0.12, the slide past it), solved implicitly per substep;
// the friction ellipse (braking takes the cornering away; a locked wheel slides along its velocity); the heat and its
// fade. A build without brakes takes the old line exactly (params.brake absent). The archetypes (designBake, no saved
// card) on a flat strip, idle, from 20 m/s:
//
//   node tools/_brakes_check.js             -> "GATE BRAKES: PASS|FAIL"
//   node tools/_brakes_check.js --show      -> every run's record
//   node tools/_brakes_check.js --selftest  -> the gate run on a core with the lock taken out: must FAIL
//
//   1 THE PARAMS: no brakes, no params.brake (the old line); each option carries its GEN_BRAKES torque and a source line
//     (INFERRED is said so); a cable line is 0.7 with its dead band; the sailplane drum is a hand lever
//   2 THE ORDER: on pavement a C172-alike stops shorter with each step up (drum > disc, a double no longer than a disc),
//     and every option stops shorter than rolling free; pavement stops shorter than wet grass for every brake the grip
//     limits (the discs, the old line). (A drum on the C172-alike is limited by its torque - 120 N m, ~0.12 g on
//     pavement - and wet grass's own drag stops anything in ~108 m: the surface's grip does not decide its stop.)
//     (WS-240 probe, 8 Dec: the Cub was the first subject - from the gate's 20 m/s, about its flying speed, it noses
//     over even rolling free, stick neutral; held back, the discs still put it on its nose: realistic, and every stop
//     ended in a prop strike, not a stop. The tricycle cannot. "none" left the order: with no brake chosen the build
//     keeps the old line exactly (law 1), a grip-limited hold - 74 m against the drum's 127 m - never the weakest)
//   3 THE LOCK: a brake that asks less than the tyre's grip never locks (drums on pavement); one that asks more locks
//     (double discs on wet grass) - the C172-alike
//   4 THE SLIDE STEERS NOT: at 12 m/s with a 2 m/s side slip, a locked pair loses less side speed in 0.5 s than a
//     rolling pair (the friction ellipse: no cornering when sliding)
//   5 THE CONTROLS: toe brakes with full differential yaw the aeroplane; the hand lever ignores the differential; a
//     cable under its dead band holds nothing
//   6 THE HEAT: three stops back to back from 25 m/s (past the 250 K rise where the fade starts: from 20 m/s three stops
//     reach ~208 K) heat the brake; the third stop is longer than the first (the fade) - drums on
//     the C172-alike: a brake that locks slides and takes no heat (its discs lock on pavement, 87 m every time), so the
//     fade is a drum's, which asks less than the grip
//   7 THE FREE WHEEL: unbraked at 20 m/s, the wheel's rim speed is the ground's within 1 % (no drag invented)
//   8 THE FLEET (WS-240, 7 Dec): the official braked cards through the load door, full brake from 20 m/s on pavement,
//     grass, gravel, snow and wet grass: no NaN, and stopped inside 60 s. A wheel bounced clear (Fn 0) made the friction
//     ellipse 0/0 and took the whole aeroplane to NaN in 0.1 s - the Jodel, both Ruckus, the Chinook STOL, the MiniMax
//   node tools/_brakes_check.js --selftest=nan -> the core with that 0/0 put back: law 8 must FAIL
// ~1-2 min.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const T = __dirname;
const SHOW = process.argv.includes('--show'), SELF = process.argv.includes('--selftest') || process.argv.includes('--selftest=nan'), SELFNAN = process.argv.includes('--selftest=nan');
let C = require(path.join(T, 'flight_core.js'));
if (SELF) {
  // the mutant: the wheel never locks (the old Coulomb hold under every brake) - laws 3 and 4 must catch it
  const src = fs.readFileSync(path.join(T, 'flight_core.js'), 'utf8');
  // (--selftest=nan: the friction ellipse's guard taken out - the 0/0 of a wheel bounced clear - law 8 must catch it)
  const a = SELFNAN ? 'q = gN > 1e-6 ? Math.min(1, Math.abs(Fx) / gN) : 0;' : 'if (w <= 0) { w = 0; bLock = muS * Fn; }';
  if (!src.includes(a)) { console.log('GATE BRAKES selftest: FAIL (the ' + (SELFNAN ? 'ellipse guard' : 'lock line') + ' is not in the core)'); process.exit(1); }
  const f = path.join(os.tmpdir(), 'brakes_selftest_core_' + process.pid + '.js');
  fs.writeFileSync(f, src.replace(a, SELFNAN ? 'q = Fx / gN;' : 'if (w <= 0) { w = 0.001; }'));
  try { C = require(f); } finally { try { fs.unlinkSync(f); } catch (e) {} }
}
require(path.join(T, 'pilot_trace.js')).loadPanel();   // (the garage panel's globals: designBake needs CAGE2, as GATE SLOPE loads it)
const DS = require(path.join(T, '_cage_design.js'));
const L = require(path.join(T, '_treecrash_lib.js'));

const F = [], lines = [];
const ok = (cond, label, info) => { lines.push((cond ? '  ok   ' : '  FAIL ') + label + (info ? ' - ' + info : '')); if (!cond) F.push(label); };
const baked = {};
const specOf = (key, brakes, extra) => {
  if (!baked[key]) { const A = DS.ARCHETYPES.find(x => x.key === key); baked[key] = JSON.stringify(DS.designBake(A.sel, A.over)); }
  const S = JSON.parse(baked[key]);
  if (brakes) S.gear.brakes = brakes; else delete S.gear.brakes;
  Object.assign(S.gear, extra || {});
  return S;
};
const SURF = { paved: 5, grass: 0, wet: 13 };

// one stop: placed on the flat strip of surface `sc`, idle, pushed to V0 along the nose, then the command `ctl` (brake,
// brakeD) for up to 60 s or until under 0.3 m/s. opt.side: a side slip (m/s) added with V0; opt.hold: seconds to run
// instead of to a stop; opt.sim: go on from a sim (back-to-back stops)
function stop(def, sc, V0, ctl, opt) {
  const o = opt || {};
  let s = o.sim;
  if (!s) {
    const { W, strip } = L.flatWorld(0); W.surface = () => sc;
    s = C.makeSim(def, W); s.reset(0); if (s.stance) s.stance();
    C.placeAtAerodrome(s, Object.assign({}, strip, { elev: 0, spawnElev: 0 }));
    s.ctl.brake = 0; s.ctl.thr = 0;
    for (let i = 0; i < 120; i++) s.step(1 / 60);
  }
  s.ctl.brake = 0; s.ctl.brakeD = 0;
  const xA = s.axes()[0], hx = -xA[0], hz = -xA[2], hl = Math.hypot(hx, hz), ux = hx / hl, uz = hz / hl;
  const cg = () => { let M = 0, x = 0, z = 0, vx = 0, vz = 0; for (let i = 0; i < s.n; i++) { const m = s.m[i]; M += m; x += s.p[i*3]*m; z += s.p[i*3+2]*m; vx += s.v[i*3]*m; vz += s.v[i*3+2]*m; } return { x: x/M, z: z/M, vx: vx/M, vz: vz/M }; };
  const c00 = cg();
  for (let i = 0; i < s.n; i++) { s.v[i*3] += ux * V0 - c00.vx - uz * (o.side || 0); s.v[i*3+2] += uz * V0 - c00.vz + ux * (o.side || 0); }
  const yaw0 = Math.atan2(hz, hx), c0 = cg();
  Object.assign(s.ctl, ctl);
  const mains = def.refs.mains || [];
  let t = 0, lock = false, hot = 0, nan = false, side1 = null;
  const N = o.hold ? Math.round(o.hold * 60) : 3600;
  for (; t < N; t++) {
    s.step(1 / 60); const c = cg(), v = Math.hypot(c.vx, c.vz);
    if (!(v === v)) { nan = true; break; }
    const B = s.brakeState && s.brakeState();
    if (B) for (const i of mains) { if (B.w[i] === 0 && v > 1) lock = true; if (B.heat[i] > hot) hot = B.heat[i]; }
    if (t === 29) side1 = Math.abs(-c.vx * uz + c.vz * ux);
    if (!o.hold && v < 0.3) break;
  }
  const c = cg(), x2 = s.axes()[0], yaw = Math.atan2(-x2[2], -x2[0]);
  const B = s.brakeState && s.brakeState();
  let wr = null; if (B) { const i = mains[0], R = def.nodes[i].r; wr = B.w[i] * R; }
  const d = s.damage ? s.damage() : {};
  return { dist: Math.hypot(c.x - c0.x, c.z - c0.z), t: t / 60, lock, hot, nan, strike: !!d.propStrike, side1,
           v: Math.hypot(c.vx, c.vz), wr, dyaw: Math.abs(((yaw - yaw0 + 3 * Math.PI) % (2 * Math.PI)) - Math.PI) * 180 / Math.PI, sim: s };
}
const rec = (n, r) => n + ' ' + r.dist.toFixed(1) + ' m/' + r.t.toFixed(1) + ' s' + (r.lock ? ' LOCK' : '') + (r.hot ? ' ' + r.hot.toFixed(0) + ' K' : '') + (r.strike ? ' STRIKE' : '') + (r.nan ? ' NaN' : '');

// 1 THE PARAMS
{
  const none = C.buildGen(specOf('cub', null)).params.brake;
  ok(none == null, '1 no brakes chosen: no params.brake (the old line)', String(none));
  for (const k of ['drum', 'disc', 'double', 'sailplane']) {
    const B = C.GEN_BRAKES[k], P = C.buildGen(specOf(k === 'sailplane' ? 'ls4' : 'cub', k)).params.brake;
    ok(P && P.T === B.torqueNm && P.Iw > 0 && P.mTh > 0, '1 ' + k + ': the hub torque is GEN_BRAKES\' ' + (B && B.torqueNm) + ' N m', P ? 'T ' + P.T + ' Iw ' + P.Iw.toFixed(3) : 'none');
    ok(B && typeof B.torqueSrc === 'string' && B.torqueSrc.length > 20, '1 ' + k + ': its torque carries its source line (INFERRED said so)', B && B.torqueSrc && B.torqueSrc.slice(0, 40));
  }
  const Pc = C.buildGen(specOf('cub', 'drum', { brakeLine: 'cable' })).params.brake;
  ok(Pc && Pc.k === 0.7 && Pc.dead > 0 && Pc.tau > C.buildGen(specOf('cub', 'drum')).params.brake.tau, '1 a cable line: 0.7 of the torque, a dead band, slower', Pc && JSON.stringify({ k: Pc.k, dead: Pc.dead, tau: Pc.tau }));
  ok(C.buildGen(specOf('ls4', 'sailplane')).params.brake.hand === true, '1 the sailplane drum is a hand lever');
  // the control each brake follows while the garage row is absent (* Garage's follow map and its brakeModel() switch read it)
  ok(['drum:heel', 'disc:toe', 'double:toe', 'sailplane:hand'].every(p => { const [k, c] = p.split(':'); return C.GEN_BRAKES[k].ctl === c; }),
     '1 every brake carries its default control (drum heel, discs toe, sailplane hand)');
  ok(C.buildGen(specOf('cub', 'drum', { brakeCtl: 'hand' })).params.brake.hand === true && C.buildGen(specOf('cub', 'drum')).params.brake.hand === false,
     '1 a set control row wins over the brake\'s default');
}

// 2 THE ORDER, 3 THE LOCK
const cub = {}, tri = {};
for (const k of [null, 'drum', 'disc', 'double']) { cub[k || 'none'] = C.buildGen(specOf('cub', k)); tri[k || 'none'] = C.buildGen(specOf('c172', k)); }
const R = {};
for (const k of ['none', 'drum', 'disc', 'double']) for (const sn of ['paved', 'wet']) {
  R[k + sn] = stop(tri[k], SURF[sn], 20, { brake: 1 });
  lines.push('       c172 ' + k.padEnd(6) + ' ' + rec(sn, R[k + sn]));
}
const free = stop(tri.none, SURF.paved, 20, { brake: 0 });
lines.push('       c172 rolling free  ' + rec('paved', free));
const anyNaN = Object.values(R).some(r => r.nan) || free.nan;
ok(!anyNaN, '2 no NaN in any stop');
ok(R.drumpaved.dist > R.discpaved.dist && R.doublepaved.dist <= R.discpaved.dist * 1.02, '2 pavement: drum > disc, a double no longer than a disc',
   [R.drumpaved, R.discpaved, R.doublepaved].map(r => r.dist.toFixed(1)).join(' > ') + ' (old line ' + R.nonepaved.dist.toFixed(1) + ')');
ok(Object.values(R).every(r => !r.strike), '2 no stop ends in a prop strike (a stop, not a nose-over)');
ok(['drum', 'disc', 'double'].every(k => R[k + 'paved'].dist < free.dist), '2 every brake stops shorter than rolling free', free.dist.toFixed(1) + ' m free');
ok(['none', 'disc', 'double'].every(k => R[k + 'paved'].dist < R[k + 'wet'].dist), '2 pavement stops shorter than wet grass, every brake the grip limits (discs, the old line)',
   ['none', 'disc', 'double'].map(k => k + ' ' + R[k + 'paved'].dist.toFixed(1) + ' < ' + R[k + 'wet'].dist.toFixed(1)).join(', '));
ok(!R.drumpaved.lock, '3 drums on pavement ask less than the grip: no lock', rec('paved', R.drumpaved));
ok(R.doublewet.lock, '3 double discs on wet grass ask more than the grip: the wheels lock', rec('wet', R.doublewet));

// 4 THE SLIDE STEERS NOT
{
  const roll = stop(cub.none, SURF.wet, 12, { brake: 0 }, { side: 2, hold: 0.6 });
  const lk = stop(cub.double, SURF.wet, 12, { brake: 1 }, { side: 2, hold: 0.6 });
  ok(lk.lock && lk.side1 > roll.side1 + 0.1, '4 locked, the side slip stays (no cornering): side speed after 0.5 s', 'locked ' + (lk.side1 || 0).toFixed(2) + ' vs rolling ' + (roll.side1 || 0).toFixed(2) + ' m/s');
}

// 5 THE CONTROLS
{
  const toe = stop(cub.disc, SURF.paved, 8, { brake: 0.5, brakeD: 0.5 }, { hold: 3 });
  const hand = stop(C.buildGen(specOf('cub', 'disc', { brakeCtl: 'hand' })), SURF.paved, 8, { brake: 0.5, brakeD: 0.5 }, { hold: 3 });
  const even = stop(cub.disc, SURF.paved, 8, { brake: 0.5 }, { hold: 3 });
  ok(toe.dyaw > even.dyaw + 5, '5 toe brakes, full differential: it yaws', toe.dyaw.toFixed(1) + ' deg vs ' + even.dyaw.toFixed(1) + ' deg even');
  ok(Math.abs(hand.dyaw - even.dyaw) < 2, '5 the hand lever ignores the differential', hand.dyaw.toFixed(1) + ' deg vs ' + even.dyaw.toFixed(1) + ' deg even');
  // (against the SAME cable build with its brake at 0: the old line's wheels have no spin to feed - from a push at rest
  // the modelled wheels take ~1 % of the run to spin up, which is the wheel's inertia, not the dead band holding)
  const cabDef = C.buildGen(specOf('cub', 'drum', { brakeLine: 'cable' }));
  const cab = stop(cabDef, SURF.paved, 6, { brake: 0.05 }, { hold: 3 });
  const nob = stop(cabDef, SURF.paved, 6, { brake: 0 }, { hold: 3 });
  ok(Math.abs(cab.dist - nob.dist) < 0.05, '5 a cable under its dead band holds nothing', cab.dist.toFixed(2) + ' m vs ' + nob.dist.toFixed(2) + ' m free');
}

// 6 THE HEAT
{
  const a = stop(tri.drum, SURF.paved, 25, { brake: 1 });
  const b = stop(tri.drum, SURF.paved, 25, { brake: 1 }, { sim: a.sim });
  const c = stop(tri.drum, SURF.paved, 25, { brake: 1 }, { sim: b.sim });
  lines.push('       c172 drum 3 stops ' + [a, b, c].map((r, i) => rec('#' + (i + 1), r)).join(' | '));
  ok(c.hot > a.hot && c.dist > a.dist, '6 three stops back to back: hotter, and the third is longer (the fade)', a.dist.toFixed(1) + ' -> ' + c.dist.toFixed(1) + ' m, ' + a.hot.toFixed(0) + ' -> ' + c.hot.toFixed(0) + ' K');
}

// 7 THE FREE WHEEL
{
  const r = stop(cub.disc, SURF.paved, 20, { brake: 0 }, { hold: 1 });
  ok(r.wr != null && Math.abs(r.wr - r.v) / r.v < 0.01, '7 unbraked, the rim speed is the ground\'s within 1 %', r.wr != null ? r.wr.toFixed(2) + ' vs ' + r.v.toFixed(2) + ' m/s' : 'no state');
}

// 8 THE FLEET
{
  process.env.FLYDIY_STALE_OK = '1';
  const LB = require(path.join(T, '_load_build.js'));
  const CARDS = ['builds/candidates/jodel_geo.json', 'builds/candidates/ls4_2026-11.json', 'builds/candidates/ruckus_2026-11-09.json',
                 'builds/candidates/ruckus_std_2026-11-09.json', 'builds/player/chinook_stol_2026-12-04.json', 'builds/player/minimax_2026-12-04.json'];
  const ALL = { paved: 5, grass: 0, gravel: 6, snow: 8, wet: 13 };
  for (const card of CARDS) {
    const def = C.buildGen(JSON.parse(JSON.stringify(LB.loadBuild(card).spec)));
    if (!def.params.brake) { ok(false, '8 ' + path.basename(card) + ': a braked card (params.brake)', 'none'); continue; }
    const bad = [], rs = [];
    for (const sn in ALL) { const r = stop(def, ALL[sn], 20, { brake: 1 }); rs.push(rec(sn, r)); if (r.nan || r.v >= 0.3) bad.push(sn + (r.nan ? ' NaN' : ' rolling ' + r.v.toFixed(1))); }
    ok(!bad.length, '8 ' + path.basename(card) + ': full brake from 20 m/s, every surface: no NaN, stopped', bad.length ? bad.join(', ') : rs.join(' | '));
  }
}

if (SHOW || F.length) console.log(lines.join('\n'));
if (SELF) {
  const hit = SELFNAN ? F.filter(l => /^8 /.test(l)).length : F.length;
  console.log('GATE BRAKES selftest' + (SELFNAN ? '=nan' : '') + ': ' + (hit ? 'PASS (the mutant failed ' + hit + ' law' + (hit > 1 ? 's' : '') + ')' : 'FAIL (the mutant passed)'));
  process.exit(hit ? 0 : 1);
}
console.log('GATE BRAKES: ' + (F.length ? 'FAIL (' + F.length + ')' : 'PASS'));
process.exit(F.length ? 1 : 0);
