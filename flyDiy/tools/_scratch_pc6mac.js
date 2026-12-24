'use strict';
// SCRATCH (never lands): a card's CG in % MAC as the game loads it (tools/_load_build.js loadBuild -> buildGen ->
// genShakedown: the as-drawn cgPct and the four W&B corners' cgPct, the plaque's own numbers), at the card's litres and at
// a given litres (genSpecAtFuel). Also the shakedown's cgX, to set beside a stance's cgX.
// run from flyDiy/:  node tools/_scratch_pc6mac.js <file> [litres ...]
const path = require('path'), fs = require('fs'), T = __dirname, ROOT = path.join(T, '..');
const C = require(path.join(T, 'flight_core.js'));
for (const k of Object.keys(C)) if (!(k in global)) global[k] = C[k];
const LB = require(path.join(T, '_load_build.js'));
const fl = process.argv[2] || 'tools/fixtures/test_copies/pc6_skis.json';
const Ls = process.argv.slice(3).map(Number).filter(v => v > 0);
const f = (v, n) => v == null || !isFinite(v) ? '?' : (+v).toFixed(n == null ? 3 : n);
const pc = v => v == null || !isFinite(v) ? '?' : (100 * v).toFixed(1) + ' %';
const sp = LB.loadBuild(fl).spec;
const show = (label, spec) => {
  try {
    const def = buildGen(JSON.parse(JSON.stringify(spec)));
    const sh = genShakedown(def);
    const E = sh.envelope || {};
    console.log('  ' + label.padEnd(12) + ' mass ' + f(sh.mass, 1) + ' cgX ' + f(sh.cgX) + ' cg ' + pc(E.cgPct) + ' np ' + pc(E.npPct) + ' SM ' + f(sh.staticMargin));
    for (const c of E.corners || []) console.log('      ' + String(c.label).padEnd(26) + ' L ' + f(c.litres, 0) + ' m ' + f(c.mass, 1) + ' cgX ' + f(c.cgX) + ' cg ' + pc(c.cgPct) + ' SM ' + f(c.staticMargin));
  } catch (e) { console.log('  ' + label + ' threw: ' + e.message); }
};
const S = buildGen(JSON.parse(JSON.stringify(sp))).spec;
console.log('=== ' + fl + ' (loaded): fuel.litres ' + f(S.fuel && S.fuel.litres, 0) + ' wing xLE ' + f(S.wings && S.wings[0] && S.wings[0].xLE) + ' chord ' + f(S.wings && S.wings[0] && S.wings[0].chord));
show('as loaded', sp);
for (const L of Ls) show('at ' + L + ' L', genSpecAtFuel(JSON.parse(JSON.stringify(sp)), L));
