// REDS probe (never to land): JOINPARITY check 2's metal half - where buildGen puts the engine for the metal Cessna's file
// as written, for the same file with engines[0].x taken out (the station the join would have to supply), and the page's.
// Run in flyDiy/: node ../ci/reds-cf2/engx.js
'use strict';
const path = require('path'), fs = require('fs');
const T = path.join(process.cwd(), 'tools');
const C = require(path.join(T, 'flight_core.js')), LB = require(path.join(T, '_load_build.js'));
const B = LB.VALIDATED.metal, j0 = JSON.parse(fs.readFileSync(path.join(process.cwd(), B.build), 'utf8'));
const raw = j => C.genMigrateSpec(JSON.parse(JSON.stringify((B.patch ? B.patch(j) : j).spec || j)));
const engX = d => { const e = d.refs.engine || []; return e.length ? d.nodes[e[0]].p[0] : null; };
const a = raw(j0), b = raw(j0); delete b.engines[0].x; delete b.engines[0].y;
const P = JSON.parse(fs.readFileSync(path.join(T, 'fixtures', 'join_parity_page.json'), 'utf8'));
console.log('ENGX file as written', engX(C.buildGen(a)).toFixed(4), '| file without engines[0].x/y', engX(C.buildGen(b)).toFixed(4),
  '| page fixture', engX(C.buildGen(JSON.parse(JSON.stringify(P.builds.metal.spec)))).toFixed(4));
