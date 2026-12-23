#!/usr/bin/env node
// heat_real.js - THE AIR NETWORK OF A FEW CARDS, WRITTEN OUT (* Engines · heat, the real-type check A0 asked for on 23 Dec:
// "check the model on the real-type cards with known cowl outlet areas (C172, Baron, DC-3, Cub, PC-6), with sources").
//
// For each row: the card joined headless as heat_impact.js T2 does (the ring and band measured), the network on, and the
// hot climb written out whole - the engine's heat and the air it needs, the fins' drop, every opening (area, outside
// pressure, side, flow), the inlet and outlet totals, the areas the model needs for 1.00, and the plain numbers of the
// closed form (rho, pIn, pOut, kCore, Cd) so a what-if with a real cowl's areas is arithmetic, not another run:
//   m = sqrt(2 rho (pIn - pOut) / (1/(Cd Ain)^2 + kCore + 1/(Cd Aout)^2)),  margin = (m + bare) / need
// Nothing is written into a card. Advisory study only.
//
//   node tools/heat_real.js [--rows=1,50,126,12,57] [--json=path]
// ~3 s a card (the bake). Through the CPU token on the box, or a cloud worker.
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const arg = k => { const a = process.argv.find(x => x.startsWith('--' + k)); return a ? (a.split('=')[1] || true) : null; };
const C = require('./flight_core.js');
const LB = require('./_load_build.js');
const BJ = require('./_bake_joined.js');
BJ.loadPanel();
const R = C.GEN_RULES, K = C.GEN_COOL, KN = K.net || {};
const LIST = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds/lists/plane_lists.json'), 'utf8')).planes;
const rows = (arg('rows') && arg('rows') !== true ? String(arg('rows')) : '1,50,126,12,57').split(',').map(Number);
const f = (v, d = 3) => (v == null || !isFinite(v)) ? '-' : (+v).toFixed(d);
const SQIN = 0.00064516;
const out = [];
const was = R.heatNet;
for (const n of rows) {
  const pl = LIST.find(x => x.n === n);
  if (!pl || !pl.file) { console.log('\n== row ' + n + ': no card file'); continue; }
  const rec = { n, name: pl.name, file: pl.file };
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(ROOT, pl.file), 'utf8'));
    R.heatNet = true;
    const B = BJ.bakeJoined(raw.spec || raw), d = C.buildGen(B.spec), S = d.spec;
    const opts = { VClimb: C.genCoolVy(d) || d.params.ap.VClimb, VCruise: d.params.ap.VCruise };
    const c = C.genCooling(S, opts), H = c.hot || {};
    const e0 = S.engines && S.engines[0], PP = S.pplant || (e0 && C.POWERPLANTS[e0.type]) || {}, EN = PP.engine || {};
    rec.engine = { name: EN.name || (e0 && e0.type), kW: EN.kW, cyl: EN.cyl || EN.cylinders, count: (S.engines || []).length };
    rec.kind = c.kind; rec.pushes = !!c.pushes; rec.VClimb = opts.VClimb;
    rec.hot = { margin: H.margin, limit: H.limit, Q_kW: H.Q, dT: H.dT, need: H.need, flow: H.flow, bare: H.bare, rho: H.rho, oatC: H.oatC,
                inNeed: H.inNeed, inPass: H.inPass, outNeed: H.outNeed, outPass: H.outPass };
    rec.taxi = c.taxi ? c.taxi.margin : null;
    const cool = S.cooling || {};
    rec.cooling = {};
    for (const [k, v] of Object.entries(cool)) if (typeof v !== 'object' || v === null) rec.cooling[k] = v;
    if (Array.isArray(cool.units)) rec.cooling.units = cool.units.map(u => Object.fromEntries(Object.entries(u || {}).filter(([, v]) => typeof v !== 'object')));
    if (H.net) {
      const N = H.net, q = 0.5 * N.rho * N.V * N.V;
      const kCore = H.need > 0 ? 2 * H.rho * N.dpNeed / (H.need * H.need) : 0;
      let Ain = 0, Aout = 0;
      rec.open = N.open.map(o => { const A = o.A * (o.n || 1); if (o.side > 0) Ain += A; else if (o.side < 0) Aout += A;
        return { what: o.what, A, sqin: A / SQIN, p: o.p, cp: q > 0 ? o.p / q : null, side: o.side, m: o.m, nz: o.nz }; });
      rec.net = { V: N.V, rho: N.rho, q, pIn: N.pIn, pOut: N.pOut, pRef: N.pRef, m: N.m, dpNeed: N.dpNeed, dpSrc: N.dpSrc, kCore, Cd: KN.Cd,
                  Ain, Aout, AinSqin: Ain / SQIN, AoutSqin: Aout / SQIN };
      // the closed form again from these numbers - it must give the network's own flow (a check on the write-out)
      const Rr = (Ain > 0 && Aout > 0) ? 1 / Math.pow(KN.Cd * Ain, 2) + kCore + 1 / Math.pow(KN.Cd * Aout, 2) : Infinity;
      rec.net.mCheck = N.pIn > N.pOut && isFinite(Rr) ? Math.sqrt(2 * N.rho * (N.pIn - N.pOut) / Rr) : 0;
    }
  } catch (e) { rec.err = String(e && e.stack || e).slice(0, 400); }
  out.push(rec);
  // the page
  const L = ['', '== row ' + n + ' ' + pl.name + ' (' + pl.file + ')'];
  if (rec.err) { L.push('ERR ' + rec.err); console.log(L.join('\n')); continue; }
  const h = rec.hot, E = rec.engine;
  L.push('engine ' + E.name + ' x' + E.count + ', ' + f(E.kW, 0) + ' kW, cyl ' + (E.cyl || '?') + '; kind ' + rec.kind + (rec.pushes ? ' (pusher)' : '') + '; VClimb ' + f(rec.VClimb, 1) + ' m/s EAS');
  L.push('hot climb: margin ' + f(h.margin) + ' (' + h.limit + '), heat to the air ' + f(h.Q_kW, 1) + ' kW, dT ' + f(h.dT, 1) + ' K, OAT ' + f(h.oatC, 1) + ' C, rho ' + f(h.rho, 4));
  L.push('  air: need ' + f(h.need, 4) + ' kg/s, through the bay ' + f(h.flow, 4) + ', bare heads ' + f(h.bare, 4) + '; taxi ' + f(rec.taxi));
  L.push('  sizes for 1.00: inlets ' + f(h.inNeed, 4) + ' m2, outlets ' + f(h.outNeed, 4) + ' m2 (1.15: ' + f(h.inPass, 4) + ' / ' + f(h.outPass, 4) + ')');
  if (rec.net) {
    const N = rec.net;
    L.push('  network: V ' + f(N.V, 1) + ' m/s TAS, q ' + f(N.q, 0) + ' Pa; pIn ' + f(N.pIn, 0) + ' Pa (' + f(N.pIn / N.q, 3) + ' q), pOut ' + f(N.pOut, 0) + ' Pa (' + f(N.pOut / N.q, 3) + ' q)');
    L.push('  fins: ' + f(N.dpNeed, 0) + ' Pa at the need (' + N.dpSrc + '), kCore ' + f(N.kCore, 1) + '; Cd ' + N.Cd);
    L.push('  drawn: inlets ' + f(N.Ain, 4) + ' m2 (' + f(N.AinSqin, 0) + ' sq in), outlets ' + f(N.Aout, 4) + ' m2 (' + f(N.AoutSqin, 0) + ' sq in); m ' + f(N.m, 4) + ' (closed form again ' + f(N.mCheck, 4) + ')');
    for (const o of rec.open) L.push('    ' + (o.side > 0 ? 'IN  ' : o.side < 0 ? 'OUT ' : '--  ') + String(o.what).padEnd(12) + ' ' + f(o.A, 4) + ' m2 ' + f(o.sqin, 0).padStart(5) + ' sq in  p ' + f(o.p, 0).padStart(6) + ' Pa  cp ' + f(o.cp, 3).padStart(7) + '  m ' + f(o.m, 4));
  } else L.push('  (no network: ' + (rec.kind || '?') + ' - today\'s law)');
  L.push('  cooling block: ' + JSON.stringify(rec.cooling).slice(0, 700));
  console.log(L.join('\n'));
}
R.heatNet = was;
const j = arg('json');
fs.writeFileSync(j && j !== true ? j : path.join(require('os').tmpdir(), 'heat_real.json'), JSON.stringify(out, null, 1));
