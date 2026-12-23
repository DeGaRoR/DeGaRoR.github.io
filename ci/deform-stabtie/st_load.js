// st_load.js - deform-stabtie (4): the certificate's bench verdict = genFicheLoad (the sandbag rig to ultimate; HELD / BROKE ...) on the Archaeopteryx with its
// certificate attached (damage on), and genCertify's unconverged cases if any. node <dir>/st_load.js (from flyDiy/ of the side)
'use strict';
const path = require('path'), fs = require('fs'), T = path.join(process.cwd(), 'tools');
const C = require(path.join(T, 'flight_core.js')), LB = require(path.join(T, '_load_build.js'));
const def = C.buildGen(C.genMigrateSpec(LB.gameSpec(JSON.parse(fs.readFileSync('builds/archaeopteryx_2026-11-10.json', 'utf8')))));
def.params = Object.assign({}, def.params, { damage: true }); C.genCertAttach(def, { world: null });
const L = C.genFicheLoad(def);
console.log('genFicheLoad: verdict "' + L.verdict + '", limit ' + L.limit + ' ult ' + L.ult + ', limitPct ' + L.limitPct + ' ultPct ' + L.ultPct + ', worst member ' + L.worst + ' ' + (def.nodes[def.beams[L.worst].a].tag + '-' + def.nodes[def.beams[L.worst].b].tag) + ' at ' + L.worstU + ' of cap at limit' + (L.worstComp ? ' (compression)' : ''));
console.log('  the 4 ties at limit: ' + [535, 536, 581, 582].map(i => i + ' ' + L.util[i]).join(', ') + '; cert unconverged: ' + JSON.stringify(def.cert && def.cert.unconv || null));
console.log('RESULT ' + JSON.stringify({ verdict: L.verdict, limitPct: L.limitPct, ultPct: L.ultPct, worst: L.worst, worstU: L.worstU, ties: [535, 536, 581, 582].map(i => L.util[i]) }));
