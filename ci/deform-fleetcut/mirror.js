// mirror.js - deform-fleetcut: for each cut, its map vs each member's mirror (C.genCertMirrorAll on the UNSIZED build of the game's spec, as size_cards builds it):
// pairs whose map factors differ (absent = x1), the largest difference, and the map keys whose member has no mirror pair (centreline / unpaired).
//   node mirror.js <cutsdir> <card.json> ...      (from flyDiy/)
'use strict';
const fs = require('fs'), path = require('path');
const C = require(path.resolve('tools/flight_core.js')), LB = require(path.resolve('tools/_load_build.js'));
const [DIR, ...cards] = process.argv.slice(2);
for (const f of cards) {
  const n = path.basename(f, '.json'), p = path.join(DIR, 'sizing_' + n + '.json');
  if (!fs.existsSync(p)) { console.log(`${n}: NO CUT`); continue; }
  const map = JSON.parse(fs.readFileSync(p, 'utf8')).map || {};
  C.genSizeMapSet(null); const def = C.buildGen(LB.loadBuild(path.resolve(f)).spec); C.genSizeMapSet(undefined);
  const key = i => C.genSizeKey(def.beams[i]), tg = i => (def.nodes[def.beams[i].a].tag || def.beams[i].a) + '-' + (def.nodes[def.beams[i].b].tag || def.beams[i].b);
  const pairs = C.genCertMirrorAll(def), paired = new Set(); let diff = [], maxd = 0;
  for (const [i, j] of pairs) { paired.add(i); paired.add(j); const a = map[key(i)] || 1, b = map[key(j)] || 1; if (a !== b) { diff.push([tg(i), +a.toFixed(4), tg(j), +b.toFixed(4)]); maxd = Math.max(maxd, Math.abs(a - b)); } }
  const keyIdx = new Map(def.beams.map((b, i) => [key(i), i]));
  const unp = Object.keys(map).filter(k => !paired.has(keyIdx.get(k))).map(k => tg(keyIdx.get(k)) + ' x' + map[k].toFixed(3));
  console.log(`${n}: map keys ${Object.keys(map).length}; mirror pairs ${pairs.length}; pairs whose factors DIFFER ${diff.length}${diff.length ? ' (max |d| ' + maxd.toFixed(4) + ': ' + diff.slice(0, 4).map(d => d.join(' ')).join(' | ') + ')' : ''}; sized members without a mirror pair ${unp.length}${unp.length ? ' (' + unp.slice(0, 6).join(', ') + (unp.length > 6 ? ', ...' : '') + ')' : ''}`);
}
