#!/usr/bin/env node
'use strict';
// ============================================================
// GATE APSIMTIME (* Pilot 21 Dec, in the NINE-STRIPS ready on A0's word; A0 relaying the user on a weak laptop at ~27 % of real time: "Physics is so
// slow that the autopilot steers too large, I imagine because of the missed physics frames").
//
// THE LAW: the autopilot acts on SIM time - once per physics step, on the state the physics has - never on frame or
// wall-clock time. A machine at 27 % of real time flies THE SAME flight, slower.
//
// What a slow machine changes in the game, and what this check flies:
//   - fewer 1/60 steps per frame (the page's PACE.frame, 0..4; the worker's pump, owed steps, the rest let go);
//   - the worker publishes after EVERY step when a step costs most of real time (sim_host.js SLOW-EVEN, WS-391), where a
//     fast one publishes once a turn: H.write + H.meta run between steps. A read with a side effect would fly differently.
// So, on the worker's own host (sim_host.js makeSimHost, the game's H.step), the Cub's HOME circuit three times:
//   A  FAST: one step a frame, a snapshot every 4 steps;
//   B  SLOW: a seeded pattern of 0..4 steps a frame (dropping frames), a snapshot after EVERY step;
//   M  MUTANT (must FAIL the law): as B, but the pilot is handed the WALL time of a step at 27 % real time (dt = 1/60 / 0.27).
// PASS: A and B are the same flight (every 1 s sample: the CG, the phase, the four controls; bit-identical expected, the
// tolerance 1e-6 m / 1e-9 control); M differs by more than 5 m or in its phase list (the check can see the fault).
// And the TAXI, A against B again from HOME's stand (the game's own start: the taxi out, the pivots, the line-up) to 20 s
// into the climb, sampled 4 times a second: the same flight, and it reaches ROLL and CLIMB.
// The static half: every ap.update call in src/ passes the solver's 1/60 (or SIM_HOST_DT), and 43_pilot / 39b_servos /
// 30_solver read no wall clock.
//   node tools/_apsimtime_check.js [--quick]
// ============================================================
const fs = require('fs'), path = require('path');
const T = __dirname;
const L = require(path.join(T, '_treecrash_lib.js'));
const LB = require(path.join(T, '_load_build.js'));
const C = L.core();
const SH = require(path.join(T, '..', 'src', 'viewer', 'sim_host.js'));
const QUICK = process.argv.includes('--quick');
const MAX_S = QUICK ? 200 : 560;
const BUILD = 'builds/cub_2026-09-20_corrected.json';

function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// taxi: the flight begins on HOME's stand (the game's own start: taxi out, the pivot, the line-up point - the user's "missed
// line up point completely, rides the whole runway" at 0.3 of real time), flown until 20 s into the climb, sampled 4x a second
function fly(mode, taxi) {
  const spec = LB.loadBuild(BUILD).spec;
  const def0 = C.buildGen(C.genMigrateSpec(spec));
  const def = Object.assign({}, def0, { params: Object.assign({}, def0.params, { damage: false }), cert: null });
  const W = C.makeWorld(), sim = C.makeSim(def, W);
  const H = SH.makeSimHost(C, { keepSim: { def, sim }, day: false, world: {}, place: { from: 'HOME', stand: !!taxi } }, W);
  let climbAt = null;
  const every = taxi ? 15 : 60, maxSteps = (taxi ? 420 : MAX_S) * 60;
  if (mode === 'M') { const up = H.ap.update; H.ap.update = dt => up(dt / 0.27); }   // the wall clock's step at 27 % real time
  H.queueCmd({ cmd: 'start' });
  const buf = new Float64Array(H.len);
  const snap = () => { H.write(buf, { seq: 0, wall: 0, due: 0, stepMs: 0, dil: 1, droppedS: 0, maxMs: 0, ran: 1, allocs: 0, rate: 1, running: true }); H.meta(); };
  const R = mode === 'A' ? null : rng(20261221);
  const rows = [], phases = [];
  let last = null;
  const take = () => {
    const ph = H.ap.phase;
    if (ph !== last) { phases.push(ph); last = ph; }
    if (H.steps % every === 0) { const p = sim.cgPos(), c = sim.ctl; /* keepSim: the host flies this sim */ rows.push([H.steps, p[0], p[1], p[2], ph, c.thr, c.de, c.da, c.dr, c.brake || 0]); }
    if (taxi && climbAt === null && ph === 'CLIMB') climbAt = H.steps;
  };
  while (H.steps < maxSteps && !H.diverged() && H.ap.phase !== 'STOPPED' && !(taxi && climbAt !== null && H.steps > climbAt + 1200)) {
    const n = mode === 'A' ? 1 : Math.floor(R() * 5);           // 0..4 steps this frame (0 = a frame the physics missed)
    for (let k = 0; k < n; k++) {
      H.step(); take();
      if (mode !== 'A') snap();                                  // SLOW-EVEN: published after every step
      else if (H.steps % 4 === 0) snap();                        // a fast machine: once a turn
    }
  }
  return { rows, phases, steps: H.steps, end: H.ap.phase };
}

function compare(a, b) {
  let dPos = 0, dCtl = 0, dPh = 0, n = Math.min(a.rows.length, b.rows.length);
  for (let i = 0; i < n; i++) {
    const x = a.rows[i], y = b.rows[i];
    dPos = Math.max(dPos, Math.hypot(x[1] - y[1], x[2] - y[2], x[3] - y[3]));
    for (let j = 5; j < 10; j++) dCtl = Math.max(dCtl, Math.abs((x[j] || 0) - (y[j] || 0)));
    if (x[4] !== y[4]) dPh++;
  }
  return { n, dPos, dCtl, dPh, samePhases: a.phases.join('>') === b.phases.join('>'), lenA: a.rows.length, lenB: b.rows.length };
}

function staticHalf() {
  const SRC = path.join(T, '..', 'src');
  const bad = [];
  const walk = d => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (f.endsWith('.js')) {
    const s = fs.readFileSync(p, 'latin1').split('\n');
    s.forEach((ln, i) => { const m = ln.match(/\bap\.update\(([^)]*)\)/g); if (m) for (const u of m) if (!/\(\s*(1 \/ 60|1\/60|dt|SIM_HOST_DT)\s*\)/.test(u)) bad.push(path.relative(SRC, p) + ':' + (i + 1) + ' ' + u); });
  } } };
  walk(SRC);
  const app = fs.readFileSync(path.join(SRC, 'viewer', 'app.js'), 'latin1');
  const host = fs.readFileSync(path.join(SRC, 'viewer', 'sim_host.js'), 'latin1');
  // the two `dt`s: app.js script(dt) is only ever called with 1/60, sim_host's H.step takes dt = SIM_HOST_DT
  const code = app.split('\n').map(l => l.replace(/^\s*\/\/.*$/, '').replace(/\s\/\/\s.*$/, '')).join('\n');   // (comments are not calls)
  const scriptCalls = (code.match(/(?:function )?\bscript\(([^)]*)\)/g) || []).filter(u => !/^function /.test(u));
  for (const u of scriptCalls) if (!/\(1 \/ 60\)/.test(u)) bad.push('viewer/app.js script call ' + u);
  if (!/const ap = H\.ap, dt = SIM_HOST_DT;/.test(host)) bad.push('viewer/sim_host.js: H.step dt is not SIM_HOST_DT');
  if (!/const SIM_HOST_DT = 1 \/ 60;/.test(host)) bad.push('viewer/sim_host.js: SIM_HOST_DT is not 1/60');
  for (const f of ['core/43_pilot.js', 'core/39b_servos.js', 'core/30_solver.js']) {
    const s = fs.readFileSync(path.join(SRC, f), 'latin1');
    for (const w of ['performance.now', 'Date.now', 'requestAnimationFrame', 'perfNow']) if (s.includes(w)) bad.push(f + ' reads ' + w);
  }
  return bad;
}

const out = { gate: 'APSIMTIME', static: staticHalf() };
const A = fly('A'), B = fly('B'), M = fly('M');
const TA = fly('A', true), TB = fly('B', true);
out.AB = compare(A, B); out.AM = compare(A, M); out.TAB = compare(TA, TB);
out.A = { steps: A.steps, end: A.end, phases: A.phases.join('>') };
out.M = { steps: M.steps, end: M.end, phases: M.phases.join('>') };
out.T = { steps: TA.steps, end: TA.end, phases: TA.phases.join('>') };
const same = r => r.dPos <= 1e-6 && r.dCtl <= 1e-9 && r.samePhases && r.lenA === r.lenB;
const lawOK = same(out.AB) && same(out.TAB);
const mutantSeen = out.AM.dPos > 5 || !out.AM.samePhases;
const taxiFlew = TA.phases.includes('ROLL') && TA.phases.includes('CLIMB');
const ok = !out.static.length && lawOK && mutantSeen && taxiFlew && A.end !== 'CRASHED';
console.log(JSON.stringify(out));
console.log('APSIMTIME ' + (ok ? 'PASS' : 'FAIL') + ': circuit fast vs slow dPos ' + out.AB.dPos.toExponential(2) + ' m, dCtl ' + out.AB.dCtl.toExponential(2) +
  ', phases ' + (out.AB.samePhases ? 'same' : 'DIFFER') + '; stand-taxi-lineup fast vs slow dPos ' + out.TAB.dPos.toExponential(2) + ' m, dCtl ' + out.TAB.dCtl.toExponential(2) +
  ', phases ' + (out.TAB.samePhases ? 'same' : 'DIFFER') + ' (' + out.T.phases + '); mutant (wall dt) dPos ' + out.AM.dPos.toFixed(1) + ' m, phases ' + (out.AM.samePhases ? 'same' : 'differ') +
  '; static ' + (out.static.length ? out.static.join(' | ') : 'clean'));
// (run_gates reads the verdict only from a line that is exactly "GATE <ID>: PASS": nine64-a2 read the one-line form above as FAIL)
console.log('GATE APSIMTIME: ' + (ok ? 'PASS' : 'FAIL'));
process.exitCode = ok ? 0 : 1;
