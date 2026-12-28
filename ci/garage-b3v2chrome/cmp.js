// byte-equality table of the craftshadow strips, pairs from argv[3] ('a:b,c:d'), same file name after the tag;
// then every JSON's rows: the cache's bc and the shadow fold as built (cabinFolds, cabinOut, verts, cabinVerts)
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const d = process.argv[2], files = fs.readdirSync(d).filter(f => f.endsWith('.png'));
const sha = f => crypto.createHash('sha1').update(fs.readFileSync(path.join(d, f))).digest('hex').slice(0, 12);
const PAIRS = (process.argv[3] || 'auto:dial,auto:auto2,tauto:tdial').split(',').map(p => p.split(':'));
for (const [a, b] of PAIRS) {
  const A = files.filter(f => f.startsWith(a + '_')); let same = 0, diff = 0, miss = 0;
  for (const f of A) { const g = b + f.slice(a.length); if (!files.includes(g)) { miss++; console.log('  MISSING ' + g); continue; }
    const x = sha(f), y = sha(g); if (x === y) same++; else { diff++; console.log('  DIFF ' + f + ' ' + x + ' vs ' + g + ' ' + y); } }
  console.log('PAIR ' + a + ' vs ' + b + ': ' + A.length + ' frames, ' + same + ' identical, ' + diff + ' differ, ' + miss + ' missing' + (A.length ? '' : '  (NO FRAMES: void)'));
}
for (const f of fs.readdirSync(d).filter(f => f.endsWith('.json'))) {
  try {
    const j = JSON.parse(fs.readFileSync(path.join(d, f), 'utf8'));
    const rows = Array.isArray(j) ? j : (j.rows || j.frames || []);
    const fold = rows.map(r => r && r.fold ? { cabinFolds: r.fold.cabinFolds, cabinOut: r.fold.cabinOut, verts: r.fold.verts, cabinVerts: r.fold.cabinVerts } : null);
    console.log('JSON ' + f + ': ' + rows.length + ' rows; bc ' + JSON.stringify(rows.map(r => r && r.bc)).slice(0, 300));
    console.log('FOLD ' + f + ': ' + JSON.stringify(fold).slice(0, 600));
  } catch (e) { console.log('JSON ' + f + ' unreadable: ' + e.message); }
}
