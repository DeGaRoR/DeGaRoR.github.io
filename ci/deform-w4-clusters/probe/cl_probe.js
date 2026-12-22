#!/usr/bin/env node
// READ-ONLY PROBE (job deform-w4-clusters; not committed to the game): re-runs a _dmg_clusters_check.js section-4 pull
// with the check's own rig (pinPull + the pull's set-up, copied verbatim from tools/_dmg_clusters_check.js at 8dec759d6;
// the check itself is NOT required) and prints, substep by substep, every member that breaks: its order, the frame and
// substep, sim time from the pull's start, the member's index / cls / end-node tags / how-code, and whether it is in the
// cut's own members (X), in the cut's group (t0/t1), or in another group / bay. Also every DMG.cl event.
// Run from flyDiy/: node <path>/cl_probe.js <key> <fin|rodroot|rodstation|rodtwist|float> [tag]
'use strict';
const path = require('path');
const FD = process.cwd();
const L = require(path.join(FD, 'tools/_treecrash_lib.js'));
L.BUILDS.twinBoom = { label: 'twin boom (FIXTURE, report only)', build: 'tools/fixtures/test_copies/build_v8_twin-boom_2026-09-11.json' };
const [k, which, onlyTag] = process.argv.slice(2);
const cutsOf = sim => sim.clusterCuts();
const findCut = (sim, tag, kind) => cutsOf(sim).cuts.find(c => c.tag === tag && c.kind === kind);
function freeOf(def, ct, extraCut) {
  const Xs = new Set(ct.X.concat(extraCut || [])), adj = def.nodes.map(() => []);
  def.beams.forEach((b, bi) => { if (!Xs.has(bi)) { adj[b.a].push(b.b); adj[b.b].push(b.a); } });
  const free = new Set(ct.P), q = [...ct.P];
  while (q.length) { const i = q.pop(); for (const j of adj[i]) if (!free.has(j)) { free.add(j); q.push(j); } }
  return free;
}
const HOW = ['?', 'tension', 'kink', 'fold', 'ragged', 'group', 'cut', 'core', 'gate'];
function pinPullTrace(k, o, info) {
  const C = L.core(), def = L.defOf(k, o.probe ? { probe: true } : null), sim = C.makeSim(def, null); sim.reset(0);
  const sub = def.params.substepsTrue || def.params.substeps || 24, dt = 1 / 60 / sub;
  const free = o.free, P0 = Float64Array.from(sim.p), pin = [];
  for (let i = 0; i < sim.n; i++) if (!free.has(i) || (o.hold && o.hold.includes(i))) pin.push(i);
  const clamp = () => { for (const i of pin) for (let j = 0; j < 3; j++) { sim.p[i*3+j] = P0[i*3+j]; sim.v[i*3+j] = 0; } };
  const log = []; let nB = 0, nC = 0;
  const grpOfBeam = {}; (def.parts && def.parts.dmg && def.parts.dmg.groups || []).forEach(G => G.t0.concat(G.t1).forEach(bi => { (grpOfBeam[bi] = grpOfBeam[bi] || []).push(G.key); }));
  const watchB = (fr, s, phase, lam) => {
    const D = sim.damage();
    while (nB < D.broken.length) { const bi = D.broken[nB++], b = def.beams[bi];
      log.push({ order: nB, frame: fr, sub: s, phase, t: +(sim.t - (info.t0 || 0)).toFixed(5), lam, bi, cls: b.cls, a: def.nodes[b.a].tag, b: def.nodes[b.b].tag,
                 how: HOW[D.how ? D.how[bi] : 0] || D.how[bi], inX: info.X.has(bi), inGrp: info.G.has(bi), groups: grpOfBeam[bi] || [] }); }
    while (nC < D.cl.length) { const e = D.cl[nC++]; log.push({ CL: true, frame: fr, sub: s, phase, t: +(sim.t - (info.t0 || 0)).toFixed(5), tag: e.tag, cut: e.cut, why: e.why, ratio: e.ratio, grp: e.grp, Mb: e.Mb, T: e.T }); }
  };
  let tEv = null;
  for (let f = 0; f < 30; f++) for (let s = 0; s < sub; s++) { sim.step(dt, 1); clamp(); for (const i of free) for (let j = 0; j < 3; j++) sim.v[i*3+j] *= 0.995; watchB(f - 30, s, 'settle', 0); }
  const t0 = sim.t; info.t0 = t0;
  for (let f = 0; f < (o.secs || 6) * 60; f++) {
    let lam = tEv !== null && !o.keep ? 0 : Math.min(o.cap || Infinity, o.rate * (sim.t - t0));
    for (let s = 0; s < sub; s++) {
      if (tEv === null && !o.keep && lam > 0 && sim.damage().cl.length) lam = 0;
      if (o.body) for (const i of (o.bodyOn || free)) { const m = sim.m[i] * 9.81 * lam * dt; sim.impulse(i, o.body[0] * m, o.body[1] * m, o.body[2] * m); }
      if (o.loads) for (const [i, F] of o.loads) sim.impulse(i, F[0] * lam * dt, F[1] * lam * dt, F[2] * lam * dt);
      sim.step(dt, 1); clamp(); watchB(f, s, 'pull', lam);
    }
    { const c = cutsOf(sim).cuts.find(c => c.tag === info.tag && c.kind === info.kind); if (c && (f % 10 === 0 || tEv !== null || (sim.damage().cl.length && tEv === null))) log.push({ TR: true, frame: f, t: +(sim.t - t0).toFixed(5), lam, rb: c.rb, rt: c.rt, Mb: c.Mb, Tq: c.Tq }); }
    const D = sim.damage();
    if (tEv === null && D.cl.length) { tEv = sim.t; if (o.hold) for (const i of o.hold) { const j = pin.indexOf(i); if (j >= 0 && free.has(i)) pin.splice(j, 1); } }
    if (tEv !== null && sim.t - tEv > (o.after || 0.5)) break;
    if (!L.finite(sim)) { log.push({ NONFINITE: true, frame: f }); break; }
  }
  const D = sim.damage();
  return { log, sub, dt, frames: Math.round((sim.t - t0) * 60), tEv: tEv === null ? null : tEv - t0, breaks: D.breaks, cl: D.cl.length };
}
const C = L.core(), def = L.defOf(k), sim = C.makeSim(def, null); sim.reset(0);
const X = cutsOf(sim), nd = i => def.nodes[i].p;
const jobs = [];
const add = (lab, tag, kind, mk, expect) => { const ct = findCut(sim, tag, kind); if (!ct) return; if (onlyTag && tag !== onlyTag) return; jobs.push({ lab, tag, kind, ct, o: mk(ct), expect }); };
const sameCls = ct => X.cuts.filter(q => q.kind === 'root' && q.cls === ct.cls).flatMap(q => q.X);
if (which === 'fin') for (const c of X.cuts.filter(c => c.cls === 'fin' && c.kind === 'root'))
  add('the ' + c.tag + ' pulled sideways (n g on the fin, ramped)', c.tag, 'root', ct => ({ free: new Set(ct.P), body: [0, 0, 1], lim: ct.Mu, secs: 12 }), { cut: 'root', why: 'bend' });
if (which === 'rodroot') for (const c of X.cuts.filter(c => (c.cls === 'rod' || c.cls === 'boom') && c.kind === 'root'))
  add('the ' + c.tag + ' loaded down at its tail', c.tag, 'root', ct => ({ free: freeOf(def, ct, sameCls(ct)), body: [0, -1, 0], bodyOn: ct.cls === 'boom' ? new Set(ct.P) : null, lim: ct.Mu, secs: 12 }), { cut: 'root', why: 'bend' });
const tipOf = cd => cd.rings[cd.rings.length - 1].concat(cd.cls === 'rod' ? cd.nodes.filter(i => /^TP/.test(def.nodes[i].tag)) : []);
if (which === 'rodstation') for (const c of X.cuts.filter(c => c.kind === 'station')) {
  const cd = def.clusters.find(q => q.tag === c.tag), k0 = cd.dmg.station, up = cd.rings[k0], dn = tipOf(cd);
  add('the ' + c.tag + ' levered at its station', c.tag, 'station', () => { const rootCut = findCut(sim, c.tag, 'root'), free = freeOf(def, rootCut, sameCls(rootCut));
    return { free, loads: up.map(i => [i, [0, 1500 / up.length, 0]]).concat(dn.map(i => [i, [0, -1000 / dn.length, 0]])), lim: c.Mu, secs: 12, part: c.P }; }, { cut: 'station', why: 'bend' });
}
if (which === 'rodtwist') for (const c of X.cuts.filter(c => c.cls === 'rod' && c.kind === 'root')) {
  const cd = def.clusters.find(q => q.tag === c.tag), ring = cd.rings[cd.rings.length - 1], a0 = nd(cd.dmg.ax[0]), a1 = nd(cd.dmg.ax[1]);
  const ax = [a1[0] - a0[0], a1[1] - a0[1], a1[2] - a0[2]], la = Math.hypot(...ax); for (let j = 0; j < 3; j++) ax[j] /= la;
  const cen = [0, 1, 2].map(j => ring.reduce((s, i) => s + nd(i)[j], 0) / ring.length);
  const loads = ring.map(i => { const r = [0, 1, 2].map(j => nd(i)[j] - cen[j]), d = r[0] * ax[0] + r[1] * ax[1] + r[2] * ax[2];
    for (let j = 0; j < 3; j++) r[j] -= d * ax[j];
    const t = [ax[1] * r[2] - ax[2] * r[1], ax[2] * r[0] - ax[0] * r[2], ax[0] * r[1] - ax[1] * r[0]], r2 = r[0] ** 2 + r[1] ** 2 + r[2] ** 2;
    return [i, t.map(x => 1000 * x / r2 / ring.length)]; });
  add('the ' + c.tag + ' twisted', c.tag, 'root', ct => ({ free: freeOf(def, ct), loads, lim: ct.T, Mper: 1000, secs: 12 }), { why: 'twist' });
}
if (which === 'float') for (const c of X.cuts.filter(c => c.cls === 'float')) {
  const cd = def.clusters.find(q => q.tag === c.tag), bow = cd.dmg.ax[0], st = cd.dmg.ax[1];
  const ax = [nd(st)[0] - nd(bow)[0], 0, nd(st)[2] - nd(bow)[2]], la = Math.hypot(...ax);
  add('the ' + c.tag + ' dug in', c.tag, 'root', ct => ({ free: new Set(ct.P), loads: [[bow, [1000 * ax[0] / la, 1000, 1000 * ax[2] / la]]], lim: ct.Mu, secs: 12 }), { cut: 'root' });
}
console.log('build ' + k + ' (' + def.beams.length + ' members); clusters: ' + def.clusters.map(c => c.tag + '/' + c.cls + (c.dmg ? '' : ' (no dmg)')).join(', '));
console.log('cuts: ' + X.cuts.map(c => c.tag + ' ' + c.kind + ' grp=' + (c.grp || '-') + ' X=[' + c.X.join(',') + ']').join('; '));
if (!jobs.length) console.log('NO PULL of kind ' + which + ' on this build (no matching cut)');
for (const J of jobs) {
  const o = J.o, ct = J.ct;
  if (!o.rate && o.Mper) o.rate = o.lim / o.Mper / 3;
  if (!o.rate) {
    const refN = ct.kind === 'station' ? def.clusters.find(q => q.tag === J.tag).rings[def.clusters.find(q => q.tag === J.tag).dmg.station] : ct.P;
    const rc = [0, 1, 2].map(j => refN.reduce((a, i) => a + def.nodes[i].p[j], 0) / refN.length);
    const lev = i => Math.hypot(def.nodes[i].p[0] - rc[0], def.nodes[i].p[1] - rc[1], def.nodes[i].p[2] - rc[2]);
    let Mper = 0;
    if (o.body) for (const i of (o.bodyOn || o.free)) Mper += sim.m[i] * 9.81 * lev(i);
    if (o.loads) for (const [i, F] of o.loads) Mper += Math.hypot(...F) * lev(i);
    o.rate = o.lim / Math.max(1e-9, Mper) / 3;
  }
  const grp = ct.grp ? def.parts.dmg.groups.find(G => G.key === ct.grp) : null;
  const info = { tag: J.tag, kind: J.kind, X: new Set(ct.X), G: new Set(grp ? grp.t0.concat(grp.t1) : []) };
  const r = pinPullTrace(k, o, info);
  console.log('\nPULL: ' + J.lab + '  (the check expects: cut ' + (J.expect.cut || 'any') + ', why ' + (J.expect.why || 'any') + '; the intended cut ' + J.tag + ' ' + J.kind + ', its group ' + (ct.grp || 'none (its bay)') + ', X = ' + ct.X.length + ' members, limits Mu ' + ct.Mu.toFixed(0) + ' / Mv ' + ct.Mv.toFixed(0) + ' / T ' + ct.T.toFixed(0) + ' N.m)');
  console.log('  rig: ' + r.sub + ' substeps a frame (dt ' + r.dt.toExponential(3) + ' s), ramp rate ' + o.rate.toExponential(4) + ' per s; frames run ' + r.frames + '; first cluster event at ' + (r.tEv == null ? 'NONE' : r.tEv.toFixed(4) + ' s') + '; breaks total ' + r.breaks + '; cluster events ' + r.cl);
  for (const e of r.log) {
    if (e.TR) console.log('  trace  frame ' + e.frame + ' t ' + e.t + ' s lam ' + (+e.lam).toFixed(3) + ': cut rb ' + e.rb.toFixed(3) + ' (bend/limit), rt ' + e.rt.toFixed(3) + ' (twist/limit), Mb ' + e.Mb.toFixed(0) + ', Tq ' + e.Tq.toFixed(0));
    else if (e.CL) console.log('  CLUSTER EVENT  frame ' + e.frame + ' sub ' + e.sub + ' t ' + e.t + ' s: ' + e.tag + ' ' + e.cut + ' by ' + e.why + ' (ratio ' + (e.ratio == null ? '-' : (+e.ratio).toFixed(3)) + ', Mb ' + (e.Mb || 0).toFixed(0) + ', T ' + (e.T || 0).toFixed(0) + ', grp ' + (e.grp || '-') + ')');
    else if (e.NONFINITE) console.log('  NON-FINITE at frame ' + e.frame);
    else console.log('  #' + e.order + '  frame ' + e.frame + ' sub ' + e.sub + ' (' + e.phase + ') t ' + e.t + ' s lam ' + (+e.lam).toFixed(3) + ': member ' + e.bi + ' ' + e.cls + ' ' + e.a + '-' + e.b + ', how ' + e.how + '; ' + (e.inX ? 'IN the cut X' : e.inGrp ? 'in the cut\'s group' : 'OUTSIDE the cut (groups: ' + (e.groups.join(',') || 'none') + ')'));
  }
}
