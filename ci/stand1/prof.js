// prof.js <dir with .cpuprofile> [top=30] - stand-1: the self time per function (name, file, line) over every profile in the
// folder, the top `top`, with its share of the profiled time. (* Engines · heat, 28 Dec 2026)
const fs = require('fs'), path = require('path');
const [dir, topA] = process.argv.slice(2), TOP = +(topA || 30);
for (const f of fs.readdirSync(dir).filter(n => n.endsWith('.cpuprofile'))) {
  const P = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')), byId = new Map(P.nodes.map(n => [n.id, n])), self = new Map();
  const dt = P.timeDeltas || [], S = P.samples || [];
  let tot = 0;
  for (let i = 0; i < S.length; i++) { const n = byId.get(S[i]), d = (dt[i] || 0) / 1000; tot += d; if (!n) continue;
    const cf = n.callFrame, k = (cf.functionName || '(anon)') + ' ' + path.basename(cf.url || '') + ':' + (cf.lineNumber + 1);
    self.set(k, (self.get(k) || 0) + d); }
  console.log('== ' + f + ' total ' + tot.toFixed(0) + ' ms');
  for (const [k, ms] of [...self].sort((a, b) => b[1] - a[1]).slice(0, TOP)) console.log('  ' + ms.toFixed(1).padStart(8) + ' ms ' + (100 * ms / tot).toFixed(1).padStart(5) + ' %  ' + k);
}
