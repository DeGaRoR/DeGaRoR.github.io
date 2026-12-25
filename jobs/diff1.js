// diff1.js (* Livery, ENGUNITS reds): one card through the game's load chain with this tree's layers and with the base
// layers (FLYDIY_LAYER_OVERRIDE), and the spec keys that differ.   node diff1.js <tree>/flyDiy <basedir> <card rel path>
'use strict';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const [ROOT, BASE, CARD] = process.argv.slice(2);
if (process.argv[5] === '--one') {
  if (process.argv[6]) process.env.FLYDIY_LAYER_OVERRIDE = process.argv[6]; else delete process.env.FLYDIY_LAYER_OVERRIDE;
  const r = require(path.join(ROOT, 'tools', '_load_build.js')).gameSpecFull(JSON.parse(fs.readFileSync(path.join(ROOT, CARD), 'utf8')));
  process.stdout.write('\u0001' + JSON.stringify(r.spec));
  process.exit(0);
}
const run = ov => { const o = execFileSync(process.execPath, [__filename, ROOT, BASE, CARD, '--one', ov || ''], { maxBuffer: 256 << 20 }).toString();
  return JSON.parse(o.slice(o.indexOf('\u0001') + 1)); };
const A = run(null), B = run(BASE), out = [];
const walk = (a, b, p) => {
  if (JSON.stringify(a) === JSON.stringify(b)) return;
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) walk(a[k], b[k], p + (Array.isArray(a) ? '[' + k + ']' : '.' + k));
    return;
  }
  out.push(p + ': ' + JSON.stringify(a === undefined ? '(absent)' : a).slice(0, 160) + '  base ' + JSON.stringify(b === undefined ? '(absent)' : b).slice(0, 160));
};
walk(A, B, 'spec');
console.log(CARD + ': ' + out.length + ' differences'); for (const l of out.slice(0, 40)) console.log('  ' + l);
