// [CLOUD] DEFORM deform-quietcut quietcut.js (never a gate): WS-745 step 2 (quietcut-2, A0 28 Dec eve) - WHEN CAN A BENT BUT QUIET PLANE GO BACK TO
// THE CHEAP STEP? After the first yield every frame measures the clusters' cuts on every substep (armB follows DMG.yields, a count).
// Each run is flown three ways on the same def:
//   plain  the rc-2 core as built (the reference)
//   diag   ci_tools/deform-quietcut/solver_qc.js's core, every substep still measured, counters on (globalThis.__QC): the quiet frames
//          at margins 0.25 / 0.5 / 0.75 / 0.9 and the VIOLATIONS (a middle substep raising a peak above both the peak before the
//          frame and the last substep's value, or parting a cut); the measured vs plain shape / twist cost. Its hash must be plain's
//   rule@m the same diag core with QC.rule = m: on a quiet frame the middle substeps are not measured - the candidate rule
// and compared: every frame's FNV of p (the first differing frame), the end FNV of p and v, yields / dents / breaks, every cut's
// peaks (pk pkB pkT), parted flags and every twist cluster's peak (sim.clusterCuts(), exact). Cases on a flat strip:
//   land        7 m/s down, 18 forward, then 25 s at 0.2 throttle             crash@S   1 m up, 25 forward, S down, 30 s
//   dive@V      30 m up, V along, 25 down, 30 s
//   fly         A0's flight: a hard landing (5 m/s down, 20 forward) that bends, 5 s still, 10 s taxi at 0.35, a take-off run at
//               full power (the stick back 0.25 from 14 s), then a vertical gust of 8 m/s for 1 s at 30 s, 12 s more - a quiet cut
//               can come back to life there
// Run from flyDiy/: node quietcut.js <plain core> <diag core> [runs]   Prints one JSON line per run.
'use strict';
const path = require('path');
const ROOT = process.cwd(), T = path.join(ROOT, 'tools');
const { loadBuild } = require(path.join(T, '_load_build.js'));
const CP = require(path.resolve(process.argv[2])), CD = require(path.resolve(process.argv[3]));
const CARDS = { dc3: 'builds/candidates/dc3_2026-10.json', truex: 'builds/cessna172r_2026-11-08.json', cub: 'builds/cub_2026-09-20_corrected.json', jodel: 'builds/jodel_2026-09-20_corrected.json' };
const RUNS = (process.argv[4] || 'dc3:land,truex:land,cub:land,jodel:land,dc3:crash@6,truex:crash@6,cub:crash@12,dc3:dive@60,cub:fly,truex:fly,dc3:fly,jodel:fly,dc3:gfly@12,dc3:gfly@16,dc3:gfly@20,dc3:gstand@20,dc3:gstand@30,truex:gstand@30').split(',');
// quietcut-2 (A0 28 Dec eve): 'MaA' = the peak rule at M AND every live cut / bay under A of its LIMIT (the condition that makes it
// safe); the old peak-only rules kept for the comparison
const MARGINS = [0.25, 0.5, 0.75, 0.9], RULES = ['0.5a0.25', '0.25a0.25', '0.5'];
const fnvA = (h, A) => { const u = new Uint8Array(new Float64Array(A).buffer); for (let i = 0; i < u.length; i++) h = Math.imul(h ^ u[i], 0x01000193) >>> 0; return h; };
const hP = sim => fnvA(0x811c9dc5 >>> 0, sim.p).toString(16);
const hPV = sim => fnvA(fnvA(0x811c9dc5 >>> 0, sim.p), sim.v).toString(16);
const finite = sim => { for (const A of [sim.p, sim.v]) for (let i = 0; i < A.length; i++) if (!Number.isFinite(A[i])) return false; return true; };

function fly(C, spec, key, cs, mode) {
  const [cn, cvS] = cs.split('@'), cv = cvS ? +cvS : null;
  const def = C.buildGen(C.genMigrateSpec(JSON.parse(JSON.stringify(spec))));
  if (!(C.genCertAttach(def) && def.cert)) throw new Error('no certificate');
  def.params = Object.assign({}, def.params, { damage: true });
  const W0 = C.makeWorld(0, {}), TH = C.TREE_HITS.make();
  let gustOn = false, gust = [0, 8, 0];
  const W = Object.assign({}, W0, { terrainH: () => 0, obstacles: C.OBSTACLES.make(), trees: [], treesNear: (x, z, q) => { q.length = 0; return q; }, treeHits: TH,
    wind: (x, y, z, t) => gustOn ? gust : [0, 0, 0] });
  const strip = W0.aerodromes.find(s => s.id === 'HOME') || W0.aerodromes[0];
  const sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance();
  C.placeAtAerodrome(sim, Object.assign({}, strip, { elev: 0, spawn: 0 }), null, () => 0, def.refs);
  const [rM, rA] = mode.startsWith('rule@') ? mode.slice(5).split('a') : ['0', '0'];
  globalThis.__QC = mode === 'plain' ? null : { rule: +rM, abs: rA ? +rA : 0, absM: 0.25, time: mode === 'diag', margins: MARGINS, quiet: MARGINS.map(() => 0), viol: MARGINS.map(() => 0),
    vEx: MARGINS.map(() => []), quietA: MARGINS.map(() => 0), violA: MARGINS.map(() => 0), vExA: MARGINS.map(() => []), rFrame: 0, rMax: 0, rMaxQ: 0,
    prevOk: false, skipped: 0, armBF: 0, anyMidPeak: 0, tSM: 0, tTM: 0, nCM: 0, tSQ: 0, tTQ: 0, nCQ: 0 };
  const H = [];
  const step = () => { sim.step(1 / 60); H.push(hP(sim)); };
  const start = () => { if (sim.setEngine && sim.eng) for (let i = 0; i < sim.eng.length; i++) sim.setEngine(i, { key: 'both', running: true }); };
  for (let f = 0; f < 240; f++) step();
  const fx = Math.cos(strip.hdg || 0), fz = Math.sin(strip.hdg || 0);
  const t0 = process.hrtime.bigint();
  if (cn === 'dive') { const V = cv || 60; for (let i = 0; i < sim.n; i++) { sim.p[i*3+1] += 30; sim.v[i*3] = V * fx; sim.v[i*3+1] = -25; sim.v[i*3+2] = V * fz; } Object.assign(sim.ctl, { thr: 0, brake: 0 }); for (let f = 0; f < 1800; f++) step(); }
  else if (cn === 'crash') { const S = cv || 6; for (let i = 0; i < sim.n; i++) { sim.p[i*3+1] += 1.0; sim.v[i*3] = 25 * fx; sim.v[i*3+1] = -S; sim.v[i*3+2] = 25 * fz; } Object.assign(sim.ctl, { thr: 0, brake: 0 }); for (let f = 0; f < 1800; f++) step(); }
  else if (cn === 'land') { for (let i = 0; i < sim.n; i++) { sim.p[i*3+1] += 0.02; sim.v[i*3] = 18 * fx; sim.v[i*3+1] = -7; sim.v[i*3+2] = 18 * fz; } Object.assign(sim.ctl, { thr: 0, brake: 0 });
    for (let f = 0; f < 300; f++) step(); Object.assign(sim.ctl, { thr: 0.2, de: 0, da: 0, dr: 0, brake: 0 }); start(); for (let f = 0; f < 1500; f++) step(); }
  else if (cn === 'fly') { for (let i = 0; i < sim.n; i++) { sim.p[i*3+1] += 0.02; sim.v[i*3] = 20 * fx; sim.v[i*3+1] = -5; sim.v[i*3+2] = 20 * fz; } Object.assign(sim.ctl, { thr: 0, brake: 0.3 });
    for (let f = 0; f < 300; f++) step();                                                 // the hard landing and 5 s still
    start(); Object.assign(sim.ctl, { thr: 0.35, de: 0, da: 0, dr: 0, brake: 0 }); for (let f = 0; f < 600; f++) step();   // 10 s taxi
    Object.assign(sim.ctl, { thr: 1 }); for (let f = 0; f < 1800; f++) { if (f === 840) sim.ctl.de = -0.25; step(); }       // the take-off, 30 s
    gustOn = true; for (let f = 0; f < 60; f++) step(); gustOn = false;                   // the gust
    for (let f = 0; f < 720; f++) step(); }
  else if (cn === 'gfly') {   // quietcut-2: fly's flight with a hard vertical gust of cv m/s, twice (up, then down), 1 s each, 3 s apart
    for (let i = 0; i < sim.n; i++) { sim.p[i*3+1] += 0.02; sim.v[i*3] = 20 * fx; sim.v[i*3+1] = -5; sim.v[i*3+2] = 20 * fz; } Object.assign(sim.ctl, { thr: 0, brake: 0.3 });
    for (let f = 0; f < 300; f++) step();
    start(); Object.assign(sim.ctl, { thr: 0.35, de: 0, da: 0, dr: 0, brake: 0 }); for (let f = 0; f < 600; f++) step();
    Object.assign(sim.ctl, { thr: 1 }); for (let f = 0; f < 1800; f++) { if (f === 840) sim.ctl.de = -0.25; step(); }
    gust = [0, cv, 0]; gustOn = true; for (let f = 0; f < 60; f++) step(); gustOn = false; for (let f = 0; f < 180; f++) step();
    gust = [0, -cv, 0]; gustOn = true; for (let f = 0; f < 60; f++) step(); gustOn = false;
    for (let f = 0; f < 600; f++) step(); }
  else if (cn === 'gstand') {   // quietcut-2: bent by the hard landing, standing still braked, then a side gust of cv m/s for 2 s, twice
    for (let i = 0; i < sim.n; i++) { sim.p[i*3+1] += 0.02; sim.v[i*3] = 20 * fx; sim.v[i*3+1] = -5; sim.v[i*3+2] = 20 * fz; } Object.assign(sim.ctl, { thr: 0, brake: 1 });
    for (let f = 0; f < 600; f++) step();
    gust = [-fz * cv, 0, fx * cv]; gustOn = true; for (let f = 0; f < 120; f++) step(); gustOn = false; for (let f = 0; f < 300; f++) step();
    gust = [fz * cv, 0, -fx * cv]; gustOn = true; for (let f = 0; f < 120; f++) step(); gustOn = false;
    for (let f = 0; f < 600; f++) step(); }
  else throw new Error('case ' + cs);
  const ms = Number(process.hrtime.bigint() - t0) / 1e6, D = sim.damage(), CC = sim.clusterCuts ? sim.clusterCuts() : null;
  const cuts = CC ? CC.cuts.map(c => [c.pk, c.pkB, c.pkT, c.done ? 1 : 0]) : null, tw = CC && CC.twist ? CC.twist.map(t => t.pk) : null;
  let alt = 0, M = 0; for (let i = 0; i < sim.n; i++) { const mi = def.nodes[i].m || 0; alt += sim.p[i*3+1] * mi; M += mi; }
  return { H, end: hPV(sim), y: D.yields, d: D.dents || 0, b: D.breaks, armedN: D.armedN, cuts, tw, ms: +ms.toFixed(0), frames: H.length, fin: finite(sim), cgY: +(alt / M).toFixed(2), Q: globalThis.__QC };
}

for (const run of RUNS) {
  const [key, cs] = run.split(':');
  try {
    const spec = loadBuild(path.join(ROOT, CARDS[key])).spec;
    const P = fly(CP, spec, key, cs, 'plain'), D = fly(CD, spec, key, cs, 'diag');
    const firstDiff = (a, b) => { const n = Math.min(a.H.length, b.H.length); for (let i = 0; i < n; i++) if (a.H[i] !== b.H[i]) return i; return a.H.length === b.H.length ? -1 : n; };
    const cmp = X => ({ firstDiff: firstDiff(P, X), end: X.end === P.end, ybd: X.y === P.y && X.d === P.d && X.b === P.b, cuts: JSON.stringify(X.cuts) === JSON.stringify(P.cuts), tw: JSON.stringify(X.tw) === JSON.stringify(P.tw) });
    const Q = D.Q, out = { run, frames: P.frames, y: P.y, d: P.d, b: P.b, armedN: P.armedN, cgY: P.cgY, fin: P.fin, nCuts: P.cuts ? P.cuts.length : 0, plainMs: P.ms,
      diag: Object.assign(cmp(D), { ms: D.ms, armBF: Q.armBF, anyMidPeak: Q.anyMidPeak, rMax: +Q.rMax.toFixed(4), rMaxQuiet: +Q.rMaxQ.toFixed(4),
        quiet: Object.fromEntries(MARGINS.map((m, i) => [m, { quiet: Q.quiet[i], viol: Q.viol[i], ex: Q.vEx[i] }])),
        quietLim: Object.fromEntries(MARGINS.map((m, i) => [m + 'a0.25', { quiet: Q.quietA[i], viol: Q.violA[i], ex: Q.vExA[i] }])),
        cost: { measuredCalls: Q.nCM, shapeMs: +(Q.tSM / Math.max(1, Q.nCM) * 1e3).toFixed(3), twistMs: +(Q.tTM / Math.max(1, Q.nCM) * 1e3).toFixed(3),
                plainCalls: Q.nCQ, shapeMsQ: +(Q.tSQ / Math.max(1, Q.nCQ) * 1e3).toFixed(3), twistMsQ: +(Q.tTQ / Math.max(1, Q.nCQ) * 1e3).toFixed(3), unit: 'us per cluster call' } }) };
    // quietcut-2: the readout's shortfall - how many recorded peaks (each cut's pk / pkB / pkT, each twist pk) the rule left lower than
    // plain, and the worst plain / rule ratio among them
    const pkGap = R => { let n = 0, w = 1; const A = [], B = [];
      if (P.cuts && R.cuts) for (let k = 0; k < P.cuts.length; k++) for (let j = 0; j < 3; j++) { A.push(P.cuts[k][j]); B.push(R.cuts[k] ? R.cuts[k][j] : 0); }
      if (P.tw && R.tw) for (let k = 0; k < P.tw.length; k++) { A.push(P.tw[k]); B.push(R.tw[k] || 0); }
      for (let i = 0; i < A.length; i++) if (A[i] !== B[i]) { n++; if (B[i] > 0 && A[i] / B[i] > w) w = A[i] / B[i]; }
      return { pkDiff: n, pkWorst: +w.toFixed(4) }; };
    for (const m of RULES) { const R = fly(CD, spec, key, cs, 'rule@' + m); out['rule' + m] = Object.assign(cmp(R), pkGap(R), { ms: R.ms, skipped: R.Q.skipped, armBF: R.Q.armBF, y: R.y, b: R.b }); }
    console.log(JSON.stringify(out));
  } catch (e) { console.log(JSON.stringify({ run, err: String(e && e.stack || e).slice(0, 400) })); }
}
