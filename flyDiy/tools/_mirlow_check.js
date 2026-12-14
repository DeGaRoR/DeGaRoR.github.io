'use strict';
// GATE MIRLOW - THE LOW-RES REFLECTION LAB (Perf Lead 14 Dec; the user: "a very low resolution scene that we would blur and possibly
// distort, so we would get resolution back from these post FX rather than a high res scene"). water.js's dials ?mirres= ?mirblur=
// ?mirdist= are a STUDY of the reflection's own target (a fixed design choice for it, not the main view's resolution - the
// no-dynamic-resolution ruling): without them nothing changes; with them the capture's size, a blur after it and the ripples' push.
// The dials' block runs in a vm with each URL; the blur's program is read from the source.
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = fs.readFileSync(path.join(__dirname, '../src/viewer/water.js'), 'utf8');
let fails = 0; const ok = (c, m, x) => { console.log((c ? '  ok   ' : '  FAIL ') + m + (!c && x !== undefined ? '  (' + x + ')' : '')); if (!c) fails++; };
console.log('GATE MIRLOW');
const m0 = /const MIR = \{[^\n]*guard: 1\.25, res: 0\.4, perturb: 0\.15,/.test(src);
ok(m0, 'the stock mirror is untouched: a capture of 0.4 x the guard 1.25 of the screen, the ripples\' push 0.15');
const a = src.indexOf("    const qr = /[?&]mirres="), b = src.indexOf('    if (qd && +qd[1] > 0)', a);
ok(a > 0 && b > a, "the dials' block is in water.js");
const block = src.slice(a, src.indexOf("\n", b) + 1).replace(/ \}\s*$/, "\n");   // (the block closes the dials scope: its brace left out)
const run = q => { const c = { S: q, MIR: { guard: 1.25, res: 0.4, perturb: 0.15 } }; vm.createContext(c); vm.runInContext(block, c); return c.MIR; };
const none = run(''), r4 = run('?mirres=0.25&mirblur=2'), r8 = run('?mirres=0.125&mirblur=3&mirdist=2'), bad = run('?mirres=0.01&mirblur=0&mirdist=9');
ok(none.res === 0.4 && none.perturb === 0.15 && !none.blur, 'no dial: the stock capture, no blur, the stock push');
ok(Math.abs(r4.res * 1.25 - 0.25) < 1e-9 && r4.blur === 2 && Math.abs(r8.res * 1.25 - 0.125) < 1e-9 && r8.blur === 3 && Math.abs(r8.perturb - 0.3) < 1e-9,
   '?mirres=0.25 / 0.125: the capture a quarter / an eighth of the screen a side, guard band included; ?mirblur the radius; ?mirdist=2 doubles the push');
ok(bad.res === 0.4 && !bad.blur && Math.abs(bad.perturb - 0.6) < 1e-9, 'out of range: a size under 0.05 ignored, a blur of 0 none, the push capped at x4');
ok(/c \+= s\.rgb \* s\.a \* w; a \+= s\.a \* w;/.test(src) && /gl_FragColor = vec4\(a > 1e-4 \? c \/ a : vec3\(0\.0\), a \/ wa\)/.test(src),
   "the blur is alpha-weighted (the ring's sky, alpha 0, never bleeds dark into the shore)");
ok(/if \(MIR\.blur > 0\) \{ const ac2 = renderer\.autoClear; renderer\.autoClear = false; try \{ mirBlur\(renderer\); \}/.test(src),
   'the blur runs only under ?mirblur, after the capture, without clearing it (its depth stays the clouds\')');
ok(/renderer\.setRenderTarget\(B\.rt\); renderer\.render\(B\.scene, B\.cam\);[\s\S]{0,120}renderer\.setRenderTarget\(MIR\.rt\); renderer\.render\(B\.scene, B\.cam\);/.test(src),
   'across into a scratch, down back into the capture (never the capture read while drawn into)');
const ab = fs.readFileSync(path.join(__dirname, '../src/viewer/ab_sweep.js'), 'utf8');
ok(/\['mirror 1\/4 blur 2', \.\.\.labPair\(0\.25, 2, 1\)\], \['mirror 1\/8 blur 3', \.\.\.labPair\(0\.125, 3, 1\)\], \['mirror 1\/8 blur 3 dist 2', \.\.\.labPair\(0\.125, 3, 2\)\], \['base 3'\]/.test(ab)
   && /m\.res = frac \/ \(m\.guard \|\| 1\); m\.blur = blur; m\.perturb = was\.perturb \* dist; m\.last = null;/.test(ab) && /m\.res = was\.res; m\.blur = was\.blur; m\.perturb = was\.perturb; m\.last = null;/.test(ab),
   "?absweep=lake measures the low-res mirror on the user's machines: 1/4 blur 2, 1/8 blur 3, 1/8 blur 3 + push x2, each put back and re-captured");
console.log('GATE MIRLOW: ' + (fails ? 'FAIL (' + fails + ')' : 'PASS'));
process.exit(fails ? 1 : 0);
