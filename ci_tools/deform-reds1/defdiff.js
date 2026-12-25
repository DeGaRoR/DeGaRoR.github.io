// the paths where two dumped defs differ (first 25 per build): node defdiff.js <dirA> <dirB>
const fs = require('fs'), path = require('path');
const [A, B] = process.argv.slice(2);
const walk = (a, b, p, out) => { if (out.length >= 25) return;
  if (a === b) return;
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const ks = new Set(Object.keys(a).concat(Object.keys(b)));
    for (const k of ks) walk(a[k], b[k], p + '.' + k, out);
    return; }
  if (typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) < 1e-12) return;
  out.push(p + ': ' + JSON.stringify(a === undefined ? '(absent)' : a).slice(0, 60) + ' -> ' + JSON.stringify(b === undefined ? '(absent)' : b).slice(0, 60)); };
for (const f of fs.readdirSync(A).filter(f => f.endsWith('.def.json'))) {
  if (!fs.existsSync(path.join(B, f))) continue;
  const a = JSON.parse(fs.readFileSync(path.join(A, f), 'utf8')), b = JSON.parse(fs.readFileSync(path.join(B, f), 'utf8'));
  const out = []; walk(a, b, '', out);
  // a coarse map of where: top-level keys that differ
  const top = Object.keys(Object.assign({}, a, b)).filter(k => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
  console.log('== ' + f + ': top keys moved [' + top.join(', ') + ']'); for (const l of out) console.log('   ' + l);
}
