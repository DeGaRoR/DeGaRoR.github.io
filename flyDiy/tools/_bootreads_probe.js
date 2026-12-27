// _bootreads_probe.js (Pilot, 27 Dec, A0: FRAMECOST's boot row garage:aircraft world.terrainH 2952 -> 3136, grHeight
// 505 -> 542, Cub and Cessna alike) - WHO READS THE GROUND WHEN THE GAME PLANS ITS FIRST ROUTE. The page's boot
// ('aircraft' step -> setAircraft -> applyRoute) places the aeroplane at HOME's stand and the pilot plans HOME > CIRCUIT
// (destId's default). This probe does the same through the gate host (tools/_tour_lib.js gameHost: the game's placement,
// the walked stand, the pilot's departFrom) and counts every world.terrainH / world.surface / world.grHeight call made
// while the host is built, bucketed by the first flight_core.js frame on the stack (function name + line). Run it on two
// trees and diff the buckets: the lines that grew are the piece that adds the reads. Reads only, changes nothing.
//
//   node tools/_bootreads_probe.js [cub|cessna|<build file>] [out.json]     (PILOT_CORE picks the core, as the gates)
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname;
const C = require(process.env.PILOT_CORE || path.join(T, 'flight_core.js'));
const IN = require(path.join(T, 'island_node.js'));
const TR = require(path.join(T, '_tour_lib.js'));
const PT = require(path.join(T, 'pilot_trace.js'));

const PLANES = { cub: 'builds/cub_2026-09-20_corrected.json', cessna: 'builds/cessna172r_2026-11-08.json' };
const which = process.argv[2] || 'cub', outFile = process.argv[3] || null;
const file = PLANES[which] || which;
const def = TR.defOf(C, PT, path.join(T, '..', file));

const W = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });
const HOME = W.aerodromes.find(a => a.id === 'HOME');

const CORE_BASE = path.basename(process.env.PILOT_CORE || 'flight_core.js');
Error.stackTraceLimit = 60;
const counts = {}, totals = {};
let armed = false;
const where = () => {
  const L = (new Error().stack || '').split('\n').slice(3);
  for (const l of L) if (l.includes(CORE_BASE)) {
    const m = l.match(/at (?:([^\s(]+) )?\(?.*?:(\d+):\d+\)?$/);
    return m ? (m[1] || '<anon>') + ':' + m[2] : l.trim();
  }
  return '<outside core>';
};
for (const fn of ['terrainH', 'surface', 'grHeight']) {
  if (typeof W[fn] !== 'function') continue;
  const orig = W[fn].bind(W);
  W[fn] = function (...a) {
    if (armed) { totals[fn] = (totals[fn] || 0) + 1; const k = fn + ' <- ' + where(); counts[k] = (counts[k] || 0) + 1; }
    return orig(...a);
  };
}
armed = true;
const H = TR.gameHost(C, W, def, HOME, HOME, { lineup: false, day: null });
armed = false;
const rows = Object.entries(counts).sort((a, b) => b[1] - a[1]);
console.log('BOOTREADS ' + which + ' HOME > CIRCUIT: ' + Object.entries(totals).map(([k, v]) => k + ' ' + v).join(', ') + (H && H.ap ? '' : ' (no pilot!)'));
for (const [k, v] of rows) console.log(String(v).padStart(7) + '  ' + k);
// the page's hidden taxi-route overlay (app.js patternVisFor -> pattern_vis.js addRoute): 1 m samples, one terrainH each
let ov = null;
try {
  const st = C.siteOf('HOME'), shedD = C.playerShedDims && C.playerDefault ? C.playerShedDims(C.playerDefault(), 'HOME', st) : null;
  const stand = shedD && C.standFor ? C.standFor(st, shedD, (x, z) => W.terrainH(x, z)) : st.stand;
  const half = def.params && def.params.gen && def.params.gen.span > 0 ? def.params.gen.span / 2 : null;
  const P = C.sitePattern(HOME, Object.assign({}, st, { stand }), { half }), seen = new Set(); ov = 0;
  for (const Tn of [0, 1]) for (const ids of [P.routes.out[Tn], P.routes.back[Tn]]) { if (!ids) continue; const k = ids.join('>'); if (seen.has(k)) continue; seen.add(k); ov += C.patternPath(P, ids, 1.0).pts.length; }
  console.log('OVERLAY samples (terrainH reads on the page) ' + ov + '; out[0] ' + P.routes.out[0].join('>'));
} catch (e) { console.log('OVERLAY: ' + e.message); }
if (outFile) fs.writeFileSync(outFile, JSON.stringify({ which, totals, counts, overlay: ov }, null, 1) + '\n');
