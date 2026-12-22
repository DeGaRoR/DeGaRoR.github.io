// scratch, never lands: GATE STOL's fixture against the cabin limits (LIMITS-1a + CABIN-1).
//   node tools/_scratch_stol_retake.js <old flight_core.js> [--write]
// For every fixture card and validated build: today's core vs the recorded bits; for each card that moved, the spec
// fields the OLD core's clampSpec cut and today's does not (the limits' own reason), and the old core's bits (must be
// the recorded ones: proof that the core change alone moves it). --write re-takes ONLY the moved rows into
// tools/fixtures/stol_baseline.json.gz (cards[k].def/fly/draw, builds[k].def/fly/draw/check).
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const T = __dirname, FIXF = path.join(T, 'fixtures', 'stol_baseline.json.gz');
const oldFile = path.resolve(process.argv[2] || ''), WRITE = process.argv.includes('--write');
const L = require('./_treecrash_lib.js'), C = L.core();
const FP = require('./_stol_fp.js');
const CO = require(oldFile);
const clone = o => JSON.parse(JSON.stringify(o));
const FIX = JSON.parse(zlib.gunzipSync(fs.readFileSync(FIXF)));
const leaves = (o, p, out) => { if (o && typeof o === 'object' && !Array.isArray(o)) { for (const k in o) leaves(o[k], p ? p + '.' + k : k, out); }
  else if (Array.isArray(o)) o.forEach((x, i) => leaves(x, p + '[' + i + ']', out)); else out[p] = o; return out; };
function cuts(spec) {
  const a = leaves(CO.clampSpec(clone(spec)), '', {}), b = leaves(C.clampSpec(clone(spec)), '', {}), out = [];
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)]))
    if (typeof a[k] === 'number' && typeof b[k] === 'number' ? Math.abs(a[k] - b[k]) > 1e-9 : a[k] !== b[k])
      out.push(k + ' ' + (typeof a[k] === 'number' ? +a[k].toFixed(4) : a[k]) + ' -> ' + (typeof b[k] === 'number' ? +b[k].toFixed(4) : b[k]));
  return out;
}
const fps = (CC, spec) => { const def = CC.buildGen(clone(spec)); return { def: FP.fpDef(def), fly: FP.fpFly(CC, def), draw: FP.fpDraw(CC, def), d: def }; };
const B50 = FIX.b50 || {};
let moved = 0;
console.log('== cards (recorded master ' + (FIX.master || '?') + ')');
for (const k of Object.keys(FIX.cards)) {
  const R = B50[k] || FIX.cards[k], n = fps(C, FIX.cards[k].spec);
  if (n.def === R.def && n.fly === R.fly && n.draw === R.draw) continue;
  moved++;
  const o = fps(CO, FIX.cards[k].spec), oldSame = o.def === R.def && o.fly === R.fly && o.draw === R.draw;
  const m0 = o.d.mass != null ? o.d.mass : (o.d.params && o.d.params.mass), m1 = n.d.mass != null ? n.d.mass : (n.d.params && n.d.params.mass);
  console.log(k.padEnd(12) + ' old core = recorded: ' + (oldSame ? 'YES' : 'NO') + ' | def ' + R.def + ' -> ' + n.def + ' fly ' + R.fly + ' -> ' + n.fly +
    ' draw ' + R.draw + ' -> ' + n.draw + (m0 != null ? ' | mass ' + (+m0).toFixed(2) + ' -> ' + (+m1).toFixed(2) : ''));
  const c = cuts(FIX.cards[k].spec); console.log('     spec cuts the old bounds made: ' + (c.length ? c.join('; ') : 'none (the frame\'s cabin-box height bound 1.60 -> 3.60, a derived box)'));
  if (WRITE) { if (B50[k]) Object.assign(B50[k], { def: n.def, fly: n.fly, draw: n.draw }); else Object.assign(FIX.cards[k], { def: n.def, fly: n.fly, draw: n.draw }); }
}
console.log('== validated builds');
for (const k of Object.keys(FIX.builds || {})) {
  const B = FIX.builds[k], n = fps(C, B.spec), ck = FP.fpCheck(C, C.buildGen(clone(B.spec)));
  if (n.def === B.def && n.fly === B.fly && n.draw === B.draw && ck.check === B.check) continue;
  moved++;
  const o = fps(CO, B.spec), ok0 = FP.fpCheck(CO, CO.buildGen(clone(B.spec)));
  const oldSame = o.def === B.def && o.fly === B.fly && o.draw === B.draw && ok0.check === B.check;
  console.log(k.padEnd(12) + ' old core = recorded: ' + (oldSame ? 'YES' : 'NO') + ' | ' + ok0.checkWords + ' -> ' + ck.checkWords);
  const c = cuts(B.spec); console.log('     spec cuts the old bounds made: ' + (c.length ? c.join('; ') : 'none'));
  if (WRITE) Object.assign(B, { def: n.def, fly: n.fly, draw: n.draw, check: ck.check });
}
console.log('moved: ' + moved);
if (WRITE && moved) { fs.writeFileSync(FIXF, zlib.gzipSync(Buffer.from(JSON.stringify(FIX)), { level: 9 })); console.log('WROTE ' + FIXF); }
