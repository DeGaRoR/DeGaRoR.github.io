#!/usr/bin/env node
// GATE TURNPAD (b18 + b19, the user 26 Dec via A0: "the end of the 13/31 runway towards the North is not level; there is a dip
// before the roundish zone at the end. And these zones could be made really round too"; A0 26 Dec: "a plane rolling off must
// not tip"). HOME 13/31's two turning areas, m_turn_nw and m_turn_se, read from the shipped record and its world:
//   SHAPE   each pad is a circle: >= 32 points, its radii within 3 % of each other (the octagons were 8)
//   LEVEL   the ground the wheels roll on inside each pad is the height of its runway end, within 0.10 m (the north pad dipped
//           4.04 m below its end before)
//   FEATHER the pad's edge feathers into the ground no steeper than 20 % on any radial (the 80 m falloff: 15.9 % north, the
//           natural slope there; 18.0 % south, a bank rising into the hill)
//   ROLL    THE PLANE ROLLING OFF THE PAD: the user's Cub and the Cessna 172 put on each pad and taxied straight off it by hand
//           (about 5 m/s) along the five radials of its outer half, to 40 m past the edge over the feather - no tip (the bank
//           on its wheels under 10 deg), no yield, no break, no dent, no crash, no propeller strike. (The game's own departure
//           from HOME never goes onto a pad: it holds at the threshold and rolls from there - measured 27 Dec, both winds)
//
//   node tools/_turnpad_check.js [--verbose] [--selftest]  -> "GATE TURNPAD: PASS|FAIL"
//   --selftest: the same SHAPE and LEVEL rows on the record with its pads made the old octagons and their flattens taken
//   out (the before) - both must go red, or the gate cannot see what it guards
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname, ROOT = path.join(T, '..');
const VERBOSE = process.argv.includes('--verbose'), SELFTEST = process.argv.includes('--selftest');
const C = require(path.join(T, 'flight_core.js'));
for (const k of Object.keys(C)) if (!(k in global)) global[k] = C[k];
const PT = require(path.join(T, 'pilot_trace.js'));
const IN = require(path.join(T, 'island_node.js'));
const TR = require(path.join(T, '_tour_lib.js'));
const PG = C.PREMISES_GEN || global.PREMISES_GEN;
const FX = path.join(T, 'fixtures', 'island_jolene.json');
const PADS = ['m_turn_nw', 'm_turn_se'];
const r2 = v => Math.round(v * 100) / 100, r1 = v => Math.round(v * 10) / 10;
let nOk = 0, fails = 0;
const ok = (c, name, note) => { if (c) nOk++; else fails++; if (!c || VERBOSE) console.log('  ' + (c ? 'ok  ' : 'FAIL') + ' ' + name + (note ? '  (' + note + ')' : '')); return c; };

// the record's layers, whatever its wrapping (the fixture is { record } or the bare record)
const recOf = txt => { const j = JSON.parse(txt), rec = j.record || j; return { j, rec, L: rec.layers || (rec.premises && rec.premises.layers) }; };
const cen = p => p.reduce((s, q) => [s[0] + q[0] / p.length, s[1] + q[1] / p.length], [0, 0]);

// SHAPE, LEVEL, FEATHER on one record text; returns the pads (world centre, radius, end height) for ROLL
function statics(txt, tag) {
  const { rec, L } = recOf(txt);
  const W = IN.islandWorld('jolene', { premises: txt });
  const F = PG.frameOf(rec, W);
  const home = W.aerodromes.find(a => a.id === 'HOME');
  const rows = { shape: true, level: true, feather: true }, pads = [];
  for (const id of PADS) {
    const m = (L.material || []).find(q => q.id === id);
    if (!ok(!!(m && m.poly), tag + id + ': in the record')) { rows.shape = rows.level = false; continue; }
    const c = cen(m.poly), rad = m.poly.map(p => Math.hypot(p[0] - c[0], p[1] - c[1]));
    const rMin = Math.min(...rad), rMax = Math.max(...rad);
    rows.shape = ok(m.poly.length >= 32 && rMax / rMin <= 1.03, tag + id + ': a circle (>= 32 points, radii within 3 %)', m.poly.length + ' points, radius ' + r1(rMin) + '..' + r1(rMax) + ' m') && rows.shape;
    // its runway end: the nearer end of HOME's 13/31 (the aerodrome's own frame, world metres)
    const cw = F.toWorld(c[0], c[1]), ux = Math.cos(home.hdg), uz = Math.sin(home.hdg);
    const ends = [-1, 1].map(sg => [home.x + sg * ux * home.len / 2, home.z + sg * uz * home.len / 2]);
    const e = ends.reduce((b, q) => Math.hypot(q[0] - cw[0], q[1] - cw[1]) < Math.hypot(b[0] - cw[0], b[1] - cw[1]) ? q : b);
    const hE = W.terrainH(e[0], e[1]);
    let lo = Infinity, hi = -Infinity;
    for (let x = c[0] - rMax; x <= c[0] + rMax; x += 3) for (let z = c[1] - rMax; z <= c[1] + rMax; z += 3) {
      if (!PG.inPoly(m.poly, x, z)) continue;
      const w = F.toWorld(x, z), h = W.terrainH(w[0], w[1]) - hE; lo = Math.min(lo, h); hi = Math.max(hi, h);
    }
    rows.level = ok(lo >= -0.10 && hi <= 0.10, tag + id + ': level with its runway end (the wheels\' ground within 0.10 m)', 'end ' + r2(hE) + ' m, the pad ' + (lo >= 0 ? '+' : '') + r2(lo) + ' .. ' + (hi >= 0 ? '+' : '') + r2(hi) + ' m') && rows.level;
    // the feather: 36 radials, 2 m steps from the edge out 100 m, the steepest grade between steps
    let gMax = 0, gAt = null;
    for (let i = 0; i < 36; i++) {
      const a = i * Math.PI / 18, dx = Math.cos(a), dz = Math.sin(a);
      let prev = null;
      for (let d = rMin; d <= rMin + 100; d += 2) {
        const w = F.toWorld(c[0] + dx * d, c[1] + dz * d), h = W.terrainH(w[0], w[1]);
        if (prev !== null) { const g = Math.abs(h - prev) / 2; if (g > gMax) { gMax = g; gAt = Math.round(a * 180 / Math.PI) + ' deg, ' + Math.round(d - rMin) + ' m out'; } }
        prev = h;
      }
    }
    rows.feather = ok(gMax <= 0.20, tag + id + ': its edge feathers into the ground at 20 % or less', 'steepest ' + r1(gMax * 100) + ' % (' + gAt + ')') && rows.feather;
    pads.push({ id, x: cw[0], z: cw[1], r: rMin, hE });
  }
  return { W, home, pads, rows };
}

// ROLL: the aeroplane put on the pad 15 m inside its edge, nose out along one radial, taxied straight off it by hand (the
// throttle holding about 5 m/s, the brakes on past 7) to 40 m past the edge, over the feather; the bank on its wheels, the damage
function rollOff(W, pad, out, B, ang) {
  const def = B.def, sim = C.makeSim(def, W);
  if (B.cert && typeof sim.certStamp === 'function') sim.certStamp(B.cert);   // (the game stamps its certificate on every flight: WS-548)
  const a = Math.atan2(out[1], out[0]) + ang, ux = Math.cos(a), uz = Math.sin(a);
  const x0 = pad.x + ux * (pad.r - 15), z0 = pad.z + uz * (pad.r - 15), e0 = W.terrainH(x0, z0);
  sim.reset(0); C.placeAtAerodrome(sim, { hdg: a, spawn: [x0, z0], elev: e0, spawnElev: e0 });
  if (C.seatOnGround) C.seatOnGround(sim, (x, z) => W.terrainH(x, z), def.refs, { roll: true });
  const dt = 1 / 60;
  for (let f = 0; f < 90; f++) sim.step(dt);
  const D0 = sim.damage ? JSON.parse(JSON.stringify(sim.damage())) : {};
  let bankMax = 0, bankAt = null, reach = -Infinity, bad = false, t = 0;
  for (let f = 0; f < 60 / dt; f++) {
    const v = sim.cgVel(), V = Math.hypot(v[0], v[2]);
    sim.ctl.thr = V < 4 ? 0.8 : V < 5.5 ? 0.35 : 0; sim.ctl.brake = V > 7 ? 0.6 : 0;
    sim.step(dt); t += dt;
    if (sim.stats && sim.stats().bad) { bad = true; break; }
    const cg = sim.cgPos(); if (!isFinite(cg[0])) { bad = true; break; }
    const d = Math.hypot(cg[0] - pad.x, cg[2] - pad.z) - pad.r; reach = Math.max(reach, d);
    if (!sim.wheelsOnGround || sim.wheelsOnGround() > 0) {
      const bank = Math.abs(Math.asin(Math.max(-1, Math.min(1, sim.axes()[2][1])))) * 180 / Math.PI;
      if (bank > bankMax) { bankMax = bank; bankAt = Math.round(d) + ' m past the edge'; }
    }
    if (d >= 40) break;
  }
  const D = sim.damage ? sim.damage() : {}, hurt = [];
  if ((D.yields || 0) > (D0.yields || 0)) hurt.push(D.yields + ' yields');
  if ((D.breaks || 0) > (D0.breaks || 0)) hurt.push(D.breaks + ' breaks');
  if (D.dented && !D0.dented) hurt.push('dented');
  if (D.crashed && !D0.crashed) hurt.push('crashed' + (D.reason ? ' (' + D.reason + ')' : ''));
  if (D.propStrike && !D0.propStrike) hurt.push('propeller strike' + (D.propAt ? ' (' + D.propAt.what + ')' : ''));
  return { deg: Math.round(ang * 180 / Math.PI), reach, bankMax, bankAt, bad, hurt, t };
}

if (SELFTEST) {
  // THE BEFORE: the pads as octagons round the same centres, the two t_turn_* flattens out of the terrain layer
  const j = JSON.parse(fs.readFileSync(FX, 'utf8')), rec = j.record || j, L = rec.layers || rec.premises.layers;
  for (const id of PADS) { const m = L.material.find(q => q.id === id), c = cen(m.poly); m.poly = Array.from({ length: 8 }, (_, i) => [+(c[0] + 55 * Math.cos(i * Math.PI / 4)).toFixed(2), +(c[1] + 55 * Math.sin(i * Math.PI / 4)).toFixed(2)]); }
  const tl = L.terrain || (rec.layers.terrain), n0 = tl.length;
  const kept = tl.filter(q => !/^t_turn_(nw|se)$/.test(q.id)); tl.length = 0; tl.push(...kept);
  console.log('  selftest: the pads made octagons, ' + (n0 - tl.length) + ' flattens taken out');
  const f0 = fails, nOk0 = nOk;
  const S = statics(JSON.stringify(j), 'BEFORE ');
  const red = !S.rows.shape && !S.rows.level;
  fails = f0; nOk = nOk0;   // the before's rows are expected red: only the verdict below counts
  ok(red, 'SELFTEST the before (octagons, no flatten) goes red on SHAPE and LEVEL', 'shape ' + (S.rows.shape ? 'green' : 'red') + ', level ' + (S.rows.level ? 'green' : 'red'));
}

const S = statics(fs.readFileSync(FX, 'utf8'), '');
if (S.pads.length === 2) {
  // the two validated builds as the game makes them (the load door's spec, damage on) with their certificates (tools/_cert.js, disk-cached)
  const CT = require(path.join(T, '_cert.js'));
  const BUILT = [TR.BUILDS.cub, TR.BUILDS.c172].map(b => { const def = TR.defOf(C, PT, b.key); return { name: b.name, def, cert: CT.attachCert(C, def) }; });
  // the five radials of the pad's outer half (straight out along the runway, 45 and 90 deg either side): off the pad, never onto the runway
  for (const p of S.pads) {
    const ol = Math.hypot(p.x - S.home.x, p.z - S.home.z), out = [(p.x - S.home.x) / ol, (p.z - S.home.z) / ol];
    for (const b of BUILT) {
      const R = [-90, -45, 0, 45, 90].map(dg => rollOff(S.W, p, out, b, dg * Math.PI / 180));
      const tag = 'ROLL ' + b.name + ' off ' + p.id + ': ';
      const fmt = f => R.map(r => (r.deg >= 0 ? '+' : '') + r.deg + ' ' + f(r)).join(', ');
      ok(R.every(r => !r.bad && r.reach >= 40), tag + 'rolls off on its wheels to 40 m past the edge, every radial', fmt(r => r.bad ? 'the solver went bad' : r1(r.reach) + ' m in ' + r1(r.t) + ' s'));
      ok(R.every(r => r.bankMax < 10), tag + 'no tip: the bank on its wheels under 10 deg', fmt(r => r1(r.bankMax) + ' deg' + (r.bankAt ? ' (' + r.bankAt + ')' : '')));
      ok(R.every(r => !r.hurt.length), tag + 'whole: no yield, break, dent, crash or propeller strike', fmt(r => r.hurt.join(' + ') || 'none'));
    }
  }
}

console.log('  ' + nOk + ' ok, ' + fails + ' failed');
console.log('GATE TURNPAD: ' + (fails ? 'FAIL (' + fails + ' of ' + (nOk + fails) + ')' : 'PASS'));   // (the runner reads the PASS line bare)
process.exit(fails ? 1 : 0);
