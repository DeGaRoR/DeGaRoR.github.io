// sp_probe.js - deform-ls4spar: the LS4 (builds/candidates/ls4_2026-11.json as this side has it) with the cage row wgSparCap set in memory, then
// genFicheDestroy's own path restated (66_gen_cert / 6x_gen_fiche: damage on, genCertAttach, makeLoadTest destroy, ult 3 x GEN_LOAD_ULT, ramp 12 s), to read
// besides its verdict the wing-root spar members' force when the rig's load n passes 5.3 g. Also C.genFicheDestroy itself (the verdict to report).
// The wgSparCap value goes to BOTH the cage row and spec.wings[0].sparCap (what _cage_join writes from the row; 61_gen_frame reads only that), absent at 1.
// node <path>/sp_probe.js <wgSparCap> [--nofiche]   (from flyDiy/ of the side)
'use strict';
const path = require('path'), fs = require('fs'), T = path.join(process.cwd(), 'tools');
const C = require(path.join(T, 'flight_core.js')), LB = require(path.join(T, '_load_build.js'));
const X = +process.argv[2], FILE = 'builds/candidates/ls4_2026-11.json', f = (x, n = 2) => (x == null || !isFinite(x)) ? String(x) : (+x).toFixed(n);
const t0 = Date.now();
const spec0 = LB.gameSpec(JSON.parse(fs.readFileSync(FILE, 'utf8')));
const was = spec0.cage && spec0.cage.wgSparCap, wasW = Array.isArray(spec0.wings) && spec0.wings[0] ? spec0.wings[0].sparCap : undefined;
// the cage row AND what _cage_join writes from it (wings[0].sparCap, absent at 1) - the runtime (61_gen_frame) reads only the latter
spec0.cage = Object.assign({}, spec0.cage, { wgSparCap: X });
if (Array.isArray(spec0.wings) && spec0.wings[0]) { spec0.wings[0] = Object.assign({}, spec0.wings[0]); if (X > 1) spec0.wings[0].sparCap = X; else delete spec0.wings[0].sparCap; }
const def0 = C.buildGen(C.genMigrateSpec(spec0)), tag = i => def0.nodes[i].tag || '';
const mass = def0.nodes.reduce((s, q) => s + q.m, 0);
// the wing-root spar members: cls wing, both ends wing spar nodes of one kind (WF-WF front, WR-WR rear), the pair nearest the root on each side
const isSpar = b => b.cls === 'wing' && /^W[FR]$/.test(tag(b.a)) && tag(b.a) === tag(b.b);
const az = b => Math.max(Math.abs(def0.nodes[b.a].p[2]), Math.abs(def0.nodes[b.b].p[2]));
const sp = def0.beams.map((b, i) => [i, b]).filter(([, b]) => isSpar(b));
const zmin = Math.min(...sp.map(([, b]) => az(b)));
const root = sp.filter(([, b]) => az(b) <= zmin + 1e-6).map(([i]) => i);
// the destroy rig (genFicheDestroy's setup)
const S = def0.spec || {}, U = C.GEN_LOAD_ULT;
const def = Object.assign({}, def0, { params: Object.assign({}, def0.params, { damage: true }) });
let tc = Date.now(); C.genCertAttach(def, { world: null }); tc = (Date.now() - tc) / 1000;
const sim = C.makeSim(def, null); sim.reset(0);
const cfg = { material: (S.fuselage && S.fuselage.material) || undefined, wingMaterial: typeof C.genSurfKey === 'function' ? C.genSurfKey(S, 'wing', 0) : undefined, destroy: true, ult: 3 * U, rampS: 4 * 3 };
const rig = C.makeLoadTest(sim, def, cfg);
if (!rig.state.ok) { console.log('RIG REFUSED ' + rig.state.why); process.exit(0); }
let frames = 0, at53 = null;
const Fof = i => { const b = sim.beams[i]; return (b.tens && b.strain < 0) ? 0 : b.k * b.strain * b.L0; };
while (!rig.state.done && frames < 60 * 120) { rig.step(1 / 60); frames++; if (!at53 && rig.state.phase !== 'settle' && rig.state.n >= 5.3) at53 = { n: rig.state.n, F: root.map(Fof) }; }
const st = rig.state, D = sim.damage(), fb = D.firstBreak;
const g = st.brokeAt != null ? st.brokeAt : st.breakAt;
console.log('wgSparCap ' + X + ' (card had cage ' + was + ', wings[0].sparCap ' + wasW + '; def wings[0].sparCap now ' + (def0.spec && def0.spec.wings && def0.spec.wings[0] ? def0.spec.wings[0].sparCap : '-') + '): mass ' + f(mass, 1) + ' kg; cert attached ' + f(tc, 1) + ' s (limit ' + (def.cert && def.cert.limit) + ', ult ' + (def.cert && def.cert.ult) + ')');
console.log('  rig: verdict "' + st.verdict + '"; yieldAt ' + f(st.yieldAt) + ' breakAt ' + f(st.breakAt) + ' brokeAt ' + f(st.brokeAt) + ' g, broke key ' + st.brokeKey + ' seam ' + st.brokeSeam);
console.log('  first break: ' + (fb ? 'beam ' + fb.beam + ' ' + tag(def.beams[fb.beam].a) + '-' + tag(def.beams[fb.beam].b) + ' cls ' + fb.cls + ' seam ' + (fb.seam || '-') + ' (' + fb.how + ')' : 'none'));
console.log('  wing-root spar members (cls wing, WF-WF / WR-WR, innermost, |z| <= ' + f(zmin, 3) + ' m):');
root.forEach((i, j) => { const b = sim.beams[i]; console.log('    ' + i + ' ' + tag(def.beams[i].a) + '-' + tag(def.beams[i].b) + ' A ' + (def.beams[i].A || 0).toExponential(3) + ' m2: fu ' + f(b.fu / 1e3) + ' kN, fy0 ' + f(b.fy0 / 1e3) + ' fc0 ' + f(b.fc0 / 1e3) + ' kN; cert Ft ' + f(def.cert.Ft[i] / 1e3) + ' Fc ' + f(def.cert.Fc[i] / 1e3) + ' kN; force at ' + (at53 ? f(at53.n) : '-') + ' g: ' + (at53 ? f(at53.F[j] / 1e3) + ' kN (' + f(100 * Math.abs(at53.F[j]) / (at53.F[j] >= 0 ? b.fu : (b.fc0 || b.fu)), 0) + ' % of its cap)' : 'not reached')); });
let fiche = null;
if (!process.argv.includes('--nofiche')) { const d = C.genFicheDestroy(def0, {}); fiche = { verdict: d.verdict, brokeAt: d.brokeAt, breakAt: d.breakAt, firstBreak: d.firstBreak }; console.log('  C.genFicheDestroy: verdict "' + d.verdict + '", breakAt ' + f(d.breakAt) + ', brokeAt ' + f(d.brokeAt) + ', first ' + JSON.stringify(d.firstBreak)); }
console.log('RESULT ' + JSON.stringify({ x: X, mass, g, verdict: st.verdict, fb: fb ? { beam: fb.beam, tags: tag(def.beams[fb.beam].a) + '-' + tag(def.beams[fb.beam].b), cls: fb.cls, seam: fb.seam } : null, root, fiche, s: (Date.now() - t0) / 1000 }));
