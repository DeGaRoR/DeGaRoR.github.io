// deform-w4-compk (1) the census table from two census logs: node cen_tab.js master.log card.log
// Selected: a build whose card frame has any member with kFl (the carbon rows' flight floor), or any member whose mat is
// 'glass' (for reference). Per build, master | card: substeps (flight) / substepsTrue; per class: min and median of
// k_flight / k_true; and, member by member (same index, same ends), card flight k / master flight k: its min per class.
// FLAG: card flight substeps > master's, or card flight substeps > 200 (the true step returned to the flight).
const fs = require('fs'); const rd = f => { const m = new Map(); for (const l of fs.readFileSync(f, 'utf8').split('\n')) if (l.startsWith('CENSUS ')) { const o = JSON.parse(l.slice(7)); m.set(o.file, o); } return m; };
const M = rd(process.argv[2]), K = rd(process.argv[3]);
const med = a => { const s = a.slice().sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : NaN; };
const f3 = x => isFinite(x) ? x.toFixed(3) : '-';
const errs = [...K.values()].filter(o => o.err).map(o => o.file + ': ' + o.err), errsM = [...M.values()].filter(o => o.err).map(o => o.file + ': ' + o.err);
let flags = [], sel = [];
for (const [file, k] of K) { if (k.err) continue; const m = M.get(file); const nFl = k.b.filter(b => b[6] > 0).length, nGl = k.b.filter(b => b[3] === 'glass').length;
  if (!nFl && !nGl) continue; sel.push(file);
  const mats = {}; for (const b of k.b) if (b[6] > 0) mats[b[3] + '/' + b[2]] = (mats[b[3] + '/' + b[2]] || 0) + 1;
  console.log(`\n${file} (${k.name || ''}): members with kFl on the card ${nFl} of ${k.b.length} (by mat/cls: ${Object.entries(mats).map(([a, n]) => a + ' ' + n).join(', ') || 'none'}); glass members ${nGl}`);
  if (!m || m.err) { console.log('  master: ' + (m ? 'ERROR ' + m.err : 'no such file')); continue; }
  console.log(`  substeps flight master ${m.sub} | card ${k.sub};  substepsTrue master ${m.subTrue == null ? '- (= flight)' : m.subTrue} | card ${k.subTrue == null ? '- (= flight)' : k.subTrue}`);
  const same = m.b.length === k.b.length && m.b.every((b, i) => b[0] === k.b[i][0] && b[1] === k.b[i][1]);
  if (!same) console.log(`  (the frames differ: master ${m.b.length} members, card ${k.b.length}; no member-by-member ratio)`);
  const cls = [...new Set(k.b.map(b => b[2]))].sort();
  for (const c of cls) { const r = (B) => B.filter(b => b[2] === c).map(b => b[4] / b[5]);
    const rm = r(m.b), rk = r(k.b); let rr = '';
    if (same) { const q = []; k.b.forEach((b, i) => { if (b[2] === c && m.b[i][4] > 0) q.push(b[4] / m.b[i][4]); }); rr = `; card flight k / master flight k min ${f3(Math.min(...q))}${Math.min(...q) < 1 - 1e-9 ? ' <-- UNDER 1.00' : ''}`; }
    console.log(`  ${c.padEnd(7)} (${rk.length}): k_flight/k_true master min ${f3(Math.min(...rm))} med ${f3(med(rm))} | card min ${f3(Math.min(...rk))} med ${f3(med(rk))}${rr}`); }
  if (k.sub > m.sub) flags.push(`${file}: flight substeps rise ${m.sub} -> ${k.sub}`);
  if (k.sub > 200) flags.push(`${file}: card flight substeps ${k.sub} > 200 (the true step in the flight)`);
}
console.log(`\nselected ${sel.length} of ${K.size} files (card frames with kFl or glass members)`);
console.log('FLAGS: ' + (flags.length ? '\n  ' + flags.join('\n  ') : 'none'));
console.log('load errors on the card: ' + (errs.length ? '\n  ' + errs.join('\n  ') : 'none'));
console.log('load errors on master: ' + (errsM.length ? '\n  ' + errsM.join('\n  ') : 'none'));
