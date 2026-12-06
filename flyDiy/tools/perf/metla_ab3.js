#!/usr/bin/env node
// metla_ab3.js - G3214 / METLA-ON (A0 18 Oct): the three-arm A/B of rollout_perf runs named <prefix><n>_<ARM>.json
// (B = ON + far roads, C = ON with the roads as before, O = OFF: nomet-sea). Evenness first (A0: p99, % of frames > 34 ms,
// worst), then the loop and its parts. Frames from --from s after the reveal (default 30); --near m: only frames within that
// distance of mk_sea (the close visit's window).
//   node tools/perf/metla_ab3.js <dir> [--prefix ab] [--from 30] [--near 0]
'use strict';
const fs = require('fs'), path = require('path');
const argv = process.argv.slice(2), dir = argv[0];
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const PFX = opt('prefix', 'ab'), FROM = +opt('from', 30), NEAR = +opt('near', 0);
const MK = [-3980, -9420];
const pct = (a, q) => { const s = a.slice().sort((p, r) => p - r); return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : NaN; };
const mean = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN;
const runs = fs.readdirSync(dir).filter(f => new RegExp('^' + PFX + '\\d+_[A-Z]\\.json$').test(f)).sort();
const rows = [];
for (const f of runs) {
  const j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')), arm = f.replace(/\.json$/, '').split('_').pop();
  const fr = (j.frames || []).filter(r => r[0] >= FROM && (!NEAR || Math.hypot(r[14] - MK[0], r[15] - MK[1]) <= NEAR));
  const dt = fr.map(r => r[1]);
  rows.push({ f, arm, n: fr.length, p99: pct(dt, 0.99), over34: 100 * dt.filter(x => x > 34).length / (dt.length || 1), over100: 100 * dt.filter(x => x > 100).length / (dt.length || 1),
    worst: dt.length ? Math.max(...dt) : NaN, loop: mean(fr.map(r => r[2])), world: mean(fr.map(r => r[5])), render: mean(fr.map(r => r[10])), shadow: mean(fr.map(r => r[11])),
    prem: mean(fr.map(r => r[12] || 0)), draws: pct(fr.map(r => r[29]), 0.5), tris: pct(fr.map(r => r[30]), 0.5) / 1e6,
    dist: pct(fr.map(r => Math.hypot(r[14] - MK[0], r[15] - MK[1])), 0.5) });
}
const f1 = x => isFinite(x) ? x.toFixed(1) : '-', f2 = x => isFinite(x) ? x.toFixed(2) : '-';
const head = '| run | frames | p99 ms | % >34 | % >100 | worst | loop | world | render | shadow | prem | draws | M tris | dist m |';
const line = r => `| ${r.f.replace('.json', '')} | ${r.n} | ${f1(r.p99)} | ${f2(r.over34)} | ${f2(r.over100)} | ${f1(r.worst)} | ${f2(r.loop)} | ${f2(r.world)} | ${f2(r.render)} | ${f2(r.shadow)} | ${f2(r.prem)} | ${r.draws} | ${f2(r.tris)} | ${Math.round(r.dist)} |`;
console.log(head); console.log(head.replace(/[^|]/g, '-'));
for (const r of rows) console.log(line(r));
const arms = [...new Set(rows.map(r => r.arm))].sort();
console.log('\nper arm (the mean of its runs):'); console.log(head.replace('run', 'arm')); console.log(head.replace(/[^|]/g, '-'));
const A = {};
for (const a of arms) { const rs = rows.filter(r => r.arm === a), m = {}; for (const k of ['n', 'p99', 'over34', 'over100', 'worst', 'loop', 'world', 'render', 'shadow', 'prem', 'draws', 'tris', 'dist']) m[k] = mean(rs.map(r => r[k]));
  m.f = a + ' (' + rs.length + ')'; m.n = Math.round(m.n); m.draws = Math.round(m.draws); A[a] = m; console.log(line(m)); }
if (A.O) for (const a of arms) if (a !== 'O') console.log(`${a} - O: p99 ${f1(A[a].p99 - A.O.p99)} ms, >34 ${f2(A[a].over34 - A.O.over34)} pt, worst ${f1(A[a].worst - A.O.worst)}, loop ${f2(A[a].loop - A.O.loop)} (world ${f2(A[a].world - A.O.world)}, render ${f2(A[a].render - A.O.render)}), draws ${Math.round(A[a].draws - A.O.draws)}`);
