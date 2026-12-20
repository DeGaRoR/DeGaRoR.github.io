// REDS 20 Dec: which landing made GATE DMGTYRE's rows red. CLOUD ONLY, read only. node flyDiy/tools/_diag/reds_tyre_hunt.js <out dir>
// First-parent commits of master, 8 to 22 Oct; each tried one is checked out in a worktree of its own, built, and the gate run on
// it as it was that day. Two hunts (the taxi turns; the Cub's crosswind roll-outs), the results kept between them.
const { spawnSync } = require('child_process'), fs = require('fs'), path = require('path');
const OUT = path.resolve(process.argv[2] || 'tyre_out'), WT = path.join(OUT, 'wt'); fs.mkdirSync(OUT, { recursive: true });
const ROOT = path.resolve(__dirname, '..', '..', '..');
const sh = (c, a, cwd, ms) => spawnSync(c, a, { cwd, encoding: 'utf8', maxBuffer: 1 << 28, timeout: ms || 600000 });
const say = s => { console.log(s); fs.appendFileSync(path.join(OUT, 'hunt.txt'), s + '\n'); };
const GOOD = '91f8f35c5', BAD = '2c2a74459';
const L = [GOOD].concat(sh('git', ['rev-list', '--first-parent', '--reverse', GOOD + '..' + BAD], ROOT).stdout.trim().split('\n'));
const seen = {};
function read(i) {
  if (seen[i]) return seen[i];
  const c = L[i]; let r;
  if (!fs.existsSync(WT)) sh('git', ['worktree', 'add', '--detach', WT, c], ROOT); else sh('git', ['checkout', '-f', '-q', c], WT);
  const b = sh('node', ['tools/build.js'], path.join(WT, 'flyDiy'));
  const g = sh('node', ['--max-old-space-size=4096', 'tools/_dmgtyre_check.js'], path.join(WT, 'flyDiy'), 2400000), o = (g.stdout || '') + (g.stderr || '');
  fs.writeFileSync(path.join(OUT, String(i).padStart(3, '0') + '_' + c.slice(0, 9) + '.log'), o);
  const V = (o.match(/GATE DMGTYRE: .*/) || ['NO VERDICT'])[0], F = o.split('\n').filter(l => /^\s*FAIL/.test(l));
  r = seen[i] = { ok: V !== 'NO VERDICT', turn: F.some(l => /taxi turn/.test(l)), roll: F.some(l => /roll-out/.test(l)) };
  say('#' + i + ' ' + sh('git', ['log', '-1', '--format=%h %ci %s', c], ROOT).stdout.trim().slice(0, 150) + ' | build ' + b.status + ' | ' + V);
  for (const l of F) say('     ' + l.trim().slice(0, 260));
  return r;
}
say('commits ' + L.length);
const a = read(0), z = read(L.length - 1);
for (const k of ['turn', 'roll']) {
  if (!a.ok || !z.ok || a[k] || !z[k]) { say('== ' + k + ': the ends do not differ (first ' + JSON.stringify(a) + ', last ' + JSON.stringify(z) + ')'); continue; }
  let lo = 0, hi = L.length - 1;
  while (hi - lo > 1) { let m = (lo + hi) >> 1, r = read(m); while (!r.ok && m > lo + 1) r = read(--m); if (!r.ok) { lo = m; continue; } if (r[k]) hi = m; else lo = m; }
  say('== ' + k + ': last without ' + L[lo].slice(0, 9) + ', first with ' + sh('git', ['log', '-1', '--format=%h %ci %s', L[hi]], ROOT).stdout.trim());
  say(sh('git', ['log', '--no-merges', '--format=   %h %cs %s', L[lo] + '..' + L[hi], '--', 'flyDiy/src/core'], ROOT).stdout.slice(0, 6000));
}
say('HUNT END');
