#!/usr/bin/env node
// READ-ONLY PROBE (job deform-w4-clusters): the twin's SEVERE water row of _dmg_clusters_check.js section 5, run as the
// check runs it (L.waterCase(k, { secs: 4, V: 90/3.6, sink: 5, pitch: 20, severe: true, boom: true }), once with probe:true for
// the cut peaks, once damage on), with an onFrame that prints every member break (order, frame, t, member, cls, tags) and
// cluster event, and every 10 frames the ROD root's rb / rt and the worst cut. Run from flyDiy/: node <path> [key=twinFloats]
'use strict';
const path = require('path');
const L = require(path.join(process.cwd(), 'tools/_treecrash_lib.js'));
const k = process.argv[2] || 'twinFloats', def = L.defOf(k);
const tagOf = i => def.nodes[i].tag || 'node ' + i;
const base = { V: 90 / 3.6, sink: 5, pitch: 20, severe: true, boom: true, secs: 4 };
for (const probe of [true, false]) {
  console.log('\n=== waterCase(' + k + ', V 25 m/s, sink 5, pitch 20, secs 4' + (probe ? ', probe: true (the cut PEAKS, nothing breaks under the probe)' : ', damage ON') + ')');
  let nB = 0, nC = 0, pk = {};
  L.waterCase(k, Object.assign({}, base, probe ? { probe: true } : {}, { onFrame: (sim, f) => {
    const D = sim.damage(), X = sim.clusterCuts();
    while (nB < D.broken.length) { const bi = D.broken[nB++], b = def.beams[bi]; console.log('  #' + nB + ' frame ' + f + ' t ' + sim.t.toFixed(4) + ' s: member ' + bi + ' ' + b.cls + ' ' + tagOf(b.a) + '-' + tagOf(b.b) + ', how ' + (D.how ? D.how[bi] : '?') + ' (1 tension 2 kink 3 fold 4 ragged 5 group 6 cut 7 core 8 gate)'); }
    while (nC < D.cl.length) { const e = D.cl[nC++]; console.log('  CLUSTER EVENT frame ' + f + ' t ' + e.t.toFixed(4) + ': ' + e.tag + ' ' + e.cut + ' by ' + e.why); }
    for (const c of X.cuts) { const key = c.tag + ' ' + c.kind; const r = Math.max(c.rb || 0, c.rt || 0); if (!pk[key] || r > pk[key].r) pk[key] = { r, rb: c.rb, rt: c.rt, f, t: sim.t }; }
    if (f % 10 === 0) { const rod = X.cuts.find(c => c.tag === 'ROD' && c.kind === 'root'); console.log('  frame ' + f + ' t ' + sim.t.toFixed(3) + ': ROD root rb ' + (rod ? rod.rb.toFixed(3) : '-') + ' rt ' + (rod ? rod.rt.toFixed(3) : '-') + '; crashed ' + D.crashed + ', breaks ' + D.breaks); }
  } }));
  const sim = L.lastRun.sim, D = sim.damage();
  console.log('  per-frame peak of each cut (max of rb, rt read after each frame): ' + Object.entries(pk).map(([key, v]) => key + ' ' + v.r.toFixed(3) + ' (rb ' + (v.rb || 0).toFixed(3) + ', rt ' + (v.rt || 0).toFixed(3) + ') at frame ' + v.f).join('; '));
  if (probe) { const P = sim.damagePeak(), X = sim.clusterCuts(); console.log('  damagePeak (per substep, as the check reads it): ' + X.cuts.filter(c => c.k * 2 < P.cl.length).map(c => c.tag + ' ' + c.kind + ' bend ' + P.cl[c.k*2].toFixed(3) + ' twist ' + P.cl[c.k*2+1].toFixed(3)).join('; ')); }
  console.log('  end: breaks ' + D.breaks + ', cluster events ' + D.cl.length + ', groups ' + (D.groups.map(G => G.key + '@' + G.t.toFixed(3)).join(' ') || '-') + ', crashed ' + D.crashed + ' (' + D.reason + ')');
}
