// dump_specs.js <tools dir> <out.json>: the three cards' game specs (_load_build.js, the page's own load chain) for dmg_ms.js
const path = require('path'), fs = require('fs'), T = path.resolve(process.argv[2]), LB = require(path.join(T, '_load_build.js')), ROOT = path.join(T, '..');
const C = { dc3: 'builds/candidates/dc3_2026-10.json', truex: 'builds/cessna172r_2026-11-08.json', cub: 'builds/cub_2026-09-20_corrected.json' }, o = {};
for (const k in C) { const r = LB.loadBuild(path.join(ROOT, C[k])); if (r.errors && r.errors.length) console.log(k, 'errors', JSON.stringify(r.errors).slice(0, 200)); o[k] = r.spec; }
fs.writeFileSync(process.argv[3], JSON.stringify(o)); console.log('specs', Object.keys(o).join(','), fs.statSync(process.argv[3]).size);
