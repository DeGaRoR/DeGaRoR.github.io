#!/usr/bin/env node
// READ-ONLY PROBE (job deform-w4-clusters2): the FIN root cut of a build - how its limits are made (30_solver.js addCut /
// the 'caps' rule, 61_gen_frame.js finCluster), the members across it (their A, capacities, lever arms about the cut's own
// axes), the fin's side-load centre against the twist axis, and (--pull) the clusters check's fin pull re-run with its own rig
// (pinPull copied verbatim from tools/_dmg_clusters_check.js; the check is not required), printing each root member's axial
// force over its own capacity at the end of chosen frames and at the substep before the first break.
// Run from flyDiy/: node <path>/fin_probe.js <key> [--pull] [--frames 80,85]
'use strict';
const path = require('path');
const L = require(path.join(process.cwd(), 'tools/_treecrash_lib.js'));
const argv = process.argv.slice(2), k = argv[0], doPull = argv.includes('--pull');
const frames = argv.includes('--frames') ? argv[argv.indexOf('--frames') + 1].split(',').map(Number) : [80];
const C = L.core(), def = L.defOf(k), sim = C.makeSim(def, null); sim.reset(0);
const X = sim.clusterCuts(), ct = X.cuts.find(c => c.cls === 'fin' && c.kind === 'root');
const cd = def.clusters.find(c => c.tag === ct.tag), S = cd.dmg;
const tagOf = i => def.nodes[i].tag || ('node ' + i);
const P = i => def.nodes[i].p, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const nrm = a => { const l = Math.hypot(...a); return a.map(x => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const GC = C.GEN_CRASH[S.mat] || {}, fu = 1.15 * (GC.tu || 0);
const s = Math.hypot(...sub(P(S.lat[1]), P(S.lat[0])));
console.log('build ' + k + ': cluster ' + cd.tag + ' (' + cd.cls + '), dmg.kind ' + S.kind + ', mat ' + S.mat + ' (GEN_CRASH tu ' + GC.tu + ' Pa, ty ' + GC.ty + ', etu ' + GC.etu + '), E ' + S.E);
console.log('  the caps rule (30_solver.js:1255-1257): fu = CL_FIT 1.15 x tu = ' + fu.toExponential(4) + ' Pa; Acap ' + S.Acap + ' m2, d ' + S.d + ' m (61_gen_frame.js:155: d = 0.08 x max(0.3, cRoot)), s = |lat front-rear| ' + s.toFixed(4) + ' m');
console.log('  Mu = fu Acap d = ' + (fu * S.Acap * S.d).toFixed(1) + ' N.m; Mv = fu Acap s = ' + (fu * S.Acap * s).toFixed(1) + '; T = fu/sqrt3 Acap s = ' + (fu / Math.sqrt(3) * S.Acap * s).toFixed(1));
console.log('  the solver\'s cut: Mu ' + ct.Mu.toFixed(1) + ' Mv ' + ct.Mv.toFixed(1) + ' T ' + ct.T.toFixed(1) + ' (sim.clusterCuts()); the model cap force at Mu: Mu / d = fu Acap = ' + (fu * S.Acap).toFixed(0) + ' N');
console.log('  ends: ax ' + S.ax.map(tagOf).join(' -> ') + ', lat ' + S.lat.map(tagOf).join(' -> ') + '; ref (root) nodes ' + (S.ref || S.root).map(tagOf).join(' '));
// the cut's axes as built (as clCuts reads them: a = ax, u = lat made square to a, v = a x u)
const a = nrm(sub(P(S.ax[1]), P(S.ax[0]))); let u = sub(P(S.lat[1]), P(S.lat[0])); const du = dot(u, a); u = nrm(u.map((x, j) => x - du * a[j])); const v = cross(a, u);
const refN = S.ref || S.root, rc = [0, 1, 2].map(j => refN.reduce((q, i) => q + P(i)[j], 0) / refN.length);
console.log('  axes as built: a (twist) [' + a.map(x => x.toFixed(3)) + '], u (Mu axis, chordwise) [' + u.map(x => x.toFixed(3)) + '], v [' + v.map(x => x.toFixed(3)) + ']; ref centre [' + rc.map(x => x.toFixed(3)) + ']');
// the members across the cut
const inP = new Set(ct.P), mem = [];
const B = sim.beams;
for (const bi of ct.X) { const b = B[bi], pEnd = inP.has(b.a) ? b.a : b.b, oEnd = pEnd === b.a ? b.b : b.a, r = sub(P(pEnd), rc), e = nrm(sub(P(b.b), P(b.a)));
  mem.push({ bi, b, pEnd, oEnd, r, e, L0: Math.hypot(...sub(P(b.b), P(b.a))) }); }
console.log('  members across the cut (' + mem.length + '): idx a-b cls mat seam | A m2 | L m | k N/m | fy0 (tension cap) N | fu N | fc0 (compr cap) N | etu | part end -> other | lever about u (the part end\'s v offset) m | its axis . a');
for (const q of mem) { const b = q.b;
  console.log('   ' + q.bi + ' ' + tagOf(b.a) + '-' + tagOf(b.b) + ' ' + b.cls + ' ' + b.mat + ' ' + (b.seam || '-') + ' | ' + (b.A || 0).toExponential(3) + ' | ' + q.L0.toFixed(3) + ' | ' + b.k.toExponential(3) + ' | ' + (b.fy0 || 0).toFixed(0) + ' | ' + (b.fu || 0).toFixed(0) + ' | ' + (b.fc0 || 0).toFixed(0) + ' | ' + (b.etu || 0) + ' | ' + tagOf(q.pEnd) + ' -> ' + tagOf(q.oEnd) + ' | ' + dot(q.r, v).toFixed(3) + ' | ' + dot(q.e, a).toFixed(3)); }
// the fin's side-load centre: the part's mass centroid (the pull is n g on every part node along +z)
let M = 0; const cg = [0, 0, 0]; for (const i of ct.P) { M += sim.m[i]; for (let j = 0; j < 3; j++) cg[j] += sim.m[i] * P(i)[j]; } for (let j = 0; j < 3; j++) cg[j] /= M;
const rg = sub(cg, rc), F = [0, 0, 1], Mo = cross(rg, F);
const Mu1 = dot(Mo, u), Mv1 = dot(Mo, v), T1 = dot(Mo, a);
// the perpendicular distance of the centroid from the twist axis line (through ax[0] along a), and its height along a
const r0 = sub(cg, P(S.ax[0])), along = dot(r0, a), perp = Math.hypot(...r0.map((x, j) => x - along * a[j]));
console.log('  the fin part: ' + ct.P.length + ' nodes, ' + M.toFixed(2) + ' kg, centroid [' + cg.map(x => x.toFixed(3)) + ']; from the ref centre: along a ' + dot(rg, a).toFixed(3) + ', along u ' + dot(rg, u).toFixed(3) + ', along v ' + dot(rg, v).toFixed(3) + ' m');
console.log('  centroid from the twist axis line (ax[0] along a): ' + perp.toFixed(3) + ' m off it, ' + along.toFixed(3) + ' m along it');
console.log('  per 1 N side load (+z) at the centroid, about the ref centre: Mu ' + Mu1.toFixed(3) + ', Mv ' + Mv1.toFixed(3) + ', T ' + T1.toFixed(3) + ' N.m; as shares of the limits: bend ' + (Math.hypot(Mu1 / ct.Mu, Mv1 / ct.Mv)).toExponential(4) + ' (rb rule, 30_solver.js:1374), twist ' + (Math.abs(T1) / ct.T).toExponential(4) + '; predicted twist/bend ratio ' + ((Math.abs(T1) / ct.T) / Math.hypot(Mu1 / ct.Mu, Mv1 / ct.Mv)).toFixed(3));
if (!doPull) process.exit(0);
// ---- the pull, the check's rig ----
const free = new Set(ct.P), o = { free, body: [0, 0, 1], lim: ct.Mu, secs: 12 };
{ const refR = ct.P, rcc = [0, 1, 2].map(j => refR.reduce((q, i) => q + P(i)[j], 0) / refR.length), lev = i => Math.hypot(...sub(P(i), rcc));
  let Mper = 0; for (const i of free) Mper += sim.m[i] * 9.81 * lev(i); o.rate = o.lim / Math.max(1e-9, Mper) / 3; }
const def2 = L.defOf(k), s2 = C.makeSim(def2, null); s2.reset(0);
const subN = def2.params.substepsTrue || def2.params.substeps || 24, dt = 1 / 60 / subN, P0 = Float64Array.from(s2.p), pin = [];
for (let i = 0; i < s2.n; i++) if (!free.has(i)) pin.push(i);
const clamp = () => { for (const i of pin) for (let j = 0; j < 3; j++) { s2.p[i*3+j] = P0[i*3+j]; s2.v[i*3+j] = 0; } };
const forces = () => mem.map(q => { const b = s2.beams[q.bi], a3 = b.a*3, b3 = b.b*3; let dx = s2.p[b3]-s2.p[a3], dy = s2.p[b3+1]-s2.p[a3+1], dz = s2.p[b3+2]-s2.p[a3+2];
  const Ln = Math.hypot(dx, dy, dz) || 1e-9; dx /= Ln; dy /= Ln; dz /= Ln; const vrel = (s2.v[b3]-s2.v[a3])*dx + (s2.v[b3+1]-s2.v[a3+1])*dy + (s2.v[b3+2]-s2.v[a3+2])*dz;
  const Fb = b.broken ? 0 : ((b.tens && Ln <= b.L0) ? 0 : b.k * (Ln - b.L0) + b.c * vrel);
  return { bi: q.bi, F: Fb, share: Fb > 0 ? Fb / b.fy0 : -Fb / b.fc0, mode: Fb > 0 ? 'tension' : 'compression', L0: b.L0, Lr: b.Lr }; });
const cutNow = () => { const c = s2.clusterCuts().cuts.find(c => c.tag === ct.tag && c.kind === 'root'); return c ? 'cut rb ' + c.rb.toFixed(3) + ' rt ' + c.rt.toFixed(3) + ' Mb ' + c.Mb.toFixed(0) + ' Tq ' + c.Tq.toFixed(0) : '-'; };
const show = (lab, fs) => { console.log('  ' + lab + '; ' + cutNow());
  for (const f of fs) { const q = mem.find(m => m.bi === f.bi); console.log('    ' + f.bi + ' ' + tagOf(q.b.a) + '-' + tagOf(q.b.b) + ': F ' + f.F.toFixed(0) + ' N (' + f.mode + '), ' + f.share.toFixed(3) + ' of its own ' + (f.F > 0 ? 'fy0 ' + q.b.fy0.toFixed(0) : 'fc0 ' + q.b.fc0.toFixed(0)) + '; L0 now ' + f.L0.toFixed(5) + ' (as built ' + q.L0.toFixed(5) + ')'); } };
for (let f = 0; f < 30; f++) for (let ss = 0; ss < subN; ss++) { s2.step(dt, 1); clamp(); for (const i of free) for (let j = 0; j < 3; j++) s2.v[i*3+j] *= 0.995; }
const t0 = s2.t; let tEv = null, last = null, lastLab = '', printedBreak = false;
for (let f = 0; f < 12 * 60; f++) {
  let lam = tEv !== null ? 0 : Math.min(Infinity, o.rate * (s2.t - t0));
  for (let ss = 0; ss < subN; ss++) {
    if (tEv === null && lam > 0 && s2.damage().cl.length) lam = 0;
    for (const i of free) { const m = s2.m[i] * 9.81 * lam * dt; s2.impulse(i, 0, 0, m); }
    const before = forces(), bLab = 'frame ' + f + ' sub ' + ss + ' (before its step) lam ' + lam.toFixed(3);
    const nb0 = s2.damage().breaks;
    s2.step(dt, 1); clamp();
    if (!printedBreak && s2.damage().breaks > nb0) { printedBreak = true; console.log('  FIRST BREAK in frame ' + f + ' sub ' + ss + ': members ' + s2.damage().broken.slice(0, 3).join(', ') + '...; the forces in the substep before (the state its step read):'); show(bLab, before); }
  }
  if (frames.includes(f)) show('end of frame ' + f + ' (t ' + (s2.t - t0).toFixed(5) + ' s, lam ' + lam.toFixed(3) + ')', forces());
  if (tEv === null && s2.damage().cl.length) tEv = s2.t;
  if (tEv !== null && s2.t - tEv > 0.5) break;
}
