#!/usr/bin/env node
// ci input dmgwall-bisect-1 (Planes, not for merging): one line per bisect point - the DOOR-PAD-OUT share (members past
// 1 cm over the gate's 0.1 %) with its exact (Clopper-Pearson) one-sided upper 95 % bound, the doorPanel count, the
// gate's medians on all members and on the first 24 (what a 24-member gate reads), and Fisher's exact test against live.
// Run: FLYDIY_DIR=<flyDiy> node bisect_sum.js <outroot>
'use strict';
const fs = require('fs'), path = require('path');
const L = require(path.join(path.resolve(process.env.FLYDIY_DIR || path.join(__dirname, '..', '..')), 'tools', '_treecrash_lib.js'));
const root = process.argv[2];
const lf = n => { let s = 0; for (let i = 2; i <= n; i++) s += Math.log(i); return s; };
const binCdf = (k, n, p) => { let s = 0; for (let i = 0; i <= k; i++) s += Math.exp(lf(n) - lf(i) - lf(n - i) + i * Math.log(p) + (n - i) * Math.log(1 - p)); return s; };
const upper95 = (k, n) => { if (k >= n) return 1; let lo = k / n, hi = 1; for (let it = 0; it < 60; it++) { const m = (lo + hi) / 2; if (binCdf(k, n, m) > 0.05) lo = m; else hi = m; } return hi; };
const fisher = (a, b, c, d) => { const n = a + b + c + d, r1 = a + b, c1 = a + c;
  const p = k => Math.exp(lf(r1) + lf(n - r1) + lf(c1) + lf(n - c1) - lf(n) - lf(k) - lf(r1 - k) - lf(c1 - k) - lf(n - r1 - c1 + k));
  const p0 = p(a); let t = 0; for (let k = Math.max(0, c1 - (n - r1)); k <= Math.min(r1, c1); k++) { const q = p(k); if (q <= p0 * (1 + 1e-9)) t += q; } return t; };
const pts = fs.existsSync(path.join(root, 'points.txt')) ? fs.readFileSync(path.join(root, 'points.txt'), 'utf8') : '';
console.log('dmgwall-bisect-1: metal Cessna trunk-2.5, 48 members per point (the gate\'s ensemble seeds 0-47)\n== points\n' + pts.trim() + '\n');
const rows = [];
for (const name of fs.readdirSync(root).filter(d => fs.statSync(path.join(root, d)).isDirectory())) {
  const M = [];
  for (const f of fs.readdirSync(path.join(root, name)).filter(f => /_\d+-\d+\.json$/.test(f))) {
    let r; try { r = JSON.parse(fs.readFileSync(path.join(root, name, f), 'utf8')); } catch (e) { continue; }
    for (const c of r.cases) { const s = c.schemes && c.schemes.inh, t = s && s.tested || 1;
      M.push({ id: +(c.case.split('#')[1] || 0), broken: c.broken, cm: s ? s.leak1cm / t : 0, cm5: s ? s.leak5cm / t : 0, mm: s ? s.leak / t : 0, door: s && s.leakBy ? (s.leakBy.doorPanel || 0) / t : 0 }); }
  }
  if (!M.length) continue;
  M.sort((a, b) => a.id - b.id);
  const k = M.filter(m => m.cm > 1e-3).length, n = M.length, f24 = M.filter(m => m.id < 24), med = (a, f) => L.ensStats(a.map(f)).median;
  rows.push({ name, n, k, up: upper95(k, n), door: M.filter(m => m.door >= 1e-3).length, cm: med(M, m => m.cm), cm5: med(M, m => m.cm5), mm: med(M, m => m.mm),
    cm24: f24.length ? med(f24, m => m.cm) : NaN, cm5_24: f24.length ? med(f24, m => m.cm5) : NaN, k24: f24.filter(m => m.cm > 1e-3).length, n24: f24.length, broken: med(M, m => m.broken) });
}
const order = ['live', 'c992', '4d01', '9b2a', '3686', 'ba97', '4e52', 'trial3u', 'trial3s'];
rows.sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name));
const live = rows.find(r => r.name === 'live'), pc = x => (100 * x).toFixed(3) + '%';
console.log('point        n   DOOR-PAD-OUT  share   upper95  doorPanel  | median 1cm  5cm    1mm    | first 24: 1cm  5cm   out | broken | Fisher vs live');
for (const r of rows) console.log(r.name.padEnd(11) + String(r.n).padStart(3) + '   ' + (r.k + '/' + r.n).padStart(6) + '      ' + (100 * r.k / r.n).toFixed(1).padStart(5) + '%  ' + (100 * r.up).toFixed(1).padStart(5) + '%   ' +
  String(r.door).padStart(3) + '      | ' + pc(r.cm).padStart(8) + ' ' + pc(r.cm5).padStart(7) + ' ' + pc(r.mm).padStart(7) + ' | ' + pc(r.cm24).padStart(8) + ' ' + pc(r.cm5_24).padStart(7) + ' ' + (r.k24 + '/' + r.n24).padStart(5) + ' | ' +
  String(r.broken).padStart(6) + ' | ' + (live && r !== live ? 'p ' + fisher(r.k, r.n - r.k, live.k, live.n - live.k).toFixed(4) : '-'));
console.log('\n(DOOR-PAD-OUT = members whose wall is out past 1 cm in more than 0.1 % of their place-frames; upper95 = the exact one-sided 95 % bound on that share; the gate today: median past 1 cm <= 0.1 %, past 5 cm <= 0.01 %)');
console.log('DONE-BISECT-SUM points ' + rows.length);
