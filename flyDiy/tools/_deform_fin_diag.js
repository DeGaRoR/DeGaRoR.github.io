#!/usr/bin/env node
// DEFORM DIAG (work branch, never to land): GATE DMGCLUSTERS' fin side pull on one build, the first members broken and why.
//   node tools/_deform_fin_diag.js [metal]
'use strict';
const L = require('./_treecrash_lib.js');
const k = process.argv[2] || 'metal';
const C = L.core(), def = L.defOf(k), sim = C.makeSim(def, null); sim.reset(0);
const X0 = sim.clusterCuts(), ct = X0.cuts.find(c => c.cls === 'fin' && c.kind === 'root');
if (!ct) { console.log('no fin root cut'); process.exit(0); }
console.log(k, 'fin cut', ct.tag, 'limits Mu/T', ct.Mu, ct.T, 'cut members', ct.X.length, 'part nodes', ct.P.length);
const nm = i => (def.nodes[i].tag || '-') + '#' + i;
for (const bi of ct.X) { const b = def.beams[bi]; console.log('  cut member', bi, nm(b.a), '-', nm(b.b), 'cls', b.cls, 'seam', b.seam || '-', 'mat', b.mat || '-', 'A', b.A, 'k', sim.beams[bi].k, 'tu', b.tu || '-', 'L', sim.beams[bi].L0 && sim.beams[bi].L0.toFixed(3)); }
const free = new Set(ct.P), sub = def.params.substepsTrue || def.params.substeps || 24, dt = 1 / 60 / sub;
const P0 = Float64Array.from(sim.p), pin = []; for (let i = 0; i < sim.n; i++) if (!free.has(i)) pin.push(i);
const clamp = () => { for (const i of pin) for (let j = 0; j < 3; j++) { sim.p[i*3+j] = P0[i*3+j]; sim.v[i*3+j] = 0; } };
for (let f = 0; f < 30; f++) for (let s = 0; s < sub; s++) { sim.step(dt, 1); clamp(); for (const i of free) for (let j = 0; j < 3; j++) sim.v[i*3+j] *= 0.995; }
// the gate's ramp: Mu reached in ~3 s at the crude lever
const rc = [0, 1, 2].map(j => ct.P.reduce((a, i) => a + def.nodes[i].p[j], 0) / ct.P.length);
let Mper = 0; for (const i of free) Mper += sim.m[i] * 9.81 * Math.hypot(def.nodes[i].p[0] - rc[0], def.nodes[i].p[1] - rc[1], def.nodes[i].p[2] - rc[2]);
const rate = ct.Mu / Math.max(1e-9, Mper) / 3, t0 = sim.t; let shown = 0;
console.log('  ramp', rate.toFixed(4), 'g/s; fin nodes:', [...free].map(i => nm(i) + ' ' + sim.m[i].toFixed(2) + 'kg').join(', '));
for (let f = 0; f < 4 * 60 && shown < 8; f++) {
  const lam = rate * (sim.t - t0);
  for (let s = 0; s < sub; s++) { for (const i of free) { const m = sim.m[i] * 9.81 * lam * dt; sim.impulse(i, 0, 0, m); } sim.step(dt, 1); clamp(); }
  const D = sim.damage();
  while (shown < D.broken.length && shown < 8) { const bi = D.broken[shown++], b = def.beams[bi], sb = sim.beams[bi];
    console.log('  t', (sim.t - t0).toFixed(3), 'lam', lam.toFixed(3), 'BROKE', bi, nm(b.a), '-', nm(b.b), 'cls', b.cls, 'seam', b.seam || '-', 'mat', b.mat || '-', 'A', b.A, 'inCut', ct.X.includes(bi), 'how', shown === 1 && D.firstBreak ? D.firstBreak.how : '', 'grp', D.firstBreak && D.firstBreak.grp); }
  if (f % 15 === 0) { const c = sim.clusterCuts().cuts.find(c => c.tag === ct.tag && c.kind === 'root'); console.log('  t', (sim.t - t0).toFixed(2), 'lam', lam.toFixed(3), 'root Mb', c && c.Mb && c.Mb.toFixed(1), 'Tq', c && c.Tq && c.Tq.toFixed(1), 'cl', JSON.stringify(D.cl.map(e => e.tag + '/' + e.cut + '/' + e.why))); }
  if (D.cl.length && shown >= D.broken.length && f > 30) break;
}
