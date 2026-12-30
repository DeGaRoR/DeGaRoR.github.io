// spitnose-2: + the prop's rpm and sim.damage() (prop strike, crash) in every row (Engines)
// SPIT-NOSE (A0 30 Dec 23:5x): WHY DOES THE USER'S SPITFIRE STAND ON ITS NOSE AT FULL POWER? (the card, read only)
// (1) BY HAND from the card's own numbers, on the brakes at full power, settled: the weight and the CG's distance behind the
//     mains' contact (W d, the moment that holds the tail down), against the static thrust x the thrust line's height over
//     the mains' contact (T h, the nose-over moment); the pitch while still braked (does it tip ON the brakes?)
// (2) FLOWN (flat world, today's game, swirl as is), the tail's rise (deg, + = tail up from the three-point) every 0.1 s
//     to 1.5 s then 0.5 s to 6 s, with V, the tail wheel's load and the yaw rate:
//   a  Engines' ENGTORQUE harness: full power on the brakes 1 s, released, stick 0
//   b  the same, the stick held FULL BACK (the hand's full, ctl 1)
//   c  the same, the stick held back at the autopilot's deMax (0.35)
//   d  THE REAL TAKE-OFF SETTING: no braked run-up, the throttle opened over 2 s to the power of a Merlin II/III's take-off
//      (1,175 hp = 876 kW, the middle of 1,050-1,300 hp) over the card's engine, the mass made 3,357 kg (the rest as freight
//      at the node nearest the CG), the stick held full back
//   e  d with the stick 0
//   node probe.js <flyDiyDir>
'use strict';
const path = require('path'), FD = path.resolve(process.argv[2] || '.'), T = path.join(FD, 'tools');
const L = require(path.join(T, '_treecrash_lib.js')), C = L.core(), LB = require(path.join(T, '_load_build.js'));
C.PAR.wheelDbg = 1;
const DT = 1 / 60, R2D = 180 / Math.PI, G = 9.81, HP = 745.7;
const f0 = (v, n = 0) => (v == null || !Number.isFinite(+v) ? '-' : (+v).toFixed(n));
const def = C.buildGen(C.genMigrateSpec(LB.loadBuild(path.join(FD, 'builds/player/spitfire_wip_2026-12-04.json')).spec));
const EN = def.params.engine || {}, PW = EN.powerW || 0;
console.log('card: engine ' + (EN.name || '?') + ' ' + f0(PW / 1000) + ' kW (' + f0(PW / HP) + ' hp); prop Tstatic ' + f0(def.params.prop && def.params.prop.Tstatic) + ' N');
const fwd = sim => { const [xA] = sim.axes(); const h = Math.hypot(xA[0], xA[2]) || 1; return [-xA[0] / h, -xA[2] / h]; };
const leftOf = (a, b) => Math.atan2(a[1] * b[0] - a[0] * b[1], a[0] * b[0] + a[1] * b[1]) * R2D;
const tiltOf = sim => Math.asin(Math.max(-1, Math.min(1, sim.axes()[0][1]))) * R2D;   // the aft axis' rise: + = tail up
// (Engines 31 Dec 00:1x: does the nose-over strike the prop / stop the engine? sim.damage()'s prop strike, the crash)
const dmgOf = sim => { const d = sim.damage ? sim.damage() : null; if (!d) return '';
  return [d.propStrike ? 'PROP STRIKE' + (d.propAt ? ' (' + d.propAt.what + ' at ' + f0(d.propAt.t, 2) + ' s)' : '') : '', d.crashed ? 'CRASHED (' + (d.reason || '?') + ')' : '', d.over ? 'OVER' : ''].filter(Boolean).join(', '); };
function make(mass) {
  const F = L.flatWorld(0), sim = C.makeSim(def, F.W); sim.reset(0);
  C.placeAtAerodrome(sim, Object.assign({}, F.strip, { elev: 0, spawnElev: 0 }));
  let M = 0; for (let i = 0; i < sim.n; i++) M += sim.m[i];
  if (mass && mass > M + 1) {
    const cg = sim.cgPos(); let best = 0, bd = 1e9;
    for (let i = 0; i < sim.n; i++) { const d = Math.hypot(sim.p[i*3] - cg[0], sim.p[i*3+1] - cg[1], sim.p[i*3+2] - cg[2]); if (d < bd) { bd = d; best = i; } }
    sim.setFreight([[best, mass - M]]);
  }
  for (let i = 0; i < 180; i++) sim.step(DT);
  return sim;
}
// (1) BY HAND
{
  const sim = make(0), c = sim.ctl; c.thr = 0; c.brake = 1;
  for (let i = 0; i < 60; i++) sim.step(DT);
  let M = 0; for (let i = 0; i < sim.n; i++) M += sim.m[i];
  const cg = sim.cgPos(), [fx, fz] = fwd(sim), mains = def.refs.mains, tw = def.refs.tw;
  const along = i => (sim.p[i*3] - cg[0]) * fx + (sim.p[i*3+2] - cg[2]) * fz;
  const mx = mains.reduce((s, i) => s + along(i), 0) / mains.length, my = mains.reduce((s, i) => s + sim.p[i*3+1] - (sim.r ? sim.r[i] : 0), 0) / mains.length;
  const rC = (sim.snap ? sim.snap().A[5] : null), my2 = mains.reduce((s, i) => s + sim.p[i*3+1] - (rC ? rC[i] : 0), 0) / mains.length;
  const EH = def.refs.engine || [], hub = EH.length ? EH.reduce((s, i) => s + sim.p[i*3+1], 0) / EH.length : null;
  const tilt0 = tiltOf(sim);
  c.thr = 1;
  const rows = [];
  for (let s = 1; s <= 120; s++) { sim.step(DT); if (s % 12 === 0) rows.push(f0(s * DT, 1) + ' s ' + f0(tiltOf(sim) - tilt0, 2) + ' deg'); }
  const Tn = sim.out.thrust, d = -mx, h = hub != null ? hub - my2 : null;
  console.log('##### (1) BY HAND (on the brakes, full power 2 s)');
  console.log('  mass ' + f0(M) + ' kg (weight ' + f0(M * G) + ' N); the mains ' + f0(d, 3) + ' m AHEAD of the CG (the CG behind them: + holds the tail down); the tail wheel ' + f0(-along(tw), 2) + ' m behind the CG');
  console.log('  thrust on the brakes ' + f0(Tn) + ' N; the thrust line (hub) ' + f0(h, 3) + ' m over the mains\' contact (the contact from the tyre radius ' + (rC ? 'rC' : '-') + ')');
  console.log('  W d = ' + f0(M * G * d) + ' N m (holds the tail down) vs T h = ' + f0(Tn * h) + ' N m (lifts it) -> ' + (Tn * h > M * G * d ? 'THE THRUST ALONE NOSES IT OVER (ratio ' + f0(Tn * h / (M * G * d), 2) + ')' : 'the thrust alone does not (ratio ' + f0(Tn * h / (M * G * d), 2) + '); the rest is the braking and the wash on the tail'));
  console.log('  for the take-off power (876 kW of ' + f0(PW / 1000) + ' kW) the static thrust scales about as P^(2/3): ' + f0(Tn * Math.pow(876e3 / PW, 2 / 3)) + ' N -> T h ' + f0(Tn * Math.pow(876e3 / PW, 2 / 3) * h) + ' N m; at 3,357 kg W d ' + f0(3357 * G * d) + ' N m');
  console.log('  the tail\'s rise ON THE BRAKES: ' + rows.join(', ') + (dmgOf(sim) ? '; ' + dmgOf(sim) : '; no damage'));
}
// (2) FLOWN
const CASES = [
  ['a  Engines harness, stick 0', { brakeRun: true, thr: 1, de: 0, mass: 0 }],
  ['b  harness, stick full back (ctl 1)', { brakeRun: true, thr: 1, de: 1, mass: 0 }],
  ['c  harness, stick back 0.35 (deMax)', { brakeRun: true, thr: 1, de: 0.35, mass: 0 }],
  ['d  take-off power 1,175 hp, 3,357 kg, throttle over 2 s, stick full back', { brakeRun: false, thr: Math.min(1, 876e3 / PW), de: 1, mass: 3357 }],
  ['e  take-off power 1,175 hp, 3,357 kg, throttle over 2 s, stick 0', { brakeRun: false, thr: Math.min(1, 876e3 / PW), de: 0, mass: 3357 }],
];
console.log('##### (2) FLOWN');
for (const [nm, o] of CASES) {
  const sim = make(o.mass), c = sim.ctl; c.thr = 0; c.brake = 1; c.de = o.de; c.dr = 0; c.da = 0;
  let M = 0; for (let i = 0; i < sim.n; i++) M += sim.m[i];
  const tilt0 = tiltOf(sim);
  if (o.brakeRun) { c.thr = o.thr; for (let i = 0; i < 60; i++) sim.step(DT); }
  const tiltB = tiltOf(sim) - tilt0;
  c.brake = 0;
  console.log('=== ' + nm + ' (mass ' + f0(M) + ' kg, thr ' + f0(o.thr, 2) + '; tail rise at the release ' + f0(tiltB, 2) + ' deg' + (dmgOf(sim) ? ', ' + dmgOf(sim) : '') + ')   t | V | tail rise deg | tail wheel N | swing deg | yaw deg/s | prop rpm | damage');
  let f = fwd(sim), turned = 0, last = 0, maxT = -99, end = '';
  for (let s = 1; s <= 360; s++) {
    const t = s * DT; if (!o.brakeRun) c.thr = Math.min(o.thr, t / 2 * o.thr);
    sim.step(DT); const f1 = fwd(sim); turned += leftOf(f, f1); f = f1;
    const tr = tiltOf(sim) - tilt0; maxT = Math.max(maxT, tr);
    if ((s <= 90 && s % 6 === 0) || s % 30 === 0) {
      const v = sim.cgVel(), q = (sim.out.wheelDbg || {})[def.refs.tw], twN = q && Math.abs(q[7] - sim.t) < 0.05 ? q[0] : 0, dtR = s <= 90 ? 0.1 : 0.5;
      const P = sim.out.propFx;
      console.log('  ' + f0(t, 1).padStart(4) + ' | ' + f0(Math.hypot(v[0], v[2]), 1) + ' | ' + f0(tr, 1) + ' | ' + f0(twN) + ' | ' + f0(turned, 1) + ' | ' + f0((turned - last) / dtR, 1) + ' | ' + f0(P && P.rpm ? P.rpm[0] : null) + ' | ' + (dmgOf(sim) || '-'));
      last = turned;
    }
    if (sim.wheelsOnGround() === 0 && t > 1) { end = 'airborne'; break; }
  }
  console.log('  END ' + nm + ': ' + (end || '6 s') + ', the tail\'s highest rise ' + f0(maxT, 1) + ' deg' + (maxT > 20 ? ' = ON ITS NOSE' : maxT > 8 ? ' (tail up, past level)' : '') + ', swing ' + f0(turned, 1) + ' deg');
}
console.log('DONE probe');
