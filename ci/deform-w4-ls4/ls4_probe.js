// ci/deform-w4-ls4/ls4_probe.js - a node PROBE (no gate) of the game's own LS4 (plane list n=97, LS4-alike, D-4LS4,
// builds/candidates/ls4_2026-11.json), loaded the way tools/glider_probe.js (claude/gliders-wip) loads it: the plane
// list's game chain (tools/_load_build.js loadBuild), then buildGen(genMigrateSpec(spec)).
// Run from flyDiy/:  node <path>/ls4_probe.js
// Uses only the core's own functions through tools/flight_core.js (90_node_exports.js).
'use strict';
const path = require('path');
const ROOT = process.cwd(), T = path.join(ROOT, 'tools');
const C = require(path.join(T, 'flight_core.js')), LB = require(path.join(T, '_load_build.js'));
const FILE = 'builds/candidates/ls4_2026-11.json';
const f = (x, n = 2) => (x == null || !isFinite(x)) ? '-' : (+x).toFixed(n);
const now = () => Date.now();

const lists = require(path.join(ROOT, 'builds/lists/plane_lists.json'));
const row = lists.planes.find(p => p.n === 97);
console.log('LIST n=97: ' + JSON.stringify({ name: row.name, reg: row.reg, file: row.file }));
if (row.file !== FILE) throw new Error('list n=97 file is ' + row.file);

const lb = LB.loadBuild(FILE);
if (lb.errors && lb.errors.length) console.log('LOAD errors: ' + JSON.stringify(lb.errors));
console.log('LOAD cached ' + lb.cached + ' key ' + lb.key);
const def = C.buildGen(C.genMigrateSpec(lb.spec));
const nb = def.beams.length, clsOf = b => b.cls || (b.gear ? 'gear' : 'chassis');
console.log('DEF nodes ' + def.nodes.length + ' beams ' + nb + ' damageOn(def) ' + C.genDamageOn(def) + ' category ' + (def.spec && def.spec.category));

// ---- (3) substeps and the flight box ----
console.log('\n== (3) SUBSTEPS');
console.log('params.substeps ' + def.params.substeps + ' params.substepsTrue ' + def.params.substepsTrue);
const soft = {};
def.beams.forEach(b => { if (b.kTrue != null) { const c = clsOf(b); soft[c] = (soft[c] || 0) + 1; } });
const nSoft = Object.values(soft).reduce((a, b) => a + b, 0);
console.log('kTrue present on ' + nSoft + ' beams; per class ' + JSON.stringify(soft));

// ---- (1) the certificate ----
console.log('\n== (1) CERTIFICATE (genCertify)');
let t0 = now();
const cert = C.genCertify(def);
console.log('genCertify ' + (now() - t0) + ' ms; v ' + cert.v + ' limit ' + cert.limit + ' g, ult ' + cert.ult + ' g, neg ' + f(cert.neg) + ' g, m ' + cert.m + ', cases ' + cert.names.length);
const dc = Object.assign({}, def, { cert, params: Object.assign({}, def.params, { damage: true }) });
const DS = C.makeSim(dc, null); DS.reset(0);
// the certificate's first member to go: each member's certified break over its limit envelope, x the limit
let first = null;
DS.beams.forEach((b, bi) => {
  const Ft = cert.Ft[bi], Fc = cert.Fc[bi];
  const gt = Ft > 0 && b.fu > 0 ? cert.limit * b.fu / Ft : Infinity, gc = Fc > 0 && b.fc0 > 0 ? cert.limit * b.fc0 / Fc : Infinity;
  const g = Math.min(gt, gc);
  if (!first || g < first.g) first = { g, bi, how: gt <= gc ? 'tension' : 'compression', by: gt <= gc ? cert.names[cert.byT[bi]] : cert.names[cert.byC[bi]],
    cls: clsOf(b), seam: b.seam || null, mat: b.mat, A: b.A, fu: b.fu, fc0: b.fc0, Ft, Fc };
});
console.log('CERT first member to go (min over members of limit x cap / limit envelope): beam ' + first.bi + ' ' + first.cls + ' seam ' + first.seam + ' mat ' + first.mat +
  ' A ' + f(first.A * 1e6, 1) + ' mm2, ' + first.how + ' at ' + f(first.g) + ' g; governing case ' + first.by + '; Ft_l ' + f(first.Ft / 1000, 3) + ' kN Fc_l ' + f(first.Fc / 1000, 3) + ' kN; fu ' + f(first.fu / 1000, 3) + ' kN fc0 ' + f(first.fc0 / 1000, 3) + ' kN');
// (1c) the members whose cap sits BELOW their own certified limit envelope (the stamp capped at the physics), worst first
{ const U = [];
  DS.beams.forEach((b, bi) => { const rt = cert.Ft[bi] > 0 && b.fu > 0 ? cert.Ft[bi] / b.fu : 0, rc = cert.Fc[bi] > 0 && b.fc0 > 0 ? cert.Fc[bi] / b.fc0 : 0;
    const r = Math.max(rt, rc); if (r > 1) U.push({ bi, r, how: rt >= rc ? 'T' : 'C', by: rt >= rc ? cert.names[cert.byT[bi]] : cert.names[cert.byC[bi]] }); });
  U.sort((a, b) => b.r - a.r);
  console.log('CERT members with limit envelope > cap (F_l / cap > 1): ' + U.length);
  for (const u of U.slice(0, 12)) { const b = DS.beams[u.bi]; console.log('  beam ' + u.bi + ' ' + clsOf(b) + ' seam ' + (b.seam || '-') + ' mat ' + b.mat + ' A ' + f(b.A * 1e6, 1) + ' mm2 ' + u.how + ' F_l/cap ' + f(u.r, 2) + ' (Ft_l ' + f(cert.Ft[u.bi] / 1000, 3) + ' kN, Fc_l ' + f(cert.Fc[u.bi] / 1000, 3) + ' kN, fu ' + f(b.fu / 1000, 3) + ' kN, fc0 ' + f(b.fc0 / 1000, 3) + ' kN) case ' + u.by); }
  const cs = {}; U.forEach(u => { cs[u.by] = (cs[u.by] || 0) + 1; }); console.log('  by governing case: ' + JSON.stringify(cs));
  for (const nm of ['elevUpD', 'elevDownD', 'elevUpDuL', 'elevUpDuR']) if (cert.aero && cert.aero[nm]) console.log('  aero ' + nm + ' ' + JSON.stringify(cert.aero[nm]));
  console.log('  cert.names ' + cert.names.join(','));
}
t0 = now();
const FD = C.genFicheDestroy(def, { cert });
console.log('CERT bench to destruction (genFicheDestroy, cert attached, ' + (now() - t0) + ' ms): ' + JSON.stringify({ ok: FD.ok, why: FD.why, verdict: FD.verdict, yieldAt: FD.yieldAt, breakAt: FD.breakAt, brokeAt: FD.brokeAt, brokeKey: FD.brokeKey, brokeSeam: FD.brokeSeam, breakFirst: FD.breakFirst, firstBreak: FD.firstBreak, firstYield: FD.firstYield, groups: FD.groups, nBroken: FD.broken && FD.broken.length, frames: FD.frames }));
if (FD.firstBreak && FD.firstBreak.beam >= 0) { const b = DS.beams[FD.firstBreak.beam]; console.log('  first break member: beam ' + FD.firstBreak.beam + ' cls ' + clsOf(b) + ' seam ' + b.seam + ' mat ' + b.mat + ' A ' + f(b.A * 1e6, 1) + ' mm2 fu ' + f(b.fu / 1000, 3) + ' kN fc0 ' + f(b.fc0 / 1000, 3) + ' kN'); }

console.log('\n== (1b) BENCH genLoadStatic (TRUE box; damage forced on: params.damage = true)');
const S = def.spec;
const cfg = { material: (S.fuselage && S.fuselage.material) || undefined, wingMaterial: C.genSurfKey(S, 'wing', 0) };
t0 = now();
const LS = C.genLoadStatic(Object.assign({}, def, { params: Object.assign({}, def.params, { damage: true }) }), cfg);
console.log('genLoadStatic ' + (now() - t0) + ' ms: ' + JSON.stringify({ ok: LS.ok, why: LS.why, verdict: LS.verdict, limitPct: LS.limitPct, ultPct: LS.ultPct, limitYield: LS.limitYield, ultYield: LS.ultYield, worstCls: LS.worstCls, worstBeam: LS.worstBeam, breakAt: LS.breakAt, breakFirst: LS.breakFirst }));
if (LS.breakFirst && LS.breakFirst.bi >= 0) { const b = def.beams[LS.breakFirst.bi]; console.log('  first capped/broken: beam ' + LS.breakFirst.bi + ' cls ' + clsOf(b) + ' seam ' + (b.seam || null) + ' mat ' + b.mat + ' how ' + LS.breakFirst.how + ' at ' + LS.breakFirst.at + ' g'); }
console.log('  (genLoadStatic builds its damage sim with cert: null - its caps are the members\' own D1a limits, not the certificate\'s)');
const LSd = C.genLoadStatic(def, cfg);
console.log('genLoadStatic as the def stands (params.damage ' + def.params.damage + '): verdict ' + LSd.verdict + ' breakAt ' + LSd.breakAt + ' breakFirst ' + JSON.stringify(LSd.breakFirst || null));

// ---- (2) 1 g level flight, static, true box ----
console.log('\n== (2) LEVEL FLIGHT, static, TRUE box (genCertAeroLoads trimmed + genCertForces on kTrue, substepsTrue, free); caps fu / fc0 of the cert-stamped damage sim');
const kT = b => (b.kTrue != null ? b.kTrue : b.k);
const SYS = C.genCertSystem(def, { kOf: kT, sub: def.params.substepsTrue || def.params.substeps, free: true });
const sysOf = () => SYS;
const PS = C.genCertProbeSim(def);
const shareOf = (F, bi) => { const b = DS.beams[bi]; return F >= 0 ? (b.fu > 0 ? F / b.fu : 0) : (b.fc0 > 0 ? -F / b.fc0 : 0); };
const solved = {};
for (const V of [33.6, 51]) for (const nz of [1, 1.3]) {
  const r = C.genCertAeroLoads(def, PS, { V, nz, trim: true, thr: 0 });
  const F = C.genCertForces(sysOf, r.F);
  solved[V + '/' + nz] = F;
  console.log('V ' + V + ' m/s nz ' + nz + ': alpha ' + f(r.alpha * 57.2958) + ' deg, de ' + f(r.de, 3) + ', converged ' + (F && f(F.conv, 6)));
}
const rowTxt = (bi, F) => { const b = DS.beams[bi]; return 'beam ' + String(bi).padStart(4) + ' ' + clsOf(b).padEnd(9) + ' seam ' + String(b.seam || '-').padEnd(8) + ' mat ' + String(b.mat).padEnd(10) +
  ' A ' + f(b.A * 1e6, 1).padStart(7) + ' mm2 fu ' + f(b.fu / 1000, 3).padStart(8) + ' kN fc0 ' + f(b.fc0 / 1000, 3).padStart(8) + ' kN F ' + f(F / 1000, 3).padStart(8) + ' kN ' + (F >= 0 ? 'T' : 'C') + ' share ' + f(shareOf(F, bi), 3); };
const counts = {};
for (const V of [33.6, 51]) {
  const F1 = solved[V + '/1'], F13 = solved[V + '/1.3'];
  const L = []; for (let bi = 0; bi < nb; bi++) { const s = shareOf(F1[bi], bi); if (s > 0.25) L.push([bi, s]); }
  L.sort((a, b) => b[1] - a[1]); counts[V] = L.length;
  console.log('\n-- V ' + V + ' m/s, 1 g: ' + L.length + ' members with load/cap > 0.25 (sorted by share; 1.3 g share in brackets)');
  for (const [bi] of L) console.log('  ' + rowTxt(bi, F1[bi]) + '  [1.3 g ' + f(shareOf(F13[bi], bi), 3) + ']');
  for (const [cls, seam] of [['tail', 'fitting'], ['wing', 'bond']]) {
    const C1 = []; for (let bi = 0; bi < nb; bi++) { const b = DS.beams[bi]; if (clsOf(b) === cls && b.seam === seam && F13[bi] > 0) C1.push(bi); }
    C1.sort((a, b) => shareOf(F13[b], b) - shareOf(F13[a], a));
    console.log('  top ' + cls.toUpperCase() + ' ' + seam + ' members in TENSION at 1.3 g (of ' + C1.length + '):');
    for (const bi of C1.slice(0, 4)) console.log('    ' + rowTxt(bi, F1[bi]) + '  | 1.3 g F ' + f(F13[bi] / 1000, 3) + ' kN share ' + f(shareOf(F13[bi], bi), 3));
  }
}
console.log('\nPROBE-END counts1g ' + JSON.stringify(counts));
