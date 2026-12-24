'use strict';
// SCRATCH (never lands): what the GAME's load door changes in a saved card - the raw saved spec (cardSpecOf) against
// tools/_load_build.js loadBuild(file).spec, leaf by leaf, with the shakedown's mass / cgX / static margin on both sides,
// and each leaf's effect on cgX when the loaded value alone is put back into the raw spec (the biggest movers first).
// run from flyDiy/:  node --max-old-space-size=4096 tools/_scratch_loaddiff.js <file> [<file> ...] [--top=40]
const path = require('path'), fs = require('fs'), T = __dirname, ROOT = path.join(T, '..');
const C = require(path.join(T, 'flight_core.js'));
for (const k of Object.keys(C)) if (!(k in global)) global[k] = C[k];
const LB = require(path.join(T, '_load_build.js'));
const files = process.argv.slice(2).filter(a => !a.startsWith('--'));
const TOP = +((process.argv.find(a => a.startsWith('--top=')) || '--top=40').slice(6));
const clone = o => JSON.parse(JSON.stringify(o));
const f3 = v => (Number.isFinite(+v) ? (+v).toFixed(3) : String(v));

function leaves(o, p, out) {
  if (o && typeof o === 'object') { for (const k of Object.keys(o)) leaves(o[k], p ? p + '.' + k : k, out); if (!Object.keys(o).length) out.set(p, Array.isArray(o) ? '[]' : '{}'); }
  else out.set(p, o);
  return out;
}
function setPath(o, p, v) {
  const ks = p.split('.'); let q = o;
  for (let i = 0; i < ks.length - 1; i++) { if (q[ks[i]] == null || typeof q[ks[i]] !== 'object') q[ks[i]] = /^\d+$/.test(ks[i + 1]) ? [] : {}; q = q[ks[i]]; }
  if (v === undefined) delete q[ks[ks.length - 1]]; else q[ks[ks.length - 1]] = v;
}
function meas(spec) {
  try {
    const def = C.buildGen(clone(spec)), sh = C.genShakedown(def);
    return { m: sh.mass != null ? sh.mass : (def.mass || def.m), cgX: sh.cgX != null ? sh.cgX : (def.cg && def.cg[0]), sm: sh.staticMargin };
  } catch (e) { return { err: e.message }; }
}
for (const f of files) {
  console.log('\n=== ' + f);
  const j = JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
  const raw = (j && j.spec && typeof j.spec === 'object') ? C.cardSpecOf(j) : j;
  let lo;
  try { lo = LB.loadBuild(f).spec; } catch (e) { console.log('  LOAD FAILED', e.message); continue; }
  const A = leaves(raw, '', new Map()), B = leaves(lo, '', new Map());
  const keys = new Set([...A.keys(), ...B.keys()]);
  const diffs = [];
  for (const k of keys) {
    const a = A.get(k), b = B.get(k);
    if (typeof a === 'number' && typeof b === 'number') { if (Math.abs(a - b) > 1e-4) diffs.push([k, a, b]); }
    else if (JSON.stringify(a) !== JSON.stringify(b)) diffs.push([k, a, b]);
  }
  const mr = meas(raw), ml = meas(lo);
  console.log('  raw    mass ' + f3(mr.m) + '  cgX ' + f3(mr.cgX) + '  SM ' + f3(mr.sm) + (mr.err ? '  ERR ' + mr.err : ''));
  console.log('  loaded mass ' + f3(ml.m) + '  cgX ' + f3(ml.cgX) + '  SM ' + f3(ml.sm) + (ml.err ? '  ERR ' + ml.err : ''));
  console.log('  ' + diffs.length + ' leaves differ');
  // each leaf's own effect: the loaded value alone put back into the raw spec
  const eff = [];
  for (const [k, a, b] of diffs) {
    const s = clone(raw); setPath(s, k, b === undefined ? undefined : clone(b));
    const q = meas(s);
    eff.push({ k, a, b, dcg: Number.isFinite(q.cgX) && Number.isFinite(mr.cgX) ? q.cgX - mr.cgX : NaN, dm: Number.isFinite(q.m) && Number.isFinite(mr.m) ? q.m - mr.m : NaN, err: q.err });
  }
  eff.sort((x, y) => Math.abs(y.dcg || 0) - Math.abs(x.dcg || 0));
  console.log('  leaf | raw -> loaded | dcgX if alone | dmass if alone');
  for (const e of eff.slice(0, TOP))
    console.log('   ' + e.k + ' | ' + JSON.stringify(e.a) + ' -> ' + JSON.stringify(e.b) + ' | ' + f3(e.dcg) + ' | ' + f3(e.dm) + (e.err ? ' | ERR ' + e.err : ''));
  // the blocks that differ, counted
  const blk = {};
  for (const [k] of diffs) { const b0 = k.split('.')[0]; blk[b0] = (blk[b0] || 0) + 1; }
  console.log('  by block: ' + Object.entries(blk).sort((x, y) => y[1] - x[1]).map(([b, n]) => b + ' ' + n).join(', '));
}
