// The twin floats (and Rufus) through the load door at the tree in cwd (flyDiy): the joined spec, def and flown digests
// (tools/_stol_fp.js) - one line per build, for digest_walk.js. STOL's twinFloats spec moved through the join, POD's twinf too.
const path = require('path'), T = path.resolve('tools');
const C = require(path.join(T, 'flight_core.js')), LB = require(path.join(T, '_load_build.js')), FP = require(path.join(T, '_stol_fp.js'));
const crypto = require('crypto'), H = o => crypto.createHash('sha1').update(JSON.stringify(o)).digest('hex').slice(0, 12);
const clone = o => JSON.parse(JSON.stringify(o));
const BUILDS = [['twinFloats', { validated: 'twinFloats' }], ['rufus', { file: 'builds/rufus_2026-10-18_certified.json' }]];
for (const [k, ld] of BUILDS) {
  let spec;
  try { spec = (ld.validated ? LB.loadValidated(ld.validated) : LB.loadBuild(ld.file)).spec; }
  catch (e) { console.log("  '" + k + "': 'ERR " + e.message.slice(0, 80) + "',"); continue; }
  const def = C.buildGen(clone(spec));
  const yt0 = spec.fuselage && spec.fuselage.profile ? spec.fuselage.profile[0].yt : '-';
  console.log("  '" + k + "': 'yt0 " + yt0 + ' spec ' + H(FP.preStol(spec, C.GEN_CAGE_ROW_NEUTRAL)) + ' def ' + FP.fpDef(def) + ' fly ' + FP.fpFly(C, def) + "',");
}
