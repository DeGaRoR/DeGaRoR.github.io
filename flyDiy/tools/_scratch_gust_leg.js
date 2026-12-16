// SCRATCH, never for master: the water circuit of one build, calm or in one wind with gusts, with what A0's bar for limits 1a asks
// (flydiy-notes/plans/FLOWN-LIMITS-2026-12-16.md, "The Rod boat"). The game's flight (tools/_tour_lib.js gameHost). cwd = flyDiy.
//   node _scratch_gust_leg.js <flyDiy root> <build.json> <from,to> <out.json> [--wind=<m/s>,<gust m/s>,<deg off the bow>] [--max=s]
// The gust number is an AMPLITUDE IN M/S (09_climate addGust: sines in place and time, no random seed: the same on both sides).
'use strict';
const path = require('path'), fs = require('fs');
const [ROOT, BUILD, ORD, OUT] = process.argv.slice(2), argv = process.argv.slice(6), opt = (k, d) => { const a = argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
process.chdir(ROOT); const T = path.join(ROOT, 'tools'), q = f => require(path.join(T, f));
const PT = q('pilot_trace.js'); PT.loadPanel();
const C = q('flight_core.js'), IN = q('island_node.js'), TR = q('_tour_lib.js');
const MAX = +opt('max', 1800), WIND = opt('wind', ''), r = (v, n = 2) => v == null || !isFinite(v) ? null : +(+v).toFixed(n), D = 57.29578;
const mkDef = () => { const d = TR.defOf(C, PT, path.resolve(BUILD)); d.params = Object.assign({}, d.params, { damage: false }); return d; };
const W = TR.tourWorld(C, IN, fs).W, A = id => W.aerodromes.find(x => x.id === id), [a, b] = ORD.split(',').map(A);
if (!a || !b) throw new Error('no such aerodrome in ' + ORD);
let day = null, wind = null;
if (WIND) { // the wind from <off> degrees off the bow of the boat as it stands for its take-off (read off a first, unflown host)
  const [u, g, off] = WIND.split(',').map(Number), ax = TR.gameHost(C, W, mkDef(), a, b, { day: null, damage: false }).sim.axes()[0];
  const hd = Math.round(Math.atan2(-ax[2], -ax[0]) * D) / D, fx = Math.cos(hd), fz = Math.sin(hd), o = off / D,   // (to the whole degree: both sides the same)
    c = Math.cos(o), s = Math.sin(o);
  wind = { base: [-u * (fx * c - fz * s), 0, -u * (fz * c + fx * s)], gust: g, refH: 10 };
  day = TR.gameDay(C); day.wind = wind;
}
const H = TR.gameHost(C, W, mkDef(), a, b, { day, damage: false }), sim = H.sim, G = (H.def.params || {}).gen || {}, S = H.def.spec;
// the wind as the world gives it at one fixed point, 100 m over the lane: the same numbers on both sides, or the pair is void
const at = []; if (wind) for (let t = 0; t <= 300; t += 1) { const w = W.wind(a.x, 100, a.z, t); at.push([w[0], w[1], w[2]]); }
const hs = at.map(w => Math.hypot(w[0], w[2])), ws = at.map(w => w[1]);
const head = { build: path.basename(BUILD), order: ORD, wind: wind ? { asked: WIND, base: wind.base.map(x => r(x, 4)), gust: wind.gust, at100m: { mean: r(hs.reduce((x, y) => x + y, 0) / hs.length, 3), min: r(Math.min(...hs), 3), max: r(Math.max(...hs), 3), upDown: [r(Math.min(...ws), 3), r(Math.max(...ws), 3)] } } : 'calm',
  mass: r(sim.totalM, 1), Vs: r(G.Vs), VsFlap: r(G.VsFlap), tailArm: r(S.fuselage && S.fuselage.tailArm, 3) };
console.log('HEAD ' + JSON.stringify(head));
H.queueCmd({ cmd: 'start' });
const ALL = [], phases = [], wetEv = []; let t = 0, ph0 = null, lift = null, air = false, touch = null, stop = null, end = 'timeout', wasWet = true;
for (let k = 0; k < MAX * 60; k++) {
  H.step(); t += 1 / 60; const ap = H.ap, ph = ap.phase, m = ap._m || {}, c = sim.ctl || {}, v = sim.cgVel(), cg = sim.cgPos(), vg = Math.hypot(v[0], v[2]);
  if (!isFinite(cg[0])) { end = 'NaN'; break; }
  if (ph !== ph0) { phases.push(ph + '@' + r(t, 1)); ph0 = ph; }
  const wet = !!(sim.hydro && sim.hydro.floats && sim.hydro.floats.some(x => x.wet > 0)), V = sim.out && sim.out.V > 0 ? sim.out.V : vg, fl = Math.max(0, Math.min(1, +c.flap || 0));
  if (!lift && ph === 'LIFTOFF' && !wet) lift = { t: r(t, 1), ias: r(V) };
  if (lift && m.agl > 15) air = true;
  if (lift && wet !== wasWet) wetEv.push([r(t, 1), ph, wet ? 'wet' : 'dry']);
  wasWet = wet;
  if (air && !touch && wet) touch = { t: r(t, 1), ph, ias: r(V), vs: r(v[1]), pitch: r((m.pitch || 0) * D, 1) };
  if (touch && !stop && vg < 1) stop = { t: r(t, 1) };
  // [t, phase, in the air before the touch, wet, airspeed, over the stall at the flap set, height, climb, pitch, bank, elevator, throttle, flap]
  ALL.push([t, ph, lift && !touch && !wet ? 1 : 0, wet ? 1 : 0, V, V / (G.Vs + ((G.VsFlap || G.Vs) - G.Vs) * fl), m.agl, v[1], (m.pitch || 0) * D, (m.bank || 0) * D, c.de || 0, c.thr || 0, fl]);
  if (ph === 'ABORT' || (ph === 'STOPPED' && (lift || (ap.report && ap.report.outcome === 'declined')))) { end = ph; break; }
}
// per phase in the air: the whole range, and the largest swing about its own 3 s mean (the pilot's own measure, 43_pilot PILOT_FQ)
const swing = (x, i) => { let e = null, hi = 0; for (const s of x) { if (e === null) e = s[i]; e += (s[i] - e) / 180; hi = Math.max(hi, Math.abs(s[i] - e)); } return hi; };
const rng = (x, i) => x.length ? Math.max(...mm(x, i)) - Math.min(...mm(x, i)) : 0, mm = (x, i) => { let lo = Infinity, hi = -Infinity; for (const s of x) { if (s[i] < lo) lo = s[i]; if (s[i] > hi) hi = s[i]; } return [lo, hi]; };
const rec = x => ({ s: r(x.length / 60, 1), noseRange: r(rng(x, 8), 2), noseSwing: r(swing(x, 8), 2), elevRange: r(rng(x, 10), 3), elevSwing: r(swing(x, 10), 3), elevMost: r(Math.max(...mm(x, 10).map(Math.abs)), 3), overStall: r(mm(x, 5)[0], 3) });
const P = {}; for (const s of ALL) if (s[2]) (P[s[1]] || (P[s[1]] = [])).push(s);
const byPhase = Object.fromEntries(Object.entries(P).map(([k, x]) => [k, rec(x)]));
// the cruise leg: the downwind, else the longest settled leg; its first 10 s (the roll-out of the turn) left out, then two halves and 10 s windows
const LG = P.DOWNWIND ? 'DOWNWIND' : ['ENROUTE', 'ROUTE', 'INBOUND'].filter(k => P[k]).sort((x, y) => P[y].length - P[x].length)[0], leg = LG ? P[LG].slice(600) : [], half = leg.length >> 1;
const cruise = leg.length > 600 ? { leg: LG, s: r(leg.length / 60, 1), first: rec(leg.slice(0, half)), second: rec(leg.slice(half)), per10s: Array.from({ length: Math.floor(leg.length / 600) }, (_, i) => { const x = rec(leg.slice(i * 600, i * 600 + 600)); return [x.noseSwing, x.elevSwing]; }) } : { leg: LG || null, s: r(leg.length / 60, 1), short: true };
const R = H.ap.report || {}, Q = R.quality || {};
const out = Object.assign(head, { end, outcome: R.outcome || null, t: r(t, 1), lift, touch, stop, phases, byPhase, cruise, wetAfterLift: wetEv.slice(0, 60),
  quality: (Q.rows || []).map(x => [x.id, x.value, x.level]), landing: R.landing || null, verdicts: (R.verdicts || []).map(x => r(x.t, 0) + ' ' + x.code) });
fs.writeFileSync(OUT, JSON.stringify(Object.assign({}, out, { cols: 't,phase,inAir,wet,V,overStall,agl,vs,pitch,bank,elev,thr,flap', rows: ALL.filter((_, i) => i % 6 === 0).map(s => s.map((x, i) => i === 1 ? x : r(x, i === 10 || i === 5 ? 3 : 2)).join(',')) })));
console.log('GUST ' + JSON.stringify(out));
