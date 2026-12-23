// roll.js - deform-bumpcase, the decisive test: the LS4 rolled out on jolene's w2 (Jolene AFB 02/20) at 28 m/s, throttle closed.
// node roll.js <none|nobump|bump> [V=28] [T=60] [de=0]   (from flyDiy/)
//   none:   no certificate attached (the def as glider_probe flies it)
//   nobump: C.GEN_CERT.bump = null, then C.genCertAttach(def) (the certificate without the new case)
//   bump:   C.genCertAttach(def) on this core (bumpRoll in)
// Placed with placeAtLineup at w2's touchdown point on its landing heading, settled 120 frames, then every node given V along the
// settled nose (as genCertBump does); the rudder holds the heading (3 dh, as genCertBump), the ailerons hold the wings level, elevator fixed.
'use strict';
const path = require('path'), fs = require('fs');
const R = process.cwd(), T = path.join(R, 'tools');
const C = require(path.join(T, 'flight_core.js')), LB = require(path.join(T, '_load_build.js')), IN = require(path.join(T, 'island_node.js'));
const MODE = process.argv[2] || 'bump', V = +(process.argv[3] || 28), TM = +(process.argv[4] || 60), DE = +(process.argv[5] || 0);
const W = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });
W.setWind(null);
const A = W.aerodromes.find(a => a.id === 'w2');
const def = C.buildGen(LB.loadBuild(path.join(R, 'builds/candidates/ls4_2026-11.json')).spec);
let tc = Date.now();
if (MODE === 'nobump') { const B0 = C.GEN_CERT.bump; C.GEN_CERT.bump = null; C.genCertAttach(def); C.GEN_CERT.bump = B0; }
else if (MODE === 'bump') C.genCertAttach(def);
tc = (Date.now() - tc) / 1000;
const sim = C.makeSim(def, W); sim.reset(0);
C.placeAtLineup(sim, A, { x: A.tdz[0], z: A.tdz[1], hdg: A.landHdg }, W, def.refs);
for (let f = 0; f < 120; f++) sim.step(1 / 60);
const xa = sim.axes()[0], hl = Math.hypot(xa[0], xa[2]) || 1, fx = -xa[0] / hl, fz = -xa[2] / hl, h0 = Math.atan2(fz, fx);
for (let i = 0; i < sim.n; i++) { sim.v[i * 3] = V * fx; sim.v[i * 3 + 2] = V * fz; }
const K = sim.damageCaps ? sim.damageCaps() : null, D0 = sim.damage();
const y0 = D0.yields || 0, nb0 = (D0.broken || []).length;
console.log('MODE', MODE, '| cert', def.cert ? 'attached' : 'none', '(' + tc.toFixed(1) + ' s)', '| w2', A.name, 'tdz', A.tdz.map(v => v.toFixed(1)).join(','), 'landHdg', A.landHdg,
  '| nose hdg', h0.toFixed(4), '| V', V, 'de', DE, '| settle: yields', y0, 'broken', nb0);
if (K) console.log('beam 477 caps: tension', (K.FY[477] / 1e3).toFixed(2), 'kN, compression', (K.FC[477] / 1e3).toFixed(2), 'kN; cls', def.beams[477].cls,
  def.nodes[def.beams[477].a].tag + '-' + def.nodes[def.beams[477].b].tag);
function ax(bi) { const b = sim.beams[bi], p = sim.p, v = sim.v, a3 = b.a * 3, b3 = b.b * 3;
  let dx = p[b3] - p[a3], dy = p[b3 + 1] - p[a3 + 1], dz = p[b3 + 2] - p[a3 + 2]; const L = Math.hypot(dx, dy, dz) || 1e-9; dx /= L; dy /= L; dz /= L;
  const vr = (v[b3] - v[a3]) * dx + (v[b3 + 1] - v[a3 + 1]) * dy + (v[b3 + 2] - v[a3 + 2]) * dz;
  return (b.tens && L <= b.L0) ? 0 : b.k * (L - b.L0) + b.c * vr; }
let pk477t = 0, pk477c = 0, tpk = 0, nb = nb0, bad = false, rPrev = sim.out.roll, ks = 0, fr = 0, lastBr = [];
sim.onSubstep = () => { ks++; if (sim.beams[477].broken) return; const a = ax(477); if (a > pk477t) { pk477t = a; tpk = fr / 60; } if (-a > pk477c) pk477c = -a; };
const c0 = sim.cgPos();
for (fr = 0; fr < TM * 60; fr++) {
  const out = sim.out, pr = (out.roll - rPrev) * 60; rPrev = out.roll;
  const xA = sim.axes()[0]; let dh = Math.atan2(-xA[2], -xA[0]) - h0; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI;
  sim.ctl.thr = 0; sim.ctl.de = DE; sim.ctl.dr = Math.max(-1, Math.min(1, 3 * dh)); sim.ctl.da = Math.max(-1, Math.min(1, -1.2 * out.roll - 0.4 * pr));
  sim.step(1 / 60);
  const Dm = sim.damage(), br = Dm.broken || [];
  if (br.length > nb) { const c = sim.cgPos(); console.log('BREAK t', (fr / 60).toFixed(2), 's, V', (out.V || 0).toFixed(1), 'agl-ish', (c[1] - W.terrainH(c[0], c[2])).toFixed(2), 'new', JSON.stringify(br.slice(nb))); nb = br.length; }
  if (sim.stats().bad) { bad = true; console.log('STATS BAD at', (fr / 60).toFixed(2), 's'); break; }
  if (fr % 60 === 0) { const c = sim.cgPos(); console.log('  t', (fr / 60).toFixed(0), 'V', (out.V || 0).toFixed(1), 'pitch', (out.pitch * 57.3).toFixed(1), 'roll', (out.roll * 57.3).toFixed(1), 'cg h', (c[1] - W.terrainH(c[0], c[2])).toFixed(2),
    'nz', (out.nz || 0).toFixed(2), 'dist', Math.hypot(c[0] - c0[0], c[2] - c0[2]).toFixed(0), 'surf', W.surface ? JSON.stringify(W.surface(c[0], c[2])) : '-', 'F477', (ax(477) / 1e3).toFixed(2), 'kN'); }
  if (fr > 120 && (out.V || 0) < 2) break;
}
const D = sim.damage();
console.log('END', MODE, '| t', (fr / 60).toFixed(1), 's | breaks', (D.broken || []).length - nb0, '| yields', (D.yields || 0) - y0, '| first', JSON.stringify(D.firstBreak || null), '| 477 broken', !!sim.beams[477].broken,
  '| 477 peak tension', (pk477t / 1e3).toFixed(2), 'kN at', tpk.toFixed(2), 's, compression', (pk477c / 1e3).toFixed(2), 'kN | bad', bad);
