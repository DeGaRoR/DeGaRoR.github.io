#!/usr/bin/env node
// W15 UP, THE WHOLE TAKE-OFF (W15-TO 3, A0 27 Dec: "fly T-RUEX uphill the whole way, past lift-off and over the far end, before
// anything else; if that fails, the rest can wait"). Not a gate: the evidence the gate rows will be built on.
//
// The player's Cessna 172R (T-RUEX, list:50, the load door's spec) from Plateau Wild Strip's STAND (w15, the path the player
// uses: pilot_trace --stand, departFrom with the site), the damage on, calm. The page took w15's UPHILL end because its drawn
// forest stood in the downhill climb-out cone; W15-PRESET's planner reads the cooked set only, so the page's reason is put back
// as cooked solids: 30 m 'settle' boxes 150-600 m past the downhill end (the W15PRESET probe, 27 Dec: from the stand this turns
// the pilot's own choice round - the roll from x 522 going +x, "uphill 1.6 %, climb-out needs 15.2 % climb").
//
// Flown three times: THE CURE (43_pilot W15-TO: the run-up's height follows the ground ahead; the end choice charges a take-off the
// slope makes longer than the strip) - w15up-1: the charge sends it DOWNHILL past the wall, so it proves the charge, not the run-up;
// THE RUN-UP LAW ALONE (ap.slopeToMut 'charge': the charge off, the run-up law kept - the uphill end the page took, flown with the
// cure's run-up); THE CURE OFF (ap.slopeToMut true: the old fixed height, no charge - w15up-1: uphill, 1.2 m for 10 s, off the end
// at 1.6 m, back on the wheels, aborted past the end). The last two roll the same way from the same point: only the law differs. Each to 30 m over the
// ground and 15 s past the far end, or a stop, or a break, or 400 s. Printed per flight: the roll's start and way (UPHILL or
// not - a downhill roll proves nothing), what the end choice said, the lift-off (where, how fast, how much strip ahead), any
// touch back on the wheels before 15 m, the height over the ground at the far end, the top, the damage, the pilot's verdicts,
// and the profile from the roll (1 s: metres along, height over the ground, speed, pitch, phase).
//
// --gameday: the game's own first day (tools/_tour_lib.js gameDay: DAY_CLOCK's spec - the wind every player gets by default)
// in place of calm air (A0 27 Dec: it counts more than calm). The broken gear of the report is from * Game's own page runs
// (jm2, master 129e), not from a user's log.
//
//   node tools/_w15up_fly.js [--only=cure|runup|off[,..]] [--gameday]
'use strict';
const path = require('path');
const T = __dirname, ROOT = path.join(T, '..');
const PT = require(path.join(T, 'pilot_trace.js'));
const C = require(process.env.PILOT_CORE ? path.resolve(process.env.PILOT_CORE) : path.join(T, 'flight_core.js'));
const ONLY = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const GAMEDAY = process.argv.includes('--gameday') ? require(path.join(T, '_tour_lib.js')).gameDay(C) : null;
if (GAMEDAY) console.log('the game\'s day: ' + JSON.stringify(GAMEDAY));
const RUEX = path.join(ROOT, 'builds', 'cessna172r_2026-11-08.json');
const r1 = v => v == null ? null : Math.round(v * 10) / 10;

// the cooked wall past the downhill end (the W15PRESET probe's clutter)
const wall = W => {
  const a = W.aerodromes.find(x => x.id === 'w15'), cx = Math.cos(a.hdg), cz = Math.sin(a.hdg);
  const hP = W.terrainH(a.x + cx * a.len / 2, a.z + cz * a.len / 2), hM = W.terrainH(a.x - cx * a.len / 2, a.z - cz * a.len / 2);
  const u = hP < hM ? [cx, cz] : [-cx, -cz];
  const OB = C.OBSTACLES, sh = OB.box(12, 12, 30, 1.0);
  const ex = a.x + u[0] * a.len / 2, ez = a.z + u[1] * a.len / 2, vx = -u[1], vz = u[0];
  let n = 0;
  for (let s = 150; s <= 600; s += 50) for (let c = -60; c <= 60; c += 20) {
    const x = ex + u[0] * s + vx * c, z = ez + u[1] * s + vz * c;
    W.obstacles.add({ x, z, yaw: 0, y0: W.terrainH(x, z), shape: sh, tag: 'settle' }); n++;
  }
  console.log('  wall: ' + n + " 'settle' boxes past the downhill end (" + (hP < hM ? '+hdg' : '-hdg') + '), grade end to end ' + (Math.abs(hP - hM) / a.len * 100).toFixed(2) + ' %');
  return W;
};

const STOP = new Error('stop');
function flight(mut) {
  let W = null, a = null;
  const R = { roll: null, way: null, uphill: null, why: null, lift: null, back: false, endAgl: null, top: 0, broke: false, prop: false, phase: null, verdicts: [], prof: [], t: null };
  let offT = 0, u = null, end = null, tRoll = null, tEnd = null, lastP = -1;
  try {
    PT.runTrace({ key: RUEX, world: 'jolene', from: 'w15', to: 'w15', stand: true, maxS: 400, quiet: true, probeEvery: true,
      worldMod: W0 => { if (GAMEDAY && W0.setDay) W0.setDay(JSON.parse(JSON.stringify(GAMEDAY))); W = wall(W0); a = W.aerodromes.find(x => x.id === 'w15'); return W; },
      defMod: d => { d.params = Object.assign({}, d.params, { damage: true }); if (mut) d.params.ap = Object.assign({}, d.params.ap, { slopeToMut: mut }); },
      probe: (ap, sim, t) => {
        const cg = sim.cgPos(), onG = sim.wheelsOnGround();
        R.phase = ap.phase; R.t = Math.round(t);
        if (ap.dirWhy != null) R.why = ap.dirWhy;
        const dmg = sim.damage ? sim.damage() : null;
        if (dmg) { if (dmg.structural && dmg.structural.broken > 0) R.broke = true; if (dmg.propStrike) R.prop = true; }
        if (!R.roll && ap.phase === 'ROLL') {
          tRoll = t; R.roll = [r1(cg[0]), r1(cg[2])];
          const tD = ap.takeoffDir; u = tD ? [tD[0], tD[1]] : null;
          if (!u) { const v = sim.cgVel(), l = Math.hypot(v[0], v[2]) || 1; u = [v[0] / l, v[2] / l]; }
          const cx = Math.cos(a.hdg), cz = Math.sin(a.hdg), sg = (cx * u[0] + cz * u[1]) >= 0 ? 1 : -1;
          end = [a.x + cx * sg * a.len / 2, a.z + cz * sg * a.len / 2];
          R.way = sg > 0 ? '+hdg' : '-hdg';
          R.uphill = W.terrainH(end[0], end[1]) > W.terrainH(cg[0], cg[2]);
          R.stripAhead = r1((end[0] - cg[0]) * u[0] + (end[1] - cg[2]) * u[1]);
        }
        if (R.roll) {
          const agl = cg[1] - W.terrainH(cg[0], cg[2]), along = (cg[0] - R.roll[0]) * u[0] + (cg[2] - R.roll[1]) * u[1];
          const left = (end[0] - cg[0]) * u[0] + (end[1] - cg[2]) * u[1], V = Math.hypot(...sim.cgVel());
          if (onG === 0) offT += 1 / 60; else { if (R.lift && R.top < 15 && offT >= 1) R.back = true; offT = 0; }
          if (!R.lift && offT >= 1) R.lift = { at: r1(along), V: r1(V), ahead: r1(left), t: r1(t - tRoll) };
          if (R.lift) R.top = Math.max(R.top, agl);
          if (R.endAgl == null && left <= 0) { R.endAgl = r1(agl); R.endV = r1(V); tEnd = t; }
          const k = Math.floor(t - tRoll);
          if (k > lastP) { lastP = k; const th = sim.pitch ? sim.pitch() : null; R.prof.push([k, r1(along), r1(agl), r1(V), th == null ? null : r1(th * 57.3), ap.phase]); }
          if (tEnd != null && R.top >= 30 && t > tEnd + 15) throw STOP;
        }
        if (R.broke) throw STOP;
        if (ap.phase === 'STOPPED' || (ap.phase === 'TAXI' && R.roll)) throw STOP;
        R.verdicts = (ap.report && ap.report.verdicts || []).map(v => v.t + ' ' + v.code + ': ' + String(v.note).slice(0, 140));
      } });
  } catch (e) { if (e !== STOP) R.err = (e && e.message) || String(e); }
  return R;
}

for (const [name, mut, what] of [['cure', false, 'THE CURE'], ['runup', 'charge', "THE RUN-UP LAW ALONE (ap.slopeToMut 'charge')"], ['off', true, 'THE CURE OFF (ap.slopeToMut true)']]) {
  if (ONLY.length && !ONLY.includes(name)) continue;
  console.log('\n== T-RUEX from w15\'s stand, the wall past the downhill end, ' + what + (GAMEDAY ? ', THE GAME\'S DAY' : ', calm'));
  const R = flight(mut);
  const prof = R.prof; delete R.prof;
  console.log('  ' + JSON.stringify(R));
  console.log('  verdict: roll ' + (R.uphill ? 'UPHILL' : R.uphill === false ? 'DOWNHILL (proves nothing)' : 'none') +
    ' | lift-off ' + (R.lift ? R.lift.at + ' m in at ' + R.lift.V + ' m/s, ' + R.lift.ahead + ' m of strip ahead' : 'none') +
    ' | back on the wheels before 15 m: ' + R.back + ' | over the far end: ' + R.endAgl + ' m at ' + (R.endV == null ? '-' : R.endV + ' m/s') +
    ' | top ' + r1(R.top) + ' m | broke ' + R.broke + ', prop ' + R.prop + ' | last phase ' + R.phase + ' at ' + R.t + ' s');
  console.log('  profile (s from the roll, m along, m over the ground, m/s, pitch deg, phase):');
  for (let i = 0; i < prof.length; i += 6) console.log('    ' + prof.slice(i, i + 6).map(p => p.join(' ')).join(' | '));
}
console.log('\nW15UP FLY: done');
