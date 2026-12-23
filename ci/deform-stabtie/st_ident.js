// st_ident.js - deform-stabtie (1): every builds/lists/plane_lists.json entry with a file (rides included), its def (gameSpec -> genMigrateSpec -> buildGen)
// hashed: nodes (p, m, tag, plane), beams (a, b, k, c, A, L, cls, seam, sec, mat, fu/fy if present, every other own field), strips, refs, params, mass.
// node <dir>/st_ident.js > <side>.json   (from flyDiy/ of the side). Prints one JSON line per aeroplane: {n, name, file, hash, mass, nb, err}.
'use strict';
const path = require('path'), fs = require('fs'), crypto = require('crypto'), T = path.join(process.cwd(), 'tools');
const C = require(path.join(T, 'flight_core.js')), LB = require(path.join(T, '_load_build.js'));
const L = JSON.parse(fs.readFileSync('builds/lists/plane_lists.json', 'utf8')).planes;
const out = [];
for (const p of L) {
  if (!p.file || !fs.existsSync(p.file)) continue;
  try {
    const def = C.buildGen(C.genMigrateSpec(LB.gameSpec(JSON.parse(fs.readFileSync(p.file, 'utf8')))));
    const pick = o => JSON.stringify(o, (k, v) => typeof v === 'number' ? +v.toPrecision(15) : v);
    const h = crypto.createHash('sha1').update(pick({ nodes: def.nodes, beams: def.beams, strips: def.strips, refs: def.refs, params: def.params })).digest('hex').slice(0, 16);
    const hb = def.beams.map(b => crypto.createHash('sha1').update(pick(b)).digest('hex').slice(0, 8));
    out.push({ n: p.n, name: p.name, file: p.file, hash: h, mass: def.nodes.reduce((s, q) => s + q.m, 0), nb: def.beams.length, nn: def.nodes.length, hb });
  } catch (e) { out.push({ n: p.n, name: p.name, file: p.file, err: String(e && e.message || e).slice(0, 200) }); }
}
console.log(JSON.stringify(out));
