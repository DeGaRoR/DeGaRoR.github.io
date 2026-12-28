// crashwin.js <flybench out dir>: per view window [tA,tB], did a crash event (the flight log) come before tB (a wreck measured)? (Perf Lead 24 Dec)
const fs = require('fs'), path = require('path'), D = process.argv[2];
const L = fs.readFileSync(path.join(D, 'flights.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
for (const r of L) {
  const f = path.join(D, r.rel + '_r1.flightlog.json'); if (!fs.existsSync(f)) { console.log(r.rel, 'no log'); continue; }
  const ev = JSON.parse(fs.readFileSync(f, 'utf8')).events.filter(e => e[1] === 'crash' || e[1] === 'flight');
  const cr = ev.filter(e => e[1] === 'crash').map(e => e[0]);
  const fl = ev.filter(e => e[1] === 'flight').map(e => e[0]);
  console.log(r.rel, 'crash events at', cr.map(t => (t / 1000).toFixed(1)).join(' ') || 'none', '| flight starts', fl.map(t => (t / 1000).toFixed(1)).join(' '));
  if (cr.length) console.log('   first crash:', JSON.stringify(JSON.parse(fs.readFileSync(f, 'utf8')).events.find(e => e[1] === 'crash')).slice(0, 260));
  for (const [v, o] of Object.entries(r.views || {})) for (const [i, b] of (o.base || []).entries()) {
    const before = cr.filter(t => t < b.tB), inside = cr.filter(t => t >= b.tA && t < b.tB);
    console.log('  ', v.padEnd(12), 'w' + i, (b.tA / 1000).toFixed(1) + '-' + (b.tB / 1000).toFixed(1) + ' s', before.length ? (inside.length ? 'CRASH INSIDE' : 'WRECK (crashed at ' + (before[0] / 1000).toFixed(1) + ')') : 'clean', 'draws', b.draws, 'work', b.work, 's30', b.steady30);
  }
}
