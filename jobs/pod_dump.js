// pod_dump.js <flyDiy dir> <out dir> [--json]: GATE POD's pod-off def digests (its own build path: buildGen(genMigrateSpec(spec)))
// for cub, jodel, c172, floats, twinf; with --json also each def as JSON. Prints "DIG <key> <digest>" lines.
'use strict';
const fs = require('fs'), path = require('path');
const [FLY, OUT] = process.argv.slice(2), JSONW = process.argv.includes('--json');
const T = path.join(path.resolve(FLY), 'tools');
const L = require(path.join(T, '_treecrash_lib.js'));
const C = L.core();
const B = {
  cub: 'builds/cub_2026-09-20_corrected.json', jodel: 'builds/jodel_2026-09-20_corrected.json',
  c172: 'builds/cessna172r_2026-11-08.json', floats: 'bugReports/cessnaFloatsWOrks.json',
  twinf: 'tools/fixtures/build_v7_ultralight_2026-09-05.json',
};
function digest(o) {
  const seen = new WeakSet();
  const s = JSON.stringify(o, (k, v) => {
    if (typeof v === 'function') return undefined;
    if (ArrayBuffer.isView(v)) return Array.from(v);
    if (v && typeof v === 'object') { if (seen.has(v)) return '[seen]'; seen.add(v); }
    return v;
  });
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
  return { d: h.toString(16) + ':' + s.length, s };
}
fs.mkdirSync(OUT, { recursive: true });
for (const [k, f] of Object.entries(B)) {
  let j = JSON.parse(fs.readFileSync(path.join(FLY, f), 'utf8'));
  if (k === 'twinf') { j.spec.gear.type = 'floats'; j.spec.cage = Object.assign({}, j.spec.cage, { gearFloats: 1 }); }
  const spec = j.spec || j;
  const def0 = C.buildGen(C.genMigrateSpec(JSON.parse(JSON.stringify(spec))));
  const r = digest(def0);
  console.log('DIG ' + k + ' ' + r.d);
  if (JSONW) fs.writeFileSync(path.join(OUT, k + '.json'), r.s);
}
