#!/usr/bin/env node
// GATE SLOPE (TOW-LAUNCH, 2026-11-12) - THE GROUND PUSHES ALONG ITS NORMAL: a slope pulls an aeroplane downhill.
//
//   node tools/_slope_check.js            -> "GATE SLOPE: PASS|FAIL"
//   node tools/_slope_check.js --show     -> every run's table
//
// The bug (the user: "a real nasty bug ... everything should roll"): the contact pushed every node straight up and its
// friction lived in the horizontal plane, so the motorglider set down on Skyline Altiport (tw_ski, ~9 % grass) never
// moved, and pushed to 4.4 m/s it slowed at g Crr (0.47 m/s2) as on flat ground. 30_solver.js now reads the terrain's
// normal (GROUND_SLOPE_D), pushes along it, lays the friction in the tangent plane and holds a wheel under 0.2 m/s up
// to its Coulomb limit (THE HOLD). The motorglider archetype on Jolene's island, engine off, at tw_ski:
//   1 THE FREE ROLL: released from rest facing downhill on ~9 % grass it rolls, and its acceleration over 2-10 s is
//     g (sin t - Crr cos t) (grass Crr 0.05, the grade under the CG along the track) within 5 %
//   2 THE PUSH UPHILL: pushed uphill at 4.4 m/s it slows at g (sin t + Crr cos t) within 5 %, stops, and rolls back
//   3 THE HOLD UNDER Crr: parked, no brake, on a grade of ~3 % (under grass Crr 0.05) it stays where it stands
//     (under 2 cm in 8 s)
//   4 THE BRAKES: parked on the ~9 % grade with the brakes on it holds (under 3 cm in 8 s); 1 is the same place without
//   5 ACROSS THE SLOPE: parked across the ~9 % grade, no brake, the tyres' side grip holds it: the drift ACROSS the
//     wheels (along the strip, downhill) under 3 cm in 8 s; and it settles: its whole drift in 6-10 s under 3 cm.
//     SLOPE-FIX (24 Nov, A0's ruling (a)): the halved altiport's ruts (1-2 cm, a metre off the centreline, walls ~10 %)
//     lie across this aeroplane's rolling direction. Since the contact reads its slope along the aeroplane, an unbraked
//     wheel rolls ~5 cm forward into the rut and stops there - the user's slope rule (22 Nov): "a parked or braked
//     plane stays put, or rolls as physics says", and a wheel rolling into a rut whose wall beats Crr is physics. The
//     row is unbraked; a braked wheel holding a rut wall is row 4's
// Flat ground is master's to the bit (a contact whose difference is exactly zero takes the old lines): proved by the
// branch's bit-compare (HANDOVER TOW-LAUNCH SLOPE), held in the battery by every flat-HOME gate's own pins.
// ~1 min (the island loaded once, five runs of 8-12 s).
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

// SLOPE-SMOOTH (A0, 22 Dec; GATE SLOPE 1, 2 and 3 red since the user's AFB39 map edits, 10 Dec: Skyline 280 -> 333.7 m and
// a new profile put the stations, len / 2 - 180 and the 3 % one, on other ground - the steep one 11.4 % now, rolling into
// 11 -> 7 %, the mild one on a bumpy patch). Measured on master 28eb53644 (D:/Dev/_tmp/a0-slope/probe.js), the same runs:
//   the strip WITHOUT its micro (smooth): free roll +0.3 % of the law, push uphill 0.0 %, the hold 0.08 cm - the slope law
//     is the solver's to the per cent;
//   the strip WITH its micro (chaos 0.55, the tandem cam on): -7.8 %, +5.1 %, 3.22 cm - the energy method gives Crr paid
//     0.0538 / 0.0542 against 0.050: the bumps' own rolling loss (the tandem cam, Schmeitz & Pacejka), and parked the
//     wheels roll ~3 cm into a hollow during the settle and stop (0.1 cm/s by 7 s);
//   the micro on, the cam off: -0.7 %, +3.4 %, 2.97 cm - the loss is the cam's, the settle is the bumps'.
// So rows 1-3 (the SLOPE's law, g (sin -+ Crr cos), and the hold under Crr) are judged on the strip's own ground without
// its micro - the law they state, at the same bounds (5 %, 2 cm) - and the real strip, micro and cam on, gets its own rows:
// it rolls, and the bumps cost 0.001-0.006 of Crr on top (the energy over the roll; measured 0.0038 rolling down, 0.0042
// pushed up - so a bump loss that grows past half again, or vanishes, reds), and parked it settles (6-10 s under row 3's
// 2 cm; measured 0.87 cm in 6-10 s, 3.22 cm in 2-10 s;
// a wheel rolling into a hollow whose wall beats Crr is physics, A0's ruling (a) of 24 Nov, row 5). Rows 4 and 5 stay on
// the real strip, as before.
const RAW = fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8');
const WR = IN.islandWorld('jolene', { premises: RAW });
const WS = (() => { const j = JSON.parse(RAW); let hit = 0; for (const r of (j.layers && j.layers.runways) || []) if (r.id === 'tw_ski' && r.micro) { delete r.micro; hit++; }
  return hit ? IN.islandWorld('jolene', { premises: JSON.stringify(j) }) : null; })();
if (!WR || !WS) { console.log('GATE SLOPE: FAIL (the island world did not load' + (WR && !WS ? ', or tw_ski has no micro to take off' : '') + ')'); process.exit(1); }
let W = WS;
const A = TPL.of(DS).TEST_PLANES.find(x => x.key === 'motorglider');
const def = C.buildGen(DS.designBake(A.sel, A.over));
const alt = W.aerodromes.find(a => a.id === 'tw_ski');
const ux = Math.cos(alt.hdg), uz = Math.sin(alt.hdg);
const G = 9.81, CRR = C.GROUND_SURF[0][0];
// the grade along the strip (+ uphill toward +s), at a station s of the strip's axis
const gradeAt = (x, z, dx, dz) => (W.terrainH(x + dx * 2, z + dz * 2) - W.terrainH(x - dx * 2, z - dz * 2)) / 4;
const stationOf = want => { let best = null; for (let s = -alt.len / 2 + 20; s <= alt.len / 2 - 20; s += 1) {
  const g = gradeAt(alt.x + ux * s, alt.z + uz * s, ux, uz); if (!best || Math.abs(g - want) < Math.abs(best.g - want)) best = { s, g }; } return best; };
const steep = { s: alt.len / 2 - 180, g: gradeAt(alt.x + ux * (alt.len / 2 - 180), alt.z + uz * (alt.len / 2 - 180), ux, uz) };
const mild = stationOf(0.03);   // (on the smooth ground: rows 1-3)

// one run: placed at station s, nose along `hdg`, engine off; opt.brake, opt.push (m/s along the nose, at t = 0)
function run(s, hdg, T_, opt) {
  const o = opt || {};
  const sim = C.makeSim(def, W); sim.reset(0);
  C.placeAtLineup(sim, alt, { x: alt.x + ux * s, z: alt.z + uz * s, hdg }, W, def.refs);
  for (let i = 0; i < (sim.nEng || 4); i++) try { sim.setEngine(i, { key: 'off' }); } catch (e) {}
  sim.ctl.thr = 0; sim.ctl.brake = o.brake || 0;
  const fx = Math.cos(hdg), fz = Math.sin(hdg);
  if (o.push) { const gr = gradeAt(sim.cgPos()[0], sim.cgPos()[2], fx, fz); for (let i = 0; i < sim.n; i++) { sim.v[i * 3] += fx * o.push; sim.v[i * 3 + 1] += gr * o.push; sim.v[i * 3 + 2] += fz * o.push; } }
  const rows = [], dt = 1 / 60;
  for (let fr = 0; fr <= T_ * 60; fr++) {
    if (fr % 30 === 0) { const cg = sim.cgPos(), cv = sim.cgVel(); rows.push({ t: fr * dt, x: cg[0], y: cg[1], z: cg[2], vAl: cv[0] * fx + cv[2] * fz, g: gradeAt(cg[0], cg[2], fx, fz), nan: !isFinite(cg[0] + cg[1] + cg[2]) }); }
    if (fr < T_ * 60) sim.step(dt);
  }
  if (SHOW) for (const r of rows) console.log('    t ' + r.t.toFixed(1) + ' vAlong ' + r.vAl.toFixed(3) + ' grade(nose +up) ' + (r.g * 100).toFixed(2) + ' %');
  return rows;
}
const at = (rows, t) => rows.reduce((b, r) => Math.abs(r.t - t) < Math.abs(b.t - t) ? r : b);
const drift = (rows, t0, t1) => { const a = at(rows, t0), b = at(rows, t1); return Math.hypot(b.x - a.x, b.z - a.z); };
// the slope's law over [t0, t1] along the nose: g (sin t - Crr cos t) downhill (sign: -grade is downhill ahead)
const lawOf = (rows, t0, t1, sgn) => { const rs = rows.filter(r => r.t >= t0 - 1e-9 && r.t <= t1 + 1e-9); const gr = -rs.reduce((q, r) => q + r.g, 0) / rs.length;
  const c = 1 / Math.sqrt(1 + gr * gr); return G * (gr * c + sgn * CRR * c); };
const accel = (rows, t0, t1) => (at(rows, t1).vAl - at(rows, t0).vAl) / (t1 - t0);
const pct = (a, b) => (100 * (a - b) / b).toFixed(1) + ' %';
// the rolling coefficient the roll PAID over [t0, t1], by energy along the CG's own path: (g dh - d(v^2/2)) / (g ds)
const crrPaid = (rows, t0, t1) => { const a = at(rows, t0), b = at(rows, t1), ds = Math.hypot(b.x - a.x, b.z - a.z);
  return ds > 0 ? (G * (a.y - b.y) - 0.5 * (b.vAl * b.vAl - a.vAl * a.vAl)) / (G * ds) : NaN; };

console.log('SLOPE: the motorglider (' + def.nodes.length + ' nodes) at ' + alt.id + ' (rows 1-3 on its ground without the micro), grass Crr ' + CRR + '; steep station s ' + steep.s + ' grade ' + (steep.g * 100).toFixed(2) + ' %, mild station s ' + mild.s + ' grade ' + (mild.g * 100).toFixed(2) + ' %');
ok(steep.g > 0.07 && mild.g > 0.02 && mild.g < CRR - 0.01, '0 the stations: a steep one over Crr and a mild one under it', 'steep ' + (steep.g * 100).toFixed(2) + ' %, mild ' + (mild.g * 100).toFixed(2) + ' %');

// 1 THE FREE ROLL (the nose downhill: hdg + PI)
{ if (SHOW) console.log('  1 the free roll'); const R = run(steep.s, alt.hdg + Math.PI, 10);
  const a = accel(R, 2, 10), e = lawOf(R, 2, 10, -1);
  ok(!R.some(r => r.nan) && Math.abs(a - e) <= 0.05 * Math.abs(e) && drift(R, 0, 10) > 10, '1 the free roll on ~9 % grass: a = g (sin - Crr cos)', 'a ' + a.toFixed(3) + ' m/s2, the law ' + e.toFixed(3) + ' (' + pct(a, e) + '), ' + drift(R, 0, 10).toFixed(1) + ' m in 10 s'); }
// 2 THE PUSH UPHILL (the nose uphill: hdg)
{ if (SHOW) console.log('  2 the push uphill'); const R = run(steep.s, alt.hdg, 8, { push: 4.4 });
  // (uphill: the grade ahead is +, the law -g (sin + Crr cos) = lawOf's with the sign of Crr turned)
  const a = accel(R, 0.5, 2.5), e = lawOf(R, 0.5, 2.5, -1);
  ok(Math.abs(a - e) <= 0.05 * Math.abs(e), '2 pushed uphill at 4.4 m/s it slows at g (sin + Crr cos)', 'a ' + a.toFixed(3) + ' m/s2, the law ' + e.toFixed(3) + ' (' + pct(a, e) + ')');
  const back = at(R, 8).vAl;
  ok(back < -0.3, '2 it stops and rolls back down', 'vAlong at 8 s ' + back.toFixed(2) + ' m/s'); }
// 3 THE HOLD UNDER Crr (no brake, ~3 %, the nose downhill)
{ if (SHOW) console.log('  3 the hold under Crr'); const R = run(mild.s, alt.hdg + Math.PI, 10);
  const d = drift(R, 2, 10); ok(d < 0.02, '3 parked on ' + (mild.g * 100).toFixed(1) + ' % (under Crr), no brake: it stays', (d * 100).toFixed(2) + ' cm in 2-10 s (' + (drift(R, 6, 10) * 100).toFixed(2) + ' cm in 6-10 s)'); }
// THE REAL STRIP (micro and the tandem cam on): from here on
W = WR;
{ const g0 = gradeAt(alt.x + ux * steep.s, alt.z + uz * steep.s, ux, uz), mR = stationOf(0.03);
  if (SHOW) console.log('  1b the free roll on the real strip');
  // (the bump loss over Crr: measured 22 Dec on 28eb53644 0.0038 down / 0.0042 up; pinned 0.001-0.006)
  const BUMP_LO = 0.001, BUMP_HI = 0.006;
  const R1 = run(steep.s, alt.hdg + Math.PI, 10), c1 = crrPaid(R1, 2, 10);
  ok(!R1.some(r => r.nan) && drift(R1, 0, 10) > 10 && c1 - CRR >= BUMP_LO && c1 - CRR <= BUMP_HI, '1b the free roll on the real strip (its micro): it rolls, the bumps cost 0.001-0.006 of Crr on top (measured 0.0038)', 'Crr paid ' + c1.toFixed(4) + ' (grass ' + CRR + ', bumps +' + (c1 - CRR).toFixed(4) + '), ' + drift(R1, 0, 10).toFixed(1) + ' m in 10 s, the station ' + (g0 * 100).toFixed(2) + ' %');
  if (SHOW) console.log('  2b the push uphill on the real strip');
  const R2 = run(steep.s, alt.hdg, 8, { push: 4.4 }), c2 = crrPaid(R2, 0.5, 2.5);
  ok(c2 - CRR >= BUMP_LO && c2 - CRR <= BUMP_HI && at(R2, 8).vAl < -0.3, '2b pushed uphill on the real strip: the bumps cost 0.001-0.006 of Crr on top (measured 0.0042), it rolls back', 'Crr paid ' + c2.toFixed(4) + ' (bumps +' + (c2 - CRR).toFixed(4) + '), vAlong at 8 s ' + at(R2, 8).vAl.toFixed(2) + ' m/s');
  if (SHOW) console.log('  3b parked on the real strip');
  const R3 = run(mR.s, alt.hdg + Math.PI, 10), dS3 = drift(R3, 6, 10);
  ok(dS3 < 0.02, '3b parked on the real strip at ' + (mR.g * 100).toFixed(1) + ' % (under Crr), no brake: it settles (6-10 s under 2 cm; measured 0.87 cm, 3.22 cm in 2-10 s)', (dS3 * 100).toFixed(2) + ' cm in 6-10 s (' + (drift(R3, 2, 10) * 100).toFixed(2) + ' cm in 2-10 s: the settle into the bumps)'); }
// 4 THE BRAKES (~9 %, the nose downhill)
{ if (SHOW) console.log('  4 the brakes'); const R = run(steep.s, alt.hdg + Math.PI, 10, { brake: 1 });
  const d = drift(R, 2, 10); ok(d < 0.03, '4 parked on ~9 % with the brakes on: it holds', (d * 100).toFixed(2) + ' cm in 2-10 s (' + (drift(R, 6, 10) * 100).toFixed(2) + ' cm in 6-10 s)'); }
// 5 ACROSS THE SLOPE (~9 %, the nose across, no brake)
{ if (SHOW) console.log('  5 across the slope'); const R = run(steep.s, alt.hdg + Math.PI / 2, 10);
  const h5 = alt.hdg + Math.PI / 2, f5x = Math.cos(h5), f5z = Math.sin(h5), a5 = at(R, 2), b5 = at(R, 10);
  const side = Math.abs(-(b5.x - a5.x) * f5z + (b5.z - a5.z) * f5x), fwd = (b5.x - a5.x) * f5x + (b5.z - a5.z) * f5z, d = drift(R, 2, 10), dS = drift(R, 6, 10);
  ok(side < 0.03, '5 parked across ~9 %, no brake: the side grip holds', (side * 100).toFixed(2) + ' cm across the wheels in 2-10 s (rolled ' + (fwd * 100).toFixed(2) + ' cm along them, ' + (d * 100).toFixed(2) + ' cm in all)');
  ok(dS < 0.03, '5 parked across ~9 %, no brake: it settles', (dS * 100).toFixed(2) + ' cm in 6-10 s'); }

for (const l of lines) console.log(l);
console.log(lines.length + ' checks, ' + F.length + ' failed');
console.log('GATE SLOPE: ' + (F.length ? 'FAIL (' + F.length + ')' : 'PASS'));
process.exit(F.length ? 1 : 0);
