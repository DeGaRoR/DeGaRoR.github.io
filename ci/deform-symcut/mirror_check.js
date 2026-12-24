// ci/deform-symcut/mirror_check.js - probe only. For a sizing map (keys "a,b" = genSizeKey: the member's two node indices, low first),
// find each key's MIRROR key and compare the two values. Run from flyDiy/ of the tree the map was cut on:
//   node mirror_check.js <card relative to flyDiy> <sizing.json>
// MATCHING: the def is built as size_cards.js builds it (LB.loadBuild(card).spec -> C.buildGen(spec), no size map); a node's mirror is
// the node at (x, y, -z) within 1 mm (by position, not by tag); a key a,b's mirror key is genSizeKey of (mirror(a), mirror(b)).
// A key that is its own mirror (both ends on the centreline, or a member that crosses it onto its own mirror) is skipped.
// Values compared exactly and at 1e-9 relative.
'use strict';
const path = require('path'), fs = require('fs');
const T = path.join(process.cwd(), 'tools');
const C = require(path.join(T, 'flight_core.js')), LB = require(path.join(T, '_load_build.js'));
const [card, mapF] = process.argv.slice(2);
const def = C.buildGen(LB.loadBuild(path.join(process.cwd(), card)).spec), nd = def.nodes;
const map = JSON.parse(fs.readFileSync(mapF, 'utf8')).map;
const mir = nd.map((n, i) => { let best = -1, bd = 1e-3; nd.forEach((m, j) => { const d = Math.hypot(m.p[0] - n.p[0], m.p[1] - n.p[1], m.p[2] + n.p[2]); if (d <= bd) { bd = d; best = j; } }); return best; });
const key = (a, b) => a < b ? a + ',' + b : b + ',' + a;
let pairs = 0, self = 0, noMirNode = 0, absent = [], differ = [], seen = new Set();
const tg = i => nd[i].tag || '-';
for (const k of Object.keys(map)) {
  if (seen.has(k)) continue;
  const [a, b] = k.split(',').map(Number), ma = mir[a], mb = mir[b];
  if (ma < 0 || mb < 0) { noMirNode++; absent.push(k + ' (no mirror node)'); continue; }
  const mk = key(ma, mb);
  if (mk === k) { self++; continue; }
  seen.add(k); seen.add(mk);
  if (!(mk in map)) { absent.push(k + ' ' + tg(a) + '-' + tg(b) + ' = ' + map[k] + ' / mirror ' + mk + ' not in the map'); continue; }
  pairs++;
  const v = map[k], w = map[mk];
  if (v !== w) differ.push(k + ' ' + tg(a) + '-' + tg(b) + ' ' + v + ' / ' + mk + ' ' + tg(ma) + '-' + tg(mb) + ' ' + w + ' (rel ' + (Math.abs(v - w) / Math.max(Math.abs(v), Math.abs(w))).toExponential(2) + ')');
}
const big = differ.filter(s => +s.split('(rel ')[1].replace(')', '') > 1e-9);
console.log(card + ': ' + Object.keys(map).length + ' map keys; ' + pairs + ' mirror pairs, ' + differ.length + ' differ exactly (' + big.length + ' beyond 1e-9 relative); ' + self + ' keys on the centreline (own mirror); ' + absent.length + ' keys whose mirror is not in the map');
for (const s of differ) console.log('  DIFFER ' + s);
for (const s of absent) console.log('  UNPAIRED ' + s);
