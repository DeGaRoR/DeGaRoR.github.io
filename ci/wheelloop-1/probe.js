// WHEEL-LOOP (Engines 30 Dec 22:1x, WS-899): ONCE THE HANDS-OFF SWING STARTS, IS IT A PUSH PROBLEM OR A GROUND PROBLEM? The
// pullprobe harness (Jolene's HOME line-up, calm, pedal 0, full power over 2 s, a taildragger's stick forward from 0.4 Vs),
// the swirl as is and FLYDIY_SWIRL=new, on the per-wheel readout (PAR.wheelDbg, debug only) with the fin's own yaw
// (PAR.propFx.finDiag). Every 0.5 s to 8 s or a loop: the yaw rate; the fin's yaw moment; per wheel the load, the slip
// angle, the side force and ITS yaw moment about the CG (+ = nose left, as finYaw); the wheels' sum
//   node probe.js <flyDiyDir>
'use strict';
const fs = require('fs'), path = require('path');
const FD = path.resolve(process.argv[2] || '.'), T = path.join(FD, 'tools');
const C = require(path.join(T, 'flight_core.js')), IN = require(path.join(T, 'island_node.js')), LB = require(path.join(T, '_load_build.js'));
C.PAR.wheelDbg = 1;
C.PAR.propFx = Object.assign({}, C.PAR.propFx, { finDiag: 1 });
const DT = 1 / 60, R2D = 180 / Math.PI;
const JW = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });
const CARDS = [['C172', 'builds/cessna172r_2026-11-08.json'], ['Cub', 'builds/cub_2026-09-20_corrected.json']];
const f0 = (v, n = 0) => (v == null || !Number.isFinite(v) ? '-' : v.toFixed(n));
const A = JW.aerodromes.find(a => a.id === 'HOME'), site = C.siteOf(A.id);
for (const [nm, file] of CARDS) for (const sw of ['live', 'new']) {
  if (sw === 'new') process.env.FLYDIY_SWIRL = 'new'; else delete process.env.FLYDIY_SWIRL;
  const def = C.buildGen(C.genMigrateSpec(LB.loadBuild(path.join(FD, file)).spec)), Vs = C.machineSheet(def).Vs || 15;
  const trike = (def.params.ap && def.params.ap.rolloutMode === 'trike') || (def.params.twSteer || 0.5) < 0;
  const wheels = [...def.refs.mains.map((i, k) => ['main' + k, i]), [trike ? 'nose' : 'tail', def.refs.tw]];
  const s0 = C.makeSim(def, JW); s0.reset(0); if (s0.stance) s0.stance();
  if (site && site.stand) C.placeAtStand(s0, A, site.stand); else C.placeAtAerodrome(s0, A);
  C.seatOnGround(s0, (x, z) => JW.terrainH(x, z), def.refs);
  const ap = C.makePilot(s0, def, JW, {}); ap.setRoute(A, A); ap.departFrom(A, A, site); const ps = ap.lineupPose();
  const sim = C.makeSim(def, JW); sim.reset(0); if (sim.stance) sim.stance(); C.placeAtLineup(sim, A, ps, JW, def.refs);
  if (JW.setWeather) JW.setWeather({ wind: { base: [0, 0, 0], gust: 0, refH: 10 } });
  const c = sim.ctl; c.de = 0; c.da = 0; c.dr = 0; c.thr = 0; c.brake = 1; c.brakeD = 0;
  for (let i = 0; i < 120; i++) sim.step(DT);
  c.brake = 0;
  const xA0 = sim.axes()[0], h0 = Math.atan2(-xA0[2], -xA0[0]);
  const hdOf = () => { const xA = sim.axes()[0]; let d = Math.atan2(-xA[2], -xA[0]) - h0; d = Math.atan2(Math.sin(d), Math.cos(d)); return -d * R2D; };
  console.log('=== ' + nm + ' | swirl ' + sw + '   t | V | hdg | yaw deg/s | fin yaw | wheels sum | ' + wheels.map(w => w[0] + ' (Fn, slip deg, Fside, M)').join(' | '));
  let hd0 = 0;
  for (let s = 1; s <= 8 * 60; s++) {
    const t = s * DT, v = sim.cgVel(), V = Math.hypot(v[0], v[2]);
    c.thr = Math.min(1, t / 2); c.dr = 0; c.de = !trike && V > 0.4 * Vs ? -0.15 : 0;
    sim.step(DT);
    if (s % 30 === 0) {
      const hd = hdOf(), rate = (((hd - hd0 + 540) % 360) - 180) / 0.5; hd0 = hd;
      const cg = sim.cgPos(), WD = sim.out.wheelDbg || {}; let sum = 0;
      const cols = wheels.map(([, i]) => {
        const q = WD[i]; if (!q || Math.abs(q[7] - sim.t) > 0.05) return 'off';
        const vx = sim.v[i*3], vz = sim.v[i*3+2], vh = Math.hypot(vx, vz);
        // the wheel's heading h (its rolling direction) is the solver's; rebuild l = (-hz, hx) from vr / vl: h = (vr h + vl l) / |v|
        const vr = q[2], vl = q[3], den = vr * vr + vl * vl; if (den < 1e-9) return 'slow';
        const hx = (vr * vx - vl * vz) / den * 1, hz = (vr * vz + vl * vx) / den;   // solves v = vr h + vl l with l = (-hz, hx)
        const hn = Math.hypot(hx, hz) || 1, Hx = hx / hn, Hz = hz / hn, lx = -Hz, lz = Hx;
        const Fx = -q[1] * lx, Fz = -q[1] * lz, rx = sim.p[i*3] - cg[0], rz = sim.p[i*3+2] - cg[2], M = rz * Fx - rx * Fz;
        sum += M;
        return f0(q[0]) + ', ' + f0(Math.atan2(vl, Math.abs(vr)) * R2D, 2) + ', ' + f0(-q[1]) + ', ' + f0(M);
      });
      console.log('  ' + f0(t, 1).padStart(4) + ' | ' + f0(V, 1) + ' | ' + f0(hd, 1) + ' | ' + f0(rate, 1) + ' | ' + f0(sim.out.finYaw) + ' | ' + f0(sum) + ' | ' + cols.join(' | '));
      if (Math.abs(hd) > 120) break;
    }
  }
}
delete process.env.FLYDIY_SWIRL;
console.log('DONE probe');
