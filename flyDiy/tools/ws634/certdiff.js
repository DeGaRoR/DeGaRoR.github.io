#!/usr/bin/env node
// WS-634 SCRATCH: the structural certificates of the validated builds on this tree, under the law the environment picks
// (WS634_OLD=1 = the old law; else the scratch default, the budget). Disk cache off: every certificate is computed.
//   node tools/ws634/certdiff.js --out f.json            (one law)
//   node tools/ws634/certdiff.js --cmp old.json new.json (the table)
'use strict';
const path = require('path'), fs = require('fs');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] != null ? argv[i + 1] : d; };
if (argv[0] === '--cmp') {
  const A = JSON.parse(fs.readFileSync(argv[1], 'utf8')), B = JSON.parse(fs.readFileSync(argv[2], 'utf8'));
  const f64 = s => { const b = Buffer.from(s, 'base64'); return new Float64Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };
  for (const k of Object.keys(A)) {
    const a = A[k], b = B[k];
    if (!a || !b || a.err || b.err) { console.log('CERT', k, 'ERR', (a && a.err) || '', (b && b.err) || ''); continue; }
    if (a.none || b.none) { console.log('CERT', k, 'no certificate', a.none ? 'old' : '', b.none ? 'new' : ''); continue; }
    let nd = 0, mr = 0, mi = -1;
    for (const key of ['Ft', 'Fc']) { const x = f64(a[key]), y = f64(b[key]);
      for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) { nd++; const r = Math.abs(y[i] - x[i]) / Math.max(1e-9, Math.abs(x[i])); if (r > mr) { mr = r; mi = i; } } }
    const sc = ['limit', 'ult', 'neg', 'm', 'sink'].filter(q => JSON.stringify(a[q]) !== JSON.stringify(b[q]));
    console.log('CERT', k.padEnd(10), nd === 0 && !sc.length ? 'SAME (bit for bit)' : 'MOVED: ' + nd + ' member values of ' + 2 * a.nb + ', worst ' + (100 * mr).toFixed(2) + ' % (member ' + mi + ')' + (sc.length ? '; scalars ' + sc.map(q => q + ' ' + JSON.stringify(a[q]) + ' -> ' + JSON.stringify(b[q])).join(', ') : ''), '| ms', a.ms, b.ms);
  }
  process.exit(0);
}
const TREE = path.resolve('.'), T = path.join(TREE, 'tools'), OUT = path.resolve(opt('out', 'cert.json'));
process.env.FLYDIY_CERT_CACHE = 'off'; process.chdir(T);
const C = require(path.join(T, 'flight_core.js'));
const TR = require(path.join(T, '_tour_lib.js')), PT = require(path.join(T, 'pilot_trace.js'));
const { attachCert } = require(path.join(T, '_cert.js'));
const LIST = { cub: 'builds/cub_2026-09-20_corrected.json', jodel: 'builds/jodel_2026-09-20_corrected.json', cessna: 'builds/cessna172r_2026-11-08.json',
  cessnaF: 'builds/cessna172_floats_2026-11.json', pa18f: 'builds/pa18_floats_2026-10-23.json', pc6: 'builds/candidates/pc6_drafting_2026-11-11.json',
  pc6f: 'builds/candidates/pc6_floats_2026-11-13.json', etrainer: 'builds/candidates/electric_trainer.json', tigermoth: 'builds/candidates/tigermoth_2026-10.json',
  stearman: 'builds/candidates/stearman_2026-10.json', camel: 'builds/candidates/camel_2026-10.json', dc3: 'builds/candidates/dc3_2026-10.json',
  ruckus: 'builds/candidates/ruckus_std_2026-11-09.json', petrel: 'tools/fixtures/test_copies/superpetrel_V4_1.json', chinook: 'builds/chinook_2026-09-21_corrected.json',
  archaeo: 'builds/archaeopteryx_2026-11-10.json', ls4: 'builds/candidates/ls4_2026-11.json', works: 'bugReports/cessnaFloatsWOrks.json',
  four: 'tools/fixtures/test_copies/build_v10_engcfg_four_2026-10-22.json' };
const b64 = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
const res = {};
console.log('law', JSON.stringify(C.PAR.swirlBudget || 'old'));
for (const [k, f] of Object.entries(LIST)) {
  const t0 = Date.now();
  try {
    const def = TR.defOf(C, PT, path.join(TREE, f)); def.params = Object.assign({}, def.params, { damage: true });
    const c = attachCert(C, def, { disk: false });
    res[k] = c ? { nb: c.nb, Ft: b64(c.Ft), Fc: b64(c.Fc), limit: c.limit, ult: c.ult, neg: c.neg, m: c.m, sink: c.sink, ms: Date.now() - t0 } : { none: true, ms: Date.now() - t0 };
  } catch (e) { res[k] = { err: String(e && e.message || e).slice(0, 200) }; }
  console.log(k, res[k].err ? 'ERR ' + res[k].err : res[k].none ? 'none' : 'nb ' + res[k].nb + ' ' + res[k].ms + ' ms');
}
fs.writeFileSync(OUT, JSON.stringify(res));
