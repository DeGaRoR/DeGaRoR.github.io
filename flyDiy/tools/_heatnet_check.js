#!/usr/bin/env node
// _heatnet_check.js - GATE HEATNET (H1, * Engines · heat, 22 Dec 2026; plans/HEAT-SYSTEM-REVAMP-2026-12-22.md section
// 5.2): THE ENGINE BAY'S AIR NETWORK (62_gen_aero genHeatSolve / genHeatField / genHeatOpenings, GEN_RULES.heatNet).
//
//   SERIES       (5.2-1) one inlet, the fins and one outlet in series: the solver's flow is the closed-form orifice
//                answer, m = sqrt(2 rho dp / (1/(Cd A1)^2 + k + 1/(Cd A2)^2)), to 1e-9
//   MASS         (5.2-2) every solution conserves mass at both bay nodes to 1e-6 kg/s: forty seeded networks of 1 to 7
//                openings, and every case of the cards below
//   MIRROR       (5.2-3) the same cowl met by the flight from its propeller's end (a tractor) and from its firewall's
//                end (a pusher's turned cowl), the same disc, nothing else changed: the face and the firewall-end openings
//                swap between inlet and outlet; the pusher's face is an outlet by the disc's SUCTION (its outside
//                pressure under the free stream's static)
//   MONOTONE     (5.2-4) on the Cub with the network on: a bigger lowered bottom, then gills, pass more air at the hot
//                climb - and the gills cost drag
//   NO FREE WAY OUT  a cowl with a face and no outlet passes nothing through the fins (the margin 0, its limit the outlet)
//   DETERMINISM  (5.2-9) the same card twice gives the same numbers, bit for bit
//   OFF          GEN_RULES.heatNet false: no network in the answer, the outlet sized as before (GATE COOL holds the rest)
//   REPORT       (never ratcheted until H1c's engine data) the hot climb's margin, its limit and the cooling cdA, off and
//                on, for the cards GATE COOL calibrates on
//
//   node tools/_heatnet_check.js      (~1 min: four cards through the load door)
'use strict';
const C = require('./flight_core.js');
const LB = require('./_load_build.js');
let fails = 0;
const ok = (c, m) => { if (!c) fails++; console.log((c ? '  ok     ' : '  FAIL   ') + m); };
const r3 = v => (v == null || !isFinite(v)) ? String(v) : String(Math.round(v * 1000) / 1000);
const R = C.GEN_RULES, K = C.GEN_COOL.net;
const was = R.heatNet;

console.log('SERIES (5.2-1: the closed-form orifice answer)');
{
  const rho = 1.13, A1 = 0.04, A2 = 0.03, Cd = K.Cd, k = 2 * rho * 1250 / (0.5 * 0.5), p1 = 600, p2 = -150;
  const S = C.genHeatSolve({ open: [{ A: A1, n: 1, Cd, node: 'U', p: p1, rho }, { A: A2, n: 1, Cd, node: 'L', p: p2, rho }], kCore: k, rhoCore: rho, iter: K.iter });
  const m = Math.sqrt(2 * rho * (p1 - p2) / (1 / ((Cd * A1) ** 2) + k + 1 / ((Cd * A2) ** 2)));
  ok(Math.abs(S.mCore - m) / m < 1e-9 && Math.abs(S.m[0] - m) / m < 1e-9 && Math.abs(S.m[1] + m) / m < 1e-9,
     'inlet, fins, outlet: ' + S.mCore.toFixed(6) + ' kg/s against the closed form ' + m.toFixed(6) + ' (in ' + S.m[0].toFixed(6) + ', out ' + S.m[1].toFixed(6) + ')');
}

console.log('MASS (5.2-2: the residual at both nodes)');
{
  let seed = 7, worst = 0;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let t = 0; t < 40; t++) {
    const n = 1 + Math.floor(rnd() * 7), open = [];
    for (let i = 0; i < n; i++) open.push({ A: 0.002 + 0.06 * rnd(), n: rnd() < 0.3 ? 2 : 1, Cd: K.Cd, node: rnd() < 0.5 ? 'U' : 'L', p: -800 + 2000 * rnd(), rho: 1.0 + 0.2 * rnd() });
    const S = C.genHeatSolve({ open, kCore: 5 + 5000 * rnd(), rhoCore: 1.1, iter: K.iter });
    worst = Math.max(worst, S.resid);
  }
  ok(worst < 1e-6, 'forty seeded networks of 1 to 7 openings: the worst residual ' + worst.toExponential(2) + ' kg/s');
}

console.log('MIRROR (5.2-3: the flight from the other end, nothing else changed)');
{
  const spec = { cowl: { len: 0.7, halfW: 0.35, top: 0.3, bot: 0.3 }, cooling: { face: 0.05, exit: 0.03, gills: 0.01 } };
  const N = C.genHeatOpenings(spec, { k: 0 });
  const rho = 1.13, kCore = 2 * rho * K.dpNeed / (0.6 * 0.6);
  const run = uz => {
    const F = C.genHeatField({ V: 30, rho, T: 900, R: 0.9, zd: N.L + K.gap, uz });
    const open = N.list.map(B => ({ A: B.A, n: B.n, Cd: K.Cd, node: B.node, rho, p: C.genHeatOpenP(B, F(B.pos[2], B.r), uz, K, N.L) }));
    return { S: C.genHeatSolve({ open, kCore, rhoCore: rho, iter: K.iter }), open };
  };
  const t = run(-1), p = run(1), i = w => N.list.findIndex(B => B.what === w);
  const sg = (X, w) => Math.sign(X.S.m[i(w)]);
  ok(sg(t, 'face') > 0 && sg(t, 'exit') < 0 && sg(t, 'gills') < 0, 'the flight from the propeller\'s end (a tractor): the face takes the air in, the lowered bottom and the gills let it out (' + ['face', 'exit', 'gills'].map(w => w + ' ' + t.S.m[i(w)].toFixed(3)).join(', ') + ' kg/s)');
  ok(sg(p, 'face') < 0 && sg(p, 'exit') > 0, 'the flight from the firewall\'s end (a pusher\'s turned cowl): the lowered bottom takes the air in, the face lets it out (' + ['face', 'exit', 'gills'].map(w => w + ' ' + p.S.m[i(w)].toFixed(3)).join(', ') + ' kg/s)');
  ok(p.open[i('face')].p < 0, 'the pusher\'s face sits in the disc\'s suction: ' + p.open[i('face')].p.toFixed(0) + ' Pa under the free stream\'s static');
}

// the cards, through the load door
const card = f => { const b = LB.loadBuild(f); return C.buildGen(b.spec); };
const coolOf = (def, spec) => C.genCooling(spec || def.spec, { VClimb: C.genCoolVy(def) || def.params.ap.VClimb, VCruise: def.params.ap.VCruise });
const CARDS = [['Cub', 'builds/cub_2026-09-20_corrected.json'], ['C172', 'builds/cessna172r_2026-11-08.json'],
               ['Jodel', 'builds/jodel_2026-09-20_corrected.json'], ['Super Petrel (pusher)', 'tools/fixtures/test_copies/superpetrel_V4_1.json']];
const defs = CARDS.map(([n, f]) => [n, card(f)]);

console.log('OFF (GEN_RULES.heatNet false)');
{
  R.heatNet = false;
  const c = coolOf(defs[0][1]);
  ok(!c.hot.net && c.kind === 'measured', 'the Cub: no network in the answer, kind ' + c.kind + ', the outlet sized for it ' + c.exitSized);
}

R.heatNet = true;
console.log('MASS on the cards, DETERMINISM (5.2-9)');
{
  let worst = 0, cases = 0;
  for (const [, d] of defs) { const c = coolOf(d); for (const k of ['hot', 'taxi', 'cruise']) if (c[k] && c[k].net) { worst = Math.max(worst, c[k].net.resid); cases++; } }
  ok(cases >= 12 && worst < 1e-6, cases + ' cases of ' + defs.length + ' cards: the worst residual ' + worst.toExponential(2) + ' kg/s');
  const a = JSON.stringify(coolOf(defs[1][1])), b = JSON.stringify(coolOf(defs[1][1]));
  ok(a === b, 'the C172 twice: the same answer, bit for bit (' + a.length + ' characters)');
}

console.log('MONOTONE (5.2-4, the Cub)');
{
  const d = defs[0][1], S0 = d.spec, base = coolOf(d);
  const withC = patch => coolOf(d, Object.assign({}, S0, { cooling: Object.assign({}, S0.cooling, patch) }));
  const e0 = +S0.cooling.exit || 0;
  const big = withC({ exit: Math.max(0.01, 2 * e0) }), gill = withC({ exit: Math.max(0.01, 2 * e0), gills: 0.02 });
  ok(big.hot.flow > base.hot.flow, 'a lowered bottom twice as big passes more air: ' + r3(base.hot.flow) + ' -> ' + r3(big.hot.flow) + ' kg/s');
  ok(gill.hot.flow > big.hot.flow && gill.cdA >= big.cdA, 'gills on top pass more again (' + r3(gill.hot.flow) + ' kg/s) and cost drag (cdA ' + r3(big.cdA) + ' -> ' + r3(gill.cdA) + ' m2)');
  const none = withC({ exit: 0, gills: 0, scoop: 0, nacInlet: 0 });
  ok(none.hot.flow === 0 && none.hot.limit === 'outlet', 'a face and no way out: ' + r3(none.hot.flow) + ' kg/s through the fins, the margin ' + r3(none.hot.margin) + ', the limit ' + none.hot.limit);
}

console.log('REPORT (off -> on; the constants are H1c\'s, nothing ratcheted)');
for (const [n, d] of defs) {
  R.heatNet = false; const o = coolOf(d);
  R.heatNet = true; const w = coolOf(d);
  const io = w.hot.net ? w.hot.net.open.map(B => B.what + (B.m > 0 ? ' in' : B.m < 0 ? ' out' : ' -')).join(', ') : '';
  console.log('  ' + n + ': hot-climb margin ' + r3(o.hot.margin) + ' (' + o.hot.limit + ') -> ' + r3(w.hot.margin) + ' (' + w.hot.limit + '), taxi ' + r3(o.taxi.margin) + ' -> ' + r3(w.taxi.margin) +
              ', cdA ' + r3(o.cdA) + ' -> ' + r3(w.cdA) + ' m2; ' + io);
}
R.heatNet = was;
console.log('GATE HEATNET: ' + (fails ? 'FAIL (' + fails + ')' : 'PASS'));
process.exit(fails ? 1 : 0);
