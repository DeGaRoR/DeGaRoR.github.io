#!/usr/bin/env node
// READ-ONLY PROBE (job deform-w4-clusters2): the twin's SEVERE water row of _dmg_clusters_check.js under the probe, as the
// check runs it (L.waterCase('twinFloats', { secs: 4, probe: true, V: 90/3.6, sink: 5, pitch: 20, severe: true, boom: true })),
// printing sim.damagePeak()'s per-substep peak of each cut (the check's clPeak) - the ROD root's bend is the row's number.
'use strict';
const path = require('path'), L = require(path.join(process.cwd(), 'tools/_treecrash_lib.js'));
L.waterCase('twinFloats', { secs: 4, probe: true, V: 90 / 3.6, sink: 5, pitch: 20, severe: true, boom: true });
const sim = L.lastRun.sim, P = sim.damagePeak(), X = sim.clusterCuts();
console.log('ROWPEAK ' + X.cuts.filter(c => c.k * 2 < P.cl.length).map(c => c.tag + ' ' + c.kind + ' bend ' + P.cl[c.k*2].toFixed(3) + ' twist ' + P.cl[c.k*2+1].toFixed(3)).join('; '));
