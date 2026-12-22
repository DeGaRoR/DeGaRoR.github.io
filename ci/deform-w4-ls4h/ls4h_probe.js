// ci/deform-w4-ls4h/ls4h_probe.js (ls4f's probe + each case's load steps: out.steps, round 3's mark)
// was ci/deform-w4-ls4f/ls4f_probe.js - a node PROBE (no gate): the LS4 (card 97, builds/candidates/ls4_2026-11.json) on one ref.
// Run from flyDiy/ of that ref (built):  node <path>/ls4f_probe.js A   (own-caps bench + its own certificate's destroy)
//                                        node <path>/ls4f_probe.js B   (destroy, genLoadStatic, cert.unconv, cert time)
// The core: that ref's tools/flight_core.js compiled IN MEMORY with one instrumentation edit (put() reports each static
// case's solve to globalThis.__PUT: conv, res when the core has it, iters) - nothing on disk is changed.
'use strict';
const path = require('path'), fs = require('fs'), Module = require('module');
const ROOT = process.cwd(), T = path.join(ROOT, 'tools');
const LB = require(path.join(T, '_load_build.js'));
const MODE = process.argv[2];
const f = (x, n = 3) => (x == null || !isFinite(x)) ? String(x) : (Math.abs(x) >= 1e4 || (Math.abs(x) < 1e-3 && x !== 0) ? (+x).toExponential(n) : (+x).toFixed(n));
const clsOf = b => b.cls || (b.gear ? 'gear' : 'chassis');
const kT = b => (b.kTrue != null ? b.kTrue : b.k);
let src = fs.readFileSync(path.join(T, 'flight_core.js'), 'utf8');
for (const [o, n] of [['const put = (name, Fb) => { if (!Fb) return;', 'const put = (name, Fb) => { if (globalThis.__PUT) globalThis.__PUT(name, Fb); if (!Fb) return;']]) {
  const k = src.split(o).length - 1; if (k !== 1) throw new Error('anchor x' + k + ': ' + o); src = src.replace(o, () => n); }
const fn = path.join(T, 'flight_core_ls4h'); const m = new Module(fn, module); m.filename = fn; m.paths = Module._nodeModulePaths(T); m._compile(src, fn);
const C = m.exports;
const tagOf = (def, b) => b.a + '(' + (def.nodes[b.a].tag || '-') + ')-' + b.b + '(' + (def.nodes[b.b].tag || '-') + ')';
const FILE = 'builds/candidates/ls4_2026-11.json';
const lb = LB.loadBuild(FILE);
const spec0 = C.genMigrateSpec(lb.spec);
const def = C.buildGen(JSON.parse(JSON.stringify(spec0)));
let mSum = 0; def.nodes.forEach(n => { mSum += n.m || 0; });
console.log('LS4 card 97 (' + FILE + ') on ' + MODE + ': cage.wgSparCap ' + (lb.spec.cage && lb.spec.cage.wgSparCap) + ', migrated wings[0].sparCap ' + spec0.wings[0].sparCap + ', tail.drawn ' + spec0.tail.drawn + '; nodes ' + def.nodes.length + ' beams ' + def.beams.length + '; rest mass (sum of node masses) ' + f(mSum, 2) + ' kg' + (def.mass != null ? ', def.mass ' + f(def.mass, 2) : '') + (def.params && def.params.mass != null ? ', params.mass ' + f(def.params.mass, 2) : ''));
function certAndDestroy(label) {
  const puts = []; globalThis.__PUT = (name, Fb) => puts.push(Fb ? { name, conv: Fb.conv, res: Fb.res, iters: Fb.iters, steps: Fb.steps || 0 } : { name, nul: true });
  let t0 = Date.now(); const cert = C.genCertify(def); delete globalThis.__PUT; const ms = Date.now() - t0;
  const bad = puts.filter(p => !p.nul && !(p.conv < 1e-3));
  console.log(label + ': genCertify ' + ms + ' ms, v ' + cert.v + ', limit ' + cert.limit + ' ult ' + cert.ult + '; static case solves ' + puts.filter(p => !p.nul).length + ', conv >= 1e-3: ' + bad.length + (bad.length ? ' [' + bad.map(p => p.name + ' conv ' + f(p.conv, 4) + (p.res != null ? ' res ' + f(p.res, 3) : '') + ' it ' + p.iters).join('; ') + ']' : ''));
  const u = cert.unconv || null;
  console.log(label + ': cert.unconv ' + (u ? Object.keys(u).length + ' [' + Object.entries(u).map(([k, v]) => k + ' conv ' + f(v.conv, 4) + ' res ' + f(v.res, 3) + ' it ' + v.iters).join('; ') + ']' : '(absent)'));
  const stp = puts.filter(p => !p.nul && p.steps); console.log(label + ': load-stepped cases ' + stp.length + (stp.length ? ' [' + stp.map(p => p.name + ' steps ' + p.steps + ' conv ' + f(p.conv, 4) + ' res ' + f(p.res, 3) + ' it ' + p.iters).join('; ') + ']' : ''));
  const its = puts.filter(p => !p.nul).map(p => p.iters); console.log(label + ': solve rounds max ' + Math.max(...its) + ', past 60: ' + its.filter(x => x > 60).length);
  t0 = Date.now(); const FD = C.genFicheDestroy(def, { cert }); const msD = Date.now() - t0;
  const DS = C.makeSim(Object.assign({}, def, { cert, params: Object.assign({}, def.params, { damage: true }) }), null); DS.reset(0);
  let fb = null; if (FD.firstBreak && FD.firstBreak.beam >= 0) { const i = FD.firstBreak.beam, b = def.beams[i], d = DS.beams[i]; fb = { i, tags: tagOf(def, b), cls: clsOf(b), seam: b.seam || null, A_mm2: b.A * 1e6, fu_kN: d.fu / 1000, fc0_kN: d.fc0 / 1000, how: FD.firstBreak.how }; }
  console.log(label + ': genFicheDestroy ' + msD + ' ms ' + JSON.stringify({ verdict: FD.verdict, yieldAt: FD.yieldAt, breakAt: FD.breakAt, brokeAt: FD.brokeAt, brokeKey: FD.brokeKey, brokeSeam: FD.brokeSeam, nBroken: FD.broken && FD.broken.length }) + ' first ' + JSON.stringify(fb));
  return { cert, FD, fb };
}
if (MODE === 'A') {
  console.log('\n== (1) THE BENCH ON OWN CAPS (no certificate): genLoadStatic\'s system at 1 / 2 / 3 g; caps fu / fc0 of a damage-on sim, cert null');
  const st = C.genLoadStations(def, 0), semi = Math.abs(def.nodes[st[st.length - 1].f].p[2]);
  const b0 = C.genCertBench(def, 0); let SY = null; const sys = () => SY || (SY = C.genCertSystem(def, { kOf: kT, sub: def.params.substepsTrue || def.params.substeps, pinned: b0.pinned, pos: b0.pos }));
  const DSo = C.makeSim(Object.assign({}, def, { cert: null, params: Object.assign({}, def.params, { damage: true }) }), null); DSo.reset(0);
  const sol = {}; for (const nz of [1, 2, 3]) { sol[nz] = C.genCertForces(sys, C.genCertBench(def, nz).F); console.log('bench nz ' + nz + ': iters ' + sol[nz].iters + ' conv ' + f(sol[nz].conv) + ' m'); }
  const HI = sol[3].conv < 1e-3 ? 3 : (sol[2].conv < 1e-3 ? 2 : 3);   // the per-g pair: 1 g and the highest converged of 3 / 2 g
  console.log('semispan (the last load station\'s |z|) ' + f(semi, 3) + ' m; load per g from the 1 g and ' + HI + ' g solves (' + (HI === 3 ? '3 g converged, or neither 2 g nor 3 g did' : 'the 3 g solve did not converge') + '), g at cap linear from them');
  const wrow = bi => { const b = def.beams[bi], d = DSo.beams[bi], F1 = sol[1][bi], per = (sol[HI][bi] - F1) / (HI - 1), cap = per >= 0 ? d.fu : d.fc0, g = per !== 0 ? 1 + (Math.sign(per) * cap - F1) / per : Infinity;
    const eta = Math.abs(0.5 * (def.nodes[b.a].p[2] + def.nodes[b.b].p[2])) / semi;
    return { bi, g, txt: 'beam ' + bi + ' ' + tagOf(def, b) + ' ' + clsOf(b) + '/' + (b.seam || '-') + ' mat ' + b.mat + ' A ' + f(b.A * 1e6, 1) + ' mm2; F 1/2/3 g ' + f(F1 / 1000) + ' / ' + f(sol[2][bi] / 1000) + ' / ' + f(sol[3][bi] / 1000) + ' kN; per g ' + f(per / 1000) + ' kN (' + (per >= 0 ? 'T' : 'C') + '); cap ' + f(cap / 1000) + ' kN (fu ' + f(d.fu / 1000) + ' fc0 ' + f(d.fc0 / 1000) + '); at cap ' + f(g, 2) + ' g; eta ' + f(eta, 3) }; };
  const W = []; def.beams.forEach((b, bi) => { if (clsOf(b) === 'wing') { const r = wrow(bi); if (r.g > 0) W.push(r); } });
  W.sort((a, b) => a.g - b.g);
  console.log('the 8 wing members first to their own cap:'); W.slice(0, 8).forEach((r, k) => console.log('  #' + (k + 1) + ' ' + r.txt));
  const WANT = { 303: '63(WB)-43(WB)', 174: '43(WB)-44(WB)', 265: '63(WB)-64(WB)', 207: '52(WF)-53(WR)', 116: '32(WF)-33(WR)', 147: '33(WR)-43(WB)' };
  console.log('the always-listed members, matched by their end tags from ls4e (node index and tag at both ends, either order):');
  for (const [k, tg] of Object.entries(WANT)) {
    const [p, q] = tg.split('-'); const hits = []; def.beams.forEach((b, bi) => { const a = b.a + '(' + (def.nodes[b.a].tag || '-') + ')', c = b.b + '(' + (def.nodes[b.b].tag || '-') + ')'; if ((a === p && c === q) || (a === q && c === p)) hits.push(bi); });
    if (!hits.length) { console.log('  ' + k + ' ' + tg + ': NO MATCH'); continue; }
    for (const bi of hits) { const r = wrow(bi); const rank = W.findIndex(w => w.bi === bi); console.log('  ' + k + ' ' + tg + ' -> ' + r.txt + ' (rank ' + (rank + 1) + ')'); }
  }
  console.log('\n== (3) A\'s OWN CERTIFICATE AND THE BENCH TO DESTRUCTION');
  certAndDestroy('A');
} else if (MODE === 'B') {
  console.log('\n== (2) B: THE CERTIFICATE, THE BENCH TO DESTRUCTION, genLoadStatic');
  certAndDestroy('B');
  const S = def.spec, cfg = { material: (S.fuselage && S.fuselage.material) || undefined, wingMaterial: C.genSurfKey(S, 'wing', 0) };
  const t0 = Date.now(); const LS = C.genLoadStatic(Object.assign({}, def, { params: Object.assign({}, def.params, { damage: true }) }), cfg);
  console.log('genLoadStatic (damage forced on, ' + (Date.now() - t0) + ' ms): ' + JSON.stringify({ ok: LS.ok, why: LS.why, verdict: LS.verdict, limitPct: LS.limitPct, ultPct: LS.ultPct, ultYield: LS.ultYield, breakAt: LS.breakAt, breakFirst: LS.breakFirst }));
  if (LS.breakFirst && LS.breakFirst.bi >= 0) { const b = def.beams[LS.breakFirst.bi]; console.log('  first capped/broken: beam ' + LS.breakFirst.bi + ' ' + tagOf(def, b) + ' ' + clsOf(b) + '/' + (b.seam || '-') + ' ' + LS.breakFirst.how + ' at ' + LS.breakFirst.at + ' g'); }
} else throw new Error('mode A or B');
console.log('PROBE-END');
