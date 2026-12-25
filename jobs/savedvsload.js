// savedvsload.js (* Livery, ENGCONFIG reds): a saved fixture's spec against the game's load of it (gameSpecFull), field by field.
//   node savedvsload.js <tree>/flyDiy <fixture rel path>...
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = process.argv[2], LB = require(path.join(ROOT, 'tools', '_load_build.js'));
for (const rel of process.argv.slice(3)) {
  const j = JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8')), saved = j.spec || j;
  const r = LB.gameSpecFull(JSON.parse(JSON.stringify(j))), out = [];
  const walk = (a, b, p) => { if (JSON.stringify(a) === JSON.stringify(b)) return;
    if (a && b && typeof a === 'object' && typeof b === 'object') { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) walk(a[k], b[k], p + '.' + k); return; }
    out.push(p + ': load ' + String(JSON.stringify(a)).slice(0, 110) + '  saved ' + String(JSON.stringify(b)).slice(0, 110)); };
  walk(r.spec, saved, 'spec');
  console.log(rel + ': ' + out.length + ' differences'); for (const l of out.slice(0, 30)) console.log('  ' + l);
}
