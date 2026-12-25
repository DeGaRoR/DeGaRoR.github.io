// fixdiff.js (* Livery, WS-626 / ENGCONFIG "the cards"): engconfig_fixtures.js's own bake of each layout against its saved
// file, field by field (the tool only says DIFFERS).      node fixdiff.js <tree>/flyDiy [keys...]
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = process.argv[2], EF = require(path.join(ROOT, 'tools', 'engconfig_fixtures.js'));
const keys = process.argv.slice(3).length ? process.argv.slice(3) : Object.keys(EF.FIX);
for (const k of keys) {
  const b = EF.bake(k), env = { what: b.what, v: b.v, name: b.name, spec: b.spec };
  const saved = JSON.parse(fs.readFileSync(EF.fileOf(k), 'utf8')), out = [];
  const walk = (a, s, p) => { if (JSON.stringify(a) === JSON.stringify(s)) return;
    if (a && s && typeof a === 'object' && typeof s === 'object') { for (const q of new Set([...Object.keys(a), ...Object.keys(s)])) walk(a[q], s[q], p + '.' + q); return; }
    out.push(p + ': bake ' + String(JSON.stringify(a)).slice(0, 110) + '  saved ' + String(JSON.stringify(s)).slice(0, 110)); };
  walk(env, saved, k);
  console.log(k + ': ' + out.length + ' differences' + (b.errors.length ? '  (join errors: ' + b.errors.join('; ') + ')' : ''));
  for (const l of out.slice(0, 40)) console.log('  ' + l);
}
