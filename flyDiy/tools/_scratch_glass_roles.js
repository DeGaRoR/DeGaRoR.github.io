// SCRATCH, never for master (REDS for A0, 10 Dec): glass members by ROLE against 180 MPa at 5.7 g, and the load test with webs and skins at 180.
// node tools/_scratch_glass_roles.js [--nocert]      (from flyDiy/)
'use strict';
const fs = require('fs'), path = require('path');
const L = require('./_treecrash_lib.js'), C = L.core(), LB = require('./_load_build.js');
const f = (x, n) => (x == null || !isFinite(x) ? String(x) : (+x).toFixed(n == null ? 0 : n));
const NOCERT = process.argv.includes('--nocert');
const J = p => LB.loadBuild(p).spec, gen = br => { const s = JSON.parse(JSON.stringify(C.GEN_DEFAULT)); s.fuselage.material = 'glass'; s.bracing.type = br; return s; };
const P = { 'GATE LOAD glass strut': () => gen('strut'), 'GATE LOAD glass cantilever': () => gen('cantilever'), electric_trainer: () => J('builds/candidates/electric_trainer.json'), ls4: () => J('builds/candidates/ls4_2026-11.json'),
  garage_touring_prototype: () => J('builds/player/garage_touring_prototype_2026-12-04.json'), pipistrel_starter: () => J('builds/player/pipistrel_starter_2026-12-04.json'), composite_jodel: () => J('tools/fixtures/test_copies/composite_jodel_2026-10-07.json') };
// the ROLE, from what the generator joins (61_gen_frame mkWing): a spar's own nodes along the span = a CAP (upper WF-WF / WR-WR, lower WB-WB at one x);
// upper to lower node = a WEB (posts, front and rear web, the cell's diagonals); front to rear on one face = SKIN (ribs, plan diagonals)
function role(def, b) {
  const A = def.nodes[b.a], B = def.nodes[b.b], W = t => /^W[FRB]/.test(t || ''), lo = t => /^WB/.test(t || '');
  if (b.cls === 'tail') return 'tail';
  if (b.cls === 'gear') return 'gear';
  if (b.cls !== 'wing') return 'body';
  if (!W(A.tag) || !W(B.tag)) return W(A.tag) || W(B.tag) ? 'wing to body' : 'wing other';
  if (lo(A.tag) !== lo(B.tag)) return 'web';
  const dx = Math.abs(A.p[0] - B.p[0]), dz = Math.abs(A.p[2] - B.p[2]);
  if (A.tag === B.tag && !lo(A.tag)) return 'cap';
  return lo(A.tag) && dz > 1e-6 && dx < 0.35 * dz && sameSpar(def, A, B) ? 'cap' : 'skin';
}
// a lower node belongs to the spar whose upper node stands over it (the same x and z)
function sparOf(def, N) { let best = null, d = 1e9; for (const q of def.nodes) if ((q.tag === 'WF' || q.tag === 'WR') && (q.plane || 0) === (N.plane || 0)) { const e = Math.hypot(q.p[0] - N.p[0], q.p[2] - N.p[2]); if (e < d) { d = e; best = q.tag; } } return best; }
const sameSpar = (def, A, B) => sparOf(def, A) === sparOf(def, B);
const tell = (def, i, s) => { const b = def.beams[i], A = def.nodes[b.a], B = def.nodes[b.b]; return '#' + i + ' ' + A.tag + '(' + A.p.map(v => f(v, 2)) + ')-' + B.tag + '(' + B.p.map(v => f(v, 2)) + ') A ' + f(b.A * 1e6) + ' mm2 ' + s; };
function table(title, def, roles, sig) {
  console.log(' -- ' + title);
  const by = {}; def.beams.forEach((b, i) => { if (b.mat !== 'glass' || !(b.A > 0)) return; (by[roles[i]] = by[roles[i]] || []).push([sig[i], i]); });
  for (const r in by) { const q = by[r].sort((a, b) => b[0] - a[0]), n = x => q.filter(v => v[0] > x).length;
    console.log('    ' + r.padEnd(13) + ' members ' + String(q.length).padStart(3) + ' | compression over 180: ' + n(180) + ', over 210: ' + n(210) + ', over 255: ' + n(255) + ', over 300: ' + n(300) + ' | highest ' + f(q[0][0]) + ' MPa');
    for (const [s, i] of q.slice(0, 3)) if (s > 120) console.log('        ' + tell(def, i, f(s) + ' MPa')); }
}
// the load test on the rig as GATE LOAD runs it, damage ON, with a limit per role
const CR = C.GEN_CRASH; for (const [k, v] of [['glassS', 180e6], ['glass255', 255e6], ['glass210', 210e6]]) CR[k] = Object.assign({}, CR.glass, { cy: v });
function rig(spec, def0, roles, map, nom) {
  const scat = CR.glass.scat; for (const k of ['glass', 'glassS', 'glass255', 'glass210']) CR[k].scat = nom ? 1e-12 : scat;
  const def = Object.assign({}, def0, { params: Object.assign({}, def0.params, { damage: true }), beams: def0.beams.map((b, i) => b.mat === 'glass' ? Object.assign({}, b, { mat: map(roles[i]) }) : Object.assign({}, b)) });
  const sim = C.makeSim(def, null); sim.reset(0);
  const R = C.makeLoadTest(sim, def, { surface: 'wing', limit: 5.7, ult: 5.7, rampS: 3, holdS: 2, settleS: 4, material: spec.fuselage.material, wingMaterial: C.genSurfKey(spec, 'wing', 0) });
  if (!R.state.ok) return 'no rig: ' + R.state.why;
  let at = null; for (let t = 0; t < 1800 && !R.state.done; t++) { R.step(1 / 60); if (!at && sim.damage().breaks) at = R.state.n != null ? R.state.n : R.state.nz; }
  const D = sim.damage(), cnt = {}; sim.beams.forEach((b, i) => { if (b.broken) cnt[roles[i]] = (cnt[roles[i]] || 0) + 1; });
  for (const k of ['glass', 'glassS', 'glass255', 'glass210']) CR[k].scat = scat;
  return R.state.verdict + ', breaks ' + D.breaks + (D.firstBreak ? ', first ' + roles[D.firstBreak.beam] + ' ' + tell(def, D.firstBreak.beam, D.firstBreak.how || '') + ' at ' + f(at, 2) + ' g; broken by role ' + JSON.stringify(cnt) : '') + ', tip ' + f(R.state.tipPct, 2) + ' %';
}
console.log('glass row: cy ' + CR.glass.cy / 1e6 + ', ty ' + CR.glass.ty / 1e6 + ' MPa');
for (const k in P) try {
  const spec = P[k](), def = C.buildGen(JSON.parse(JSON.stringify(spec))), S = def.spec || spec, roles = def.beams.map(b => role(def, b)), mats = {};
  def.beams.forEach(b => { const q = (b.cls || '?') + ':' + b.mat; mats[q] = (mats[q] || 0) + 1; });
  console.log('\n== ' + k + ': fuselage ' + S.fuselage.material + ', wing built as ' + C.genSurfKey(S, 'wing', 0) + ', ' + f(def.nodes.reduce((s, n) => s + n.m, 0)) + ' kg | members ' + JSON.stringify(mats));
  // the static bench at 5.7 g, elastic, no member capped (genLoadStatic's own solve)
  const b0 = C.genCertBench(def, 0), bU = C.genCertBench(def, 5.7), kT = b => (b.kTrue != null ? b.kTrue : b.k), subs = (def.params && (def.params.substepsTrue || def.params.substeps)) || 24;
  let SY = null; const sys = () => SY || (SY = C.genCertSystem(def, { kOf: kT, sub: subs, pinned: b0.pinned, pos: b0.pos })), o = C.genCertForces(sys, bU.F);
  table('the wing on the bench at 5.7 g (static, elastic; converged ' + (o.conv < 1e-3) + '; the body is clamped, so its members read 0)', def, roles, def.beams.map((b, i) => b.A > 0 ? Math.max(0, -o[i]) / b.A / 1e6 : 0));
  if (!NOCERT) { const c = C.genCertify(def, { world: null }); if (c && c.Fc) table('the certificate, every case (flight, landing, taxi), limit load x 1.5', def, roles, def.beams.map((b, i) => b.A > 0 ? 1.5 * c.Fc[i] / b.A / 1e6 : 0)); }
  if (!Object.keys(mats).some(q => q === 'wing:glass')) { console.log(' -- no glass in the wing: the load test is not about glass'); continue; }
  for (const nom of [false, true]) for (const [t, m] of [['all 300 (today)', () => 'glass'], ['caps 300, the rest 180', r => r === 'cap' ? 'glass' : 'glassS'], ['caps 255, the rest 180', r => r === 'cap' ? 'glass255' : 'glassS'], ['caps 210, the rest 180', r => r === 'cap' ? 'glass210' : 'glassS'], ['all 180 (before)', () => 'glassS']])
    console.log(' rig 5.7 g, ' + (nom ? 'no scatter' : 'scatter') + ', ' + t.padEnd(24) + ': ' + rig(S, def, roles, m, nom));
} catch (e) { console.log('!! ' + k + ': ' + (e.stack || e).toString().slice(0, 500)); }
console.log('\ndone');
