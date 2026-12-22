// rows that differ between the card's log and master's: verdict rows only (ok / FAIL / NOTE / PASS rows and GATE lines), compared as
// whole lines; a row present on one side only (or with any different word) is printed from both sides, in order
const fs = require('fs'); const [,, a, b, title] = process.argv;
const rows = f => fs.readFileSync(f, 'utf8').split('\n').filter(l => /^\s*(ok|FAIL|NOTE|PASS)\s/.test(l) || /^GATE /.test(l));
const A = rows(a), B = rows(b), SA = new Set(A), SB = new Set(B);
const oa = A.filter(l => !SB.has(l)), ob = B.filter(l => !SA.has(l));
console.log(`--- ${title}: ${A.length} card rows, ${B.length} master rows; ${oa.length} card rows not on master, ${ob.length} master rows not on the card`);
for (const l of oa) console.log('card  : ' + l); for (const l of ob) console.log('master: ' + l);
