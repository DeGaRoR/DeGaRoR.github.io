// REDS (28 Dec): the job tree's app.js with WS-734's four switches OFF as if ?wreckq=0&tearcpu=0&bindw=0&covershell=0 (never committed).
// Exits 9 unless each of the four switch lines is found exactly once and replaced.
const fs = require('fs'), f = process.argv[2]; let s = fs.readFileSync(f, 'utf8'); let n = 0;
for (const k of ['wreckq', 'tearcpu', 'bindw', 'covershell']) { const a = "try { if (/[?&]" + k + "=0(&|$)/.test(location.search || '')"; const c = s.split(a).length - 1;
  if (c !== 1) { console.log('MUT ' + k + ' found ' + c + 'x'); process.exit(9); } s = s.replace(a, "try { if (true /* REDS all-off: " + k + " */"); n++; }
fs.writeFileSync(f, s); console.log('MUT all-off: ' + n + ' switches off');
