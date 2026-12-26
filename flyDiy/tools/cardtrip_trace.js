#!/usr/bin/env node
// cardtrip_trace.js (WS-464 CARD CONTRACT phase 2, step 1: "the trace is the first step" - plans/CARD-CONTRACT-2026-12-22.md
// section 8.1) - WHAT A PLANE FILE LOSES ON ITS FIRST TRIP THROUGH THE GAME, row by row. Read-only; writes only --out.
//
// For every plane file of the plane list (builds/lists/plane_lists.json, the rows with a file) and the validated set:
//   f = the file's spec (cardRead: the game's file door; its report.adjusted is what the import banner names)
//   A = the spec the game holds after the import (tools/_load_build.js gameSpecFull: the page's own chain - normalise, the
//       editor's layers, the join, the merge, the energy write-back) = what Export writes next (garage.js exportFile:
//       commit() = the same merge, stampKind)
//   B = the same chain on A's export envelope (the second trip)
// and lists, flattened to leaf paths (numbers at 10 significant figures):
//   f -> A  CHANGED (old -> new), DROPPED (in f, not in A), ADDED (count only, plus the first few: the defaults filled in)
//   A -> B  every difference (the plan measured none on the Cub, the Cessna and the Archaeopteryx)
// and marks each changed / dropped path: in report.adjusted (named on the banner) or SILENT; a cage row (cage.*) or a
// GEN field. A file at the current GEN_SPEC_V is the case that matters most (no migrator owns its moves).
//
//   node tools/cardtrip_trace.js [--only=<regex on the file>] [--out=<file.json>] [--max=<n paths a file>]
//   FLYDIY_JOIN_NOCACHE=1 to recompute every chain run (the cache is keyed by content, so a hit is the same answer)
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname, ROOT = path.join(T, '..');
const C = require('./flight_core.js');
const LB = require('./_load_build.js');
const arg = (k, d) => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const ONLY = arg('only', null), OUT = arg('out', null), MAX = +arg('max', 60);

// the files: the plane list's rows with a file, then the validated set (once each)
function files() {
  const L = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds/lists/plane_lists.json'), 'utf8'));
  const set = new Set();
  const walk = o => { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === 'object') { if (typeof o.file === 'string') set.add(o.file); Object.values(o).forEach(walk); } };
  walk(L.planes || L);
  for (const k of Object.keys(LB.VALIDATED)) set.add(LB.VALIDATED[k].build);
  return [...set].filter(f => !ONLY || new RegExp(ONLY).test(f));
}

const norm = v => (typeof v === 'number' && isFinite(v) ? +v.toPrecision(10) : v);
function flat(o, pre, out) {
  out = out || {};
  if (Array.isArray(o)) { if (!o.length) out[pre] = '[]'; o.forEach((v, i) => flat(v, pre + '[' + i + ']', out)); }
  else if (o && typeof o === 'object') { const ks = Object.keys(o); if (!ks.length && pre) out[pre] = '{}'; for (const k of ks) flat(o[k], pre ? pre + '.' + k : k, out); }
  else out[pre] = norm(o);
  return out;
}
// what the import banner names (report.adjusted paths), as leaf-path prefixes
const inAdjusted = (p, adj) => adj.some(a => p === a.path || p.startsWith(a.path + '.') || p.startsWith(a.path + '['));
const GENF = (() => { try { return new Set(Object.keys(C.GEN_FIELDS || {})); } catch (e) { return new Set(); } })();
const kindOf = p => (p.startsWith('cage.') ? 'cage' : GENF.has(p) ? 'field' : 'other');

function diff(a, b) {
  const fa = flat(a, ''), fb = flat(b, '');
  const changed = [], dropped = [], added = [];
  for (const k of Object.keys(fa)) { if (!(k in fb)) dropped.push(k); else if (fa[k] !== fb[k]) changed.push(k); }
  for (const k of Object.keys(fb)) if (!(k in fa)) added.push(k);
  return { fa, fb, changed, dropped, added };
}

const res = [];
let nFiles = 0, nCur = 0, nCurSilent = 0, nTripB = 0, nErr = 0;
for (const f of files()) {
  nFiles++;
  const r = { file: f };
  try {
    const text = fs.readFileSync(path.join(ROOT, f), 'utf8');
    const R = C.cardRead(text, { source: 'trace' });
    if (!R.ok) { r.err = 'refused: ' + R.report.refused; res.push(r); nErr++; console.log('ERR  ' + f + ': ' + r.err); continue; }
    const env = JSON.parse(text), fSpec = R.card.spec, adj = R.report.adjusted || [];
    r.v = fSpec.v; r.cur = fSpec.v === C.GEN_SPEC_V; r.adjusted = adj.map(a => a.path);
    const A = LB.gameSpecFull(env).spec;
    const envA = { what: 'flydiy-build', v: A.v, name: env.name || path.basename(f, '.json'), spec: JSON.parse(JSON.stringify(A)) };
    if (envA.spec.kind === undefined) delete envA.spec.kind;
    const B = LB.gameSpecFull(envA).spec;
    const d1 = diff(fSpec, A), d2 = diff(A, B);
    const row = (k, d) => ({ path: k, from: d.fa[k], to: d.fb[k], kind: kindOf(k), banner: inAdjusted(k, adj) });
    r.fA = { changed: d1.changed.map(k => row(k, d1)), dropped: d1.dropped.map(k => ({ path: k, from: d1.fa[k], kind: kindOf(k), banner: inAdjusted(k, adj) })), added: d1.added.length, addedFirst: d1.added.slice(0, 12) };
    r.AB = { changed: d2.changed.map(k => row(k, d2)), dropped: d2.dropped, added: d2.added };
    const silent = r.fA.changed.filter(x => !x.banner).length + r.fA.dropped.filter(x => !x.banner).length;
    const trip = d2.changed.length + d2.dropped.length + d2.added.length;
    if (r.cur) { nCur++; if (silent) nCurSilent++; }
    if (trip) nTripB++;
    console.log((trip ? 'TRIP ' : silent ? 'DRFT ' : 'ok   ') + f + '  v' + r.v + ' | f->A changed ' + d1.changed.length + ' dropped ' + d1.dropped.length +
      ' added ' + d1.added.length + ' (silent ' + silent + ', on the banner ' + adj.length + ') | A->B ' + trip);
    for (const x of r.fA.changed.slice(0, MAX)) console.log('       ~ ' + x.path + '  ' + JSON.stringify(x.from) + ' -> ' + JSON.stringify(x.to) + (x.banner ? '  [banner]' : '') + (x.kind !== 'other' ? '  (' + x.kind + ')' : ''));
    for (const x of r.fA.dropped.slice(0, MAX)) console.log('       - ' + x.path + '  ' + JSON.stringify(x.from) + (x.banner ? '  [banner]' : '') + (x.kind !== 'other' ? '  (' + x.kind + ')' : ''));
    for (const x of r.AB.changed.slice(0, MAX)) console.log('       2nd trip ~ ' + x.path + '  ' + JSON.stringify(x.from) + ' -> ' + JSON.stringify(x.to));
    for (const k of d2.dropped.slice(0, MAX)) console.log('       2nd trip - ' + k);
    for (const k of d2.added.slice(0, MAX)) console.log('       2nd trip + ' + k);
  } catch (e) { r.err = String(e && e.message || e).slice(0, 300); nErr++; console.log('ERR  ' + f + ': ' + r.err); }
  res.push(r);
}
// the paths that move most often, across the files at the current version (the family view for the design call)
const freq = {};
for (const r of res) if (r.cur && r.fA) for (const x of r.fA.changed.concat(r.fA.dropped)) if (!x.banner) freq[x.path] = (freq[x.path] || 0) + 1;
const top = Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 40);
console.log('\nSILENT moves on files at v' + C.GEN_SPEC_V + ', by path (files):');
for (const [k, n] of top) console.log('  ' + String(n).padStart(3) + '  ' + k);
console.log('\nSUMMARY: ' + nFiles + ' files, ' + nErr + ' errors; at v' + C.GEN_SPEC_V + ': ' + nCur + ' files, ' + nCurSilent + ' with a silent first-load move; second trip not identical on ' + nTripB);
if (OUT) fs.writeFileSync(OUT, JSON.stringify({ when: new Date().toISOString(), specV: C.GEN_SPEC_V, files: res, silentByPath: top }, null, 1));
