#!/usr/bin/env node
// heat_impact.js - THE HEAT-NET IMPACT TABLE (* Engines · heat, plans/HEAT-SYSTEM-REVAMP-2026-12-22.md, WS-520 Q1:
// "two impact tables: first on today's openings, then a second with ring + band, which decides").
//
// Every plane on builds/lists/plane_lists.json, three ways:
//   OFF  today's law (GEN_RULES.heatNet false) on the card as the game loads it (_load_build.js loadBuild)
//   T1   the network (heatNet true) on the SAME spec - today's measured openings, no ring, no band
//   T2   the network on the card joined headless (_bake_joined.js bakeJoined: the cowl layer measures the ring and the
//        band, the join writes them because the flag is on)
// Each: the hot-climb margin and its limit, taxi, cdA (m2); T2 adds the ring and the band (m2). A card going PASS ->
// FAIL (margin under 1) is flagged. Nothing is written into a card; nothing ratchets.
//
//   node tools/heat_impact.js [--rows=1,2,50] [--files=builds/demo/x.json,...] [--no-bake] [--out=path.md]
// (--files: cards off the list too, a row each named by its file; with --rows=0 alone, only those)
// ~3 s a card for the bake (T2); --no-bake gives OFF and T1 only. Heavy: through the CPU token on the box, or a cloud worker.
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const arg = k => { const a = process.argv.find(x => x.startsWith('--' + k)); return a ? (a.split('=')[1] || true) : null; };
const C = require('./flight_core.js');
const LB = require('./_load_build.js');
const R = C.GEN_RULES, was = R.heatNet;
const LIST = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds/lists/plane_lists.json'), 'utf8')).planes.slice();
if (arg('files') && arg('files') !== true) for (const f of String(arg('files')).split(',')) LIST.push({ n: 'file', name: path.basename(f, '.json'), file: f });
const want = arg('rows') && arg('rows') !== true ? new Set(String(arg('rows')).split(',').map(Number)) : null;
const BAKE = !arg('no-bake');
const BJ = BAKE ? require('./_bake_joined.js') : null;
if (BJ) BJ.loadPanel();
const r3 = v => (v == null || !isFinite(v)) ? '-' : (Math.round(v * 1000) / 1000).toFixed(3);
const coolOf = def => C.genCooling(def.spec, { VClimb: C.genCoolVy(def) || def.params.ap.VClimb, VCruise: def.params.ap.VCruise });
const one = (def, on) => {
  R.heatNet = on;
  try {
    const c = coolOf(def);
    return { kind: c.kind, pushes: !!c.pushes, m: c.hot ? c.hot.margin : null, lim: c.hot ? c.hot.limit : null,
             taxi: c.taxi ? c.taxi.margin : null, cdA: c.cdA, net: !!(c.hot && c.hot.net),
             io: c.hot && c.hot.net ? c.hot.net.open.map(B => B.what + (B.m > 0 ? '+' : B.m < 0 ? '-' : '0')).join(' ') : '' };
  } catch (e) { return { err: String(e && e.message || e).slice(0, 80) }; }
};
const rows = [];
for (const pl of LIST) {
  if (want && pl.n !== 'file' && !want.has(pl.n)) continue;
  if (!pl.file || !/\.json$/.test(pl.file)) { rows.push({ n: pl.n, name: pl.name, skip: 'no card file' }); continue; }
  const row = { n: pl.n, name: pl.name, file: pl.file };
  try {
    const def = C.buildGen(LB.loadBuild(pl.file).spec);
    row.off = one(def, false); row.t1 = one(def, true);
    if (BJ) {
      R.heatNet = true;
      const raw = JSON.parse(fs.readFileSync(path.join(ROOT, pl.file), 'utf8'));
      const B = BJ.bakeJoined(raw.spec || raw), co = B.spec.cooling || {};
      row.ring = co.ring; row.band = co.band;
      row.units = Array.isArray(co.units) ? co.units.map(u => r3(u.ring) + '/' + r3(u.band)).join(' ') : '';
      row.t2 = one(C.buildGen(B.spec), true);
    }
  } catch (e) { row.err = String(e && e.message || e).slice(0, 120); }
  rows.push(row);
  process.stderr.write('.');
}
R.heatNet = was;
const fail = x => x && x.m != null && x.m < 1;
const flag = r => (r.off && !fail(r.off) && (fail(r.t1) || fail(r.t2))) ? 'PASS->FAIL' : (r.off && fail(r.off) && r.t2 && !fail(r.t2)) ? 'FAIL->PASS' : '';
const cell = x => !x ? '-' : x.err ? 'ERR ' + x.err : r3(x.m) + ' ' + (x.lim || '') + ' / ' + r3(x.taxi) + ' / ' + r3(x.cdA);
const L = ['# HEAT-NET impact table (' + new Date().toISOString().slice(0, 16) + ')', '',
  'Each cell: hot-climb margin + limit / taxi margin / cooling cdA m2. Constants are H1a/H1b (dpNeed ' + C.GEN_COOL.net.dpNeed + ' Pa for every engine), not H1c\'s.', '',
  '| row | plane | kind | OFF (today) | T1 net, today\'s openings | T2 net, ring+band | ring m2 | band m2 | units ring/band | flag | T2 openings |',
  '|---|---|---|---|---|---|---|---|---|---|---|'];
for (const r of rows) {
  if (r.skip || r.err) { L.push('| ' + r.n + ' | ' + r.name + ' | | ' + (r.skip || 'ERR ' + r.err) + ' | | | | | | | |'); continue; }
  L.push('| ' + [r.n, r.name, (r.off.kind || '') + (r.off.pushes ? ' pusher' : ''), cell(r.off), cell(r.t1), cell(r.t2), r3(r.ring), r3(r.band), r.units || '', flag(r), r.t2 ? r.t2.io : ''].join(' | ') + ' |');
}
const n = k => rows.filter(r => flag(r) === k).length;
L.push('', 'PASS->FAIL: ' + n('PASS->FAIL') + ', FAIL->PASS: ' + n('FAIL->PASS') + ', of ' + rows.length + ' rows.');
const out = arg('out');
if (out && out !== true) fs.writeFileSync(out, L.join('\n') + '\n');
console.log('\n' + L.join('\n'));
fs.writeFileSync(path.join(require('os').tmpdir(), 'heat_impact.json'), JSON.stringify(rows, null, 1));
