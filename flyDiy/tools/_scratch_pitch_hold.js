// SCRATCH, never for master: how an aeroplane holds its pitch in level flight, still air. cwd = the tree's flyDiy.
//   node _scratch_pitch_hold.js <flyDiy root> <build.json> <out.json> [--k=1.3] [--quick]
// 1. the sheet: mass, stalls, static margin, landing flap. 2. trimmed level flight at k*Vs, flaps up: slow loops find the trim
// (tools/dmgdamp_evidence.js's), then elevator and throttle are FIXED at their average; ailerons and rudder keep the wings
// level throughout. 3. a pulse of +/-0.10 and +/-0.05 of elevator for 0.5 s, then 40 s hands off: the pulsed run minus the
// unpulsed one. 4. the trim elevator at 1.2 / 1.3 / 1.5 / 1.8 Vs: the stick's speed gradient (none = it does not tell speed).
// 5. the same level flight HELD by a pilot loop through the pulse: the elevator it takes.
// v3 (16 Dec): the first four scans settle to the last digit, with a steady SHAKE left in (pitch range 0.51 deg on master, 1.04 on
// limits 1a, the same at every loop gain). So the trim is judged on its 10 s MEANS (the last two windows within 0.05 deg and 0.003 of
// elevator), the shake is measured on its own (range, period, with the loops on and with every control fixed), and a pulse's
// effect is read on a 1 s running mean; the raw one is kept beside it.
'use strict';
const path = require('path'), fs = require('fs');
const [ROOT, BUILD, OUT] = process.argv.slice(2), argv = process.argv.slice(5), QUICK = argv.includes('--quick');
const KV = +((argv.find(a => a.startsWith('--k=')) || '--k=1.3').slice(4));
// --trim=<s> the trim time, --ki=<x> --kq=<x> the height loop's integral and pitch-rate gains, times the first ones (60 s, 1, 1 hunted:
// 16 Dec trial on master, pitch range 0.52 deg, elevator range 0.10). --scan: the trim alone, one line of ranges per 10 s window.
const opt = (k, d) => +((argv.find(a => a.startsWith('--' + k + '=')) || '--' + k + '=' + d).slice(k.length + 3)), TRIMS = opt('trim', 60), KI = opt('ki', 1), KQ = opt('kq', 1);
process.chdir(ROOT); const T = path.join(ROOT, 'tools'), q = f => require(path.join(T, f));
const PT = q('pilot_trace.js'); PT.loadPanel();
const C = q('flight_core.js'), TR = q('_tour_lib.js');
const r = (v, n = 3) => v == null || !isFinite(v) ? null : +(+v).toFixed(n), D = 57.29578;
// --set=cage.boomLen=3.825,fuselage.tailArm=6.5 : the saved card with those rows changed, through the same load
const SET = (argv.find(a => a.startsWith('--set=')) || '').slice(6); let FILE = path.resolve(BUILD);
if (SET) { const j = JSON.parse(fs.readFileSync(FILE, 'utf8')); for (const x of SET.split(',')) { const [p, v] = x.split('='), ks = p.split('.'); let o = j.spec; for (const k of ks.slice(0, -1)) o = o[k]; if (!(ks[ks.length - 1] in o)) throw new Error('no row ' + p); o[ks[ks.length - 1]] = +v; }
  FILE = path.resolve(OUT + '.card.json'); fs.writeFileSync(FILE, JSON.stringify(j)); }
const def0 = TR.defOf(C, PT, FILE), mk = () => { const d = C.buildGen(def0.spec); d.params = Object.assign({}, d.params, { damage: false }); return d; };
const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2], cross = (a, b) => [a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0]];
function rigid(sim, m) {
  let M = 0; const c = [0,0,0], u = [0,0,0];
  for (let i = 0; i < sim.n; i++) { M += m[i]; for (let k = 0; k < 3; k++) { c[k] += m[i]*sim.p[i*3+k]; u[k] += m[i]*sim.v[i*3+k]; } }
  for (let k = 0; k < 3; k++) { c[k] /= M; u[k] /= M; }
  let L = [0,0,0], xx=0,yy=0,zz=0,xy=0,xz=0,yz=0;
  for (let i = 0; i < sim.n; i++) { const a = [0,1,2].map(k => sim.p[i*3+k]-c[k]), v = [0,1,2].map(k => sim.v[i*3+k]-u[k]), h = cross(a, v);
    for (let k = 0; k < 3; k++) L[k] += m[i]*h[k];
    xx += m[i]*a[0]*a[0]; yy += m[i]*a[1]*a[1]; zz += m[i]*a[2]*a[2]; xy += m[i]*a[0]*a[1]; xz += m[i]*a[0]*a[2]; yz += m[i]*a[1]*a[2]; }
  const A = yy+zz, B = xx+zz, G = xx+yy, k0 = B*G-yz*yz, k1 = xy*G+yz*xz, k2 = xy*yz+B*xz, k4 = A*G-xz*xz, k5 = A*yz+xy*xz, k8 = A*B-xy*xy, det = A*k0-xy*k1-xz*k2;
  return { c, u, w: [(k0*L[0]+k1*L[1]+k2*L[2])/det, (k1*L[0]+k4*L[1]+k5*L[2])/det, (k2*L[0]+k5*L[1]+k8*L[2])/det] };
}
function state(sim, m) { const R = rigid(sim, m), ax = sim.axes(), f = ax[0].map(x => -x), u = ax[1], s = cross(f, u), V = Math.hypot(...R.u);
  return { V, h: R.c[1], vy: R.u[1], th: Math.asin(f[1]), phi: Math.atan2(-s[1], u[1]), p: dot(R.w, f), q: dot(R.w, s), r: dot(R.w, u), beta: Math.asin(dot(R.u, s)/V) }; }
const cl = (x, a) => Math.max(-a, Math.min(a, x));
// one flight: TRIM s of loops, then `free` s with mode 'fixed' (stick and throttle fixed) or 'held' (the loops go on), a pulse added to the elevator over the first 0.5 s
function fly(kv, free, pulse, mode) {
  const def = mk(); if (def.params.flaps) { /* flaps up */ }
  const m = def.nodes.map(n => n.m), sim = C.makeSim(def, null); sim.reset(0); if (sim.stance) sim.stance();
  const Vs = def.params.gen.Vs, Vt = kv * Vs, H0 = 1000, s0 = state(sim, m), ax = sim.axes()[0], fh = [-ax[0], -ax[2]], fl = Math.hypot(...fh);
  for (let i = 0; i < sim.n; i++) { sim.p[i*3+1] += H0 - s0.h; sim.v[i*3] = Vt*fh[0]/fl; sim.v[i*3+1] = 0; sim.v[i*3+2] = Vt*fh[1]/fl; }
  const ctl = sim.ctl; Object.assign(ctl, { thr: 0.7, de: 0, da: 0, dr: 0, flap: 0, gear: 0 });
  let iV = 0, iH = 0, iB = 0, acc = [0,0,0], rng = { th: [9,-9], vy: [99,-99], de: [9,-9] }; const TRIM = TRIMS, AVG = 10, win = [], mean = [], shk = [], w0 = () => ({ th: [9,-9], vy: [99,-99], de: [9,-9] }); let wr = w0(), ws = [0, 0, 0]; const dt = 1/60, out = [], de = [];
  const lat = s => { iB += s.beta*dt; ctl.da = cl(-1.2*s.phi - 0.25*s.p, 1); ctl.dr = cl(-1.5*s.beta - 0.6*iB - 0.3*s.r, 1); };
  const lon = s => { const eV = Vt - s.V; iV = cl(iV + eV*dt, 60); ctl.thr = Math.max(0, cl(0.7 + 0.08*eV + 0.02*iV, 1)); const eH = cl(0.25*(H0 - s.h), 3) - s.vy; iH += eH*dt; return cl(0.03*eH + 0.015*KI*iH - 0.4*KQ*s.q, 1); };
  for (let f = 0; f < TRIM*60; f++) { const s = state(sim, m); if (!isFinite(s.V)) return { nan: f/60 }; ctl.de = lon(s); lat(s);
    for (const [k, x] of [['th', s.th], ['vy', s.vy], ['de', ctl.de]]) wr[k] = [Math.min(wr[k][0], x), Math.max(wr[k][1], x)];
    ws[0] += s.th * D; ws[1] += ctl.de; ws[2]++; if (f >= (TRIM - 10)*60) shk.push(s);
    if ((f + 1) % 600 === 0) { mean.push([ws[0]/ws[2], ws[1]/ws[2]]); ws = [0, 0, 0]; win.push([(f + 1)/60, r((wr.th[1]-wr.th[0])*D, 2), r(wr.de[1]-wr.de[0], 4), r(wr.vy[1]-wr.vy[0], 2), r(s.V, 2), r(ctl.thr, 2)]); wr = w0(); }
    if (f >= (TRIM-AVG)*60) { acc[0] += ctl.thr; acc[1] += ctl.de; acc[2]++; for (const k of ['th','vy']) rng[k] = [Math.min(rng[k][0], s[k]), Math.max(rng[k][1], s[k])]; rng.de = [Math.min(rng.de[0], ctl.de), Math.max(rng.de[1], ctl.de)]; }
    sim.step(dt); }
  const tr = { thr: acc[0]/acc[2], de: acc[1]/acc[2] }, s1 = state(sim, m);
  for (let f = 0; f < free*60; f++) { const s = state(sim, m); if (!isFinite(s.V)) return { nan: TRIM + f/60 }; if (mode !== 'dead') lat(s);
    if (mode === 'held') ctl.de = lon(s); else { ctl.thr = tr.thr; ctl.de = tr.de; }
    de.push(ctl.de); ctl.de = cl(ctl.de + (f < 30 ? pulse : 0), 1); out.push(s); sim.step(dt); }
  return { Vs, Vt, tr, win, mean, shk, at: { V: s1.V, th: s1.th*D, vy: s1.vy }, settle: { pitch: (rng.th[1]-rng.th[0])*D, vy: rng.vy[1]-rng.vy[0], de: rng.de[1]-rng.de[0] }, out, de };
}
// a shake: the range and the period of one signal about its own 1 s mean
const smooth = (x, w = 60) => { const o = [], h = w >> 1; let a = 0; const c = [0]; for (const v of x) c.push(a += v); for (let i = 0; i < x.length; i++) { const l = Math.max(0, i - h), r2 = Math.min(x.length, i + h); o.push((c[r2] - c[l]) / (r2 - l)); } return o; };
const shake = (o, k, g) => { const x = o.map(s => s[k] * g), e = smooth(x), y = x.map((v, i) => v - e[i]).slice(60, -60); let z = 0; for (let i = 1; i < y.length; i++) if (y[i] >= 0 && y[i - 1] < 0) z++; return { range: r(Math.max(...y) - Math.min(...y), 3), perSecond: r(z / (y.length / 60), 2) }; };
const G = def0.params.gen || {}, sh = C.genShakedown(mk(), { corners: false });
const S = def0.spec, R = { build: path.basename(BUILD), mass: r(def0.nodes.reduce((a, n) => a + n.m, 0), 1), Vs: r(G.Vs, 2), VsFlap: r(G.VsFlap, 2), ldg: def0.params.flaps && def0.params.flaps.ldg,
  tailArm: S.fuselage && S.fuselage.tailArm, set: SET || null, hX: r(S.tail && S.tail.hX), cabinH: r(S.cabin && S.cabin.h), margin: r(sh && sh.staticMargin, 4), cgX: r(sh && sh.cgX, 4), cBar: r(sh && sh.cBar), k: KV };
console.log('SHEET ' + JSON.stringify(R));
if (argv.includes('--sheet')) { fs.writeFileSync(OUT, JSON.stringify(R)); process.exit(0); }
if (argv.includes('--scan')) { const o = fly(KV, 0, 0, 'fixed'); R.scan = { ki: KI, kq: KQ, trim: TRIMS, cols: 't, pitch range deg, elevator range, vy range, V, throttle (last 10 s)', win: o.win || null, nan: o.nan == null ? null : o.nan }; console.log('SCAN ' + JSON.stringify(R)); fs.writeFileSync(OUT, JSON.stringify(R)); process.exit(0); }
R.loop = { ki: KI, kq: KQ, trim: TRIMS };
const FREE = QUICK ? 10 : 40, ref = fly(KV, FREE, 0, 'fixed');
if (ref.nan != null) { R.nan = ref.nan; console.log('HOLD ' + JSON.stringify(R)); fs.writeFileSync(OUT, JSON.stringify(R)); process.exit(0); }
R.trim = { V: r(ref.Vt, 2), thr: r(ref.tr.thr), de: r(ref.tr.de, 4), at: { V: r(ref.at.V, 2), pitch: r(ref.at.th, 2), vy: r(ref.at.vy, 2) }, settle: { pitch: r(ref.settle.pitch, 2), vy: r(ref.settle.vy, 2), de: r(ref.settle.de, 4) } };
const sw = (o, a, b, k, g) => { const x = o.slice(a*60, b*60).map(s => s[k]*g); return [r(Math.min(...x), 2), r(Math.max(...x), 2)]; };
{ const M2 = ref.mean.slice(-2), dead = fly(KV, 10, 0, 'dead'); R.trim.means = M2.map(x => [r(x[0], 3), r(x[1], 4)]);
  R.trim.settled = M2.length === 2 && Math.abs(M2[1][0] - M2[0][0]) < 0.05 && Math.abs(M2[1][1] - M2[0][1]) < 0.003;
  R.shake = { loopsOn: { pitch: shake(ref.shk, 'th', D), rate: shake(ref.shk, 'q', D), roll: shake(ref.shk, 'phi', D), yawRate: shake(ref.shk, 'r', D) }, allFixed: dead.nan != null ? { nan: dead.nan } : { pitch: shake(dead.out, 'th', D), rate: shake(dead.out, 'q', D), roll: shake(dead.out, 'phi', D) } };
  if (argv.includes('--shake') || !R.trim.settled) { console.log('SHAKE ' + (R.trim.settled ? '' : 'NOT SETTLED ') + JSON.stringify(R)); fs.writeFileSync(OUT, JSON.stringify(R)); process.exit(0); } }
R.alone = { what: 'stick fixed, no pulse', pitch20: sw(ref.out, 0, 20, 'th', D), pitch40: sw(ref.out, 0, FREE, 'th', D), V40: sw(ref.out, 0, FREE, 'V', 1) };
R.pulse = {};
for (const p of QUICK ? [0.1] : [0.1, -0.1, 0.05]) {
  const o = fly(KV, FREE, p, 'fixed'); if (o.nan != null) { R.pulse[p] = { nan: o.nan }; continue; }
  const raw = o.out.map((s, i) => (s.th - ref.out[i].th)*D), d = smooth(raw), v = o.out.map((s, i) => s.V - ref.out[i].V), pk = (a, b) => { const x = d.slice(a*60, b*60); return x.length ? r(Math.max(...x.map(Math.abs)), 2) : null; };
  const qd = o.out.map((s, i) => Math.abs(s.q - ref.out[i].q)*D), qp = Math.max(...qd); let last = 0; qd.forEach((x, i) => { if (x > 0.1*qp) last = i; });
  R.pulse[p] = { rawPeak: r(Math.max(...raw.map(Math.abs)), 2), peak: pk(0, FREE), by5s: [0,5,10,15,20,25,30,35].filter(a => a < FREE).map(a => pk(a, a + 5)), at: [1,2,3,5,8,10,15,20,30,39.9].filter(t => t < FREE).map(t => [t, r(d[Math.floor(t*60)], 2), r(v[Math.floor(t*60)], 2)]), qPeak: r(qp, 2), qUnder10pct: r(last/60, 1),
    total20: sw(o.out, 0, Math.min(20, FREE), 'th', D), V20: sw(o.out, 0, Math.min(20, FREE), 'V', 1) };
}
if (!QUICK) {
  const h = fly(KV, 20, 0.1, 'held'), h0 = fly(KV, 20, 0, 'held');
  if (h.nan == null && h0.nan == null) { const e = h.de.map((x, i) => x - h0.de[i]), d = h.out.map((s, i) => (s.th - h0.out[i].th)*D); let last = 0; d.forEach((x, i) => { if (Math.abs(x) > 0.3) last = i; });
    R.held = { what: 'the same pulse with the loops holding height', de: [r(Math.min(...e), 4), r(Math.max(...e), 4)], pitch: [r(Math.min(...d), 2), r(Math.max(...d), 2)], within03degAfter: r(last/60, 1) }; }
  R.stick = [1.2, 1.5, 1.8].map(k => { const o = fly(k, 0, 0, 'fixed'); return o.nan != null ? [k, 'nan'] : [k, r(o.Vt, 1), r(o.at.V, 1), r(o.tr.de, 4), r(o.tr.thr, 2), r(o.settle.pitch, 2)]; });
  R.stick.splice(1, 0, [KV, r(ref.Vt, 1), r(ref.at.V, 1), r(ref.tr.de, 4), r(ref.tr.thr, 2), r(ref.settle.pitch, 2)]);
}
console.log('HOLD ' + JSON.stringify(R)); fs.writeFileSync(OUT, JSON.stringify(R));
