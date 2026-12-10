// tools/_diag/tyre_trace.js - a DIAGNOSIS, never to land: does the tail wheel slide where a real one would hold?
// Each wheel apart: its load N, its slip angle and its side force F, as the solver flies them (a recorder put into a COPY of
// flight_core.js beside the solver's own line; no law is changed), next to a plain tyre estimate from the same load and slip:
//   NACA TN 4110 (Smiley & Horne 1958): deflection from the load, eq. 23; cornering power, eq. 82; side force against yaw
//   angle, eq. 79 (phi - 4/27 phi^3 up to phi = 1.5, then the full grip); grip on dry concrete, eq. 88 (measured at 1-2 mph).
// ITS LIMITS: nose and main tyres of types I, III and VII ("practically no information is available for tail-wheel ... tires"),
// so THE TAIL WHEEL'S ESTIMATE IS THE WEAKER ONE. No source in hand for a tyre's side grip on GRASS: the estimate is given for a range.
// ASSUMED: the tyre's width and rated deflection are the game's own TYRE_SOFT rows; the pressure is the one that gives that
// deflection under the wheel's load at rest, then x0.7 and x1.5.
//   node tools/_diag/tyre_trace.js [cub4 cub5 cub4p cub5p beaver beaverp] [--secs n]     (p = paved)
'use strict';
const fs = require('fs'), path = require('path');
const T = path.join(__dirname, '..'), SRC = path.join(T, 'flight_core.js'), CORE = path.join(T, '_diag_core_' + process.pid + '.js');
const args = process.argv.slice(2), si = args.indexOf('--secs'), SECS = si >= 0 ? +args[si + 1] : 30;
const CASES = args.filter((a, i) => !a.startsWith('--') && (si < 0 || i !== si + 1));
const A = 'const kL = XWK[i] === 2 ?', src = fs.readFileSync(SRC, 'utf8'), at = src.indexOf(A), nl = src.indexOf('\n', at);
if (at < 0 || src.indexOf(A, at + 1) >= 0) { console.log('TYRE TRACE: the solver line is not there exactly once'); process.exit(2); }
fs.writeFileSync(CORE, src.slice(0, nl + 1) + '        if (globalThis.__TY) globalThis.__TY(i, isTW, Fn, vr_, vl, kL * vl, su[2], isTW ? iCnT : iCnM, r[i]);\n' + src.slice(nl + 1));
process.on('exit', () => { try { fs.unlinkSync(CORE); } catch (e) {} });
process.env.PILOT_CORE = CORE;
const C = require(CORE), P = require(path.join(T, 'pilot_trace.js'));
const DEG = 180 / Math.PI, PSI = 6894.76, SOFT = { standard: [0.32, 0.32], tundra: [0.40, 0.40], slim: [0.16, 0.25], tailwheel: [0.30, 0.25] };
let acc = new Map();
globalThis.__TY = (i, tw, N, vr, vl, F, mu, icn, R) => { let a = acc.get(i); if (!a) acc.set(i, a = { i, tw, n: 0, N: 0, vr: 0, vl: 0, F: 0, sat: 0, mu, cN: 1 / icn, R }); a.n++; a.N += N; a.vr += vr; a.vl += vl; a.F += F; a.mu = mu; if (N > 1 && Math.abs(F) >= 0.98 * mu * N) a.sat++; };
const take = () => { const o = [...acc.values()].map(a => ({ i: a.i, tw: a.tw, N: a.N / a.n, vr: a.vr / a.n, vl: a.vl / a.n, F: a.F / a.n, sat: a.sat / a.n, mu: a.mu, cN: a.cN, R: a.R })); acc = new Map(); return o; };
// TN 4110, SI units (both formulas are homogeneous in p w^2); type III for the mains and the tail
const fz = (s, Cz) => s <= 10 / 3 * Cz ? 0.96 * s + 0.216 * s * s / Cz : 2.4 * (s - Cz);      // eq. 23, s = deflection / width
function tyre(R, cls, N0) { const d = 2 * R, [kw, kd] = SOFT[cls], w = kw * d; return { d, w, p0: N0 / (1.08 * w * Math.sqrt(w * d) * fz(kd, 0.03)) }; }
function power(t, p, N) { let lo = 0, hi = 2; const k = 1.08 * p * t.w * Math.sqrt(t.w * t.d); for (let q = 0; q < 50; q++) { const m = (lo + hi) / 2; if (fz(m, 0.03) * k < N) lo = m; else hi = m; }
  const x = lo * t.w / t.d; return Math.max(0, 69 * 1.44 * p * t.w * t.w * (x <= 0.0875 ? 1.2 * x - 8.8 * x * x : 0.0674 - 0.34 * x)); }
const side = (Cp, mu, N, a) => { const ph = Cp * a / (mu * N); return { F: mu * N * (ph >= 1.5 ? 1 : ph - 4 / 27 * ph ** 3), hold: ph < 1.5 }; };
function report(name, rows, rest, cls, paved) {
  const ids = [...new Set(rows.flatMap(r => r.w.map(w => w.i)))], TY = {}, f = (v, n) => (v == null || !isFinite(v) ? '-' : v.toFixed(n));
  console.log('\n== ' + name);
  for (const i of ids) { const q = rest.find(w => w.i === i), any = rows.flatMap(r => r.w).find(w => w.i === i); if (!q || !(q.N > 1)) { console.log('  wheel ' + i + ': no load at rest, no estimate'); continue; }
    const t = TY[i] = tyre(any.R, any.tw ? 'tailwheel' : cls, q.N), k = [0.7, 1, 1.5].map(x => power(t, x * t.p0, q.N) / q.N);
    console.log(`  wheel ${i} ${any.tw ? 'TAIL' : 'main'}: at rest ${f(q.N, 0)} N, radius ${f(any.R, 3)} m, width ${f(t.w, 3)} m, pressure ${f(t.p0 / PSI, 0)} psi (assumed); cornering per unit load: game ${f(any.cN, 1)} /rad, estimate ${k.map(v => f(v, 1)).join(' / ')} (pressure x0.7 / 1 / 1.5)`); }
  const MUS = paved ? null : [0.35, 0.5, 0.65, 0.8], musOf = t => MUS || [0.93 - 0.0011 * t.p0 / PSI];
  for (const i of ids) { const t = TY[i]; if (!t) continue; const S = rows.map(r => r.w.find(w => w.i === i)).filter(w => w && w.N > 20 && Math.abs(w.vr) > 0.5), tw = S[0] && S[0].tw; if (!S.length) continue;
    const sl = S.filter(w => w.sat > 0.5); let mx = 0; S.forEach(w => { mx = Math.max(mx, Math.abs(Math.atan2(w.vl, Math.abs(w.vr)))); });
    console.log(`  wheel ${i} ${tw ? 'TAIL' : 'main'}: rolling with load ${f(S.length / 60, 1)} s, the game's tyre at its full grip (mu ${S[0].mu}) ${f(sl.length / 60, 1)} s, largest slip ${f(mx * DEG, 1)} deg`);
    for (const mu of musOf(t)) { let h = [0, 0, 0], g = [0, 0, 0]; [0.7, 1, 1.5].forEach((x, q) => { let a = 0, b = 0; for (const w of S) { const e = side(power(t, x * t.p0, w.N), mu, w.N, Math.abs(Math.atan2(w.vl, Math.abs(w.vr)))); if (w.sat > 0.5 && e.hold) h[q]++; a += Math.abs(w.F); b += e.F; } g[q] = a / (b || 1e-9); });
      console.log(`      grip ${mu.toFixed(2)}: the game slides while the estimate holds ${h.map(v => f(v / 60, 1)).join(' / ')} s; mean side force game / estimate ${g.map(v => f(v, 2)).join(' / ')}`); } }
  let wi = 0; rows.forEach((r, i) => { if (Math.abs(r.e) > Math.abs(rows[wi].e)) wi = i; }); const a = Math.max(0, wi - 240), b = Math.min(rows.length, wi + 60);
  console.log(`  the 5 s round the worst heading error (${f(rows[wi].e, 1)} deg at ${f(rows[wi].t, 1)} s), every 0.25 s: t, speed, error, rudder, tail state (0 = steered); each wheel: N / slip deg / F game / F estimate at the game's own mu`);
  for (let k = a; k < b; k += 15) { const r = rows[k]; console.log('   ' + [f(r.t, 2), f(r.V, 1), f(r.e, 1), f(r.dr, 2), r.st].join(' ') + ' | ' + r.w.map(w => { const t = TY[w.i], s = Math.atan2(w.vl, Math.abs(w.vr)), e = t && w.N > 1 ? side(power(t, t.p0, w.N), w.mu, w.N, Math.abs(s)).F : null; return (w.tw ? 'T ' : 'm ') + [f(w.N, 0), f(s * DEG, 1), f(Math.abs(w.F), 0), f(e, 0)].join('/'); }).join(' | ')); }
}
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), head = sim => { const ax = sim.axes()[0]; return Math.atan2(ax[2], ax[0]); };
const clsOf = def => { const c = (def.params.tyre || {}).main; return c === C.TYRE_CN.tundra ? 'tundra' : c === C.TYRE_CN.slim ? 'slim' : 'standard'; };
const st = sim => sim.out.twState ? sim.out.twState[0] : '-';
function cub(wind, paved) {
  const spec = path.join(T, '..', 'builds', 'cub_2026-09-20_corrected.json'), rows = []; let rest = null, cls = 'standard', h0 = null, np = 0; acc = new Map();
  const o = P.parseArgs([spec, '--wind', '0,' + wind, '--quiet']); o.probeEvery = true;
  if (paved) o.worldMod = w => Object.assign({}, w, { surface: () => 5 });
  o.probe = (ap, sim, t) => { const w = take(); if (++np === 2) rest = w;
    if (ap.phase === 'ROLLOUT') { const v = sim.cgVel(), V = Math.hypot(v[0], v[2]), h = head(sim); if (h0 === null) h0 = h; rows.push({ t, V, e: wrap(h - h0) * DEG, dr: sim.ctl.dr, st: st(sim), w }); } };
  const out = P.runTrace(o); const name = `the Cub, ${wind} m/s across, ${paved ? 'PAVED' : 'grass'}: the roll-out`;
  console.log('\n' + name + ': ' + out.outcome + ', rollout ' + JSON.stringify(out.rollout) + ', landing ' + JSON.stringify(out.landing));
  if (rows.length && rest) report(name + ' (error = the heading against the one at touchdown)', rows, rest, cls, paved); else console.log('  no roll-out recorded');
}
function beaver(paved) {
  P.loadPanel(); const S = P.specOf('beaver');
  for (const dr of [0.4, 1]) {
    const def = C.buildGen(JSON.parse(JSON.stringify(S.spec))), W0 = C.makeWorld(0, {}), strip = W0.aerodromes.find(a => a.id === 'HOME') || W0.aerodromes[0];
    const W = Object.assign({}, W0, { terrainH: () => 0, trees: [], treesNear: (x, z, q) => { q.length = 0; return q; }, surface: () => paved ? 5 : 0 });
    const sim = C.makeSim(def, W); sim.reset(0); C.placeAtAerodrome(sim, Object.assign({}, strip, { elev: 0, spawnElev: 0 })); acc = new Map();
    for (let f = 0; f < 600; f++) { if (f === 599) acc = new Map(); sim.step(1 / 60); }
    const rest = take(), rows = []; let I = 0, h0 = head(sim), turn = 0, V = 0;
    for (let f = 0; f < SECS * 60; f++) { const v = sim.cgVel(); V = Math.hypot(v[0], v[2]); const e = 3 - V; I += e / 60; sim.ctl.thr = Math.max(0, Math.min(1, 0.3 * e + 0.1 * I)); sim.ctl.dr = f > 180 ? dr : 0;
      sim.step(1 / 60); const h = head(sim), dh = wrap(h - h0); h0 = h; turn += dh * DEG; rows.push({ t: f / 60, V, e: turn, yr: dh * 60, dr: sim.ctl.dr, st: st(sim), w: take() }); }
    const q = rows.slice(-Math.min(600, rows.length >> 1)), yr = q.reduce((a, r) => a + r.yr, 0) / q.length, Vm = q.reduce((a, r) => a + r.V, 0) / q.length, g = def.spec ? def.spec.gear : S.spec.gear;
    const wb = Math.abs(g.twX - g.x), sa = Math.abs(def.params.twSteer) * dr, name = `the Beaver of the new-aeroplane tile, rudder ${dr}, ${paved ? 'PAVED' : 'grass'}`;
    console.log(`\n${name}: turned ${turn.toFixed(0)} deg in ${SECS} s; at the end ${Vm.toFixed(2)} m/s, radius ${(Vm / Math.max(1e-6, Math.abs(yr))).toFixed(1)} m against ${(wb / Math.tan(sa)).toFixed(1)} m for wheels that never slip (wheelbase ${wb.toFixed(2)} m, tail wheel ${(sa * DEG).toFixed(1)} deg); broken ${sim.damage ? sim.damage().breaks : '-'}`);
    report(name + ' (error = the angle turned so far)', rows, rest, clsOf(def), paved);
  }
}
const RUN = { cub4: () => cub(4, false), cub5: () => cub(5, false), cub4p: () => cub(4, true), cub5p: () => cub(5, true), beaver: () => beaver(false), beaverp: () => beaver(true) };
let bad = 0;
for (const c of CASES.length ? CASES : Object.keys(RUN)) { try { RUN[c](); } catch (e) { bad++; console.log('\n' + c + ': ERROR ' + (e.stack || e)); } }
console.log('\nTYRE TRACE: ' + (bad ? bad + ' case(s) failed' : 'done'));
process.exit(bad ? 1 : 0);
