#!/usr/bin/env node
// reveal_ab.js - REVEAL-HITCH (A0 19-20 Oct): the reveal's frames in rollout_perf runs, side by side. The reveal is the end of
// the roll-out shot (the JSON's shot.secs from the recording's start; r[0] is that clock): per run, the frames from 0.3 s before
// it to 3 s after - the worst, the count over 100 ms and over 50 ms, their sum - and the whole flight's over-100 count.
//   node tools/perf/reveal_ab.js <dir> [--prefix rv]       (runs named <prefix>_<n>_<A|B>.json; A = ?revealplant=0)
'use strict';
const fs = require('fs'), path = require('path');
const argv = process.argv.slice(2), dir = argv[0];
const PFX = (i => (i >= 0 ? argv[i + 1] : 'rv'))(argv.indexOf('--prefix'));
const runs = fs.readdirSync(dir).filter(f => new RegExp('^' + PFX + '_\\d+_[AB]\\.json$').test(f)).sort();
const rows = [];
for (const f of runs) {
  const j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')), fr = j.frames || [];
  const t = j.shot && j.shot.secs ? j.shot.secs : null;
  const win = t === null ? [] : fr.filter(r => r[0] >= t - 0.3 && r[0] <= t + 3);
  const dts = win.map(r => r[1]);
  rows.push({ f: f.replace('.json', ''), side: f.replace('.json', '').split('_').pop(), shot: t, n: win.length,
    worst: dts.length ? Math.max(...dts) : NaN, o100: dts.filter(x => x > 100).length, o50: dts.filter(x => x > 50).length,
    sum: dts.filter(x => x > 34).reduce((a, b) => a + b, 0), all100: fr.filter(r => r[1] > 100).length, worstAll: fr.length ? Math.max(...fr.map(r => r[1])) : NaN });
}
const f0 = x => (isFinite(x) ? x.toFixed(0) : '-');
console.log('| run | shot s | frames | reveal worst ms | >100 | >50 | ms in frames >34 | whole run >100 | whole worst |');
console.log('|---|---|---|---|---|---|---|---|---|');
for (const r of rows) console.log(`| ${r.f} | ${r.shot !== null ? r.shot.toFixed(1) : '-'} | ${r.n} | ${f0(r.worst)} | ${r.o100} | ${r.o50} | ${f0(r.sum)} | ${r.all100} | ${f0(r.worstAll)} |`);
for (const s of ['B', 'A']) { const R = rows.filter(r => r.side === s); if (!R.length) continue;
  const m = k => R.reduce((a, r) => a + r[k], 0) / R.length;
  console.log(`mean ${s} (${R.length}): reveal worst ${f0(m('worst'))} ms, >100 ${m('o100').toFixed(1)}, >50 ${m('o50').toFixed(1)}, ms in frames >34 ${f0(m('sum'))}`); }
