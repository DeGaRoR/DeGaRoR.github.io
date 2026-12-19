#!/usr/bin/env node
// _hillshade_check.js - GATE HILLSHADE (WS-394): the relief's own shadow (src/viewer/hill_shade.js), without a card.
//   1 the flag: nothing without ?hillshade (no rows in the atlas, the clouds' splice as it was); 2 the splice with it;
//   3 the law on the real island against a fine ray march at the true ground; 4 the air above, the sea, the soft edge;
//   5 the sun's own steps move the picture by less than the edge is wide (no pop)
//   node tools/_hillshade_check.js [--selftest]
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), T = path.join(__dirname, '..');
const SELF = process.argv.includes('--selftest'); let bad = 0, n = 0;
const yes = (c, t) => { n++; if (!c) bad++; console.log((c ? '  ok   ' : '  FAIL ') + t); return c; };
const src = f => fs.readFileSync(path.join(T, 'src/viewer', f), 'utf8');
const C = require('./flight_core.js'); for (const k in C) if (!(k in global)) global[k] = C[k];
const load = (q, txt) => { const c = { URLSearchParams, location: { search: q }, console, performance, module: { exports: {} } }; vm.createContext(c); vm.runInContext(txt || src('hill_shade.js'), c); return c; };
// the shadow text clouds.js splices, with and without the flag
const splice = q => { const c = load(q); c.window = {}; c.document = {}; vm.runInContext(src('atmo.js').replace(/ATMO\.install\(\);/, ''), c);
  const cl = src('clouds.js'), m = /const shadowPars = \(\) => `([\s\S]*?)`;\n  const SHADOW_APPLY/.exec(cl); if (!m) return null;
  c.TILE_UV = () => 'tuv'; return { txt: vm.runInContext('(() => { const HS = typeof HILL !== "undefined" && HILL.ON; return `' + m[1] + '`; })()', c), AP: vm.runInContext('ATMO.AP', c) }; };
console.log('1. the flag');
const off = load('').HILL, on = load('?hillshade=1').HILL;
yes(!off.ON && off.ROWS === 0, 'without ?hillshade: off, no rows'); yes(load('?hillshade=0').HILL.ON === false, '?hillshade=0: off');
const s0 = splice(''), s1 = splice('?hillshade=1');
yes(s0 && s0.AP.ATLAS_H === 546 && /uCloudP\[3\];/.test(s0.txt) && !/hill/i.test(s0.txt) && /float cloudShadow\(\) \{\n      if \(uCloudP\[0\]\.w < 0\.5\) return 1\.0;/.test(s0.txt), 'off: the atlas is 546 rows and the clouds\' splice holds no word of the hills');
console.log('2. the splice');
yes(s1 && s1.AP.ATLAS_H === 546 + 1026 && s1.AP.HILL_Y === 548, 'on: 1024 rows over the clouds\' tile, two of gap');
yes(s1 && /float cloudShadow\(\) \{ return cloudShade\(\) \* hillShade\(/.test(s1.txt) && /uCloudP\[5\]/.test(s1.txt) && (s1.txt.match(/sampler2D/g) || []).length === 0, 'on: one function carries both shades (the leaves\' terms call it too), and no sampler is added');
yes(/if \(HS\) cloudScalars\[15\] = 0;/.test(src('clouds.js')) && /isMoon/.test(src('hill_shade.js')), 'the shed and the moon: off');
console.log('3. the law on the island');
const I = require('./island_node.js').islandBoot('jolene'), isl = ISLAND_GEN.makeIsland(I), b = isl.bounds, tH = isl.terrainH;
const W = { bounds: b, terrainH: tH }, HL = SELF ? load('?hillshade=1', src('hill_shade.js').replace('const c = at(A, u, v) - P.tan * d;', 'const c = at(A, u, v);')).HILL : on;
let H; { const g = HL.heightSteps(W, 1024); for (;;) { const r = g.next(); if (r.done) { H = r.value; break; } } }
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const P = []; while (P.length < 3000) { const x = b.x0 + rnd() * H.size, z = b.z0 + rnd() * H.size, h = tH(x, z); if (h > 1) P.push([x, z, h]); }
const dir = (el, az) => { const e = el * Math.PI / 180, a = az * Math.PI / 180; return [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)]; };
for (const [el, az] of [[6, 290], [17, 270], [34, 240]]) {
  const s = dir(el, az), w = HL.sweepCPU(H, s), t = w.P.tan; let wrong = 0, miss = 0, shaded = 0, air = 0, sky = 0;
  for (const p of P) { let m = -1e9; for (let d = 8; d < (H.max - p[2]) / t; d += Math.max(4, d * 0.004)) { const c = tH(p[0] + w.P.ux * d, p[1] + w.P.uz * d) - t * d - p[2]; if (c > m) m = c; }
    const q = w.shade(p[0], p[2], p[1]); if (m > 0) shaded++; if (m < -12 && q < 0.5) wrong++; if (m > 12 && q > 0.5) miss++; if (w.shade(p[0], p[2] + 1200, p[1]) < 0.999) air++; if (w.shade(p[0], p[2] + 5, p[1]) < q - 1e-6) sky++; }
  yes(wrong <= 3 && miss <= P.length * 0.005, 'sun ' + el + ' deg: ' + (100 * shaded / P.length).toFixed(0) + ' % of the land in shade; wrongly shaded ' + wrong + ', missed ' + miss + ' of ' + P.length + ' (by over 12 m of height)');
  if (!SELF) yes(air === 0 && sky === 0, 'sun ' + el + ' deg: 1200 m above the land is in the sun, and no point is darker for being higher');
}
console.log('4. the sun\'s step');
{ const a = HL.sweepCPU(H, dir(8, 285)), c = HL.sweepCPU(H, dir(8 + HL.S.stepDeg, 285)); let worst = 0; for (const p of P) worst = Math.max(worst, Math.abs(a.shade(p[0], p[2], p[1]) - c.shade(p[0], p[2], p[1])));
  yes(worst < 0.2, 'one step of the sun (' + HL.S.stepDeg + ' deg) changes no point by more than ' + worst.toFixed(2) + ' of the light (under 0.2)'); }
if (SELF) { console.log(bad ? 'selftest: the broken sweep was caught (' + bad + ')' : 'selftest: NOT caught'); process.exit(bad ? 0 : 1); }
console.log('GATE HILLSHADE: ' + (bad ? 'FAIL (' + bad + ' of ' + n + ')' : 'PASS (' + n + ')')); process.exit(bad ? 1 : 0);
