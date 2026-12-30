#!/usr/bin/env node
// WS-536 DIAGNOSIS (probe, never a gate): why the LS4's elevator cases stop converging with GEN_RULES.tailRootFrame = 1.
//   node tools/_tailframe_diag.js [card=builds/candidates/ls4_2026-11.json]
// For tailRootFrame 0 and 1: the members the rule adds (tags, length, angle to the root's own ties, A, k), any short
// or near-collinear member at the tail root, the certificate's unconverged cases (conv, res, iters) and the elevator
// cases' convergence, and the lowest stiffness the root nodes see (a soft mode shows as a tiny smallest k sum).
'use strict';
const path = require('path');
const T = __dirname, ROOT = path.join(T, '..');
const C = require(path.join(T, 'flight_core.js')), LB = require(path.join(T, '_load_build.js'));
const card = process.argv[2] || 'builds/candidates/ls4_2026-11.json';
const spec = LB.loadBuild(path.join(ROOT, card)).spec;
const tag = (d, i) => d.nodes[i].tag || String(i);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = v => Math.hypot(v[0], v[1], v[2]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const out = {};
for (const R of [0, 1]) {
  C.GEN_RULES.tailRootFrame = R;
  const d = C.buildGen(JSON.parse(JSON.stringify(spec)));
  const key = b => tag(d, b.a) + '-' + tag(d, b.b);
  out[R] = { d, keys: new Set(d.beams.map(b => [b.a, b.b].sort((x, y) => x - y).join(','))) };
  console.log(`\n== tailRootFrame ${R}: ${d.nodes.length} nodes, ${d.beams.length} beams`);
  // the tail root nodes (VF0 / VR0 / VX0 / VX20 / HF0 / HR0 / HB0 families) and every member at them
  const rootRe = /^(VF0|VR0|VX0|VX20|VX2_0|HF0|HR0|HB0)/;
  const roots = d.nodes.map((n, i) => i).filter(i => rootRe.test(tag(d, i)));
  console.log('root nodes:', roots.map(i => tag(d, i) + '#' + i + ' ' + d.nodes[i].p.map(v => v.toFixed(3)).join(',')).join(' | '));
  for (const i of roots) {
    const ms = d.beams.map((b, j) => [b, j]).filter(([b]) => b.a === i || b.b === i);
    const dirs = ms.map(([b]) => { const o = b.a === i ? b.b : b.a; const v = sub(d.nodes[o].p, d.nodes[i].p); return v.map(x => x / len(v)); });
    let minAng = 180, pair = '';
    for (let a = 0; a < dirs.length; a++) for (let b = a + 1; b < dirs.length; b++) {
      const ang = Math.acos(Math.max(-1, Math.min(1, Math.abs(dot(dirs[a], dirs[b]))))) * 180 / Math.PI;
      if (ang < minAng) { minAng = ang; pair = key(ms[a][0]) + ' / ' + key(ms[b][0]); }
    }
    // the node's smallest stiffness direction: the 3x3 sum of k d d^T, its smallest eigenvalue by power-shift
    const K = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    ms.forEach(([b], m) => { for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) K[r][c] += (b.k || 0) * dirs[m][r] * dirs[m][c]; });
    const tr = K[0][0] + K[1][1] + K[2][2];
    let v = [1, 0.3, 0.2];
    for (let it = 0; it < 200; it++) { const w = [0, 1, 2].map(r => tr * v[r] - (K[r][0] * v[0] + K[r][1] * v[1] + K[r][2] * v[2])); const n = len(w); v = w.map(x => x / n); }
    const kmin = v[0] * (K[0][0] * v[0] + K[0][1] * v[1] + K[0][2] * v[2]) + v[1] * (K[1][0] * v[0] + K[1][1] * v[1] + K[1][2] * v[2]) + v[2] * (K[2][0] * v[0] + K[2][1] * v[1] + K[2][2] * v[2]);
    console.log(`  ${tag(d, i)}#${i}: ${ms.length} members, smallest angle ${minAng.toFixed(1)} deg (${pair}), k min/trace ${(kmin / tr).toExponential(2)} along ${v.map(x => x.toFixed(2)).join(',')}`);
  }
  const t0 = Date.now(), cert = C.genCertify(d, {});
  const U = cert.unconv || {};
  console.log(`certificate ${((Date.now() - t0) / 1000).toFixed(1)} s; unconverged ${Object.keys(U).length}:`, JSON.stringify(U));
  console.log('cases:', Object.keys(cert.cases || {}).join(' '));
}
const added = [...out[1].keys].filter(k => !out[0].keys.has(k));
const d1 = out[1].d;
console.log('\nmembers the rule adds:', added.length);
for (const k of added) {
  const [a, b] = k.split(',').map(Number), bm = d1.beams.find(x => (x.a === a && x.b === b) || (x.a === b && x.b === a));
  console.log(`  ${tag(d1, a)}-${tag(d1, b)} L ${len(sub(d1.nodes[a].p, d1.nodes[b].p)).toFixed(3)} m, A ${bm.A != null ? (+bm.A).toExponential(2) : '?'}, k ${bm.k != null ? (+bm.k).toExponential(2) : '?'}, mat ${bm.mat}, seam ${bm.seam || '-'}`);
}
