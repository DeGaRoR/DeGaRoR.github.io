// REDS: the paths where two specs differ (a key on one side only included). node ws576d_diff.js A.json B.json
'use strict';
const fs = require('fs'), [a, b] = process.argv.slice(2).map(f => JSON.parse(fs.readFileSync(f, 'utf8')));
const out = [], S = v => v === undefined ? '(absent)' : JSON.stringify(v).slice(0, 110);
const walk = (x, y, p) => {
  if (x && y && typeof x === 'object' && typeof y === 'object' && Array.isArray(x) === Array.isArray(y)) {
    for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) walk(x[k], y[k], p + '.' + k); return; }
  if (JSON.stringify(x) !== JSON.stringify(y)) out.push(p + ': ' + S(x) + '  vs  ' + S(y));
};
walk(a, b, '');
console.log(out.length ? out.join('\n') : 'IDENTICAL');
