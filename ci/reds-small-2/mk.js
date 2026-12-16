const fs = require('fs'), [src, out] = process.argv.slice(2), s = fs.readFileSync(src, 'utf8');
const M = { radius: ['if (P !== first && upper(P) > r2) scan(P);', 'if (P !== first && upper(P) > 2 * r2) scan(P);'], box: ['by = Math.max(by, b[4]);', ''],
  cap: ['performance.now() - t0 >= 4) break;', 'performance.now() - t0 >= 4) continue;'] };
for (const k in M) { if (s.split(M[k][0]).length !== 2) throw new Error('anchor ' + k); fs.writeFileSync(out + '/mut_' + k + '.js', s.replace(M[k][0], () => M[k][1])); }
