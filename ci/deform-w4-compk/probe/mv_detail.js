// deform-w4-compk (2) the finer differences: the load rig's worst member moved, the certificate's flown Nz (|d| > 0.005 g), and which builds BROKE UP
const fs = require('fs'); const rd = s => { const m = new Map(); for (const f of s.split(',')) for (const l of fs.readFileSync(f, 'utf8').split('\n')) if (l.startsWith('MOVES ')) { const o = JSON.parse(l.slice(6)); m.set(o.file, o); } return m; };
const M = rd(process.argv[2]), K = rd(process.argv[3]); const v = {};
for (const [f, k] of K) { const m = M.get(f);
  for (const g of ['g38', 'g57']) { const a = m[g], b = k[g]; v[g + ' ' + a.verdict + ' -> ' + b.verdict] = (v[g + ' ' + a.verdict + ' -> ' + b.verdict] || 0) + 1;
    if (a.verdict === 'BROKE UP' || b.verdict === 'BROKE UP') console.log(`broke up ${g}: ${f} master ${a.verdict}${a.fb ? ' first ' + a.fb.cls + '/' + a.fb.mat + ' ' + a.fb.tags + ' by ' + a.fb.how : ''} | card ${b.verdict}${b.fb ? ' first ' + b.fb.cls + '/' + b.fb.mat + ' ' + b.fb.tags + ' by ' + b.fb.how : ''}`);
    if (a.worst && b.worst && a.worst.tags !== b.worst.tags) console.log(`worst member moved ${g}: ${f} ${a.worst.tags} -> ${b.worst.tags}`); }
  if (Math.abs(m.cert.flownNz - k.cert.flownNz) > 0.005) console.log(`cert flown Nz: ${f} ${m.cert.flownNz.toFixed(3)} -> ${k.cert.flownNz.toFixed(3)} (reached ${m.cert.flownReached} -> ${k.cert.flownReached})`); }
console.log('verdict pairs (master -> card): ' + JSON.stringify(v));
