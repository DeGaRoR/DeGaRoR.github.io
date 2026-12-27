// surf_cmp.js <A.json> <B.json> [label] -> one line per probe: identical, or the first diff (point, A's answer, B's answer).
// Answers: "surface,marginGrass,premises.surfaceAt,shoulderAt". EXIT: 0 every probe identical; 1 at least one probe DIFFERS
// (and nothing broke); 2 ERROR - a file missing or unreadable, a harness error on either side, a probe missing, the premises
// not probed. A crash is never a pass and never a NEG: run.sh counts a mutant caught only on exit 1 with >= 1 DIFF line.
const fs = require('fs'), [Af, Bf, lab] = process.argv.slice(2), L = lab || '';
let A, B; try { A = JSON.parse(fs.readFileSync(Af)); B = JSON.parse(fs.readFileSync(Bf)); }
catch (e) { console.log(L + ' ERROR reading the answers: ' + String(e.message).slice(0, 200)); process.exit(2); }
const errs = [].concat((A.errors || []).map(e => 'A ' + e), (B.errors || []).map(e => 'B ' + e));
if (!A.info || !A.info.premisesProbed) errs.push('A: premises not probed'); if (!B.info || !B.info.premisesProbed) errs.push('B: premises not probed');
let diff = 0, n = 0, ans = 0, miss = 0; const names = [...new Set(Object.keys(A.probes).concat(Object.keys(B.probes)))];
for (const k of names) { const a = A.probes[k], b = B.probes[k]; n++;
  if (!a || !b) { miss++; console.log(L + ' ' + k + ': MISSING on ' + (a ? 'B' : 'A')); continue; }
  if (a.n !== b.n) { miss++; console.log(L + ' ' + k + ': COUNT ' + a.n + ' vs ' + b.n); continue; }
  ans += a.n;
  if (a.hash === b.hash) { console.log(L + ' ' + k + ': identical (' + a.n + ' answers)'); continue; }
  let i = 0; while (i < a.n && a.v[i] === b.v[i]) i++; let d = 0; for (let j = 0; j < a.n; j++) if (a.v[j] !== b.v[j]) d++;
  diff++; console.log(L + ' ' + k + ': DIFF ' + d + ' of ' + a.n + ', first at #' + i + ' (' + a.pts[i] + '): A ' + a.v[i] + ' | B ' + b.v[i]); }
// how much the premises' readers actually answered (not all "-9" / "-"): a probe set that never touches a premises surface or shoulder proves little
const cnt = (P, f) => { let s = 0, h = 0, g = 0; for (const p of Object.values(P.probes)) for (const v of p.v) { const q = v.split(','); if (+q[2] >= 0) s++; if (q[3] !== '-') h++; if (q[1] === '1') g++; } return [s, h, g]; };
const [sA, hA, gA] = cnt(A, 0);
for (const e of errs) console.log(L + ' ERROR ' + e.slice(0, 300));
const code = errs.length || miss ? 2 : diff ? 1 : 0;
console.log(L + ' SUMMARY ' + (code === 2 ? 'ERROR (' + errs.length + ' harness errors, ' + miss + ' probes missing)' : code === 1 ? 'DIFF ' + diff + ' of ' + n + ' probes' : 'IDENTICAL ' + n + ' probes, ' + ans + ' answers')
  + ' | answers on a premises surface ' + sA + ', on a shoulder ' + hA + ', giving way ' + gA + ' | info A ' + JSON.stringify(A.info).slice(0, 300));
process.exit(code);
