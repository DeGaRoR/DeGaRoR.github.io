// (swirltry-1: run under FLYDIY_SWIRL=new; the last column is Engines' sim.out.finYaw, the fin's own yaw moment, + nose left)
// WS-899 (A0 30 Dec 20:4x): WHERE DOES THE HANDS-OFF GROUND LOOP COME FROM? The rudder assist gate's own harness (Jolene's
// HOME, the departure's line-up, settled on the brakes 2 s, the brakes off, the throttle to its setting over 2 s, the stick
// as the gate's hand: a taildragger's forward from 0.4 Vs), the pedal 0, calm, to 25 m/s or 45 s. The propeller's four
// moments switched by PAR.propFx (the solver's own A/B, read once per sim); nothing in the game changed.
//   cases: a as is, b swirl off, c torque reaction off, d P-factor off, e gyroscopic precession off, f all four off,
//   g as is at 50 % throttle, h all four off on a FLAT world (the terrain's grade out too)
// every 0.5 s: ground speed, heading (deg, + = LEFT of the line-up), yaw rate (deg/s, + = left), the yaw moment (N m, + =
// nose left): TOTAL from the airframe's angular momentum about its CG (dL/dt over the 0.5 s), the propeller's three
// published couples (out.propFx: reaction torque, gyroscopic, P-factor; the swirl acts through the fin's polars and is
// not split), REST = total - prop (the fin + rudder, the body, every wheel's side force and drag together: the solver
// publishes no per-wheel force), the tail wheel's side force (out.twF, N), and each wheel's load from its tyre spring
// (KGn x compression, the spring part only: approximate)
//   node probe.js <flightDiyDir>
'use strict';
const fs = require('fs'), path = require('path');
const FD = path.resolve(process.argv[2] || '.'), T = path.join(FD, 'tools');
const C = require(path.join(T, 'flight_core.js')), IN = require(path.join(T, 'island_node.js')), LB = require(path.join(T, '_load_build.js'));
const DT = 1 / 60;
const JW = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });
const CARDS = { C172: 'builds/cessna172r_2026-11-08.json', Cub: 'builds/cub_2026-09-20_corrected.json' };
const defOf = f => C.buildGen(C.genMigrateSpec(LB.loadBuild(path.join(FD, f)).spec));
const ON = { torque: 1, gyro: 1, pfactor: 1, swirl: 1 };
const CASES = [['a as is', ON, 1, false], ['b swirl off', { ...ON, swirl: 0 }, 1, false], ['c torque reaction off', { ...ON, torque: 0 }, 1, false],
  ['d P-factor off', { ...ON, pfactor: 0 }, 1, false], ['e precession off', { ...ON, gyro: 0 }, 1, false],
  ['f all four off', { torque: 0, gyro: 0, pfactor: 0, swirl: 0 }, 1, false], ['g as is, throttle 50 %', ON, 0.5, false],
  ['h all four off, FLAT world', { torque: 0, gyro: 0, pfactor: 0, swirl: 0 }, 1, true]];
const f0 = (v, n = 0) => (v == null || !Number.isFinite(v) ? '-' : v.toFixed(n));
function pose(def) {
  const A = JW.aerodromes.find(a => a.id === 'HOME'), site = C.siteOf(A.id);
  const sim = C.makeSim(def, JW); sim.reset(0); if (sim.stance) sim.stance();
  if (site && site.stand) C.placeAtStand(sim, A, site.stand); else C.placeAtAerodrome(sim, A);
  C.seatOnGround(sim, (x, z) => JW.terrainH(x, z), def.refs);
  const ap = C.makePilot(sim, def, JW, {}); ap.setRoute(A, A); ap.departFrom(A, A, site);
  return { A, p: ap.lineupPose() };
}
function Ly(sim) {   // the angular momentum about the CG, along world up
  const cg = sim.cgPos(), vc = sim.cgVel(), p = sim.p, v = sim.v, m = sim.m; let L = 0;
  for (let i = 0; i < sim.n; i++) { const rx = p[i*3] - cg[0], rz = p[i*3+2] - cg[2], vx = v[i*3] - vc[0], vz = v[i*3+2] - vc[2]; L += m[i] * (rz * vx - rx * vz); }
  return L;   // (+ = turning from +x toward -z... sign fixed below against the heading's rate)
}
for (const [nm, file] of Object.entries(CARDS)) {
  const def = defOf(file), sh = C.machineSheet(def), Vs = sh.Vs || 15;
  const trike = (def.params.ap && def.params.ap.rolloutMode === 'trike') || (def.params.twSteer || 0.5) < 0;
  const P0 = pose(def);
  const wheels = [...def.refs.mains.map((i, k) => ['main' + k, i]), ...(def.refs.tw != null && def.refs.tw >= 0 ? [[trike ? 'nose' : 'tail', def.refs.tw]] : [])];
  console.log('##### ' + nm + ' (Vs ' + f0(Vs, 1) + ' m/s, ' + (trike ? 'tricycle' : 'taildragger') + ', mass ' + f0(def.params.mass || 0) + ')');
  for (const [cn, fx, thrSet, flat] of CASES) {
    C.PAR.propFx = fx;
    let W = JW, A = P0.A, ps = P0.p;
    let sim;
    if (flat) {
      const L = require(path.join(T, '_treecrash_lib.js')), F = L.flatWorld(300); W = F.W;
      sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance();
      C.placeAtAerodrome(sim, Object.assign({}, F.strip, { elev: 300, spawnElev: 300 }));
    } else { sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance(); C.placeAtLineup(sim, A, ps, W, def.refs); }
    if (W.setWeather) W.setWeather({ wind: { base: [0, 0, 0], gust: 0, refH: 10 } });
    const c = sim.ctl; c.de = 0; c.da = 0; c.dr = 0; c.thr = 0; c.brake = 1; c.brakeD = 0;
    for (let i = 0; i < 120; i++) sim.step(DT);
    c.brake = 0;
    const xA0 = sim.axes()[0]; const h0 = Math.atan2(-xA0[2], -xA0[0]);
    const hdOf = () => { const xA = sim.axes()[0]; let d = Math.atan2(-xA[2], -xA[0]) - h0; d = Math.atan2(Math.sin(d), Math.cos(d)); return -d * 57.29578; };   // + = LEFT (x east, z south: left is toward -z when facing +x)
    console.log('=== ' + nm + ' ' + cn + '   t | V m/s | hdg deg | yaw deg/s | M total | M prop (tq gy pf) | M rest | tw side N | loads N ' + wheels.map(w => w[0]).join(' '));
    let L0 = Ly(sim), hd0 = hdOf(), t = 0, sgn = null, maxR = 0, end = '';
    for (let s = 1; s <= 45 * 60; s++) {
      t = s * DT;
      const vcg = sim.cgVel(), V = Math.hypot(vcg[0], vcg[2]);
      c.thr = Math.min(thrSet, t / 2 * thrSet);
      c.de = !trike && V > 0.4 * Vs ? -0.15 : 0;
      c.dr = 0;
      sim.step(DT);
      if (s === 60) { const FS = sim.out.finShare; if (FS != null) console.log('    finShare at 1 s (per fin strip, inside the wake): ' + JSON.stringify(Array.from(FS, x => +(+x).toFixed(3))) + (sim.out.wakeRW != null ? ', wakeRW ' + JSON.stringify(sim.out.wakeRW.length != null ? Array.from(sim.out.wakeRW, x => +(+x).toFixed(3)) : +(+sim.out.wakeRW).toFixed(3)) : '')); }
      if (s % 30 === 0) {
        const hd = hdOf(), rate = (((hd - hd0 + 540) % 360) - 180) / 0.5, L1 = Ly(sim);
        let Mt = (L1 - L0) / 0.5;
        if (sgn === null && Math.abs(rate) > 2) sgn = Math.sign(Mt) === Math.sign(rate) ? 1 : -1;
        Mt *= (sgn || 1);
        const P = sim.out.propFx || {}, nE = P.Q ? P.Q.length : 0; let tq = 0, gy = 0, pf = 0;
        for (let k = 0; k < nE; k++) { tq += P.tq[k*3+1]; gy += P.gyro[k*3+1]; pf += P.pf[k*3+1]; }
        const snap = sim.snap ? sim.snap() : null, loads = [];
        for (const [, i] of wheels) {
          if (!snap) { loads.push('-'); continue; }
          const [p, , , , , rC, KGn] = snap.A, gh = W.terrainH(p[i*3], p[i*3+2]), d = gh + rC[i] - p[i*3+1];
          loads.push(f0(d > 0 ? KGn[i] * d : 0));
        }
        const tw = sim.out.twF ? sim.out.twF[0] : null;
        maxR = Math.max(maxR, Math.abs(rate));
        console.log('  ' + f0(t, 1).padStart(4) + ' | ' + f0(V, 1).padStart(5) + ' | ' + f0(hd, 1).padStart(6) + ' | ' + f0(rate, 1).padStart(6) + ' | ' + f0(Mt).padStart(7) +
          ' | ' + f0(tq + gy + pf) + ' (' + f0(tq) + ' ' + f0(gy) + ' ' + f0(pf) + ') | ' + f0(Mt - (tq + gy + pf)) + ' | ' + f0(tw) + ' | ' + loads.join(' ') + (sim.out.finYaw != null ? ' | fin yaw ' + f0(sim.out.finYaw) : ''));
        L0 = L1; hd0 = hd;
        if (V >= 25) { end = 'reached 25 m/s'; break; }
        if (Math.abs(hd) > 120) { end = 'GROUND LOOP (heading ' + f0(hd) + ' deg)'; break; }
      }
    }
    console.log('  END ' + nm + ' ' + cn + ': t ' + f0(t, 1) + ' s, ' + (end || '45 s') + ', heading ' + f0(hdOf(), 1) + ' deg, worst yaw rate ' + f0(maxR, 1) + ' deg/s');
  }
}
C.PAR.propFx = ON;
console.log('DONE probe');
