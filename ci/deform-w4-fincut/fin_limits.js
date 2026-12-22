#!/usr/bin/env node
// READ-ONLY PROBE (WORKER-4, job deform-w4-fincut step 1): each build's FIN root cut as the solver makes it
// (sim.clusterCuts(), damage on: _treecrash_lib defOf's params.damage true), its limits Mu / Mv / T, the fittings in its
// group (6b09a3e9b exports the cut's ref nodes and weights; on a core without them, the members across the cut are
// counted instead), and the predicted twist/bend by the formula of 6b09a3e9b's _dmg_clusters_check.js finPred
// (copied; the check is not required): a side load at the fin's mass centroid, about the cut's reference centre
// (its ref / refW where exported, else the cluster's dmg.ref || dmg.root, unweighted), as shares of the cut's limits.
// Run from flyDiy/ of a built checkout: node /workspace/probes/fin_limits.js
'use strict';
const path = require('path');
const L = require(path.join(process.cwd(), 'tools/_treecrash_lib.js'));
const C = L.core();
for (const k of ['cub', 'jodel', 'metal', 'floats', 'twinFloats']) {
  const def = L.defOf(k), sim = C.makeSim(def, null); sim.reset(0);
  const X = sim.clusterCuts();
  const fins = X.cuts.filter(c => c.cls === 'fin' && c.kind === 'root');
  if (!fins.length) { console.log(k + ': no fin root cut'); continue; }
  for (const ct of fins) {
    const cd = def.clusters.find(q => q.tag === ct.tag), S = cd && cd.dmg;
    const P = i => def.nodes[i].p, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const nrm = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const hasRef = !!(ct.ref && ct.ref.length);
    let q = null, b = null, t = null;
    if (S && S.ax && S.lat) {
      const a = nrm(sub(P(S.ax[1]), P(S.ax[0]))); let u = sub(P(S.lat[1]), P(S.lat[0])); const du = dot(u, a); u = nrm(u.map((x, j) => x - du * a[j])); const v = cross(a, u);
      const refN = hasRef ? ct.ref : (S.ref || S.root), refW = ct.refW && ct.refW.length === refN.length ? ct.refW : refN.map(() => 1);
      const Wt = refW.reduce((s, w) => s + w, 0), rc = [0, 1, 2].map(j => refN.reduce((s, i, n) => s + refW[n] * P(i)[j], 0) / Wt);
      let M = 0; const cg = [0, 0, 0]; for (const i of ct.P) { M += sim.m[i]; for (let j = 0; j < 3; j++) cg[j] += sim.m[i] * P(i)[j]; } for (let j = 0; j < 3; j++) cg[j] /= M;
      const Mo = cross(sub(cg, rc), [0, 0, 1]); b = Math.hypot(dot(Mo, u) / ct.Mu, dot(Mo, v) / ct.Mv); t = Math.abs(dot(Mo, a)) / ct.T; q = b > 0 ? t / b : Infinity;
    }
    const nFit = hasRef ? ct.ref.length : null;
    console.log(['ROW', k, ct.tag, 'kind ' + (S ? S.kind : '-'), 'Mu ' + ct.Mu.toFixed(1), 'Mv ' + ct.Mv.toFixed(1), 'T ' + ct.T.toFixed(1),
      'fittings ' + (nFit == null ? '- (no ref exported)' : nFit), 'members across ' + ct.X.length,
      'bend/N ' + (b == null ? '-' : b.toExponential(3)), 'twist/N ' + (t == null ? '-' : t.toExponential(3)), 'twist/bend ' + (q == null ? '-' : q.toFixed(3)),
      'ref ' + (hasRef ? 'cut ref/refW' : 'dmg.ref||root unweighted')].join(' | '));
  }
}
