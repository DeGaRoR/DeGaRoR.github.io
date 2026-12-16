// SCRATCH, never for master: one leg from the water to a full stop on the water, THE GAME'S FLIGHT (tools/_tour_lib.js
// gameHost), with the landing's own numbers. cwd = the tree's flyDiy.
//   node _scratch_water_leg.js <flyDiy root> <build.json> <from,to> <out.json> [--calm] [--max s]
'use strict';
const path = require('path'), fs = require('fs');
const [ROOT, BUILD, ORD, OUT] = process.argv.slice(2), argv = process.argv.slice(6);
process.chdir(ROOT); const T = path.join(ROOT, 'tools'), q = f => require(path.join(T, f));
const PT = q('pilot_trace.js'); PT.loadPanel();
const C = q('flight_core.js'), IN = q('island_node.js'), TR = q('_tour_lib.js');
const MAX = argv.includes('--max') ? +argv[argv.indexOf('--max') + 1] : 1800, calm = argv.includes('--calm');
const r = (v, n = 2) => v == null || !isFinite(v) ? null : +(+v).toFixed(n);
const def = TR.defOf(C, PT, path.resolve(BUILD)); def.params = Object.assign({}, def.params, { damage: false });
const W = TR.tourWorld(C, IN, fs).W, A = id => W.aerodromes.find(x => x.id === id), [a, b] = ORD.split(',').map(A);
if (!a || !b) throw new Error('no such aerodrome in ' + ORD + ': ' + W.aerodromes.map(x => x.id).join(' '));
const H = TR.gameHost(C, W, def, a, b, { day: calm ? null : undefined, damage: false }), sim = H.sim, G = (H.def.params || {}).gen || {}, S = H.def.spec;
const head = { build: path.basename(BUILD), order: ORD, day: calm ? 'calm' : 'game', mass: r(sim.totalM, 1), fuelL: sim.fuel ? r(sim.fuel.litres, 1) : null,
  Vs: r(G.Vs), VsFlap: r(G.VsFlap), Vref: r(G.Vref), margin: r(G.staticMargin != null ? G.staticMargin : G.margin, 3), tailArm: S.fuselage && S.fuselage.tailArm, cabinH: S.cabin && S.cabin.h,
  flaps: (H.def.params || {}).flaps || null, retract: !!(H.def.params || {}).retract };
console.log('HEAD ' + JSON.stringify(head));
H.queueCmd({ cmd: 'start' });
let t = 0, ph0 = null, lift = null, air = false, rows = [], phases = [], end = 'timeout';
const PH = {}; const seg = {}; let touch = null, stop = null, maxP = 0, minP = 0, maxB = 0, lowSpeedAgl = null, skips = 0, wasG = true;
for (let k = 0; k < MAX * 60; k++) {
  H.step(); t += 1 / 60; const ap = H.ap, ph = ap.phase, m = ap._m || {}, c = sim.ctl || {}, cg = sim.cgPos(), v = sim.cgVel(), vg = Math.hypot(v[0], v[2]);
  if (!isFinite(cg[0])) { end = 'NaN'; break; }
  if (ph !== ph0) { phases.push(ph + '@' + r(t, 1)); ph0 = ph; }
  const onG = !!m.onGround, P = (m.pitch || 0) * 57.3, B = (m.bank || 0) * 57.3;
  if (!lift && ph === 'LIFTOFF' && !onG) lift = { t: r(t, 1), ias: r(m.ias), flap: r(c.flap) };
  if (lift && m.agl > 15) air = true;
  if (ph === 'FINAL' && air) { const q = seg.final || (seg.final = { n: 0, ias: 0, vs: 0, flap: [9, -9], ias50: null, flap50: null }); q.n++; q.ias += m.ias; q.vs += m.vs; q.flap = [Math.min(q.flap[0], c.flap || 0), Math.max(q.flap[1], c.flap || 0)]; if (q.ias50 == null && m.agl < 15) { q.ias50 = r(m.ias); q.flap50 = r(c.flap); } }
  if (air && !touch && onG) touch = { t: r(t, 1), ph, ias: r(m.ias), vg: r(vg), vs: r(v[1]), pitch: r(P, 1), bank: r(B, 1), flap: r(c.flap), gear: r(c.gear), x: cg[0], z: cg[2] };
  if (touch) { maxP = Math.max(maxP, P); minP = Math.min(minP, P); maxB = Math.max(maxB, Math.abs(B)); if (!onG && wasG) skips++; if (!stop && vg < 1) stop = { t: r(t, 1), run: r(Math.hypot(cg[0] - touch.x, cg[2] - touch.z), 1) }; }
  if (air && !onG) { const z = PH[ph] || (PH[ph] = { n: 0, de: [9, -9], p: [99, -99], sd: 0, sp: 0, dd: 0, l: c.de || 0 }); z.n++; z.de = [Math.min(z.de[0], c.de), Math.max(z.de[1], c.de)]; z.p = [Math.min(z.p[0], P), Math.max(z.p[1], P)]; z.dd += Math.abs((c.de || 0) - z.l); z.l = c.de || 0; }
  wasG = onG;
  if (k % 6 === 0 && (!air || /BASE|FINAL|FLARE|ROLLOUT|STOP/.test(ph))) rows.push([r(t, 1), ph, onG ? 1 : 0, r(m.ias), r(vg), r(m.agl), r(m.vs), r(P, 1), r(B, 1), r(c.flap), r(c.thr), r(c.de), r(c.gear)].join(','));
  if (ph === 'ABORT' || (ph === 'STOPPED' && (lift || (ap.report && ap.report.outcome === 'declined')))) { end = ph; for (let j = 0; j < 600; j++) H.step(); break; }
}
const ap = H.ap, R = ap.report || {}, m = ap._m || {}, n = (seg.final || {}).n || 1;
if (seg.final) { seg.final.ias = r(seg.final.ias / n); seg.final.vs = r(seg.final.vs / n); seg.final.s = r(n / 60, 1); seg.final.flap = seg.final.flap.map(x => r(x)); }
const byPhase = Object.fromEntries(Object.entries(PH).map(([k, z]) => [k, { s: r(z.n / 60, 1), elev: z.de.map(x => r(x, 3)), elevPerS: r(z.dd / (z.n / 60), 3), pitch: z.p.map(x => r(x, 1)) }]));
const out = Object.assign(head, { byPhase, end, t: r(t, 1), lift, phases, appr: R.appr || null, stab: R.stab || null, final: seg.final || null, touch, stop, skips, afterTouch: touch ? { pitchMax: r(maxP, 1), pitchMin: r(minP, 1), bankMax: r(maxB, 1) } : null,
  atEnd: { pitch: r((m.pitch || 0) * 57.3, 1), bank: r((m.bank || 0) * 57.3, 1), agl: r(m.agl) }, landing: R.landing || null, outcome: R.outcome || null, verdicts: (R.verdicts || []).map(x => r(x.t, 0) + ' ' + x.code + ': ' + (x.note || '')) });
fs.writeFileSync(OUT, JSON.stringify(Object.assign({}, out, { cols: 't,ph,onG,ias,vg,agl,vs,pitch,bank,flap,thr,de,gear', rows })));
console.log('LEG ' + JSON.stringify(out));
