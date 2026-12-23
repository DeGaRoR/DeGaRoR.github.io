// rf_ring2.js - deform-ringfleet (v2 of rf_ring.js: the raw signals saved to --dump=<file.json>, and the antisym ring read in TWO bands, 0.5-3 Hz and 3-30 Hz,
// since a 1-30 Hz spectrum peaked on its 1 Hz edge on the low-rock cards): ring_k.js's step on any card, two cases.  node ../ci/deform-ringfleet/rf_ring.js <build.json> <power|dive> [--watch=a,b] [--holdE]
// (from flyDiy/, master 30bc6dbc9c built). def = LB.gameSpec -> genMigrateSpec -> buildGen + C.genCertAttach.
// WATCH: the stab fitting with the largest strain share in the card's lowest tail mode (tm_modes.js tail1.topFit, stab fittings only) and its mirror partner;
//   signal (Fa - Fb)/2 (antisym) and (Fa + Fb)/2 (sym), every 10th substep (1200 Hz); max per 0.5 s, spectrum 1-30 Hz, band envelope (arch_ring.js's decay).
// power: motor-off trim at 1.3 Vs (Vs = C.machineSheet(def).Vs; arch_lib.trimCapture h 600, Tcap 30, Tavg 6, still air), then every engine running, thr 1, controls frozen, 3 s.
//   If it DIVES with frozen controls (nz < 0, or the pitch falls 25 deg below the trim's, or a non-tail member breaks) it is run again with the ELEVATOR held on the capture's
//   attitude loop (de = de_trim + 1.5 (th_trim - pitch) - 0.25 q), ailerons and rudder frozen (--holdE forces that from the start).
// dive: start level at 1.3 Vs at 3000 m, motor off, the capture's speed asked ramped to 1.2 V_D (genCertSpeeds) over 40 s and held 15 s (pitch command to -1.2 rad); then controls frozen 3 s; the stab is given an
//   antisymmetric kick at t = 0 (stab nodes +-0.3 m/s vertical, + on the +lat side) since nothing else excites it.
// Also: b = stab semichord at mid-span; V_washed = V + st.wash x sim.out.wash (mean of the last 2 s); k = f b / V_washed; m_stab = the stab nodes' (H*) mass; span = their
// lateral extent; mu = m_stab / (rho pi b^2 span), rho = sim.out.rho at the trim; the lowest tail mode's kinetic-energy share in the stab nodes (mass-normalised: a mass in kg
// of the mode's generalized unit mass sitting on the stab).
'use strict';
const path = require('path'), fs = require('fs'), { execFileSync } = require('child_process');
const L = require('./arch_lib.js'), CTL_NOTE = console.log('controls: capture ' + (L.GL.OWN ? 'OWN LOOP' : 'GAME LAWS (makeServos) + pitch selected by the probe speed loop') + '; then FROZEN, or (--holdE / auto) the elevator held by ' + (L.GL.OWN ? 'the OWN attitude loop' : 'the GAME pitch hold')), TL = require('./tm_lib.js'), C = L.C;
const argv = process.argv.slice(2), pos = argv.filter(a => !a.startsWith('--')), FILE = pos[0], CASE = pos[1] || 'power';
const arg = k => { const a = argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : null; };
const f = (x, n = 2) => (x == null || !isFinite(x)) ? String(x) : (+x).toFixed(n);
const def = C.buildGen(C.genMigrateSpec(L.LB.gameSpec(JSON.parse(fs.readFileSync(path.join(process.cwd(), FILE), 'utf8'))))); let tc = Date.now(); C.genCertAttach(def); tc = (Date.now() - tc) / 1000;
const tag = i => def.nodes[i].tag, FUS = /^(S\d|TP|BM)/, P = def.nodes.map(q => q.p);
const tailNode = new Uint8Array(def.nodes.length); def.beams.forEach(b => { if (b.cls !== 'tail') return; for (const i of [b.a, b.b]) if (!FUS.test(tag(i))) tailNode[i] = 1; });
const stabN = def.nodes.map((q, i) => i).filter(i => tailNode[i] && /^H/.test(tag(i)));
const mirN = i => P.findIndex(q => Math.abs(q[0] - P[i][0]) < 2e-3 && Math.abs(q[1] - P[i][1]) < 2e-3 && Math.abs(q[2] + P[i][2]) < 2e-3);
const mirB = bi => { const b = def.beams[bi], a2 = mirN(b.a), b2 = mirN(b.b); return def.beams.findIndex((x, j) => j !== bi && ((x.a === a2 && x.b === b2) || (x.a === b2 && x.b === a2))); };
const out0 = execFileSync('node', [path.join(__dirname, 'tm_modes.js'), FILE, '--quiet'], { encoding: 'utf8' }), MR = JSON.parse(out0.split('\n').find(l => l.startsWith('RESULT ')).slice(7));
let W2;
if (arg('watch')) W2 = arg('watch').split(',').map(Number);
else { const tf = MR.tail1 && MR.tail1.topFit.filter(x => x[2] === 'stab'); if (!tf || !tf.length) { console.log('NO stab fitting in the lowest tail mode: ' + JSON.stringify(MR.tail1)); process.exit(0); } W2 = [tf[0][0], mirB(tf[0][0])]; }
const sheet = C.machineSheet(def), Vs = sheet.Vs, VD = C.genCertSpeeds(def).VD;
const stabS = def.strips.filter(s => s.kind === 'stab' || s.kind === 'vtail'), tt = stabS.length && stabS[0].t != null ? stabS.slice().sort((a, b) => Math.abs(a.t - 0.5) - Math.abs(b.t - 0.5))[0].t : null;
const atMid = tt == null ? stabS : stabS.filter(s => Math.abs(s.t - tt) < 1e-6), b = atMid.reduce((s, x) => s + x.chord, 0) / atMid.length / 2, stW = stabS.reduce((s, x) => s + (x.wash || 0), 0) / stabS.length;
const mStab = stabN.reduce((s, i) => s + def.nodes[i].m, 0), zs = stabN.map(i => P[i][2]), span = Math.max(...zs) - Math.min(...zs);
console.log(FILE + ' ' + CASE + ': cert ' + (def.cert ? 'attached' : 'none') + ' (' + f(tc, 1) + ' s); Vs ' + f(Vs) + ', VD ' + f(VD, 1) + ' m/s; lowest tail mode ' + (MR.tail1 ? MR.tail1.hz + ' Hz ' + MR.tail1.shape + ' (tail ' + f(100 * MR.tail1.tail, 1) + ' %, stab KE share ' + MR.tail1.keStab + ')' : '-') +
  '; watch ' + W2.map(i => i + ' ' + tag(def.beams[i].a) + '-' + tag(def.beams[i].b)).join(' & ') + ' (topFit ' + JSON.stringify(MR.tail1 && MR.tail1.topFit) + ')');
console.log('  stab: ' + stabS.length + ' strips, wash ' + f(stW, 3) + ', b ' + f(b, 4) + ' m (mid-span t ' + f(tt, 3) + '); stab nodes ' + stabN.length + ', m_stab ' + f(mStab, 3) + ' kg, span ' + f(span, 3) + ' m');
const isDive = CASE === 'dive', DVF = +(arg('dvf') || 1.2), V = isDive ? DVF * VD : 1.3 * Vs;   // --dvf: the fraction of V_D for the dive (default 1.2)
function trial(holdE) {
  const tcap = L.trimCapture(def, isDive ? { V, V0: 1.3 * Vs, Tramp: 40, h: 3000, motor: false, Tcap: 55, Tavg: 6, thMax: 1.2 } : { V, h: 600, motor: false, Tcap: 30, Tavg: 6 }), sim = tcap.sim;
  if (tcap.bad) return { bad: 'trim', tcap };
  const rho = sim.out.rho, th0 = sim.out.pitch, trim = { V: sim.out.V, nz: sim.out.nz, pitch: th0, ctl: tcap.ctl, brk: tcap.log.filter(l => l.broken) };
  if (!isDive) { for (let i = 0; i < sim.eng.length; i++) sim.setEngine(i, { key: 'both', running: true }); sim.ctl.thr = 1; } else sim.ctl.thr = 0;
  if (isDive) for (const i of stabN) sim.v[i * 3 + 1] += (P[i][2] > 0 ? 0.3 : P[i][2] < 0 ? -0.3 : 0);
  const y0 = sim.damage().yields, nb0 = sim.damage().broken.length; let mA = 0, mS = 0, rowA = [], rowS = [], ks = 0; const xA = [], xS = [];
  sim.onSubstep = () => { if (++ks % 10) return; const fa = L.axialF(sim, W2[0]), fb = L.axialF(sim, W2[1]), a = (fa - fb) / 2, s = (fa + fb) / 2; xA.push(a); xS.push(s); mA = Math.max(mA, Math.abs(a)); mS = Math.max(mS, Math.abs(s)); };
  let GSh = null, ws = 0, Vsum = 0, wn = 0, bad = false, nzMin = 9, nzMax = -9, thMin = 9, brk = [], pP = sim.out.pitch;
  for (let fr = 1; fr <= 180; fr++) {
    // deform-sizing ITEM 1: the held elevator is THE GAME'S pitch hold on th0 (ailerons / rudder frozen at the capture's); the old attitude loop with --ownloop
    if (holdE && L.GL.OWN) { const q = (sim.out.pitch - pP) * 60; pP = sim.out.pitch; sim.ctl.de = Math.max(-1, Math.min(1, tcap.ctl.de + 1.5 * (th0 - sim.out.pitch) - 0.25 * q)); }
    else if (holdE) { if (!GSh) GSh = L.GL.game(sim, def, C); GSh.step(1 / 60, { vert: 'PITCH', th: th0, thr: sim.ctl.thr, lat: 'FROZEN', da: tcap.ctl.da, dr: tcap.ctl.dr }); }
    sim.step(1 / 60); nzMin = Math.min(nzMin, sim.out.nz); nzMax = Math.max(nzMax, sim.out.nz); thMin = Math.min(thMin, sim.out.pitch);
    const br = sim.damage().broken; if (br.length > nb0 + brk.length) for (const x of br.slice(nb0 + brk.length)) brk.push({ t: +(fr / 60).toFixed(2), b: x, tags: def.beams[x] ? tag(def.beams[x].a) + '-' + tag(def.beams[x].b) + ' ' + def.beams[x].cls : '' });
    if (fr > 60) { ws += sim.out.wash || 0; Vsum += sim.out.V || 0; wn++; }
    if (fr % 30 === 0) { rowA.push(mA.toFixed(0)); rowS.push(mS.toFixed(0)); mA = mS = 0; }
    if (sim.stats().bad) { rowA.push('BAD'); bad = true; break; } }
  sim.onSubstep = null;
  const dive = nzMin < 0 || thMin < th0 - 25 / 57.3 || brk.some(x => !/ tail$/.test(x.tags));
  return { trim, rho, rowA, rowS, xA, xS, yields: sim.damage().yields - y0, brk, bad, nzMin, nzMax, thMin, dive, wash: ws / Math.max(1, wn), Vm: Vsum / Math.max(1, wn), holdE };
}
const FS = 1200, ana = (x, lo = 3, hi = 30) => { const sp = TL.spectrum(x, FS, lo, hi), d = TL.decay(x, FS, sp.pk[0], 0.2, 3); return { pk: sp.pk[0], amp: sp.pk[1], sigma: -d.sigma, fz: d.f, zeta: d.zeta, a0: d.a0, a1: d.a1, n: d.nPk }; };
function report(r, label) {
  if (r.bad === 'trim') { console.log(label + ': TRIM stats().bad - NO VERDICT'); return null; }
  const A = r.bad ? null : ana(r.xA), S = r.bad ? null : ana(r.xS), fr = A ? (isFinite(A.fz) ? A.fz : A.pk) : NaN, Vw = r.Vm + stW * r.wash, k = fr * b / Vw, mu = mStab / (r.rho * Math.PI * b * b * span);
  console.log(label + ': trim V ' + f(r.trim.V) + ' (asked ' + f(V) + ') nz ' + f(r.trim.nz, 3) + ' pitch ' + f(r.trim.pitch * 57.3, 1) + ' deg, ctl ' + JSON.stringify(r.trim.ctl, (kk, v) => typeof v === 'number' ? +v.toFixed(4) : v) + (r.trim.brk.length ? ', BREAKS IN CAPTURE ' + JSON.stringify(r.trim.brk) : ''));
  console.log('  ' + (r.holdE ? 'ELEVATOR HELD (ailerons, rudder frozen)' : 'controls frozen') + ': antisym max per 0.5 s ' + r.rowA.join(' ') + ' N | sym ' + r.rowS.join(' ') + ' N; yields ' + r.yields + ', breaks ' + (r.brk.length ? JSON.stringify(r.brk) : 0) + '; nz ' + f(r.nzMin) + '..' + f(r.nzMax) + ', pitch min ' + f(r.thMin * 57.3, 1) + ' deg' + (r.dive ? '  -> DIVES' : '') + (r.bad ? ' BAD' : ''));
  if (arg('dump')) fs.writeFileSync(arg('dump'), JSON.stringify({ fs: FS, xA: r.xA.map(v => +v.toFixed(3)), xS: r.xS.map(v => +v.toFixed(3)) }));
  const AL = r.bad ? null : ana(r.xA, 0.5, 3);
  if (AL) console.log('  antisym 0.5-3 Hz band: ring ' + f(isFinite(AL.fz) ? AL.fz : AL.pk) + ' Hz (spectrum peak ' + f(AL.pk) + ' Hz, ' + f(AL.amp) + ' N); sigma ' + f(AL.sigma, 3) + ' 1/s ' + (AL.sigma > 0 ? 'GROWS' : 'DECAYS') + ' (' + AL.n + ' peaks: few - 3 s holds few low cycles)');
  if (A) { console.log('  antisym 3-30 Hz band: ring ' + f(fr) + ' Hz (spectrum peak ' + f(A.pk) + ' Hz, ' + f(A.amp) + ' N); sigma ' + f(A.sigma, 3) + ' 1/s ' + (A.sigma > 0 ? 'GROWS' : 'DECAYS') + ' (zeta ' + f(A.zeta, 4) + ', ' + f(A.a0) + ' -> ' + f(A.a1) + ' N over ' + A.n + ' peaks)');
    console.log('  sym:     ring ' + f(isFinite(S.fz) ? S.fz : S.pk) + ' Hz; sigma ' + f(S.sigma, 3) + ' 1/s ' + (S.sigma > 0 ? 'GROWS' : 'DECAYS')); }
  console.log('  V (last 2 s) ' + f(r.Vm) + ' m/s, out.wash ' + f(r.wash) + ' m/s x st.wash ' + f(stW, 3) + ' -> V_washed ' + f(Vw) + ' m/s; b ' + f(b, 4) + ' m; k = f b / V_washed = ' + f(k, 4) + '; rho ' + f(r.rho, 4) + ', mu = ' + f(mu, 2));
  const res = { controls: L.GL.OWN ? 'own' : 'game', lowBand: AL ? { f: isFinite(AL.fz) ? AL.fz : AL.pk, sigma: AL.sigma, n: AL.n } : null, file: FILE, case: CASE, dvf: isDive ? DVF : null, capBreaks: r.trim.brk.length ? r.trim.brk[0] : null, holdE: r.holdE, dive: r.dive, f: fr, sigma: A ? A.sigma : null, bins: r.rowA.join(' '), Vw, b, k, mu, mStab, span, rho: r.rho, keStab: MR.tail1 && MR.tail1.keStab, tailHz: MR.tail1 && MR.tail1.hz, brk: r.brk.length, yields: r.yields, trimV: r.trim.V, trimPitch: r.trim.pitch };
  console.log('RESULT ' + JSON.stringify(res)); return res;
}
let r = trial(argv.includes('--holdE')); report(r, 'TRIAL ' + (r.holdE ? 'elevator held' : 'frozen'));
if (!isDive && !r.holdE && r.dive) { console.log('  frozen controls dive -> again with the elevator held on the capture loop'); r = trial(true); report(r, 'TRIAL elevator held'); }
