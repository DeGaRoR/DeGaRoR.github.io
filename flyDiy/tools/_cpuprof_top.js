// _cpuprof_top.js (Perf Lead 24 Dec, FILL-COST): the top self-time functions of a V8 .cpuprofile (node --cpu-prof), one per line.
//   node tools/_cpuprof_top.js <file.cpuprofile> [N=30] [filter]     filter: only functions whose url contains it (e.g. render_world)
// Prints: self ms, total ms (inclusive, the function's own subtree), name, file:line. A probe's reader, not a gate.
const fs = require('fs');
const [file, nArg, filt] = process.argv.slice(2);
if (!file) { console.error('usage: node tools/_cpuprof_top.js <file.cpuprofile> [N] [filter]'); process.exit(2); }
const P = JSON.parse(fs.readFileSync(file, 'utf8')), N = +nArg || 30;
const byId = new Map(P.nodes.map(n => [n.id, n]));
const dt = new Map();   // node id -> self us
for (let i = 0; i < P.samples.length; i++) { const d = (P.timeDeltas[i + 1] !== undefined ? P.timeDeltas[i + 1] : 0); dt.set(P.samples[i], (dt.get(P.samples[i]) || 0) + d); }
const parent = new Map(); for (const n of P.nodes) for (const c of (n.children || [])) parent.set(c, n.id);
const key = n => n.callFrame.functionName + ' ' + (n.callFrame.url || '').split('/').pop() + ':' + (n.callFrame.lineNumber + 1);
const self = new Map(), tot = new Map();
for (const [id, us] of dt) {
  const n = byId.get(id); self.set(key(n), (self.get(key(n)) || 0) + us);
  const seen = new Set(); let p = id;
  while (p !== undefined) { const k = key(byId.get(p)); if (!seen.has(k)) { seen.add(k); tot.set(k, (tot.get(k) || 0) + us); } p = parent.get(p); }
}
const rows = [...self.keys()].filter(k => !filt || k.includes(filt)).map(k => [k, self.get(k) / 1000, tot.get(k) / 1000]);
const all = [...dt.values()].reduce((a, b) => a + b, 0) / 1000;
console.log('profile ' + file + ': ' + all.toFixed(0) + ' ms sampled');
console.log('-- by self time'); rows.sort((a, b) => b[1] - a[1]).slice(0, N).forEach(r => console.log(r[1].toFixed(1).padStart(9) + ' ' + r[2].toFixed(1).padStart(9) + '  ' + r[0]));
console.log('-- by total time'); rows.sort((a, b) => b[2] - a[2]).slice(0, N).forEach(r => console.log(r[1].toFixed(1).padStart(9) + ' ' + r[2].toFixed(1).padStart(9) + '  ' + r[0]));
