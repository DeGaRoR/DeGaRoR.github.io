// fl_modal.js - deform-flutterlive (c)(d): the free-body modes at ZERO AIRSPEED with their structural damping and shape.
// node <dir>/fl_modal.js <build> <f0> <f1> [--watch=a,b] [--cert]   (from flyDiy/ of the side)
// K: genCertSystem's dof map and cluster blocks (tm_lib.assemble, as deform-tailmodes), each beam's FLIGHT k (b.k); mass-normalised; eigSym.
// C: the same assembly with each beam's c (its axial dashpot, as the sim's beam pass: c x relative axial velocity), the cluster blocks removed
// (assemble(c) - assemble(0)); zeta_i = v_i' Cn v_i / (2 w_i) (modal, the off-diagonal coupling ignored). No aero (zero airspeed).
// Shape per mode: kinetic-energy share (m u^2) by group (outer wing = W* nodes |z| > 0.6 m, centre section = W* |z| <= 0.6, fuselage S*/TP/BM, tail = H*/V*/FIN*,
// other); symmetry about the centreline (z); the wing's bending vs torsion (front/rear spar nodes of a station moving together vs apart, vertical); the
// fuselage's rigid roll (the least-squares rigid fit of its nodes: roll = the rotation about the chord axis x, as tip displacement at 1 m, vs its whole
// motion); the top members by modal strain energy (k ext^2) and the watched members' share and phase.
'use strict';
const path = require('path'), fs = require('fs');
const L = require(path.join(__dirname, 'tm_lib.js')), C = L.C, LB = L.LB;
const FILE = process.argv[2], F0 = +process.argv[3], F1 = +process.argv[4], arg = k => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : null; };
const f = (x, n = 2) => (x == null || !isFinite(x)) ? String(x) : (+x).toFixed(n);
const def = C.buildGen(C.genMigrateSpec(LB.gameSpec(JSON.parse(fs.readFileSync(FILE, 'utf8')))));
if (process.argv.includes('--cert')) C.genCertAttach(def);
const W = (arg('watch') || '').split(',').filter(Boolean).map(Number), nodes = def.nodes, n = nodes.length, P = nodes.map(q => q.p), tag = i => nodes[i].tag || '';
const opt = { kOf: b => b.k, sub: def.params.substepsTrue || def.params.substeps, free: true };
const A = L.assemble(def, opt), A0 = L.assemble(def, Object.assign({}, opt, { kOf: () => 0 })), Ac = L.assemble(def, Object.assign({}, opt, { kOf: b => b.c }));
const N = A.N; const Cn = new Float64Array(N * N); for (let i = 0; i < N * N; i++) Cn[i] = Ac.K[i] - A0.K[i];
const E = L.eigSym(A.K, N), dof = A.dof;
const uOf = v => { const u = new Float64Array(n * 3); for (let i = 0; i < n * 3; i++) { const d = dof[i]; if (d >= 0) u[i] = v[d] / Math.sqrt(A.mOf[d]); } return u; };
const grp = i => { const t = tag(i); if (/^W/.test(t)) return Math.abs(P[i][2]) > 0.6 ? 'wing' : 'centre'; if (/^(S\d|TP|BM)/.test(t)) return 'fus'; if (/^(H|V|FIN)/.test(t)) return 'tail'; return 'other'; };
const mir = new Int32Array(n).fill(-1); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (Math.abs(P[j][0] - P[i][0]) < 2e-3 && Math.abs(P[j][1] - P[i][1]) < 2e-3 && Math.abs(P[j][2] + P[i][2]) < 2e-3) { mir[i] = j; break; }
// spar stations: WF and WR nodes of the first plane paired by span z (|dz| < 2 cm)
const WFn = nodes.map((q, i) => i).filter(i => tag(i) === 'WF' && !(nodes[i].plane > 0)), WRn = nodes.map((q, i) => i).filter(i => tag(i) === 'WR' && !(nodes[i].plane > 0));
const pairs = WFn.map(i => [i, WRn.find(j => Math.abs(P[j][2] - P[i][2]) < 0.02)]).filter(p => p[1] != null);
const fusN = nodes.map((q, i) => i).filter(i => grp(i) === 'fus');
const ext = (u, bi) => { const B = def.beams[bi]; let ex = P[B.b][0] - P[B.a][0], ey = P[B.b][1] - P[B.a][1], ez = P[B.b][2] - P[B.a][2]; const Lb = Math.hypot(ex, ey, ez) || 1e-9;
  return ((u[B.b * 3] - u[B.a * 3]) * ex + (u[B.b * 3 + 1] - u[B.a * 3 + 1]) * ey + (u[B.b * 3 + 2] - u[B.a * 3 + 2]) * ez) / Lb; };
function rollFit(u, ids) { // rigid fit; returns [roll (rad per unit u), rigid residual share]
  const c = [0, 1, 2].map(k => ids.reduce((s, i) => s + P[i][k], 0) / ids.length); const M = Array.from({ length: 6 }, () => new Float64Array(6)), r = new Float64Array(6); let uu = 0;
  for (const i of ids) { const d = [P[i][0] - c[0], P[i][1] - c[1], P[i][2] - c[2]], G = [[1, 0, 0, 0, d[2], -d[1]], [0, 1, 0, -d[2], 0, d[0]], [0, 0, 1, d[1], -d[0], 0]];
    for (let k = 0; k < 3; k++) { const ui = u[i * 3 + k]; uu += ui * ui; for (let p = 0; p < 6; p++) { r[p] += G[k][p] * ui; for (let q = 0; q < 6; q++) M[p][q] += G[k][p] * G[k][q]; } } }
  const a = M.map((row, i) => [...row, r[i]]); for (let cc = 0; cc < 6; cc++) { let p = cc; for (let i = cc + 1; i < 6; i++) if (Math.abs(a[i][cc]) > Math.abs(a[p][cc])) p = i; [a[cc], a[p]] = [a[p], a[cc]]; if (Math.abs(a[cc][cc]) < 1e-14) continue; for (let i = 0; i < 6; i++) if (i !== cc) { const q = a[i][cc] / a[cc][cc]; for (let j = cc; j <= 6; j++) a[i][j] -= q * a[cc][j]; } }
  const s = a.map((row, i) => Math.abs(row[i]) < 1e-14 ? 0 : row[6] / row[i]); return { roll: s[3], rms: Math.sqrt(uu / ids.length) }; }
const res = [];
for (let m = 0; m < E.val.length; m++) {
  const w = Math.sqrt(Math.max(0, E.val[m])), hz = w / 2 / Math.PI; if (hz < F0 || hz > F1) continue;
  const v = E.vec[m]; let cv = 0; for (let r = 0; r < N; r++) { let s = 0; const row = r * N; for (let c = 0; c < N; c++) s += Cn[row + c] * v[c]; cv += v[r] * s; }
  const zeta = cv / (2 * w), u = uOf(v);
  const ke = {}; let keT = 0; for (let i = 0; i < n; i++) { const e = nodes[i].m * (u[i * 3] ** 2 + u[i * 3 + 1] ** 2 + u[i * 3 + 2] ** 2); ke[grp(i)] = (ke[grp(i)] || 0) + e; keT += e; }
  let sS = 0, sA = 0; for (let i = 0; i < n; i++) { const j = mir[i]; if (j < 0) continue; for (let k = 0; k < 3; k++) { const ri = k === 2 ? -u[i * 3 + k] : u[i * 3 + k]; sS += (u[j * 3 + k] - ri) ** 2; sA += (u[j * 3 + k] + ri) ** 2; } }
  let bend = 0, tors = 0; for (const [a, b] of pairs) { const ya = u[a * 3 + 1], yb = u[b * 3 + 1]; bend += ((ya + yb) / 2) ** 2; tors += ((ya - yb) / 2) ** 2; }
  const fr = rollFit(u, fusN);
  const se = def.beams.map((b, bi) => b.k * ext(u, bi) ** 2), seT = se.reduce((s, x) => s + x, 0);
  const top = se.map((x, bi) => [bi, x]).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([bi, x]) => bi + ' ' + tag(def.beams[bi].a) + '-' + tag(def.beams[bi].b) + ' ' + f(100 * x / seT, 1) + '%');
  const wat = W.map(bi => ({ b: bi, share: se[bi] / seT, ext: ext(u, bi) }));
  const o = { hz, zeta, sym: sA < sS ? 'antisym' : 'sym', symRatio: sA < sS ? sS / (sA + sS) : sA / (sA + sS), ke: Object.fromEntries(Object.entries(ke).map(([k, x]) => [k, x / keT])), bendShare: bend / (bend + tors), rollDeg_perRms: fr.rms > 0 ? fr.roll * 180 / Math.PI : 0, fusRoll1m_vs_rms: fr.rms > 0 ? Math.abs(fr.roll) / fr.rms : 0, top, wat };
  res.push(o);
  console.log('mode ' + f(hz, 2) + ' Hz zeta ' + f(zeta, 4) + ' ' + o.sym + ' (' + f(100 * o.symRatio, 0) + '%) | KE ' + Object.entries(o.ke).sort((a, b) => b[1] - a[1]).map(([k, x]) => k + ' ' + f(100 * x, 0)).join(' ') + '% | wing bend ' + f(100 * o.bendShare, 0) + '% / torsion ' + f(100 - 100 * o.bendShare, 0) + '% | fus roll (rad at 1 m / fus rms) ' + f(o.fusRoll1m_vs_rms, 2) +
    ' | top ' + top.join(', ') + (W.length ? ' | watched ' + wat.map(x => x.b + ' ' + f(100 * x.share, 1) + '% ext ' + f(x.ext * 1e3, 3)).join(', ') : ''));
}
console.log('RESULT ' + JSON.stringify({ file: FILE, N, modes: res }));
