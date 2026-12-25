// towngeo_fpdiff.js <DIR>/A.fp.json <DIR>/B.fp.json (towngeo_ab --list DIR): which meshes differ between two sides, and how -
// the same key (name, place, vertex count) with another layout (xz), other heights (y) or another index list (ix; ts: the
// triangle SET, order-free)
const fs = require('fs');
const A = JSON.parse(fs.readFileSync(process.argv[2])), B = JSON.parse(fs.readFileSync(process.argv[3]));
const ma = new Map(A.map(x => [x.k, x])), mb = new Map(B.map(x => [x.k, x]));
const onlyA = A.filter(x => !mb.has(x.k)), onlyB = B.filter(x => !ma.has(x.k));
const diff = []; for (const a of A) { const b = mb.get(a.k); if (b && (a.xz !== b.xz || a.y !== b.y || a.ix !== b.ix)) diff.push({ k: a.k, xz: a.xz !== b.xz, y: a.y !== b.y, ix: a.ix !== b.ix, ts: a.ts !== b.ts, nt: [a.nt, b.nt], dym: +(a.ym - b.ym).toFixed(4), A: [a.y0, a.y1], B: [b.y0, b.y1] }); }
const kind = k => k.split('@')[0].replace(/[:_\-]?\d+.*$/, '');
const by = {}; for (const d of diff) { const t = kind(d.k); by[t] = by[t] || { n: 0, xz: 0, y: 0, ix: 0, maxDym: 0 }; by[t].n++; if (d.xz) by[t].xz++; if (d.y) by[t].y++; if (d.ix) by[t].ix++; by[t].maxDym = Math.max(by[t].maxDym, Math.abs(d.dym)); }
console.log('meshes A ' + A.length + ', B ' + B.length + '; only in A ' + onlyA.length + ', only in B ' + onlyB.length + '; same key, different ' + diff.length);
console.log('by kind: ' + JSON.stringify(by));
console.log('first 12 different:\n' + diff.slice(0, 12).map(d => '  ' + JSON.stringify(d)).join('\n'));
if (onlyA.length) console.log('only in A (first 6): ' + onlyA.slice(0, 6).map(x => x.k).join(' '));
if (onlyB.length) console.log('only in B (first 6): ' + onlyB.slice(0, 6).map(x => x.k).join(' '));
