// usage: node ws526_row.js <n> <name> <log> [csv]  -> one summary row (data read from pilot_trace's log + its 0.1 s CSV)
const fs = require('fs'); const [n, name, logf, csvf] = process.argv.slice(2);
const log = fs.existsSync(logf) ? fs.readFileSync(logf, 'utf8') : ''; const L = log.split('\n');
const exitL = (L.find(l => l.startsWith('## exit')) || '## no exit line (still running or killed)').replace('## ', '');
const phases = (L.find(l => /^\s*ROLL@/.test(l)) || '').trim();
const to = (L.find(l => /^\s*take-off:/.test(l)) || '').trim();
const flags = L.filter(l => /^\s*!|abort|refus|cannot|can't|not take off|no lift|ERROR|Error/i.test(l) && !/^\{/.test(l)).map(s => s.trim()).slice(0, 8);
let J = null; for (let i = L.length - 1; i >= 0; i--) if (L[i].startsWith('{')) { try { J = JSON.parse(L[i]); } catch (e) {} break; }
let fp = null, lo = null, pmax = null, Vlo = null, dist = 0, px = null, pz = null;
if (csvf && fs.existsSync(csvf)) {
  const rows = fs.readFileSync(csvf, 'utf8').trim().split('\n'); const h = rows[0].split(','); const c = k => h.indexOf(k);
  const R = rows.slice(1).map(r => r.split(','));
  const thmax = Math.max(...R.slice(0, 600).map(r => +r[c('thr')] || 0));
  for (const r of R) { const t = +r[c('t')], th = +r[c('thr')], on = +r[c('onG')];
    if (fp === null && th >= thmax - 1e-6 && thmax > 0) fp = t;
    const x = +r[c('x')], z = +r[c('z')]; if (fp !== null) { if (px !== null) dist += Math.hypot(x - px, z - pz); px = x; pz = z; }
    if (lo === null && fp !== null && !(on > 0)) { lo = t; Vlo = +r[c('V')]; break; }
    if (on > 0) { const p = +r[c('pitch')]; if (pmax === null || p > pmax) pmax = p; } }
  if (lo === null) Vlo = null;
  var thTxt = 'full power thr ' + thmax.toFixed(2);
}
const run = (to.match(/run (\d+) m/) || [])[1], vlo = (to.match(/lift-off ([\d.]+) m\/s/) || [])[1];
const verdict = !log ? 'NO LOG' : (to && lo !== null) ? 'TAKES OFF' : (lo === null && csvf && fs.existsSync(csvf)) ? 'NO LIFT-OFF in the trace' : to ? 'take-off line printed (trace not read)' : 'NO take-off line';
console.log([n, name, verdict, 'run ' + (run ?? '-') + ' m (tool) / ' + (lo != null ? dist.toFixed(0) + ' m (csv path, full power -> lift-off)' : '-'), 'Vlo ' + (vlo ?? (Vlo != null ? Vlo.toFixed(1) + ' (csv)' : '-')) + ' m/s',
  'full power -> lift-off ' + (fp != null && lo != null ? (lo - fp).toFixed(1) + ' s (' + fp.toFixed(1) + ' -> ' + lo.toFixed(1) + ')' : '-') + (typeof thTxt !== 'undefined' ? ' [' + thTxt + ']' : ''),
  'max nose-up pitch on the ground roll ' + (pmax != null ? pmax.toFixed(1) + ' deg' : '-'), exitL].join(' | '));
if (phases) console.log('    phases: ' + phases); if (to) console.log('    ' + to);
for (const f of flags) console.log('    line: ' + f);
if (J && J.end) console.log('    json end: ' + JSON.stringify(J.end));
