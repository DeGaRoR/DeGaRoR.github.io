// REDS 20 Dec: which landing made GATE DMGTYRE's rows red. CLOUD ONLY, read only. node flyDiy/tools/_diag/reds_tyre_hunt.js <out dir>
// git bisect over the commits that touch src/core, from 30b4ec8ea (DMG-RECAL's READY, 6 Oct: the gate PASSED there) to 2c2a74459
// (22 Oct: FAIL 4). Each tried one is checked out in a worktree of its own, built, and the gate run on it as it was that day
// (no gate in that commit: the one of 30b4ec8ea). Two hunts (the taxi turns; the Cub's crosswind roll-outs), results kept.
const { spawnSync } = require('child_process'), fs = require('fs'), path = require('path');
const OUT = path.resolve(process.argv[2] || 'tyre_out'), WT = path.join(OUT, 'wt'); fs.mkdirSync(OUT, { recursive: true });
const ROOT = path.resolve(__dirname, '..', '..', '..');
const sh = (c, a, cwd, ms) => spawnSync(c, a, { cwd, encoding: 'utf8', maxBuffer: 1 << 28, timeout: ms || 600000 });
const say = s => { console.log(s); fs.appendFileSync(path.join(OUT, 'hunt.txt'), s + '\n'); };
const GOOD = '30b4ec8ea', BAD = '2c2a74459', G = 'flyDiy/tools/_dmgtyre_check.js';
const full = c => sh('git', ['rev-parse', c], ROOT).stdout.trim();
const seen = {}; let nth = 0;
function read(c) {
  if (seen[c]) return seen[c];
  const i = nth++; let r;
  if (!fs.existsSync(WT)) sh('git', ['worktree', 'add', '--detach', WT, c], ROOT); else sh('git', ['checkout', '-f', '-q', c], WT);
  if (!fs.existsSync(path.join(WT, G))) fs.writeFileSync(path.join(WT, G), sh('git', ['show', GOOD + ':' + G], ROOT).stdout);
  const b = sh('node', ['tools/build.js'], path.join(WT, 'flyDiy'));
  const g = sh('node', ['--max-old-space-size=4096', 'tools/_dmgtyre_check.js'], path.join(WT, 'flyDiy'), 2400000), o = (g.stdout || '') + (g.stderr || '');
  fs.writeFileSync(path.join(OUT, String(i).padStart(3, '0') + '_' + c.slice(0, 9) + '.log'), o);
  const V = (o.match(/GATE DMGTYRE: .*/) || ['NO VERDICT'])[0], F = o.split('\n').filter(l => /^\s*FAIL/.test(l));
  r = seen[c] = { ok: V !== 'NO VERDICT', turn: F.some(l => /taxi turn/.test(l)), roll: F.some(l => /roll-out/.test(l)) };
  say('#' + i + ' ' + sh('git', ['log', '-1', '--format=%h %ci %s', c], ROOT).stdout.trim().slice(0, 150) + ' | build ' + b.status + ' | ' + V);
  for (const l of F) say('     ' + l.trim().slice(0, 260));
  return r;
}
const a = read(full(GOOD)), z = read(full(BAD)), BT = path.join(OUT, 'bis');
sh('git', ['worktree', 'add', '--detach', BT, BAD], ROOT);
for (const k of ['turn', 'roll']) {
  if (!a.ok || !z.ok || a[k] || !z[k]) { say('== ' + k + ': the ends do not differ (first ' + JSON.stringify(a) + ', last ' + JSON.stringify(z) + ')'); continue; }
  sh('git', ['bisect', 'reset'], BT);
  let o = sh('git', ['bisect', 'start', BAD, GOOD, '--', 'flyDiy/src/core'], BT).stdout;
  for (let n = 0; n < 24 && !/is the first bad commit|only .skip.ped commits/.test(o); n++) { const r = read(full0(BT)); o = sh('git', ['bisect', !r.ok ? 'skip' : r[k] ? 'bad' : 'good'], BT).stdout; }
  say('== ' + k + ': ' + o.slice(0, 3000));
}
function full0(d) { return sh('git', ['rev-parse', 'HEAD'], d).stdout.trim(); }
say('HUNT END');
