#!/usr/bin/env node
// GATE WATERSKIM (WATER-SKIM, SEAPLANES 2-3 Dec; the user via A0: "a water crash settles too fast, the plane should be
// given time to sink. Wheel contact with the water instantly crashes the plane, therefore not enabling skimming the water
// with the tyres. I believe it's somehow missing physics") - THE TYRES SKIM, A DEEP DIG FLIPS, A SEALED CABIN FLOATS.
//
//   node tools/_waterskim_check.js [--core <flight_core.js>] [--json <file>]   -> "GATE WATERSKIM: PASS|FAIL"
//
// The wet body's tyre was a bluff plate (Cd 1.0 on the immersed chord x the width): its drag grew with the chord,
// sqrt(2 R d), so a 3 cm touch already took kilonewtons below the CG - every tyre touch a nose-over. 32_hydro.js
// hydroTyreForce now integrates the floats' Newtonian pressure over the tyre's immersed arc (lift and drag by the arc's
// angle): a shallow touch planes, a deep one ploughs. The crash is the damage layer's verdict, never the contact's.
// Entries on the SEA lane (tools/ditch_osc.js's: the build set over the water by its lowest node, the velocity along its
// heading), the attitude turned about the CG to the row's pitch, the damage layer ON (def.params.damage):
//   K-skim  the stock Cub level at 50 kt (25.7 m/s), nose 4 deg up, the mains' tyres 3 cm into the water, full power,
//           3 s: it SURVIVES - no crash verdict, no flip (pitch within +-45 deg, upright), the CG no lower than 0.5 m
//           under where it started
//   K-dig   the same Cub at 60 kt (30.9 m/s), the mains 25 cm deep (past the tyre's axle), 4 s: it NOSES OVER or the
//           damage layer calls the crash (pitch past -45 deg, or inverted, or the verdict)
//   K-sink  the metal Cessna (the sealed alloy cabin, WB_MAT alloy) ditched at 22 m/s sinking 1 m/s, throttle closed,
//           90 s: the CG is not a metre under the water before 30 s (the time to sink > 30 s)
// Printed beside: each row's peak tyre drag (the wet body's out.wetDrag) and the time the crash verdict came.
'use strict';
const fs = require('fs'), path = require('path');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : d; };
const ROOT = path.join(__dirname, '..');
const C = require(path.resolve(opt('core', path.join(__dirname, 'flight_core.js'))));
const D = 180 / Math.PI;
const BUILDS = { cub: 'builds/cub_2026-09-20_corrected.json', metal: 'builds/cessna172r_2026-11-08.json' };
const specOf = b => { const j = JSON.parse(fs.readFileSync(path.join(ROOT, BUILDS[b]), 'utf8'));
  const s = JSON.parse(JSON.stringify(j.spec || j)); return C.genMigrateSpec ? C.genMigrateSpec(s) : s; };
const pitchOf = sim => { const [x] = sim.axes(); return Math.asin(Math.max(-1, Math.min(1, -x[1]))) * D; };
const upright = sim => sim.axes()[1][1] > 0;

// o: { b, V, sink, pitch (deg) | null, depth (m: the lowest node under the water, + down) | gap (m over), thr, secs, wheelsLow }
function run(o) {
  const world = C.makeWorld(), sea = world.aerodromes.find(a => a.id === 'SEA');
  const def = C.buildGen(specOf(o.b));
  def.params.damage = true;
  const sim = C.makeSim(def, world);
  sim.reset(0); C.placeAtAerodrome(sim, sea);
  const n = def.nodes.length, p = sim.p, v = sim.v;
  // the attitude: turned about the CG round the span axis to the row's pitch
  if (o.pitch != null) {
    const c = sim.cgPos(), [, , zR] = sim.axes(), a = (pitchOf(sim) - o.pitch) / D;   // + nose down to reach the target
    const k = zR, ca = Math.cos(a), sa = Math.sin(a);
    for (let i = 0; i < n; i++) {
      const x = p[i * 3] - c[0], y = p[i * 3 + 1] - c[1], z = p[i * 3 + 2] - c[2];
      const kd = k[0] * x + k[1] * y + k[2] * z, cx = k[1] * z - k[2] * y, cy = k[2] * x - k[0] * z, cz = k[0] * y - k[1] * x;
      p[i * 3] = c[0] + x * ca + cx * sa + k[0] * kd * (1 - ca);
      p[i * 3 + 1] = c[1] + y * ca + cy * sa + k[1] * kd * (1 - ca);
      p[i * 3 + 2] = c[2] + z * ca + cz * sa + k[2] * kd * (1 - ca);
    }
    // the turn's sign: it must land on the target (else the other way)
    if (Math.abs(pitchOf(sim) - o.pitch) > 0.5) {
      for (let i = 0; i < n; i++) {   // undo twice the turn's other way: rotate by -2a
        const x = p[i * 3] - c[0], y = p[i * 3 + 1] - c[1], z = p[i * 3 + 2] - c[2], b = -2 * a, cb = Math.cos(b), sb = Math.sin(b);
        const kd = k[0] * x + k[1] * y + k[2] * z, cx = k[1] * z - k[2] * y, cy = k[2] * x - k[0] * z, cz = k[0] * y - k[1] * x;
        p[i * 3] = c[0] + x * cb + cx * sb + k[0] * kd * (1 - cb);
        p[i * 3 + 1] = c[1] + y * cb + cy * sb + k[1] * kd * (1 - cb);
        p[i * 3 + 2] = c[2] + z * cb + cz * sb + k[2] * kd * (1 - cb);
      }
    }
  }
  const [xA] = sim.axes(), c0 = sim.cgPos(), wh = world.waterH(c0[0], c0[2]);
  let yMin = Infinity; for (let i = 0; i < n; i++) yMin = Math.min(yMin, p[i * 3 + 1] - (def.nodes[i].r || 0));
  const lift = o.depth != null ? wh - o.depth - yMin : wh + (o.gap != null ? o.gap : 0.3) - yMin, hl = Math.hypot(xA[0], xA[2]);
  for (let i = 0; i < n; i++) { p[i * 3 + 1] += lift; v[i * 3] = -o.V * xA[0] / hl; v[i * 3 + 1] = -(o.sink || 0); v[i * 3 + 2] = -o.V * xA[2] / hl; }
  sim.ctl.thr = o.thr || 0;
  const dt = 1 / 60, N = Math.round(o.secs / dt), cg0 = sim.cgPos()[1];
  const R = { pitch0: pitchOf(sim), crashAt: null, under: null, minPitch: Infinity, maxPitch: -Infinity, inverted: false, dragPk: 0, dropMax: 0, finite: true, reason: null };
  for (let s = 0; s < N; s++) {
    sim.step(dt);
    const t = (s + 1) * dt, c = sim.cgPos();
    if (!Number.isFinite(c[1])) { R.finite = false; break; }
    const pt = pitchOf(sim);
    R.minPitch = Math.min(R.minPitch, pt); R.maxPitch = Math.max(R.maxPitch, pt);
    if (!upright(sim)) R.inverted = true;
    R.dragPk = Math.max(R.dragPk, sim.out.wetDrag || 0);
    R.dropMax = Math.max(R.dropMax, cg0 - c[1]);
    const Dm = sim.damage && sim.damage();
    if (Dm && Dm.crashed && R.crashAt == null) { R.crashAt = t; R.reason = Dm.reason || null; }
    if (R.under == null && c[1] < world.waterH(c[0], c[2], sim.t) - 1.0) { R.under = t; if (o.stopUnder) break; }
  }
  R.end = { pitch: pitchOf(sim), upright: upright(sim) };
  return R;
}

let fails = 0;
const v = (ok, line) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + line); };
const f1 = x => (typeof x === 'number' && isFinite(x)) ? x.toFixed(1) : String(x);
const out = {};
console.log('core ' + opt('core', 'tools/flight_core.js'));

const sk = out.skim = run({ b: 'cub', V: 25.7, pitch: 4, depth: 0.03, thr: 1, secs: 3 });
v(sk.finite && sk.crashAt == null && !sk.inverted && sk.minPitch > -45 && sk.maxPitch < 45 && sk.dropMax < 0.5,
  'K-skim: the Cub at 50 kt, the tyres 3 cm in, 3 s - ' + (sk.crashAt != null ? 'CRASHED at ' + f1(sk.crashAt) + ' s (' + sk.reason + ')' : 'no crash') +
  ', pitch ' + f1(sk.minPitch) + '..' + f1(sk.maxPitch) + ' deg' + (sk.inverted ? ', INVERTED' : '') + ', the CG dropped at most ' + f1(sk.dropMax) + ' m; the peak water drag ' + Math.round(sk.dragPk) + ' N');

const dg = out.dig = run({ b: 'cub', V: 30.9, pitch: 4, depth: 0.25, thr: 1, secs: 4 });
v(dg.finite && (dg.crashAt != null || dg.inverted || dg.minPitch < -45),
  'K-dig: the Cub at 60 kt, the mains 25 cm deep, 4 s - ' + (dg.crashAt != null ? 'crash verdict at ' + f1(dg.crashAt) + ' s (' + dg.reason + ')' : 'no verdict') +
  ', pitch down to ' + f1(dg.minPitch) + ' deg' + (dg.inverted ? ', inverted' : '') + '; the peak water drag ' + Math.round(dg.dragPk) + ' N');

const sn = out.sink = run({ b: 'metal', V: 22, sink: 1, gap: 0.3, thr: 0, secs: 90, stopUnder: true });
v(sn.finite && (sn.under == null || sn.under > 30),
  'K-sink: the metal Cessna (sealed alloy cabin) ditched at 22 m/s - ' + (sn.under == null ? 'still afloat at 90 s' : 'a metre under at ' + f1(sn.under) + ' s') + ' (> 30 s)' +
  (sn.crashAt != null ? '; crash verdict at ' + f1(sn.crashAt) + ' s' : ''));

if (opt('json', null)) fs.writeFileSync(opt('json'), JSON.stringify(out, null, 1));
console.log('GATE WATERSKIM: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);
