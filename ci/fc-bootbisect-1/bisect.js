// fc-bootbisect-1 driver (WORKER-6): per point checkout -f, HEAD check, build, census cub; binary search on
// boot garage:aircraft world.terrainH and world.grHeight; push after every point; then --compare last good vs first bad.
'use strict';
const cp = require('child_process'), fs = require('fs'), path = require('path');
const WT = '/workspace/wt-fc-bootbisect-1', OUTR = '/workspace/worker6/out-fc-bootbisect-1', O = OUTR + '/ci/fc-bootbisect-1';
const LIST = '/workspace/worker6/rfb/fcbb-1.txt';
const P = [...fs.readFileSync(LIST, 'utf8').matchAll(/^#\s+P(\d+) ([0-9a-f]{40}) (.*)$/mg)].map(m => ({ n: +m[1], sha: m[2], what: m[3].slice(0, 120) }));
fs.mkdirSync(O, { recursive: true });
const log = s => { const l = new Date().toISOString().slice(0, 19) + 'Z ' + s; fs.appendFileSync(O + '/run.log', l + '\n'); console.log(l); };
const sh = (c, o = {}) => cp.execSync(c, Object.assign({ encoding: 'utf8', maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'pipe'] }, o));
const lines = [];
function summary(head) {
  fs.writeFileSync(O + '/summary.txt', head + '\n' + lines.join('\n') + '\n');
  try { sh(`cd ${OUTR} && git add -A ci && git commit -qm "ci fc-bootbisect-1: ${head.slice(0, 60).replace(/"/g, "'")}" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01RorUqEgUsX7ht9FNMuQKwr" && (for i in 1 2 3; do timeout 120 git push -q origin HEAD:claude/ci-results-fc-bootbisect-1 && break; sleep 10; done)`); } catch (e) { log('push failed: ' + String(e.message).slice(0, 200)); }
}
function find(j, leaf) {   // every path to `leaf` with 'garage:aircraft' on it
  const out = [];
  (function walk(o, p) { if (!o || typeof o !== 'object') return; for (const k of Object.keys(o)) { const q = p.concat(k); if (k === leaf && typeof o[k] === 'number' && q.join('/').includes('garage:aircraft')) out.push([q.join('/'), o[k]]); else walk(o[k], q); } })(j, []);
  return out;
}
const cache = {};
function point(i) {
  if (cache[i]) return cache[i];
  const p = P[i], s8 = p.sha.slice(0, 8), t0 = Date.now();
  log(`P${p.n} ${s8}: checkout`);
  sh(`cd ${WT} && git checkout -q -f --detach ${p.sha} && git clean -fdq flyDiy && rm -rf flyDiy/tools/.joincache`);
  const head = sh(`cd ${WT} && git rev-parse HEAD`).trim();
  if (head !== p.sha) throw new Error('HEAD ' + head + ' is not ' + p.sha);
  sh(`cd ${WT}/flyDiy && node tools/build.js > ${O}/build_${s8}.log 2>&1`);
  const f = `${O}/p_${s8}.json`;
  try { sh(`cd ${WT}/flyDiy && node --max-old-space-size=6144 tools/_framecost_check.js --census cub > ${f} 2> ${O}/p_${s8}.err`, { timeout: 1800e3 }); }
  catch (e) { log(`P${p.n} census THREW: ${String(e.message).slice(0, 200)}`); }
  let j = null; try { j = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { }
  const th = j ? find(j, 'world.terrainH') : [], gr = j ? find(j, 'world.grHeight') : [];
  const r = { i, n: p.n, s8, th: th.length ? th[0][1] : null, gr: gr.length ? gr[0][1] : null, thPath: th.map(x => x[0]).join(' ; '), grPath: gr.map(x => x[0]).join(' ; ') };
  // sanity: git status clean of committed built files (we never commit; just say so)
  sh(`cd ${WT} && git checkout -q -f -- . 2>/dev/null || true`);
  lines.push(`P${p.n} ${s8} terrainH ${r.th} grHeight ${r.gr}  (${((Date.now() - t0) / 1000).toFixed(0)} s; ${p.what})`);
  if (!j) lines.push(`   NO CENSUS: the JSON did not parse (see p_${s8}.err)`);
  else if (!th.length || !gr.length) lines.push(`   the boot rows were not found under garage:aircraft (paths: ${r.thPath || '-'} | ${r.grPath || '-'})`);
  log(lines[lines.length - 1]);
  summary(`RUNNING fc-bootbisect-1 (WORKER-6): ${Object.keys(cache).length + 1} points read`);
  return (cache[i] = r);
}
(function main() {
  log('rows: ' + P.length + ' points P' + P[0].n + '..P' + P[P.length - 1].n);
  const lo = point(0), hi = point(P.length - 1);
  lines.push(`row paths: terrainH ${lo.thPath} | grHeight ${lo.grPath}`);
  if (lo.th == null || hi.th == null) { summary('NO VERDICT fc-bootbisect-1: the boot rows could not be read at the ends (see run.log)'); return; }
  const res = [];
  for (const key of ['th', 'gr']) {
    const name = key === 'th' ? 'world.terrainH' : 'world.grHeight';
    if (lo[key] === hi[key]) { lines.push(`${name}: the ends are equal (${lo[key]}): no rise to bisect`); continue; }
    const mid = (lo[key] + hi[key]) / 2, bad = r => (hi[key] > lo[key] ? r[key] > mid : r[key] < mid);
    let g = 0, b = P.length - 1;
    while (b - g > 1) { const m = (g + b) >> 1, r = point(m); if (r[key] == null) { lines.push(`${name}: no reading at P${r.n}: bisect stops at P${P[g].n}..P${P[b].n}`); break; } if (bad(r)) b = m; else g = m; }
    lines.push(`${name}: last good P${P[g].n} ${P[g].sha.slice(0, 10)} (${point(g)[key]}), first bad P${P[b].n} ${P[b].sha.slice(0, 10)} (${point(b)[key]}): ${P[b].what}`);
    res.push([g, b]);
  }
  const done = new Set();
  for (const [g, b] of res) {
    const k = g + '-' + b; if (done.has(k)) continue; done.add(k);
    const a = `${O}/p_${P[g].sha.slice(0, 8)}.json`, c = `${O}/p_${P[b].sha.slice(0, 8)}.json`, o = `${O}/compare_P${P[g].n}_P${P[b].n}.txt`;
    try { sh(`cd ${WT}/flyDiy && node tools/_framecost_check.js --compare ${a} ${c} > ${o} 2>&1`); } catch (e) { fs.appendFileSync(o, '\nexit ' + e.status + '\n'); }
    lines.push(`--compare P${P[g].n} P${P[b].n} (run with the worktree as it stood after the last point): ${o.split('/').pop()}, first lines:`);
    lines.push(...fs.readFileSync(o, 'utf8').split('\n').slice(0, 40).map(l => '   ' + l.slice(0, 220)));
  }
  summary('DONE fc-bootbisect-1 (WORKER-6): ' + Object.keys(cache).length + ' points read');
})();
