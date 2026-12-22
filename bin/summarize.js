// usage: node summarize.js <run.log> <GATE,GATE,...> [label]
// verdicts only from each gate's own `GATE <ID>: PASS|FAIL|SKIP` line, per shard; else NO VERDICT
const fs = require('fs');
const [log, list] = process.argv.slice(2);
const txt = fs.existsSync(log) ? fs.readFileSync(log, 'utf8') : '';
const ids = list.split(',').filter(Boolean);
// split the log into gate sections: "=== ID ===" up to the next "=== X ===" or the summary
const secs = {};
const re = /^=== (\S+) ===$/gm; let m; const marks = [];
while ((m = re.exec(txt))) marks.push({ id: m[1], at: m.index });
const endAt = (() => { const i = txt.indexOf('──────── summary ────────'); return i < 0 ? txt.length : i; })();
marks.forEach((k, i) => { secs[k.id] = txt.slice(k.at, i + 1 < marks.length ? marks[i + 1].at : endAt); });
const out = []; const tot = { PASS: 0, FAIL: 0, 'NO VERDICT': 0, SKIPPED: 0 };
for (const id of ids) {
  const s = secs[id];
  if (s === undefined) { out.push(`${id} NO VERDICT (no section in the log: not run or cut)`); tot['NO VERDICT']++; continue; }
  const shardParts = s.split(/^--- shard /m);
  const parts = shardParts.length > 1 ? shardParts.slice(1).map(p => '--- shard ' + p) : [s];
  const vs = parts.map(p => {
    const esc = id.replace(/[-]/g, '\\-');
    let g = new RegExp(`^GATE ${esc}: (PASS|FAIL|SKIP)\\b.*$`, 'm').exec(p); if (!g) { const g2 = new RegExp(`^GATE ${esc}: \\d+ (FAIL)\\b.*$`, 'm').exec(p); if (g2) g = g2; }
    const cut = /ETIMEDOUT|\[spawn error\]/.test(p);
    const thr = /^\s*(TypeError|ReferenceError|RangeError|SyntaxError|Error)[: ]/m.test(p) && !g;
    const killed = /\(exit code null\)/.test(p);
    if (!g) return { v: 'NO VERDICT', why: cut ? 'ETIMEDOUT/kill (CUT)' : killed ? 'killed (exit code null, no GATE line)' : thr ? 'THROW' : 'missing GATE line' };
    return { v: g[1] === 'SKIP' ? 'SKIPPED' : g[1], line: g[0] };
  });
  let v = vs.some(x => x.v === 'FAIL') ? 'FAIL' : vs.some(x => x.v === 'NO VERDICT') ? 'NO VERDICT' : vs.every(x => x.v === 'SKIPPED') ? 'SKIPPED' : 'PASS';
  const fails = s.split('\n').filter(l => /^\s*FAIL\b/.test(l));
  let extra = '';
  if (vs.length > 1) extra += ` [${vs.length} shards: ${vs.map(x => x.v).join(' ')}]`;
  if (v === 'NO VERDICT') extra += ' (' + vs.filter(x => x.v === 'NO VERDICT').map(x => x.why).join('; ') + ')';
  if (fails.length) extra += ` | first failing line: ${fails[0].trim()}`;
  out.push(`${id} ${v}${extra}`); tot[v]++;
  if (fails.length) { out.push(`  FAIL rows (${fails.length}), word for word:`); fails.forEach(f => out.push('    ' + f.trim())); }
}
out.push('');
out.push(`TOTALS: ${tot.PASS} PASS, ${tot.FAIL} FAIL, ${tot['NO VERDICT']} NO VERDICT, ${tot.SKIPPED} SKIPPED (of ${ids.length})`);
console.log(out.join('\n'));
