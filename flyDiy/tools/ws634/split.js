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
const base = host(null);
const sim = base.sim;
const def = base.def;
const eng = (def.refs.engine || []).slice();
base.queueCmd({ cmd: 'start' }); base.queueCmd({ cmd: 'manual', on: true });
let t = 0;
const out = [];
const OFF = { swirl: { swirl: 0 }, torque: { torque: 0 }, pfactor: { pfactor: 0 }, gyro: { gyro: 0 } };
// the twin hosts are made once (a host is ~a second); the state is put into each at every probe time
const twins = Object.fromEntries(Object.entries(OFF).map(([k, fx]) => [k, host(fx)]));
const ref = host(null);   // the base build stepped from the same state (its forces = the base's own one step on)
for (const at of AT) {
  while (t < at) { base.queueCmd({ cmd: 'hand', ctl: { thr: 1, de: 0, da: 0, dr: 0, brake: 0 } }); base.step(); t += 1 / 60; }
  const S = sim.snap();
  if (!S) { console.log('t ' + t.toFixed(2) + ': snap null (not whole: damage or a wet body) - stop'); break; }
  const F = {};
  let refSim = null;
  for (const [k, H] of [['ref', ref], ...Object.entries(twins)]) {
    S.nodes = H.def.nodes; S.beams = H.def.beams;
    if (!H.sim.unsnap(S)) { console.log('unsnap failed for ' + k); process.exit(2); }
    H.sim.step(1 / 60);
    F[k] = Float64Array.from(H.sim.f);
    if (k === 'ref') refSim = H.sim;
  }
  // the state the forces were computed on: the ref's after its one step (every twin started from the same S)
  const s = refSim, ax = s.axes(), cg = s.cgPos(), o = s.out || {};
  const tot = mom(s, F.ref, cg, ax);
  const fx = {};
  for (const k of Object.keys(OFF)) { const d = F.ref.map((v, i) => v - F[k][i]); fx[k] = { F: d, m: mom(s, d, cg, ax) }; }
  // the floats' water, the ref host's held forces after its step (or the ground's: not separable here - in the rest)
  const HY = s.hydro;
  let hyd = null, side = null, vert = null, hydSideN = 0;
  if (HY && HY.fh) {
    const fh = HY.fh, z = ax[2], n = s.n, fs_ = new Float64Array(fh.length), fv = new Float64Array(fh.length);
    for (let i = 0, i3 = 0; i < n; i++, i3 += 3) { const c = fh[i3] * z[0] + fh[i3 + 1] * z[1] + fh[i3 + 2] * z[2]; fs_[i3] = c * z[0]; fs_[i3 + 1] = c * z[1]; fs_[i3 + 2] = c * z[2]; fv[i3] = fh[i3] - fs_[i3]; fv[i3 + 1] = fh[i3 + 1] - fs_[i3 + 1]; fv[i3 + 2] = fh[i3 + 2] - fs_[i3 + 2]; hydSideN += c; }
    hyd = mom(s, fh, cg, ax); side = mom(s, fs_, cg, ax); vert = mom(s, fv, cg, ax);
  }
  const known = ['swirl', 'torque', 'pfactor', 'gyro'].reduce((a, k) => ({ roll: a.roll + fx[k].m.roll, yaw: a.yaw + fx[k].m.yaw }), { roll: 0, yaw: 0 });
  const rest = { roll: tot.roll - known.roll - (hyd ? hyd.roll : 0), yaw: tot.yaw - known.yaw - (hyd ? hyd.yaw : 0) };
  // the swirl about the thrust axis (through the engine nodes' centre, along xAft) vs Q
  const hub = [0, 0, 0]; for (const i of eng) { hub[0] += s.p[i * 3] / eng.length; hub[1] += s.p[i * 3 + 1] / eng.length; hub[2] += s.p[i * 3 + 2] / eng.length; }
  const swAx = mom(s, fx.swirl.F, hub, ax).roll;
  const PF = o.propFx || {}, Q = PF.Q ? +PF.Q[0] : null, tqRoll = PF.tq ? +PF.tq[0] : null;
  // the swirl's net side force and its lever: where on the tail it acts (height over the CG along yUp)
  let swSide = 0; for (let i = 0, i3 = 0; i < s.n; i++, i3 += 3) swSide += fx.swirl.F[i3] * ax[2][0] + fx.swirl.F[i3 + 1] * ax[2][1] + fx.swirl.F[i3 + 2] * ax[2][2];
  // the CG's sideways acceleration x mass: the centripetal force the turn needs (+ = toward the left)
  const v = s.cgVel(), up = ax[1], bank = Math.asin(Math.max(-1, Math.min(1, ax[2][1]))) * 57.3, Vf = +(o.V || 0);
  const r = {
    t: +t.toFixed(2), V_kmh: +(Vf * 3.6).toFixed(1), bank: +bank.toFixed(1), Q: Q != null ? Math.round(Q) : null,
    ROLL: { total: Math.round(tot.roll), swirl: Math.round(fx.swirl.m.roll), torque: Math.round(fx.torque.m.roll), torqueOut: tqRoll != null ? Math.round(tqRoll) : null,
      pfactor: Math.round(fx.pfactor.m.roll), gyro: Math.round(fx.gyro.m.roll), floatsSide: side ? Math.round(side.roll) : null, floatsVert: vert ? Math.round(vert.roll) : null, rest: Math.round(rest.roll) },
    YAW: { total: Math.round(tot.yaw), swirl: Math.round(fx.swirl.m.yaw), torque: Math.round(fx.torque.m.yaw), pfactor: Math.round(fx.pfactor.m.yaw), gyro: Math.round(fx.gyro.m.yaw),
      floats: hyd ? Math.round(hyd.yaw) : null, rest: Math.round(rest.yaw) },
    swirlAboutThrustAxis: Math.round(swAx), swirlOverQ: Q ? +(swAx / Q).toFixed(2) : null, swirlSideN: Math.round(swSide),
    swirlSideArm_m: swSide ? +(fx.swirl.m.roll / swSide).toFixed(2) : null, floatsSideN: Math.round(hydSideN), mass: Math.round(s.totalM),
  };
  out.push(r);
  console.log('SPLIT ' + PLANE + ' ' + JSON.stringify(r));
}
fs.writeFileSync(path.join(path.dirname(process.argv[1]), 'split_' + PLANE + '.json'), JSON.stringify(out, null, 1));
