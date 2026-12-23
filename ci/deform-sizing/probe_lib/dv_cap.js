// dv_cap.js - deform-divergence (c): ringfleet's dive capture re-run with the elevator and the tail load logged.
// node <dir>/dv_cap.js <build> [--dvf=1.2]   (from flyDiy/; the def as rf_ring.js: buildGen + genCertAttach; damage on)
// The capture is arch_lib.trimCapture's loop restated verbatim (V0 1.3 Vs, the speed asked ramped to dvf x V_D over 40 s, h 3000 m, motor off, thMax 1.2),
// with, every 0.25 s and at every break: V, nz, pitch, the pitch command thC and its clamp, the elevator de (+ its integrator), saturated frames in the last
// 1 s (|de| >= 0.98), the TAIL LOAD (the sum of the axial forces of the tail-class fitting members, and the worst tail member's |F|/cap), the wing's elastic tip twist.
'use strict';
const path = require('path'), fs = require('fs');
const AL = require(path.join(__dirname, 'arch_lib.js')), C = AL.C, LB = AL.LB;
const FILE = process.argv[2], arg = k => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : null; }, f = (x, n = 2) => (x == null || !isFinite(x)) ? String(x) : (+x).toFixed(n);
const def = C.buildGen(C.genMigrateSpec(LB.gameSpec(JSON.parse(fs.readFileSync(FILE, 'utf8'))))); C.genCertAttach(def);
const tag = i => def.nodes[i].tag || '', Vs = C.machineSheet(def).Vs, VD = C.genCertSpeeds(def).VD, DVF = +(arg('dvf') || 1.2);
const o = { V: DVF * VD, V0: 1.3 * Vs, Tramp: 40, h: 3000, motor: false, Tcap: 55, Tavg: 6, thMax: 1.2 };
const tailFit = def.beams.map((b, i) => i).filter(i => def.beams[i].cls === 'tail' && def.beams[i].seam === 'fitting'), tailAll = def.beams.map((b, i) => i).filter(i => def.beams[i].cls === 'tail');
// twist (as dv_hold.js)
const wn = def.nodes.map((n, i) => [i, n]).filter(([, n]) => /^W[FR]$/.test(n.tag || '') && !(n.plane > 0));
const pick = (t, side, out) => { const c = wn.filter(([, n]) => n.tag === t && Math.sign(n.p[2]) === side); c.sort((a, b) => Math.abs(a[1].p[2]) - Math.abs(b[1].p[2])); return out ? c[c.length - 1][0] : c[0][0]; };
const TIP = [1, -1].map(s => [pick('WF', s, true), pick('WR', s, true)]), ROOT = [1, -1].map(s => [pick('WF', s, false), pick('WR', s, false)]);
const sub = (P, a, b) => [P[b * 3] - P[a * 3], P[b * 3 + 1] - P[a * 3 + 1], P[b * 3 + 2] - P[a * 3 + 2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function twist(P) { let zA = sub(P, TIP[1][0], TIP[0][0]); const zl = Math.hypot(...zA); zA = zA.map(v => v / zl); let s = 0;
  for (let k = 0; k < 2; k++) { const dT = sub(P, TIP[k][0], TIP[k][1]), dR = sub(P, ROOT[k][0], ROOT[k][1]); s += -Math.atan2(dot(crs(dR, dT), zA), dot(dR, dT)) * 180 / Math.PI; } return s / 2; }
const P0 = new Float64Array(def.nodes.length * 3); def.nodes.forEach((n, i) => { P0[i * 3] = n.p[0]; P0[i * 3 + 1] = n.p[1]; P0[i * 3 + 2] = n.p[2]; }); const tw0 = twist(P0);
const Fof = (sim, i) => { const b = sim.beams[i]; return b.broken ? 0 : (b.tens && b.strain < 0) ? 0 : b.k * b.strain * b.L0; };
const rOf = (sim, i) => { const b = sim.beams[i], F = Fof(sim, i); return Math.abs(F) / (F >= 0 ? b.fu : (b.fc0 || b.fu)); };
// the capture (trimCapture verbatim + logging)
let Vt = o.V0; const sim = AL.airborne(def, o.h, Vt, o.motor), thr = 0;
let GSc = null; const dt = 1 / 60, Tc = o.Tcap; let pPrev = sim.out.pitch, rPrev = 0, hPrev = null, thC = -0.06, thI = thC, deI = 0, nb = 0; const satQ = [];
console.log(FILE + ' capture dvf ' + DVF + ' (V asked ' + f(o.V) + ', VD ' + f(VD) + ', Vs ' + f(Vs) + '); tail fittings ' + tailFit.map(i => i + ' ' + tag(def.beams[i].a) + '-' + tag(def.beams[i].b)).join(', '));
const line = (fr, out, de, Vt, why) => { const sat = satQ.reduce((s, v) => s + v, 0), tl = tailFit.reduce((s, i) => s + Fof(sim, i), 0);
  let wT = -1, wTi = -1; for (const i of tailAll) { const r = rOf(sim, i); if (r > wT) { wT = r; wTi = i; } }
  return (why || '') + 't ' + f(fr * dt) + ' V ' + f(out.V) + ' (asked ' + f(Vt) + ') nz ' + f(out.nz) + ' pitch ' + f(out.pitch * 57.2958, 1) + ' thC ' + f(thC * 57.2958, 1) + (Math.abs(thC + o.thMax) < 1e-6 ? ' (AT CLAMP)' : '') +
    ' de ' + f(de, 3) + ' (deI ' + f(deI, 3) + ') sat ' + sat + '/60 | tail fittings sum ' + f(tl / 1e3) + ' kN, worst tail ' + wTi + ' ' + tag(def.beams[wTi].a) + '-' + tag(def.beams[wTi].b) + ' ' + f(100 * wT, 0) + '% | twist ' + f(twist(sim.p) - tw0, 3); };
const breaks = [];
for (let fr = 0; fr < Tc * 60; fr++) {
  if (o.V0 && o.Tramp) Vt = o.V0 + (o.V - o.V0) * Math.min(1, fr / 60 / o.Tramp);
  const out = sim.out, V = out.V || Vt, q = fr ? (out.pitch - pPrev) / dt : 0, pr = fr ? (out.roll - rPrev) / dt : 0;
  let dh = hPrev == null ? 0 : out.hdg - hPrev; if (dh > Math.PI) dh -= 2 * Math.PI; if (dh < -Math.PI) dh += 2 * Math.PI; const r = dh / dt;
  pPrev = out.pitch; rPrev = out.roll; hPrev = out.hdg;
  thI += 0.004 * (V - Vt) * dt; thC = Math.max(-(o.thMax || 0.5), Math.min(0.5, thI + 0.012 * (V - Vt)));
  const eth = thC - out.pitch; deI += 0.6 * eth * dt;
  let de, da, dr;   // deform-sizing ITEM 1: GAME LAWS by default (gamelaw.js); the old capture loop with --ownloop
  if (AL.GL.OWN) { de = Math.max(-1, Math.min(1, deI + 1.5 * eth - 0.25 * q)); da = Math.max(-1, Math.min(1, -1.2 * out.roll - 0.4 * pr)); dr = Math.max(-1, Math.min(1, 0.3 * r));
    sim.ctl.de = de; sim.ctl.da = da; sim.ctl.dr = dr; sim.ctl.thr = thr; }
  else { if (!GSc) { GSc = AL.GL.game(sim, def, C); console.log('controls: ' + GSc.label + ' + pitch selected by the probe speed loop'); } ({ de, da, dr } = GSc.step(dt, { vert: 'PITCH', th: thC, thr })); }
  satQ.push(Math.abs(de) >= 0.98 ? 1 : 0); if (satQ.length > 60) satQ.shift();
  sim.step(dt);
  const br = sim.damage().broken; if (br.length > nb) { const nw = br.slice(nb); nb = br.length; breaks.push({ t: fr * dt, b: nw });
    console.log(line(fr, out, de, Vt, 'BREAK ' + nw.map(i => i + ' ' + tag(def.beams[i].a) + '-' + tag(def.beams[i].b) + ' ' + def.beams[i].cls + (def.beams[i].seam ? '/' + def.beams[i].seam : '')).join(',') + ' @ ')); if (breaks.length >= 6) break; }
  else if (fr % 15 === 0 && (fr > (breaks.length ? 0 : 1) * 0) && (!breaks.length) && fr % 60 === 0) console.log('  ' + line(fr, out, de, Vt));
  if (sim.stats().bad) { console.log('SIM BAD'); break; }
}
console.log('RESULT ' + JSON.stringify({ file: FILE, dvf: DVF, VD, breaks: breaks.slice(0, 6) }));
