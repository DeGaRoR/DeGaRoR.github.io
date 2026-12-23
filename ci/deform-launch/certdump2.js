// certdump.js - deform-launch 3). From flyDiy/ of a side: node certdump.js <outdir> [--part=k/N]
// certdump2.js = certdump.js + env CORE (a local core copy) and env FILES (a list)
// Every builds/lists/plane_lists.json planes[] file (unique; this part's share): genCertify on the built def (LB.loadBuild(file).spec -> buildGen, no map),
// Ft and Fc written exactly (Float64 as base64) + the case names, one JSON line per file into <outdir>/<k>.jsonl; ERR lines for a throw.
'use strict';
const fs = require('fs'), path = require('path');
const C = require(path.resolve(process.env.CORE || 'tools/flight_core.js')), LB = require(path.resolve('tools/_load_build.js'));
const OUT = process.argv[2], P = (process.argv.find(a => a.startsWith('--part=')) || '--part=0/1').slice(7).split('/').map(Number);
const L = JSON.parse(fs.readFileSync('builds/lists/plane_lists.json', 'utf8'));
const files = process.env.FILES ? process.env.FILES.split(',') : [...new Set(L.planes.map(p => p.file).filter(Boolean))].filter((f, i) => i % P[1] === P[0]);
const b64 = a => Buffer.from(Float64Array.from(a).buffer).toString('base64');
for (const f of files) {
  let ln;
  try { const def = C.buildGen(LB.loadBuild(path.resolve(f)).spec); const t0 = Date.now(), cert = C.genCertify(def);
    ln = { file: f, ms: Date.now() - t0, nb: def.beams.length, cat: (def.spec || {}).category || null, towHook: (def.refs || {}).towHook || null,
      names: cert.names, Ft: b64(cert.Ft), Fc: b64(cert.Fc), byT: Array.from(cert.byT), byC: Array.from(cert.byC), tags: def.beams.map(b => (def.nodes[b.a].tag || b.a) + '-' + (def.nodes[b.b].tag || b.b)) }; }
  catch (e) { ln = { file: f, err: String(e && e.message || e).slice(0, 200) }; }
  fs.appendFileSync(path.join(OUT, P[0] + '.jsonl'), JSON.stringify(ln) + '\n');
}
