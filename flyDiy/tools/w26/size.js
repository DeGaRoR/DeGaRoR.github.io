#!/usr/bin/env node
// W26 SCRATCH: the member sizing (genSize - its float builds certified on the analytic world, 66_gen_cert genSizeSteps)
// under the reference the environment picks. node tools/w26/size.js --out f.json [--keys works,pa18f]
'use strict';
const path = require('path'), fs = require('fs');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] != null ? argv[i + 1] : d; };
const T = path.join(__dirname, '..'), TREE = path.join(T, '..'), OUT = path.resolve(opt('out', 'size.json'));
process.env.FLYDIY_CERT_CACHE = 'off'; process.chdir(T);
const C = require(path.join(T, 'flight_core.js'));
const TR = require(path.join(T, '_tour_lib.js')), PT = require(path.join(T, 'pilot_trace.js'));
const FILES = { works: 'bugReports/cessnaFloatsWOrks.json', pa18f: 'builds/pa18_floats_2026-10-23.json', hcsf: 'builds/cessna172r_floats_2026-11-08.json' };
const res = {};
for (const k of opt('keys', 'works,pa18f').split(',')) { const t0 = Date.now();
  try { const def = TR.defOf(C, PT, path.join(TREE, FILES[k])); const r = C.genSize(def.spec);
    res[k] = { ms: Date.now() - t0, rounds: r.rounds, short: r.short, n: Object.keys(r.map || {}).length, map: r.map, under: r.under };
  } catch (e) { res[k] = { err: String(e && e.message || e).slice(0, 300) }; }
  console.log('SIZE', process.env.W26_OLD === '1' ? 'old' : 'new', k, res[k].err ? 'ERR ' + res[k].err : 'rounds ' + res[k].rounds + ', ' + res[k].n + ' members sized, short ' + res[k].short + ', ' + (res[k].ms / 1000).toFixed(0) + ' s'); }
fs.writeFileSync(OUT, JSON.stringify(res));
