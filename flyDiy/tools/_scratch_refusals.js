// SCRATCH, never for master. Every plane of the official list through the page's own load and join: the lines that make the bench say CANNOT MEASURE THIS BUILD.
// node tools/_scratch_refusals.js      (from flyDiy/)
'use strict';
const fs = require('fs'), path = require('path'), LB = require('./_load_build.js'), R = path.join(__dirname, '..');
const J = f => JSON.parse(fs.readFileSync(path.join(R, f), 'utf8')), L = J('builds/lists/plane_lists.json').planes, ids = J('builds/lists/official_planes.json').rows;
let bad = 0, n = 0;
for (const i of ids) { const p = L.find(q => q.n === i);
  if (!p || !p.file || p.over) { console.log(i + ' | ' + (p && p.name) + ' | NOT CHECKED: ' + (!p ? 'no row' : p.over ? 'a row with overrides' : 'no file (' + (p.stock || p.shape || (p.gen ? 'gen' : '?')) + ')')); continue; }
  const t = Date.now(); try { const j = J(p.file), g = LB.gameSpecFull({ v: (j.spec || j).v, spec: j.spec || j }), E = g.errors; n++;
    if (!Array.isArray(E)) console.log(i + ' | ' + p.name + ' | NO ERROR LIST, keys ' + Object.keys(g)); else { if (E.length) bad++;
    console.log(i + ' | ' + p.name + ' | ' + (E.length ? 'REFUSED: ' + E.join(' ## ') : 'measured') + ' | ' + ((Date.now() - t) / 1000).toFixed(0) + ' s'); } }
  catch (e) { console.log(i + ' | ' + p.name + ' | THREW ' + String(e.message || e).slice(0, 300)); } }
console.log(bad + ' refused of ' + n + ' checked'); console.log('JOB END refusals');
