#!/usr/bin/env node
// GATE SLOPETO (W15-TO, 27 Dec) - THE TAKE-OFF OFF A SLOPED SHORT STRIP, the game's own flight (the page's skip to the
// line-up, the expert autopilot from there, damage on, calm air). The player's Cessna 172R (T-RUEX, list:50) from their home
// Plateau Wild Strip (w15, 3.5 % over 746 m) took the nearest end, uphill, lifted off at 27 m/s and ran on level in ground
// effect to Vx at a FIXED height (the lift-off point's + 2 m): the ground came up under it, it never rose over 2.2 m and left
// the end at 34.3 m/s on its wheels, the gear broken 30 m past it - live master the same. The cure (43_pilot W15-TO): the
// run-up's height follows the ground ahead, and the end choice charges a take-off the slope makes longer than the strip
// (25_airfield siteScoreDirections + 43_pilot toNeedOf).
//
// THE CASES: w15 with T-RUEX and with the heaviest listed taildragger (read from the plane list at run time: the gear the
// load door gives, the mass buildGen gives - no file named here), and the same two from the SHORTEST land strips of the
// world (3, the water and the meadows aside).
// W15-TO 3 (A0 27 Dec: "the gate must force the uphill roll (the end the page chose, x 544 -> 1378), otherwise it proves
// nothing"): node takes w15's downhill end on its own, so the old fixed run-up height never showed. 'w15 UP' is the same strip
// with the page's reason put back AS THE COOKED SET: a wall of 'settle' solids past the downhill end (the page's drawn
// forest stood in that climb-out cone; W15-PRESET's planner reads only the cooked set, so the wall is tagged 'settle'), so
// the pilot's own end choice takes the uphill roll - checked (u: the roll IS uphill, or the case proves nothing).
// WHAT IT ASSERTS, per case:
//   a  OFF CLEANLY: airborne, and once off the wheels for 1 s never back on them before 15 m up (no bounce, no hop) -
//      or A CLEAN REFUSAL: the pilot said why ('rejected-takeoff' / 'takeoff-declined'), stopped ON the strip (short of its
//      far end), and only where its own sheet says no end fits (the end it chose carries the 'take-off needs' charge, or on a
//      strip graded under 1 % - where that charge is not weighed - 0.85 of the sheet's take-off run is longer than the
//      strip); said on its own line. The player's T-RUEX at w15 (both cases) must take off and climb to 15 m (a2)
//   b  CLEAR OF THE END: at the strip's far end (the way it rolled) at least 2.5 m over the ground, or stopped short of it
//   c  WHOLE: no structural failure, no propeller strike
// Plus, w15 only: d  THE END IT CHOSE is one whose take-off fits (the why it said carries no 'take-off needs')
//
//   node tools/_slopeto_check.js            -> "GATE SLOPETO: PASS|FAIL"
//   node tools/_slopeto_check.js --show     -> every case's numbers
//   node tools/_slopeto_check.js --selftest -> the cure off (ap.slopeToMut: the old fixed height, no charge): w15's
//                                              T-RUEX row must go red
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname;
const PT = require(path.join(T, 'pilot_trace.js'));
PT.loadPanel();
const C = require(process.env.PILOT_CORE ? path.resolve(process.env.PILOT_CORE) : path.join(T, 'flight_core.js'));
const IN = require(path.join(T, 'island_node.js'));
const TR = require(path.join(T, '_tour_lib.js'));
const SHD = require(path.join(T, '_shard.js'));
const LB = require(path.join(T, '_load_build.js'));
const SHOW = process.argv.includes('--show'), SELF = process.argv.includes('--selftest');
const ROOT = path.join(T, '..');
const r1 = v => Math.round(v * 10) / 10;
let bad = 0;
const rows = [];
const check = (ok, what, detail) => {
  if (!ok) bad++;
  rows.push({ ok, what });
  if (!ok || SHOW) console.log((ok ? '  ok   ' : '  FAIL ') + what + (detail ? '  (' + detail + ')' : ''));
  return ok;
};

const W = TR.tourWorld(C, IN, fs).W;
const AD = id => W.aerodromes.find(a => a.id === id);
const RUEX = path.join(ROOT, 'builds', 'cessna172r_2026-11-08.json');

// THE HEAVIEST LISTED TAILDRAGGER: every listed file the load door reads to a land taildragger, weighed by buildGen
function heaviestTail() {
  const L = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds', 'lists', 'plane_lists.json'), 'utf8'));
  let best = null;
  for (const p of L.planes || []) {
    if (!p.file) continue;
    const f = path.join(ROOT, p.file);
    if (!fs.existsSync(f)) continue;
    let spec;
    try { spec = LB.gameSpec(JSON.parse(fs.readFileSync(f, 'utf8'))); } catch (e) { continue; }
    const g = spec && spec.gear;
    if (!g || g.type === 'tricycle' || g.floats || g.hull || g.ski) continue;
    let m = 0;
    try { const d = C.buildGen(C.genMigrateSpec ? C.genMigrateSpec(JSON.parse(JSON.stringify(spec))) : spec); m = d.nodes.reduce((a, n) => a + n.m, 0); } catch (e) { continue; }
    if (!best || m > best.m) best = { file: f, name: p.name + (p.reg ? ' ' + p.reg : '') + ' (list:' + p.n + ')', m };
  }
  return best;
}

// one departure from the line-up: the AP's own end, flown until 15 m up, stopped, broken or 150 s
// THE PAGE'S REASON AS THE COOKED SET (w15 UP): 40 m 'settle' boxes 100-600 m past the end the roll would run TOWARD
// (u: the downhill way), the corridor and 80 m either side - the climb-out cone of that way cannot be flown, so the
// pilot's own end choice takes the other. -> the ids added (removed after the flight)
function wallPast(a, u) {
  const OB = C.OBSTACLES, sh = OB.box(12, 12, 40, 1.0), ids = [];
  const ex = a.x + u[0] * a.len / 2, ez = a.z + u[1] * a.len / 2, vx = -u[1], vz = u[0];
  for (let s = 100; s <= 600; s += 25) for (let c = -80; c <= 80; c += 16) {
    const x = ex + u[0] * s + vx * c, z = ez + u[1] * s + vz * c;
    ids.push(W.obstacles.add({ x, z, yaw: 0, y0: W.terrainH(x, z), shape: sh, tag: 'settle' }));
  }
  return ids;
}
// the strip's downhill way (unit vector along it, pointing down)
function downhillOf(a) {
  const cx = Math.cos(a.hdg), cz = Math.sin(a.hdg);
  const hP = W.terrainH(a.x + cx * a.len / 2, a.z + cz * a.len / 2), hM = W.terrainH(a.x - cx * a.len / 2, a.z - cz * a.len / 2);
  return { u: hP < hM ? [cx, cz] : [-cx, -cz], grade: Math.abs(hP - hM) / a.len };
}

function fly(def, a, up) {
  const wall = up ? wallPast(a, downhillOf(a).u) : [];
  try { return fly0(def, a); } finally { for (const id of wall) W.obstacles.remove(id); }
}
function fly0(def, a) {
  const H = TR.gameHost(C, W, def, a, a, { lineup: true }), sim = H.sim;
  H.queueCmd({ cmd: 'start' });
  const R = { dir: null, why: null, roll: null, lift: null, back: false, endAgl: null, stopped: false, top: 0, broke: false, prop: false, phase: null,
              said: null, toRun: null, uphill: null, stopLeft: null };
  const sh = H.ap && H.ap.sheet; if (sh && sh.TORun > 0) R.toRun = Math.round(sh.TORun);
  let offT = 0, s0 = null, ux = 0, uz = 0;
  for (let k = 0; k < 150 * 60; k++) {
    H.step();
    const ap = H.ap, cg = sim.cgPos(), onG = sim.wheelsOnGround();
    R.phase = ap.phase;
    if (R.why == null && ap.dirWhy != null) R.why = ap.dirWhy;
    if (!R.roll && ap.phase === 'ROLL') {
      R.roll = [r1(cg[0]), r1(cg[2])];
      const tD = ap.takeoffDir || null;
      if (tD) { ux = tD[0]; uz = tD[1]; } else { const v = sim.cgVel(); const l = Math.hypot(v[0], v[2]) || 1; ux = v[0] / l; uz = v[2] / l; }
      // the far end the way it rolls: the strip's end whose direction from its centre agrees with the roll
      const cx = Math.cos(a.hdg), cz = Math.sin(a.hdg), sg = (cx * ux + cz * uz) >= 0 ? 1 : -1;
      R.end = [a.x + cx * sg * a.len / 2, a.z + cz * sg * a.len / 2];
      R.dir = sg > 0 ? '+hdg' : '-hdg';
      R.uphill = W.terrainH(R.end[0], R.end[1]) > W.terrainH(cg[0], cg[2]);
      s0 = (R.end[0] - cg[0]) * ux + (R.end[1] - cg[2]) * uz;
    }
    const agl = cg[1] - W.terrainH(cg[0], cg[2]);
    if (R.roll) {
      if (onG === 0) offT += 1 / 60; else if (R.lift && R.top < 15 && offT >= 1) R.back = true;
      if (onG > 0) offT = 0;
      if (!R.lift && offT >= 1) R.lift = { x: r1(cg[0]), z: r1(cg[2]), V: r1(Math.hypot(...sim.cgVel())), ahead: r1((R.end[0] - cg[0]) * ux + (R.end[1] - cg[2]) * uz) };
      if (R.lift) R.top = Math.max(R.top, agl);
      const left = (R.end[0] - cg[0]) * ux + (R.end[1] - cg[2]) * uz;
      if (R.endAgl == null && left <= 0) R.endAgl = r1(agl);
    }
    const dmg = sim.damage ? sim.damage() : null;   // (the solver's DMG record: the structural verdict and the propeller strike)
    if (dmg) { const st = dmg.structural; if (st && st.broken > 0) R.broke = true; if (dmg.propStrike) R.prop = true; }
    // (A0 27 Dec, w16: a TAXI before the roll is the way onto the strip - a backtrack, a line-up - never a stop; STOPPED is)
    if (ap.phase === 'STOPPED' || (ap.phase === 'TAXI' && R.roll)) {
      R.stopped = !R.lift;
      if (R.end) R.stopLeft = r1((R.end[0] - cg[0]) * ux + (R.end[1] - cg[2]) * uz);
      break;
    }
    if (R.lift && R.top >= 15 && R.endAgl != null) break;
    if (R.broke) break;
  }
  R.ran = s0;
  const V = (H.ap.report && H.ap.report.verdicts) || [];
  for (const v of V) if (/^(rejected-takeoff|takeoff-declined|strip-too-short)$/.test(v.code)) R.said = v.code + ': ' + v.note;
  return R;
}

function judge(tag, R, a, w15, mustGo) {
  const off = !!R.lift && !R.back;
  // (A0 27 Dec: "rejected" may hide a plane that never leaves - it counts only where no end fits by the pilot's own sheet: the end it
  //  chose, the best it scored, carries the 'take-off needs' charge, or - on a strip graded under 1 %, where siteScoreDirections
  //  weighs no such charge - 0.85 of the sheet's run (the go / no-go's) is longer than the strip. Said by the pilot, stopped on the
  //  strip. The player's T-RUEX at w15 must GO: mustGo)
  const charged = !!(R.why && /take-off needs/.test(R.why));
  const level = downhillOf(a).grade <= 0.01, sheetLong = level && R.toRun != null && 0.85 * R.toRun > a.len;
  const noneFits = charged || sheetLong;
  const onStrip = R.endAgl == null && (R.stopLeft == null || R.stopLeft >= 0);
  const rejected = !R.lift && R.stopped && !!R.said && onStrip && noneFits && !mustGo;
  if (!R.lift && (R.stopped || R.said)) console.log('  ' + tag + ': no take-off - ' + (R.said || 'nothing said') + ' | ' +
    (noneFits ? 'no end fits by the sheet (' + (charged ? R.why : '0.85 x ' + R.toRun + ' m of run > ' + Math.round(a.len) + ' m of level strip') + ')' : 'though the end it chose fits by the sheet (why ' + JSON.stringify(R.why) + ', sheet run ' + R.toRun + ' m)') +
    (onStrip ? '' : ' | NOT stopped on the strip (' + R.stopLeft + ' m to the end)'));
  check(off || rejected, tag + ' a: ' + (mustGo ? 'took off and climbed out cleanly (no bounce before 15 m)' : 'off cleanly (no bounce before 15 m), or rejected on the ground where no end fits'),
    'lift-off ' + JSON.stringify(R.lift) + ', back on the wheels ' + R.back + ', top ' + r1(R.top) + ' m, last phase ' + R.phase + ', said ' + JSON.stringify(R.said) + ', why ' + JSON.stringify(R.why));
  if (mustGo) check(R.top >= 15, tag + ' a2: climbed to 15 m from the end it chose', 'top ' + r1(R.top) + ' m');
  check(rejected || (R.endAgl != null && R.endAgl >= 2.5), tag + ' b: at least 2.5 m over the ground at the far end, or a clean refusal stopped short of it',
    'over the end ' + R.endAgl + ' m (' + R.dir + ', the roll from ' + JSON.stringify(R.roll) + ')');
  check(!R.broke && !R.prop, tag + ' c: whole (no structural failure, no propeller strike)', 'broke ' + R.broke + ', prop ' + R.prop);
  if (w15 === 'natural') check(!charged, tag + ' d: the end it chose fits its take-off', 'why ' + JSON.stringify(R.why));
  if (w15 === 'up') check(R.uphill === true, tag + ' u: the roll IS uphill (the wall turned the pilot\'s own choice round; else the case proves nothing)', 'roll ' + R.dir + ' from ' + JSON.stringify(R.roll) + ', why ' + JSON.stringify(R.why));
}

let selfR = null;
const tail = heaviestTail();
if (SHD.first) console.log('SLOPETO: T-RUEX (list:50) and the heaviest listed taildragger: ' + (tail ? tail.name + ', ' + Math.round(tail.m) + ' kg' : 'NONE'));
if (!tail) { console.log('GATE SLOPETO: FAIL (no listed land taildragger)'); process.exit(1); }
const planes = [['T-RUEX', RUEX], ['tail', tail.file]];
const land = W.aerodromes.filter(a => a.len > 0 && a.surface !== 4 && !a.water && a.kind !== 'water' && a.kind !== 'meadow' && a.id !== 'w15')
  .sort((p, q) => p.len - q.len).slice(0, 3);
const fields = [{ a: AD('w15'), up: false }, { a: AD('w15'), up: true }].concat(land.map(a => ({ a, up: false }))).filter(F => F.a);
if (SHD.first) console.log('  fields: ' + fields.map(F => F.a.id + (F.up ? ' UP' : '') + ' ' + Math.round(F.a.len) + ' m').join(', '));

const defs = {};
for (const [k, f] of planes) {
  const d = TR.defOf(C, PT, f);
  if (SELF) d.params.ap = Object.assign({}, d.params.ap, { slopeToMut: true });
  defs[k] = d;
}
for (const F of fields) for (const [k] of planes) {
  const a = F.a, w15 = a.id === 'w15';
  if (!SELF && !SHD.take()) continue;
  // the selftest flies the uphill T-RUEX only: the old fixed run-up height must go red where the page saw it
  if (SELF && !(w15 && F.up && k === 'T-RUEX')) continue;
  const R = fly(defs[k], a, F.up);
  const tag = k + ' @ ' + a.id + (F.up ? ' UP' : '') + ' (' + Math.round(a.len) + ' m)';
  if (SHOW || SELF) console.log('  ' + tag + ': ' + JSON.stringify(R));
  if (SELF) { selfR = R; judge(tag, R, a, 'up', true); continue; }
  judge(tag, R, a, w15 ? (F.up ? 'up' : 'natural') : null, w15 && k === 'T-RUEX');
}

if (SELF) {
  // the cure off, w15 UP's T-RUEX must fail (a, a2, b or c) - and the roll must still be uphill (u), or the red is the wrong end's
  const red = bad > 0 && !!selfR && selfR.uphill === true;
  if (selfR && selfR.uphill !== true) console.log('  (selftest: the roll was not uphill - the wall did not turn it; the red below proves nothing)');
  console.log('GATE SLOPETO: ' + (red ? 'PASS (selftest: the old fixed height goes red at w15)' : 'FAIL (selftest: the cure off still passes - the gate cannot see it)'));
  process.exit(red ? 0 : 1);
}
console.log('GATE SLOPETO: ' + (bad ? 'FAIL (' + bad + ')' : 'PASS') + SHD.tag);
process.exit(bad ? 1 : 0);
