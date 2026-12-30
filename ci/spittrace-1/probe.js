// SPIT-TRACE (Engines 30 Dec 23:2x, WS-899 swirlnew-3's red flag) + A0's Cub tail case.
// (A) THE SPITFIRE hands-off from the brakes (Engines' ENGTORQUE harness: flat world, settled 3 s, full power on the brakes
//     1 s, released), 6 s, three variants: live; FLYDIY_SWIRL=new with PAR.propFx.finCap 0 (-1's reading); FLYDIY_SWIRL=new
//     (-3). Every 0.25 s: t, V, pitch (deg, + nose up: the tail's height), yaw rate (+ left), finYaw, finCapK, finCapRaw,
//     finCapB, finCapPhi, finShare (the fin strips), the wheels' yaw moment sum (PAR.wheelDbg: -kL (v.l) l about the CG)
// (B) THE CUB as a pilot flies it: Jolene's HOME line-up (the pullprobe harness), full power over 2 s, the stick BACK
//     (+0.3, tail held down) to 0.7 Vs, then forward (-0.15); live / -1 / -3; every 0.5 s to 12 s: V, the tail wheel's
//     load, yaw rate, finYaw, the wheels' sum
//   node probe.js <flyDiyDir>
'use strict';
const fs = require('fs'), path = require('path');
const FD = path.resolve(process.argv[2] || '.'), T = path.join(FD, 'tools');
const L = require(path.join(T, '_treecrash_lib.js')), C = L.core(), LB = require(path.join(T, '_load_build.js')), IN = require(path.join(T, 'island_node.js'));
C.PAR.wheelDbg = 1;
const DT = 1 / 60, R2D = 180 / Math.PI;
const ON = { torque: 1, gyro: 1, pfactor: 1, swirl: 1, finDiag: 1 };
const VARS = [['live', false, ON], ['-1 (new, finCap 0)', true, Object.assign({}, ON, { finCap: 0 })], ['-3 (new)', true, ON]];
const f0 = (v, n = 0) => (v == null || !Number.isFinite(+v) ? '-' : (+v).toFixed(n));
const defOf = f => C.buildGen(C.genMigrateSpec(LB.loadBuild(path.join(FD, f)).spec));
const fwd = sim => { const [xA] = sim.axes(); const h = Math.hypot(xA[0], xA[2]) || 1; return [-xA[0] / h, -xA[2] / h]; };
const leftOf = (a, b) => Math.atan2(a[1] * b[0] - a[0] * b[1], a[0] * b[0] + a[1] * b[1]) * R2D;
function wheelsM(sim, def) {
  const WD = sim.out.wheelDbg || {}, cg = sim.cgPos(), [hx, hz] = fwd(sim), lx = -hz, lz = hx; let M = 0, tailFn = 0;
  const ids = [...def.refs.mains, def.refs.tw];
  for (const i of ids) { const q = WD[i]; if (!q || Math.abs(q[7] - sim.t) > 0.05) continue;
    const vl = sim.v[i*3] * lx + sim.v[i*3+2] * lz, Fx = -q[4] * vl * lx, Fz = -q[4] * vl * lz;
    M += (sim.p[i*3+2] - cg[2]) * Fx - (sim.p[i*3] - cg[0]) * Fz; if (i === def.refs.tw) tailFn = q[0]; }
  return { M, tailFn };
}
const pitchOf = sim => { const xA = sim.axes()[0]; return Math.asin(Math.max(-1, Math.min(1, xA[1]))) * R2D; };   // xAft up = nose down... sign below
console.log('##### (A) SPITFIRE hands-off from the brakes, 6 s');
const SPIT = 'builds/player/spitfire_wip_2026-12-04.json';
for (const [vn, sw, fx] of VARS) {
  C.PAR.propFx = fx;
  if (sw) process.env.FLYDIY_SWIRL = 'new'; else delete process.env.FLYDIY_SWIRL;
  const def = defOf(SPIT), F = L.flatWorld(0), sim = C.makeSim(def, F.W); sim.reset(0);
  C.placeAtAerodrome(sim, Object.assign({}, F.strip, { elev: 0, spawnElev: 0 }));
  for (let i = 0; i < 180; i++) sim.step(DT);
  sim.ctl.thr = 1; sim.ctl.brake = 1;
  for (let i = 0; i < 60; i++) sim.step(DT);
  sim.ctl.brake = 0;
  const p0 = pitchOf(sim);
  console.log('=== Spitfire ' + vn + '   t | V | pitch chg deg (+ = tail up) | swing deg | yaw deg/s | finYaw | capK | capRaw | capB | capPhi | finShare | wheels M');
  let f = fwd(sim), turned = 0, last = 0, worst = 0;
  for (let s = 1; s <= 360; s++) {
    sim.step(DT); const f1 = fwd(sim); turned += leftOf(f, f1); f = f1;
    if (s % 15 === 0) {
      const o = sim.out, v = sim.cgVel(), rate = (turned - last) / 0.25; last = turned; worst = Math.max(worst, Math.abs(rate));
      const FS = o.finShare ? Array.from(o.finShare, x => f0(x, 2)).join(' ') : '-';
      console.log('  ' + f0(s * DT, 2).padStart(5) + ' | ' + f0(Math.hypot(v[0], v[2]), 1) + ' | ' + f0(p0 - pitchOf(sim), 2) + ' | ' + f0(turned, 1) + ' | ' + f0(rate, 1) + ' | ' + f0(o.finYaw) +
        ' | ' + f0(o.finCapK, 3) + ' | ' + f0(o.finCapRaw) + ' | ' + f0(o.finCapB, 3) + ' | ' + f0(o.finCapPhi != null ? o.finCapPhi * R2D : null, 1) + ' | ' + FS + ' | ' + f0(wheelsM(sim, def).M));
    }
  }
  console.log('  END Spitfire ' + vn + ': swing ' + f0(turned, 1) + ' deg left in 6 s (5 s: see the 5.00 row), worst yaw rate ' + f0(worst, 1) + ' deg/s');
}
console.log('##### (B) CUB, the tail held down to 0.7 Vs');
const JW = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });
const A = JW.aerodromes.find(a => a.id === 'HOME'), site = C.siteOf(A.id), CUB = 'builds/cub_2026-09-20_corrected.json';
for (const [vn, sw, fx] of VARS) {
  C.PAR.propFx = fx;
  if (sw) process.env.FLYDIY_SWIRL = 'new'; else delete process.env.FLYDIY_SWIRL;
  const def = defOf(CUB), Vs = C.machineSheet(def).Vs || 15;
  const s0 = C.makeSim(def, JW); s0.reset(0); if (s0.stance) s0.stance();
  if (site && site.stand) C.placeAtStand(s0, A, site.stand); else C.placeAtAerodrome(s0, A);
  C.seatOnGround(s0, (x, z) => JW.terrainH(x, z), def.refs);
  const ap = C.makePilot(s0, def, JW, {}); ap.setRoute(A, A); ap.departFrom(A, A, site); const ps = ap.lineupPose();
  const sim = C.makeSim(def, JW); sim.reset(0); if (sim.stance) sim.stance(); C.placeAtLineup(sim, A, ps, JW, def.refs);
  if (JW.setWeather) JW.setWeather({ wind: { base: [0, 0, 0], gust: 0, refH: 10 } });
  const c = sim.ctl; c.de = 0; c.da = 0; c.dr = 0; c.thr = 0; c.brake = 1; c.brakeD = 0;
  for (let i = 0; i < 120; i++) sim.step(DT);
  c.brake = 0;
  console.log('=== Cub ' + vn + ' (Vs ' + f0(Vs, 1) + ', stick forward at ' + f0(0.7 * Vs, 1) + ' m/s)   t | V | tail wheel N | swing deg | yaw deg/s | finYaw | wheels M');
  let f = fwd(sim), turned = 0, last = 0, fwdAt = null, end = '';
  for (let s = 1; s <= 12 * 60; s++) {
    const v = sim.cgVel(), V = Math.hypot(v[0], v[2]);
    c.thr = Math.min(1, s * DT / 2); c.dr = 0;
    if (fwdAt == null && V >= 0.7 * Vs) fwdAt = s * DT;
    c.de = fwdAt == null ? 0.3 : -0.15;
    sim.step(DT); const f1 = fwd(sim); turned += leftOf(f, f1); f = f1;
    if (s % 30 === 0) {
      const rate = (turned - last) / 0.5; last = turned; const w = wheelsM(sim, def);
      console.log('  ' + f0(s * DT, 1).padStart(4) + ' | ' + f0(V, 1) + ' | ' + f0(w.tailFn) + ' | ' + f0(turned, 1) + ' | ' + f0(rate, 1) + ' | ' + f0(sim.out.finYaw) + ' | ' + f0(w.M));
      if (Math.abs(turned) > 120) { end = 'GROUND LOOP'; break; }
      if (sim.wheelsOnGround() === 0) { end = 'airborne'; break; }
    }
  }
  console.log('  END Cub ' + vn + ': ' + (end || '12 s') + ', stick forward at ' + f0(fwdAt, 1) + ' s, swing ' + f0(turned, 1) + ' deg');
}
delete process.env.FLYDIY_SWIRL; C.PAR.propFx = { torque: 1, gyro: 1, pfactor: 1, swirl: 1 };
console.log('DONE probe');
