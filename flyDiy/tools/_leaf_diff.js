// _leaf_diff.js A.json B.json [max] - every differing leaf path (numbers: exact), grouped by top branch, counts first
'use strict';
const fs = require('fs'); const [a, b, mx] = process.argv.slice(2); const A = JSON.parse(fs.readFileSync(a)), B = JSON.parse(fs.readFileSync(b));
const out = []; const walk = (x, y, p) => {
  if (x === y) return; const tx = Array.isArray(x) ? 'arr' : typeof x, ty = Array.isArray(y) ? 'arr' : typeof y;
  if (x && y && tx === 'object' && ty === 'object') { for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) walk(x[k], y[k], p + '.' + k); return; }
  if (tx === 'arr' && ty === 'arr') { if (x.length !== y.length) out.push(p + ' length ' + x.length + ' -> ' + y.length);
    for (let i = 0; i < Math.min(x.length, y.length); i++) walk(x[i], y[i], p + '[' + i + ']'); return; }
  out.push(p + ' : ' + JSON.stringify(x === undefined ? '(absent)' : x).slice(0, 80) + ' -> ' + JSON.stringify(y === undefined ? '(absent)' : y).slice(0, 80)); };
walk(A, B, '');
const top = {}; for (const l of out) { const k = l.split(/[.\[ ]/).slice(1, 3).join('.'); top[k] = (top[k] || 0) + 1; }
console.log('DIFFERING LEAVES:', out.length); for (const [k, n] of Object.entries(top)) console.log('  ' + k + ': ' + n);
console.log(out.slice(0, +mx || 400).join('\n')); if (out.length > (+mx || 400)) console.log('... ' + (out.length - (+mx || 400)) + ' more');
