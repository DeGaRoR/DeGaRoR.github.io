#!/usr/bin/env node
// ci input dmgwall-map-1 (Planes, not for merging): the metal Cessna's sizing map on trial-3 (51b0cbf4a9), member by
// member - node tags, class, seam, size class, length, mid point, the map's factor, the sized A - and the nodes
// of the cabin door's bay (its x range from the door pad's own wall places is not read here: the cabin nodes are listed
// with their tags and positions so the door bay can be read off them).
// Run from flyDiy/:  node ci_input/dmgwall_map/dump.js
'use strict';
const path = require('path'), fs = require('fs');
const L = require(path.join(__dirname, '..', '..', 'tools', '_treecrash_lib.js'));
const C = L.core();
const dS = L.defOf('metal');
const tag = (d, i) => d.nodes[i].tag || '#' + i, P = (d, i) => d.nodes[i].p || [d.nodes[i].x, d.nodes[i].y, d.nodes[i].z];
const r3 = x => +(+x).toFixed(3), key = b => (b.a < b.b ? b.a + ',' + b.b : b.b + ',' + b.a);
const M = (dS.spec.sizing && dS.spec.sizing.map) || {};
console.log('sized: ' + !!dS.spec.sizing + ', map entries ' + Object.keys(M).length + ', kg ' + JSON.stringify(dS.spec.sizing && dS.spec.sizing.kg) + '; beams ' + dS.beams.length);
const rows = dS.beams.filter(b => M[key(b)] != null).map(b => { const pa = P(dS, b.a), pb = P(dS, b.b);
  return { k: key(b), tags: tag(dS, b.a) + '-' + tag(dS, b.b), cls: b.cls, seam: b.seam || '', size: typeof C.genSizeClass === 'function' ? C.genSizeClass(b) : '', L: r3(Math.hypot(pa[0] - pb[0], pa[1] - pb[1], pa[2] - pb[2])),
    mid: [r3((pa[0] + pb[0]) / 2), r3((pa[1] + pb[1]) / 2), r3((pa[2] + pb[2]) / 2)], f: r3(M[key(b)]), A: b.A }; });
rows.sort((a, b) => a.mid[0] - b.mid[0]);
console.log('\n== the map\'s members, by x (mid point x, y, z in the design frame)');
for (const r of rows) console.log('  ' + r.tags.padEnd(16) + ' ' + String(r.cls).padEnd(9) + ' ' + r.seam.padEnd(8) + ' ' + String(r.size).padEnd(9) + ' L ' + String(r.L).padEnd(6) + ' mid ' + JSON.stringify(r.mid).padEnd(24) + ' x' + r.f + '  A ' + r.A);
console.log('\n== every fitting-seam member (sized or not), by x');
for (const b of dS.beams.filter(b => b.seam === 'fitting').sort((a, c) => P(dS, a.a)[0] - P(dS, c.a)[0]))
  console.log('  ' + (tag(dS, b.a) + '-' + tag(dS, b.b)).padEnd(16) + ' ' + String(b.cls).padEnd(9) + ' mid x ' + r3((P(dS, b.a)[0] + P(dS, b.b)[0]) / 2) + ' y ' + r3((P(dS, b.a)[1] + P(dS, b.b)[1]) / 2) + '  map ' + (M[key(b)] != null ? 'x' + r3(M[key(b)]) : '-'));
console.log('\n== the nodes, by x (tag, x, y, z)');
dS.nodes.map((n, i) => [tag(dS, i), P(dS, i)]).sort((a, b) => a[1][0] - b[1][0]).forEach(([t, p]) => console.log('  ' + t.padEnd(10) + ' ' + p.map(r3).join(' ')));
// the door pad's place: the study's wall groups whose section or key names the door, their rest extent (design frame)
try { const ST = require(path.join(__dirname, '..', '..', 'tools', '_dmg_wall_study.js')), PR = ST.prepare('metal');
  console.log('\n== wall groups naming the door (sec / key / role: x min-max, y min-max, z min-max, places)');
  for (const g of PR.groups.filter(g => /door/i.test((g.sec || '') + ' ' + (g.key || '') + ' ' + (g.role || '')))) { const b = g.bD, mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    for (let v = 0; v < g.nv; v++) for (let q = 0; q < 3; q++) { mn[q] = Math.min(mn[q], b[v * 3 + q]); mx[q] = Math.max(mx[q], b[v * 3 + q]); }
    console.log('  ' + [g.sec, g.key, g.role].join(' / ') + ': x ' + r3(mn[0]) + '..' + r3(mx[0]) + ', y ' + r3(mn[1]) + '..' + r3(mx[1]) + ', z ' + r3(mn[2]) + '..' + r3(mx[2]) + ', ' + g.nv + ' places'); } }
catch (e) { console.log('door groups: ' + e.message); }
console.log('DONE-MAP');
