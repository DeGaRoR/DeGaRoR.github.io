#!/usr/bin/env node
// bench_formula_compare.js - THE WING LOADING: TODAY'S RIG AGAINST THE SOLVED CHECK, ON THE OFFICIAL ROSTER (USER 6 Dec: "a
// quick calculation for the wings and the structure integrity, without simulation"; the brief: "the formula must agree with
// today's load simulation on the official roster - list every plane where the verdicts differ, with both numbers").
// Per plane of builds/lists/official_planes.json (its card's spec, as the garage builds it): the rig (65_gen_loadtest
// makeLoadTest, stepped to its end at 1/60 s, the quick run's own cfg - bench_worker benchLoadCfg) and genLoadStatic
// (66_gen_cert: the same bench case as three static equilibria). The verdict is bench.js benchLoadVerdict's rule: a member
// let go (BROKE UP / SIM DIVERGED) or the tip past LOAD_TIP_CAP (15 %) of the semispan at the ultimate is NOT HELD.
// Usage: node tools/bench_formula_compare.js [--out <file.json>] [--only n,n]   (needs tools/flight_core.js built)
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const CORE = require('./flight_core.js');
const argv = process.argv.slice(2), opt = k => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : null; };
const OUT = opt('out'), ONLY = opt('only') ? opt('only').split(',').map(Number) : null;
const CAP = 15;   // bench.js LOAD_TIP_CAP
const ids = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds/lists/official_planes.json'), 'utf8')).rows;
const list = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds/lists/plane_lists.json'), 'utf8')).planes;
const by = new Map(list.map(p => [p.n, p]));
const f1 = v => (v == null || !isFinite(v)) ? '-' : (+v).toFixed(1);
const okOf = s => !!s && s.ok !== false && !/BROKE UP|SIM DIVERGED|NOT SOLVED/.test(String(s.verdict || '')) && s.ultPct != null && isFinite(s.ultPct) && s.ultPct <= CAP;
const rows = [];
for (const n of ids) {
  if (ONLY && !ONLY.includes(n)) continue;
  const p = by.get(n), row = { n, name: p ? p.name : '?', file: p ? p.file : null };
  try {
    const card = JSON.parse(fs.readFileSync(path.join(ROOT, p.file), 'utf8')), spec = card.spec || card;
    const cfg = { material: (spec.fuselage && spec.fuselage.material) || undefined,
                  wingMaterial: typeof CORE.genSurfKey === 'function' ? CORE.genSurfKey(spec, 'wing', 0) : undefined };
    // the rig, as the bench's quick run steps it
    let def = CORE.buildGen(JSON.parse(JSON.stringify(spec)));
    const sim = CORE.makeSim(def, null); sim.reset(0);
    const rig = CORE.makeLoadTest(sim, def, Object.assign({}, cfg));
    const t0 = Date.now(); let k = 0;
    while (rig.state.ok && !rig.state.done && k < 60 * 60) { rig.step(1 / 60); k++; }
    const R = rig.state; row.rigMs = Date.now() - t0;
    row.rig = { ok: R.ok, why: R.why, verdict: R.verdict, limitPct: R.limitPct, ultPct: R.ultPct, ultYield: R.ultYield, worstCls: R.worstCls, frames: k };
    // the solved check, on a fresh build
    def = CORE.buildGen(JSON.parse(JSON.stringify(spec)));
    const S = CORE.genLoadStatic(def, cfg);
    row.static = { ok: S.ok, why: S.why, verdict: S.verdict, limitPct: S.limitPct, ultPct: S.ultPct, ultYield: S.ultYield, worstCls: S.worstCls, ms: S.ms, iters: S.iters };
    row.held = { rig: okOf(R), static: okOf(S) };
    row.agree = row.held.rig === row.held.static;
    row.dUlt = (R.ultPct != null && S.ultPct != null) ? S.ultPct - R.ultPct : null;
  } catch (e) { row.error = String(e && e.message || e); }
  rows.push(row);
  console.log(String(n).padStart(4) + ' ' + String(row.name).slice(0, 26).padEnd(26) + (row.error ? ' ERROR ' + row.error.slice(0, 120)
    : ' rig ' + (row.held.rig ? 'HELD' : 'NOT ') + ' ult ' + f1(row.rig.ultPct).padStart(6) + ' % lim ' + f1(row.rig.limitPct).padStart(5) + ' y ' + f1(row.rig.ultYield).padStart(5) + ' (' + row.rigMs + ' ms)'
      + ' | solved ' + (row.held.static ? 'HELD' : 'NOT ') + ' ult ' + f1(row.static.ultPct).padStart(6) + ' % lim ' + f1(row.static.limitPct).padStart(5) + ' y ' + f1(row.static.ultYield).padStart(5) + ' (' + f1(row.static.ms) + ' ms)'
      + (row.agree ? '' : '   <== VERDICTS DIFFER')));
}
const differ = rows.filter(r => !r.error && !r.agree), err = rows.filter(r => r.error);
const dd = rows.filter(r => r.dUlt != null).map(r => Math.abs(r.dUlt)).sort((a, b) => a - b);
console.log('\n' + rows.length + ' planes: ' + (rows.length - differ.length - err.length) + ' agree, ' + differ.length + ' differ, ' + err.length + ' errors'
  + (dd.length ? ' | |ult difference| median ' + dd[dd.length >> 1].toFixed(2) + ' pts, max ' + dd[dd.length - 1].toFixed(2) : ''));
for (const r of differ) console.log('  DIFFER ' + r.n + ' ' + r.name + ': rig ' + r.rig.verdict + ' ' + f1(r.rig.ultPct) + ' % / solved ' + r.static.verdict + ' ' + f1(r.static.ultPct) + ' %');
if (OUT) fs.writeFileSync(OUT, JSON.stringify({ when: new Date().toISOString(), cap: CAP, rows }, null, 1));
