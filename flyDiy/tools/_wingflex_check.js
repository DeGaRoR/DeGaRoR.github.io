#!/usr/bin/env node
// GATE WINGFLEX (WS-122, 30 Nov 2026) - HOW FAR A WING BENDS, against what a wing of that construction bends.
// The user, flying the T-RUEX (builds/cessna172r_2026-11-08.json) for the first time: "The bending of its wing really
// does not work, it's far too much, it looks silly. the wingtips move like 30 cm between in flight and at rest."
// Measured: 32 cm under the jig parked and 93 cm up from there at 1 g - its A-post strut feet (61_gen_frame,
// bracing.strutFoot) were tied in the side wall only, so the strut's outboard pull had nowhere to go. GATE GEN's rank
// test passed it (the strut fan closes the rank), GATE FLEX and LOAD do not load a card file; nothing measured a
// card's wing. This does, statically - no world, no aerodynamics, no pilot, ~1 s a card:
//   PARK   the aeroplane settles on its wheels on the flat plane (4 s) - the tip against the jig
//   1 G    lift M g on the spar stations (WF / WR, every plane, by strip width along the span): the aeroplane floats in
//          a 1 g equilibrium, the wheels unloaded - the tip against PARK, as the user sees it
//   2 G    2 M g of lift and one more M g of weight on every node (net zero): the tip against 1 G
// The tip is the mean of the outermost WF / WR (+z), the reference the cabin's S1 / S2 ring nodes' centroid, along the
// body's up. The static instrument reads the flown one (tools/pilot_trace's DOWNWIND hold, WS-122 notes): the
// C172-alike 4.0 cm static / 3.9 flown, the T-RUEX 93 / 90.
// THE BANDS ARE REALITY'S, BY CONSTRUCTION, written before the fleet was measured (GATE FLEX's REALITY column:
// handbook / static-test class figures) - a band is never moved to fit a plane (the user's rule):
//   braced  (a lift strut, wires, interplane struts)  1 g - park <= 1.0 % of the semispan   (real 0.3-1 %/g)
//   cantilever                                        1 g - park <= 2.0 %                    (GA cantilever ~1-2)
//   sailplane (role glider, or aspect ratio >= 16)    1 g - park <= 6.0 %                    (glass 4-6 %/g)
//   every wing: |park - jig| <= half its band (the wing's own weight on its wheels), and LINEAR: (2 g - park) /
//   (1 g - park) in [1.6, 2.3] (a linear structure reads 1 + M / (M + wing mass) ~ 1.7-1.95; the T-RUEX read 1.20:
//   a load path that stiffens as it goes is one that started near a mechanism - GATE FLEX's doubling ratio's idea)
// THE LINT: every lift-strut foot (def.parts.wf.*.strutRoot) is held in three directions by its members other than
// the strut's own - the smallest eigenvalue of sum(d d^T) over their unit directions >= 0.10 (the T-RUEX's side-wall
// ties read ~0.001: two along the longeron, one up the frame, none across).
//   node tools/_wingflex_check.js [--selftest] [--verbose]   -> "GATE WINGFLEX: PASS|FAIL"
// The SELFTEST runs every time after the fleet (--selftest: it alone): the T-RUEX with WS-122's carry-through taken
// out must go red on its band, its linearity and the lint.
'use strict';
const path = require('path');
const T = __dirname;
const C = require(path.join(T, 'flight_core.js'));
const LB = require(path.join(T, '_load_build.js'));
const D = require(path.join(T, '_cage_design.js'));
const args = process.argv.slice(2), SELFTEST = args.includes('--selftest'), VERBOSE = args.includes('--verbose');
const fails = [];
const check = (ok, label) => { if (!ok || VERBOSE) console.log((ok ? '  ok   ' : '  FAIL ') + label); if (!ok) fails.push(label); };
const dt = 1 / 60, g = 9.81;

const BAND = { braced: 1.0, cantilever: 2.0, sailplane: 6.0 };
const LIN = [1.6, 2.3], EIG_MIN = 0.10;

function construction(spec) {
  const w = (spec.wings && spec.wings[0]) || spec.wing || {};
  const br = spec.bracing || {};
  const AR = w.span && w.chord ? w.span / (w.chord * (1 + (w.taper == null ? 1 : w.taper)) / 2) : 0;
  if ((spec.meta && spec.meta.role === 'glider') || spec.role === 'glider' || AR >= 16) return 'sailplane';
  if ((spec.wings && spec.wings.length > 1) || br.type === 'strut' || br.type === 'wire' || br.type === 'wires' ||
      (br.interplane && br.interplane !== 'none')) return 'braced';
  return 'cantilever';
}

// the strut foot's restraint: the smallest eigenvalue of sum(d d^T) over its non-strut members' unit directions
function footEig(def, foot) {
  const N = def.nodes, M = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (const b of def.beams) {
    if (b.a !== foot && b.b !== foot) continue;
    const o = b.a === foot ? b.b : b.a;
    if (/^W/.test(N[o].tag || '')) continue;                       // the strut's own members, to the wing
    const d = [0, 1, 2].map(k => N[o].p[k] - N[foot].p[k]), L = Math.hypot(d[0], d[1], d[2]) || 1;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) M[i][j] += d[i] * d[j] / (L * L);
  }
  // Jacobi sweeps on the symmetric 3x3
  const A = M.map(r => r.slice());
  for (let it = 0; it < 30; it++) for (const [p, q] of [[0, 1], [0, 2], [1, 2]]) {
    if (Math.abs(A[p][q]) < 1e-14) continue;
    const th = 0.5 * Math.atan2(2 * A[p][q], A[q][q] - A[p][p]), c = Math.cos(th), s = Math.sin(th);
    for (let k = 0; k < 3; k++) { const x = A[k][p], y = A[k][q]; A[k][p] = c * x - s * y; A[k][q] = s * x + c * y; }
    for (let k = 0; k < 3; k++) { const x = A[p][k], y = A[q][k]; A[p][k] = c * x - s * y; A[q][k] = s * x + c * y; }
  }
  return Math.min(A[0][0], A[1][1], A[2][2]);
}

function measure(def) {
  const N = def.nodes;
  let tipF = -1, tipR = -1;
  N.forEach((n, i) => { if ((n.plane || 0) !== 0 || n.p[2] <= 0) return;
    if (n.tag === 'WF' && (tipF < 0 || n.p[2] > N[tipF].p[2])) tipF = i;
    if (n.tag === 'WR' && (tipR < 0 || n.p[2] > N[tipR].p[2])) tipR = i; });
  if (tipF < 0 || tipR < 0) return null;
  let cab = N.map((n, i) => /^S[12][TB][LR]$/.test(n.tag) ? i : -1).filter(i => i >= 0);
  if (cab.length < 4) cab = N.map((n, i) => /^S\d+[TB][LR]$/.test(n.tag) ? i : -1).filter(i => i >= 0);
  if (!cab.length) return null;
  const spar = N.map((n, i) => (n.tag === 'WF' || n.tag === 'WR') ? i : -1).filter(i => i >= 0);
  const zs = [...new Set(spar.map(i => +Math.abs(N[i].p[2]).toFixed(3)))].sort((a, b) => a - b);
  const strip = z => { const k = zs.indexOf(z); return (k > 0 ? (z - zs[k - 1]) / 2 : z) + (k < zs.length - 1 ? (zs[k + 1] - z) / 2 : 0.15); };
  let wSum = 0; const lp = spar.map(i => { const w = strip(+Math.abs(N[i].p[2]).toFixed(3)); wSum += w; return [i, w]; });
  const M = N.reduce((s, n) => s + n.m, 0);
  const sim = C.makeSim(def, null); sim.reset(0); if (sim.trueBox) sim.trueBox();
  const tip = () => { const [, yB] = sim.axes(), P = sim.p, c = [0, 0, 0];
    for (const i of cab) for (let k = 0; k < 3; k++) c[k] += P[i * 3 + k] / cab.length;
    let u = 0; for (const t of [tipF, tipR]) u += 0.5 * ((P[t * 3] - c[0]) * yB[0] + (P[t * 3 + 1] - c[1]) * yB[1] + (P[t * 3 + 2] - c[2]) * yB[2]);
    return u; };
  const load = n => { for (const [i, w] of lp) sim.impulse(i, 0, n * M * g * (w / wSum) * dt, 0);
    if (n !== 1) for (let i = 0; i < N.length; i++) sim.impulse(i, 0, -(n - 1) * N[i].m * g * dt, 0); };
  const jig = tip();
  for (let s = 0; s < 240; s++) sim.step(dt);
  const park = tip();
  const hold = n => { for (let s = 0; s < 480; s++) { load(n); sim.step(dt); } let a = 0; for (let s = 0; s < 60; s++) { load(n); sim.step(dt); a += tip() / 60; } return a; };
  const g1 = hold(1), g2 = hold(2);
  const semi = N[tipF].p[2];
  const bad = sim.stats && sim.stats().bad;
  return { semi, M, jig, park, g1, g2, bad, droop: 100 * (park - jig) / semi, one: 100 * (g1 - park) / semi,
           cm1: 100 * (g1 - park), lin: (g2 - park) / (g1 - park) };
}

function judge(name, spec, def) {
  const kind = construction(spec), band = BAND[kind];
  const m = measure(def);
  if (!m) { console.log(`  ${name}: no wing tip / cabin to measure - skipped`); return null; }
  const fin = [m.droop, m.one, m.lin].every(Number.isFinite) && !m.bad;
  console.log(`  ${name.padEnd(30)} ${kind.padEnd(10)} semi ${m.semi.toFixed(2)} m | park-jig ${(m.droop).toFixed(2)} % | ` +
    `1 g-park ${m.cm1.toFixed(1)} cm = ${m.one.toFixed(2)} % (band <= ${band}) | linearity ${m.lin.toFixed(2)}`);
  const out = { name, kind, m, fails: [] };
  const own = (ok, label) => { check(ok, name + ': ' + label); if (!ok) out.fails.push(label); };
  own(fin, 'finite and settled');
  own(m.one <= band && m.one > -0.05, `1 g - park ${m.one.toFixed(2)} % of the semispan within the ${kind} band (<= ${band} %)`);
  own(Math.abs(m.droop) <= band / 2, `parked ${m.droop.toFixed(2)} % off the jig within half the band (${(band / 2).toFixed(2)} %)`);
  own(m.lin >= LIN[0] && m.lin <= LIN[1], `linear: (2 g - park) / (1 g - park) ${m.lin.toFixed(2)} in [${LIN[0]}, ${LIN[1]}]`);
  // the lint: every lift-strut foot held in three directions
  const WF = def.parts && def.parts.wf;
  for (const sd of ['R', 'L']) {
    const W = WF && WF[sd];
    if (!W || W.strutRoot == null || !(spec.bracing && spec.bracing.type === 'strut')) continue;
    const e = footEig(def, W.strutRoot);
    own(e >= EIG_MIN, `the ${sd} strut foot (${def.nodes[W.strutRoot].tag}) held in three directions: eig ${e.toFixed(3)} >= ${EIG_MIN}`);
  }
  return out;
}

function cards() {
  const list = [];
  for (const k of Object.keys(LB.VALIDATED)) list.push({ name: LB.VALIDATED[k].label, load: () => LB.loadValidated(k).spec });
  for (const a of D.ARCHETYPES) { if (D.archInactive(a)) continue; list.push({ name: 'arch ' + a.key, load: () => D.designBake(a.sel, a.over) }); }
  list.push({ name: 'stock', load: () => JSON.parse(JSON.stringify(C.GEN_DEFAULT)) });
  return list;
}

function selftest() {
  // THE DEFECT, PLANTED: the T-RUEX with the carry-through (the SFT cross tube and the floor diagonals) taken out
  console.log('GATE WINGFLEX --selftest: the T-RUEX without its strut feet\'s carry-through');
  const spec = LB.loadValidated('metal').spec, def = C.buildGen(spec), N = def.nodes;
  const sft = new Set(N.map((n, i) => /^SFT[LR]$/.test(n.tag) ? i : -1).filter(i => i >= 0));
  const before = def.beams.length;
  def.beams = def.beams.filter(b => !((sft.has(b.a) || sft.has(b.b)) && Math.sign(N[b.a].p[2]) !== Math.sign(N[b.b].p[2]) ||
    (sft.has(b.a) && sft.has(b.b))));
  console.log(`  ${before - def.beams.length} members taken out`);
  const r = judge('T-RUEX, carry-through out', spec, def);
  fails.length = 0;
  const want = ['1 g - park', 'linear', 'held in three directions'];
  const miss = want.filter(w => !r || !r.fails.some(f => f.indexOf(w) >= 0));
  const okSelf = before - def.beams.length === 3 && miss.length === 0;
  console.log((okSelf ? '  ok   ' : '  FAIL ') + 'SELFTEST: the planted defect is red on its band, its linearity and the lint' + (miss.length ? ' (missed: ' + miss.join(', ') + ')' : ''));
  return okSelf;
}

if (SELFTEST) {
  const ok = selftest();
  console.log('GATE WINGFLEX: ' + (ok ? 'PASS' : 'FAIL'));
  process.exitCode = ok ? 0 : 1;
} else {
  console.log('GATE WINGFLEX - the wing tip, parked -> 1 g -> 2 g, against reality\'s band for its construction (static)');
  const seen = [];
  for (const c of cards()) {
    let spec;
    try { spec = c.load(); } catch (e) { check(false, c.name + ': loads (' + String(e.message).split('\n')[0] + ')'); continue; }
    const def = C.buildGen(spec);
    const r = judge(c.name, spec, def);
    if (r) seen.push(r);
  }
  // DETERMINISM: the first validated card twice, to the bit
  const sp = LB.loadValidated('metal').spec, a = measure(C.buildGen(sp)), b = measure(C.buildGen(sp));
  check(a && b && a.g1 === b.g1 && a.g2 === b.g2 && a.park === b.park, 'deterministic: the metal Cessna twice, to the bit');
  console.log(`  ${seen.length} wings measured, ${fails.length} red`);
  const red = fails.slice();
  // ...and the instrument still sees the defect it was built for (the planted T-RUEX, every run)
  const okSelf = selftest();
  if (!okSelf) red.push('SELFTEST');
  for (const f of red) console.log('  RED ' + f);
  console.log('GATE WINGFLEX: ' + (red.length ? 'FAIL (' + red.length + ')' : 'PASS'));
  process.exitCode = red.length ? 1 : 0;
}
