#!/usr/bin/env node
// _heatnet_check.js - GATE HEATNET (H1, * Engines · heat, 22 Dec 2026; plans/HEAT-SYSTEM-REVAMP-2026-12-22.md section
// 5.2): THE ENGINE BAY'S AIR NETWORK (62_gen_aero genHeatSolve / genHeatField / genHeatOpenings, GEN_RULES.heatNet).
//
//   THE SEQUENCE the user's ruling (22 Dec ~14:40: "Sequential approach please, fast, reliable"; the plan's 3.5b): no
//                iteration, no coupled pressures - each opening's pressure, the weighted reference, inlets and outlets in
//                parallel, one series flow
//   SERIES       (5.2-1) one inlet, the fins and one outlet: the flow is the closed-form orifice answer,
//                m = sqrt(2 rho dp / (1/(Cd A1)^2 + k + 1/(Cd A2)^2)), to 1e-12; two inlets in parallel equal one of their
//                summed area at their weighted pressure
//   OPS          the work of one evaluation: exactly 3 n + 1 passes over n openings, whatever the pressures (forty seeded
//                networks of 1 to 7 openings), and the same count twice
//   MIRROR       (5.2-3) the same cowl met by the flight from its propeller's end (a tractor) and from its firewall's
//                end (a pusher's turned cowl), the same disc, nothing else changed: the face and the firewall-end openings
//                swap between inlet and outlet; the pusher's face is an outlet by the disc's SUCTION (its outside
//                pressure under the free stream's static)
//   MONOTONE     (5.2-4) on the Cub with the network on: a bigger lowered bottom, then gills, pass more air at the hot
//                climb - and the gills cost drag
//   NO FREE WAY OUT  a cowl with a face and no outlet passes nothing through the fins (the margin 0, its limit the outlet)
//   DETERMINISM  (5.2-9) the same card twice gives the same numbers, bit for bit
//   OFF          GEN_RULES.heatNet false: no network in the answer, the outlet sized as before (GATE COOL holds the rest)
//   GILLS (H1e)  the user 23 Dec: "Be generous with the gills": a gill plate drains on either mounting, its pressure is
//                the same whichever way it faces, and its whole plate area (spec.cooling.gillsPlate) is what extracts
//   SIDES (H1d)  which side of the fins an opening feeds is where it sits (genHeatSide), never a pressure mean: a big
//                outlet added at a tractor's firewall end raises the flow and turns no other opening round; Garage's
//                cut-out pair adds flow; a pusher's turned cowl takes its air in at the firewall end and out round the
//                spinner; an outlet added at or below the drain's pressure never lowers the flow (40 seeded networks)
//   ADVISORY     (the user 23 Dec: "advisory only for now, with the new model") GEN_RULES.heatAdvice on, heatNet off: the
//                network's verdict rides beside today's (C.advice, the climb row's row.advice) and NO CERTIFICATE MOVES -
//                every cooling row's level, value and words, the plaque's summary, the margins, the drag and the cockpit's
//                needle are what they are with the advisory off and the ring and band never measured
//   ANCHOR (H1f) the real-type check (23 Dec): the fins' drop pinned to Lycoming's IO-360-N1A IOM Fig. C-4 (4.7 in at
//                1.8 lb/s, 180 hp, 100 F, 500 F CHT) and NACA ARR 3H16 (R-1830-43, 4.5 in), and the air need to the same
//                chart (0.8165 kg/s at rated power), each within 10 %; each row shown to catch its own planted fault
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
  const S = C.genHeatSolve({ open: [{ A: A1, n: 1, Cd, p: p1, rho }, { A: A2, n: 1, Cd, p: p2, rho }], kCore: k, rhoCore: rho });
  const m = Math.sqrt(2 * rho * (p1 - p2) / (1 / ((Cd * A1) ** 2) + k + 1 / ((Cd * A2) ** 2)));
  ok(Math.abs(S.m - m) / m < 1e-12 && Math.abs(S.m_i[0] - m) / m < 1e-12 && Math.abs(S.m_i[1] + m) / m < 1e-12,
     'inlet, fins, outlet: ' + S.m.toFixed(6) + ' kg/s against the closed form ' + m.toFixed(6) + ' (in ' + S.m_i[0].toFixed(6) + ', out ' + S.m_i[1].toFixed(6) + ')');
  const P = C.genHeatSolve({ open: [{ A: 0.01, n: 1, Cd, p: 700, rho }, { A: 0.01, n: 2, Cd, p: 500, rho }, { A: A2, n: 1, Cd, p: p2, rho }], kCore: k, rhoCore: rho });
  const pw = (0.01 * 700 + 0.02 * 500) / 0.03, m2 = Math.sqrt(2 * rho * (pw - p2) / (1 / ((Cd * 0.03) ** 2) + k + 1 / ((Cd * A2) ** 2)));
  ok(Math.abs(P.m - m2) / m2 < 1e-12 && Math.abs(P.m_i[0] + P.m_i[1] + P.m_i[2]) < 1e-12, 'two inlets in parallel (one a mirrored pair) = one of 0.03 m2 at ' + pw.toFixed(1) + ' Pa: ' + P.m.toFixed(6) + ' against ' + m2.toFixed(6) + ' kg/s, nothing lost');
}

console.log('OPS (the work of one evaluation)');
{
  let seed = 7, bad = 0;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let t = 0; t < 40; t++) {
    const n = 1 + Math.floor(rnd() * 7), open = [];
    for (let i = 0; i < n; i++) open.push({ A: 0.002 + 0.06 * rnd(), n: rnd() < 0.3 ? 2 : 1, Cd: K.Cd, p: -800 + 2000 * rnd(), rho: 1.1 });
    const a = C.genHeatSolve({ open, kCore: 5 + 5000 * rnd(), rhoCore: 1.1 }), b = C.genHeatSolve({ open, kCore: 9, rhoCore: 1.1 });
    if (a.ops !== 3 * n + 1 || b.ops !== a.ops) bad++;
  }
  ok(bad === 0, 'forty seeded networks of 1 to 7 openings: 3 n + 1 passes each, whatever the pressures and the fins (' + bad + ' otherwise)');
}

console.log('MIRROR (5.2-3: the flight from the other end, nothing else changed)');
{
  const spec = { cowl: { len: 0.7, halfW: 0.35, top: 0.3, bot: 0.3 }, cooling: { face: 0.05, exit: 0.03, gills: 0.01 } };
  const N = C.genHeatOpenings(spec, { k: 0 });
  const rho = 1.13, kCore = 2 * rho * K.dpNeed / (0.6 * 0.6);
  const run = uz => {
    const F = C.genHeatField({ V: 30, rho, T: 900, R: 0.9, zd: N.L + K.gap, uz });
    const open = N.list.map(B => ({ A: B.A, n: B.n, Cd: K.Cd, rho, p: C.genHeatOpenP(B, F(B.pos[2], B.r), uz, K, N.L) }));
    return { S: C.genHeatSolve({ open, kCore, rhoCore: rho }), open };
  };
  const t = run(-1), p = run(1), i = w => N.list.findIndex(B => B.what === w);
  const sg = (X, w) => Math.sign(X.S.m_i[i(w)]);
  ok(sg(t, 'face') > 0 && sg(t, 'exit') < 0 && sg(t, 'gills') < 0, 'the flight from the propeller\'s end (a tractor): the face takes the air in, the lowered bottom and the gills let it out (' + ['face', 'exit', 'gills'].map(w => w + ' ' + t.S.m_i[i(w)].toFixed(3)).join(', ') + ' kg/s)');
  ok(sg(p, 'face') < 0 && sg(p, 'exit') > 0, 'the flight from the firewall\'s end (a pusher\'s turned cowl): the lowered bottom takes the air in, the face lets it out (' + ['face', 'exit', 'gills'].map(w => w + ' ' + p.S.m_i[i(w)].toFixed(3)).join(', ') + ' kg/s)');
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
console.log('DETERMINISM (5.2-9), the cards\' work');
{
  let cases = 0, worst = 0;
  for (const [, d] of defs) { const c = coolOf(d); for (const k of ['hot', 'taxi', 'cruise']) if (c[k] && c[k].net) { cases++; worst = Math.max(worst, c[k].net.ops); } }
  ok(cases === 3 * defs.length && worst <= 3 * 8 + 1, cases + ' cases of ' + defs.length + ' cards on the network, at most ' + worst + ' passes over the openings each');
  const a = JSON.stringify(coolOf(defs[1][1])), b = JSON.stringify(coolOf(defs[1][1]));
  ok(a === b, 'the C172 twice: the same answer, bit for bit (' + a.length + ' characters)');
}

console.log('MONOTONE (5.2-4, the Cub)');
{
  const d = defs[0][1], S0 = d.spec, base = coolOf(d);
  // (a patch of ring / band reaches each unit's own too: the join writes units[i].ring / band, and a unit's own wins over the
  // whole cowl's - heatadv-2's NEG (b) found the row patching the whole cowl's alone, so the ring was never really moved)
  const withC = patch => { const c = Object.assign({}, S0.cooling, patch);
    if (Array.isArray(S0.cooling.units)) c.units = S0.cooling.units.map(u => { const v = Object.assign({}, u);
      for (const k of ['ring', 'band']) if (k in patch && u[k] != null) v[k] = patch[k] === undefined ? u[k] : patch[k] === 'x2' ? Math.max(0.01, 2 * u[k]) : patch[k];
      return v; });
    if (c.ring === 'x2') c.ring = Math.max(0.01, 2 * (+S0.cooling.ring || 0));
    return coolOf(d, Object.assign({}, S0, { cooling: c })); };
  // (the drawn way out at the firewall end: the RING when the join measured it - the lowered bottom is part of the ring then,
  // and the exit key is not read - else the lowered bottom's exit key, as before the ring)
  const OK = S0.cooling.ring != null ? 'ring' : 'exit', e0 = +S0.cooling[OK] || 0;
  const dbl = OK === 'ring' ? 'x2' : Math.max(0.01, 2 * e0);
  const big = withC({ [OK]: dbl }), gill = withC({ [OK]: dbl, gills: 0.02 });
  ok(big.hot.flow > base.hot.flow, 'a way out at the firewall end twice as big (' + OK + ') passes more air: ' + r3(base.hot.flow) + ' -> ' + r3(big.hot.flow) + ' kg/s');
  ok(gill.hot.flow > big.hot.flow && gill.cdA >= big.cdA, 'gills on top pass more again (' + r3(gill.hot.flow) + ' kg/s) and cost drag (cdA ' + r3(big.cdA) + ' -> ' + r3(gill.cdA) + ' m2)');
  const none = withC({ exit: 0, gills: 0, scoop: 0, nacInlet: 0, ring: OK === 'ring' ? 0 : undefined, band: OK === 'ring' ? 0 : undefined });
  ok(none.hot.flow === 0 && none.hot.limit === 'outlet', 'a face and no way out: ' + r3(none.hot.flow) + ' kg/s through the fins, the margin ' + r3(none.hot.margin) + ', the limit ' + none.hot.limit);
  if (OK === 'ring') { // (H1f, Garage's WS-563 follow-up) A NACELLE COWL: the shell runs on into its cone, no aft edge, so the
    // join writes ring = band = 0 and the way out is the lowered bottom (cw_exitGap, the exit strip). The old rule took a ring
    // key that is present for a ring and never read the exit - this row would have read 0 kg/s through a drawn exit
    const nac = withC({ ring: 0, band: 0, gills: 0, exit: 0.02 }), nac0 = withC({ ring: 0, band: 0, gills: 0, exit: 0 });
    ok(nac.hot.flow > 0 && nac0.hot.flow === 0, 'a nacelle cowl (ring and band measured 0) drains by its lowered bottom: exit 0.02 m2 passes ' + r3(nac.hot.flow) + ' kg/s, no exit passes ' + r3(nac0.hot.flow));
  }
  // NEGATIVE-VERIFIED (A0 23 Dec: the rows changed to the ring must still catch a fault). WHY THEY CHANGED: with the advisory
  // on, the join writes the ring, and the lowered bottom is part of it - the exit key is not read under a ring, so doubling
  // or zeroing exit tested nothing (heat-impact-5: 0.595 -> 0.595 kg/s). THE MUTANTS: (a) the old row's key under a ring
  // moves nothing - the row as it was would pass a solver that ignores every outlet; (b) the ring zeroed drops the flow - the
  // row now watches the outlet that is read; (c) "no way out" that closes exit only leaves air through the ring - closing
  // the ring and the band is what makes the case a face with no way out
  if (OK === 'ring') {
    const oldKey = withC({ exit: Math.max(0.01, 2 * (+S0.cooling.exit || 0)) }), ringOff = withC({ ring: 0 });
    const halfShut = withC({ exit: 0, gills: 0, scoop: 0, nacInlet: 0 });
    ok(oldKey.hot.flow === base.hot.flow, 'NEG (a): the exit key under a ring moves nothing (' + r3(oldKey.hot.flow) + ' kg/s) - why the row reads the ring');
    ok(ringOff.hot.flow < base.hot.flow, 'NEG (b): the ring zeroed drops the flow (' + r3(base.hot.flow) + ' -> ' + r3(ringOff.hot.flow) + ' kg/s) - the row sees the outlet that is read');
    ok(halfShut.hot.flow > 0, 'NEG (c): closing the exit alone leaves ' + r3(halfShut.hot.flow) + ' kg/s through the ring - why "no way out" closes the ring and the band');
  }
}

console.log('RING AND BAND (H1b, WS-520 1/1b: the cowl outside its firewall, the gap\'s band)');
{
  global.THREE = global.THREE || require('../vendor/three.min.js');
  const CW = require('./_cowl_gen.js');
  const keep = Object.assign({}, CW.P);
  CW.P.exitGap = 0; CW.P.aftMode = 0; CW.prepareLid();
  const s0 = CW.sectionAtZ(0), own = { halfW: s0.a, halfH: s0.bT, nT: s0.nT, nB: s0.nB };
  const at = (fx, fy, g) => CW.coolRing(Object.assign({}, own, { halfW: fx * own.halfW, halfH: fy * own.halfH, gap: g || 0 }));
  const inside = at(2, 2), whole = at(0.02, 0.02), r10 = at(1, 1), r09 = at(0.9, 0.9), r08 = at(0.8, 0.8);
  ok(inside.aftA > 0 && inside.ring === 0 && inside.band === 0, 'a cowl inside a firewall twice its size: no ring, no band (aft section ' + inside.aftA + ' m2)');
  ok(Math.abs(whole.ring - whole.aftA) < 0.03 * whole.aftA, 'a firewall shrunk to a point: the whole aft section is ring, ' + whole.ring + ' of ' + whole.aftA + ' m2');
  ok(r08.ring > r09.ring && r09.ring > r10.ring && r10.ring >= 0, 'the smaller the firewall, the bigger the ring: ' + [r10, r09, r08].map(x => x.ring).join(' < ') + ' m2');
  const flat = at(1.3, 0.8);
  ok(flat.ring > 0 && flat.ring < flat.aftA, 'a firewall wider but flatter: only the real gaps above and below count, ' + flat.ring + ' m2, never negative');
  const gap = at(1, 1, 0.02);
  ok(Math.abs(gap.band - gap.perim * 0.02) < 1e-4 && gap.ring === r10.ring, 'a 2 cm gap: the band is the aft perimeter x the gap, ' + gap.band + ' m2 (' + gap.perim + ' m x 0.02), the ring untouched');
  const huge = at(0.5, 0.5, 1);
  ok(huge.ring + huge.band <= huge.aftA + 1e-4, 'capped: the ring and the band never pass the cowl\'s own aft section (' + r3(huge.ring + huge.band) + ' <= ' + huge.aftA + ')');
  CW.P.exitGap = 0.03; CW.prepareLid();
  const low = at(1, 1), strip = CW.coolOpenings([], own).exit;
  ok(low.ring - r10.ring > 0.3 * strip, 'the lowered bottom opens the ring at the keel by ' + r3(low.ring - r10.ring) + ' m2 (today\'s strip ' + strip + ')');
  CW.P.aftMode = 1; CW.P.exitGap = 0; CW.prepareLid();
  const cone = CW.coolRing(null);
  ok(cone.ring === 0 && cone.band === 0, 'a nacelle closed by its tail cone has no aft edge: no ring, no band');
  Object.assign(CW.P, keep); CW.prepareLid();
  // the network reads them: the ring holds the lowered bottom (never both), a tractor leaves by it, a pusher takes air by it
  const base = { cowl: { len: 0.7, halfW: 0.35, top: 0.3, bot: 0.3 }, cooling: { face: 0.05, exit: 0.03, ring: 0.04, band: 0.01, gills: 0 } };
  const L = C.genHeatOpenings(base, { k: 0 }).list.map(B => B.what);
  ok(L.indexOf('exit') < 0 && L.indexOf('ring') >= 0 && L.indexOf('band') >= 0, 'with a ring measured the exit strip is inside it, never counted twice (' + L.join(', ') + ')');
  const U = C.genHeatOpenings(Object.assign({}, base, { cooling: Object.assign({}, base.cooling, { units: [{ k: 0.5, ring: 0.011, band: 0 }] }) }), { k: 0 }).list;
  const uR = U.find(B => B.what === 'ring'), uF = U.find(B => B.what === 'face');
  ok(uR && Math.abs(uR.A - 0.011) < 1e-12 && Math.abs(uF.A - 0.025) < 1e-12 && !U.some(B => B.what === 'band'),
     'a unit\'s own ring is its own size (' + (uR && uR.A) + '), the rest scaled by its area factor (face ' + (uF && uF.A) + ')');
  // the list stands for its kinds only (WS-522: a cut-out adds to today's keys; a listed scoop replaces the scoop keys)
  const cut = { what: 'cutout', A: 0.006, n: 2, pos: [0.3, 0.1, 0.4], normal: [1, 0, 0], end: 'side', item: 0 };
  const LC = C.genHeatOpenings(Object.assign({}, base, { cooling: Object.assign({}, base.cooling, { scoop: 0.02, openings: [cut] }) }), { k: 0 }).list;
  const cB = LC.find(B => B.what === 'cutout');
  ok(cB && cB.n === 2 && cB.A === 0.006 && cB.pos[0] === 0.3 && ['face', 'scoop', 'ring', 'band'].every(w => LC.some(B => B.what === w)),
     'a cut-out pair adds to the face, the scoop, the ring and the band (' + LC.map(B => B.what + (B.n > 1 ? ' x' + B.n : '')).join(', ') + ')');
  const LS = C.genHeatOpenings(Object.assign({}, base, { cooling: Object.assign({}, base.cooling, { scoop: 0.02, openings: [{ what: 'scoop', A: 0.01, n: 2, end: 'prop', item: 0 }] }) }), { k: 0 }).list;
  ok(LS.filter(B => B.what === 'scoop').length === 1 && LS.find(B => B.what === 'scoop').A === 0.01, 'a listed scoop replaces the scoop keys, never both');
  const LU = C.genHeatOpenings(Object.assign({}, base, { cooling: Object.assign({}, base.cooling, { units: [{ k: 0.5, openings: [cut] }] }) }), { k: 0 }).list;
  ok(LU.find(B => B.what === 'cutout').A === 0.006 && LU.find(B => B.what === 'face').A === 0.025, 'a unit\'s own list is its own size, the fixed keys scaled by its area factor');
  const N = C.genHeatOpenings(base, { k: 0 }), rho = 1.13, kCore = 2 * rho * K.dpNeed / 0.36;
  const run = uz => { const F = C.genHeatField({ V: 30, rho, T: 900, R: 0.9, zd: N.L + K.gap, uz });
    return C.genHeatSolve({ open: N.list.map(B => ({ A: B.A, n: B.n, Cd: K.Cd, rho, p: C.genHeatOpenP(B, F(B.pos[2], B.r), uz, K, N.L) })), kCore, rhoCore: rho }); };
  const iR = N.list.findIndex(B => B.what === 'ring'), iB = N.list.findIndex(B => B.what === 'band');
  const t = run(-1), p = run(1);
  ok(t.m > 0 && t.m_i[iR] < 0 && t.m_i[iB] < 0, 'a tractor leaves by its ring and its band (' + t.m_i[iR].toFixed(3) + ', ' + t.m_i[iB].toFixed(3) + ' kg/s)');
  ok(p.m > 0 && p.m_i[iR] > 0, 'a pusher\'s turned cowl takes its air in by the ring (' + p.m_i[iR].toFixed(3) + ' kg/s)');
}

console.log('THE FINS\' DROP PER ENGINE (H1c, 5.2-5/6: genHeatDpNeed, at the hot climb\'s need)');
{
  const PP = k => C.POWERPLANTS[k], inH2O = Pa => Pa / 249.09;
  const dp = (k, EF) => { const E = PP(k).engine; return C.genHeatDpNeed({ type: k }, E, E.cooling === 'liquid' ? 'liquid' : 'air', EF || {}); };
  const o320 = dp('o320_mccauley'), io360 = dp('io360_mccauley'), a65 = dp('a65_sensenich74'), r912 = dp('rotax912_warp'), r1830 = dp('r1830_hs23e50');
  // (H1f, 23 Dec, the real-type check: the law is now the maker's drop at RATED power, anchored on Lycoming's IO-360-N1A
  // IOM Fig. C-4 - 4.7 in at 1.8 lb/s for 180 hp - and flattened above it to NACA ARR 3H16's R-1830. The rows that pinned
  // the O-320 under 5.5 in and the IO-360 at 6.5 in read AOPA's secondhand figures, which sit on the same chart's 435 F
  // CHT, 135 bhp curve, not the climb's 500 F limit: they are replaced by the chart's own point and NACA's, each within
  // 10 % as before; the A-65's band is the old one x the anchor's 0.751 (1.5-2.5 in -> 1.1-1.9 in), its order kept)
  ok(io360.src === 'law' && Math.abs(inH2O(io360.dp) - 4.7) < 0.47,
     'the IO-360 (180 hp, 4 cylinders) asks ' + inH2O(io360.dp).toFixed(2) + ' in H2O at rated power, within 10 % of Lycoming\'s 4.7 in at 1.8 lb/s (IO-360-N1A IOM Fig. C-4, 100 F, 500 F CHT)');
  ok(r1830.src === 'law' && Math.abs(inH2O(r1830.dp) - 4.5) < 0.45,
     'the R-1830 (1200 hp, 14 cylinders) asks ' + inH2O(r1830.dp).toFixed(2) + ' in H2O, within 10 % of the 4.5 in NACA ARR 3H16 measured on an R-1830-43 near its rating (the growth flattened above the IO-360\'s cylinder)');
  ok(inH2O(a65.dp) > 1.1 && inH2O(a65.dp) < 1.9 && a65.dp < o320.dp && o320.dp < io360.dp,
     'the A-65 (12 kW a cylinder) asks ' + inH2O(a65.dp).toFixed(2) + ' in H2O, the O-320 ' + inH2O(o320.dp).toFixed(2) + '; more heat per cylinder, more drop up to the anchor (' + [a65, o320, io360].map(x => Math.round(x.dp)).join(' < ') + ' Pa)');
  { // NEGATIVE-VERIFIED: the knee taken away (the old exponent all the way up) must turn the R-1830 row red
    const keep = K.cylKnee; K.cylKnee = 0; const x = dp('r1830_hs23e50'); K.cylKnee = keep;
    ok(!(Math.abs(inH2O(x.dp) - 4.5) < 0.45) && Math.abs(dp('r1830_hs23e50').dp - r1830.dp) < 1e-9,
       'NEG: without the knee the R-1830 would ask ' + inH2O(x.dp).toFixed(1) + ' in - the NACA row catches it (restored)');
  }
  ok(r912.src === 'liquid' && r912.dp === K.dpLiquid, 'the Rotax 912 (liquid) is its radiator\'s figure, ' + r912.dp + ' Pa, flagged');
  const own = dp('o320_mccauley', { dpNeed: 999 });
  ok(own.src === 'maker' && own.dp === 999, 'an engine row\'s own maker figure wins over the law');
  R.heatNet = true;
  const c = coolOf(defs[0][1]);
  const prH = c.hot.Q / c.coolKW;   // (H1f: the rated drop carried down the square law to the hot climb's air)
  ok(c.hot.net && c.hot.net.dpSrc === 'law' && prH > 0.5 && prH <= 1 && Math.abs(c.hot.net.dpNeed - a65.dp * prH * prH) < 1e-6,
     'the Cub\'s network runs on its A-65\'s own drop, carried to the hot climb\'s air: ' + Math.round(a65.dp) + ' Pa rated x ' + prH.toFixed(3) + '^2 = ' + (c.hot.net && Math.round(c.hot.net.dpNeed)) + ' Pa (' + (c.hot.net && c.hot.net.dpSrc) + ')');
  // (H1f) THE AIR NEED, anchored on the same chart: an IO-360 in the Cub's cowl (the need is the engine's, not the
  // airframe's), its hot-climb need brought back to rated power, within 10 % of Lycoming's 1.8 lb/s = 0.8165 kg/s
  const io = (nk) => { const keep = K.needAir; if (nk != null) K.needAir = nk;
    const S = Object.assign({}, defs[0][1].spec, { engines: [Object.assign({}, defs[0][1].spec.engines[0], { type: 'io360_mccauley' })] }); delete S.pplant;
    try { const x = coolOf(defs[0][1], S); return x.hot && x.hot.Q > 0 ? x.hot.need * x.coolKW / x.hot.Q : null; } finally { K.needAir = keep; } };
  const n0 = io();
  ok(n0 != null && Math.abs(n0 - 0.8165) < 0.08165, 'the IO-360\'s air need at the hot climb, at rated power: ' + (n0 != null ? n0.toFixed(3) : '-') + ' kg/s, within 10 % of Lycoming\'s 1.8 lb/s = 0.8165 kg/s (IOM Fig. C-4, 100 F, 180 bhp, 500 F CHT)');
  const n1 = io(1);
  ok(n1 != null && !(Math.abs(n1 - 0.8165) < 0.08165) && Math.abs(io() - n0) < 1e-12, 'NEG: without the anchor (needAir 1) the need would be ' + (n1 != null ? n1.toFixed(3) : '-') + ' kg/s - the chart row catches it (restored)');
}

console.log('SIDES (H1d: where an opening sits decides which side of the fins it feeds)');
{
  const net = (cooling, uz, extra) => {
    const spec = { cowl: { len: 0.7, halfW: 0.35, top: 0.3, bot: 0.3 }, cooling: Object.assign({}, cooling, extra ? { openings: extra } : {}) };
    const N = C.genHeatOpenings(spec, { k: 0 }), rho = 1.13, kCore = 2 * rho * 1370 / (0.6 * 0.6);
    const F = C.genHeatField({ V: 33, rho, T: 1400, R: 0.9, zd: N.L + K.gap, uz });
    const open = N.list.map(B => ({ A: B.A, n: B.n, Cd: K.Cd, rho, p: C.genHeatOpenP(B, F(B.pos[2], B.r), uz, K, N.L), side: C.genHeatSide(B, uz, N.L) }));
    const S = C.genHeatSolve({ open, kCore, rhoCore: rho });
    const by = w => N.list.map((B, i) => B.what === w ? S.side[i] : null).filter(x => x != null);
    return { S, by, open };
  };
  const T = { face: 0.05, ring: 0.02, band: 0.004, gills: 0.006, scoop: 0.01 };
  const a = net(T, -1), b = net(T, -1, [{ what: 'extraOut', A: 0.25, n: 1, pos: [0, -0.3, 0], normal: [0, 0, -1] }]);
  const keep = ['face', 'scoop', 'ring', 'band', 'gills'].every(w => a.by(w).join() === b.by(w).join());
  ok(b.S.m > a.S.m && keep && b.by('extraOut')[0] === -1, 'a tractor + a 0.25 m2 outlet at its firewall end: the flow ' + a.S.m.toFixed(3) + ' -> ' + b.S.m.toFixed(3) +
     ' kg/s, every other opening on the side it was (table 4\'s C172 search: the pressure mean turned them round)');
  const c = net(T, -1, [{ what: 'cutout', A: 0.0096, n: 2, pos: [0.3986, 0.0323, 0.2010], normal: [0.967, -0.111, 0.230] }]);
  ok(c.S.m > a.S.m && c.by('cutout')[0] === -1, 'Garage\'s cut-out pair (ws522-1\'s headless figures) drains the fins and adds flow: ' + a.S.m.toFixed(3) + ' -> ' + c.S.m.toFixed(3));
  const p = net(T, 1);
  ok(p.by('ring')[0] === 1 && p.by('band')[0] === 1 && p.by('face')[0] === -1 && p.S.m > 0, 'a pusher\'s turned cowl: the ring and the band feed the fins, the face round the spinner drains them (' + p.S.m.toFixed(3) + ' kg/s)');
  // GILLS (H1e, the user 23 Dec: "Be generous with the gills. Do not require that they face any direction for extracting,
  // and consider the whole plate area as an extraction surface")
  ok(p.by('gills')[0] === -1 && a.by('gills')[0] === -1, 'GILLS: a gill plate drains the fins on a tractor AND on a pusher (always the outlet side)');
  const G = (normal, uz) => C.genHeatOpenP({ pos: [0.3, 0, 0.07], normal, gill: true }, { p: -50, q: 600 }, uz, K, 0.7);
  const faces = [[0, 0, 1], [0, 0, -1], [1, 0, 0], [0.5, 0, -0.87], [0, -1, 0]];
  ok(faces.every(n => G(n, -1) === G(faces[0], -1) && G(n, 1) === G(faces[0], -1)), 'GILLS: a gill plate\'s pressure is the same whichever way it faces, on either mounting (' + G(faces[0], -1).toFixed(0) + ' Pa)');
  const plate = net(Object.assign({}, T, { gillsPlate: 0.06 }), -1), slots = net(T, -1);
  ok(plate.S.m > slots.S.m && C.genHeatOpenings({ cowl: { len: 0.7 }, cooling: { gills: 0.006, gillsPlate: 0.06 } }, { k: 0 }).list.find(B => B.what === 'gills').A === 0.06,
     'GILLS: the plate\'s whole area (0.06 m2) is what the network reads, not the slots (0.006): the flow ' + slots.S.m.toFixed(3) + ' -> ' + plate.S.m.toFixed(3));
  let seed = 11, bad = 0;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let t = 0; t < 40; t++) {
    const open = [];
    for (let i = 0; i < 2 + Math.floor(rnd() * 3); i++) open.push({ A: 0.005 + 0.05 * rnd(), n: 1, Cd: K.Cd, p: 200 + 900 * rnd(), rho: 1.1, side: 1 });
    for (let i = 0; i < 1 + Math.floor(rnd() * 3); i++) open.push({ A: 0.005 + 0.05 * rnd(), n: 1, Cd: K.Cd, p: -400 + 500 * rnd(), rho: 1.1, side: -1 });
    const k = 50 + 5000 * rnd(), s0 = C.genHeatSolve({ open, kCore: k, rhoCore: 1.1 });
    const s1 = C.genHeatSolve({ open: open.concat([{ A: 0.002 + 0.1 * rnd(), n: 1, Cd: K.Cd, p: s0.pOut - 300 * rnd(), rho: 1.1, side: -1 }]), kCore: k, rhoCore: 1.1 });
    if (!(s1.m >= s0.m - 1e-12)) bad++;
  }
  ok(bad === 0, 'forty seeded networks: an outlet added at or below the drain\'s pressure never lowers the flow (' + bad + ' did)');
}

console.log('ADVISORY (heatAdvice on, heatNet off: shown, never deciding)');
{
  const wasA = R.heatAdvice; R.heatNet = false;
  const strip = o => JSON.parse(JSON.stringify(o, (k, v) => k === 'advice' ? undefined : v));
  const bare = sp => { const c = JSON.parse(JSON.stringify(sp)); if (c.cooling) { delete c.cooling.ring; delete c.cooling.band;
    if (Array.isArray(c.cooling.units)) c.cooling.units.forEach(u => { delete u.ring; delete u.band; }); } return c; };
  const at = { air: C.ATMOS_ISA, h: 300, pFrac: 0.75, Veas: 40, ground: false };
  const look = (d, sp) => { const D = Object.assign({}, d, { spec: sp });
    return { rows: C.genCoolRows(D), sum: C.genCoolSummary(D), cool: coolOf(d, sp), oil: C.genCoolOilC(sp, at) }; };
  for (const [n, d] of defs) {
    R.heatAdvice = false; const A = look(d, bare(d.spec));       // the advisory off, the ring and band never measured
    R.heatAdvice = true;  const B = look(d, d.spec);              // the advisory on, the join's ring and band in the spec
    const same = JSON.stringify(strip(B)) === JSON.stringify(strip(A));
    const lv = r => r.id + ' ' + r.level + ' ' + r.value;
    ok(same, n + ': no certificate moves - cooling rows (' + A.rows.map(lv).join(', ') + '), plaque, margins, drag ' + r3(A.cool.cdA) +
       ' and the needle are the advisory-off answer' + (same ? '' : ' (DIFFERS: rows ' + B.rows.map(lv).join(', ') + ')'));
    const adv = B.cool.advice, row = B.rows.find(r => r.id === 'cool.climb');
    R.heatNet = true; const N = coolOf(d); R.heatNet = false;
    ok(adv && row && JSON.stringify(row.advice) === JSON.stringify(adv) && Math.abs(adv.margin - Math.round(N.hot.margin * 100) / 100) < 1e-9 && adv.limit === N.hot.limit && typeof adv.hint === 'string' && !A.cool.advice,
       n + ': the advice is the network\'s own verdict, on the climb row - ' + (adv ? adv.margin + ' ' + adv.level + ' (' + adv.limit + ')' + (adv.hint ? ': ' + adv.hint : '') : '(none)'));
    ok(!B.oil || !('advice' in B.oil), n + ': the cockpit\'s needle solves no advice (bench only)');
    // NEGATIVE-VERIFIED: WHY BY VALUE - genCoolRows solves its own copy of the answer, so the row's advice is never the same
    // object as the answer's (heat-impact-5's four reds were that identity test). THE MUTANTS: an advice off by 0.01, and a
    // cooling row whose level moved, must both be seen
    const mAdv = Object.assign({}, row && row.advice, { margin: ((row && row.advice && row.advice.margin) || 0) + 0.01 });
    ok(JSON.stringify(mAdv) !== JSON.stringify(adv), n + ': NEG: an advice 0.01 off is told apart by value');
    const mB = JSON.parse(JSON.stringify(B)); if (mB.rows[0]) mB.rows[0].level = mB.rows[0].level === 'fail' ? 'pass' : 'fail';
    ok(JSON.stringify(strip(mB)) !== JSON.stringify(strip(A)), n + ': NEG: a cooling row whose level moved is caught by the no-certificate-moves comparison');
  }
  R.heatAdvice = wasA;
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
