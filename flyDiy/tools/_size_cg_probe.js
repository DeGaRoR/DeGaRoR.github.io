#!/usr/bin/env node
// WS-524 probe (never a gate): THE SIZING AND THE BALANCE. For every sized card (tools/size_cards.js CARDS), the game's
// spec unsized (spec.sizing taken off) and sized (as the card carries it): the as-drawn static margin and its band
// (genMarginBand, Planes' GATE CGBAND edges: < 0 red, 0..5 % orange, 5..40 % green, > 40 % orange), the four-corner
// envelope's worst static margin and its band, the aft-most corner's CG in % MAC, and the aft limit where the card has a
// published one (the C172R: real_refs REFS.c172r.cg.atGrossMAC; the PC-6: tools/drafting/refs/pc6.json cgEnvelope).
// A card crossing a band edge or its aft limit is named: a card matter (Planes), A0 24 Dec.
//   node tools/_size_cg_probe.js [--only=<basename>] [--json=<file>]
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname, ROOT = path.join(T, '..');
const C = require(path.join(T, 'flight_core.js')), LB = require(path.join(T, '_load_build.js'));
const args = process.argv.slice(2), opt = (k, d) => { const a = args.find(x => x.startsWith('--' + k + '=')); return a ? a.split('=').slice(1).join('=') : d; };
const src = fs.readFileSync(path.join(T, 'size_cards.js'), 'utf8');
const CARDS = eval(src.match(/const CARDS = (\[[\s\S]*?\]);/)[1]);
const { REFS } = require(path.join(T, 'real_refs.js'));
const pc6 = JSON.parse(fs.readFileSync(path.join(T, 'drafting', 'refs', 'pc6.json'), 'utf8'));
const AFT = {   // % MAC
  cessna172r_2026: REFS.c172r && REFS.c172r.cg && REFS.c172r.cg.atGrossMAC ? REFS.c172r.cg.atGrossMAC[1] : null,
  pc6_drafting: Math.min(...pc6.cgEnvelope.map(e => e.aft)),
};
const aftOf = b => { const k = Object.keys(AFT).find(p => b.startsWith(p)); return k ? AFT[k] : null; };
const band = sm => { const r = C.genMarginBand(sm); return r ? r.band : '-'; };
const p1 = x => x == null || !isFinite(x) ? '-' : (100 * x).toFixed(1);
const out = [];
for (const f of CARDS) {
  const b = path.basename(f, '.json');
  if (opt('only') && b !== opt('only')) continue;
  const spec = LB.loadBuild(path.join(ROOT, f)).spec;
  const side = sized => {
    const s = JSON.parse(JSON.stringify(spec));
    if (!sized) delete s.sizing;
    const def = C.buildGen(s), sh = C.genShakedown(def), E = sh.envelope || {};
    return { applied: !!(def.parts.sizing && def.parts.sizing.applied), sm: sh.staticMargin, smBand: band(sh.staticMargin),
             cgPct: E.cgPct, worst: E.staticMarginAft, worstBand: band(E.staticMarginAft), worstAt: E.worst && E.worst.label,
             aftPct: E.aft && E.aft.cgPct, aftAt: E.aft && E.aft.label, cgX: sh.cgX };
  };
  const u = side(false), z = side(true), lim = aftOf(b);
  const flags = [];
  if (!z.applied) flags.push('SIZING NOT APPLIED');
  if (u.smBand !== z.smBand) flags.push('as-drawn band ' + u.smBand + ' -> ' + z.smBand);
  if (u.worstBand !== z.worstBand) flags.push('worst-corner band ' + u.worstBand + ' -> ' + z.worstBand);
  if (lim != null && z.aftPct != null) {
    const ua = 100 * u.aftPct, za = 100 * z.aftPct;
    if (za > lim) flags.push((ua > lim ? 'PAST its aft limit already (' : 'CROSSES its aft limit (') + lim + ' % MAC): ' + ua.toFixed(1) + ' -> ' + za.toFixed(1));
  }
  const row = { card: b, lim, u, z, flags };
  out.push(row);
  console.log(b.padEnd(38), `margin ${p1(u.sm)} -> ${p1(z.sm)} % (${u.smBand} -> ${z.smBand})`,
    `| worst corner ${p1(u.worst)} -> ${p1(z.worst)} % (${u.worstBand} -> ${z.worstBand}, ${z.worstAt || '-'})`,
    `| aft corner ${p1(u.aftPct)} -> ${p1(z.aftPct)} % MAC (${z.aftAt || '-'})`, `| aft limit ${lim == null ? '-' : lim + ' % MAC'}`,
    flags.length ? '| !! ' + flags.join('; ') : '');
}
if (opt('json')) fs.writeFileSync(opt('json'), JSON.stringify(out, null, 1));
const named = out.filter(r => r.flags.length);
console.log(named.length ? 'NAMED: ' + named.map(r => r.card + ' (' + r.flags.join('; ') + ')').join(' | ') : 'NAMED: none');
