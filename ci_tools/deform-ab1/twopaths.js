// cwd flyDiy (built): TOUR r5 / DMGCERT "two paths, two aeroplanes" - is the map applied on every path a sized card takes?
const path = require('path'), R = process.cwd(), C = require(path.join(R, 'tools/flight_core.js'));
const LB = require(path.join(R, 'tools/_load_build.js')), L = require(path.join(R, 'tools/_treecrash_lib.js'));
const mass = d => +d.nodes.reduce((m, q) => m + q.m, 0).toFixed(2);
const sz = d => { const P = d.parts && d.parts.sizing; return P ? (P.applied ? 'applied' : P.stale ? 'STALE ' + P.sig : 'off') : 'none'; };
const row = (what, d) => console.log('  ' + what.padEnd(46), sz(d).padEnd(18), mass(d) + ' kg');
console.log('VALIDATED keys:', Object.keys(L.BUILDS).join(' '));
for (const k of Object.keys(L.BUILDS)) {
  let d; try { d = L.defOf(k); } catch (e) { console.log(k, 'ERR', e.message.slice(0, 120)); continue; }
  console.log(k, L.BUILDS[k].build);
  row('dmg lib defOf (loadValidated)', d);
  row('buildGen(def.spec) (bench_worker)', C.buildGen(JSON.parse(JSON.stringify(d.spec))));
  row('buildGen(genMigrateSpec(def.spec))', C.buildGen(C.genMigrateSpec(JSON.parse(JSON.stringify(d.spec)))));
  try { const g = LB.gameSpec(JSON.parse(require('fs').readFileSync(path.join(R, L.BUILDS[k].build), 'utf8')));
        row('buildGen(genMigrateSpec(gameSpec(file)))', C.buildGen(C.genMigrateSpec(g))); } catch (e) { console.log('  gameSpec ERR', e.message.slice(0, 100)); }
  try { const s0 = d.spec, s1 = C.buildGen(JSON.parse(JSON.stringify(s0))).spec;
        console.log('  key def.spec vs its rebuild', C.genSizeSpecKey(s0) === C.genSizeSpecKey(s1) ? 'same' : 'DIFFER'); } catch (e) {}
}
