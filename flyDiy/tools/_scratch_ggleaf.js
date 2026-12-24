'use strict';
// SCRATCH (never lands): WHICH join-written leaf puts a card off its wheels. For each card: the raw saved spec
// (cardSpecOf if the core has it, else j.spec) and the game's load (loadBuild(file).spec), each settled with
// _geargap.js's stance at "half tanks as loaded" (and solo reserves); then
//   (1) per BLOCK: the loaded block alone put into the raw spec, and the raw block alone put back into the loaded spec;
//   (2) per LEAF of the blocks that move it: the same, the biggest movers of twShare / mainX first.
// run from flyDiy/:  node --max-old-space-size=4096 tools/_scratch_ggleaf.js <file> [<file> ...] [--top=30]
const path = require('path'), fs = require('fs'), T = __dirname, ROOT = path.join(T, '..');
const GG = require(path.join(T, '_geargap.js'));
// geargap's panel loader is internal: load the core + panel the same way its CLI does
(function loadPanel() {
  const CORE = require(path.join(T, 'flight_core.js'));
  for (const k of Object.keys(CORE)) global[k] = CORE[k];
  const noop = function () { return this; };
  class Obj { constructor() { this.children = []; this.position = { set: noop }; this.rotation = {}; this.scale = { set: noop, setScalar: noop }; } add() { return this; } remove() {} traverse() {} }
  global.THREE = new Proxy({}, { get: (t, k) => k === 'Vector3' ? function () { return { set: noop, x: 0, y: 0, z: 0 }; } : class extends Obj {} });
  global.window = { THREE: global.THREE };
  for (const f of ['_cage_parts.js', '_cage_page5.js', '_cage_gen.js', '_cage_crew.js', '_gear_kit.js', '_gear_gen.js', '_gear_page.js',
    '_cage_gear.js', '_float_gen.js', '_cage_float.js', '_fit_site.js', '_fit_gen.js', '_eng_gen.js', '_eng_mesh.js', '_eng_page.js',
    '_cowl_gen.js', '_cowl_rows.js', '_cage_cowl.js', '_cage_eng.js', '_strut_gen.js', '_boom_gen.js', '_cage_wing.js', '_cage_brace.js',
    '_fin_gen.js', '_cage_fin.js', '_cage_stab.js', '_cage_access.js', '_cage_light.js'])
    require(path.join(T, f));
})();
const LB = require(path.join(T, '_load_build.js'));
const files = process.argv.slice(2).filter(a => !a.startsWith('--'));
const TOP = +((process.argv.find(a => a.startsWith('--top=')) || '--top=30').slice(6));
const clone = o => JSON.parse(JSON.stringify(o));
const f3 = v => (v == null || !Number.isFinite(+v) ? '?' : (+v).toFixed(3));

function leaves(o, p, out) {
  if (o && typeof o === 'object') { for (const k of Object.keys(o)) leaves(o[k], p ? p + '.' + k : k, out); if (!Object.keys(o).length && p) out.set(p, Array.isArray(o) ? [] : {}); }
  else if (p) out.set(p, o);
  return out;
}
function setPath(o, p, v) {
  const ks = p.split('.'); let q = o;
  for (let i = 0; i < ks.length - 1; i++) { if (q[ks[i]] == null || typeof q[ks[i]] !== 'object') q[ks[i]] = /^\d+$/.test(ks[i + 1]) ? [] : {}; q = q[ks[i]]; }
  if (v === undefined) delete q[ks[ks.length - 1]]; else q[ks[ks.length - 1]] = clone(v);
}
function half(spec) {
  const S = buildGen(clone(spec)).spec;
  const L = (S.fuel && S.fuel.litres > 0) ? S.fuel.litres : 0;
  return L > 0 ? genSpecAtFuel(clone(spec), L / 2) : clone(spec);
}
function st(spec) {
  try { const r = GG.stance(half(spec)); return r; } catch (e) { return { err: e.message.slice(0, 80) }; }
}
const show = r => r.err ? 'threw ' + r.err : 'twShare ' + f3(r.twShare) + ' cg-mains ' + f3(r.cgMains) + ' cgX ' + f3(r.cgX) + ' mainX ' + f3(r.mainX) + ' twX ' + f3(r.twX) + ' m ' + f3(r.mass) + (r.onWheels ? ' on wheels' : ' NOT ON ITS WHEELS');

for (const f of files) {
  console.log('\n=== ' + f);
  const j = JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
  const raw = (j && j.spec && typeof j.spec === 'object') ? (typeof C_cardSpecOf === 'function' ? C_cardSpecOf(j) : (typeof cardSpecOf === 'function' ? cardSpecOf(j) : j.spec)) : j;
  let lo;
  try { lo = LB.loadBuild(f).spec; } catch (e) { console.log('  LOAD FAILED', e.message); continue; }
  const R0 = st(raw), L0 = st(lo);
  console.log('  raw    ' + show(R0));
  console.log('  loaded ' + show(L0));
  const A = leaves(raw, '', new Map()), B = leaves(lo, '', new Map());
  const diffs = [];
  for (const k of new Set([...A.keys(), ...B.keys()])) {
    const a = A.get(k), b = B.get(k);
    if (typeof a === 'number' && typeof b === 'number') { if (Math.abs(a - b) > 1e-4) diffs.push([k, a, b]); }
    else if (JSON.stringify(a) !== JSON.stringify(b)) diffs.push([k, a, b]);
  }
  const blocks = [...new Set(diffs.map(d => d[0].split('.')[0]))];
  console.log('  per block (fwd = the loaded block into raw; back = the raw block into loaded):');
  const moving = [];
  for (const bk of blocks) {
    const fw = clone(raw); if (lo[bk] === undefined) delete fw[bk]; else fw[bk] = clone(lo[bk]);
    const bw = clone(lo); if (raw[bk] === undefined) delete bw[bk]; else bw[bk] = clone(raw[bk]);
    const F = st(fw), Bk = st(bw);
    const n = diffs.filter(d => d[0].split('.')[0] === bk).length;
    const dF = F.err || R0.err ? NaN : F.twShare - R0.twShare, dB = Bk.err || L0.err ? NaN : Bk.twShare - L0.twShare;
    console.log('   ' + bk.padEnd(10) + ' (' + n + ' leaves) | fwd ' + show(F) + ' | back ' + show(Bk));
    if (Math.abs(dF) > 0.01 || Math.abs(dB) > 0.01 || F.onWheels !== R0.onWheels || Bk.onWheels !== L0.onWheels || isNaN(dF) || isNaN(dB)) moving.push(bk);
  }
  console.log('  blocks that move it: ' + (moving.join(', ') || 'none'));
  for (const bk of moving) {
    if (bk === 'cage') { console.log('   (cage leaves are drawn-only: skipped per leaf)'); continue; }
    const eff = [];
    for (const [k, a, b] of diffs.filter(d => d[0].split('.')[0] === bk)) {
      const fw = clone(raw); setPath(fw, k, b);
      const bw = clone(lo); setPath(bw, k, a);
      const F = st(fw), Bk = st(bw);
      eff.push({ k, a, b, F, Bk, s: Math.max(Math.abs((F.twShare || 0) - (R0.twShare || 0)), Math.abs((Bk.twShare || 0) - (L0.twShare || 0)), Math.abs((F.mainX || 0) - (R0.mainX || 0)), Math.abs((Bk.mainX || 0) - (L0.mainX || 0))) });
    }
    eff.sort((x, y) => y.s - x.s);
    console.log('  block ' + bk + ', leaves by effect:');
    for (const e of eff.slice(0, TOP))
      console.log('   ' + e.k + ' | ' + JSON.stringify(e.a) + ' -> ' + JSON.stringify(e.b) + ' | fwd ' + show(e.F) + ' | back ' + show(e.Bk));
  }
}
