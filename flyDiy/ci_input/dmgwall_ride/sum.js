#!/usr/bin/env node
// ci input wallride-1 (from dmgwall-keel-1; Planes, not for merging): the ride / noride arms' members side by side - per member the
// broken count, the wall out past 1 mm / 1 cm / 5 cm (shares of the place-frames tested), the worst leak, the top wall
// groups past 1 mm; per arm the median / p90 (GATE DMGWALL's limits: 1 cm <= 0.1 %, 5 cm <= 0.01 %); and the rank test
// (two-sided Mann-Whitney, _treecrash_lib.rankTest) of keel vs nokeel on each share.
// Run: node ci_input/dmgwall_keel/sum.js <outdir>
'use strict';
const fs = require('fs'), path = require('path');
const L = require(path.join(process.env.FLYDIY_DIR ? path.resolve(process.env.FLYDIY_DIR) : path.join(__dirname, '..', '..'), 'tools', '_treecrash_lib.js'));
const dir = process.argv[2];
const steps = fs.existsSync(path.join(dir, 'steps.txt')) ? fs.readFileSync(path.join(dir, 'steps.txt'), 'utf8') : '';
console.log('wallride-1: metal Cessna trunk-2.5, the wall riding its covering (ride) vs DMGWALL_WALLRIDE=0 (noride), one tree\n== steps\n' + steps.trim());
const arms = {};
for (const f of fs.readdirSync(dir).filter(f => /^[a-z0-9]+_\d+-\d+\.json$/.test(f))) {
  const arm = f.split('_')[0]; arms[arm] = arms[arm] || [];
  let r; try { r = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) { console.log('UNREADABLE ' + f); continue; }
  for (const c of r.cases) {
    const s = c.schemes && c.schemes.inh, id = +(c.case.split('#')[1] || 0);
    if (!s) { arms[arm].push({ id, broken: c.broken, none: true }); continue; }
    const t = s.tested || 1;
    arms[arm].push({ id, broken: c.broken, pieces: c.pieces, mm: s.leak / t, cm: s.leak1cm / t, cm5: s.leak5cm / t, worst: s.worstLeak,
      door: (s.leakBy && s.leakBy.doorPanel || 0) / t, guard: s.guard || null, torn: s.torn, removed: s.removed, followed: s.followed, tns: s.tornNoStrain, mir: s.mirrorN != null ? [s.mirrorMax, s.mirrorN, s.mirrorGhosts] : null, by: Object.entries(s.leakBy || {}).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, n]) => k + ' ' + (100 * n / t).toFixed(3) + '%').join(', ') });
  }
}
const pc = x => (100 * x).toFixed(3) + ' %';
for (const [arm, M] of Object.entries(arms)) {
  M.sort((a, b) => a.id - b.id);
  console.log('\n== ' + arm + ' (' + M.length + ' members)');
  for (const m of M) console.log(m.none ? '  #' + m.id + ' nothing broke (' + m.broken + ')' :
    '  #' + String(m.id).padEnd(3) + ' broken ' + String(m.broken).padStart(4) + '  1mm ' + pc(m.mm).padStart(9) + '  1cm ' + pc(m.cm).padStart(9) + '  5cm ' + pc(m.cm5).padStart(9) + '  worst ' + m.worst + ' m  torn ' + m.torn + ' removed ' + m.removed + ' followed ' + m.followed + ' tns ' + m.tns + (m.mir ? '  MIRROR worst ' + (1000 * m.mir[0]).toFixed(4) + ' mm over ' + m.mir[1] + ' (ghosts ' + m.mir[2] + ')' : '') + '  by ' + m.by);
  const ok = M.filter(m => !m.none);
  // (wallguard-2: the sliver guard per member - place-frames off their covering / on the ramp, of all wallAt calls - and q's
  // histogram summed over the arm, 0.25 dex bins from 1e-4: [<1e-4, 1e-4.., ...])
  const G = ok.filter(m => m.guard && m.guard.frames);
  if (G.length) {
    console.log('  WALLGUARD per member (off / ramp, % of wall place-frames): ' + G.map(m => '#' + m.id + ' ' + (100 * m.guard.out / m.guard.frames).toFixed(2) + '/' + (100 * m.guard.part / m.guard.frames).toFixed(2)).join('  '));
    const H = new Array(22).fill(0); for (const m of G) if (m.guard.qh) m.guard.qh.forEach((n, i) => { H[i] += n; });
    const tot = H.reduce((x, y) => x + y, 0) || 1;
    console.log('  q histogram (h_min / |offset|; share of wall place-frames): ' + H.map((n, i) => (i === 0 ? '<1e-4' : '1e' + (-4 + (i - 1) / 4).toFixed(2)) + ' ' + (100 * n / tot).toFixed(3) + '%').filter(x => !/ 0\.000%$/.test(x)).join(', '));
  }
  console.log('  DOOR-PAD-OUT group (past 1 cm over 0.1 %): ' + ok.filter(m => m.cm > 1e-3).length + '/' + ok.length + '   doorPanel leak >= 0.1 %: ' + ok.filter(m => m.door >= 1e-3).length + '/' + ok.length);
  if (ok.length) for (const [f, lim] of [['mm', 0.02], ['cm', 1e-3], ['cm5', 1e-4], ['broken', null]]) {
    const S = L.ensStats(ok.map(m => m[f]));
    console.log('  ' + f.padEnd(6) + ' median ' + (f === 'broken' ? S.median : pc(S.median)) + '  p10 ' + (f === 'broken' ? S.p10 : pc(S.p10)) + '  p90 ' + (f === 'broken' ? S.p90 : pc(S.p90)) +
      (lim != null ? '  members over the gate limit ' + ok.filter(m => m[f] > lim).length + '/' + ok.length : ''));
  }
}
const A = (arms.ride || []).filter(m => !m.none), B = (arms.noride || []).filter(m => !m.none);
if (A.length && B.length) {
  console.log('\n== ride vs noride (Mann-Whitney, two-sided)');
  for (const f of ['mm', 'cm', 'cm5', 'broken', 'removed']) { const t = L.rankTest(A.map(m => m[f]), B.map(m => m[f])); console.log('  ' + f.padEnd(6) + ' z ' + t.z.toFixed(2) + '  p ' + t.p.toFixed(3)); }
  // the same 24 seeds in both arms: the paired view (a seed nudges the same nodes by the same amounts)
  const pair = A.map(a => [a, B.find(b => b.id === a.id)]).filter(x => x[1]);
  console.log('  broken identical by seed (the drawing never moves the physics): ' + pair.filter(([a, b]) => a.broken === b.broken).length + ' of ' + pair.length);
  console.log('  paired by seed: ride worse past 1 cm in ' + pair.filter(([a, b]) => a.cm > b.cm).length + ', better in ' + pair.filter(([a, b]) => a.cm < b.cm).length + ' of ' + pair.length);
}
console.log('\nDONE-SUM members ' + Object.entries(arms).map(([k, M]) => k + ' ' + M.length).join(' '));
