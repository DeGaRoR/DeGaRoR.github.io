// [CLOUD] DEFORM detcmp.js <base.json> <W.json> <label>: GATE DMGDETERMINISM's crash on two cores (armwhy.js det) - the first
// differing frame against the base's first break, then what differs at the end: the members broken in one and not the other
// (by name and class), the groups, the cuts, the occupants, the CG apart, the work (A0 28 Dec: "name the seven")
'use strict';
const fs = require('fs'), [bf, wf, lab] = process.argv.slice(2);
const rd = f => fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null;
const B = rd(bf), X = rd(wf);
if (!B || !X) { console.log(lab + ': FAIL no record (' + (!B ? 'base' : 'cand') + ') - a crash is red, never identical'); process.exit(0); }
const fb = B.frames.find(r => r.b > 0 || r.cl > 0), n = Math.min(B.frames.length, X.frames.length);
let d = -1; for (let i = 0; i < n; i++) { const a = B.frames[i], b = X.frames[i]; if (a.h !== b.h || a.y !== b.y || a.b !== b.b) { d = i; break; } }
if (d < 0 && B.hash === X.hash) { console.log(lab + ': IDENTICAL every frame (' + n + '), hash ' + B.hash); process.exit(0); }
if (d < 0) d = n - 1;
const at = B.frames[d], ax = X.frames[d];
console.log(lab + ': parts at frame ' + at.f + ' (base y ' + at.y + ' b ' + at.b + ' | cand y ' + ax.y + ' b ' + ax.b + '); the base\'s first break at frame ' + (fb ? fb.f : 'none') + ' -> ' +
  (!fb ? 'with NO break in the base - a NEW difference' : fb.f < at.f ? 'AFTER the first break' : fb.f === at.f ? 'IN the first break\'s own frame' : 'BEFORE the first break - a NEW difference'));
const key = m => m.m + (m.cls ? ' [' + m.cls + ']' : '');
const bs = new Map(B.broken.map(m => [m.bi, m])), xs = new Map(X.broken.map(m => [m.bi, m]));
const onlyB = B.broken.filter(m => !xs.has(m.bi)), onlyW = X.broken.filter(m => !bs.has(m.bi));
console.log('  broken: base ' + B.broken.length + ', cand ' + X.broken.length + ', both ' + B.broken.filter(m => xs.has(m.bi)).length);
console.log('  only in base (' + onlyB.length + '): ' + onlyB.map(key).join(', '));
console.log('  only in cand (' + onlyW.length + '): ' + onlyW.map(key).join(', '));
const cls = a => { const c = {}; for (const m of a) c[m.cls || '?'] = (c[m.cls || '?'] || 0) + 1; return JSON.stringify(c); };
console.log('  by class: base ' + cls(B.broken) + ' | cand ' + cls(X.broken));
const sg = a => JSON.stringify([...a].sort());
console.log('  groups ' + (sg(B.groups) === sg(X.groups) ? 'SAME ' + sg(B.groups) : 'DIFFER base ' + sg(B.groups) + ' | cand ' + sg(X.groups)));
console.log('  cuts ' + (sg(B.cuts) === sg(X.cuts) ? 'SAME ' + sg(B.cuts) : 'DIFFER base ' + sg(B.cuts) + ' | cand ' + sg(X.cuts)));
console.log('  occupants ' + (B.occ === X.occ ? 'SAME' : 'DIFFER base ' + B.occ + ' | cand ' + X.occ));
const dc = Math.hypot(B.cg[0] - X.cg[0], B.cg[1] - X.cg[1], B.cg[2] - X.cg[2]);
console.log('  CG apart ' + dc.toFixed(3) + ' m; work ' + B.work + ' / ' + X.work + ' J; yields ' + B.yields + ' / ' + X.yields + '; crashed ' + B.crashed + ' / ' + X.crashed);
