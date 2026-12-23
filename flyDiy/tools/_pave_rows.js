// WS-141 (the snow strip, 30 Nov): WHAT A PAVEMENT DRAWS WITH, as numbers - GATE PAVEMENT's "no other surface changed" row.
// rowsOf(P, THREE, pavement) -> { '<cls>:<kind>': { u: { uniform: [x, y, z, w] | [[...] x 8] }, depth, ground, surface } } for every
// class but snow, as a strip, a road and a material polygon, drawn under `pavement` (a premises' runway look: the island's own).
// The uniforms are the material's row (PV_VEC, the 8 grades and tints), less the texels a later chantier ADDED (`skip`): a value
// an older surface already had must not move. The golden (tools/fixtures/pave_rows_master.json) was captured off origin/master
// 2b6aaae43's pavement.js by this same function:
//   node -e "const P=require('<master pavement.js>'),T=require('./vendor/three.min.js'),R=require('./tools/_pave_rows.js');
//            const J=require('./tools/fixtures/island_jolene.json');console.log(JSON.stringify(R.rowsOf(P,T,J.pavement)))"
'use strict';
const SKIP = ['uSnow'];   // WS-141's own texel (0 on every surface but snow)
const KINDS = { strip: {}, road: { road: true }, poly: { road: true, poly: true } };
const r6 = x => Math.round(x * 1e6) / 1e6;
const v4 = v => [r6(v.x), r6(v.y), r6(v.z), r6(v.w)];
function rowsOf(P, THREE, pavement) {
  const out = {};
  const classes = P.CLASSES.filter(c => c !== 'snow');
  const lib = P.library(THREE, P.keysFor(classes));
  for (const cls of classes) for (const kind in KINDS) {
    const RS = P.resolve({ cls }, { pavement: pavement || {} });
    const m = P.make(THREE, Object.assign({ lib, cls, recipe: RS.recipe, band: RS.band }, KINDS[kind]));
    const U = m.uniforms, u = {};
    for (const k of (P.PV_VEC || Object.keys(U))) if (SKIP.indexOf(k) < 0 && U[k] && U[k].value && U[k].value.isVector4) u[k] = v4(U[k].value);
    u.uGrade = U.uGrade.value.map(v4); u.uTint = U.uTint.value.map(v4);
    const gc = P.groundColor(cls, RS.recipe), sc = P.surfaceColor ? P.surfaceColor(cls) : null;
    out[cls + ':' + kind] = { u, depth: P.opaqueDepth(cls, 9, RS.recipe, kind) === Infinity ? 'inf' : r6(P.opaqueDepth(cls, 9, RS.recipe, kind)),
      ground: gc ? gc.map(r6) : null, surface: sc ? sc.map(r6) : null };
    if (P.dispose) P.dispose(m);
  }
  return out;
}
// diff(a, b) -> the paths where two captures differ (a key in one only, or a value)
function diff(a, b, pre = '', acc = []) {
  if (Array.isArray(a) || Array.isArray(b) || typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) {
    if (JSON.stringify(a) !== JSON.stringify(b)) acc.push(pre + ': ' + JSON.stringify(a) + ' -> ' + JSON.stringify(b));
    return acc;
  }
  for (const k of new Set(Object.keys(a).concat(Object.keys(b)))) diff(a[k], b[k], pre ? pre + '.' + k : k, acc);
  return acc;
}
module.exports = { rowsOf, diff, SKIP };
