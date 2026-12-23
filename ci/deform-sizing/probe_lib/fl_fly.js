// fl_fly.js - deform-flutterlive (a)(b)(c). node <dir>/fl_fly.js <build> <frac V_D> <mode> --watch=a,b [--alt=0] [--cmul=x] [--nocert] [--T=s]
// From flyDiy/ of the side (origin/master 30bc6dbc9c built). def = gameSpec -> genMigrateSpec -> buildGen; certificate attached (genCertAttach) with damage on
// unless --nocert (no certificate, params.damage false). Placed at V = frac x V_D (genCertSpeeds), wings level, alt + 400 m (alt default 0 = "sea level").
// --cmul=x: every member's damping c x x (sim.beams[i].c, after the placement).
// modes:
//  level : ENGINE ON. Throttle PI holds the speed (0..1); the elevator holds LEVEL flight (pitch command from the vertical speed, PI, clamped +-0.5 rad; inner PI+D
//          as dv_hold's slow loop); ailerons wings level, rudder damps yaw. T s (default 8).
//  hold  : dv_hold's held dive (engine off, the slow loop holding the speed). T s (default 8).
//  frozen: engine off, EVERY control frozen from t 0 at --de=<x> (the trim elevator; ailerons 0, rudder 0, throttle 0); at t 0.5 s a kick: the outermost wing
//          tip nodes (WF/WR of the first plane) get +0.3 m/s (left, +z side) / -0.3 m/s (right) vertical; T s (default 3.5 = 3 s from the kick).
// The watched pair: x = (F_a - F_b)/2 per frame (the antisymmetric force, N; F = k strain L0, slack wire 0). Read from t0 (1 s; the kick + 0.1 s when frozen)
// to the first break (or the end): Hz from the zero crossings of x minus its mean; sigma = the slope of ln(max |x - mean| per 0.25 s bin) (growth +).
// Also: every break (t, member, V, nz), V/nz/de/thr ranges, the twist (as dv_hold).
'use strict';
const path = require('path'), fs = require('fs');
const AL = require(path.join(__dirname, 'arch_lib.js')), C = AL.C, LB = AL.LB, GL = AL.GL;
// deform-sizing ITEM 1: level / hold FLY ON THE GAME'S LAWS BY DEFAULT (gamelaw.js, flight_core makeServos): level = the game's VS hold (vs 0) + its
// speed-on-throttle (SPD at the target V) + wings-level; hold = the game's pitch hold on the pitch SELECTED by the slow speed loop, throttle 0, wings
// level; rudder 0. 'frozen' is unchanged. The old loops (and their --gameail / --gameelev re-implementations) only with --ownloop ("OWN LOOP | ").
const FILE = process.argv[2], FR = +process.argv[3], MODE = process.argv[4], arg = k => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : null; };
const f = (x, n = 2) => (x == null || !isFinite(x)) ? String(x) : (+x).toFixed(n);
const ALT = +(arg('alt') || 0), CMUL = +(arg('cmul') || 1), NOCERT = process.argv.includes('--nocert'), T = +(arg('T') || (MODE === 'frozen' ? 3.5 : 8)), DE0 = +(arg('de') || 0);
// loop switches (deform-flutterlive, after the frozen runs decayed): --noail ailerons held at 0, --norud rudder at 0, --elevfix the elevator fixed at --de, --rateoff
// the aileron loop without its roll-RATE term (-1.2 roll only)
// --gameail: the ailerons flown by THE GAME'S AUTOPILOT LAW instead of my loop (flight_core's pilot servo, line ~29022-29130 and S.slew): the attitude
// low-passed phF += attFilt (ph - phF), the rate p += rateFilt ((phF - phP)/dt - p), da = clamp(rollP (0 - phF) - rollD p, +-daMax 0.30), then the servo
// slew aDa += clamp(da - aDa, +-slew dt) - with the card's own def.params.ap (rollP, rollD, attFilt, rateFilt, slew).
const GAMEAIL = GL.OWN && process.argv.includes('--gameail');
// --gameelev: the elevator flown by THE GAME'S PITCH LAW (flight_core line ~29089): th low-passed (attFilt), q += rateFilt ((thF - thP)/dt - q), Ith += pitchI
// (thC - thF) dt (cap +-0.15, IthMax0), de = clamp(pitchP (thC - thF) - pitchD q + Ith, +-1), the servo slew; thC = MY outer command (speed hold in 'hold', level
// in 'level'), its rate limited to the card's pitchCmdSlew. Card gains from def.params.ap (pitchP, pitchD, pitchI, attFilt, rateFilt, slew, pitchCmdSlew).
const GAMEELEV = GL.OWN && process.argv.includes('--gameelev');
const NOAIL = process.argv.includes('--noail'), NORUD = process.argv.includes('--norud'), ELEVFIX = process.argv.includes('--elevfix'), RATEOFF = process.argv.includes('--rateoff');
const WA = (arg('watch') || '').split(',').map(Number);
const def = C.buildGen(C.genMigrateSpec(LB.gameSpec(JSON.parse(fs.readFileSync(FILE, 'utf8')))));
if (NOCERT) def.params = Object.assign({}, def.params, { damage: false }); else { def.params = Object.assign({}, def.params, { damage: true }); C.genCertAttach(def, { world: null }); }
const VD = C.genCertSpeeds(def).VD, Vt = FR * VD, tag = i => def.nodes[i].tag || '';
const wn = def.nodes.map((q, i) => [i, q]).filter(([, q]) => /^W[FR]$/.test(q.tag || '') && !(q.plane > 0));
const zmax = Math.max(...wn.map(([, q]) => Math.abs(q.p[2]))), tipL = wn.filter(([, q]) => q.p[2] > zmax - 0.02).map(([i]) => i), tipR = wn.filter(([, q]) => q.p[2] < -zmax + 0.02).map(([i]) => i);
const motor = MODE === 'level', sim = AL.airborne(def, ALT + 400, Vt, motor);
if (CMUL !== 1) for (const b of sim.beams) b.c *= CMUL;
const GS = (!GL.OWN && MODE !== 'frozen') ? GL.game(sim, def, C) : null;
const CONTROLS = MODE === 'frozen' ? 'FROZEN (de ' + DE0 + ', da 0, dr 0, thr 0) + tip kick' : GL.OWN ? 'OWN LOOP' : GS.label + (MODE === 'level' ? ' VS 0 + SPD throttle' : ' + pitch selected by the probe slow speed loop, thr 0');
console.log('controls: ' + CONTROLS);
const AP = def.params.ap || {}, GA = { rollP: AP.rollP ?? 2.0, rollD: AP.rollD ?? 2.0, attF: AP.attFilt ?? 1.0, rateF: AP.rateFilt ?? 0.12, slew: AP.slew ?? 1.5, daMax: AP.daMax ?? 0.30 };
let phF = null, phP = null, pF = 0, aDa = 0;
const GE = { pitchP: AP.pitchP ?? 1.2, pitchD: AP.pitchD ?? 1.8, pitchI: AP.pitchI ?? 0.05, attF: AP.attFilt ?? 1.0, rateF: AP.rateFilt ?? 0.12, slew: AP.slew ?? 1.5, cmdSlew: AP.pitchCmdSlew ?? 99 };
let thF = null, thP2 = null, qF = 0, Ith = 0, aDe = null, thCs = null;
const dt = 1 / 60, Fof = i => { const b = sim.beams[i]; return b.broken ? NaN : (b.tens && b.strain < 0) ? 0 : b.k * b.strain * b.L0; };
let pPrev = sim.out.pitch, rPrev = 0, hPrev = null, thI = MODE === 'level' ? 0.03 : -0.05, deI = 0, thrI = 0.5, altPrev = null, nb = 0;
const X = [], brk = [], R = { V: [], nz: [], de: [], thr: [] };
for (let fr = 0; fr < T * 60; fr++) {
  const out = sim.out, V = out.V || Vt, q = fr ? (out.pitch - pPrev) / dt : 0, pr = fr ? (out.roll - rPrev) / dt : 0;
  let dh = hPrev == null ? 0 : out.hdg - hPrev; if (dh > Math.PI) dh -= 2 * Math.PI; if (dh < -Math.PI) dh += 2 * Math.PI;
  pPrev = out.pitch; rPrev = out.roll; hPrev = out.hdg;
  const alt = sim.cgPos()[1], vs = altPrev == null ? 0 : (alt - altPrev) / dt; altPrev = alt;
  let de = DE0, da = 0, dr = 0, thr = 0, thCnow = null;
  if (MODE === 'level') {
    thI = Math.max(-0.5, Math.min(0.5, thI + 0.01 * (-vs) * dt)); const thC = Math.max(-0.5, Math.min(0.5, thI + 0.03 * (-vs))); thCnow = thC;
    const eth = thC - out.pitch; deI = Math.max(-0.9, Math.min(0.9, deI + 0.4 * eth * dt)); de = Math.max(-1, Math.min(1, deI + 1.0 * eth - 0.2 * q));
    thrI = Math.max(0, Math.min(1, thrI + 0.05 * (Vt - V) * dt)); thr = Math.max(0, Math.min(1, thrI + 0.15 * (Vt - V)));
    da = Math.max(-1, Math.min(1, -1.2 * out.roll - 0.4 * pr)); dr = Math.max(-1, Math.min(1, 0.3 * dh / dt));
  } else if (MODE === 'hold') {
    thI = Math.max(-1.2, Math.min(0.4, thI + 0.006 * (V - Vt) * dt)); const thC = Math.max(-1.2, Math.min(0.4, thI + 0.02 * (V - Vt))); thCnow = thC;
    const eth = thC - out.pitch; deI = Math.max(-0.9, Math.min(0.9, deI + 0.4 * eth * dt)); de = Math.max(-1, Math.min(1, deI + 1.0 * eth - 0.2 * q));
    da = Math.max(-1, Math.min(1, -1.2 * out.roll - 0.4 * pr)); dr = Math.max(-1, Math.min(1, 0.3 * dh / dt));
  }
  if (GAMEELEV && thCnow != null) { const th = out.pitch; if (thF == null) { thF = th; thP2 = th; aDe = de; thCs = thCnow; }
    thCs += Math.max(-GE.cmdSlew * dt, Math.min(GE.cmdSlew * dt, thCnow - thCs));
    thF += GE.attF * (th - thF); qF += GE.rateF * ((thF - thP2) / dt - qF); thP2 = thF; Ith = Math.max(-0.15, Math.min(0.15, Ith + GE.pitchI * (thCs - thF) * dt));
    const dc = Math.max(-1, Math.min(1, GE.pitchP * (thCs - thF) - GE.pitchD * qF + Ith)); aDe += Math.max(-GE.slew * dt, Math.min(GE.slew * dt, dc - aDe)); de = aDe; }
  if (GAMEAIL) { const ph = out.roll; if (phF == null) { phF = ph; phP = ph; } phF += GA.attF * (ph - phF); pF += GA.rateF * ((phF - phP) / dt - pF); phP = phF;
    const dc = Math.max(-GA.daMax, Math.min(GA.daMax, GA.rollP * (0 - phF) - GA.rollD * pF)); aDa += Math.max(-GA.slew * dt, Math.min(GA.slew * dt, dc - aDa)); da = aDa; }
  if (GS) { const r = GS.step(dt, MODE === 'level' ? { vert: 'VS', vs: 0, thr: 'SPD', V: Vt } : { vert: 'PITCH', th: thCnow, thr: 0 }); de = r.de; da = r.da; dr = r.dr; thr = r.thr; }
  if (NOAIL) da = 0; if (NORUD) dr = 0; if (ELEVFIX) de = DE0; if (RATEOFF && MODE !== 'frozen') da = Math.max(-1, Math.min(1, -1.2 * out.roll));
  sim.ctl.de = de; sim.ctl.da = da; sim.ctl.dr = dr; sim.ctl.thr = thr;
  if (MODE === 'frozen' && fr === 30) { for (const i of tipL) sim.v[i * 3 + 1] += 0.3; for (const i of tipR) sim.v[i * 3 + 1] -= 0.3; }
  sim.step(dt);
  const D = sim.damage(); if (D.broken.length > nb) { for (const b of D.broken.slice(nb)) brk.push({ t: +(fr * dt).toFixed(2), b, tags: tag(def.beams[b].a) + '-' + tag(def.beams[b].b), cls: def.beams[b].cls, seam: def.beams[b].seam || null, V: +V.toFixed(2), nz: +out.nz.toFixed(2) }); nb = D.broken.length; }
  if (sim.stats().bad) { brk.push({ t: fr * dt, bad: true }); break; }
  X.push([fr * dt, (Fof(WA[0]) - Fof(WA[1])) / 2]); R.V.push(out.V); R.nz.push(out.nz); R.de.push(de); R.thr.push(thr);
}
// the ring
const t0 = MODE === 'frozen' ? 0.6 : 1.0, tEnd = brk.length ? brk[0].t : T, seg = X.filter(([t, x]) => t >= t0 && t < tEnd && isFinite(x));
let hz = null, sigma = null, bins = [];
if (seg.length > 30) {
  const m = seg.reduce((s, p) => s + p[1], 0) / seg.length; let zc = [];
  for (let i = 1; i < seg.length; i++) if ((seg[i - 1][1] - m) * (seg[i][1] - m) < 0) zc.push(seg[i][0]);
  if (zc.length > 2) hz = (zc.length - 1) / 2 / (zc[zc.length - 1] - zc[0]);
  const nbin = Math.floor((tEnd - t0) / 0.25); for (let k = 0; k < nbin; k++) { const w = seg.filter(([t]) => t >= t0 + k * 0.25 && t < t0 + (k + 1) * 0.25); if (w.length) bins.push(Math.max(...w.map(p => Math.abs(p[1] - m)))); }
  const pts = bins.map((v, k) => [t0 + (k + 0.5) * 0.25, Math.log(Math.max(v, 1e-6))]);
  if (pts.length >= 3) { const n = pts.length, sx = pts.reduce((s, p) => s + p[0], 0), sy = pts.reduce((s, p) => s + p[1], 0), sxx = pts.reduce((s, p) => s + p[0] * p[0], 0), sxy = pts.reduce((s, p) => s + p[0] * p[1], 0); sigma = (n * sxy - sx * sy) / (n * sxx - sx * sx); }
}
const mn = a => Math.min(...a.filter(isFinite)), mx = a => Math.max(...a.filter(isFinite));
const verdict = brk.length && brk[0].t < 0.5 ? 'NO VERDICT (break at release)' : sigma == null ? 'NO VERDICT (too short)' : (sigma > 0.05 ? 'GROWS' : sigma < -0.05 ? 'DECAYS' : 'NEUTRAL');
const res = { controls: CONTROLS, loops: { gameelev: GAMEELEV ? GE : false, gameail: GAMEAIL ? GA : false, noail: NOAIL, norud: NORUD, elevfix: ELEVFIX, rateoff: RATEOFF }, file: FILE, frac: FR, mode: MODE, alt: ALT, cmul: CMUL, nocert: NOCERT, de0: DE0, VD, Vt, watch: WA, watchTags: WA.map(i => tag(def.beams[i].a) + '-' + tag(def.beams[i].b)), hz, sigma, verdict, bins: bins.map(v => +v.toFixed(1)), Vmin: mn(R.V), Vmax: mx(R.V), nzMin: mn(R.nz), nzMax: mx(R.nz), deMin: mn(R.de), deMax: mx(R.de), thrMin: mn(R.thr), thrMax: mx(R.thr), Vend: R.V[R.V.length - 1], breaks: brk.slice(0, 6) };
console.log(path.basename(FILE) + ' ' + MODE + ' ' + f(FR) + ' V_D (' + f(Vt) + ' m/s)' + (CMUL !== 1 ? ' c x' + CMUL : '') + (NOCERT ? ' NO CERT/damage off' : '') + (NOAIL ? ' AILERONS 0' : '') + (NORUD ? ' RUDDER 0' : '') + (ELEVFIX ? ' ELEVATOR FIXED ' + DE0 : '') + (RATEOFF ? ' NO ROLL-RATE TERM' : '') + (GAMEAIL ? " GAME AILERON LAW " + JSON.stringify(GA) : '') + (GAMEELEV ? ' GAME PITCH LAW ' + JSON.stringify(GE) : '') + ': ' + verdict + ' sigma ' + f(sigma, 3) + ' 1/s, ' + f(hz) + ' Hz in (F' + WA[0] + ' - F' + WA[1] + ')/2 ' + res.watchTags.join('/') +
  '; |x| per 0.25 s from ' + t0 + ' s: ' + res.bins.map(v => f(v, 0)).join(' ') + ' N; V ' + f(res.Vmin, 1) + '..' + f(res.Vmax, 1) + ' (end ' + f(res.Vend, 1) + '), nz ' + f(res.nzMin) + '..' + f(res.nzMax) + ', de ' + f(res.deMin, 3) + '..' + f(res.deMax, 3) + ', thr ' + f(res.thrMin) + '..' + f(res.thrMax) +
  '; breaks ' + (brk.length ? JSON.stringify(brk.slice(0, 3)) : 'none'));
console.log('RESULT ' + JSON.stringify(res));
