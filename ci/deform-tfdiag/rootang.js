// rootang.js - deform-tfdiag: _tailframe_diag.js's root regex (VF0|VR0|VX0|...) matches no node on these cards (their tail tags are VF, VR, VX, HF, HR, HB,
// no index digit), so its per-root angle lines are empty. This takes as the tail-root nodes the tail ends (non S*) of every member tailRootFrame=1 adds,
// and for tailRootFrame 0 and 1 prints, at each, the member count, the smallest angle between two members (the same formula as the tool) and its pair,
// and the tool's k min / trace. From flyDiy/:  node rootang.js <build.json>
'use strict';
const path = require('path');
const C = require(path.resolve('tools/flight_core.js')), LB = require(path.resolve('tools/_load_build.js'));
const spec = LB.loadBuild(path.resolve(process.argv[2])).spec;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = v => Math.hypot(...v), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const keyOf = b => (b.a < b.b ? b.a + ',' + b.b : b.b + ',' + b.a);
C.genSizeMapSet(null); const D = {};
for (const R of [0, 1]) { C.GEN_RULES.tailRootFrame = R; D[R] = C.buildGen(JSON.parse(JSON.stringify(spec))); }
const k0 = new Set(D[0].beams.map(keyOf)), added = D[1].beams.filter(b => !k0.has(keyOf(b)));
const tg = (d, i) => d.nodes[i].tag || String(i);
const roots = [...new Set(added.flatMap(b => [b.a, b.b]).filter(i => !/^S\d/.test(tg(D[1], i))))].sort((a, b) => a - b);
console.log('tail-root nodes (tail ends of the added members):', roots.map(i => tg(D[1], i) + '#' + i).join(' '));
for (const i of roots) {
  const line = [];
  for (const R of [0, 1]) { const d = D[R]; const ms = d.beams.filter(b => b.a === i || b.b === i);
    const dirs = ms.map(b => { const v = sub(d.nodes[b.a === i ? b.b : b.a].p, d.nodes[i].p); return v.map(x => x / len(v)); });
    let mn = 180, pair = '';
    for (let a = 0; a < dirs.length; a++) for (let c = a + 1; c < dirs.length; c++) { const ang = Math.acos(Math.min(1, Math.abs(dot(dirs[a], dirs[c])))) * 180 / Math.PI; if (ang < mn) { mn = ang; pair = tg(d, ms[a].a) + '-' + tg(d, ms[a].b) + ' / ' + tg(d, ms[c].a) + '-' + tg(d, ms[c].b); } }
    const K = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; ms.forEach((b, m) => { for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) K[r][c] += (b.k || 0) * dirs[m][r] * dirs[m][c]; });
    const tr = K[0][0] + K[1][1] + K[2][2]; let v = [1, 0.3, 0.2]; for (let it = 0; it < 200; it++) { const w = [0, 1, 2].map(r => tr * v[r] - dot(K[r], v)); const n = len(w); v = w.map(x => x / n); }
    const kmin = dot(v, [0, 1, 2].map(r => dot(K[r], v)));
    line.push(`R${R}: ${ms.length} members, min angle ${mn.toFixed(1)} deg (${pair}), k min/trace ${(kmin / tr).toExponential(2)}`); }
  console.log(`  ${tg(D[1], i)}#${i}  ${line.join('  |  ')}`);
}
