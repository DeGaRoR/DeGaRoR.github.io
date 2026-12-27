// surf_cmp.js <A.json> <B.json> [label]  -> one line per probe: IDENTICAL, or the first diff (point, A's answer, B's answer).
// Answers are "surface,marginGrass,premises.surfaceAt,shoulderAt". Exit 1 on any diff or a probe missing on one side.
const fs = require('fs'), [Af, Bf, lab] = process.argv.slice(2), A = JSON.parse(fs.readFileSync(Af)), B = JSON.parse(fs.readFileSync(Bf));
let bad = 0, n = 0, ans = 0; const names = [...new Set(Object.keys(A.probes).concat(Object.keys(B.probes)))];
for (const k of names) { const a = A.probes[k], b = B.probes[k]; n++;
  if (!a || !b) { bad++; console.log((lab || '') + ' ' + k + ': MISSING on ' + (a ? 'B' : 'A')); continue; }
  if (a.n !== b.n) { bad++; console.log((lab || '') + ' ' + k + ': COUNT ' + a.n + ' vs ' + b.n); continue; }
  ans += a.n;
  if (a.hash === b.hash) { console.log((lab || '') + ' ' + k + ': identical (' + a.n + ' answers)'); continue; }
  let i = 0; while (i < a.n && a.v[i] === b.v[i]) i++; let d = 0; for (let j = 0; j < a.n; j++) if (a.v[j] !== b.v[j]) d++;
  bad++; console.log((lab || '') + ' ' + k + ': DIFF ' + d + ' of ' + a.n + ', first at #' + i + ' (' + a.pts[i] + '): A ' + a.v[i] + ' | B ' + b.v[i]); }
console.log((lab || '') + ' SUMMARY ' + (bad ? 'DIFF ' + bad + ' of ' + n + ' probes' : 'IDENTICAL ' + n + ' probes, ' + ans + ' answers') + ' | info A ' + JSON.stringify(A.info).slice(0, 300) + ' | info B ' + JSON.stringify(B.info).slice(0, 300));
process.exit(bad ? 1 : 0);
