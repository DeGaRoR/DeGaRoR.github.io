// REDS probe (28 Dec, A0's ask): GATE WORLD's 13/31 approach numbers, 4 digits, and the obstacle each is measured over. Reads only.
// node <this> run from flyDiy/tools of a BUILT tree (the same calls as test_world.js lines 229-252).
const path = require('path'), fs = require('fs'); const T = process.cwd();
const IN = require(path.join(T, 'island_node.js')), C = require(path.join(T, 'flight_core.js'));
IN.islandBoot('jolene'); const WI = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });
const a = WI.aerodromes.find(q => q.id === 'HOME'), M = C.siteRunwayModel(a, WI);
const north = M.dir.slice().sort((p, q) => p.thr[1] - q.thr[1])[0];
for (const d of M.dir) { const o = d.obst || {}; const u = d.u || [0, 0];
  const at = s => [d.thr[0] + s * u[0] * (o.d || 0), d.thr[1] + s * u[1] * (o.d || 0)].map(v => v.toFixed(1));
  const hT = WI.terrainH(d.thr[0], d.thr[1]);
  console.log('WORLDPROBE ' + (d === north ? 'north' : 'south') + ' k=' + d.k + ' reqGs ' + (100 * d.reqGs).toFixed(4) + ' % | thr (' + d.thr.map(v => v.toFixed(2)).join(', ') +
    ') ground ' + hT.toFixed(3) + ' | td (' + (d.td || []).map(v => (+v).toFixed(2)).join(', ') + ') | obst ' + (d.obst ? o.d + ' m out, h ' + o.h + ' m' : 'none') +
    ' | at thr+u*d (' + at(1).join(', ') + ') or thr-u*d (' + at(-1).join(', ') + ') | u (' + u.map(v => (+v).toFixed(4)).join(', ') + ')'); }
let tr = []; try { const Tr = WI.trees || (WI.premises && WI.premises.overlay && WI.premises.overlay.trees) || []; tr = Array.isArray(Tr) ? Tr : []; } catch (e) {}
const o = north.obst, u = north.u; if (o && tr.length) { const cands = [1, -1].map(s => [north.thr[0] + s * u[0] * o.d, north.thr[1] + s * u[1] * o.d]);
  const near = tr.map(t => ({ t, r: Math.min(...cands.map(c => Math.hypot((t.x || 0) - c[0], (t.z || 0) - c[1]))) })).sort((p, q) => p.r - q.r).slice(0, 3);
  for (const n of near) console.log('WORLDPROBE tree near the north obstacle: ' + JSON.stringify(n.t).slice(0, 200) + ' at ' + n.r.toFixed(1) + ' m'); }
else console.log('WORLDPROBE trees list: ' + tr.length + ' (none exposed; the obstacle above is the canopy/ground sample)');
