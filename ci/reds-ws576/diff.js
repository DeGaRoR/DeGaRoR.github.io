// REDS probe (never to land): the paths where two CAGE_JOIN exports differ. node diff.js A.json B.json
'use strict';
const fs = require('fs'), [a, b] = process.argv.slice(2).map(f => JSON.parse(fs.readFileSync(f, 'utf8')));
const out = [];
const walk = (x, y, p) => {
  if (out.length > 60) return;
  if (typeof x !== typeof y || Array.isArray(x) !== Array.isArray(y) || x === null || y === null || typeof x !== 'object') {
    if (JSON.stringify(x) !== JSON.stringify(y)) out.push(p + ': ' + JSON.stringify(x).slice(0, 120) + '  vs  ' + JSON.stringify(y).slice(0, 120));
    return; }
  for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) walk(x[k], y[k], p + '.' + k);
};
walk(a, b, '');
console.log(out.length ? out.join('\n') : 'IDENTICAL');
