#!/usr/bin/env node
// B.2 PROBE (WS-542, not for landing): what a garage CAR card (isCar 1, wingOn 0) still carries of an aeroplane after
// the bake - the ledger's lines, the spec's wing / tail blocks, the cert and the solver's view of it.
//   node tools/_b2_probe.js [--key roadster]
'use strict';
const path = require('path');
const T = __dirname;
const argv = process.argv.slice(2), ki = argv.indexOf('--key'), key = ki >= 0 ? argv[ki + 1] : 'roadster';
const BJ = require(path.join(T, '_bake_joined.js'));
const { C } = BJ.loadPanel();
const bj = BJ.bakeCard(key);
const spec = bj.spec, cage = spec.cage || {};
const out = (k, v) => console.log(k.padEnd(14) + ' ' + (typeof v === 'string' ? v : JSON.stringify(v)));
out('card', key + ' isCar ' + cage.isCar + ' wingOn ' + cage.wingOn + ' w2On ' + cage.w2On + ' finOn ' + cage.finOn + ' propOn ' + cage.propOn);
out('join errors', (bj.errors || []).length + (bj.errors && bj.errors.length ? ': ' + bj.errors.slice(0, 3).join(' | ') : ''));
const wings = Array.isArray(spec.wings) ? spec.wings : spec.wing ? [spec.wing] : [];
out('spec wings', wings.map(w => ({ span: w.span, area: w.area, chord: w.chord, ail: !!w.aileron })));
out('spec tail', spec.tail ? Object.keys(spec.tail) : null);
out('spec keys', Object.keys(spec).sort().join(' '));
let def = null;
try { def = C.buildGen(spec); } catch (e) { out('buildGen', 'THREW ' + e.message); }
if (def) {
  const L = def.parts && def.parts.ledger || {};
  const rows = Object.keys(L).map(k => [k, +(L[k].mass || 0).toFixed(1)]).sort((a, b) => b[1] - a[1]);
  out('ledger', rows.map(r => r[0] + ' ' + r[1]).join(', '));
  out('ledger total', +rows.reduce((s, r) => s + r[1], 0).toFixed(1));
  out('def.spec wing', (() => { const S = def.spec || {}; const w = (S.wings && S.wings[0]) || S.wing; return w ? { span: w.span, area: w.area } : null; })());
  out('def keys', Object.keys(def).sort().join(' '));
  for (const fn of ['genCertSystem', 'genVerdicts', 'genCert']) if (typeof C[fn] === 'function') {
    try { const r = C[fn](def); out(fn, r && typeof r === 'object' ? Object.keys(r).slice(0, 20).join(' ') : String(r)); } catch (e) { out(fn, 'THREW ' + e.message); }
  }
  if (typeof C.makeSim === 'function') {
    try { const S = C.makeSim(def); out('makeSim', 'built; keys ' + Object.keys(S).slice(0, 15).join(' ')); } catch (e) { out('makeSim', 'THREW ' + e.message); }
  }
}
