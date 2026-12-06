#!/usr/bin/env node
// longtask_attr.js - NAME THE LONG TASKS of a live CPU profile (rollout_perf --profile-live, <label>_live.cpuprofile): the
// main thread's busy stretches (consecutive samples not '(idle)') of --min ms or more (default 100), each with its own top
// functions by self time and by inclusive time (a function counted once per sample however deep it recurs) - who the
// >100 ms frames and the taskWorst are (A0 19 Oct, L19b's strict-gate reds).
//   node tools/perf/longtask_attr.js <file.cpuprofile> [--min 100] [--top 8] [--gap 2]
// --gap: idle ms that still join two stretches (a task's microtask tail after a short idle sample; default 2)
'use strict';
const fs = require('fs');
const argv = process.argv.slice(2), file = argv[0];
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? +argv[i + 1] : d; };
const MIN = opt('min', 100), TOP = opt('top', 8), GAP = opt('gap', 2);
if (!file) { console.error('longtask_attr: <file.cpuprofile>'); process.exit(2); }
const pr = JSON.parse(fs.readFileSync(file, 'utf8'));
const byId = new Map(pr.nodes.map(n => [n.id, n])), par = new Map();
for (const n of pr.nodes) for (const c of (n.children || [])) par.set(c, n.id);
const name = n => { const cf = n.callFrame; return (cf.functionName || '(anon)') + ' ' + ((cf.url || '').split('/').pop().split('?')[0] || '') + (cf.url ? ':' + (cf.lineNumber + 1) : ''); };
const isIdle = n => n.callFrame.functionName === '(idle)';
// per sample: its time (ms from the profile's start) and its node
let t = 0; const S = [];
for (let i = 0; i < pr.samples.length; i++) { t += (pr.timeDeltas[i] || 0) / 1000; S.push({ t, n: byId.get(pr.samples[i]) }); }
// the stretches
const runs = []; let cur = null, lastBusy = -1e9;
for (let i = 0; i < S.length; i++) {
  const s = S[i], dt = i + 1 < S.length ? S[i + 1].t - s.t : 0;
  if (isIdle(s.n)) continue;
  if (!cur || s.t - lastBusy > GAP) { cur = { t0: s.t, t1: s.t, idx: [] }; runs.push(cur); }
  cur.idx.push(i); cur.t1 = s.t + dt; lastBusy = s.t + dt;
}
const long = runs.map(r => Object.assign(r, { ms: r.t1 - r.t0 })).filter(r => r.ms >= MIN).sort((a, b) => b.ms - a.ms);
const secs = t / 1000;
console.log(file.split(/[\\/]/).pop() + ': ' + secs.toFixed(1) + ' s, ' + S.length + ' samples; busy stretches >= ' + MIN + ' ms: ' + long.length +
  (long.length ? ' (worst ' + long[0].ms.toFixed(0) + ' ms)' : ''));
const agg = idx => {
  const self = new Map(), incl = new Map();
  for (const i of idx) {
    const dt = i + 1 < S.length ? S[i + 1].t - S[i].t : 0, n = S[i].n;
    self.set(name(n), (self.get(name(n)) || 0) + dt);
    const seen = new Set();
    for (let x = n.id; x != null; x = par.get(x)) { const k = name(byId.get(x)); if (seen.has(k) || k.startsWith('(root)')) continue; seen.add(k); incl.set(k, (incl.get(k) || 0) + dt); }
  }
  return { self, incl };
};
const top = (m, k) => [...m].sort((a, b) => b[1] - a[1]).slice(0, k).map(([f, ms]) => ms.toFixed(0).padStart(5) + ' ms  ' + f);
for (const r of long.slice(0, 12)) {
  const A = agg(r.idx);
  console.log('\n== ' + r.ms.toFixed(0) + ' ms at ' + (r.t0 / 1000).toFixed(2) + ' s into the profile');
  console.log('  self:\n    ' + top(A.self, TOP).join('\n    '));
  console.log('  inclusive:\n    ' + top(A.incl, TOP + 4).join('\n    '));
}
// all the long stretches together (what they share)
if (long.length > 1) {
  const A = agg([].concat(...long.map(r => r.idx)));
  console.log('\n== all ' + long.length + ' stretches together (' + long.reduce((s, r) => s + r.ms, 0).toFixed(0) + ' ms)');
  console.log('  self:\n    ' + top(A.self, TOP).join('\n    '));
  console.log('  inclusive:\n    ' + top(A.incl, TOP + 6).join('\n    '));
}
