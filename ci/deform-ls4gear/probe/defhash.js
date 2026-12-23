// defhash.js - PROBE ONLY (deform-ls4gear part 3): for each file given, LB.loadBuild (the game's load path) then C.buildGen;
// prints one JSON line: file, nn, nb, sha256 of the nodes' masses (n.m, in order), sha256 of the nodes (p, m, tag), sha256 of
// JSON.stringify(def.beams), or err. Writes nothing.
const path = require('path'), crypto = require('crypto'), R = process.cwd(), T = path.join(R, 'tools');
const C = require(path.join(T, 'flight_core.js')), LB = require(path.join(T, '_load_build.js'));
const h = s => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);
for (const f of process.argv.slice(2)) {
  const o = { file: f };
  try { const def = C.buildGen(LB.loadBuild(f).spec);
    o.nn = def.nodes.length; o.nb = def.beams.length;
    o.mass = h(JSON.stringify(def.nodes.map(n => n.m))); o.nodes = h(JSON.stringify(def.nodes.map(n => [n.p, n.m, n.tag])));
    o.beams = h(JSON.stringify(def.beams)); o.empty = +def.nodes.reduce((a, n) => a + n.m, 0).toFixed(3);
  } catch (e) { o.err = String(e && e.message || e).slice(0, 200); }
  console.log(JSON.stringify(o));
}
