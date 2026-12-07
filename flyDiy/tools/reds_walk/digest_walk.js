// BIT-PINS walker: every first-parent commit in <from>..<to> where a gate's printed digest table changes, and which rows.
// The core is assembled from src/core (MANIFEST.core order) at each commit, so unbuilt merges are read right.
// node digest_walk.js <sparse worktree> <from> <to> <tag> -- <cmd run in flyDiy, prints the table>
// Bisects change points (equal ends = no change between them, the usual assumption). Restores <to> at the end.
const cp = require('child_process'), fs = require('fs'), path = require('path');
const a = process.argv.slice(2), dd = a.indexOf('--');
const [WT, FROM, TO, TAG] = a.slice(0, dd), CMD = a.slice(dd + 1).join(' ');
const FD = path.join(WT, 'flyDiy'), OUTD = path.resolve(process.env.WALK_OUT || 'walk_out', TAG); fs.mkdirSync(OUTD, { recursive: true });
const git = s => cp.execSync('git -C ' + WT + ' ' + s, { maxBuffer: 1 << 30 }).toString();
const L = [FROM].concat(git('rev-list --first-parent --reverse ' + FROM + '..' + TO).trim().split('\n')).map(s => s.slice(0, 9));
console.log(TAG + ': ' + L.length + ' first-parent commits ' + FROM + '..' + TO + ' | ' + CMD);
const cache = {};
function core(s) {
  const b = git('show ' + s + ':flyDiy/tools/build.js'); const i = b.indexOf('core: ['); const blk = b.slice(i, b.indexOf('\n  ],', i));
  const files = blk.split('\n').map(l => l.replace(/\/\/.*$/, '')).flatMap(l => [...l.matchAll(/'([^']+\.js)'/g)].map(m => m[1]));
  return files.map(n => git('show ' + s + ':flyDiy/src/core/' + n)).join('');
}
function val(i) {
  const s = L[i]; if (cache[s] !== undefined) return cache[s];
  const f = path.join(OUTD, s + '.txt');
  if (fs.existsSync(f)) return (cache[s] = fs.readFileSync(f, 'utf8'));
  git('checkout -q -f ' + s);
  fs.writeFileSync(path.join(FD, 'tools/flight_core.js'), core(s));
  try { fs.rmSync(path.join(FD, 'tools/.joincache'), { recursive: true, force: true }); } catch (e) {}
  let out;
  try { out = cp.execSync(CMD, { cwd: FD, env: Object.assign({}, process.env, { FLYDIY_STALE_OK: '1' }), maxBuffer: 1 << 28, timeout: 900000 }).toString(); }
  catch (e) { out = 'ERR ' + ((e.stdout || '') + '').split('\n').slice(-3).join(' | ') + ' ' + ((e.stderr || '') + '').split('\n').filter(Boolean).slice(-2).join(' | '); }
  fs.writeFileSync(f, out); console.log('  read ' + i + ' ' + s); return (cache[s] = out);
}
const changes = [];
function walk(lo, hi) {
  if (val(lo) === val(hi)) return;
  if (hi === lo + 1) { changes.push(hi); return; }
  const m = (lo + hi) >> 1; walk(lo, m); walk(m, hi);
}
// SEED=sha,sha (env): the likely steps - each one and its parent are read first, the bisection runs between them
const idx = h => L.findIndex(x => h.startsWith(x) || x.startsWith(h.slice(0, 9)));
const pts = new Set([0, L.length - 1]);
for (const h of (process.env.SEED || '').split(',').filter(Boolean)) { const i = idx(h); if (i > 0) { pts.add(i - 1); pts.add(i); } else console.log('  seed ' + h + ' not on the first-parent list'); }
const P = [...pts].sort((a, b) => a - b);
for (const i of P) val(i);
for (let k = 0; k + 1 < P.length; k++) walk(P[k], P[k + 1]);
const rows = t => new Map(t.split('\n').filter(Boolean).map(l => { const k = l.split("':")[0]; return [k, l]; }));
for (const hi of changes.sort((x, y) => x - y)) {
  const A = rows(val(hi - 1)), B = rows(val(hi));
  const moved = [...new Set([...A.keys(), ...B.keys()])].filter(k => A.get(k) !== B.get(k));
  console.log('CHANGE at ' + L[hi] + ' ' + git('log -1 --format=%s ' + L[hi]).trim().slice(0, 120));
  for (const k of moved) console.log('    ' + (A.get(k) || '(none)').trim() + '\n -> ' + (B.get(k) || '(none)').trim());
}
console.log('FINAL ' + TO + '\n' + val(L.length - 1));
git('checkout -q -f ' + TO);
