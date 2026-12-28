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
// (--cage=k:v,k:v: garage rows set on every card's cage before the bake (T2 only) - e.g. cw_holeN:1 for a cut-out pair)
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
const CAGE = arg('cage') && arg('cage') !== true ? Object.fromEntries(String(arg('cage')).split(',').map(kv => { const [k, v] = kv.split(':'); return [k, isNaN(+v) ? v : +v]; })) : null;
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
// FOR A CARD THAT FAILS ON T2 (offline searches, never in flight):
//   cureOf: the smallest EXTRA outlet (m2, one opening) that brings the hot climb to 1 - at the firewall end facing aft on
//     a tractor (where a lowered bottom / gills open), round the spinner facing aft on a pusher (its face's annulus); found
//     by bisection on spec.cooling.openings + { what: 'extraOut' } (a kind of its own: it adds). null when even 0.25 m2
//     does not (the fins or the inlet limit). gapCm: the same area as a lowered bottom strip (area / the cowl's half-width).
//   sensOf: the margin with one gentler term each - the fins' drop x0.8 (the per-engine law's anchor and exponent), the
//     ram recovery 0.95, the discharge 0.75 - so the page can name the most uncertain term instead of the card.
const optsOf = d => ({ VClimb: C.genCoolVy(d) || d.params.ap.VClimb, VCruise: d.params.ap.VCruise });
const marginOf = (S, d) => { const c = C.genCooling(S, optsOf(d)); return c.hot ? c.hot.margin : null; };
function cureOf(d, pushes) {
  R.heatNet = true;
  const S0 = d.spec, cw = S0.cowl || {}, L = cw.len > 0 ? cw.len : 0.6, hw = cw.halfW > 0 ? cw.halfW : 0.3;
  const at = A => { const S = Object.assign({}, S0, { cooling: Object.assign({}, S0.cooling) });
    const ex = pushes ? { what: 'extraOut', A, n: 1, pos: [0, 0.6 * hw, L], normal: [0, 0, 1] } : { what: 'extraOut', A, n: 1, pos: [0, -hw, 0], normal: [0, 0, -1] };
    S.cooling.openings = (Array.isArray(S0.cooling && S0.cooling.openings) ? S0.cooling.openings : []).concat([ex]);
    return marginOf(S, d); };
  if (!(at(0.25) >= 1)) return { A: null, m: at(0.25) };
  let lo = 0, hi = 0.25;
  for (let i = 0; i < 24; i++) { const mid = 0.5 * (lo + hi); if (at(mid) >= 1) hi = mid; else lo = mid; }
  return { A: hi, gapCm: 100 * hi / hw, where: pushes ? 'round the spinner' : 'firewall end' };
}
function sensOf(d) {
  R.heatNet = true;
  const K = C.GEN_COOL.net, keep = Object.assign({}, K), out = {};
  const tr = (k, patch) => { Object.assign(K, patch); try { out[k] = marginOf(d.spec, d); } catch (e) { out[k] = null; } Object.assign(K, keep); };
  tr('dp', { dpRef: K.dpRef * 0.8, dpLiquid: K.dpLiquid * 0.8, dpNeed: K.dpNeed * 0.8 });
  tr('ram', { etaR: 0.95 });
  tr('cd', { Cd: 0.75 });
  return out;
}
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
      const sp0 = raw.spec || raw;
      if (CAGE && sp0.cage) Object.assign(sp0.cage, CAGE);
      const B = BJ.bakeJoined(sp0), co = B.spec.cooling || {};
      if (Array.isArray(co.openings)) row.list = co.openings.map(o => o.what + ' ' + r3(o.A) + (o.n > 1 ? ' x' + o.n : '')).join(', ') + (co.headsCut ? '; headsCut ' + r3(co.headsCut) : '');
      row.ring = co.ring; row.band = co.band;
      row.units = Array.isArray(co.units) ? co.units.map(u => r3(u.ring) + '/' + r3(u.band)).join(' ') : '';
      const d2 = C.buildGen(B.spec);
      row.t2 = one(d2, true);
      { const t = d2.spec.engines && d2.spec.engines[0] && d2.spec.engines[0].type, PP = d2.spec.pplant || C.POWERPLANTS[t];
        row.eng = (PP && PP.engine && PP.engine.name) || t || '?'; }
      if (row.t2 && row.t2.m != null && row.t2.m < 1) { row.cure = cureOf(d2, row.t2.pushes); row.sens = sensOf(d2); }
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
  'Each cell: hot-climb margin + limit / taxi margin / cooling cdA m2. Fins\' drop per engine (H1c law, at the hot climb\'s need).', '',
  '| row | plane | kind | OFF (today) | T1 net, today\'s openings | T2 net, ring+band | ring m2 | band m2 | units ring/band | flag | T2 openings |',
  '|---|---|---|---|---|---|---|---|---|---|---|'];
for (const r of rows) {
  if (r.skip || r.err) { L.push('| ' + r.n + ' | ' + r.name + ' | | ' + (r.skip || 'ERR ' + r.err) + ' | | | | | | | |'); continue; }
  L.push('| ' + [r.n, r.name, (r.off.kind || '') + (r.off.pushes ? ' pusher' : ''), cell(r.off), cell(r.t1), cell(r.t2), r3(r.ring), r3(r.band), r.units || '', flag(r), (r.t2 ? r.t2.io : '') + (r.list ? ' [list: ' + r.list + ']' : '')].join(' | ') + ' |');
}
const n = k => rows.filter(r => flag(r) === k).length;
L.push('', 'PASS->FAIL: ' + n('PASS->FAIL') + ', FAIL->PASS: ' + n('FAIL->PASS') + ', of ' + rows.length + ' rows.');
// THE FAILING CARDS, one line each: what limits, the cheapest extra outlet that passes, and the margin with one gentler term
L.push('', '## Failing on the network (T2), with the cure and the uncertain terms', '',
  'cure = the smallest extra outlet (one opening) that gives 1.0, and the same area as a lowered-bottom gap; "none" = 0.25 m2 does not (the fins or the inlet bind). Then the margin with the fins\' drop x0.8 / ram recovery 0.95 / discharge 0.75.', '',
  '| row | plane | engine | T2 margin | limit | today | cure m2 | as a gap cm | where | fins x0.8 | ram 0.95 | Cd 0.75 |', '|---|---|---|---|---|---|---|---|---|---|---|---|');
for (const r of rows) if (r.t2 && r.t2.m != null && r.t2.m < 1) {
  const c = r.cure || {}, z = r.sens || {};
  L.push('| ' + [r.n, r.name, r.eng || '', r3(r.t2.m), r.t2.lim || '', r3(r.off && r.off.m), c.A != null ? r3(c.A) : 'none (' + r3(c.m) + ')', c.A != null ? c.gapCm.toFixed(1) : '', c.where || '', r3(z.dp), r3(z.ram), r3(z.cd)].join(' | ') + ' |');
}
const out = arg('out');
if (out && out !== true) fs.writeFileSync(out, L.join('\n') + '\n');
console.log('\n' + L.join('\n'));
fs.writeFileSync(path.join(require('os').tmpdir(), 'heat_impact.json'), JSON.stringify(rows, null, 1));
