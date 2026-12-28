#!/usr/bin/env node
// STEER-2 IDENTITY RUNNER (the overnight cloud job's half A and half B; REDS 27 Dec: "a line per gate or probe with its compare").
//   node tools/_steer_ident.js --a=<flyDiy of tree A> --b=<flyDiy of tree B> [--tier=core] [--ids=X,Y] [--part=i/N] [--jobs=2]
//                              [--envA=FLYDIY_STEER=new] [--out=<dir>]
// Every gate row run_gates.js declares in the tier (read as TEXT - never required: requiring it starts the battery), each
// shard of it, run in tree A and in tree B (both BUILT first: node tools/build.js in each), each with its own flight_core.js;
// the two outputs compared after the run-to-run noise is taken out (wall times "(74 s)", "123 ms", "12.3 s", ISO dates, pids,
// temp paths). One line per gate (and shard):
//   ID[ shard i/N]  identical          (A's exit, the same output to the byte once normalised)
//   ID[ shard i/N]  DIFF line k: A <...> | B <...>   (the first differing normalised line, exits)
//   ID              only in A / only in B (a gate one tree lacks)
// --envA sets an environment variable for tree A's runs only (half B: FLYDIY_STEER=new against live in B - then a diff is the
// expected change, and the line says PASS/FAIL of each side). --part=i/N takes every N-th gate (the list sorted by id) for a
// worker's half. --out writes every gate's two raw outputs (<dir>/<id>[_s<i>].A.txt / .B.txt). Exit 0 always: the lines are the
// verdict (the summary's last line counts identical / diff / only).
'use strict';
const fs = require('fs'), path = require('path'), { spawn } = require('child_process'), os = require('os');
const argOf = (k, d) => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const A = path.resolve(argOf('a', path.join(__dirname, '..'))), B = argOf('b') ? path.resolve(argOf('b')) : null;
const TIER = argOf('tier', 'core'), IDS = argOf('ids') ? new Set(argOf('ids').split(',')) : null;
const PART = argOf('part') ? argOf('part').split('/').map(Number) : null, JOBS = Math.max(1, +argOf('jobs', 2));
const ENVA = argOf('envA') ? Object.fromEntries([argOf('envA').split('=')]) : {};
const OUT = argOf('out') ? path.resolve(argOf('out')) : null;
if (OUT) fs.mkdirSync(OUT, { recursive: true });
// the gate rows, as text: { id: 'X', file: 'f.js', [argv: [...],] tier: 't'[, shards: N][, timeout: ms] }
function rowsOf(root) {
  const src = fs.readFileSync(path.join(root, 'tools', 'run_gates.js'), 'utf8'), out = new Map();
  const re = /\{\s*id:\s*'([^']+)',\s*file:\s*'([^']+)'([^\n}]*)\}/g; let m;
  while ((m = re.exec(src))) {
    const rest = m[3], tier = (/tier:\s*'([a-z]+)'/.exec(rest) || [])[1];
    if (!tier) continue;
    const argv = (/argv:\s*\[([^\]]*)\]/.exec(rest) || [])[1];
    const shards = +((/shards:\s*(\d+)/.exec(rest) || [])[1] || 0);
    const timeout = +((/timeout:\s*([\d_]+)/.exec(rest) || [])[1] || '1800000').replace(/_/g, '');
    out.set(m[1], { id: m[1], file: m[2], tier, shards, timeout, argv: argv ? argv.split(',').map(s => s.trim().replace(/^'|'$/g, '')).filter(Boolean) : [] });
  }
  return out;
}
const RA = rowsOf(A), RB = B ? rowsOf(B) : new Map();
const want = r => (TIER === 'all' || r.tier === TIER) && (!IDS || IDS.has(r.id));
let ids = [...new Set([...RA.values(), ...RB.values()].filter(want).map(r => r.id))].sort();
if (PART) ids = ids.filter((_, k) => k % PART[1] === PART[0]);
// the noise out: times, dates, pids, temp paths, the build's own hash line
const norm = s => s.replace(/\r/g, '')
  .replace(/\d{4}-\d\d-\d\dT[\d:.]+Z?/g, '<date>')
  .replace(/\(\s*\d+(\.\d+)?\s*(s|ms|min)\s*\)/g, '(<t>)')
  .replace(/\b\d+(\.\d+)?\s*(ms|s|min)\b(?=[^a-z]|$)/g, '<t>')
  .replace(/\bpid \d+/g, 'pid <n>')
  .replace(/[A-Za-z]:[\\/][^\s'"]*?[\\/](Temp|tmp)[\\/][^\s'"]*/gi, '<tmp>').replace(/\/tmp\/[^\s'"]*/g, '<tmp>')
  .split('\n');
function run(root, row, shard, env) {
  return new Promise(res => {
    const argv = [row.file, ...row.argv, ...(shard ? ['--shard=' + shard.i + '/' + shard.n] : [])];
    const tag = `steerid_${row.id}_${shard ? shard.i : 0}_${process.pid}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const oF = path.join(os.tmpdir(), tag + '.out'), fd = fs.openSync(oF, 'w');
    const ch = spawn(process.execPath, argv, { cwd: path.join(root, 'tools'), stdio: ['ignore', fd, fd], env: Object.assign({}, process.env, env) });
    const kill = setTimeout(() => { try { ch.kill('SIGKILL'); } catch (e) {} }, row.timeout);
    ch.on('exit', code => { clearTimeout(kill); fs.closeSync(fd); const txt = fs.readFileSync(oF, 'utf8'); try { fs.unlinkSync(oF); } catch (e) {} res({ code, txt }); });
  });
}
const jobs = [];
for (const id of ids) {
  const ra = RA.get(id), rb = RB.get(id);
  if (B && (!ra || !rb)) { jobs.push({ id, only: ra ? 'A' : 'B' }); continue; }
  const n = (ra || rb).shards;
  if (n > 1) for (let i = 0; i < n; i++) jobs.push({ id, ra, rb, shard: { i, n } });
  else jobs.push({ id, ra, rb, shard: null });
}
let same = 0, diff = 0, only = 0, done = 0;
const lines = [];
async function one(J) {
  const name = J.id + (J.shard ? ` shard ${J.shard.i}/${J.shard.n}` : '');
  if (J.only) { only++; return name + '  only in ' + J.only; }
  const oa = await run(A, J.ra, J.shard, ENVA), ob = B ? await run(B, J.rb, J.shard, {}) : null;   // (one after the other: --jobs=N is N processes)
  if (OUT) { const f = path.join(OUT, J.id + (J.shard ? '_s' + J.shard.i : '')); fs.writeFileSync(f + '.A.txt', oa.txt); if (ob) fs.writeFileSync(f + '.B.txt', ob.txt); }
  const verdict = t => { const m = /GATE [^:\n]+:\s*(PASS|FAIL[^\n]*|SKIP[^\n]*)/.exec(t); return m ? m[1] : 'no verdict'; };
  if (!ob) return name + `  exit ${oa.code}  ${verdict(oa.txt)}`;
  const la = norm(oa.txt), lb = norm(ob.txt);
  let k = 0; while (k < la.length && k < lb.length && la[k] === lb[k]) k++;
  if (k === la.length && k === lb.length && oa.code === ob.code) { same++; return name + `  identical  (exit ${oa.code}, ${verdict(oa.txt)})`; }
  diff++;
  const cut = s => (s == null ? '<end>' : s.length > 160 ? s.slice(0, 160) + '...' : s);
  return name + `  DIFF line ${k + 1}: A <${cut(la[k])}> | B <${cut(lb[k])}>  (exit A ${oa.code} ${verdict(oa.txt)}, B ${ob.code} ${verdict(ob.txt)})`;
}
(async () => {
  console.log(`steer_ident: A ${A}${Object.keys(ENVA).length ? ' with ' + JSON.stringify(ENVA) : ''}, B ${B || '(none)'}; tier ${TIER}, ${ids.length} gates, ${jobs.length} runs${PART ? ', part ' + PART.join('/') : ''}, ${JOBS} at a time`);
  let next = 0;
  const worker = async () => { while (next < jobs.length) { const J = jobs[next++]; const L = await one(J); done++; console.log(L); lines.push(L); } };
  await Promise.all(Array.from({ length: JOBS }, worker));
  console.log(`steer_ident DONE: ${same} identical, ${diff} diff, ${only} only in one tree (${done} lines)`);
})();
