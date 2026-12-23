// tm_modes.js - deform-tailmodes (a)-(c) (+ (d) with --kx): a build's free-body elastic modes to 40 Hz at flight stiffness (kTrue if the card has it,
// else k; the clusters' lin blocks; mass-normalised; arch_modes.js's method), the tail's strain-energy share per mode, and the shape of the tail modes.
// node ../ci/deform-tailmodes/tm_modes.js <build.json> [--kx=<set>:<mult>[,...]] [--json=<out.jsonl>] [--quiet]   (from flyDiy/, built)
//   --watch=<i,j,...> (with --vec): each mode's strain share and axial extension of those members
// (c) prop ahead of the tail = an engine thrust node (def.refs.engine) more than 0.1 m forward of the tail's mean chordwise station.
//   sets for --kx: ringk (the Archaeopteryx's 535/536/581/582, ring_k.js's fit4/fit10), stabfit (every stab fitting), finfit, tailfit, tail (every cls tail)
// TAIL = members of cls 'tail' (the stab, the fin and their fittings). Tail nodes = ends of tail members whose tag is not a fuselage tag (S<n>*, TP*, BM*);
// stab nodes tag H*, fin nodes V* / FIN* (others 'tail other'). FITTINGS = tail members with seam 'fitting' joining a tail node to a fuselage tag.
// SHAPE of a tail mode: the part (stab / fin / boom) by kinetic energy (m u^2: stab nodes, fin nodes, the fuselage nodes past half way from the CG to the
// tail); then for the stab: rock (moves as a rigid body: rigid-fit residual < 25 %) or bend, sym or antisym about the centreline (mirror pairs of the stab
// nodes); for the fin: rock, else twist (its lateral motion follows the chordwise position more than the height) or bend.
'use strict';
const path = require('path'), fs = require('fs');
const L = require('./tm_lib.js'), C = L.C, LB = L.LB;
const argv = process.argv.slice(2), FILE = argv.find(a => !a.startsWith('--'));
const arg = k => { const a = argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : null; };
const QUIET = argv.includes('--quiet'), FMAX = 40;
const f = (x, n = 2) => (x == null || !isFinite(x)) ? String(x) : (+x).toFixed(n);
const t0 = Date.now();
const def = C.buildGen(C.genMigrateSpec(LB.loadBuild(path.join(L.ROOT, FILE)).spec));
const n = def.nodes.length, nodes = def.nodes, P = nodes.map(q => q.p), tagOf = i => nodes[i].tag || '';
const FUS = /^(S\d|TP|BM)/, isTail = b => b.cls === 'tail';
const tailNode = new Uint8Array(n); def.beams.forEach(b => { if (!isTail(b)) return; for (const i of [b.a, b.b]) if (!FUS.test(tagOf(i))) tailNode[i] = 1; });
const part = i => !tailNode[i] ? 'air' : /^H/.test(tagOf(i)) ? 'stab' : /^(V|FIN)/.test(tagOf(i)) ? 'fin' : 'tother';
const fitOf = def.beams.map(b => { if (!isTail(b) || b.seam !== 'fitting') return null; const ta = tailNode[b.a], tb = tailNode[b.b]; if (ta === tb) return null;
  const tn = ta ? b.a : b.b, fn = ta ? b.b : b.a; if (!FUS.test(tagOf(fn))) return null; return part(tn) === 'stab' ? 'stab' : part(tn) === 'fin' ? 'fin' : 'tother'; });
const memPart = def.beams.map((b, i) => !isTail(b) ? 'air' : fitOf[i] ? 'fit' : (part(b.a) === 'stab' || part(b.b) === 'stab') ? 'stabm' : (part(b.a) === 'fin' || part(b.b) === 'fin') ? 'finm' : 'tailo');
const rhoOf = b => { const M = C.GEN_MATERIALS[b.mat]; return M && M.phys ? M.phys.rho : NaN; };
const fit = { stab: { n: 0, kg: 0 }, fin: { n: 0, kg: 0 }, tother: { n: 0, kg: 0 } };
def.beams.forEach((b, i) => { const k = fitOf[i]; if (!k) return; fit[k].n++; fit[k].kg += (b.A || 0) * (b.L || 0) * rhoOf(b); });
// k multipliers
const SETS = { ringk: i => [535, 536, 581, 582].includes(i), stabfit: i => fitOf[i] === 'stab', finfit: i => fitOf[i] === 'fin', tailfit: i => !!fitOf[i], tail: i => isTail(def.beams[i]) };
const mult = new Float64Array(def.beams.length).fill(1); const KX = arg('kx');
if (KX) for (const s of KX.split(',')) { const [nm, m] = s.split(':'); def.beams.forEach((b, i) => { if (SETS[nm](i)) mult[i] *= +m; }); }
const kBase = b => (b.kTrue != null ? b.kTrue : b.k), kIdx = new Map(def.beams.map((b, i) => [b, i]));
const kOf = b => kBase(b) * mult[kIdx.get(b)];
const opt = { kOf, sub: def.params.substepsTrue || def.params.substeps, free: true };
const A = L.assemble(def, opt); if (!A) throw new Error('genCertSystem returned nothing');
const S = C.genCertSystem(def, opt);
const E = L.eigSym(A.K, A.N), lmax = E.val[E.val.length - 1], tol = 1e-9 * lmax, zero = E.val.filter(v => v < tol).length, first = Math.max(6, zero);
// centreline
let lat = -1, mir = null, best = -1;
for (let ax = 0; ax < 3; ax++) { const m = new Int32Array(n).fill(-1); let c = 0;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = P[i], b = P[j]; let ok = true; for (let k = 0; k < 3; k++) { const w = k === ax ? -a[k] : a[k]; if (Math.abs(b[k] - w) > 2e-3) { ok = false; break; } } if (ok) { m[i] = j; c++; break; } }
  if (c > best) { best = c; lat = ax; mir = m; } }
const up = 1, chord = [0, 1, 2].find(k => k !== lat && k !== up);
const mTot = nodes.reduce((s, q) => s + q.m, 0), cg = [0, 1, 2].map(k => nodes.reduce((s, q) => s + q.m * q.p[k], 0) / mTot);
const idxOf = p => nodes.map((q, i) => i).filter(i => part(i) === p);
const stabN = idxOf('stab'), finN = idxOf('fin');
const tailX = (stabN.length ? stabN : finN).reduce((s, i) => s + P[i][chord], 0) / Math.max(1, (stabN.length ? stabN : finN).length);
const boomN = nodes.map((q, i) => i).filter(i => !tailNode[i] && (P[i][chord] - cg[chord]) / ((tailX - cg[chord]) || 1) > 0.5);
const dof = A.dof, uOf = v => { const u = new Float64Array(n * 3); for (let i = 0; i < n * 3; i++) { const d = dof[i]; if (d >= 0) u[i] = v[d] / Math.sqrt(A.mOf[d]); } return u; };
const X = P, ext = (u, bi) => { const B = def.beams[bi]; let ex = X[B.b][0] - X[B.a][0], ey = X[B.b][1] - X[B.a][1], ez = X[B.b][2] - X[B.a][2]; const Lb = Math.hypot(ex, ey, ez) || 1e-9;
  return ((u[B.b * 3] - u[B.a * 3]) * ex + (u[B.b * 3 + 1] - u[B.a * 3 + 1]) * ey + (u[B.b * 3 + 2] - u[B.a * 3 + 2]) * ez) / Lb; };
function solve(M, r) { const k = r.length, a = M.map((row, i) => [...row, r[i]]); for (let c = 0; c < k; c++) { let p = c; for (let i = c + 1; i < k; i++) if (Math.abs(a[i][c]) > Math.abs(a[p][c])) p = i; [a[c], a[p]] = [a[p], a[c]]; if (Math.abs(a[c][c]) < 1e-14) continue;
  for (let i = 0; i < k; i++) if (i !== c) { const q = a[i][c] / a[c][c]; for (let j = c; j <= k; j++) a[i][j] -= q * a[c][j]; } } return a.map((row, i) => Math.abs(row[i]) < 1e-14 ? 0 : row[k] / row[i]); }
function rigidRes(u, ids) { // least-squares u_i ~ t + w x (r_i - c); the residual share of |u|^2
  if (ids.length < 3) return 0; const c = [0, 1, 2].map(k => ids.reduce((s, i) => s + P[i][k], 0) / ids.length);
  const M = Array.from({ length: 6 }, () => new Float64Array(6)), r = new Float64Array(6); let uu = 0;
  for (const i of ids) { const d = [P[i][0] - c[0], P[i][1] - c[1], P[i][2] - c[2]];
    const G = [[1, 0, 0, 0, d[2], -d[1]], [0, 1, 0, -d[2], 0, d[0]], [0, 0, 1, d[1], -d[0], 0]];
    for (let k = 0; k < 3; k++) { const ui = u[i * 3 + k]; uu += ui * ui; for (let p = 0; p < 6; p++) { r[p] += G[k][p] * ui; for (let q = 0; q < 6; q++) M[p][q] += G[k][p] * G[k][q]; } } }
  const s = solve(M.map(x => Array.from(x)), Array.from(r)); let res = 0;
  for (const i of ids) { const d = [P[i][0] - c[0], P[i][1] - c[1], P[i][2] - c[2]], ur = [s[0] + s[4] * d[2] - s[5] * d[1], s[1] - s[3] * d[2] + s[5] * d[0], s[2] + s[3] * d[1] - s[4] * d[0]];
    for (let k = 0; k < 3; k++) res += (u[i * 3 + k] - ur[k]) ** 2; }
  return uu > 0 ? res / uu : 0; }
function symOf(u, ids) { let sS = 0, sA = 0; for (const i of ids) { const j = mir[i]; if (j < 0) continue; for (let k = 0; k < 3; k++) { const ri = k === lat ? -u[i * 3 + k] : u[i * 3 + k]; sS += (u[j * 3 + k] - ri) ** 2; sA += (u[j * 3 + k] + ri) ** 2; } }
  return sS + sA === 0 ? '?' : sS < sA ? 'sym' : 'antisym'; }
function finKind(u) { // lateral motion ~ a + bx dchord + by dheight: twist if the chordwise term dominates
  const ids = finN; if (ids.length < 3) return 'bend'; const mx = ids.reduce((s, i) => s + P[i][chord], 0) / ids.length, my = ids.reduce((s, i) => s + P[i][up], 0) / ids.length;
  const M = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], r = [0, 0, 0];
  for (const i of ids) { const g = [1, P[i][chord] - mx, P[i][up] - my], y = u[i * 3 + lat]; for (let p = 0; p < 3; p++) { r[p] += g[p] * y; for (let q = 0; q < 3; q++) M[p][q] += g[p] * g[q]; } }
  const s = solve(M, r), sx = Math.sqrt(M[1][1] / ids.length), sy = Math.sqrt(M[2][2] / ids.length);
  return Math.abs(s[1]) * sx > Math.abs(s[2]) * sy ? 'twist' : 'bend'; }
const WATCH = (arg('watch') || '').split(',').filter(Boolean).map(Number);
const modes = [];
for (let mi = first; mi < E.val.length; mi++) {
  const hz = Math.sqrt(Math.max(0, E.val[mi])) / (2 * Math.PI); if (hz > FMAX) break;
  const u = uOf(E.vec[mi]), en = { stabm: 0, finm: 0, fit: 0, tailo: 0, air: 0 }; let ecl = 0, top = [];
  def.beams.forEach((b, bi) => { const k = kOf(b); if (!(k > 0)) return; const e = ext(u, bi), w = 0.5 * k * e * e; en[memPart[bi]] += w; if (isTail(b)) top.push([bi, w]); });
  for (const Tb of S.lin) { const { idx, Kc } = Tb, m3 = idx.length; let w = 0; for (let p = 0; p < m3; p++) for (let q = 0; q < m3; q++) w += u[idx[p]] * Kc[p * m3 + q] * u[idx[q]]; ecl += 0.5 * w; }
  const tot = en.stabm + en.finm + en.fit + en.tailo + en.air + ecl, tail = (en.stabm + en.finm + en.fit + en.tailo) / tot;
  const ke = ids => ids.reduce((s, i) => s + nodes[i].m * (u[i * 3] ** 2 + u[i * 3 + 1] ** 2 + u[i * 3 + 2] ** 2), 0);
  const kS = ke(stabN), kF = ke(finN), kB = ke(boomN);
  let shape = '-';
  if (tail >= 0.5) {
    if (kB > kS + kF) shape = 'boom ' + symOf(u, boomN);
    else if (kS >= kF) shape = 'stab ' + (rigidRes(u, stabN) < 0.25 ? 'rock' : 'bend') + ' ' + symOf(u, stabN);
    else shape = 'fin ' + (rigidRes(u, finN) < 0.25 ? 'rock' : finKind(u));
  }
  top.sort((a, b) => b[1] - a[1]);
  modes.push({ k: mi - first + 1, hz, tail, en: Object.fromEntries(Object.entries(en).map(([k, v]) => [k, v / tot])), cl: ecl / tot, shape, ke: { stab: kS, fin: kF, boom: kB }, topFit: top.filter(([bi]) => fitOf[bi]).slice(0, 4).map(([bi, w]) => [bi, tagOf(def.beams[bi].a) + '-' + tagOf(def.beams[bi].b), fitOf[bi], +(w / tot).toFixed(4)]),
    watch: WATCH.map(bi => [bi, 0.5 * kOf(def.beams[bi]) * ext(u, bi) ** 2 / tot, ext(u, bi)]), top: top.slice(0, 4).map(([bi, w]) => [bi, tagOf(def.beams[bi].a) + '-' + tagOf(def.beams[bi].b), +(w / tot).toFixed(4)]), v: E.vec[mi] });
}
const tm = modes.filter(m => m.tail >= 0.5), tmax = modes.slice().sort((a, b) => b.tail - a.tail)[0];
const sp = (() => { try { return C.genCertSpeeds(def); } catch (e) { return {}; } })();
const tailStrips = def.strips.filter(s => s.kind !== 'wing'), stabStrips = def.strips.filter(s => s.kind === 'stab' || s.kind === 'vtail'), finStrips = def.strips.filter(s => s.kind === 'fin');
const mean = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : null;
const eng = ((def.spec && def.spec.engines) || []).map(e => e.mount || '?');
const semichord = ss => { if (!ss.length) return null; if (ss.some(x => x.t == null)) return mean(ss.map(x => x.chord)) / 2; const byT = ss.slice().sort((a, b) => Math.abs(a.t - 0.5) - Math.abs(b.t - 0.5)); const tt = byT[0].t; const at = ss.filter(s => Math.abs(s.t - tt) < 1e-6); return mean(at.map(s => s.chord)) / 2; };
const R = { file: FILE, kx: KX || '', nodes: n, beams: def.beams.length, N: A.N, zero, lat: 'xyz'[lat], mass: +mTot.toFixed(1),
  nModes40: modes.length, firstHz: modes.length ? +modes[0].hz.toFixed(2) : null,
  tail1: tm[0] ? { k: tm[0].k, hz: +tm[0].hz.toFixed(2), tail: +tm[0].tail.toFixed(3), shape: tm[0].shape, top: tm[0].top, topFit: tm[0].topFit, keStab: +tm[0].ke.stab.toFixed(4), keFin: +tm[0].ke.fin.toFixed(4) } : null,
  tail2: tm[1] ? { k: tm[1].k, hz: +tm[1].hz.toFixed(2), tail: +tm[1].tail.toFixed(3), shape: tm[1].shape, top: tm[1].top } : null,
  tailMax: tmax ? { k: tmax.k, hz: +tmax.hz.toFixed(2), tail: +tmax.tail.toFixed(3), top: tmax.top } : null,
  fit: { stab: { n: fit.stab.n, kg: +fit.stab.kg.toFixed(4) }, fin: { n: fit.fin.n, kg: +fit.fin.kg.toFixed(4) }, other: { n: fit.tother.n, kg: +fit.tother.kg.toFixed(4) } },
  VD: sp.VD != null ? +sp.VD.toFixed(1) : null, stabKinds: [...new Set(stabStrips.map(s => s.kind))].join('+') || 'none',
  stabWash: mean(stabStrips.map(s => s.wash || 0)), finWash: mean(finStrips.map(s => s.wash || 0)), tailWashed: tailStrips.some(s => (s.wash || 0) > 0),
  engines: eng.join('+') || 'none', engX: ((def.refs && def.refs.engine) || []).map(i => +P[i][chord].toFixed(2)), tailX: +tailX.toFixed(2), cgX: +cg[chord].toFixed(2),
  propAheadOfTail: ((def.refs && def.refs.engine) || []).some(i => Math.sign(tailX - cg[chord]) * (tailX - P[i][chord]) > 0.1), stabSemichord: semichord(stabStrips), sec: +((Date.now() - t0) / 1000).toFixed(1) };
if (!QUIET) {
  console.log(FILE + (KX ? ' [kx ' + KX + ']' : '') + ': nodes ' + n + ', beams ' + def.beams.length + ', dof ' + A.N + ', zero modes ' + zero + ', mirror axis ' + R.lat + ', mass ' + R.mass + ' kg; tail nodes stab ' + stabN.length + ' fin ' + finN.length + ' boom ' + boomN.length);
  for (const m of modes) console.log('  mode ' + String(m.k).padStart(2) + ' ' + f(m.hz).padStart(6) + ' Hz  tail ' + f(100 * m.tail, 1).padStart(5) + ' % (stab ' + f(100 * m.en.stabm, 1) + ', fin ' + f(100 * m.en.finm, 1) + ', fittings ' + f(100 * m.en.fit, 1) + ', other tail ' + f(100 * m.en.tailo, 1) + '; airframe ' + f(100 * m.en.air, 1) + ', clusters ' + f(100 * m.cl, 1) + ')' + (m.tail >= 0.5 ? '  TAIL MODE: ' + m.shape + '; top ' + JSON.stringify(m.top) : ''));
}
console.log('RESULT ' + JSON.stringify(R));
if (arg('json')) fs.appendFileSync(arg('json'), JSON.stringify(R) + '\n');
if (arg('vec')) fs.writeFileSync(arg('vec'), JSON.stringify({ file: FILE, kx: KX || '', modes: modes.map(m => ({ k: m.k, hz: m.hz, tail: m.tail, shape: m.shape, watch: m.watch, v: Array.from(m.v) })) }));
module.exports = { def, modes, R };
