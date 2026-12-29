#!/usr/bin/env node
// w8probe: the self time by function of a .cpuprofile (node --cpu-prof), the top N, with its source line
//   node ci/w8probe/prof.js <file.cpuprofile> [N]
'use strict';
const fs = require('fs');
const P = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), N = +(process.argv[3] || 25);
const byId = new Map(P.nodes.map(n => [n.id, n])), self = new Map();
const dt = P.timeDeltas || [];
for (let i = 0; i < P.samples.length; i++) { const n = byId.get(P.samples[i]); if (!n) continue;
  const f = n.callFrame, k = `${f.functionName || '(anon)'} ${(f.url || '').split(/[\\/]/).pop()}:${f.lineNumber + 1}`;
  self.set(k, (self.get(k) || 0) + (dt[i] || 0)); }
const tot = [...self.values()].reduce((a, b) => a + b, 0);
const rows = [...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, N);
console.log(`total ${(tot / 1000).toFixed(0)} ms sampled`);
for (const [k, us] of rows) console.log(`${(100 * us / tot).toFixed(1).padStart(5)} %  ${(us / 1000).toFixed(0).padStart(7)} ms  ${k}`);
