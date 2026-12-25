#!/usr/bin/env node
// PATCH NEAR CHECK (PERF-MEM, 19 Dec 2026; ?mem=levels) - the premises patch's 2 m level made from its samples (render_premises.js
// nearGeometry) against the one the builder has always made, block by block over Jolene, and the bytes of both. The builder is
// lifted from the source and run twice (the trial off, then on), as patch_census.js lifts it.
//   node tools/patch_near_check.js [--tolpx N]
'use strict';
process.env.FLYDIY_GROUND_RASTER = process.env.FLYDIY_GROUND_RASTER || '1';
const fs = require('fs');
const path = require('path');
const T = __dirname, ROOT = path.join(T, '..');
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const SRC = arg('--src', path.join(ROOT, 'src', 'viewer', 'render_premises.js'));
const RP = fs.readFileSync(SRC, 'utf8');
const lift = (a, b) => { const i = RP.indexOf(a), j = i < 0 ? -1 : RP.indexOf(b, i); if (i < 0 || j < 0) throw new Error('patch_census: lift failed at ' + a); return RP.slice(i, j); };
const THREE = require(path.join(ROOT, 'vendor', 'three.min.js'));
global.PAVEMENT = require(path.join(ROOT, 'src', 'viewer', 'pavement.js'));
const TOL = +arg('--tolpx', 1);
global.window = { GFX: { budget: () => ({ patchTolPx: TOL }) } };
const IN = require(path.join(T, 'island_node.js'));
const C = require(path.join(T, 'flight_core.js'));
const W = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });
const O = W.premises.overlay, PG = C.PREMISES_GEN;
const body = lift('  const extentWorld = () =>', '\n') + '\n' + lift('  let patch = null, patchKey', '  // THE ROADS (game)') +
  (RP.indexOf('  const REFINE_NEAR = ') > 0 ? lift('  const REFINE_NEAR = ', '  const pavSeed = ') : '');   // (G2115: the refined pavements, sinkNear's)
// (TERRAIN-MATCH rebase, 2 Nov: render_premises' module-level far corridor the lifted body reads - G3088's FAR_SC / FAR_HYST,
//  farMergeArrays, farWant - lifted as the page declares them, between its PATCH FAR markers, the way _patch_law.js lifts LONE_OFF)
const MODC = RP.indexOf('// ---- PATCH FAR (G3088) BEGIN') >= 0 ? lift('// ---- PATCH FAR (G3088) BEGIN', '// ---- PATCH FAR (G3088) END') : '';
// (WS-629, 25 Dec: the patch's chunk list is the module's - patchChunksOf between its PATCH CHUNKS markers - make's activeChunks calls it)
const MODK = (RP.indexOf('// ---- PATCH CHUNKS (WS-629) BEGIN') >= 0 ? lift('// ---- PATCH CHUNKS (WS-629) BEGIN', '// ---- PATCH CHUNKS (WS-629) END') : '');
const added = [];
const G = { ground: { add: m => added.push(m), remove: () => {} } };
const run = on => new Function('MEM_TRIAL', 'THREE', 'O', 'PG', 'G', 'o', 'world',
  MODC + '\n' + MODK + '\nconst NSLOT = 0; function injectMaterials() {}\nfunction groundB(x, z) { return world.terrainHBuild ? world.terrainHBuild(x, z) : world.terrainH(x, z); }\n' + body +
  '\nconst g = buildPatchSteps(); while (!g.next().done);\nreturn { patch, PL, nearGeometry };').bind(null, n => on && n === 'levels');
const uv = (x, z) => [(x + 9000) / 18000, 1 - (z + 9000) / 18000];
const A = run(false)(THREE, O, PG, G, { game: true, patchMat: null, patchUV: uv }, W), B = run(true)(THREE, O, PG, G, { game: true, patchMat: null, patchUV: uv }, W);
const bytes = g => { let b = g.index.array.byteLength; for (const k in g.attributes) b += g.attributes[k].array.byteLength; return b; };
const a = A.patch.children.filter(c => c.levels), b = new Map(B.patch.children.filter(c => c.levels).map(l => [l.userData.bk, l]));
const lv = [0, 0, 0, 0]; let rec = 0, bad = 0, dn = 0, dp = 0, duv = 0, dpav = 0, one = 0, msMax = 0, ms = 0, n = 0;
for (const l of a) {
  l.levels.forEach((L, k) => { lv[k] += bytes(L.object.geometry); });
  const m = b.get(l.userData.bk), N = m && m.userData.near; if (!N) { bad++; continue; }
  const R = N.rec; rec += R.y.byteLength + R.nrm.byteLength + (R.pav ? R.pav.byteLength : 0);
  const t = process.hrtime.bigint(), g = B.nearGeometry(R), q = Number(process.hrtime.bigint() - t) / 1e6; ms += q; msMax = Math.max(msMax, q); n++;
  const g0 = l.levels[0].object.geometry, I0 = g0.index.array, I1 = g.index.array;
  if (I0.length !== I1.length || g0.attributes.position.count !== g.attributes.position.count || N.tris !== I0.length / 3) { bad++; continue; }
  for (let i = 0; i < I0.length; i++) if (I0[i] !== I1[i]) { bad++; break; }
  const d = (k, f) => { const x = g0.attributes[k].array, y = g.attributes[k].array; let w = 0; for (let i = 0; i < x.length; i++) w = Math.max(w, Math.abs(x[i] - y[i])); return w; };
  dp = Math.max(dp, d('position')); dn = Math.max(dn, d('normal')); duv = Math.max(duv, d('uv'));
  if (!!g0.attributes.aPav !== !!g.attributes.aPav) bad++; else if (g.attributes.aPav) { dpav = Math.max(dpav, d('aPav')); const x = g0.attributes.aPav.array, y = g.attributes.aPav.array; for (let i = 0; i < x.length; i++) if ((x[i] >= 1) !== (y[i] >= 1)) one++; }
  if (Math.abs(m.levels[1].distance - l.levels[1].distance) > 1e-6) bad++;
}
const MB = x => (x / 1e6).toFixed(1);
console.log('PATCH NEAR: ' + n + ' blocks; on the card by level ' + lv.map((x, k) => A.PL.res[k] + ' m ' + MB(x)).join(', ') + ' MB; the samples kept ' + MB(rec) + ' MB; a block made in ' + (ms / n).toFixed(1) + ' ms, the longest ' + msMax.toFixed(1));
console.log('  blocks that differ ' + bad + '; the worst: position ' + dp + ' m, normal ' + dn.toExponential(1) + ', uv ' + duv + ', sink mark ' + dpav.toExponential(1) + ' (fully sunk or not: ' + one + ' vertices differ)');
for (const [name, p] of [['HOME stand', C.siteOf('HOME').stand], ['w3 stand', C.siteOf('w3').stand]]) { let k = 0, w = 0; for (const l of a) { const D = Math.hypot(l.position.x - p.x, l.position.z - p.z); if (D < l.levels[1].distance + 250) { k++; w += bytes(l.levels[0].object.geometry); } } console.log('  ' + name + ': ' + k + ' blocks made, ' + MB(w) + ' MB of ' + MB(lv[0])); }
// (the normal: a tenth of one 8-bit step of shading, 1 / 2550. Its height is made from the other two, so a near-vertical face rounds more:
//  1.4e-4 at the worst over Jolene, 0.008 degrees)
const ok = !bad && dp === 0 && dn < 1 / 2550 && duv === 0 && dpav < 0.005 && !one;
console.log('PATCH NEAR: ' + (ok ? 'PASS' : 'FAIL')); process.exit(ok ? 0 : 1);
