#!/usr/bin/env node
// AEROGROUND DELTA (EXPERIMENT, Perf Lead + A0 23 Dec): what the narrowed AEROSTEP-GROUND trigger changes on HARD ground, card
// by card. Each card flies the Lab's test flight twice from HOME's stand on the test field (paved strip; the worker's own host,
// the pilot taxiing, holding, lining up and rolling): FLYDIY_AEROGROUND 'all' (today: the air every substep on any ground) and the
// experiment (AERO_K on paved / gravel / rock). Printed per card, A = today, B = the experiment:
//   step ms (median, ground frames), the phases' first times (HOLD, LINEUP, ROLL, LIFTOFF), the lift-off point along the strip,
//   the taxi's path against today's (the largest distance of B's CG track from A's polyline, over the taxi), at matched times over
//   the first `--cmp` seconds of the taxi: the largest |d heading| (deg), |d ground speed| (m/s), and the mains' / tail or nose
//   wheel's normal load (frame mean, % of the weight) - the largest difference and each side's mean
//   node tools/perf/aeroground_delta.js [--cards cub,jodel,metal,dc3,...] [--secs 150] [--cmp 30] [--core <flight_core.js>] [--json]
//        [--arm paved|grass]   B: the experiment as built (paved, gravel, rock), or with dry grass too (FLYDIY_AEROGROUND 'grass')
//        [--world flat|none]   the test field (paved strip, default) or the analytic world (HOME's grass strip and stand)
'use strict';
const path = require('path');
const T = path.join(__dirname, '..'), ROOT = path.join(T, '..');
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] != null && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
if (arg('core', null)) process.env.FLYDIY_CORE = path.resolve(arg('core'));
const LIB = require(path.join(T, '_treecrash_lib.js'));
const C = LIB.core();
const LB = require(path.join(T, '_load_build.js'));
const SH = require(path.join(ROOT, 'src', 'viewer', 'sim_host.js'));
const CARDS = {
  cub: 'builds/cub_2026-09-20_corrected.json', jodel: 'builds/jodel_2026-09-20_corrected.json', metal: 'builds/cessna172r_2026-11-08.json',
  petrel: 'tools/fixtures/test_copies/superpetrel_V4_1.json', dc3: 'builds/candidates/dc3_2026-10.json', pc6: 'builds/candidates/pc6_drafting_2026-11-11.json',
  stol: 'builds/cessna_stol_2026-12-07.json', arch: 'builds/archaeopteryx_2026-11-10.json', ls4: 'builds/candidates/ls4_2026-11.json',
  stearman: 'builds/candidates/stearman_2026-10.json', tiger: 'builds/candidates/tigermoth_2026-10.json', camel: 'builds/candidates/camel_2026-10.json',
};
const keys = (arg('cards', 'cub,jodel,metal,petrel,dc3,pc6,stol,arch')).split(',');
const SECS = +arg('secs', 150), CMP = +arg('cmp', 30), ARM = arg('arm', 'paved'), WORLD = arg('world', 'flat');
const nowMs = () => Number(process.hrtime.bigint()) / 1e6;
const med = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };
const GROUND = new Set(['DEPART', 'TAXI', 'LINEUP', 'HOLD', 'STOP', 'ROLL']);

function fly(file, mode) {
  if (mode === 'all') globalThis.FLYDIY_AEROGROUND = 'all'; else if (ARM === 'grass') globalThis.FLYDIY_AEROGROUND = 'grass'; else delete globalThis.FLYDIY_AEROGROUND;
  const spec = LB.loadBuild(path.join(ROOT, file)).spec;
  const def = C.buildGen(C.genMigrateSpec(spec));
  const W = WORLD === 'none' ? C.makeWorld() : C.makeWorld(0, { flat: true }), sim = C.makeSim(def, W);
  delete globalThis.FLYDIY_AEROGROUND;
  const H = SH.makeSimHost(C, { keepSim: { def, sim }, world: {}, withV: true, place: { from: 'HOME', stand: true, seat: true } }, W);
  H.queueCmd({ cmd: 'start' });
  const n = sim.n, fn = new Float64Array(n); sim.out.fnDump = fn;
  const mains = (def.refs.mains || []).slice(), tw = def.refs.tw != null && def.refs.tw >= 0 ? def.refs.tw : -1;
  let mass = 0; for (const nd of def.nodes) mass += nd.m || 0;
  const Wt = mass * 9.81, sub = def.params.substeps;
  const R = { t: [], x: [], z: [], hdg: [], vg: [], lm: [], lt: [], ph: [], first: {}, stepG: [], liftX: null };
  for (let s = 0; s < SECS * 60; s++) {
    fn.fill(0);
    const a = nowMs(); H.step(); const b = nowMs();
    const ph = H.ap.phase || '?', cg = sim.cgPos();
    if (!(ph in R.first)) R.first[ph] = +(s / 60).toFixed(2);
    if (ph === 'LIFTOFF' && R.liftX === null) R.liftX = cg[0];
    if (GROUND.has(ph)) R.stepG.push(b - a);
    let lm = 0; for (const i of mains) lm += fn[i];
    R.t.push(s / 60); R.x.push(cg[0]); R.z.push(cg[2]); R.hdg.push(sim.out.hdg); R.vg.push(sim.out.Vg);
    R.lm.push(100 * lm / sub / Wt); R.lt.push(tw >= 0 ? 100 * fn[tw] / sub / Wt : 0); R.ph.push(ph);
  }
  return R;
}
function pathDev(A, B, until) {   // the largest distance of B's points from A's polyline, both over the taxi (until the first ROLL)
  const nA = A.ph.indexOf('ROLL') > 0 ? A.ph.indexOf('ROLL') : A.t.length, nB = B.ph.indexOf('ROLL') > 0 ? B.ph.indexOf('ROLL') : B.t.length;
  let worst = 0;
  for (let j = 0; j < Math.min(nB, until || nB); j += 3) {
    let best = Infinity;
    for (let i = 0; i + 1 < nA; i += 1) {
      const ax = A.x[i], az = A.z[i], bx = A.x[i + 1], bz = A.z[i + 1], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz;
      let u = L2 > 0 ? ((B.x[j] - ax) * dx + (B.z[j] - az) * dz) / L2 : 0; u = Math.max(0, Math.min(1, u));
      const ex = ax + u * dx - B.x[j], ez = az + u * dz - B.z[j], d = Math.hypot(ex, ez);
      if (d < best) best = d;
    }
    if (best > worst) worst = best;
  }
  return worst;
}
const out = [];
console.log('arm ' + ARM + ' · world ' + WORLD);
console.log('card     | step ms ground A -> B (gain) | HOLD A/B s | LINEUP A/B | ROLL A/B | LIFTOFF A/B | lift-off x A/B m | taxi path dev m | first ' + CMP + ' s: |dHdg| deg, |dVg| m/s, mains load % W (max d; A/B mean), tail/nose % W (max d)');
for (const k of keys) {
  const file = CARDS[k] || k;
  let A, B;
  try { A = fly(file, 'all'); B = fly(file, 'new'); } catch (e) { console.log(k.padEnd(8) + ' | ERROR ' + (e && e.message)); continue; }
  const N = Math.min(A.t.length, B.t.length, CMP * 60);
  let dH = 0, dV = 0, dL = 0, dT = 0, mA = 0, mB = 0;
  for (let i = 0; i < N; i++) {
    let h = Math.abs(A.hdg[i] - B.hdg[i]); if (h > Math.PI) h = 2 * Math.PI - h;
    dH = Math.max(dH, h * 180 / Math.PI); dV = Math.max(dV, Math.abs(A.vg[i] - B.vg[i]));
    dL = Math.max(dL, Math.abs(A.lm[i] - B.lm[i])); dT = Math.max(dT, Math.abs(A.lt[i] - B.lt[i])); mA += A.lm[i]; mB += B.lm[i];
  }
  const sA = med(A.stepG), sB = med(B.stepG), f = ph => `${A.first[ph] != null ? A.first[ph] : '-'}/${B.first[ph] != null ? B.first[ph] : '-'}`;
  const dev = pathDev(A, B);
  const r = { card: k, stepA: sA, stepB: sB, first: { A: A.first, B: B.first }, liftX: [A.liftX, B.liftX], taxiDev: dev, dHdg: dH, dVg: dV, dMains: dL, dTail: dT, mainsA: mA / N, mainsB: mB / N };
  out.push(r);
  console.log(`${k.padEnd(8)} | ${sA.toFixed(3)} -> ${sB.toFixed(3)} (${(100 * (sB / sA - 1)).toFixed(1)} %) | ${f('HOLD')} | ${f('LINEUP')} | ${f('ROLL')} | ${f('LIFTOFF')} | ` +
    `${A.liftX != null ? A.liftX.toFixed(1) : '-'}/${B.liftX != null ? B.liftX.toFixed(1) : '-'} | ${dev.toFixed(3)} | ${dH.toFixed(3)}, ${dV.toFixed(4)}, ${dL.toFixed(2)} (${(mA / N).toFixed(1)}/${(mB / N).toFixed(1)}), ${dT.toFixed(2)}`);
}
if (argv.includes('--json')) console.log(JSON.stringify(out));
