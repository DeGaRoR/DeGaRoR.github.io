// rollf-1 (A0 31 Dec, on climb-1 f: the card unchanged, 1,721 hp, took off with the game's autopilot while raspit-1 found no
// hand and no assist holds it - WHAT DID THE AUTOPILOT DO DIFFERENTLY, AND HOW FAR OFF THE LINE?): climb-1's f again (the user's
// Spitfire card unchanged, the game's autopilot from Jolene's HOME, the stand to the lift-off), now logging THE ROLL every
// 0.25 s from the line-up: the phase, the ground speed, the throttle, the elevator, the rudder (deg right), the brakes (both and
// the differential), the heading off the runway, the offset from its middle, the tail (down / up), the tail wheel's state;
// and the rule's figures: the static T/W (thrustAt(0) / weight), the nose-over cap genGroundPowerCap (GP.cap), the ap's VTailUp,
// lineupTW, thrRampS. node only.
//   node rollf.js <flyDiyDir>
'use strict';
const fs = require('fs'), path = require('path'), FD = path.resolve(process.argv[2] || '.'), T = path.join(FD, 'tools');
const C = require(path.join(T, 'flight_core.js')), IN = require(path.join(T, 'island_node.js')), LB = require(path.join(T, '_load_build.js'));
const DT = 1 / 60, R2D = 180 / Math.PI;
const f = (v, n = 1) => (v == null || !Number.isFinite(+v) ? '-' : (+v).toFixed(n));
delete process.env.FLYDIY_SWIRL;
const def = C.buildGen(C.genMigrateSpec(LB.loadBuild(path.join(FD, 'builds/player/spitfire_wip_2026-12-04.json')).spec));
const W = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });
const A = W.aerodromes.find(a => a.id === 'HOME'), site = C.siteOf(A.id), AP = (def.params && def.params.ap) || {};
const sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance();
if (site && site.stand) C.placeAtStand(sim, A, site.stand); else C.placeAtAerodrome(sim, A);
C.seatOnGround(sim, (x, z) => W.terrainH(x, z), def.refs);
const Wt = sim.totalM * 9.81, T0 = sim.thrustAt ? sim.thrustAt(0) : null, GP = C.genGroundPowerCap ? C.genGroundPowerCap(def, T0, Wt) : null;
console.log('card: mass ' + f(sim.totalM, 0) + ' kg, static thrust ' + f(T0, 0) + ' N, static T/W ' + f(T0 / Wt, 3) + ' (lineupTW ' + (AP.lineupTW ?? 0.30) + '); nose-over cap GP.cap ' + f(GP && GP.cap, 3) + ' ' + JSON.stringify(GP || {}).slice(0, 200) + '; VTailUp ' + f(AP.VTailUp, 1) + ' m/s; thrRampS ' + (AP.thrRampS ?? 2) + ' s; twSteer ' + def.params.twSteer + ' twMode ' + def.params.twMode);
let shk = null; const ap = C.makePilot(sim, def, W, { style: 'normal', shakedown: () => shk || (shk = C.genShakedown(def, { corners: false })) });
ap.setRoute(A, A); ap.departFrom(A, A, site);
const c = sim.ctl; let last = null, phs = [], rollT = null, ln = null, lift = null, air = 0, worstOff = 0, worstHd = 0, rows = [];
for (let s = 0; s < 600 * 60; s++) {
  const t = s * DT; ap.update(DT); sim.step(DT);
  if (ap.phase !== last) { phs.push(f(t, 1) + ' ' + ap.phase); last = ap.phase; }
  const ph = ap.phase, v = sim.cgVel(), Vg = Math.hypot(v[0], v[2]), cg = sim.cgPos(), xA = sim.axes()[0];
  if ((ph === 'ROLL' || ph === 'HOLD') && ln === null) {
    const WH = C.flightWhere(W, cg[0], cg[2]);
    if (WH && WH.kind === 'runway') { const h0 = WH.aero.hdg || 0, sg = Math.cos(h0) * -xA[0] + Math.sin(h0) * -xA[2] >= 0 ? 1 : -1;
      ln = { ux: sg * Math.cos(h0), uz: sg * Math.sin(h0), sx: WH.aero.x, sz: WH.aero.z, wid: WH.aero.wid }; }
  }
  if (ph === 'ROLL' && rollT === null) rollT = t;
  if (ln && rollT !== null && lift === null) {
    const off = -(cg[0] - ln.sx) * ln.uz + (cg[2] - ln.sz) * ln.ux, hd = Math.atan2(-xA[2] * ln.ux - -xA[0] * ln.uz, -xA[0] * ln.ux + -xA[2] * ln.uz) * R2D;
    worstOff = Math.max(worstOff, Math.abs(off)); worstHd = Math.max(worstHd, Math.abs(hd));
    const o = sim.out || {};
    if (s % 15 === 14) rows.push('  ' + f(t - rollT, 2) + ' ' + ph + ' | ' + f(Vg) + ' | thr ' + f(c.thr, 2) + ' | de ' + f(c.de, 2) + ' | rudder ' + f(-c.dr * R2D) + ' | brake ' + f(c.brake || 0, 2) + ' diff ' + f(c.brakeD || 0, 2) + ' | hdg off ' + f(hd) + ' | off the middle ' + f(off) + ' m | pitch ' + f(Math.asin(Math.max(-1, Math.min(1, -xA[1]))) * R2D) + ' | tw ' + (o.twState ? o.twState[0] + ' ' + f((o.twAng[0] || 0) * R2D) : '-'));
  }
  if (sim.wheelsOnGround() === 0 && rollT !== null) { air += DT; if (air > 0.5 && lift === null) lift = t - 0.5; } else air = 0;
  if (lift !== null && t > lift + 1) break;
  if (sim.damage && sim.damage().crashed) break;
}
const d = sim.damage ? sim.damage() : {};
console.log('phases: ' + phs.join(', '));
console.log('THE ROLL: ' + (rollT !== null ? 'from ' + f(rollT) + ' s' : 'none') + ', lift-off ' + (lift !== null ? f(lift - rollT) + ' s into it' : 'NONE') + '; worst ' + f(worstOff) + ' m off the middle (strip ' + f(ln && ln.wid) + ' m wide), heading ' + f(worstHd) + ' deg off the runway; ' + (d.propStrike ? 'PROP STRIKE' : 'no prop strike') + ', yields ' + (d.yields || 0) + ', status ' + JSON.stringify(ap.status || null).slice(0, 200));
console.log('  t in the roll, phase | V m/s | throttle | elevator | rudder deg right | brakes | heading off deg | offset | pitch | tail wheel state fork');
for (const r of rows) console.log(r);
console.log('DONE probe');
