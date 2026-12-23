// SCRATCH (WS-561 follow-up, never lands): every card's static margin vs the shakedown's circuit verdict and the design check
// run from flyDiy/: node tools/_scratch_margins.js  -> one line a card, sorted by the worst margin
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname, ROOT = path.join(T, '..');
const L = require(path.join(T, '_treecrash_lib.js'));
const C = L.core();
const LB = require(path.join(T, '_load_build.js'));
const D = require(path.join(T, '_cage_design.js'));
const rows = [];
const pct = v => (v == null || !isFinite(v) ? '   -  ' : (v * 100).toFixed(1).padStart(6));
function measure(kind, name, specIn, extra) {
  const r = Object.assign({ kind, name }, extra || {});
  try {
    const spec = C.genMigrateSpec(JSON.parse(JSON.stringify(specIn)));
    const sh = C.genShakedown(C.buildGen(spec));
    r.sm = sh.staticMargin; r.cgPct = sh.cBar ? (sh.cgX - sh.xLEmac) / sh.cBar : null; r.npPct = sh.cBar ? (sh.npX - sh.xLEmac) / sh.cBar : null;
    const E = sh.envelope; r.smAft = E && isFinite(E.staticMarginAft) ? E.staticMarginAft : null; r.worst = E && E.worst ? E.worst.label : '';
    r.fly = !!sh.flyableCircuit; r.climb = sh.climbRate; r.TORun = sh.TORun;
    const ds = sh.design && (sh.design.rows || sh.design);
    const row = Array.isArray(ds) ? ds.find(x => x && x.id === 'pitch.sm') : null;
    r.design = row ? row.level : (sh.design ? 'n/a' : 'none');
  } catch (e) { r.err = String(e && e.message || e).slice(0, 140); }
  rows.push(r);
  const m = r.smAft != null ? r.smAft : r.sm;
  console.error((r.err ? 'ERR ' : '') + kind + ' ' + name + ' ' + (r.err || pct(m)));
}
// (a) the archetypes the gates fly
for (const A of D.ARCHETYPES || []) {
  try { measure('arch', A.key, D.designBake(A.sel, A.over)); } catch (e) { rows.push({ kind: 'arch', name: A.key, err: 'bake: ' + e.message }); }
}
// (b) every plane-list row with a file, (c) every candidate, as the game loads them (the load door)
const PL = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds/lists/plane_lists.json'), 'utf8')).planes || [];
for (const p of PL) {
  if (!p.file || p.deleted) continue;
  const f = path.join(ROOT, p.file); if (!fs.existsSync(f)) { rows.push({ kind: 'list', name: p.name, err: 'no file ' + p.file }); continue; }
  try { const j = JSON.parse(fs.readFileSync(f, 'utf8')); const b = LB.loadBuild(p.file);
        measure('list:' + p.n + ' ' + (p.list || ''), p.name, b.spec, { cert: !!(j.plaque || j.cert), off: !!p.official }); }
  catch (e) { rows.push({ kind: 'list:' + p.n, name: p.name, err: 'load: ' + String(e.message).slice(0, 140) }); }
}
const CI = path.join(ROOT, 'builds/candidates/index.json');
if (fs.existsSync(CI)) {
  const idx = JSON.parse(fs.readFileSync(CI, 'utf8')); const list = Array.isArray(idx) ? idx : (idx.planes || idx.candidates || []);
  for (const c of list) {
    const file = typeof c === 'string' ? c : c.file; if (!file) continue;
    try { const b = LB.loadBuild('builds/candidates/' + file); measure('cand', file, b.spec); }
    catch (e) { rows.push({ kind: 'cand', name: file, err: 'load: ' + String(e.message).slice(0, 140) }); }
  }
}
const key = r => (r.err ? 9 : (r.smAft != null ? r.smAft : r.sm));
rows.sort((a, b) => key(a) - key(b));
console.log('kind                     | name                                   | SM drawn | SM worst corner (label)         | CG%  NP%     | circuit | design pitch.sm | cert');
for (const r of rows) {
  if (r.err) { console.log(String(r.kind).padEnd(24) + ' | ' + String(r.name).slice(0, 38).padEnd(38) + ' | ERROR ' + r.err); continue; }
  const low = (r.smAft != null ? r.smAft : r.sm) < 0.05 ? ' <5%' : '';
  console.log(String(r.kind).padEnd(24) + ' | ' + String(r.name).slice(0, 38).padEnd(38) + ' | ' + pct(r.sm) + '   | ' + pct(r.smAft) + ' ' + String(r.worst || '').slice(0, 22).padEnd(22) +
    ' | ' + pct(r.cgPct) + pct(r.npPct) + ' | ' + (r.fly ? 'cleared' : 'NOT    ') + ' | ' + String(r.design).padEnd(15) + ' | ' + (r.cert ? 'cert' : '') + low);
}
const n = rows.filter(r => !r.err && (r.smAft != null ? r.smAft : r.sm) < 0.05).length, neg = rows.filter(r => !r.err && (r.smAft != null ? r.smAft : r.sm) < 0).length;
const holes = rows.filter(r => !r.err && r.fly && (r.smAft != null ? r.smAft : r.sm) < 0).length;
console.log('SUMMARY cards ' + rows.length + ' | errors ' + rows.filter(r => r.err).length + ' | margin < 5 % MAC: ' + n + ' | negative: ' + neg + ' | negative AND circuit-cleared: ' + holes);
