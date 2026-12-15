// PROBE: one Beaver spec, measured. node _p_bvcut.js <toolsdir> <spec.json | tile> <label> [max]. The limits as the core beside it has them.
process.env.FLYDIY_STALE_OK = '1';
const fs = require('fs'), path = require('path'), T = path.resolve(process.argv[2]), r = f => require(path.join(T, f));
const C = r('flight_core.js'), IN = r('island_node.js'), J = r('_load_build.js'), LAB = process.argv[4], f = (x, n = 2) => typeof x === 'number' && isFinite(x) ? x.toFixed(n) : '-';
const say = s => console.log(LAB + ' | ' + s), cl = (x, m) => Math.max(-m, Math.min(m, x));
let spec;
if (process.argv[3] === 'tile') { const NL = r('_newplane_lib.js'); NL.init(); const NP = r('_new_plane.js'), A = r('_cage_design.js').ARCHETYPES.find(q => q.key === 'beaver'), c = NP.complete(NP.fromArchetype(A)), q = NL.judge(c.choices, { hop: false, keepSpec: true }); if (!q.spec) throw new Error(q.fails.join(' | ')); spec = J.gameSpecFull({ v: q.spec.v, spec: q.spec }).spec; }
else spec = J.loadBuild(path.resolve(process.argv[3])).spec;
const M = d => d.nodes.reduce((s, n) => s + n.m, 0);
let def0 = C.buildGen(spec);
if (process.argv[5] === 'max') {   // TDLINE's mtowSpec
  const mt = def0.parts && +def0.parts.designGross, S = JSON.parse(JSON.stringify(spec)), occ = Array(40).fill(1); S.cabin = Object.assign({}, S.cabin, { pax: 99, baggage: 60, occupied: occ });
  const bay = !!(S.cargo && S.cargo.len > 0); if (bay) S.cargo = Object.assign({}, S.cargo, { kg: Math.min(400, Math.max(0, mt - M(def0))) });
  let d = C.buildGen(S), m = M(d), k = 39; for (let it = 0; it < 60 && m > mt + 0.5; it++) { const over = m - mt; if (bay && S.cargo.kg > 0) S.cargo.kg = Math.max(0, S.cargo.kg - over); else if (S.cabin.baggage > 0) S.cabin.baggage = Math.max(0, S.cabin.baggage - over); else { while (k > 0 && !occ[k]) k--; if (k <= 0) break; occ[k] = 0; } d = C.buildGen(S); m = M(d); } def0 = d; }
const def = Object.assign({}, def0, { params: Object.assign({}, def0.params, { damage: true, damageProbe: true }) });
const Z = (C.resolveSpec(C.genMigrateSpec(JSON.parse(JSON.stringify(spec)))) || {}), z = Z.spec || Z, ms = C.machineSheet(def), m0 = M(def), cx = def.nodes.reduce((s, n) => s + n.m * n.p[0], 0) / m0;
say('drawn tail post ' + f(spec.fuselage.tailArm) + ' m, cabin ' + f(spec.cabin.h) + ' m; flown ' + f(z.fuselage.tailArm) + ' / ' + f(z.cabin.h) + '; tail surfaces at ' + f(z.tail.hX) + ' m; ' + f(m0, 0) + ' kg, CG ' + f(cx, 3) + ' m, ' + def.beams.length + ' members');
say('sheet ' + Object.keys(ms).filter(k => typeof ms[k] === 'number').map(k => k + ' ' + f(ms[k])).join(', ').slice(0, 700));
const W = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') }); W.setDay({ wind: { kts: 0, dirDeg: 0, gust: 0, refH: 10, breeze: 0 } });
const H = W.aerodromes.find(a => a.id === 'HOME');
function peaks(sim) { const P = sim.damagePeak(), o = {}; def.beams.forEach((q, i) => { const v = Math.max(P.t[i], P.c[i]); if (!o[q.cls] || v > o[q.cls][0]) o[q.cls] = [v, i, P.t[i] >= P.c[i] ? 'T' : 'C']; }); return Object.keys(o).sort((a, b) => o[b][0] - o[a][0]).slice(0, 8).map(k => k + ' ' + f(o[k][0]) + ' ' + o[k][2] + ' (' + o[k][1] + ')').join(', '); }
function air(h, V) { const sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance(); C.placeAtLineup(sim, H, { x: H.x, z: H.z, hdg: H.hdg }, W, def.refs); for (let i = 0; i < 60; i++) sim.step(1 / 60);
  const P = Float64Array.from(sim.p), cg = sim.cgPos(), y = W.terrainH(H.x, H.z) + h; sim.reset(0); const fx = Math.cos(H.hdg), fz = Math.sin(H.hdg);
  for (let i = 0; i < sim.n; i++) { sim.p[i*3] = P[i*3] - cg[0] + H.x; sim.p[i*3+1] = P[i*3+1] - cg[1] + y; sim.p[i*3+2] = P[i*3+2] - cg[2] + H.z; sim.v[i*3] = fx * V; sim.v[i*3+1] = 0; sim.v[i*3+2] = fz * V; }
  if (sim.setEngine && sim.eng) for (let i = 0; i < sim.eng.length; i++) sim.setEngine(i, { key: 'both', running: true }); return sim; }
const st = sim => { const x = sim.axes()[0], zz = sim.axes()[2], v = sim.cgVel(), p = Math.asin(cl(-x[1], 1)) * 57.3, g = Math.atan2(v[1], Math.hypot(v[0], v[2])) * 57.3; return { p, g, a: p - g, V: Math.hypot(...v), vs: v[1], y: sim.cgPos()[1], b: -Math.asin(cl(zz[1], 1)) * 57.3 }; };
function hold(sim, want, S, kI = 0.02) { const s = st(sim), q = S.p0 == null ? 0 : (s.p - S.p0) * 60; S.p0 = s.p; S.i = cl((S.i || 0) + kI * (want - s.p) / 60, 0.9); sim.ctl.de = cl(0.04 * (want - s.p) - 0.015 * q + S.i, 1); sim.ctl.da = cl(-0.03 * s.b, 0.5); sim.ctl.dr = 0; return s; }
// TRIM: level at 40, 50, 60 m/s
for (const V of [40, 50, 60]) { const sim = air(900, V), S = {}, y0 = st(sim).y; let th = 0.5, n = 0, de = 0, al = 0, v = 0, tt = 0, vi = 0;
  for (let k = 0; k < 60 * 50; k++) { const s0 = st(sim), want = cl(0.25 * (y0 - s0.y) - 1.2 * s0.vs + (S.w = cl((S.w || 0) + 0.02 * (y0 - s0.y) / 60, 12)), 14), s = hold(sim, want, S, 0.05); vi = cl(vi + 0.02 * (V - s.V) / 60, 1); th = Math.max(0, Math.min(1, 0.4 + 0.1 * (V - s.V) + vi)); sim.ctl.thr = th; sim.step(1 / 60); if (k > 60 * 40) { n++; de += sim.ctl.de; al += s.a; v += s.V; tt += th; } }
  say('TRIM at ' + V + ' m/s: elevator ' + f(de / n, 3) + ', angle of attack ' + f(al / n, 1) + ' deg, throttle ' + f(tt / n) + ', held ' + f(v / n, 1) + ' m/s; peaks: ' + peaks(sim)); }
// STALL: power off, clean; the nose raised 1 deg/s from level until it will not come up
{ const sim = air(1200, 42), S = {}; let vMin = 99, aMax = 0, want = 0, t = 0, at = null; for (let k = 0; k < 60 * 60; k++) { t = k / 60; want += 1 / 60; sim.ctl.thr = 0; const s = hold(sim, Math.min(want, 35), S, 0.08); sim.step(1 / 60); if (t > 3 && s.V < vMin) { vMin = s.V; at = s; } aMax = Math.max(aMax, s.a); if (t > 8 && (s.p < want - 12 || s.vs < -9)) break; }
  say('STALL power off, flap up: slowest ' + f(vMin, 1) + ' m/s at ' + f(at && at.a, 1) + ' deg, the break at ' + f(t, 0) + ' s, highest angle ' + f(aMax, 1) + ' deg, elevator ' + f(sim.ctl.de)); }
// PULL: 50 m/s, full up elevator 1 s, then level: the tail's loads
{ const sim = air(1000, 50), S = {}; let gm = 0, v0 = 0; for (let k = 0; k < 60 * 8; k++) { sim.ctl.thr = 0.4; if (k >= 180 && k < 240) { sim.ctl.de = 1; } else hold(sim, 0, S, 0.05); sim.step(1 / 60); const v = sim.cgVel()[1]; if (k > 180 && k % 6 === 0) { gm = Math.max(gm, 1 + (v - v0) * 10 / 9.81); } if (k % 6 === 0) v0 = v; }
  say('PULL full up for 1 s at 50 m/s: ' + f(gm, 1) + ' g; peaks: ' + peaks(sim)); }
// CIRCUIT: the pilot, HOME to HOME from the line-up
{ const sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance(); C.placeAtLineup(sim, H, { x: H.x + Math.cos(H.hdg) * -(H.len / 2 - 60), z: H.z + Math.sin(H.hdg) * -(H.len / 2 - 60), hdg: H.hdg }, W, def.refs); if (sim.setEngine && sim.eng) for (let i = 0; i < sim.eng.length; i++) sim.setEngine(i, { key: 'both', running: true });
  for (let i = 0; i < 180; i++) { sim.ctl.brake = 1; sim.step(1 / 60); } const ap = C.makePilot(sim, def, W, { style: 'normal', profile: 'expert' }); ap.setRoute(H, H); ap.departFrom(H, H);
  let r0 = null, lift = null, h15 = null, t = 0, toPk = null, ph = []; for (; t < 900 * 60; t++) { ap.update(1 / 60); sim.step(1 / 60); const c = sim.cgPos(), v = sim.cgVel(), V = Math.hypot(...v), g = c[1] - W.terrainH(c[0], c[2]); if (ph[ph.length - 1] !== ap.phase) ph.push(ap.phase); if (ap.phase === 'ROLL' && !r0) r0 = [c[0], c[2], t / 60, g]; if (r0 && !lift && !sim.wheelsOnGround() && V > 10) lift = { d: Math.hypot(c[0] - r0[0], c[2] - r0[1]), V }; if (lift && !h15 && g > r0[3] + 15) { h15 = Math.hypot(c[0] - r0[0], c[2] - r0[1]); toPk = peaks(sim); } if (ap.phase === 'STOPPED' || ap.phase === 'ABORT' || sim.stats().bad) break; }
  const L = ap.report.landing; say('TAKE-OFF: ' + (lift ? f(lift.d, 0) + ' m, off at ' + f(lift.V, 1) + ' m/s, 15 m up after ' + f(h15, 0) + ' m' : 'NONE') + '; peaks so far: ' + (toPk || '-'));
  say('LANDING: ' + (L ? (L.onStrip ? 'on' : 'OFF') + ' the strip, ' + f(L.tdIn, 0) + ' m in, sink ' + f(L.sink) + ' m/s, ' + f(L.stopLeft, 0) + ' m left' : 'NONE') + ' (' + ap.phase + ' at ' + f(t / 60, 0) + ' s, ' + ph.join('>') + '); peaks of the whole flight: ' + peaks(sim)); }
