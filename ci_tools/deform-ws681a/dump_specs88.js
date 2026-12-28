// dump_specs88.js <tools dir> <out.json>: eqv2's PLANES (the same filter, verbatim) -> { "<plane file>": LB.loadBuild(file).spec }
// for Housekeeping's remote_calc port of eqv2 (--specs=<file>). Exit 1 if any plane has no spec.
const path = require('path'), fs = require('fs'), T = path.resolve(process.argv[2]), LB = require(path.join(T, '_load_build.js')), ROOT = path.join(T, '..');
const PLAYER = ['reproduction', 'story', 'original', 'wip'];
const LISTS = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds/lists/plane_lists.json'), 'utf8')).planes;
const seen = new Set();
const PLANES = LISTS.filter(p => PLAYER.includes(p.list) && !p.rides && p.file && fs.existsSync(path.join(ROOT, p.file)) && !seen.has(p.file) && seen.add(p.file));
const o = {}; let bad = 0;
for (const p of PLANES) {
  let r = null; try { r = LB.loadBuild(path.join(ROOT, p.file)); } catch (e) { console.log('THROW', p.file, String(e).slice(0, 200)); }
  if (r && r.errors && r.errors.length) console.log('errors', p.file, JSON.stringify(r.errors).slice(0, 200));
  if (!r || !r.spec) { bad++; console.log('NO SPEC', p.file); continue; }
  o[p.file] = r.spec;
}
fs.writeFileSync(process.argv[3], JSON.stringify(o));
console.log('planes', PLANES.length, 'specs', Object.keys(o).length, 'missing', bad, 'bytes', fs.statSync(process.argv[3]).size);
process.exit(bad ? 1 : 0);
