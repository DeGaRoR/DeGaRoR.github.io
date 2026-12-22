// deform-w4-compk (2) the moves table: node mv_tab.js "<master logs, comma>" "<card logs, comma>"; one row per build, master | card
const fs = require('fs'); const rd = s => { const m = new Map(); for (const f of s.split(',')) for (const l of fs.readFileSync(f, 'utf8').split('\n')) if (l.startsWith('MOVES ')) { const o = JSON.parse(l.slice(6)); m.set(o.file, o); } return m; };
const M = rd(process.argv[2]), K = rd(process.argv[3]);
const f2 = x => x == null ? '-' : (+x).toFixed(2);
const lv = o => o.dcLevels ? `pass ${o.dcLevels.pass || 0} warn ${o.dcLevels.warn || 0} fail ${o.dcLevels.fail || 0}` : (o.dcErr ? 'ERR ' + o.dcErr : '-');
const lt = r => !r ? '-' : `${r.verdict}${r.done ? '' : ' (not done)'}, breaks ${r.breaks}, set ${r.set}` + (r.fb ? `, first break ${r.fb.cls}/${r.fb.mat} ${r.fb.tags} by ${r.fb.how} at ${f2(r.breakAt)}` : '') + (r.worst ? `, worst ${r.worst.cls}/${r.worst.mat} ${r.worst.tags} (ult yield ${f2(r.worst.ultYield)}, ult pct ${f2(r.worst.ultPct)})` : '');
const ct = c => !c ? '-' : `limit ${f2(c.limit)} g, ult ${f2(c.ult)} g, flown ${f2(c.flownNz)} g (reached ${c.flownReached}), drop ${f2(c.dropNz)} g`;
let diffs = [];
for (const [file, k] of K) { const m = M.get(file) || {};
  console.log(`\n${file} (${k.name || ''})`);
  for (const [nm, mv, kv] of [['DESIGNCHECK', lv(m), lv(k)], ['certificate', m.err ? 'ERR ' + m.err : ct(m.cert), k.err ? 'ERR ' + k.err : ct(k.cert)], ['load 3.8 g', lt(m.g38), lt(k.g38)], ['load 5.7 g', lt(m.g57), lt(k.g57)]]) {
    console.log(`  ${nm.padEnd(12)} master: ${mv}\n  ${''.padEnd(12)} card:   ${kv}`); }
  if (m.dc !== k.dc) { const a = (m.dc || '').split(' '), b = (k.dc || '').split(' '); console.log(`  DESIGNCHECK rows that differ: master ${a.filter(x => !b.includes(x)).join(' ') || '-'} | card ${b.filter(x => !a.includes(x)).join(' ') || '-'}`); }
  const ch = []; if ((m.g38 || {}).verdict !== (k.g38 || {}).verdict) ch.push(`3.8 g ${(m.g38 || {}).verdict} -> ${(k.g38 || {}).verdict}`); if ((m.g57 || {}).verdict !== (k.g57 || {}).verdict) ch.push(`5.7 g ${(m.g57 || {}).verdict} -> ${(k.g57 || {}).verdict}`);
  if (lv(m) !== lv(k)) ch.push(`DESIGNCHECK ${lv(m)} -> ${lv(k)}`); if (m.cert && k.cert && (m.cert.limit !== k.cert.limit)) ch.push(`cert limit ${m.cert.limit} -> ${k.cert.limit}`);
  if (ch.length) diffs.push(`${file}: ${ch.join('; ')}`); }
console.log(`\n${K.size} builds (card), ${M.size} (master). Changed verdicts / levels:` + (diffs.length ? '\n  ' + diffs.join('\n  ') : ' none'));
