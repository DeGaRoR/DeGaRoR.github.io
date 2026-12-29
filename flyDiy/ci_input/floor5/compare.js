#!/usr/bin/env node
// compare.js (ci input floor-diag-5): reads the RES lines of diag_<tree>_<card>.txt and prints the verdicts.
'use strict';
const fs = require('fs'), path = require('path');
const OUT = process.argv[2];
const read = f => { const R = {}; let t = ''; try { t = fs.readFileSync(path.join(OUT, f), 'utf8'); } catch (e) { return null; }
  for (const l of t.split('\n')) { const m = /^RES (\S+) (.*)$/.exec(l); if (m) try { R[m[1]] = JSON.parse(m[2]); } catch (e) {} } R._threw = /THREW/.test(t); return R; };
const cdiff = (a, b, pre, out) => { const ks = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
  for (const k of ks) { const x = a ? a[k] : undefined, y = b ? b[k] : undefined;
    if (x && y && typeof x === 'object' && typeof y === 'object' && !Array.isArray(x)) cdiff(x, y, pre + k + '.', out);
    else if (JSON.stringify(x) !== JSON.stringify(y)) out.push(pre + k + ': ' + JSON.stringify(x) + ' -> ' + JSON.stringify(y)); } return out; };
let fails = 0;
const ok = (c, l) => { if (!c) fails++; console.log((c ? '  ok    ' : '  FAIL  ') + l); };
const mx = a => Array.isArray(a) && a.length ? Math.max(...a).toFixed(1) + ' ms (n ' + a.length + ', ' + a.map(x => x.toFixed(0)).join('/') + ')' : 'none';
for (const card of ['new', 'master']) {
  const C = read('diag_cure_' + card + '.txt'), M = read('diag_master_' + card + '.txt');
  console.log('#### card ' + card);
  if (!C || !M) { ok(false, 'outputs present (cure ' + !!C + ', master ' + !!M + ')'); continue; }
  ok(!C._threw && !M._threw, 'no THREW (cure ' + C._threw + ', master ' + M._threw + ')');
  const g = (R, k) => R[k] ? R[k].groundY : undefined;
  console.log('  floors cure: A ' + g(C, 'A.floor') + ' U ' + g(C, 'U.floor') + ' F ' + g(C, 'F.floor') + ' R ' + g(C, 'R.floor') + ' G ' + g(C, 'G.floor') + ' G2 ' + g(C, 'G2.floor'));
  console.log('  floors master: A ' + g(M, 'A.floor') + ' U ' + g(M, 'U.floor') + ' F ' + g(M, 'F.floor') + ' R ' + g(M, 'R.floor') + ' G ' + g(M, 'G.floor') + ' G2 ' + g(M, 'G2.floor'));
  console.log('  how: U ' + C['U.how'] + ' | G ' + C['G.how']);
  // fresh-open bits unchanged
  const dA = cdiff(M['A.save'], C['A.save'], '', []);
  ok(dA.length === 0 && JSON.stringify(M['A.floor']) === JSON.stringify(C['A.floor']), 'FRESH: the card opened saves and stands the same on both trees ' + (dA.slice(0, 6).join(' ; ') || ''));
  ok(JSON.stringify(M['F.floor']) === JSON.stringify(C['F.floor']), 'FRESH: the fresh cowl open stands the same on both trees');
  // the cure
  ok(g(C, 'U.floor') === g(C, 'F.floor') && C['U.floor'].sitY === C['F.floor'].sitY, 'ANCHOR floor: in session == fresh open (' + g(C, 'U.floor') + ' / ' + g(C, 'F.floor') + ')');
  ok(Array.isArray(C['UvsF.save']) && C['UvsF.save'].length === 0, 'ANCHOR save: in session == fresh open ' + JSON.stringify(C['UvsF.save']).slice(0, 600));
  ok(Array.isArray(C['RvsU.save']) && C['RvsU.save'].length === 0, 'ANCHOR reopen gives itself back ' + JSON.stringify(C['RvsU.save']).slice(0, 600));
  ok(g(C, 'G.floor') === g(C, 'G2.floor'), 'GEAR floor: in session == its save opened (' + g(C, 'G.floor') + ' / ' + g(C, 'G2.floor') + ')');
  ok(Array.isArray(C['G2vsG.save']) && C['G2vsG.save'].length === 0, 'GEAR save: its reopen gives itself back ' + JSON.stringify(C['G2vsG.save']).slice(0, 600));
  console.log('  master for the record: anchor floor U ' + g(M, 'U.floor') + ' / F ' + g(M, 'F.floor') + ' ; UvsF ' + JSON.stringify(M['UvsF.save']).slice(0, 300) +
    ' ; gear G ' + g(M, 'G.floor') + ' / G2 ' + g(M, 'G2.floor') + ' ; G2vsG ' + JSON.stringify(M['G2vsG.save']).slice(0, 300));
  console.log('  TIME CAGE_ON_BUILD (node page, no throttle): anchor U cure ' + mx(C['U.ms']) + ' | master ' + mx(M['U.ms']));
  console.log('  TIME CAGE_ON_BUILD (node page, no throttle): gear G  cure ' + mx(C['G.ms']) + ' | master ' + mx(M['G.ms']));
}
console.log(fails ? 'FLOOR-DIAG5: FAIL (' + fails + ')' : 'FLOOR-DIAG5: PASS');
