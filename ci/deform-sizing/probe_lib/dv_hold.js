// dv_hold.js - deform-divergence (a): a HELD dive at a fixed speed. node <dir>/dv_hold.js <build> <fracVD> <alt m> [--json]
// From flyDiy/ of the side (origin/master 30bc6dbc9c, built), certificate attached (genCertAttach), damage on as the game flies.
// The aeroplane is placed at the target speed V = frac x V_D (genCertSpeeds), wings level, at alt+400 m (so the hold is near alt), engine OFF,
// throttle 0. A SLOW loop flies it: outer PI pitch attitude from the airspeed error (pitch command clamped to +-1.2 rad), inner PI+D elevator
// on the attitude, ailerons hold the wings level, rudder damps yaw. 25 s to settle, then 4 s HELD at the speed (the loop still flying).
// Logged in the hold: V, nz, pitch, rho, altitude; the elevator (mean, min, max over the hold and over the whole run; saturated = |de| >= 0.98
// at any frame); the wing TIP TWIST (deg, leading edge up +): the chord F->R of the tip (outermost WF and WR nodes of the first plane), its angle
// about the spanwise axis against the root chord (innermost WF/WR), mean of both sides, minus the same angle on the built (jig) aeroplane =
// the elastic twist; the 5 members with the largest |F| / cap (cap fu in tension, fc0 in compression; F = k strain L0, slack wire 0), the worst
// ratio; every break (time, member, V, nz).
'use strict';
const path = require('path'), fs = require('fs');
const AL = require(path.join(__dirname, 'arch_lib.js')), C = AL.C, LB = AL.LB, GL = AL.GL;
// deform-sizing ITEM 1: the held dive flies on THE GAME'S LAWS by default (gamelaw.js: the slow outer loop below SELECTS the pitch, the game's pitch
// hold + wings-level + servo slew fly it, rudder 0); --frozen: every control frozen at --de (default 0), throttle 0; the old inner loop + ailerons + rudder
// only with --ownloop (every line "OWN LOOP | ").
const FILE = process.argv[2], FR = +process.argv[3], ALT = +process.argv[4], f = (x, n = 2) => (x == null || !isFinite(x)) ? String(x) : (+x).toFixed(n);
const def = C.buildGen(C.genMigrateSpec(LB.gameSpec(JSON.parse(fs.readFileSync(FILE, 'utf8')))));
def.params = Object.assign({}, def.params, { damage: true });
C.genCertAttach(def, { world: null });
const VD = C.genCertSpeeds(def).VD, Vt = FR * VD, tag = i => def.nodes[i].tag || '';
// the wing's tip and root chords (first plane)
const wn = def.nodes.map((n, i) => [i, n]).filter(([, n]) => /^W[FR]$/.test(n.tag || '') && !(n.plane > 0));
const pick = (t, side, out) => { const c = wn.filter(([, n]) => n.tag === t && Math.sign(n.p[2]) === side); c.sort((a, b) => Math.abs(a[1].p[2]) - Math.abs(b[1].p[2])); return out ? c[c.length - 1][0] : c[0][0]; };
const TIP = [1, -1].map(s => [pick('WF', s, true), pick('WR', s, true)]), ROOT = [1, -1].map(s => [pick('WF', s, false), pick('WR', s, false)]);
const sub = (P, a, b) => [P[b * 3] - P[a * 3], P[b * 3 + 1] - P[a * 3 + 1], P[b * 3 + 2] - P[a * 3 + 2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function twist(P) { // deg, LE up +, mean of both sides; the spanwise axis = the -z tip front node -> the +z tip front node
  let zA = sub(P, TIP[1][0], TIP[0][0]); const zl = Math.hypot(...zA); zA = zA.map(v => v / zl);
  let s = 0; for (let k = 0; k < 2; k++) { const dT = sub(P, TIP[k][0], TIP[k][1]), dR = sub(P, ROOT[k][0], ROOT[k][1]);
    s += -Math.atan2(dot(crs(dR, dT), zA), dot(dR, dT)) * 180 / Math.PI; } return s / 2; }
const P0 = new Float64Array(def.nodes.length * 3); def.nodes.forEach((n, i) => { P0[i * 3] = n.p[0]; P0[i * 3 + 1] = n.p[1]; P0[i * 3 + 2] = n.p[2]; });
const tw0 = twist(P0);
// the flight
// --ramp=<f0>: placed at f0 x V_D (a speed that holds clean) and the asked speed ramped to the target over 18 s by the same slow loop (no jump onto the
// load at release), placed ALT + 1200 m up so the hold stays near ALT; without it, placed at the target speed ALT + 400 m up.
const RAMP = (process.argv.find(a => a.startsWith('--ramp=')) || '').slice(7), V0r = RAMP ? +RAMP * VD : Vt, TR18 = 18;
const sim = AL.airborne(def, ALT + (RAMP ? 1200 : 400), V0r, false); let VtNow = V0r;
const GS = GL.MODE === 'game' ? GL.game(sim, def, C) : null, DEF = +((process.argv.find(a => a.startsWith('--de=')) || '--de=0').slice(5));
const CONTROLS = GL.MODE === 'own' ? 'OWN LOOP (inner PI+D elevator, -1.2 roll - 0.4 p ailerons, 0.3 r rudder)' : GL.MODE === 'frozen' ? 'FROZEN (de ' + DEF + ', da 0, dr 0, thr 0)' : GS.label + ' + pitch selected by the probe slow speed loop';
console.log('controls: ' + CONTROLS);
const dt = 1 / 60, TS = 25, TH = 4; let pPrev = sim.out.pitch, rPrev = 0, hPrev = null, thI = -0.05, deI = 0, nb = 0;
const brk = [], H = { V: [], nz: [], pitch: [], rho: [], de: [], tw: [], alt: [] }; let deMin = 9, deMax = -9, sat = 0, satHold = 0;
const TR = (process.argv.find(a => a.startsWith('--trace=')) || '--trace=').slice(8).split(',').filter(Boolean).map(Number);
const FT = [], NB = Math.ceil(29 * 2), BM = [], TWB = new Float64Array(NB), TWN = new Float64Array(NB);
const isG = b => b.gear || b.cls === 'gear';
const ratio = new Float64Array(sim.beams.length), rF = new Float64Array(sim.beams.length);
for (let fr = 0; fr < (TS + TH) * 60; fr++) {
  VtNow = RAMP ? V0r + (Vt - V0r) * Math.min(1, fr * dt / TR18) : Vt;
  const out = sim.out, V = out.V || VtNow, q = fr ? (out.pitch - pPrev) / dt : 0, pr = fr ? (out.roll - rPrev) / dt : 0;
  let dh = hPrev == null ? 0 : out.hdg - hPrev; if (dh > Math.PI) dh -= 2 * Math.PI; if (dh < -Math.PI) dh += 2 * Math.PI;
  pPrev = out.pitch; rPrev = out.roll; hPrev = out.hdg;
  thI = Math.max(-1.2, Math.min(0.4, thI + 0.006 * (V - VtNow) * dt));
  const thC = Math.max(-1.2, Math.min(0.4, thI + 0.02 * (V - VtNow)));
  const eth = thC - out.pitch; deI = Math.max(-0.9, Math.min(0.9, deI + 0.4 * eth * dt));
  let de;
  if (GL.MODE === 'own') { de = Math.max(-1, Math.min(1, deI + 1.0 * eth - 0.2 * q));
    sim.ctl.de = de; sim.ctl.da = Math.max(-1, Math.min(1, -1.2 * out.roll - 0.4 * pr)); sim.ctl.dr = Math.max(-1, Math.min(1, 0.3 * dh / dt)); sim.ctl.thr = 0; }
  else if (GL.MODE === 'frozen') { de = DEF; sim.ctl.de = DEF; sim.ctl.da = 0; sim.ctl.dr = 0; sim.ctl.thr = 0; }
  else de = GS.step(dt, { vert: 'PITCH', th: thC, thr: 0 }).de;
  sim.step(dt);
  deMin = Math.min(deMin, de); deMax = Math.max(deMax, de); if (Math.abs(de) >= 0.98) { sat++; if (fr >= TS * 60) satHold++; }
  const D = sim.damage(); if (D.broken.length > nb) { for (const b of D.broken.slice(nb)) brk.push({ t: +(fr * dt).toFixed(2), b, tags: tag(def.beams[b].a) + '-' + tag(def.beams[b].b), cls: def.beams[b].cls, seam: def.beams[b].seam || null, V: +V.toFixed(2), nz: +out.nz.toFixed(2), de: +de.toFixed(3), alt: +(sim.cgPos()[1] - AL.W.terrainH(sim.cgPos()[0], sim.cgPos()[2])).toFixed(0) }); nb = D.broken.length; }
  { const k = Math.floor(fr * dt * 2); if (fr % 6 === 0) { TWB[k] += twist(sim.p) - tw0; TWN[k]++; } for (let bi = 0; bi < sim.beams.length; bi++) { const b = sim.beams[bi]; if (b.broken) continue; const F = (b.tens && b.strain < 0) ? 0 : b.k * b.strain * b.L0; const r = Math.abs(F) / (F >= 0 ? b.fu : (b.fc0 || b.fu)); if (!(r >= 0)) continue; if (!BM[bi]) BM[bi] = new Float32Array(NB); if (r > BM[bi][k]) BM[bi][k] = r; } }
  if (TR.length && process.argv.includes('--frames')) { const b = sim.beams[TR[0]], F = b.broken ? NaN : (b.tens && b.strain < 0) ? 0 : b.k * b.strain * b.L0; FT.push([fr * dt, F, b.fu, b.fc0 || b.fu, twist(sim.p) - tw0, out.nz]); }
  if (TR.length && fr % 15 === 0 && fr <= +((process.argv.find(a => a.startsWith("--tmax=")) || "--tmax=12").slice(7)) * 60) { const vals = TR.map(bi => { const b = sim.beams[bi]; const F = b.broken ? 0 : (b.tens && b.strain < 0) ? 0 : b.k * b.strain * b.L0; return f(F / 1e3) + 'kN/' + f(100 * Math.abs(F) / (F >= 0 ? b.fu : (b.fc0 || b.fu)), 0) + '%'; });
    console.log('  trace t ' + f(fr * dt) + ' V ' + f(out.V) + ' nz ' + f(out.nz) + ' pitch ' + f(out.pitch * 57.3, 1) + ' de ' + f(de, 3) + ' twist ' + f(twist(sim.p) - tw0, 3) + ' | ' + TR.map((bi, j) => bi + ' ' + vals[j]).join(' ')); }
  if (sim.stats().bad) { console.log('SIM BAD at t ' + f(fr * dt)); break; }
  if (fr >= TS * 60) {
    H.V.push(out.V); H.nz.push(out.nz); H.pitch.push(out.pitch); H.rho.push(out.rho); H.de.push(de); H.tw.push(twist(sim.p) - tw0); H.alt.push(sim.cgPos()[1] - AL.W.terrainH(sim.cgPos()[0], sim.cgPos()[2]));
    for (let bi = 0; bi < sim.beams.length; bi++) { const b = sim.beams[bi]; if (isG(b) || b.broken) continue;
      const F = (b.tens && b.strain < 0) ? 0 : b.k * b.strain * b.L0, cap = F >= 0 ? b.fu : (b.fc0 || b.fu); if (!(cap > 0)) continue;
      const r = Math.abs(F) / cap; if (r > ratio[bi]) { ratio[bi] = r; rF[bi] = F; } }
  }
}
const mean = a => a.reduce((s, v) => s + v, 0) / (a.length || 1), mn = a => Math.min(...a), mx = a => Math.max(...a);
const top = Array.from(ratio.keys()).sort((a, b) => ratio[b] - ratio[a]).slice(0, 5).map(i => ({ b: i, tags: tag(def.beams[i].a) + '-' + tag(def.beams[i].b), cls: def.beams[i].cls, seam: def.beams[i].seam || null, F: +(rF[i] / 1e3).toFixed(2), r: +ratio[i].toFixed(3) }));
// THE GROWTH: the member that broke first (else the hold's worst): its max |F|/cap per 0.5 s over the run, and sigma = the slope of ln(that) over the bins
// from the first bin over 2 % to the bin before the break (or the run's end), 1/s (+ grows)
const gB = brk.length ? brk[0].b : (top[0] && top[0].b), gBins = gB != null && BM[gB] ? Array.from(BM[gB]).map(v => +v.toFixed(4)) : [];
let gSig = null; { const end = brk.length ? Math.floor(brk[0].t * 2) - 1 : gBins.length - 1; const pts = []; for (let k = 0; k <= end; k++) if (gBins[k] > 0.02 && k >= 4) pts.push([k / 2, Math.log(gBins[k])]);
  if (pts.length >= 3) { const n = pts.length, sx = pts.reduce((s, p) => s + p[0], 0), sy = pts.reduce((s, p) => s + p[1], 0), sxx = pts.reduce((s, p) => s + p[0] * p[0], 0), sxy = pts.reduce((s, p) => s + p[0] * p[1], 0); gSig = (n * sxy - sx * sy) / (n * sxx - sx * sx); } }
const twBins = Array.from(TWB).map((v, k) => TWN[k] ? +(v / TWN[k]).toFixed(4) : null), twPre = brk.length ? twBins[Math.max(0, Math.floor(brk[0].t * 2) - 1)] : null;
const rho = mean(H.rho), Vm = mean(H.V), qd = 0.5 * rho * Vm * Vm;
const res = { controls: CONTROLS, ramp: RAMP ? +RAMP : null, file: FILE, frac: FR, alt: ALT, VD, Vt, V: Vm, Vmin: mn(H.V), Vmax: mx(H.V), Veas: Vm * Math.sqrt(rho / 1.225), q: qd, rho, altHold: mean(H.alt), nz: mean(H.nz), nzMin: mn(H.nz), nzMax: mx(H.nz), pitchDeg: mean(H.pitch) * 180 / Math.PI,
  de: mean(H.de), deHoldMin: mn(H.de), deHoldMax: mx(H.de), deMin, deMax, satFrames: sat, satHoldFrames: satHold, tw0, twist: mean(H.tw), twistMin: mn(H.tw), twistMax: mx(H.tw), worst: top[0], top5: top, breaks: brk, twBins, twPre, growth: { b: gB, tags: gB != null ? tag(def.beams[gB].a) + '-' + tag(def.beams[gB].b) : null, sigma: gSig, bins: gBins } };
console.log(FILE + ' ' + f(FR) + ' VD (' + f(Vt) + ' m/s, VD ' + f(VD) + ') at ' + ALT + ' m: held V ' + f(Vm) + ' (' + f(res.Vmin) + '..' + f(res.Vmax) + ') EAS ' + f(res.Veas) + ', q ' + f(qd, 0) + ' Pa, rho ' + f(rho, 4) + ', alt ' + f(res.altHold, 0) + ' m; nz ' + f(res.nz) + ' (' + f(res.nzMin) + '..' + f(res.nzMax) + '), pitch ' + f(res.pitchDeg, 1) + ' deg');
console.log('  elevator: hold mean ' + f(res.de, 3) + ' (' + f(res.deHoldMin, 3) + '..' + f(res.deHoldMax, 3) + '); whole run ' + f(deMin, 3) + '..' + f(deMax, 3) + '; saturated frames ' + sat + ' (in the hold ' + satHold + ')');
console.log('  tip twist (elastic, LE up +): ' + f(res.twist, 3) + ' deg (' + f(res.twistMin, 3) + '..' + f(res.twistMax, 3) + '); jig ' + f(tw0, 3) + ' deg');
console.log('  top 5 |F|/cap: ' + top.map(t => t.b + ' ' + t.tags + ' ' + t.cls + (t.seam ? '/' + t.seam : '') + ' ' + f(t.F) + ' kN ' + f(100 * t.r, 0) + '%').join('; '));
console.log('  breaks: ' + (brk.length ? JSON.stringify(brk.slice(0, 8)) + (brk.length > 8 ? ' ... (' + brk.length + ')' : '') : 'none'));
if (FT.length) fs.writeFileSync(arg_ft(), JSON.stringify(FT));
function arg_ft() { const a = process.argv.find(x => x.startsWith('--ftfile=')); return a ? a.slice(9) : 'ft.json'; }
console.log('  growth of ' + res.growth.b + ' ' + res.growth.tags + ' (max |F|/cap per 0.5 s from t 0): ' + gBins.map(v => f(100 * v, 0)).join(' ') + ' %; sigma ' + f(gSig, 3) + ' 1/s (bins from 2 s, > 2 %)');
console.log('  twist per 0.5 s (deg): ' + twBins.slice(0, 20).map(v => f(v, 3)).join(' ') + (brk.length ? ' | the bin before the first break: ' + f(twPre, 3) : ''));
console.log('RESULT ' + JSON.stringify(res));
