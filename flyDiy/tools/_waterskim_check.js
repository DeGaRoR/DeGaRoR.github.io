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
//   K-skim  the stock Cub at 50 kt (25.7 m/s), nose 5 deg up, the tyres 3 cm in SINKING 1 m/s, full power, 4 s: it
//           stays upright (pitch within +-45 deg) - master flipped it (41 kN)
//   K-skim2 the Cub at 40 kt (20 m/s), the tyres 8 cm in, level, full power, 4 s: upright - master flipped it (22 kN)
//   K-dig   the Cub at 40 kt, the mains 15 cm deep sinking 1 m/s, full power, 4 s: it NOSES OVER (or the verdict)
//   K-ditch the Cub at 50 kt wheels down, POWER OFF, the tyres 3 cm in sinking 0.5 m/s, 4 s: it noses over (a
//           wheels-down alighting does; master and this law both)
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

// (the entries measured 3 Dec on master ec3d6db38 and on this core - the Cub, nose 5 deg up, damage on, 36 entries: master
// flipped 15 of 18 entries under power, this law 4 of 18; power off, both flip all 18 - a wheels-down alighting noses over)
const sk = out.skim = run({ b: 'cub', V: 25.7, pitch: 5, depth: 0.03, sink: 1, thr: 1, secs: 4 });
v(sk.finite && !sk.inverted && sk.minPitch > -45 && sk.maxPitch < 45,
  "K-skim: the Cub at 50 kt, the tyres 3 cm in sinking 1 m/s, full power, 4 s - " + (sk.inverted ? "INVERTED" : "upright") +
  ", pitch " + f1(sk.minPitch) + ".." + f1(sk.maxPitch) + " deg; the peak water drag " + Math.round(sk.dragPk) + " N (master: inverted, 41 kN)");
const s2 = out.skim2 = run({ b: 'cub', V: 20, pitch: 5, depth: 0.08, sink: 0, thr: 1, secs: 4 });
v(s2.finite && !s2.inverted && s2.minPitch > -45 && s2.maxPitch < 45,
  "K-skim2: the Cub at 40 kt, the tyres 8 cm in, level, full power, 4 s - " + (s2.inverted ? "INVERTED" : "upright") +
  ", pitch " + f1(s2.minPitch) + ".." + f1(s2.maxPitch) + " deg; the peak water drag " + Math.round(s2.dragPk) + " N (master: inverted, 22 kN)");
const dg = out.dig = run({ b: 'cub', V: 20, pitch: 5, depth: 0.15, sink: 1, thr: 1, secs: 4 });
v(dg.finite && (dg.crashAt != null || dg.inverted || dg.minPitch < -45),
  "K-dig: the Cub at 40 kt, the mains 15 cm deep sinking 1 m/s, full power, 4 s - " + (dg.crashAt != null ? "crash verdict at " + f1(dg.crashAt) + " s (" + dg.reason + "), " : "") +
  "pitch down to " + f1(dg.minPitch) + " deg" + (dg.inverted ? ", inverted" : "") + "; the peak water drag " + Math.round(dg.dragPk) + " N (it noses over)");
const dc = out.ditch = run({ b: 'cub', V: 25.7, pitch: 5, depth: 0.03, sink: 0.5, thr: 0, secs: 4 });
v(dc.finite && (dc.crashAt != null || dc.inverted || dc.minPitch < -45),
  "K-ditch: the Cub at 50 kt, wheels down, power off, the tyres 3 cm in sinking 0.5 m/s, 4 s - pitch down to " + f1(dc.minPitch) + " deg" + (dc.inverted ? ", inverted" : "") +
  " (a wheels-down alighting noses over)");

const sn = out.sink = run({ b: 'metal', V: 22, sink: 1, gap: 0.3, thr: 0, secs: 90, stopUnder: true });
v(sn.finite && (sn.under == null || sn.under > 30),
  'K-sink: the metal Cessna (sealed alloy cabin) ditched at 22 m/s - ' + (sn.under == null ? 'still afloat at 90 s' : 'a metre under at ' + f1(sn.under) + ' s') + ' (> 30 s)' +
  (sn.crashAt != null ? '; crash verdict at ' + f1(sn.crashAt) + ' s' : ''));

if (opt('json', null)) fs.writeFileSync(opt('json'), JSON.stringify(out, null, 1));
console.log('GATE WATERSKIM: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);
