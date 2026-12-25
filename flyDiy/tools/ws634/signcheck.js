#!/usr/bin/env node
// WS-616 step 5 (A0's ask, 25 Dec): THE ROLL AND YAW MOMENTS SPLIT BY SOURCE during the hands-off full-throttle run, and
// the swirl's moment about the THRUST AXIS against Q (the wake carries Q of angular momentum: the tail can take back at
// most about that).
// How: the game's start (gameHost, as water_start.js), full throttle at t 0, stick neutral, hands off. At each probe time
// the whole state is saved (sim.snap) and put into fresh hosts of the same build, each made with one propeller effect
// switched off (C.PAR.propFx, read at makeSim). Each host steps ONCE from the same state, and the difference of its node
// forces (sim.f, the last pass) from the base host's is that effect's force, exactly. The floats' water is HY.fh (32_hydro:
// the held node forces), split into its sideways part (along the body's left axis) and the rest. The reaction torque is also
// read from out.propFx.tq. Moments about the CG (gravity makes none there), in body axes:
//   roll + = LEFT wing down (about xAft), yaw + = nose LEFT (about yUp). The solver's own conventions: 30_solver propFx.
//   node split.js --tree <flyDiy> --plane works|c172r|cubF|c172F [--specs f] [--at 2,3,3.5,4] [--land]
'use strict';
const path = require('path'), fs = require('fs');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] != null ? argv[i + 1] : d; };
const TREE = path.resolve(opt('tree', '.')), T = path.join(TREE, 'tools');
const PLANE = opt('plane', 'works');
const SPECS = opt('specs', null) ? path.resolve(opt('specs')) : null;
const AT = opt('at', '2,3,3.5,4').split(',').map(Number);
process.chdir(T);
const C = require(path.join(T, 'flight_core.js'));
const BUD = opt('budget', null); if (BUD) { const [bw, bt] = BUD.split(',').map(Number); C.PAR.swirlBudget = { wing: bw, tail: bt }; }
const TR = require(path.join(T, '_tour_lib.js'));
const PT = require(path.join(T, 'pilot_trace.js'));
const IN = require(path.join(T, 'island_node.js'));
const W = TR.tourWorld(C, IN, fs).W;
const FILES = { works: 'bugReports/cessnaFloatsWOrks.json', c172r: 'builds/cessna172r_2026-11-08.json' };
const HOME = W.aerodromes.find(a => a.id === 'HOME');
const LAND = PLANE === 'c172r' || argv.includes('--land');
function defOf() {
  if (FILES[PLANE]) return TR.defOf(C, PT, path.join(TREE, FILES[PLANE]));
  const S = JSON.parse(fs.readFileSync(SPECS, 'utf8'))[PLANE];
  const d = C.buildGen(C.genMigrateSpec(S)); d.params = Object.assign({}, d.params, { damage: true }); return d;
}
function host(fx) {
  const FX0 = C.PAR.propFx;
  if (fx) C.PAR.propFx = Object.assign({}, FX0 || {}, fx);
  try { return TR.gameHost(C, W, defOf(), HOME, HOME, { damage: true, lineup: LAND }); } finally { C.PAR.propFx = FX0; }
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// moment of a node-force field F (Float64Array n*3) about point o, as [roll, yaw] in body axes (xAft, yUp)
function mom(sim, F, o, ax) {
  const p = sim.p, n = sim.n; let M = [0, 0, 0];
  for (let i = 0, i3 = 0; i < n; i++, i3 += 3) { const r = [p[i3] - o[0], p[i3 + 1] - o[1], p[i3 + 2] - o[2]]; const c = cross(r, [F[i3], F[i3 + 1], F[i3 + 2]]); M[0] += c[0]; M[1] += c[1]; M[2] += c[2]; }
  return { roll: dot(M, ax[0]), yaw: dot(M, ax[1]), vec: M };
}

// WS-634 SIGN CHECK (A0): the new law against the old from the same state - full power, idle, engine stopped while
// still moving (windmilling) and nearly at rest. Where the thrust is not positive the two must be the SAME forces.
const BW = opt('bw', null); if (!BW) throw new Error('--bw wing,tail');
const [bw, bt] = BW.split(',').map(Number);
delete C.PAR.swirlBudget;
const base = host(null), sim = base.sim;
const oldH = host(null);
C.PAR.swirlBudget = { wing: bw, tail: bt }; const newH = host(null); delete C.PAR.swirlBudget;
base.queueCmd({ cmd: 'start' }); base.queueCmd({ cmd: 'manual', on: true });
const PH = [ { t: 5, thr: 1, lab: 'full' }, { t: 8, thr: 0, lab: 'idle' }, { t: 12, thr: 0, off: true, lab: 'stopped-moving (windmill)' }, { t: 30, thr: 0, off: true, lab: 'stopped-slow' } ];
let t = 0, off = false;
for (const ph of PH) {
  while (t < ph.t) { base.queueCmd({ cmd: 'hand', ctl: { thr: ph.thr, de: 0, da: 0, dr: -0.15, brake: 0 } }); base.step(); t += 1 / 60;
    if (ph.off && !off && sim.setEngine) { for (let i = 0; i < (sim.eng || [0]).length; i++) sim.setEngine(i, { key: 'off', running: false }); off = true; } }
  // a few passes on each law from the same state so the budget's scale settles (the new law's lag), then compare one step
  const S = sim.snap(); if (!S) { console.log('snap null at', ph.lab); continue; }
  const F = {}, O = {};
  for (const [k, H] of [['old', oldH], ['new', newH]]) { S.nodes = H.def.nodes; S.beams = H.def.beams; if (!H.sim.unsnap(S)) throw new Error('unsnap ' + k);
    for (let i = 0; i < 6; i++) { H.sim.step(1 / 240); if (i < 5) { H.sim.unsnap(S); } } F[k] = Float64Array.from(H.sim.f); O[k] = H.sim.out; }
  let mx = 0, fm = 0; for (let i = 0; i < F.old.length; i++) { mx = Math.max(mx, Math.abs(F.old[i] - F.new[i])); fm = Math.max(fm, Math.abs(F.old[i])); }
  const ax = newH.sim.axes(), cg = newH.sim.cgPos(), mo = mom(newH.sim, F.old, cg, ax), mn = mom(newH.sim, F.new, cg, ax);
  const pf = O.new.propFx || {};
  console.log('SIGN', PLANE, JSON.stringify({ phase: ph.lab, t: +t.toFixed(1), V_kmh: +((+O.old.V || 0) * 3.6).toFixed(1), thrust: +(+O.old.thrust || 0).toFixed(1), Q: pf.Q ? +(+pf.Q[0]).toFixed(0) : null,
    swSc: pf.swSc ? +(+pf.swSc[0]).toFixed(3) : null, maxForceDiffN: +mx.toExponential(2), maxForceN: +fm.toFixed(0), same: mx === 0,
    roll: { old: Math.round(mo.roll), new: Math.round(mn.roll) }, yaw: { old: Math.round(mo.yaw), new: Math.round(mn.yaw) } }));
}
