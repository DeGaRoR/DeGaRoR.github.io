// Re-take ONE build's record of GATE STOL's fixture in the tree <flyDiy root>, as tools/_stol_samebits.js --capture does
// (spec pre-STOL, def, fly, draw, check), keeping its old lap; writes the fixture in place and prints old -> new per field.
// node stol_build_rec.js <flyDiy root> <build key>
const fs = require('fs'), z = require('zlib'), path = require('path');
const ROOT = path.resolve(process.argv[2]), K = process.argv[3], T = path.join(ROOT, 'tools');
const C = require(path.join(T, 'flight_core.js')), LB = require(path.join(T, '_load_build.js')), FP = require(path.join(T, '_stol_fp.js'));
require(path.join(T, '_bake_joined.js')).loadPanel();
const F = path.join(T, 'fixtures', 'stol_baseline.json.gz');
const B = JSON.parse(z.gunzipSync(fs.readFileSync(F)));
const old = B.builds[K]; if (!old) throw new Error('no build ' + K);
const clone = o => JSON.parse(JSON.stringify(o));
const LD = old.load, spec = (LD.validated ? LB.loadValidated(LD.validated) : LB.loadBuild(LD.file)).spec;
const def = C.buildGen(clone(spec));
const rec = Object.assign({}, old, { spec: FP.preStol(spec, C.GEN_CAGE_ROW_NEUTRAL), def: FP.fpDef(def), fly: FP.fpFly(C, def), draw: FP.fpDraw(C, def) },
  FP.fpCheck(C, C.buildGen(clone(spec))));
rec.lap = FP.fpLap(C, C.buildGen(clone(spec)));
for (const f of Object.keys(rec)) if (JSON.stringify(rec[f]) !== JSON.stringify(old[f])) {
  if (f === 'spec') { const d = []; const walk = (a, b, p) => { if (JSON.stringify(a) === JSON.stringify(b)) return; if (a && b && typeof a === 'object' && typeof b === 'object') { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) walk(a[k], b[k], p + '.' + k); } else d.push(p + ': ' + JSON.stringify(a) + ' -> ' + JSON.stringify(b)); }; walk(old.spec, rec.spec, 'spec'); console.log(d.slice(0, 30).join('\n')); }
  else console.log(f + ': ' + JSON.stringify(old[f]).slice(0, 200) + ' -> ' + JSON.stringify(rec[f]).slice(0, 200));
}
const A0=JSON.stringify(Object.assign({},B,{builds:Object.assign({},B.builds,{[K]:0})}));
B.builds[K] = rec;
console.log('the rest untouched: ' + (A0===JSON.stringify(Object.assign({},B,{builds:Object.assign({},B.builds,{[K]:0})}))));
fs.writeFileSync(F, z.gzipSync(Buffer.from(JSON.stringify(B)), { level: 9 }));
console.log('wrote ' + K + ' into ' + F);
