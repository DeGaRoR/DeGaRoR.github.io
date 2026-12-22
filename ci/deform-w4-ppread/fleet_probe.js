// fleet_probe.js - deform-w4-ppread part (a). Run from flyDiy/ (built) with NODE_OPTIONS="--require <abs>/pp_hook.js"
// and PP_LOG_DIR set:  node <path>/fleet_probe.js <out.jsonl> [first] [last]
// The build list is certconv_probe.js's (ci/deform-w4-certconv/, same master): plane_lists.json rows with a file,
// builds/*.json, tools/fixtures/test_copies/*.json, LB.VALIDATED (patched twin floats as its own entry).
// Per build, the phases load (LB.loadBuild) / build (buildGen(genMigrateSpec)) / sim (makeWorld + makeSim + reset) /
// fly (2 s at 1/60, full throttle, brakes off) and, an extra, certkey (genCertKey(def)) each report the Tstatic / kV2 reads the hook counted during them.
'use strict';
const path = require('path'), fs = require('fs');
const ROOT = process.cwd(), T = path.join(ROOT, 'tools');
const LB = require(path.join(T, '_load_build.js'));
const C = require(path.join(T, 'flight_core.js'));
const S = globalThis.__ppState; if (!S) throw new Error('pp_hook not loaded');
function buildList() {
  const L = [], seen = new Set();
  const add = (file, from, extra) => { const k = file + (extra && extra.patchKey ? '#' + extra.patchKey : ''); if (seen.has(k)) { L.find(x => x.key === k).from.push(from); return; } seen.add(k); L.push(Object.assign({ key: k, file, from: [from] }, extra || {})); };
  const lists = require(path.join(ROOT, 'builds/lists/plane_lists.json'));
  for (const r of lists.planes) if (r.file) { if (fs.existsSync(path.join(ROOT, r.file))) add(r.file, 'plane_lists n=' + r.n); else add(r.file, 'plane_lists n=' + r.n + ' (FILE MISSING)', { missing: true }); }
  for (const f of fs.readdirSync(path.join(ROOT, 'builds')).filter(f => f.endsWith('.json')).sort()) add('builds/' + f, 'builds/*.json');
  for (const f of fs.readdirSync(path.join(T, 'fixtures/test_copies')).filter(f => f.endsWith('.json')).sort()) add('tools/fixtures/test_copies/' + f, 'tools/fixtures/test_copies');
  for (const [k, V] of Object.entries(LB.VALIDATED)) { if (V.patch) add(V.build, 'LB.VALIDATED ' + k + ' (patched)', { patchKey: k }); else add(V.build, 'LB.VALIDATED ' + k, {}); }
  return L;
}
const LIST = buildList();
const OUT = process.argv[2], A = +(process.argv[3] || 0), Z = Math.min(LIST.length - 1, +(process.argv[4] || LIST.length - 1));
const snap = () => { const o = {}; for (const [k, e] of Object.entries(S.reads)) o[k] = e.n; return o; };
const diff = (a, b) => { const o = {}; for (const [k, n] of Object.entries(b)) if (n !== (a[k] || 0)) o[k] = n - (a[k] || 0); return o; };
for (let i = A; i <= Z; i++) {
  const e = LIST[i], row = { i, key: e.key, phases: {} }; const t0 = Date.now();
  let s = snap();
  const ph = (name, f) => { try { return f(); } finally { const s2 = snap(); row.phases[name] = diff(s, s2); s = s2; } };
  try {
    if (e.missing) throw new Error('file missing on disk');
    const lb = ph('load', () => LB.loadBuild(e.file, e.patchKey ? { patch: LB.VALIDATED[e.patchKey].patch } : undefined));
    if (!lb.spec || !lb.spec.wings || !lb.spec.fuselage) throw new Error('not a build spec');
    row.name = lb.name;
    const def = ph('build', () => C.buildGen(C.genMigrateSpec(lb.spec)));
    row.pplant = def.spec && def.spec.pplant ? (def.spec.pplant.key || def.spec.pplant.id || typeof def.spec.pplant) : null;
    row.hasParamsProp = !!(def.params && def.params.prop);
    const sim = ph('sim', () => { const W = C.makeWorld(); const sm = C.makeSim(def, W); sm.reset(0); return sm; });
    ph('fly', () => { sim.ctl.thr = 1; sim.ctl.brake = 0; for (let k = 0; k < 120; k++) sim.step(1 / 60); });
    row.flown = true;
    ph('certkey', () => { row.certKey = typeof C.genCertKey === 'function' ? C.genCertKey(def) : null; });   // an EXTRA phase (not part of (a)): the cert key on the flown def
  } catch (err) { row.error = String(err && err.stack || err).split('\n').slice(0, 3).join(' | ').slice(0, 400); }
  row.ms = Date.now() - t0;
  fs.appendFileSync(OUT, JSON.stringify(row) + '\n');
  const tot = Object.values(row.phases).reduce((s, d) => s + Object.values(d).reduce((a, b) => a + b, 0), 0);
  console.log(new Date().toISOString() + ' ' + i + ' ' + e.key + (row.error ? ' ERROR ' + row.error : ' reads ' + tot) + ' (' + row.ms + ' ms)');
}
console.log('FLEET-END ' + A + '-' + Z + ' of ' + LIST.length);
