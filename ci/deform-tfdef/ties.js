// ties.js - deform-tfdef: for each build, the tail-root ties tailRootFrame=1 makes (minL 0) and the ones tailRootFrameMinL=<L> drops (tags, length). From flyDiy/:
//   node ties.js <L> <build.json> ...
'use strict';
const path = require('path');
const C = require(path.resolve('tools/flight_core.js')), LB = require(path.resolve('tools/_load_build.js'));
const [ML, ...files] = process.argv.slice(2);
const keyOf = b => (b.a < b.b ? b.a + ',' + b.b : b.b + ',' + b.a);
C.genSizeMapSet(null);
for (const f of files) {
  const spec = LB.loadBuild(path.resolve(f)).spec, bd = r => { Object.assign(C.GEN_RULES, r); return C.buildGen(JSON.parse(JSON.stringify(spec))); };
  const d0 = bd({ tailRootFrame: 0, tailRootFrameMinL: 0 }), d1 = bd({ tailRootFrame: 1, tailRootFrameMinL: 0 }), dk = bd({ tailRootFrame: 1, tailRootFrameMinL: +ML });
  C.GEN_RULES.tailRootFrame = 0; C.GEN_RULES.tailRootFrameMinL = 0;
  const k0 = new Set(d0.beams.map(keyOf)), kk = new Set(dk.beams.map(keyOf));
  const tg = (d, i) => d.nodes[i].tag || i, L = (d, b) => Math.hypot(...[0, 1, 2].map(i => d.nodes[b.a].p[i] - d.nodes[b.b].p[i]));
  const made = d1.beams.filter(b => !k0.has(keyOf(b))), dropped = made.filter(b => !kk.has(keyOf(b)));
  const mn = made.length ? Math.min(...made.map(b => L(d1, b))) : null;
  console.log(`${f}: beams A ${d0.beams.length}, frame ${d1.beams.length} (+${made.length}), K ${dk.beams.length}; shortest tie ${mn == null ? '-' : mn.toFixed(3)} m; minL ${ML} drops ${dropped.length}${dropped.length ? ': ' + dropped.map(b => tg(d1, b.a) + '-' + tg(d1, b.b) + ' ' + L(d1, b).toFixed(3)).join(', ') : ''}`);
}
