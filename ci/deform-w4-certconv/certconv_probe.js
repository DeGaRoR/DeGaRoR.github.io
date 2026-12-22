// ci/deform-w4-certconv/certconv_probe.js - a node PROBE (no gate): across the fleet, does the certificate keep static
// case solves that never converged, and do they govern any member's envelope?
// Run from flyDiy/ (built):  node <path>/certconv_probe.js <shard> <nShards> <out.jsonl>      (or: --list to print the list)
// The core: tools/flight_core.js compiled IN MEMORY with two instrumentation edits in 66_gen_cert (nothing on disk is
// changed): genCertForces keeps its final max residual and max |u| (out.rmax, out.umax); genCertifySteps' put(name, Fb)
// reports each case's solve to globalThis.__PUT (the put() name is the case name - every static case passes through
// put with the genCertForces result it was solved by).
// GOVERNS: a member is governed by case ci when the final certificate's byT[bi] === ci (with Ft[bi] > 0) or byC[bi] ===
// ci (with Fc[bi] > 0) - genCertCombine's own record of which case set the member's envelope (66_gen_cert.js 1220-1271:
// the max over cases, then the mirror and mount-kind rules, which carry byT / byC with the value they copy).
'use strict';
const path = require('path'), fs = require('fs'), Module = require('module');
const ROOT = process.cwd(), T = path.join(ROOT, 'tools');
const LB = require(path.join(T, '_load_build.js'));

// ---- the build list (each distinct file once; the validated table's patched twin floatplane as its own entry) ----
function buildList() {
  const L = [], seen = new Set();
  const add = (file, from, extra) => { const k = file + (extra && extra.patchKey ? '#' + extra.patchKey : ''); if (seen.has(k)) { const e = L.find(x => x.key === k); e.from.push(from); return; } seen.add(k); L.push(Object.assign({ key: k, file, from: [from] }, extra || {})); };
  const lists = require(path.join(ROOT, 'builds/lists/plane_lists.json'));
  for (const r of lists.planes) if (r.file) { if (fs.existsSync(path.join(ROOT, r.file))) add(r.file, 'plane_lists n=' + r.n + ' ' + r.name, { realFigures: /REAL-FIGURES/.test(JSON.stringify(r)) ? (r.note || r.name).match(/REAL-FIGURES[^;,)]*/)[0] : null }); else add(r.file, 'plane_lists n=' + r.n + ' (FILE MISSING)', { missing: true }); }
  for (const f of fs.readdirSync(path.join(ROOT, 'builds')).filter(f => f.endsWith('.json')).sort()) add('builds/' + f, 'builds/*.json');
  for (const f of fs.readdirSync(path.join(T, 'fixtures/test_copies')).filter(f => f.endsWith('.json')).sort()) add('tools/fixtures/test_copies/' + f, 'tools/fixtures/test_copies');
  for (const [k, V] of Object.entries(LB.VALIDATED)) {
    if (V.patch) add(V.build, 'LB.VALIDATED ' + k + ' (patched)', { patchKey: k, validated: k });
    else add(V.build, 'LB.VALIDATED ' + k, {});
  }
  for (const e of L) { for (const [k, V] of Object.entries(LB.VALIDATED)) if (!V.patch && V.build === e.file) e.validated = k;
    if (/archaeopteryx/i.test(e.file)) e.archae = true; if (/pc6/i.test(e.file)) e.pc6 = true; }
  return L;
}
const LIST = buildList();
if (process.argv.includes('--list')) { LIST.forEach((e, i) => console.log(i + ' ' + JSON.stringify(e))); process.exit(0); }
const [shard, nSh, OUT] = [+process.argv[2], +process.argv[3], process.argv[4]];

// ---- the instrumented core ----
let src = fs.readFileSync(path.join(T, 'flight_core.js'), 'utf8');
const EDITS = [
  ['  out.U = i => u[i]; out.iters = it; out.conv = du;',
   '  out.U = i => u[i]; out.iters = it; out.conv = du; { let rm = 0; for (let q = 0; q < N; q++) rm = Math.max(rm, Math.abs(r[q])); out.rmax = rm; let um = 0; for (let q = 0; q < u.length; q++) um = Math.max(um, Math.abs(u[q])); out.umax = um; }'],
  ['const put = (name, Fb) => { if (!Fb) return;',
   'const put = (name, Fb) => { if (globalThis.__PUT) globalThis.__PUT(name, Fb); if (!Fb) return;'],
];
for (const [o, n] of EDITS) { const k = src.split(o).length - 1; if (k !== 1) throw new Error('anchor found ' + k + ' times: ' + o); src = src.replace(o, () => n); }
const fn = path.join(T, 'flight_core_certconv');   // (no .js: the core's freshness check skips it)
const m = new Module(fn, module); m.filename = fn; m.paths = Module._nodeModulePaths(T); m._compile(src, fn);
const C = m.exports;

for (let i = 0; i < LIST.length; i++) {
  if (i % nSh !== shard) continue;
  const e = LIST[i], row = { i, key: e.key, file: e.file, from: e.from, validated: e.validated || null, realFigures: e.realFigures || null, archae: !!e.archae, pc6: !!e.pc6 };
  const t0 = Date.now();
  try {
    if (e.missing) throw new Error('file missing on disk');
    const lb = LB.loadBuild(e.file, e.patchKey ? { patch: LB.VALIDATED[e.patchKey].patch } : undefined);
    if (lb.errors && lb.errors.length) row.loadErrors = lb.errors;
    if (!lb.spec || typeof lb.spec !== 'object' || !(lb.spec.wings || lb.spec.geom) || !lb.spec.fuselage) throw new Error('not a build spec (no wings / fuselage)');
    const def = C.buildGen(C.genMigrateSpec(lb.spec));
    row.name = lb.name; row.nb = def.beams.length; row.category = def.spec && def.spec.category || null;
    const puts = [];
    globalThis.__PUT = (name, Fb) => puts.push(Fb ? { name, conv: Fb.conv, iters: Fb.iters, rmax: Fb.rmax, umax: Fb.umax } : { name, nul: true });
    const t1 = Date.now();
    const cert = C.genCertify(def);
    delete globalThis.__PUT;
    row.certMs = Date.now() - t1; row.limit = cert.limit; row.ult = cert.ult; row.nCases = cert.names.length; row.nPut = puts.length;
    const gov = {}; cert.names.forEach(nm => { gov[nm] = 0; });
    for (let bi = 0; bi < def.beams.length; bi++) {
      const a = cert.Ft[bi] > 0 && cert.byT[bi] >= 0 ? cert.names[cert.byT[bi]] : null, c = cert.Fc[bi] > 0 && cert.byC[bi] >= 0 ? cert.names[cert.byC[bi]] : null;
      if (a) gov[a]++; if (c && c !== a) gov[c]++;
    }
    const pk = p => ({ name: p.name, conv: p.conv, iters: p.iters, umax: p.umax, rmax: p.rmax, governs: gov[p.name] != null ? gov[p.name] : null });
    row.bad = puts.filter(p => !p.nul && !(p.conv < 1e-3)).map(pk);
    row.soft = puts.filter(p => !p.nul && p.conv > 1e-6 && p.conv < 1e-3).map(pk);
    row.nulls = puts.filter(p => p.nul).map(p => p.name);
    row.badGoverning = row.bad.reduce((s, p) => s + (p.governs || 0), 0);
    let mx = 0, mb = -1; for (let bi = 0; bi < cert.Ft.length; bi++) if (cert.Ft[bi] > mx) { mx = cert.Ft[bi]; mb = bi; }
    row.maxFt = { kN: mx / 1000, beam: mb, case: mb >= 0 ? cert.names[cert.byT[mb]] : null };
    const t2 = Date.now();
    const FD = C.genFicheDestroy(def, { cert });
    row.destroyMs = Date.now() - t2;
    row.verdict = FD.ok ? FD.verdict : 'NOT RUN: ' + FD.why; row.brokeAt = FD.brokeAt; row.breakAt = FD.breakAt; row.brokeKey = FD.brokeKey || null; row.firstBreak = FD.firstBreak || null;
  } catch (err) { row.error = String(err && err.message || err).slice(0, 400); delete globalThis.__PUT; }
  row.ms = Date.now() - t0;
  fs.appendFileSync(OUT, JSON.stringify(row) + '\n');
  console.log(new Date().toISOString() + ' ' + i + ' ' + e.key + ' ' + (row.error ? 'ERROR ' + row.error : 'bad ' + row.bad.length + ' governing ' + row.badGoverning + ' verdict ' + row.verdict) + ' (' + row.ms + ' ms)');
}
console.log('SHARD-END ' + shard + '/' + nSh);
