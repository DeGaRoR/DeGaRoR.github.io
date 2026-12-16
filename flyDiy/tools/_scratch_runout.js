// SCRATCH, never for master: THE WATER RUN-OUT. A floatplane put on still water at planing speed, throttle shut, left to slow
// down to 3 m/s: how far the nose rises as it leaves the step, and which of the suspects moves that (the step's place against
// the CG, the elevator, the afterbody, the wake law). cwd = the tree's flyDiy.
//   node _scratch_runout.js <flyDiy root> <out.json> [--only key,key] [--quick]
'use strict';
const path = require('path'), fs = require('fs'), os = require('os');
const [ROOT, OUT] = process.argv.slice(2), argv = process.argv.slice(4);
const ONLY = argv.includes('--only') ? argv[argv.indexOf('--only') + 1].split(',') : null, QUICK = argv.includes('--quick');
process.chdir(ROOT); const T = path.join(ROOT, 'tools'), q = f => require(path.join(T, f));
const PT = q('pilot_trace.js'); PT.loadPanel();
const C = q('flight_core.js'), TR = q('_tour_lib.js'), D = 180 / Math.PI;
const r = (v, n = 2) => v == null || !isFinite(v) ? null : +(+v).toFixed(n);
const rd = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const PC6 = 'builds/candidates/pc6_floats_2026-11-13.json', CES = 'bugReports/cessnaFloatsWOrks.json', STC = 'tools/fixtures/test_copies/c172r_wipline2350_stcprop_2026-10-20.json',
  BVR = 'builds/player/beaver_2026-12-04.json', CUB = 'builds/pa18_floats_2026-10-23.json';
// the Beaver card is on wheels: for this test alone it wears the PC-6's Wipline 6100 rows (the same float is sold for both), the
// step on the garage's own 12-degree rule (fltZ 0), the seaplane hull (no amphibian wheels)
const flt = () => Object.fromEntries(Object.entries(rd(PC6).spec.cage).filter(([k]) => /^flt/.test(k)));
const onFloats = j => { j.spec.gear = Object.assign({}, j.spec.gear, { type: 'floats' }); Object.assign(j.spec.cage, flt(), { gearFloats: 1, fltZ: 0, fltAmph: 0 }); };
const set = (k, v) => j => { j.spec.cage[k] = v; };
// key: [file, card change, hull change (the flown record), elevator below 0.7 Vs: a number, or 'pilot' = +0.15]
const CASES = {
  pc6: [PC6], pc6_rule: [PC6, set('fltZ', 0)], pc6_half: [PC6, set('fltZ', 0.3)],
  pc6_de0: [PC6, null, null, 0], pc6_dem3: [PC6, null, null, -0.3], pc6_de6: [PC6, null, null, 0.6],
  pc6_aft4: [PC6, set('fltAft', 4)], pc6_wake0: [PC6, null, { wakeSM: 0 }],
  cess: [CES], stc172: [STC], cub: [CUB], beaver6100: [BVR, onFloats], beaver6100_fwd: [BVR, j => { onFloats(j); j.spec.cage.fltZ = 0.59; }],
};
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cl = (x, a) => Math.max(-a, Math.min(a, x));
function run(key) {
  const [file, card, hull, deLow] = CASES[key], j = rd(file); if (!j.spec) throw new Error('no spec in ' + file);
  if (card) card(j);
  const tmp = path.join(os.tmpdir(), 'runout_' + process.pid + '_' + key + '.json'); fs.writeFileSync(tmp, JSON.stringify(j));
  const def = TR.defOf(C, PT, tmp); fs.unlinkSync(tmp); def.params = Object.assign({}, def.params, { damage: false });
  if (!def.parts.floats || !def.parts.floats.length) throw new Error(key + ': no floats flown');
  if (hull) for (const f of def.parts.floats) Object.assign(f.P, hull);
  const world = C.makeWorld(); world.setWind({ base: [0, 0, 0], gust: 0, refH: 10 });
  const sim = C.makeSim(def, world); sim.reset(0);
  const G = def.params.gen || {}, Vs = G.VsFlap || G.Vs, V0 = 1.0 * (G.Vs || Vs), P = def.parts.floats[0].P, m = sim.m, p = sim.p, v = sim.v;
  let M = 0, cx = 0, cy = 0; for (const n of def.nodes) { M += n.m; cx += n.p[0] * n.m; cy += n.p[1] * n.m; } cx /= M; cy /= M;
  const keel = def.nodes[def.parts.floats[0].tetra[0]].p, bow = def.nodes[def.parts.floats[0].tetra[1]].p;
  // the keel flat's own angle in the airframe: what the aeroplane's nose reads over the float's trim
  const inc = Math.atan2(bow[1] - keel[1], keel[0] - bow[0]) * D;
  const head = { key, file: path.basename(file), mass: r(M, 0), Vs: r(G.Vs), VsFlap: r(G.VsFlap), stepAft: r(keel[0] - cx, 3), cgOverKeel: r(cy - keel[1], 3), stepDeg: r(Math.atan2(keel[0] - cx, cy - keel[1]) * D, 1),
    bowNodeDeg: r(inc, 2), inc: P.inc, float: { L: r(P.L), B: r(P.B, 3), xs: r(P.xs, 3), hs: r(P.hs, 3), aft: P.aftAngle, beta: r(P.beta, 1), wakeSM: P.wakeSM } };
  console.log('HEAD ' + JSON.stringify(head));
  const c0 = sim.cgPos(), X0 = 0, Z0 = 1600, wh = world.waterH(X0, Z0), iK = def.parts.floats[0].tetra[0];
  const ax0 = sim.axes()[0], hl = Math.hypot(ax0[0], ax0[2]), dy = wh + 0.02 - p[iK * 3 + 1];
  for (let i = 0; i < sim.n; i++) { p[i * 3] += X0 - c0[0]; p[i * 3 + 1] += dy; p[i * 3 + 2] += Z0 - c0[2]; v[i * 3] = -V0 * ax0[0] / hl; v[i * 3 + 1] = -0.3; v[i * 3 + 2] = -V0 * ax0[2] / hl; }
  const c = sim.ctl; Object.assign(c, { thr: 0, de: 0, da: 0, dr: 0, flap: 0 });
  const hd0 = Math.atan2(-ax0[2], -ax0[0]); let t = 0, pP = null, pB = null, pH = null, iT = 0, low = false; const rows = [], TH = 7;
  const F = sim.hydro.floats, aft = fx => { let a = 0; const pn = fx.F.panels, per = fx.out.per; for (let k = 0; k < per.length; k++) { const o = per[k]; if (!o.wet || pn[k].body !== 'A') continue;
    for (const f of [o.Fs, o.Fp, o.Ff, o.Fx, o.Fm, o.Fr, o.Fk]) if (f) a += f[1]; } return a; };
  let peak = { p: -99 }, dip = { p: 99 }, rate = 0, bankMax = 0, swing = 0;
  for (let s = 0; s < (QUICK ? 10 : 45) * 60; s++) {
    const ax = sim.axes(), th = Math.asin(cl(-ax[0][1], 1)) * D, bk = Math.asin(cl(ax[2][1], 1)), hd = Math.atan2(-ax[0][2], -ax[0][0]);
    const vg = sim.cgVel(), V = Math.hypot(vg[0], vg[2]); if (!isFinite(V)) { head.nan = t; break; }
    const qd = pP == null ? 0 : (th - pP) * 60, bd = pB == null ? 0 : (bk - pB) * 60; let eh = hd - hd0; while (eh > Math.PI) eh -= 2 * Math.PI; while (eh < -Math.PI) eh += 2 * Math.PI;
    const hr = pH == null ? 0 : (eh - pH) * 60; pP = th; pB = bk; pH = eh;
    if (V < 0.7 * Vs) low = true;
    if (!low) { iT = cl(iT + 0.01 * (TH - th) / 60, 0.15); c.de = cl(0.03 * (TH - th) - 0.01 * qd + iT, 0.35); } else c.de = deLow == null ? 0.15 : deLow;
    c.da = SGN.a * cl(1.5 * bk + 0.4 * bd, 1); c.dr = SGN.r * cl(2 * eh + 1.0 * hr, 1);
    if (s > 30) { if (th > peak.p) { peak = { p: th, V, t, de: c.de }; dip = { p: 99 }; } else if (th < dip.p && V > 6) dip = { p: th, V, t }; rate = Math.max(rate, Math.abs(qd)); bankMax = Math.max(bankMax, Math.abs(bk) * D); swing = Math.max(swing, Math.abs(eh) * D); }
    if (s % 6 === 0) { const W = M * 9.81; rows.push([r(t, 1), r(V), r(th, 1), r(c.de), r(F.reduce((a, f) => a + f.out.F[1], 0) / W, 3), r(F.reduce((a, f) => a + aft(f), 0) / W, 3), r(F[0].out.dEdge, 3), r(F[0].out.smLK, 2), r(bk * D, 1), r(eh * D, 1)]); }
    if (V < 3) break; sim.step(1 / 60); t += 1 / 60;
  }
  const at = V => { let b = null; for (const x of rows) if (!b || Math.abs(x[1] - V) < Math.abs(b[1] - V)) b = x; return b && Math.abs(b[1] - V) < 0.6 ? b[2] : null; };
  const res = Object.assign(head, { peak: { pitch: r(peak.p, 1), V: r(peak.V, 1), de: r(peak.de) }, dip: { pitch: r(dip.p, 1), V: r(dip.V, 1) }, maxRate: r(rate, 1), bankMax: r(bankMax, 1), swing: r(swing, 1),
    pitchAt: Object.fromEntries([24, 22, 20, 18, 16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5].map(V => [V, at(V)])) });
  console.log('RUN ' + JSON.stringify(res)); return Object.assign({}, res, { cols: 't,V,pitch,de,lift/W,aftLift/W,stepDepth,wetKeel,bank,heading', rows });
}
// the signs of aileron and rudder, found once: a wrong one shows as a growing bank or swing, so each case is also judged on those
const SGN = { a: argv.includes('--flipA') ? 1 : -1, r: argv.includes('--flipR') ? -1 : 1 };
const out = []; for (const k of Object.keys(CASES)) { if (ONLY && !ONLY.includes(k)) continue; try { out.push(run(k)); } catch (e) { console.log('THREW ' + k + ' ' + e.stack.split('\n').slice(0, 3).join(' | ')); } fs.writeFileSync(OUT, JSON.stringify(out)); }
console.log('DONE ' + out.length);
