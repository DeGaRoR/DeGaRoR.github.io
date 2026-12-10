// SCRATCH, never for master. The bench check pressed on EVERY plane of the official list, ONE PLANE, ONE FRESH PAGE (a plane opened second can inherit the one before), each refused plane pressed again with its refusals emptied (labelled).
// node tools/_scratch_bench_sweep.js --out <dir> [--soft] [--from n]      (from flyDiy/) ; <dir>/TABLE.md grows a line a plane; a plane already done is skipped, so it can be started again
'use strict';
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process'), A = process.argv.slice(2), opt = (k, d) => { const i = A.indexOf('--' + k); return i >= 0 ? A[i + 1] : d; };
const OUT = path.resolve(opt('out', 'sweep')), R = path.join(__dirname, '..'); fs.mkdirSync(OUT, { recursive: true });
const J = f => JSON.parse(fs.readFileSync(path.join(R, f), 'utf8')), ids = J('builds/lists/official_planes.json').rows, L = J('builds/lists/plane_lists.json').planes, cell = s => String(s == null ? '' : s).replace(/\|/g, '/').replace(/\s+/g, ' ').slice(0, 900);
const T = path.join(OUT, 'TABLE.md'), table = () => { const o = ['| row | plane | as the player gets it | refusal lines | behind the refusal (emptied, labelled) | wing | why, all of it | certificate fails | tanks |', '|---|---|---|---|---|---|---|---|---|'];
  for (const i of ids) { const f = path.join(OUT, 'r' + i, 'bench_still.json'); let e = null; try { e = JSON.parse(fs.readFileSync(f, 'utf8'))[0]; } catch (x) {} const p = L.find(q => q.n === i) || {}; if (!e) { if (fs.existsSync(path.join(OUT, 'r' + i))) o.push('| ' + i + ' | ' + cell(p.name) + ' | NO RESULT | | | | | | |'); continue; }
    if (e.offered === false) { o.push('| ' + i + ' | ' + cell(p.name) + ' | not offered to a player | | | | | | |'); continue; } const B = e.withTailFix || e.forced, Q = B || e.R || {}, w = (Q.lines || []).find(l => l.id === 'load') || {}, F = e.fit || {};
    o.push('| ' + [i, p.name, e.R ? e.R.verdict + (e.R.passed ? ' (PASSED)' : '') : 'NO RESULT ' + (e.error || ''), (F.errors || []).join(' ## '), B ? B.verdict : (e.forcedFailed ? 'second press failed: ' + e.forcedFailed : ''), (w.verdict || '') + ' ' + (w.note || ''), Q.why, ((Q.comm || {}).fails || []).join(', '), (F.tanks || []).map(t => (t.ok ? 'ok' : 'NO') + ' ' + t.bay + ' ' + t.litres + ' L' + (t.ok ? '' : ' ' + (t.why || []).join('; '))).join(' ## ')].map(cell).join(' | ') + ' |'); }
  fs.writeFileSync(T, o.join('\n') + '\n'); };
// the planes already known to fail first, then the list's own order
const first = [41, 97, 61], order = [...first.filter(i => ids.includes(i)), ...ids.filter(i => !first.includes(i))];
for (const i of order) { const d = path.join(OUT, 'r' + i); if (fs.existsSync(path.join(d, 'bench_still.json'))) continue; const t = Date.now(); fs.mkdirSync(d, { recursive: true });
  const r = spawnSync(process.execPath, ['tools/_scratch_bench_still.js', ...(A.includes('--soft') ? ['--soft'] : ['--headed']), '--tailfix', '--force', '--rows', String(i), '--cap', '2700', '--out', d], { cwd: R, encoding: 'utf8', timeout: 3000e3, maxBuffer: 1 << 28 }); fs.writeFileSync(path.join(d, 'run.log'), (r.stdout || '') + '\n' + (r.stderr || ''));
  table(); console.log(i + ' ' + ((L.find(q => q.n === i) || {}).name) + ' exit ' + r.status + ' ' + ((Date.now() - t) / 60000).toFixed(1) + ' min'); }
table(); console.log('JOB END bench-sweep');
