// [CLOUD] DEFORM deform-ws681a cmp.js <O> <cand>: the eqv2 rows of base against <cand> (A or W), one line per differing row and
// one per crash row for W. "A little different" (A0 27 Dec): the same main parts come off (the groups and the cuts), the occupants'
// result the same, the wreck at rest within 3 m, nothing non-finite, sunk or jittering (no node over 1 m/s after 5 s lying on), and
// not clearly softer (breaks under 0.8x base). A crashed shard or a missing row is red, never identical.
'use strict';
const fs = require('fs'), [O, cand] = process.argv.slice(2);
const rd = n => { const m = new Map(); for (let s = 0; s < 4; s++) { const f = O + '/eqv_' + n + '_' + s + '.jsonl'; if (!fs.existsSync(f)) continue;
  for (const l of fs.readFileSync(f, 'utf8').split('\n')) if (l.trim()) { const j = JSON.parse(l); if (j.n != null && j.m) m.set(j.n + ' ' + j.c + ' ' + j.m, j); } } return m; };
const B = rd('base'), X = rd(cand), WANT = +(process.env.EQV_ROWS || 264);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
let ident = 0, diff = 0, little = 0, notLittle = 0; const lines = [];
if (B.size < WANT || X.size < WANT) lines.push('FAIL ROWS: base ' + B.size + ' / ' + cand + ' ' + X.size + ' of ' + WANT + ' expected: a crashed shard is red, never identical');
for (const [k, b] of B) {
  const x = X.get(k);
  if (!x) { lines.push('FAIL MISSING ' + k); continue; }
  if (b.err || x.err) { lines.push('FAIL ERR ' + k + ' base ' + (b.err || 'ok') + ' | ' + cand + ' ' + (x.err || 'ok')); continue; }
  const idt = b.h === x.h && b.y === x.y && b.b === x.b;
  if (idt) ident++; else diff++;
  if (b.m !== 'crash' && idt) continue;
  if (b.m !== 'crash') { lines.push('DIFF ' + k + ' ' + b.f + ': base y ' + b.y + ' b ' + b.b + ' | ' + cand + ' y ' + x.y + ' b ' + x.b + '  (NOT A CRASH: must be identical)'); continue; }
  const dist = b.cg && x.cg ? Math.hypot(b.cg[0] - x.cg[0], b.cg[2] - x.cg[2]) : NaN, why = [];
  if (!same([...(b.gr || [])].sort(), [...(x.gr || [])].sort())) why.push('groups');
  if (!same([...(b.cl || [])].sort(), [...(x.cl || [])].sort())) why.push('cuts');
  if (b.occ !== x.occ) why.push('occupants');
  if (!(dist <= 3)) why.push('rest ' + (isNaN(dist) ? '?' : dist.toFixed(1)) + ' m');
  if (!x.fin) why.push('NON-FINITE');
  if (x.sunk && !b.sunk) why.push('sunk');
  if (x.vmax > 1 && !(b.vmax > 1)) why.push('jitter ' + x.vmax);
  if (x.b < 0.8 * b.b) why.push('SOFTER (breaks ' + x.b + ' < 0.8 x ' + b.b + ')');
  const tag = idt ? 'IDENTICAL' : why.length ? 'NOT-LITTLE' : 'LITTLE';
  if (!idt) { if (why.length) notLittle++; else little++; }
  lines.push(tag.padEnd(10) + ' ' + k + ' ' + b.f + ': b ' + b.b + ' / ' + x.b + ', y ' + b.y + ' / ' + x.y + ', groups ' + (b.gr || []).length + ' / ' + (x.gr || []).length +
    ', cuts ' + (b.cl || []).length + ' / ' + (x.cl || []).length + ', rest apart ' + (isNaN(dist) ? '?' : dist.toFixed(2)) + ' m, occ ' + (b.occ === x.occ ? 'same' : 'DIFF') +
    ', armed (careful) frames in the last 2 s ' + b.armLast2s + ' / ' + x.armLast2s + (why.length ? '  <- ' + why.join(', ') : ''));
}
console.log('base vs ' + cand + ': rows ' + B.size + ' / ' + X.size + ' | identical ' + ident + ' | differ ' + diff + ' (crash: a little ' + little + ', NOT a little ' + notLittle + ')');
for (const l of lines) console.log('  ' + l);
