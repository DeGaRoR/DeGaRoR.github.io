// GLIDERS (WS-524) the glider's still-air polar from the game's own build, with the drag split: the axial rows (the
// fuselage, the gear, the pod... params.gen.drag, CdA m^2) against the surfaces (the wing and tail strips: profile and
// induced), and the induced share an elliptic wing would have (CL^2 / (pi AR e), e 0.9) - where a low L/D comes from.
// node tools/glider_polar.js <ls4|archae> [--V=20,24,28,32,36] [--cage=key:value,..] [--flap=<0..1|ldg>]
// (--flap, * Pilot 23 Dec - the brakeless glider's short field: the polar with the flap down - sim.ctl.flap set before every
//  probe; ldg = the card's landing setting, def.params.flaps.ldg - so the L/D and the sink at full flap are measured, not a
//  0.6 of the clean ratio)
'use strict';
const path = require('path'), fs = require('fs');
const T = __dirname + '/';
const FILES = { ls4: 'builds/candidates/ls4_2026-11.json', archae: 'builds/archaeopteryx_2026-11-10.json' };
const plane = process.argv[2];
const arg = k => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.split('=').slice(1).join('=') : null; };
const LB = require(T + '_load_build.js');
const C = require(T + 'flight_core.js');
const RAW = JSON.parse(fs.readFileSync(path.join(T, '..', FILES[plane]), 'utf8')), RS = RAW.spec || RAW;
if (arg('cage')) { RS.cage = Object.assign({}, RS.cage); for (const kv of arg('cage').split(',')) { const [k, v] = kv.split(':'); RS.cage[k] = +v; } }
// (the landing flap's verdict as genTrim reached it: 64_gen_build's GEN_TRIM_TRACE hook, a tool's window only)
const TRIMLOG = []; global.GEN_TRIM_TRACE = (k, o) => TRIMLOG.push(k + ' ' + JSON.stringify(o, (kk, v) => typeof v === 'number' ? +v.toFixed(4) : v));
const lb = LB.loadBuild(RAW);
const def = C.buildGen(C.genMigrateSpec(lb.spec));
const sim = C.makeSim(def, null); sim.reset(0);
const FLAP = arg('flap') == null ? 0 : arg('flap') === 'ldg' ? +((def.params.flaps && def.params.flaps.ldg) || 1) : +arg('flap');
sim.ctl.flap = FLAP;
const g = def.params.gen || {}, D = g.drag || {}, W = sim.totalM * 9.81, rho = C.RHO;
const Sw = g.Sw || g.S || g.wingArea || (def.params.wing && def.params.wing.S) || 0, b = g.span || g.b || (def.params.wing && def.params.wing.span) || 0;
const AR = Sw > 0 && b > 0 ? b * b / Sw : 0;
const f = (x, d = 2) => (x == null || !isFinite(x)) ? '-' : (+x).toFixed(d);
const aMax = 0.85 * C.genStallAngle(def);
// (64_gen_build's genProbeAt / genAlphaForLift, not exported to node: the same prescribed-flow probe, the rest pose)
const probeAt = (V, al) => { const [xA, yU] = sim.axes(), vel = [0, 0, 0]; for (let k = 0; k < 3; k++) vel[k] = -V * (Math.cos(al) * xA[k] + Math.sin(al) * yU[k]); const r = sim.probe(vel);
  r.drag = -(r.Fx * -Math.cos(al) * xA[0] + r.Fy * -Math.cos(al) * xA[1] + r.Fz * -Math.cos(al) * xA[2]) - (r.Fx * -Math.sin(al) * yU[0] + r.Fy * -Math.sin(al) * yU[1] + r.Fz * -Math.sin(al) * yU[2]); return r; };
const alphaFor = V => { let a0 = 0.01, a1 = 0.09, f0 = probeAt(V, a0).Fy - W, f1 = probeAt(V, a1).Fy - W; for (let i = 0; i < 12; i++) { if (Math.abs(f1 - f0) < 1e-9) break; let a2 = a1 - f1 * (a1 - a0) / (f1 - f0); a2 = Math.min(aMax, Math.max(-0.06, a2)); a0 = a1; f0 = f1; a1 = a2; f1 = probeAt(V, a1).Fy - W; if (Math.abs(f1) < 0.5) break; } return a1; };
console.log('PLANE ' + plane + ' mass ' + f(sim.totalM, 1) + ' kg, S ' + f(Sw) + ' m^2, span ' + f(b) + ' m, AR ' + f(AR, 1) + ', Vs ' + f(g.Vs) + ' m/s, stall AoA ' + f(C.genStallAngle(def) * 57.3, 1) + ' deg');
const rows = Object.entries(D).filter(([k, v]) => typeof v === 'number' && v > 0).map(([k, v]) => k + ' ' + f(v, 4)).join(', ');
console.log('AXIAL ROWS (CdA m^2): ' + rows);
// (the landing flap's verdict, genTrim's G2034 / G970 / G2810 - why a card lands flapless: the approach trim against its budget, the
//  flare's elevator at 1.10 Vs of the landing setting against 0.35, the notch landPartial found)
for (const l of TRIMLOG) console.log('  TRIM ' + l);
console.log('LANDING FLAP ' + JSON.stringify({ flaps: def.params.flaps, deAppr: g.deAppr, deFlare: g.deFlare, flareFlapless: g.flareFlapless, landsFlapless: g.landsFlapless, landsPartialFlap: g.landsPartialFlap, flapLdgFull: g.flapLdgFull, apprTrimFail: g.apprTrimFail, VsFlap: g.VsFlap, VsFlapAP: g.VsFlapAP, VAppr: def.params.ap && def.params.ap.VAppr }, (k, v) => typeof v === 'number' ? +v.toFixed(4) : v));
const sh = C.genShakedown(def, { corners: false }); sim.ctl.flap = FLAP;   // (the shakedown may leave the flap where it measured)
console.log('FLAP ' + f(FLAP, 2) + (FLAP > 0 ? ' (the card\'s landing setting ' + f(def.params.flaps && def.params.flaps.ldg, 2) + ')' : ' (clean)'));
console.log('SHAKEDOWN ' + JSON.stringify(Object.fromEntries(Object.entries(sh).filter(([k, v]) => typeof v === 'number' && /LD|sink|Vbest|Vmin|Vs|Vy|Vx/i.test(k)).map(([k, v]) => [k, +v.toFixed(2)]))));
const Vs = (arg('V') || '18,20,22,24,26,28,30,33,36,40').split(',').map(Number);
console.log('   V    CL     L/D   sink   CdA total  axial  surfaces  (elliptic induced e0.9)  surf-minus-induced (the profile)');
for (const V of Vs) {
  const q = 0.5 * rho * V * V, a = alphaFor(V);
  if (!(a < aMax)) { console.log(f(V, 1).padStart(5) + '  (past 0.85 of the stall AoA)'); continue; }
  const pr = probeAt(V, a);
  const CL = W / (q * Sw), cda = pr.drag / q, ax = D.axial || 0, surf = cda - ax;
  const ind = Sw > 0 && AR > 0 ? CL * CL / (Math.PI * AR * 0.9) * Sw : 0;
  console.log(f(V, 1).padStart(5) + f(CL, 3).padStart(7) + f(W / pr.drag, 1).padStart(7) + f(V * pr.drag / W, 2).padStart(7) + f(cda, 4).padStart(10) + f(ax, 4).padStart(8) + f(surf, 4).padStart(9) + f(ind, 4).padStart(14) + f(surf - ind, 4).padStart(16) + '  (CD0-ish ' + f((surf - ind) / Sw, 4) + ')');
}
