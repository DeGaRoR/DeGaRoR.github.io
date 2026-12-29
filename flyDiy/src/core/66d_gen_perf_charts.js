// ============================================================
// THE PERFORMANCE CHARTS (WS-547, the user 23 Dec: "add them to the fiche graphics, do a new page ... Keep these graphs
// ready, because I plan to reuse them in the garage at some point ... Try to issue the typical graphs used in
// aviation"). The DATA of the charts a pilot's handbook and a designer's report draw, read off the game's own model:
//   power    power required and power available against airspeed, at sea level and at GEN_PERF.altM - the classic
//            "power curve": the stall, the minimum-power speed (the back side below it), Vx, Vy and the top speed
//   climb    rate of climb against airspeed at the same two heights (excess power over weight)
//   engine   full-throttle power against engine rpm, as the game models it (at a throttle setting the torque is flat
//            with speed, 00_registry GEN_SHAFT), with the propeller's operating points: standing, at Vy and at the
//            top speed (genShaftRpm, the solver's own rpm law); a governed propeller holds its rpm
//   thrust   the propeller's full-throttle thrust and the drag against airspeed (they cross at the top speed)
//   table    the handbook's table by height: top speed (true), its rpm and power, the best climb and its speed; the
//            service and absolute ceilings
//   polar    a glider's (no engine): the sink rate against airspeed, best glide and minimum sink
//
// NO PHYSICS HERE: the drag is the sim's probe in level flight (genProbeAt), the lift solved the way REAL-FIGURES'
// airframe reading solves it (tools/_perf_probe.js alphaForLift: ten secant steps, -0.15 .. 0.85 of the stall angle),
// over the same speed sweep (1.05 to 4 Vs in 0.05 Vs steps); the thrust is sim.thrustAt (the one thrust model, with
// its height and its redline); the rpm genShaftRpm / genEngineRpm; the power ratio by height atmosPowerRatio with the
// solver's own aspiration, flat rating and critical height. At a height the wing flies the same EAS, so the drag is
// the sea-level row's, the speed true (V / sqrt(sigma)), the thrust the core's there.
// THE WEIGHT: the design gross (def.parts.designGross, the plaque's), the masses scaled at their own CG (the G121
// ballast door, _perf_probe ballast); a build without one flies as built. Every chart states it.
//
//   genPerfCharts(def, { altM }) -> { v, kind, W, kg, Vs, sl, alt, marks, engine, thrust, table, ceil }
// Pure data, plain numbers: the page (src/viewer/perf_charts.js) draws it, the garage may draw it too.
// GATE FICHEPERF (tools/_ficheperf_check.js) holds every number to an independent call of what it reads.
// ============================================================
const GEN_PERF_V = 1;
const GEN_PERF = {
  altM: 2000,                           // the second height of the power and climb charts (6,600 ft)
  sweep: [1.05, 4.0, 0.05],             // the speed sweep, x the stall speed (_perf_probe sweepAt's)
  table: [0, 1000, 2000, 3000, 4000],   // the table's heights, m
  serviceRoc: 0.508,                    // the service ceiling: 100 ft/min
  ceilMax: 9000,                        // the ceiling search's top, m
  rpmN: 15,                             // points on the engine curve
  thrustN: 25,                          // points on the thrust curve (standing to the sweep's end)
};

// the lift that holds W at V - REAL-FIGURES' airframe reading (tools/_perf_probe.js alphaForLift), so the charts and the
// report read one aeroplane
function genPerfAlpha(sim, V, W, aMax) {
  let a0 = 0.01, a1 = 0.09;
  let f0 = genProbeAt(sim, V, a0).Fy - W, f1 = genProbeAt(sim, V, a1).Fy - W;
  for (let i = 0; i < 10; i++) {
    if (Math.abs(f1 - f0) < 1e-9) break;
    let a2 = a1 - f1 * (a1 - a0) / (f1 - f0);
    a2 = Math.min(aMax, Math.max(-0.15, a2));
    a0 = a1; f0 = f1; a1 = a2; f1 = genProbeAt(sim, V, a1).Fy - W;
    if (Math.abs(f1) < 0.5) break;
  }
  return { a: a1, ok: Math.abs(f1) < 0.02 * W };
}
// the highest speed where the drag is within frac of the full-throttle thrust (_perf_probe levelSpeedAt)
function genPerfLevel(rows, frac, tKey) {
  const tk = tKey || 'T';
  let best = null;
  for (let i = 0; i < rows.length - 1; i++) {
    const a = rows[i], b = rows[i + 1], fa = frac * a[tk] - a.D, fb = frac * b[tk] - b.D;
    if (fa >= 0 && fb < 0) best = a.V + (b.V - a.V) * fa / (fa - fb);
  }
  if (best == null && rows.length && frac * rows[rows.length - 1][tk] >= rows[rows.length - 1].D) best = rows[rows.length - 1].V;
  return best;
}
// the engine the solver flies (30_solver: params.engine, else the registry row of the first engine)
function genPerfEngine(def) {
  const S = def.spec || {}, P = def.params || {};
  const PP = (S.pplant) || POWERPLANTS[((S.engines && S.engines[0]) || {}).type] || {};
  return P.engine || PP.engine || null;
}

function genPerfCharts(def, opts) {
  const o = opts || {}, R = genFicheR, P = def.params || {}, g = P.gen || {};
  const altM = o.altM > 0 ? o.altM : GEN_PERF.altM;
  const sim = makeSim(def, null); sim.reset(0);
  // the design gross, at the aeroplane's own CG
  const m0 = sim.totalM, gross = def.parts && def.parts.designGross > m0 ? def.parts.designGross : m0;
  if (gross > m0) { const k = gross / m0; for (let i = 0; i < sim.n; i++) sim.setNodeMass(i, sim.m[i] * k); }
  const kg = sim.totalM, W = kg * 9.81;
  const air = sim.probeAir().air, rho0 = sim.probeAir().rho;
  const EN = genPerfEngine(def), nEng = P.nEngines || 0, powered = !!(EN && nEng > 0 && P.prop);
  const ASP = (EN && EN.aspiration) || 'na', FLAT = (EN && EN.flatK) || 1;
  const CRIT = (EN && (ASP === 'turbo' || ASP === 'super') && EN.critAlt > 0) ? ATMOS_ISA.sigma(EN.critAlt) : 1;
  const pkOf = h => atmosPowerRatio(air.sigma(h), ASP, FLAT, CRIT);
  // the sweep: level flight at sea level, the drag off the probe
  const Vs = g.VsMeas || g.Vs || 15, aMax = 0.85 * P.polarWing.aStall, [k0, k1, dk] = GEN_PERF.sweep;
  const base = [];
  for (let V = Vs * k0; V <= Vs * k1; V += Vs * dk) {
    const al = genPerfAlpha(sim, V, W, aMax);
    if (!al.ok) continue;
    const pr = genProbeAt(sim, V, al.a);
    base.push({ V, D: pr.drag, L: pr.Fy });
  }
  // a height's rows: the same EAS rows, flown true, the thrust there
  const rowsAt = h => {
    const sg = air.sigma(h), rt = Math.sqrt(sg);
    return base.map(b => { const Vt = b.V / rt, T = powered ? sim.thrustAt(Vt, 1, h) : 0;
      return { V: Vt, Ve: b.V, D: b.D, T, Preq: b.D * Vt, Pav: T * Vt, roc: (T - b.D) * Vt / W }; });
  };
  const sl = rowsAt(0), hi = rowsAt(altM);
  // the speeds a chart marks (sea level; the second height's top speed and best climb beside them)
  const argmax = (rows, f) => rows.reduce((b, r) => (b == null || f(r) > f(b) ? r : b), null);
  const argmin = (rows, f) => rows.reduce((b, r) => (b == null || f(r) < f(b) ? r : b), null);
  const rMd = argmin(sl, r => r.D), rMp = argmin(sl, r => r.Preq);
  const marks = { Vs: R(Vs, 3), Vbg: rMd ? R(rMd.V, 3) : null, LD: rMd ? R(W / rMd.D, 2) : null, Vmp: rMp ? R(rMp.V, 3) : null,
                  sinkMin: rMp ? R(rMp.Preq / W, 3) : null };
  if (powered) {
    const rX = argmax(sl, r => r.T - r.D), rY = argmax(sl, r => r.roc), rYh = argmax(hi, r => r.roc);
    const Vmax = genPerfLevel(sl, 1), V75 = genPerfLevel(sl, 0.75), VmaxH = genPerfLevel(hi, 1);
    Object.assign(marks, { Vx: rX ? R(rX.V, 3) : null, gradX: rX ? R((rX.T - rX.D) / W, 4) : null,
      Vy: rY ? R(rY.V, 3) : null, roc: rY ? R(rY.roc, 3) : null, VyAlt: rYh ? R(rYh.V, 3) : null, rocAlt: rYh ? R(rYh.roc, 3) : null,
      Vmax: Vmax != null ? R(Vmax, 3) : null, V75: V75 != null ? R(V75, 3) : null, VmaxAlt: VmaxH != null ? R(VmaxH, 3) : null });
  }
  const row = r => [R(r.V, 3), R(r.Preq / 1000, 3), R(r.Pav / 1000, 3), R(r.roc, 3), R(r.D, 1), R(r.T, 1)];
  const out = { v: GEN_PERF_V, kind: powered ? 'powered' : 'glider', kg: R(kg, 1), gross: gross > m0, altM, rho0: R(rho0, 4),
                cols: ['V', 'Preq kW', 'Pav kW', 'roc', 'D N', 'T N'], sl: sl.map(row), alt: hi.map(row), marks };
  if (!powered) return out;
  // THE ENGINE: full-throttle power against rpm (torque flat with speed, the game's law), the operating points
  const nR = EN.rpm > 0 ? EN.rpm : 2300, gear = EN.gear > 0 ? EN.gear : 1;
  const pr = P.prop, cs = !!(EN.cs || pr.cs);
  const opAt = (V, h) => {
    const sg = air.sigma(h), pk = pkOf(h);
    const nProp = genShaftRpm(EN, pr, 1, V, sg, pk, true), nE = genEngineRpm(EN, nProp);
    const kW = (EN.powerW || 0) * pk * (cs ? 1 : Math.min(1, nE / nR)) / 1000;
    return { V: R(V, 3), rpm: R(nE, 0), prop: R(nProp, 0), kW: R(kW, 2), pct: R(100 * kW * 1000 / Math.max(1, EN.powerW || 1), 1),
             T: R(sim.thrustAt(V, 1, h) / nEng, 1) };
  };
  const curve = [];
  const nIdle = GEN_SHAFT.idleK * nR;
  for (let i = 0; i < GEN_PERF.rpmN; i++) {
    const n = nIdle + (nR - nIdle) * i / (GEN_PERF.rpmN - 1), kW = (EN.powerW || 0) * n / nR / 1000;
    curve.push([R(n, 0), R(kW, 2), R(kW * 1000 / (n * 2 * Math.PI / 60), 1)]);
  }
  out.engine = { name: EN.name || null, family: EN.family || null, aspiration: ASP, kW: R((EN.powerW || 0) / 1000, 2), rpm: nR, gear: R(gear, 3),
                 cs, nEng, pkAlt: R(pkOf(altM), 4), Nm: R((EN.powerW || 0) / (nR * 2 * Math.PI / 60), 1),
                 curve, cols: ['rpm', 'kW', 'Nm'],
                 ops: { static: opAt(0, 0), climb: marks.Vy ? opAt(marks.Vy, 0) : null, top: marks.Vmax ? opAt(marks.Vmax, 0) : null,
                        topAlt: marks.VmaxAlt ? opAt(marks.VmaxAlt, altM) : null } };
  // THE PROPELLER'S THRUST, per engine, and the drag per engine's share (they cross at the top speed)
  // (curve: [V m/s, T N] for all the engines, standing to the sweep's end, GEN_PERF.thrustN points)
  const vEnd = base.length ? base[base.length - 1].V : 4 * Vs, curveT = [];
  for (let i = 0; i < GEN_PERF.thrustN; i++) { const V = vEnd * i / (GEN_PERF.thrustN - 1); curveT.push([R(V, 3), R(sim.thrustAt(V, 1), 1)]); }
  out.thrust = { D: R(pr.D || 0, 3), static: R(sim.thrustAt(0, 1) / nEng, 1), V1: pr.V1 > 0 ? R(pr.V1, 3) : null, curve: curveT };
  // THE TABLE BY HEIGHT, and the ceilings (the drag rows are the same at every height: only the thrust is read again)
  out.table = GEN_PERF.table.map(h => {
    const rows = rowsAt(h), vm = genPerfLevel(rows, 1), ry = argmax(rows, r => r.roc), op = vm != null ? opAt(vm, h) : null;
    return { h, Vmax: vm != null ? R(vm, 3) : null, rpm: op ? op.rpm : null, pct: op ? op.pct : null,
             roc: ry ? R(ry.roc, 3) : null, Vy: ry ? R(ry.Ve, 3) : null };
  });
  const rocAt = h => { let b = -Infinity; for (const r of rowsAt(h)) b = Math.max(b, r.roc); return b; };
  const ceil = target => {
    if (rocAt(0) <= target) return 0;
    let lo = 0, up = GEN_PERF.ceilMax;
    if (rocAt(up) > target) return null;
    for (let i = 0; i < 20; i++) { const m = 0.5 * (lo + up); if (rocAt(m) > target) lo = m; else up = m; }
    return R(0.5 * (lo + up), 0);
  };
  out.ceil = { service: ceil(GEN_PERF.serviceRoc), absolute: ceil(0) };
  return out;
}
