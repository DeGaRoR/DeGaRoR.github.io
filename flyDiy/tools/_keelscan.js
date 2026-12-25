#!/usr/bin/env node
// SCRATCH (* Planes for Deform, 25 Dec; never merged): FIN-KEEL's effect on the sized cards' frames.
// Per card: (a) does the join (the game's load door) write tail.keel; (b) beams / nodes with the keel vs the same joined
// spec with tail.keel deleted (= the old arithmetic: no keel drawn flies as before, FINKEEL's own row); (c) do the
// members common to both keep their node indices (a sizing map keys members '<a>,<b>'), plus the members whose
// section / mass / class moved. Run from flyDiy/ after node tools/build.js:  node tools/_keelscan.js [cards...]
'use strict';
const path = require('path'), T = __dirname, ROOT = path.join(T, '..');
const C = require(path.join(T, 'flight_core.js')), LB = require(path.join(T, '_load_build.js'));
const CARDS = process.argv.slice(2).length ? process.argv.slice(2) : ['builds/cub_2026-09-20_corrected.json', 'builds/jodel_2026-09-20_corrected.json', 'builds/cessna172r_2026-11-08.json',
  'builds/candidates/dc3_2026-10.json', 'builds/candidates/stearman_2026-10.json', 'builds/candidates/camel_2026-10.json',
  'builds/candidates/tigermoth_2026-10.json', 'builds/archaeopteryx_2026-11-10.json', 'builds/candidates/pc6_drafting_2026-11-11.json',
  'builds/player/beaver_2026-12-04.json', 'builds/player/chinook_modified_2026-12-04.json', 'builds/player/chinook_stol_2026-12-04.json',
  'builds/player/christen_eagle_2026-12-04.json', 'builds/player/garage_touring_prototype_2026-12-04.json', 'builds/player/lazair_2026-12-04.json',
  'builds/player/minimax_2026-12-04.json', 'builds/player/pa28_cherokee_2026-12-04.json', 'builds/player/pipistrel_starter_2026-12-04.json',
  'builds/player/risen_2026-12-04.json', 'builds/player/spitfire_wip_2026-12-04.json', 'builds/candidates/ls4_2026-11.json'];
const clone = o => JSON.parse(JSON.stringify(o));
const key = b => b.a < b.b ? b.a + ',' + b.b : b.b + ',' + b.a;
const pos = n => JSON.stringify(Array.isArray(n) ? n : (n && (n.p || n.pos)) || (n && [n.x, n.y, n.z]));
const memb = b => JSON.stringify({ A: b.A, r: b.r, kg: b.kg != null ? b.kg : b.mass, cls: b.cls, mat: b.mat, seam: b.seam });
const out = [];
for (const f of CARDS) {
  try {
    const J = LB.loadBuild(path.join(ROOT, f)).spec;
    const keel = J.tail && J.tail.keel ? J.tail.keel : null;
    const J0 = clone(J); if (J0.tail) delete J0.tail.keel;
    const d1 = C.buildGen(clone(J)), d0 = C.buildGen(J0);
    const n0 = d0.nodes.length, n1 = d1.nodes.length;
    let nodeSame = 0; for (let i = 0; i < Math.min(n0, n1); i++) if (pos(d0.nodes[i]) === pos(d1.nodes[i])) nodeSame++;
    const k0 = new Map(d0.beams.map(b => [key(b), b])), k1 = new Map(d1.beams.map(b => [key(b), b]));
    let common = 0, gone = 0, moved = 0; const movedEx = [];
    for (const [k, b] of k0) { const c = k1.get(k); if (!c) { gone++; continue; } common++; if (memb(b) !== memb(c)) { moved++; if (movedEx.length < 4) movedEx.push(k + ' ' + memb(b) + ' -> ' + memb(c)); } }
    const added = [...k1.keys()].filter(k => !k0.has(k)).length;
    const row = { card: f, keel: keel ? { S: keel.S, dy: keel.dy, dx: keel.dx, c: keel.c } : null,
      beams: [d0.beams.length, d1.beams.length], nodes: [n0, n1], nodesSamePos: nodeSame + '/' + Math.min(n0, n1),
      common, gone, added, sectionMoved: moved, appendOnly: gone === 0 && nodeSame === Math.min(n0, n1), movedEx };
    out.push(row);
    console.log((keel ? 'KEEL ' : 'none ') + f + '  beams ' + row.beams.join(' -> ') + '  nodes ' + row.nodes.join(' -> ') +
      '  nodes same place ' + row.nodesSamePos + '  members common ' + common + ' gone ' + gone + ' added ' + added +
      ' moved ' + moved + (keel ? '  keel S ' + (+keel.S).toFixed(4) + ' m2' : ''));
    for (const m of movedEx) console.log('      ' + m);
  } catch (e) { console.log('ERROR ' + f + ': ' + (e && e.message)); out.push({ card: f, error: String(e && e.message) }); }
}
console.log('JSON ' + JSON.stringify(out));
