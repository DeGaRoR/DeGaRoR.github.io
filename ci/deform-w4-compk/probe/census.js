// deform-w4-compk (1) THE CENSUS, probe only: for every build file under builds/ (recursive) and tools/fixtures/test_copies,
// LB.loadBuild + C.buildGen (the game's frame), and per member: the flight k (b.k), the true k (b.kTrue, else b.k), kFl (card only),
// cls, mat; params.substeps / substepsTrue. Prints one CENSUS JSON line per file. Usage (from a built flyDiy/): node census.js
const path = require('path'), fs = require('fs');
const L = require(path.resolve('tools/_treecrash_lib.js')), C = L.core(), LB = require(path.resolve('tools/_load_build.js'));
const files = []; const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.json')) files.push(p); } };
walk('builds'); if (fs.existsSync('tools/fixtures/test_copies')) walk('tools/fixtures/test_copies');
for (const f of files.sort()) { const o = { file: f };
  try { const r = LB.loadBuild(f); const d = C.buildGen(r.spec);
    o.name = r.name; o.sub = d.params.substeps; o.subTrue = d.params.substepsTrue == null ? null : d.params.substepsTrue;
    o.b = d.beams.map(b => [b.a, b.b, b.cls, b.mat, +b.k.toPrecision(6), +(b.kTrue != null ? b.kTrue : b.k).toPrecision(6), b.kFl > 0 ? +b.kFl.toPrecision(6) : 0]);
  } catch (e) { o.err = String(e && e.message || e).slice(0, 200); }
  console.log('CENSUS ' + JSON.stringify(o)); }
