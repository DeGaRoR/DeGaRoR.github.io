// skisdef.js (Deform 28 Dec, never a gate; copied into tools/ by the job): tools/_skis_bytes.js's def exactly (the same load chain,
// the same defKey, the same safe() and sha1 digest), written whole to <out>.json, its digest printed. --floats: POD's twinf variant.
//   node tools/skisdef.js <build.json> <out.json> [--floats]
'use strict';
const path = require('path'), crypto = require('crypto'), fs = require('fs');
const T = __dirname;
const C = require(path.join(T, 'flight_core.js')), LB = require(path.join(T, '_load_build.js'));
const dig = s => crypto.createHash('sha1').update(s).digest('hex').slice(0, 12);
const safe = o => { const seen = new WeakSet(); return JSON.stringify(o, (k, x) => {
  if (x && typeof x === 'object') { if (seen.has(x)) return '~'; seen.add(x); if (ArrayBuffer.isView(x)) return Array.from(x); }
  return typeof x === 'function' ? undefined : x; }); };
const file = process.argv[2], out = process.argv[3], FL = process.argv.includes('--floats');
const v = Object.values(LB.VALIDATED).find(x => x.build === file);
let spec = v ? LB.loadValidated(Object.keys(LB.VALIDATED).find(k => LB.VALIDATED[k] === v)).spec : LB.loadBuild(file).spec;
if (FL) { spec = JSON.parse(JSON.stringify(spec)); spec.gear.type = 'floats'; spec.cage = Object.assign({}, spec.cage, { gearFloats: 1 }); }
const defKey = spec && spec.cooling && typeof C.genHeatAdviceOff === 'function'
  ? C.buildGen(C.genMigrateSpec(JSON.parse(JSON.stringify(Object.assign({}, spec, { cooling: C.genHeatAdviceOff(spec.cooling) }))))) : C.buildGen(C.genMigrateSpec(JSON.parse(JSON.stringify(spec))));
const s = safe(defKey);
fs.writeFileSync(out, s);
console.log(JSON.stringify({ file, floats: FL, def: dig(s), len: s.length, lump: defKey.parts && defKey.parts.dmg && defKey.parts.dmg.lump ? defKey.parts.dmg.lump.length : null }));
