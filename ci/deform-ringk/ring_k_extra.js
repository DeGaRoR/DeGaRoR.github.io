// ring_k_extra.js - deform-ringk's checks around ring_k.js (same set-up): the ringing's frequency and envelope (arch_ring.js's spectrum/decay), b.c
// before/after a k change, and whether a k written after makeSim reaches the solver (positions, not axialF, which reads b.k itself)
'use strict';
const L = require('./arch_lib.js'), C = L.C, AR = require('../deform-archmodes/arch_ring.js');
const VARS = ['base', 'wash0', 'fit4', 'fit10', 'tail4'], f = AR.f;
const def = L.newDef();
const tc = L.trimCapture(def, { V: 17.8, h: 600, motor: false, Tcap: 30, Tavg: 6 }); let sim = tc.sim;
const S0 = sim.snap(); if (!S0) throw new Error('snap refused');
const kc0 = sim.beams.map(b => [b.k, b.c]), W0 = def.strips.map(s => s.wash);
function setVar(V) { let nk = 0;
  if (V === 'fit4') for (const bi of [535, 536, 581, 582]) { sim.beams[bi].k *= 4; nk++; }
  if (V === 'fit10') for (const bi of [535, 536, 581, 582]) { sim.beams[bi].k *= 10; nk++; }
  if (V === 'tail4') sim.beams.forEach((b, i) => { if (def.beams[i].cls === 'tail') { b.k *= 4; nk++; } });
  if (V === 'wash0') def.strips.forEach(st => { if (st.kind === 'stab') { st.wash = 0; nk++; } });
  return nk; }
function fresh() { sim = C.makeSim(def, L.W); sim.reset(0); if (!sim.unsnap(S0)) throw new Error('unsnap refused'); sim.ctl.de = tc.ctl.de; sim.ctl.da = tc.ctl.da; sim.ctl.dr = tc.ctl.dr; sim.ctl.thr = 0;
  def.strips.forEach((s, i) => { s.wash = W0[i]; }); }
// (1) does k reach the solver? motor OFF, 30 frames from the trim, base vs fit10: node positions and the fittings' L - L0
const p30 = V => { fresh(); setVar(V); for (let i = 0; i < 30; i++) sim.step(1 / 60); const p = Float64Array.from(sim.p), ext = [535, 536, 581, 582].map(bi => { const b = sim.beams[bi], a3 = b.a * 3, b3 = b.b * 3; return Math.hypot(p[b3] - p[a3], p[b3 + 1] - p[a3 + 1], p[b3 + 2] - p[a3 + 2]) - b.L0; }); return { p, ext, c: [535, 536, 581, 582].map(bi => sim.beams[bi].c), k: [535, 536, 581, 582].map(bi => sim.beams[bi].k) }; };
const A = p30('base'), Bx = p30('fit10');
let dmax = 0, imax = -1; for (let i = 0; i < A.p.length / 3; i++) { const d = Math.hypot(A.p[i * 3] - Bx.p[i * 3], A.p[i * 3 + 1] - Bx.p[i * 3 + 1], A.p[i * 3 + 2] - Bx.p[i * 3 + 2]); if (d > dmax) { dmax = d; imax = i; } }
console.log('K REACHES THE SOLVER? motor off, 30 frames from the trim, base vs fit10 (k x10 on 535/536/581/582 written into sim.beams after makeSim):');
console.log('  the fittings\' extension L - L0 (mm): base ' + A.ext.map(x => f(x * 1e3, 4)).join(' ') + ' | fit10 ' + Bx.ext.map(x => f(x * 1e3, 4)).join(' ') + ' (ratio ' + A.ext.map((x, j) => f(x / Bx.ext[j], 2)).join(' ') + ')');
console.log('  node positions differ by up to ' + f(dmax * 1e3, 4) + ' mm (node ' + imax + ' ' + def.nodes[imax].tag + '): ' + (dmax > 1e-7 ? 'YES, the solver reads the written k' : 'NO change - the written k is not read'));
console.log('  b.k before/after: ' + [535, 536, 581, 582].map((bi, j) => bi + ' ' + f(kc0[bi][0], 1) + ' -> ' + f(Bx.k[j], 1)).join(', ') + '; b.c before/after: ' + [535, 536, 581, 582].map((bi, j) => bi + ' ' + f(kc0[bi][1], 3) + ' -> ' + f(Bx.c[j], 3)).join(', ') + ' (c ' + (Bx.c.every((c, j) => c === kc0[[535, 536, 581, 582][j]][1]) ? 'did NOT move with k: k x10 alone, the dashpot unchanged' : 'MOVED') + ')');
// does the def's beam object = the sim's? (who else might read k)
console.log('  sim.beams[536] === def.beams[536]: ' + (sim.beams[536] === def.beams[536]) + '; the beam pass reads b.k live (30_solver: Fb = b.k (L - L0) + b.c vrel); kF/kTrue on 536: kF ' + sim.beams[536].kF + ', kTrue ' + sim.beams[536].kTrue);
// (2) each variant: motor on full, 3 s, the antisymmetric force at 1200 Hz; spectrum peak and envelope
console.log('\nTHE RING PER VARIANT (motor full at t = 0, controls frozen at the trim, 3 s; (F536 - F582)/2 sampled every 10th substep, 1200 Hz):');
for (const V of VARS) {
  fresh(); const nk = setVar(V); for (let i = 0; i < sim.eng.length; i++) sim.setEngine(i, { key: 'both', running: true }); sim.ctl.thr = 1;
  const y0 = sim.damage().yields, x = []; let ks = 0;
  sim.onSubstep = () => { if (++ks % 10) return; x.push((L.axialF(sim, 536) - L.axialF(sim, 582)) / 2); };
  for (let fr = 1; fr <= 180; fr++) { sim.step(1 / 60); if (sim.stats().bad) break; }
  sim.onSubstep = null; const FS = 1200, sp = AR.spectrum(x, FS, 2, 30), d = AR.decay(x, FS, sp.pk[0], 0.2, 3);
  // displacement-like: the fittings' antisymmetric extension (force / k) so stiffer variants compare on motion too
  console.log('  ' + V.padEnd(6) + ' (changed ' + nk + '): spectrum peak ' + f(sp.pk[0], 2) + ' Hz (' + f(sp.pk[1], 2) + ' N); band envelope ' + (d.sigma >= 0 ? 'DECAYS sigma ' + f(d.sigma, 3) + ' 1/s, zeta ' + f(d.zeta, 4) + ', log decrement ' + f(d.logdec, 4) : 'GROWS ' + f(-d.sigma, 3) + ' 1/s (log increment ' + f(-d.logdec, 4) + ')') + ' at ' + f(d.f, 2) + ' Hz (' + f(d.a0, 2) + ' -> ' + f(d.a1, 2) + ' N over ' + d.nPk + ' peaks); yields ' + (sim.damage().yields - y0) + ', broken ' + sim.damage().broken.length + '; top lines ' + sp.out.filter((q, j, a) => j > 0 && j < a.length - 1 && q[1] >= a[j - 1][1] && q[1] >= a[j + 1][1]).sort((a, b) => b[1] - a[1]).slice(0, 4).map(q => f(q[0], 2) + ' Hz ' + f(q[1], 2)).join(', '));
}
def.strips.forEach((s, i) => { s.wash = W0[i]; });
