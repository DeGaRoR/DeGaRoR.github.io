#!/usr/bin/env node
// GATE STEERNEW (STEER-2, A0 27 Dec; the user 22:05: "the easier ground controls"; plans/STEER-DEFAULT-2026-12-27.md in the notes)
//   node tools/_steernew_check.js [--quick]          -> "GATE STEERNEW: PASS|FAIL"
// THE STEERING WHEEL'S ANGLE FROM THE DESIGN, LESS OF IT WITH SPEED - behind ?steer=new (FLYDIY_STEER 'new'; node: the env). Live
// (the default) is today's to the bit; this gate holds the switch, the rule and the autopilot flying under it:
//   1  THE RULE AGAINST THE TABLE: steerAutoDeg = atan(Lwb / (0.8 span)) clamped [6, 35] deg on the shipped cards - the
//      C172 10.5 (a real 172's pedal-only ~10), the Archaeopteryx 8.1, the Cub in the tailwheel band (Scott 25-30) - each
//      within 0.6 deg of the plan's table (a moved wheelbase or span reads here first); the clamp holds on a made-up span
//   2  THE CURVE: steerMax(def, v) for v 0..45 m/s in 0.05 steps - the walking-pace angle (today's, or HIGH when larger) up to
//      3 m/s, never rising with speed, no step over 0.4 deg between samples (continuous: the knee's slope at 3 m/s is ~6 deg
//      per m/s on the C172, 0.3 a sample), HIGH (the computed, never above today's) reached by 40 m/s, never under HIGH
//   3  THE GARAGE'S ROW: spec.gear.steerDeg (the row s2SteerDeg) is the HIGH angle; clampSpec keeps 2-45 and drops nonsense;
//      the join writes it only when set (absent = computed: no key, every card as it was)
//   4  THE SWITCH: steerNewOn false with no env / 'live', true with 'new'; the solver's four readings of the steering
//      (skiGround's third, out.twAng, twLine's arm and the rolling direction) each go through the switch and nowhere else
//      reads twSteer x dr (the source); a taxi under 'live' equals the one with no env to the bit (every node, every frame);
//      under 'new' the same taxi DIFFERS (the switch is live, the mutant is seen)
//   5  THE AUTOPILOT UNDER NEW: from HOME's stand to the climb, live and new, the C172, the Cub, the Archaeopteryx and the
//      Trimotor (a tail twin+): under new it reaches the climb whenever live does, says no taxi / line-up / strip fault live
//      did not, and a steered tail wheel never turns past steerMax x pedal at its speed (+ 0.02 rad: the springs' give)
// --quick: 1-4 only (~75 s). --shard=i/N (run_gates' shards: 4): 1-4 in shard 0, one aeroplane's two flights a shard (~14 min each
// on the box: HOME's stand to the climb, ~193 s flown, twice).
'use strict';
const path = require('path'), fs = require('fs');
const T = __dirname, ROOT = path.join(T, '..');
const QUICK = process.argv.includes('--quick');
let fails = 0; const t0 = Date.now();
const verdict = (ok, line) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + line); };
const envSet = v => { if (v == null) delete process.env.FLYDIY_STEER; else process.env.FLYDIY_STEER = v; };
envSet(null);
const SHD = require(path.join(T, '_shard.js'));
const PT = require(path.join(T, 'pilot_trace.js'));
PT.loadPanel();
const C = require(path.join(T, 'flight_core.js'));
const D = (Math.PI / 180), r2 = v => Math.round(v * 100) / 100;
const defOf = key => C.buildGen(PT.specOf(key).spec);

if (SHD.first) {
// ---- 1 the rule against the plan's table
const CARDS = [
  { key: path.join(ROOT, 'builds', 'cessna172r_2026-11-08.json'), name: 'C172', want: 10.5 },
  { key: path.join(ROOT, 'builds', 'archaeopteryx_2026-11-10.json'), name: 'Archaeopteryx', want: 8.1 },
  { key: 'cub', name: 'Cub', band: [22, 32] },
];
const defs = {};
for (const c of CARDS) {
  const def = defOf(c.key); defs[c.name] = def;
  const d = C.steerAutoDeg(def), g = C.steerGeom(def);
  if (c.want != null) verdict(Math.abs(d - c.want) <= 0.6, `1 ${c.name}: steerAuto ${r2(d)} deg (table ${c.want}; Lwb ${r2(g.Lwb)} m, span ${r2(g.span)} m)`);
  else verdict(d >= c.band[0] && d <= c.band[1], `1 ${c.name}: steerAuto ${r2(d)} deg in the tailwheel band ${c.band.join('-')} (Lwb ${r2(g.Lwb)} m, span ${r2(g.span)} m)`);
}
{
  const def = defs.C172, fake = { nodes: def.nodes.map(n => ({ p: [n.p[0], n.p[1], n.p[2] * 20] })), refs: def.refs, params: def.params, spec: def.spec };
  const fake2 = { nodes: def.nodes.map(n => ({ p: [n.p[0], n.p[1], n.p[2] * 0.1] })), refs: def.refs, params: def.params, spec: def.spec };
  verdict(C.steerAutoDeg(fake) === 6 && C.steerAutoDeg(fake2) === 35, `1 the clamp: span x20 -> ${r2(C.steerAutoDeg(fake))}, x0.1 -> ${r2(C.steerAutoDeg(fake2))} (6 / 35)`);
}

// ---- 2 the curve
for (const name of Object.keys(defs)) {
  const def = defs[name], today = Math.abs(def.params.twSteer), hi = Math.min(today, C.steerAutoDeg(def) * D), lo = Math.max(today, hi);
  let prev = null, rise = 0, jump = 0, under = 0, walk = 0;
  for (let v = 0; v <= 45.0001; v += 0.05) {
    const a = C.steerMax(def, v);
    if (v <= 3 && Math.abs(a - lo) > 1e-12) walk++;
    if (a < hi - 1e-12) under++;
    if (prev != null) { if (a > prev + 1e-12) rise++; jump = Math.max(jump, Math.abs(a - prev) / D); }
    prev = a;
  }
  const at40 = C.steerMax(def, 40);
  verdict(!walk && !rise && jump <= 0.4 && !under && Math.abs(at40 - hi) < 1e-9,
    `2 ${name}: lo ${r2(lo / D)} deg to 3 m/s (${walk} off), hi ${r2(hi / D)}; ${rise} rises, biggest step ${r2(jump)} deg, ${under} under hi, at 40 m/s ${r2(at40 / D)}`);
}

// ---- 3 the garage's row
{
  const def = defs.C172, hi0 = C.steerMax(def, 40);
  const withRow = Object.assign({}, def, { spec: Object.assign({}, def.spec, { gear: Object.assign({}, def.spec.gear, { steerDeg: 14 }) }) });
  verdict(Math.abs(C.steerMax(withRow, 40) / D - 14) < 1e-9 && Math.abs(hi0 / D - C.steerAutoDeg(def)) < 1e-9,
    `3 the row: steerDeg 14 -> ${r2(C.steerMax(withRow, 40) / D)} deg at speed (computed ${r2(hi0 / D)})`);
  const cl = v => { const s = JSON.parse(JSON.stringify(def.spec)); s.gear.steerDeg = v; return C.clampSpec ? C.clampSpec(s).gear.steerDeg : (C.genClampSpec ? C.genClampSpec(s).gear.steerDeg : 'none'); };
  const r = [cl(14), cl(90), cl(0.5), cl(-3), cl('x')];
  verdict(r[0] === 14 && r[1] === 45 && r[2] === 2 && r[3] === undefined && r[4] === undefined, `3 clampSpec: 14 90 0.5 -3 'x' -> ${r.map(String).join(' ')} (14 45 2 none none)`);
  const J = fs.readFileSync(path.join(T, '_cage_join.js'), 'utf8');
  verdict(/P\.s2SteerDeg != null[^\n]*spec\.gear\.steerDeg = \+P\.s2SteerDeg; else delete spec\.gear\.steerDeg/.test(J), '3 the join: steerDeg written only when the row is set');
  const base = PT.specOf(path.join(ROOT, 'builds', 'cessna172r_2026-11-08.json')).spec;
  verdict(!base.gear || base.gear.steerDeg === undefined, '3 a shipped card carries no steerDeg (absent = computed)');
}

// ---- 4 the switch
{
  envSet(null); const a = C.steerNewOn(); envSet('live'); const b = C.steerNewOn(); envSet('new'); const c = C.steerNewOn(); envSet(null);
  verdict(!a && !b && c, `4 steerNewOn: none ${a}, 'live' ${b}, 'new' ${c}`);
  const S = fs.readFileSync(path.join(ROOT, 'src', 'core', '30_solver.js'), 'utf8');
  const bare = (S.match(/P_\.twSteer \* ctl\.dr/g) || []).length, gated = (S.match(/\(STEER_NEW \? twEff : P_\.twSteer\) \* ctl\.dr/g) || []).length;
  verdict(bare === 0 && gated === 4, `4 the solver: ${gated} readings through the switch (4), ${bare} bare twSteer x dr (0)`);
  // a taxi, the same controls every frame (pedal sweeps + throttle), none / live / new: every node's bits
  const taxi = mode => {
    envSet(mode);
    const def = C.buildGen(PT.specOf(path.join(ROOT, 'builds', 'cessna172r_2026-11-08.json')).spec);
    const W = C.makeWorld(0), sim = C.makeSim(def, W);
    sim.reset(0); if (sim.stance) sim.stance();
    if (sim.setEngine && sim.eng) for (let i = 0; i < sim.eng.length; i++) sim.setEngine(i, { key: 'both', running: true });
    const h = []; let maxAng = 0, h0 = null;
    for (let f = 0; f < 900; f++) {
      sim.ctl.thr = f < 60 ? 0 : 0.55; sim.ctl.brake = 0; sim.ctl.dr = Math.sin(f / 40) * (f > 300 ? 1 : 0.5);
      sim.step(1 / 60);
      { const a = sim.axes()[0], h = Math.atan2(-a[2], -a[0]); if (h0 == null) h0 = h; maxAng = Math.max(maxAng, Math.abs(Math.atan2(Math.sin(h - h0), Math.cos(h - h0)))); }   // (the heading's swing off the start: the nose = -aft)
      const e = sim.cgPos(); h.push(e[0], e[1], e[2]);
    }
    const cv = sim.cgVel(); envSet(null);
    return { h, V: Math.hypot(cv[0], cv[2]), maxAng };
  };
  const n0 = taxi(null), nl = taxi('live'), nn = taxi('new');
  const same = (p, q) => { if (p.length !== q.length) return 'length'; for (let i = 0; i < p.length; i++) if (!Object.is(p[i], q[i])) return 'frame ' + Math.floor(i / 3); return null; };
  { const d = same(n0.h, nl.h); verdict(!d, `4 a 15 s C172 taxi, the CG every frame: 'live' = no switch to the bit (${d ? 'first diff at ' + d : 'identical'}; V ${r2(n0.V)} m/s, heading swing ${r2(n0.maxAng / D)} deg)`); }
  verdict(same(n0.h, nn.h) != null, `4 the same taxi under 'new' differs (the mutant is seen; the heading swung ${r2(nn.maxAng / D)} deg against ${r2(n0.maxAng / D)} live)`);
}

}   // (1-4: shard 0 / unsharded)

// ---- 5 the autopilot under new
if (!QUICK) {
  const BAD = /^(off-the-strip|taxi-lost|taxi-timeout|lineup-timeout|pivot|gave-up|takeoff-declined|rejected-takeoff)$/;
  const FLY = [
    { key: path.join(ROOT, 'builds', 'cessna172r_2026-11-08.json'), name: 'C172' },
    { key: 'cub', name: 'Cub' },
    { key: path.join(ROOT, 'builds', 'archaeopteryx_2026-11-10.json'), name: 'Archaeopteryx' },
    { key: 'trimotor', name: 'Trimotor' },
  ];
  for (const F of FLY) {
    if (!SHD.take()) continue;
    const runs = {};
    for (const mode of ['live', 'new']) {
      envSet(mode === 'new' ? 'new' : null);
      let over = 0, worst = 0, climbT = null, defR = null;
      try {
        const r = PT.runTrace({ key: F.key, world: 'jolene', from: 'HOME', stand: true, maxS: 260, quiet: true,
          defMod: d => { defR = d; },
          probeEvery: true, probe: (ap, sim, t) => {
            if (climbT == null && (ap.phase === 'CLIMB' || ap.phase === 'CROSSWIND')) climbT = t;
            const o = sim.out; if (!o || !o.twAng || !defR) return;
            if (!o.twState || o.twState[0] !== 0) return;   // (a tail wheel's steered state only: castoring, locked or fixed it follows its own track; a nose wheel IS the arm, by construction)
            const cv = sim.cgVel(), lim = (mode === 'new' ? C.steerMax(defR, Math.hypot(cv[0], cv[2])) : Math.abs(defR.params.twSteer)) * Math.abs(sim.ctl.dr || 0);
            const ex = Math.abs(o.twAng[0] || 0) - lim - 0.02; if (ex > 0) { over++; worst = Math.max(worst, ex); }
          } });
        const bad = r.verdicts.map(v => v.split(' ')[1].replace(':', '')).filter(c => BAD.test(c));
        runs[mode] = { climbT, bad, over, worst, outcome: r.outcome, phases: r.phases.slice(0, 8).join(' ') };
      } catch (e) { runs[mode] = { err: String(e && e.message || e).slice(0, 160) }; }
      envSet(null);
    }
    const L = runs.live, N = runs.new;
    if (L.err || N.err) { verdict(false, `5 ${F.name}: a flight threw (live: ${L.err || 'ok'}; new: ${N.err || 'ok'})`); continue; }
    const newBad = N.bad.filter(c => !L.bad.includes(c));
    verdict((L.climbT == null || N.climbT != null) && !newBad.length,
      `5 ${F.name}: climb at ${L.climbT == null ? 'never' : L.climbT.toFixed(1) + ' s'} live, ${N.climbT == null ? 'never' : N.climbT.toFixed(1) + ' s'} new; faults live [${L.bad.join(' ')}], new [${N.bad.join(' ')}]${newBad.length ? ' NEW: ' + newBad.join(' ') : ''}`);
    // (the arm's angle vs the bound: only the fork's steering state - read as a figure, not a verdict, when the state field is absent)
    verdict(N.over === 0, `5 ${F.name}: under new the steering wheel within steerMax x pedal (${N.over} frames over, worst ${r2(N.worst / D)} deg)`);
  }
}

console.log(`(${Math.round((Date.now() - t0) / 1000)} s)${SHD.tag}`);
// (steer4-1, 28 Dec: run_gates reads a shard's verdict off ^GATE STEERNEW: PASS$ alone - the shard's tag rides the line above)
console.log('GATE STEERNEW: ' + (fails ? 'FAIL (' + fails + ')' : 'PASS'));
process.exit(fails ? 1 : 0);
