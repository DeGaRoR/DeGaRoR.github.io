#!/usr/bin/env node
// W26 SCRATCH (A0's review of Codex water-26): the structural certificates on this tree under the reference the environment
// picks (W26_OLD=1 = the bed, the old; else the still water). A float build is certified on the analytic world, as the
// game's bench worker does (bench_worker.js genCertAttach(def, {world: makeWorld()})); the rest with no world (controls).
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
const LIST = { cub: 'builds/cub_2026-09-20_corrected.json', archaeo: 'builds/archaeopteryx_2026-11-10.json',
  works: 'bugReports/cessnaFloatsWOrks.json', hcsf: 'builds/cessna172r_floats_2026-11-08.json', pa18f: 'builds/pa18_floats_2026-10-23.json',
  cubf: 'builds/client_cub_floats_2026-11-13.json', pa18c160: 'builds/candidates/pa18_floats_chord160.json', pc6f: 'builds/candidates/pc6_floats_2026-11-13.json',
  twinf: 'builds/candidates/Twin_busher_floats_4b.json', ulf: 'builds/candidates/build_v7_ultralight_2026-09-05_floats.json' };
const b64 = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
const res = {};
console.log('law', process.env.W26_OLD === '1' ? 'old (bed)' : 'new (still water)');
for (const [k, f] of Object.entries(LIST)) {
  const t0 = Date.now();
  try {
    const def = TR.defOf(C, PT, path.join(TREE, f)); def.params = Object.assign({}, def.params, { damage: true });
    const fl = !!(def.parts && def.parts.floats); def.cert = null;
    const c = fl ? C.genCertAttach(def, { world: C.makeWorld() }) : attachCert(C, def, { disk: false });
    res[k] = c ? { floats: fl, nb: c.nb, Ft: b64(c.Ft), Fc: b64(c.Fc), limit: c.limit, ult: c.ult, neg: c.neg, m: c.m, sink: c.sink, ms: Date.now() - t0 } : { none: true, ms: Date.now() - t0 };
  } catch (e) { res[k] = { err: String(e && e.message || e).slice(0, 200) }; }
  console.log(k, res[k].err ? 'ERR ' + res[k].err : res[k].none ? 'none' : 'nb ' + res[k].nb + ' ' + res[k].ms + ' ms');
}
fs.writeFileSync(OUT, JSON.stringify(res));
