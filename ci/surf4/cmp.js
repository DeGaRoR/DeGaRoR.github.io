// cmp.js <A.json> <B.json> [--expect-diff] - surf4 (as surf3c): every phase's answers A vs B, point by point.
// Default: SAME (exit 0) when every phase has the same points and every answer equal; else DIFF (exit 1) with the counts and
// the first 4 differing points per phase. An error on either side, or a phase missing, = ERROR (exit 2).
// --expect-diff (a NEG): CAUGHT (exit 0) when at least one answer differs, else NOT CAUGHT (exit 1).
const fs = require('fs'), [fa, fb, flag] = process.argv.slice(2);
const A = JSON.parse(fs.readFileSync(fa)), B = JSON.parse(fs.readFileSync(fb));
if (A.err || B.err) { console.log('ERROR ' + (A.err ? 'A: ' + A.err.split('\n')[0] : '') + (B.err ? ' B: ' + B.err.split('\n')[0] : '')); process.exit(2); }
let tot = 0, nd = 0, err = 0; const lines = [];
// (surf3c: a point's weather is an index into its file's wx list - resolved before the compare)
const res = (F, p) => JSON.stringify(Array.isArray(p) && F.wx && typeof p[2] === "number" && p[2] >= 0 ? [p[0], p[1], F.wx[p[2]]] : p);
for (const ph of Object.keys(B.ph)) {
  const a = A.ph[ph], b = B.ph[ph];
  if (!a || a.length !== b.length) { err++; lines.push(ph + ': ERROR ' + (a ? a.length + ' points vs ' + b.length : 'missing on A')); continue; }
  let d = 0; const ex = [];
  for (let i = 0; i < b.length; i++) { tot++; const ra = res(A, a[i]), rb = res(B, b[i]); if (ra !== rb) { d++; if (ex.length < 4) ex.push("#" + i + " " + ra + "/" + rb); } }
  nd += d; lines.push(ph + ': ' + b.length + ' points, ' + d + ' differ' + (ex.length ? ' (' + ex.join(', ') + ')' : '') + ' | ms ' + A.ms[ph] + ' / ' + B.ms[ph]);
}
const mk = ' | mut ' + A.mut + ' / ' + B.mut;
if (err) { console.log('ERROR ' + err + ' phases' + mk); lines.forEach(l => console.log('  ' + l)); process.exit(2); }
if (flag === '--expect-diff') { console.log((nd ? 'CAUGHT ' : 'NOT CAUGHT ') + nd + ' of ' + tot + ' answers differ' + mk); lines.forEach(l => console.log('  ' + l)); process.exit(nd ? 0 : 1); }
console.log((nd ? 'DIFF ' : 'SAME ') + nd + ' of ' + tot + ' answers differ' + mk); lines.forEach(l => console.log('  ' + l)); process.exit(nd ? 1 : 0);
