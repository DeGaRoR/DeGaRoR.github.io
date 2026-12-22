// R.folded per build / case / group from the probe JSONs (FOLD records: R.folded/removed/followed of each group with R.folded > 0 at
// each case's end, scheme inh). Glazing = sec 'drawnPane'; door pads = a group whose sec or key contains 'door' and 'pad' (printed so it can be checked)
const fs = require('fs'); let tot = 0, gl = 0, dp = 0; const allSec = new Map();
for (const a of process.argv.slice(2)) { const [k, f] = a.split('='); const J = JSON.parse(fs.readFileSync(f, 'utf8')); const by = {};
  for (const x of J.FOLD) (by[x.case] = by[x.case] || []).push(x);
  console.log(`\n${k}: ${J.FOLD.length} group-records with R.folded > 0`);
  for (const [c, L] of Object.entries(by)) { const s = L.reduce((p, x) => p + x.folded, 0); tot += s;
    console.log(`  ${c}: folded ${s} in ${L.length} groups: ` + L.map(x => `${x.sec}(${x.key}, g${x.gi}) ${x.folded}`).join('; '));
    for (const x of L) { const n = (x.sec + ' ' + x.key).toLowerCase(); if (x.sec === 'drawnPane') gl += x.folded; if (n.includes('door') && n.includes('pad')) dp += x.folded; allSec.set(x.sec + ' / ' + x.key, (allSec.get(x.sec + ' / ' + x.key) || 0) + x.folded); } } }
console.log(`\ntotal folded ${tot}; glazing (sec drawnPane) ${gl}; door pads (sec/key with 'door' and 'pad') ${dp}`);
console.log('by sec / key over all builds and cases: ' + [...allSec].sort((a, b) => b[1] - a[1]).map(([s, n]) => `${s} ${n}`).join('; '));
