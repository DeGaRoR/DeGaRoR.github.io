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
//   node tools/_wingflex_check.js [--selftest] [--verbose] [--only=<regex>] [--rebase]   -> "GATE WINGFLEX: PASS|FAIL"
// The SELFTEST runs every time after the fleet (--selftest: it alone): the T-RUEX with WS-122's carry-through taken
// out must go red on its band, its linearity and the lint.
// THE TAIL (WINGFLEX-TAIL, 23 Dec 2026, A0's yes): the n g hold must be MOMENT-FREE (the lift's centre over the CG), and
// the wing's two spars can only place it between them - the front / rear split CLAMPS when the CG stands outside them,
// and the pitching moment left over grew with n, held by nothing but the free-free unspin and the structure: the 2 g point
// read the set-up, not the wing. Measured (planes-wf3b-4): both IO-360 push-pull twin-booms carry their CG ahead of the
// front spar (arch skymaster xCG 1.141 / xF 1.171, arch pushPull 1.063 / 1.127, aF clamped at 1); engrows-1's lighter
// centre engines (155.9 -> 137.4 kg) moved pushPull's linearity 2.42 -> 4.27 (its tip at 1 / 1.5 / 2 / 3 g 2.78 / 4.04 /
// 11.89 / 67.60 cm) with the 1 g bend unchanged, and the skymaster's KNOWN (2.83) was the same blind spot. Now, as an
// aeroplane does, the tailplane (HTL / HTR) takes the rest: its share tS of n M g puts the load's centre over the CG (down
// when the CG is ahead), the wing's share is 1 - tS. A card inside its spars has tS = 0 exactly (bit for bit as before).
// The selftest plants an offset CG (the T-RUEX nose-loaded ahead of its front spar): with the tail it is moment-free and
// linear, without it (measure(def, { tail: false })) it is not.
'use strict';
const path = require('path');
const T = __dirname;
const C = require(path.join(T, 'flight_core.js'));
const LB = require(path.join(T, '_load_build.js'));
require(path.join(T, 'pilot_trace.js')).loadPanel();           // (the editor's layers: designBake reads CAGE2)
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
    if (!(b.k > 0)) continue;                                        // (a member switched off holds nothing)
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

function measure(def, opt) {
  const N = def.nodes, TAIL = !(opt && opt.tail === false);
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
  // MOMENT-FREE: the front / rear spar shares are set so the lift's centre stands over the CG (x), so the n g state
  // is a free equilibrium - an offset lift pitches the aeroplane onto a wheel and the 'flight' is half on the ground
  // (measured: the Jodel read -0.37 % and a linearity of 2.85 with an even split)
  const M = N.reduce((s, n) => s + n.m, 0), xCG = N.reduce((s, n) => s + n.m * n.p[0], 0) / M;
  let sF = 0, sR = 0, xF = 0, xR = 0;
  for (const i of spar) { const w = strip(+Math.abs(N[i].p[2]).toFixed(3)); if (N[i].tag === 'WF') { sF += w; xF += w * N[i].p[0]; } else { sR += w; xR += w * N[i].p[0]; } }
  xF /= sF || 1; xR /= sR || 1;
  const aF = Math.abs(xR - xF) > 1e-6 ? Math.max(0, Math.min(1, (xR - xCG) / (xR - xF))) : 0.5;
  let wSum = 0; const lp = spar.map(i => { const w = strip(+Math.abs(N[i].p[2]).toFixed(3)) * (N[i].tag === 'WF' ? aF / (sF || 1) : (1 - aF) / (sR || 1)); wSum += w; return [i, w]; });
  // THE TAIL (header): the wing's lift centre after the clamp is xW; when it is not over the CG the tailplane's stations
  // take the share tS that brings the load's centre there (xT - xW > 5 cm: a tail behind the wing; none -> as before)
  const tl = N.map((n, i) => (n.tag === 'HTL' || n.tag === 'HTR') ? i : -1).filter(i => i >= 0);
  const xW = aF * xF + (1 - aF) * xR, xT = tl.length ? tl.reduce((s, i) => s + N[i].p[0], 0) / tl.length : xW;
  let tS = 0;
  if (TAIL && tl.length && Math.abs(xCG - xW) > 1e-6 && Math.abs(xT - xW) > 0.05) {
    tS = (xCG - xW) / (xT - xW);
    for (const e of lp) e[1] = e[1] / wSum * (1 - tS);
    for (const i of tl) lp.push([i, tS / tl.length]);
    wSum = lp.reduce((s, e) => s + e[1], 0);
  }
  const xLift = lp.reduce((s, e) => s + e[1] * N[e[0]].p[0], 0) / wSum;
  // TWO SIMS. PARKED: on its wheels on the flat plane. FLOWN: the same aeroplane let go in the air (no ground under
  // it), so the n g state starts from rest with no gear spring to kick it into a tumble: an aeroplane lifted off its
  // wheels in one sim pitched 40-65 deg (the springs' release) and world-vertical lift then bent the wing at an angle
  // (every low wing read NEGATIVE). The lift and the extra n - 1 of weight act along the BODY's up; gravity is the world's
  const mk = drop => { const s2 = C.makeSim(def, null); s2.reset(drop); if (s2.trueBox) s2.trueBox(); return s2; };
  let sim = mk(0);
  const tip = () => { const [, yB] = sim.axes(), P = sim.p, c = [0, 0, 0];
    for (const i of cab) for (let k = 0; k < 3; k++) c[k] += P[i * 3 + k] / cab.length;
    let u = 0; for (const t of [tipF, tipR]) u += 0.5 * ((P[t * 3] - c[0]) * yB[0] + (P[t * 3 + 1] - c[1]) * yB[1] + (P[t * 3 + 2] - c[2]) * yB[2]);
    return u; };
  const load = n => { const [, yB] = sim.axes();
    for (const [i, w] of lp) { const f = n * M * g * (w / wSum) * dt; sim.impulse(i, f * yB[0], f * yB[1], f * yB[2]); }
    if (n !== 1) for (let i = 0; i < N.length; i++) { const f = -(n - 1) * N[i].m * g * dt; sim.impulse(i, f * yB[0], f * yB[1], f * yB[2]); } };
  const jig = tip();
  for (let s = 0; s < 240; s++) sim.step(dt);
  const park = tip();
  sim = mk(40);
  // ...AND NO RIGID-BODY MOTION AT ALL: after every step the velocity field loses its rigid part (the CG's velocity and
  // the spin the angular momentum implies), the free-free static of a structures lab - only the deformation is left
  // (measured: let go in the air the T-RUEX still started to tumble under 2 g, its linearity reading 17.6)
  const V = sim.v, Pp = sim.p, mN = N.map(n => n.m);
  const unspin = () => {
    let mt = 0; const xc = [0, 0, 0], vc = [0, 0, 0];
    for (let i = 0; i < N.length; i++) for (let k = 0; k < 3; k++) { xc[k] += mN[i] * Pp[i * 3 + k]; vc[k] += mN[i] * V[i * 3 + k]; }
    for (let i = 0; i < N.length; i++) mt += mN[i];
    for (let k = 0; k < 3; k++) { xc[k] /= mt; vc[k] /= mt; }
    const L = [0, 0, 0], I = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (let i = 0; i < N.length; i++) {
      const r = [Pp[i * 3] - xc[0], Pp[i * 3 + 1] - xc[1], Pp[i * 3 + 2] - xc[2]], u = [V[i * 3] - vc[0], V[i * 3 + 1] - vc[1], V[i * 3 + 2] - vc[2]], mi = mN[i];
      L[0] += mi * (r[1] * u[2] - r[2] * u[1]); L[1] += mi * (r[2] * u[0] - r[0] * u[2]); L[2] += mi * (r[0] * u[1] - r[1] * u[0]);
      const rr = r[0] * r[0] + r[1] * r[1] + r[2] * r[2];
      for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) I[a][b] += mi * ((a === b ? rr : 0) - r[a] * r[b]);
    }
    const det = I[0][0] * (I[1][1] * I[2][2] - I[1][2] * I[2][1]) - I[0][1] * (I[1][0] * I[2][2] - I[1][2] * I[2][0]) + I[0][2] * (I[1][0] * I[2][1] - I[1][1] * I[2][0]);
    const inv = [[I[1][1] * I[2][2] - I[1][2] * I[2][1], I[0][2] * I[2][1] - I[0][1] * I[2][2], I[0][1] * I[1][2] - I[0][2] * I[1][1]],
                 [I[1][2] * I[2][0] - I[1][0] * I[2][2], I[0][0] * I[2][2] - I[0][2] * I[2][0], I[0][2] * I[1][0] - I[0][0] * I[1][2]],
                 [I[1][0] * I[2][1] - I[1][1] * I[2][0], I[0][1] * I[2][0] - I[0][0] * I[2][1], I[0][0] * I[1][1] - I[0][1] * I[1][0]]].map(r => r.map(x => x / det));
    const w = [0, 1, 2].map(a => inv[a][0] * L[0] + inv[a][1] * L[1] + inv[a][2] * L[2]);
    for (let i = 0; i < N.length; i++) {
      const r = [Pp[i * 3] - xc[0], Pp[i * 3 + 1] - xc[1], Pp[i * 3 + 2] - xc[2]];
      V[i * 3] -= vc[0] + w[1] * r[2] - w[2] * r[1]; V[i * 3 + 1] -= vc[1] + w[2] * r[0] - w[0] * r[2]; V[i * 3 + 2] -= vc[2] + w[0] * r[1] - w[1] * r[0];
    }
  };
  // SETTLED = the tip held still over the last second of each hold (its spread within max(3 mm, 5 % of the bend))
  let spread = 0, worst = 0;
  const hold = n => { for (let s = 0; s < 480; s++) { load(n); sim.step(dt); unspin(); }
    let a = 0, lo = Infinity, hi = -Infinity;
    for (let s = 0; s < 60; s++) { load(n); sim.step(dt); unspin(); const t = tip(); a += t / 60; lo = Math.min(lo, t); hi = Math.max(hi, t); }
    spread = Math.max(spread, hi - lo); return a; };
  const g1 = hold(1), g2 = hold(2);
  // THE 3 G READING (--verbose only, WINGFLEX-TAIL: A0 Assist asked for pushPull's strength at 3 g): one more hold after
  // the 2 g one, its tip and the members the solver yielded / broke by then; it changes no figure the gate judges (the
  // settle spread is put back)
  const D2 = sim.damage ? sim.damage() : null, dmg2 = D2 ? { yields: D2.yields, breaks: D2.breaks } : null;
  const bad2 = !!(sim.stats && sim.stats().bad);   // (read before the 3 g hold: the verdict is the 2 g state's)
  let g3 = null, dmg3 = null, smax3 = null;
  if (VERBOSE) { const sp0 = spread; g3 = hold(3); spread = sp0;
    const D3 = sim.damage ? sim.damage() : null; dmg3 = D3 ? { yields: D3.yields, breaks: D3.breaks } : null; smax3 = sim.stats ? sim.stats().smax : null; }
  worst = Math.max(0.003, 0.05 * Math.abs(g2 - park));
  const semi = N[tipF].p[2];
  const bad = bad2 || !(spread <= worst);
  return { semi, M, jig, park, g1, g2, bad, droop: 100 * (park - jig) / semi, one: 100 * (g1 - park) / semi,
           cm1: 100 * (g1 - park), lin: (g2 - park) / (g1 - park), spread, tS, xCG, xLift, off: Math.abs(xLift - xCG), dmg2, g3, dmg3, smax3 };
}

function judge(name, spec, def) {
  const kind = construction(spec), band = BAND[kind];
  const m = measure(def);
  if (!m) { console.log(`  ${name}: no wing tip / cabin to measure - skipped`); return null; }
  const fin = [m.droop, m.one, m.lin].every(Number.isFinite) && !m.bad;
  console.log(`  ${name.padEnd(30)} ${kind.padEnd(10)} semi ${m.semi.toFixed(2)} m | park-jig ${(m.droop).toFixed(2)} % | ` +
    `1 g-park ${m.cm1.toFixed(1)} cm = ${m.one.toFixed(2)} % (band <= ${band}) | linearity ${m.lin.toFixed(2)}` +
    (m.tS ? ` | tail ${(100 * m.tS).toFixed(1)} % of the lift` : '') + (m.off > 0.001 ? ` | NOT moment-free (${(100 * m.off).toFixed(1)} cm, no tailplane)` : ''));
  if (VERBOSE && m.g3 != null) console.log(`    3 g (verbose): tip ${(100 * (m.g3 - m.park)).toFixed(1)} cm over park (2 g ${(100 * (m.g2 - m.park)).toFixed(1)}), ` +
    `yields / breaks at 2 g ${m.dmg2 ? m.dmg2.yields + ' / ' + m.dmg2.breaks : '?'}, at 3 g ${m.dmg3 ? m.dmg3.yields + ' / ' + m.dmg3.breaks : '?'}, max strain ${m.smax3 != null ? m.smax3.toExponential(2) : '?'}`);
  const out = { name, kind, m, fails: [], finds: [] };
  // a finding: { key, v, label }; the ratchet (below) decides red or KNOWN - the lint is never known
  const own = (ok, id, v, label) => { if (!ok) out.finds.push({ key: name + '|' + id, id, v, label: name + ': ' + label }); };
  own(fin, 'settled', m.spread || 0, `finite and settled (the tip's spread over the last second ${((m.spread || 0) * 1000).toFixed(1)} mm)`);
  own(m.one <= band && m.one > -0.05, 'band', m.one, `1 g - park ${m.one.toFixed(2)} % of the semispan within the ${kind} band (<= ${band} %)`);
  own(Math.abs(m.droop) <= band / 2, 'park', Math.abs(m.droop), `parked ${m.droop.toFixed(2)} % off the jig within half the band (${(band / 2).toFixed(2)} %)`);
  own(m.lin >= LIN[0] && m.lin <= LIN[1], 'lin', m.lin, `linear: (2 g - park) / (1 g - park) ${m.lin.toFixed(2)} in [${LIN[0]}, ${LIN[1]}]`);
  // the lint: every lift-strut foot held in three directions
  const WF = def.parts && def.parts.wf;
  for (const sd of ['R', 'L']) {
    const W = WF && WF[sd];
    if (!W || W.strutRoot == null || !(spec.bracing && spec.bracing.type === 'strut')) continue;
    const e = footEig(def, W.strutRoot);
    own(e >= EIG_MIN, 'lint' + sd, e, `the ${sd} strut foot (${def.nodes[W.strutRoot].tag}) held in three directions: eig ${e.toFixed(3)} >= ${EIG_MIN}`);
  }
  out.fails = out.finds.map(f => f.label);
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
  // switched off (k = c = 0), not spliced out: the clusters and the damage groups index the beam list
  let off = 0;
  for (const b of def.beams) if ((sft.has(b.a) || sft.has(b.b)) && Math.sign(N[b.a].p[2]) !== Math.sign(N[b.b].p[2])) { b.k = 0; b.c = 0; off++; }
  console.log(`  ${off} members switched off`);
  const r = judge('T-RUEX, carry-through out', spec, def);
  fails.length = 0;
  const want = ['1 g - park', 'linear', 'held in three directions'];
  const miss = want.filter(w => !r || !r.fails.some(f => f.indexOf(w) >= 0));
  const okCut = off === 3 && miss.length === 0;
  console.log((okCut ? '  ok   ' : '  FAIL ') + 'SELFTEST: the planted defect is red on its band, its linearity and the lint' + (miss.length ? ' (missed: ' + miss.join(', ') + ')' : ''));
  // THE TAIL'S PLANT (WINGFLEX-TAIL): the T-RUEX nose-loaded until its CG stands 15 cm ahead of its front spar (the mass
  // added at its foremost heavy node, the engine). With the tail the hold is moment-free and linear; without it, it is not
  const d2 = C.buildGen(spec), N2 = d2.nodes, M2 = N2.reduce((s, n) => s + n.m, 0), x2 = N2.reduce((s, n) => s + n.m * n.p[0], 0) / M2;
  const wf = N2.filter(n => n.tag === 'WF'), xF2 = wf.reduce((s, n) => s + n.p[0], 0) / (wf.length || 1), xt = xF2 - 0.15;
  let nose = -1; N2.forEach((n, i) => { if (n.m > 10 && (nose < 0 || n.p[0] < N2[nose].p[0])) nose = i; });
  const dm = nose >= 0 && N2[nose].p[0] < xt ? M2 * (x2 - xt) / (xt - N2[nose].p[0]) : 0;
  if (dm > 0) N2[nose].m += dm;
  const withT = dm > 0 ? measure(d2) : null, without = dm > 0 ? measure(d2, { tail: false }) : null;
  const linOk = m => m && Number.isFinite(m.lin) && m.lin >= LIN[0] && m.lin <= LIN[1] && !m.bad;
  const okTail = !!(withT && without && withT.tS < 0 && withT.off < 0.001 && linOk(withT) && without.off > 0.10 && !linOk(without));
  console.log(`  ${okTail ? 'ok  ' : 'FAIL'} SELFTEST: the offset CG (+${dm.toFixed(0)} kg on ${nose >= 0 ? N2[nose].tag : '?'}, xCG ${xt.toFixed(3)} vs front spar ${xF2.toFixed(3)}): ` +
    (withT ? `with the tail (${(100 * withT.tS).toFixed(1)} %) moment-free, linearity ${withT.lin.toFixed(2)}; without it ${(100 * without.off).toFixed(1)} cm off, linearity ${without.lin.toFixed(2)} (must leave [${LIN[0]}, ${LIN[1]}])` : 'not planted'));
  return okCut && okTail;
}

if (SELFTEST) {
  const ok = selftest();
  console.log('GATE WINGFLEX: ' + (ok ? 'PASS' : 'FAIL'));
  process.exitCode = ok ? 0 : 1;
} else {
  console.log('GATE WINGFLEX - the wing tip, parked -> 1 g -> 2 g, against reality\'s band for its construction (static)');
  const seen = [];
  const ONLY = (args.find(a => a.startsWith('--only=')) || '').slice(7);    // (a probe: --only=<regex> on the card names; the gate runs them all)
  for (const c of cards()) {
    if (ONLY && !new RegExp(ONLY).test(c.name)) continue;
    let spec;
    try { spec = c.load(); } catch (e) { check(false, c.name + ': loads (' + String(e.message).split('\n')[0] + ')'); continue; }
    const def = C.buildGen(spec);
    const r = judge(c.name, spec, def);
    if (r) seen.push(r);
  }
  // DETERMINISM: the first validated card twice, to the bit
  const sp = LB.loadValidated('metal').spec, a = measure(C.buildGen(sp)), b = measure(C.buildGen(sp));
  check(a && b && a.g1 === b.g1 && a.g2 === b.g2 && a.park === b.park, 'deterministic: the metal Cessna twice, to the bit');
  // THE RATCHET (GATE CLIP's idiom, WS-122): the first fleet run found wings outside reality's band that are not this
  // chantier's - the Super Petrel, the motor glider, the Archaeopteryx (parked on its wingtip skid), the twins and the
  // trimotors... Each is written down (tools/fixtures/wingflex_baseline.json: card|check -> value) and printed KNOWN
  // every run - the debt in plain sight, never moved to fit; a run is red for a finding that is NEW or WORSE (a band or
  // park figure 5 % past its line, a linearity 0.05 further from 2), and for ANY strut foot not held in three
  // directions (the lint is never known). --rebase rewrites the file (only on purpose: a fix clears its line, which
  // the run prints as CLEARED)
  const BASE_FILE = path.join(T, 'fixtures', 'wingflex_baseline.json');
  let base = {}; try { base = JSON.parse(require('fs').readFileSync(BASE_FILE, 'utf8')); } catch (e) {}
  const finds = [].concat(...seen.map(r => r.finds));
  const worse = (f, b0) => f.id === 'lin' ? Math.abs(f.v - 2) > Math.abs(b0 - 2) + 0.05
    : f.id === 'settled' ? f.v > b0 * 1.5 + 0.002 : f.v > b0 * 1.05 + 0.02;
  let nKnown = 0;
  for (const f of finds) {
    const b0 = base[f.key];
    const known = !/^lint/.test(f.id) && b0 != null && !worse(f, b0);
    if (known) { nKnown++; console.log('  KNOWN ' + f.label + '  [baseline ' + (+b0).toFixed(3) + ']'); }
    else check(false, f.label + (b0 != null ? '  [WORSE than the baseline ' + (+b0).toFixed(3) + ']' : '  [NEW]'));
  }
  if (!ONLY) { const seenK = new Set(finds.map(f => f.key)); const cleared = Object.keys(base).filter(k => !seenK.has(k));
    if (cleared.length) console.log('  CLEARED since the baseline (' + cleared.length + '): ' + cleared.join('; ') + ' - run --rebase to drop them'); }
  if (args.includes('--rebase') && !ONLY) {
    const outB = {}; for (const f of finds) if (!/^lint/.test(f.id)) outB[f.key] = +f.v.toFixed(4);
    require('fs').writeFileSync(BASE_FILE, JSON.stringify(outB, null, 1) + String.fromCharCode(10));
    console.log('  baseline rewritten: ' + Object.keys(outB).length + ' lines');
  }
  console.log(`  ${seen.length} wings measured, ${finds.length} findings: ${nKnown} known, ${fails.length} red`);
  const red = fails.slice();
  // ...and the instrument still sees the defect it was built for (the planted T-RUEX, every run)
  const okSelf = selftest();
  if (!okSelf) red.push('SELFTEST');
  for (const f of red) console.log('  RED ' + f);
  console.log('GATE WINGFLEX: ' + (red.length ? 'FAIL (' + red.length + ')' : 'PASS'));
  process.exitCode = red.length ? 1 : 0;
}
