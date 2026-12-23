// tm_ring.js - deform-tailmodes (e): ring_k.js's step for any card. node ../ci/deform-tailmodes/tm_ring.js <build.json> <base|stabfit2|stabfit4|stabfit10|ringk4|ringk10> [--V=<m/s>] [--watch=a,b]
// (from flyDiy/). def = LB.gameSpec -> genMigrateSpec -> buildGen + C.genCertAttach (as arch_lib.newDef, for any file). Trim motor-off at V (default 1.3 Vs,
// Vs = C.machineSheet(def).Vs) with arch_lib.trimCapture (h 600, Tcap 30, Tavg 6, still air), then the variant's k written into sim.beams (as ring_k.js),
// every engine running, thr 1, controls frozen at the trim, 3 s. Watched: a pair of tail members (default: the top tail member of the lowest tail mode from
// tm_modes.js and its mirror partner); (Fa - Fb)/2 and (Fa + Fb)/2 every 10th substep; max per 0.5 s, spectrum (2-30 Hz) and band envelope (decay) as ring_k_extra.
// --hold: NOT the brief's frozen controls - the elevator holds the trim pitch (de = de_trim + 1.5 (th0 - pitch) - 0.25 q) and the ailerons the wings level
// (-1.2 roll - 0.4 p) through the 3 s (for a card whose frozen controls dive at full power).
// Also the stab's semichord at mid-span (the stab / vtail strip nearest t 0.5) and the washed speed over the stab, V + st.wash x sim.out.wash (mean, last 2 s).
'use strict';
const path = require('path'), fs = require('fs'), { execFileSync } = require('child_process');
const L = require('./arch_lib.js'), TL = require('./tm_lib.js'), C = L.C;
const argv = process.argv.slice(2), pos = argv.filter(a => !a.startsWith('--')), FILE = pos[0], VAR = pos[1] || 'base';
const arg = k => { const a = argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : null; };
const f = (x, n = 2) => (x == null || !isFinite(x)) ? String(x) : (+x).toFixed(n);
const def = C.buildGen(C.genMigrateSpec(L.LB.gameSpec(JSON.parse(fs.readFileSync(path.join(process.cwd(), FILE), 'utf8'))))); let tc = Date.now(); C.genCertAttach(def); tc = (Date.now() - tc) / 1000;
const tag = i => def.nodes[i].tag, FUS = /^(S\d|TP|BM)/;
const tailNode = new Uint8Array(def.nodes.length); def.beams.forEach(b => { if (b.cls !== 'tail') return; for (const i of [b.a, b.b]) if (!FUS.test(tag(i))) tailNode[i] = 1; });
const stabFit = def.beams.map(b => b.cls === 'tail' && b.seam === 'fitting' && tailNode[b.a] !== tailNode[b.b] && FUS.test(tag(tailNode[b.a] ? b.b : b.a)) && /^H/.test(tag(tailNode[b.a] ? b.a : b.b)));
// mirror partner of a member (nodes mirrored in z, the centreline axis tm_modes finds on these cards)
const P = def.nodes.map(q => q.p), mirN = i => P.findIndex(q => Math.abs(q[0] - P[i][0]) < 2e-3 && Math.abs(q[1] - P[i][1]) < 2e-3 && Math.abs(q[2] + P[i][2]) < 2e-3);
const mirB = bi => { const b = def.beams[bi], a2 = mirN(b.a), b2 = mirN(b.b); return def.beams.findIndex((x, j) => j !== bi && ((x.a === a2 && x.b === b2) || (x.a === b2 && x.b === a2))); };
let W2;
if (arg('watch')) W2 = arg('watch').split(',').map(Number);
else { const out = execFileSync('node', [path.join(__dirname, 'tm_modes.js'), FILE, '--quiet'], { encoding: 'utf8' }); const R = JSON.parse(out.split('\n').find(l => l.startsWith('RESULT ')).slice(7));
  const M = R.tail1 || R.tailMax, a = M.top[0][0]; W2 = [a, mirB(a)];
  console.log((R.tail1 ? 'lowest tail mode (tm_modes): ' + R.tail1.hz + ' Hz ' + R.tail1.shape : 'NO mode <= 40 Hz with tail >= 50 %; the most tail-heavy mode: ' + M.hz + ' Hz, tail ' + (100 * M.tail).toFixed(1) + ' %') + ', top ' + JSON.stringify(M.top)); }
const sheet = C.machineSheet(def), Vs = sheet.Vs, V = +(arg('V') || 1.3 * Vs);
const stabS = def.strips.filter(s => s.kind === 'stab' || s.kind === 'vtail'), tt = stabS.length ? stabS.slice().sort((a, b) => Math.abs(a.t - 0.5) - Math.abs(b.t - 0.5))[0].t : null;
const atMid = stabS.some(s => s.t == null) ? stabS : stabS.filter(s => Math.abs(s.t - tt) < 1e-6), b = atMid.length ? atMid.reduce((s, x) => s + x.chord, 0) / atMid.length / 2 : NaN, stW = stabS.length ? stabS.reduce((s, x) => s + (x.wash || 0), 0) / stabS.length : 0;
console.log(FILE + ' ' + VAR + ': cert ' + (def.cert ? 'attached' : 'none') + ' (' + f(tc, 1) + ' s); Vs ' + f(Vs) + ' m/s, trim V ' + f(V) + ' m/s; watch ' + W2.map(i => i + ' ' + tag(def.beams[i].a) + '-' + tag(def.beams[i].b) + ' (' + def.beams[i].cls + '/' + def.beams[i].seam + ')').join(' & ') +
  '; stab strips ' + stabS.length + ' (' + [...new Set(stabS.map(s => s.kind))].join('+') + '), wash ' + f(stW, 3) + ', mid-span (t ' + f(tt, 3) + ') chord ' + f(2 * b, 4) + ' m, semichord b ' + f(b, 4) + ' m; stab fittings ' + stabFit.filter(Boolean).length);
const tcap = L.trimCapture(def, { V, h: 600, motor: false, Tcap: 30, Tavg: 6 }); const sim = tcap.sim;
if (tcap.bad) { console.log('TRIM: stats().bad - no verdict'); process.exit(0); }
console.log('trim: V ' + f(sim.out.V) + ' nz ' + f(sim.out.nz, 3) + ' pitch ' + f(sim.out.pitch * 57.3, 1) + ' deg, ctl ' + JSON.stringify(tcap.ctl, (k, v) => typeof v === 'number' ? +v.toFixed(4) : v) + ', breaks during capture ' + JSON.stringify(tcap.log.filter(l => l.broken)));
let nk = 0; const mm = { stabfit2: 2, stabfit4: 4, stabfit10: 10, ringk4: 4, ringk10: 10 }[VAR] || 1;
if (/^stabfit/.test(VAR)) sim.beams.forEach((bb, i) => { if (stabFit[i]) { bb.k *= mm; nk++; } });
if (/^ringk/.test(VAR)) for (const bi of [535, 536, 581, 582]) { sim.beams[bi].k *= mm; nk++; }
for (let i = 0; i < sim.eng.length; i++) sim.setEngine(i, { key: 'both', running: true });
sim.ctl.thr = 1; const y0 = sim.damage().yields, nb0 = sim.damage().broken.length; let mA = 0, mS = 0, rowA = [], rowS = [], ks = 0; const xA = [], xS = [];
sim.onSubstep = () => { if (++ks % 10) return; const fa = L.axialF(sim, W2[0]), fb = L.axialF(sim, W2[1]), a = (fa - fb) / 2, s = (fa + fb) / 2; xA.push(a); xS.push(s); mA = Math.max(mA, Math.abs(a)); mS = Math.max(mS, Math.abs(s)); };
let wsum = 0, wn = 0, Vsum = 0, bad = false, nzMax = -9, nzMin = 9, brk = [];
// deform-sizing ITEM 1: --hold = THE GAME'S pitch hold + wings-level (makeServos); the old loops only with --ownloop
let GSh = null; console.log('controls: ' + (L.GL.OWN ? 'OWN LOOP' : 'GAME LAWS (makeServos); capture pitch selected by the probe speed loop; ring FROZEN or --hold = game pitch hold + wings level'));
const HOLD = argv.includes('--hold'), th0 = sim.out.pitch; let pP = sim.out.pitch, rP = sim.out.roll;
for (let fr = 1; fr <= 180; fr++) { if (HOLD && L.GL.OWN) { const q = (sim.out.pitch - pP) * 60, pr = (sim.out.roll - rP) * 60; pP = sim.out.pitch; rP = sim.out.roll; sim.ctl.de = Math.max(-1, Math.min(1, tcap.ctl.de + 1.5 * (th0 - sim.out.pitch) - 0.25 * q)); sim.ctl.da = Math.max(-1, Math.min(1, -1.2 * sim.out.roll - 0.4 * pr)); } else if (HOLD) { if (!GSh) GSh = L.GL.game(sim, def, C); GSh.step(1 / 60, { vert: 'PITCH', th: th0, thr: sim.ctl.thr }); }
  sim.step(1 / 60); nzMax = Math.max(nzMax, sim.out.nz); nzMin = Math.min(nzMin, sim.out.nz); { const br = sim.damage().broken; if (br.length > nb0 + brk.length) for (const x of br.slice(nb0 + brk.length)) brk.push({ t: +(fr / 60).toFixed(2), b: x, tags: (typeof x === 'number' && def.beams[x]) ? tag(def.beams[x].a) + '-' + tag(def.beams[x].b) + ' ' + def.beams[x].cls : '' }); }
  if (fr > 60) { wsum += sim.out.wash || 0; Vsum += sim.out.V || 0; wn++; } if (fr % 30 === 0) { rowA.push(mA.toFixed(0)); rowS.push(mS.toFixed(0)); mA = mS = 0; } if (sim.stats().bad) { rowA.push('BAD'); bad = true; break; } }
sim.onSubstep = null;
const FS = 1200, ana = x => { const sp = TL.spectrum(x, FS, 2, 30), d = TL.decay(x, FS, sp.pk[0], 0.2, 3); return 'spectrum peak ' + f(sp.pk[0]) + ' Hz (' + f(sp.pk[1]) + ' N); envelope ' + (d.sigma >= 0 ? 'DECAYS sigma ' + f(d.sigma, 3) + ' 1/s, zeta ' + f(d.zeta, 4) : 'GROWS ' + f(-d.sigma, 3) + ' 1/s') + ' at ' + f(d.f) + ' Hz (' + f(d.a0) + ' -> ' + f(d.a1) + ' N over ' + d.nPk + ' peaks)'; };
const wash = wsum / Math.max(1, wn), Vm = Vsum / Math.max(1, wn);
console.log('RING ' + VAR + (HOLD ? ' (HOLD: pitch + wings held)' : ' (controls frozen)') + ' changed ' + nk + ' | antisym (Fa-Fb)/2 max per 0.5 s: ' + rowA.join(' ') + ' N | sym (Fa+Fb)/2: ' + rowS.join(' ') + ' N; yields ' + (sim.damage().yields - y0) + ' broken ' + (sim.damage().broken.length - nb0) + (bad ? ' BAD' : '') + '; nz ' + f(nzMin) + '..' + f(nzMax) + (brk.length ? '; breaks ' + JSON.stringify(brk) : ''));
if (!bad) { console.log('  antisym: ' + ana(xA)); console.log('  sym:     ' + ana(xS)); }
console.log('  full power, last 2 s: V ' + f(Vm) + ' m/s, out.wash ' + f(wash) + ' m/s, stab wash ' + f(stW, 3) + ' -> washed speed over the stab ' + f(Vm + stW * wash) + ' m/s (trim V + wash: ' + f(V + stW * wash) + '); b ' + f(b, 4) + ' m');
