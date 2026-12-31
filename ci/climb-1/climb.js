// climb-1 (REDS + A0 31 Dec, on ref334-4: in all three swirl versions the user's Spitfire card - harness copy 2,805 kg,
// thr 0.68 = 1,170 bhp - broke its fuselage beams 482-488 (the first bay's bracing: top longerons at x -0.62, VSNL / VSNR, to
// station 0's corners) 4 s into the gentle climb, first yield 23.2 s, break 23.7 s; the take-off itself nz 1.08, no yield):
// IS IT THE CARD OR MY CLIMB? The referee take-off (A2 heading hold, the tail up over 3 s, rotation at 1.05 Vs), then the
// climb as ref334-4 (pitch target 3 -> 10 deg over 6 s, elevator within +-0.3, wings held level, the heading held, the gear up
// at 150 m), swirl LIVE. Variants after lift-off: a as ref334-4 | b the aileron FREE (da 0) | c the rudder free (dr 0) |
// d the throttle 0.3 | e pitch held at the lift-off's (no climb pull). Every 0.25 s from lift-off: t, V, agl, pitch, bank,
// nz, de / da / dr / thr, yields, and the strain of beams 482-488 (x 1000); the first yield and break with nz there.
// f (A0): THE USER'S CARD UNCHANGED (its own mass, its own engine at the autopilot's power) flown by THE GAME'S OWN AUTOPILOT
// from Jolene's HOME (stand, taxi, line-up, take-off, the circuit's climb - travel.js's circuit()): the same columns from its
// lift-off for 60 s, the first yield and break with nz. If it breaks, a player sees it.
//   node climb.js <flyDiyDir>
'use strict';
const path = require('path'), FD = path.resolve(process.argv[2] || '.'), T = path.join(FD, 'tools');
const L = require(path.join(T, '_treecrash_lib.js')), C = L.core(), LB = require(path.join(T, '_load_build.js'));
const DT = 1 / 60, R2D = 180 / Math.PI, HP = 745.7, MASS = 2805, BEAMS = [482, 483, 484, 485, 487, 488];
const f = (v, n = 1) => (v == null || !Number.isFinite(+v) ? '-' : (+v).toFixed(n));
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
delete process.env.FLYDIY_SWIRL;
const def = C.buildGen(C.genMigrateSpec(LB.loadBuild(path.join(FD, 'builds/player/spitfire_wip_2026-12-04.json')).spec));
const EN = def.params.engine || {}, PW = EN.powerW || 1, THR = Math.min(1, 1170 * HP / PW), Vs = C.machineSheet(def).Vs || 0;
const errTo = (sim, t) => { const zR = sim.axes()[2]; return Math.asin(clamp(t[0] * zR[0] + t[2] * zR[2], -1, 1)); };
const fwdH = sim => { const xA = sim.axes()[0], h = Math.hypot(xA[0], xA[2]) || 1; return [-xA[0] / h, 0, -xA[2] / h]; };
const pitch = sim => Math.asin(clamp(-sim.axes()[0][1], -1, 1)) * R2D, bank = sim => { const [, yU, zR] = sim.axes(); return Math.atan2(-zR[1], yU[1]) * R2D; };
const VAR = [['a as ref334-4', {}], ['b aileron free', { daFree: true }], ['c rudder free', { drFree: true }], ['d throttle 0.3', { thr: 0.3 }], ['e pitch held (no pull)', { hold: true }]];
for (const [vn, o] of VAR) {
  const F = L.flatWorld(0), sim = C.makeSim(def, F.W); sim.reset(0); if (sim.stance) sim.stance();
  C.placeAtAerodrome(sim, Object.assign({}, F.strip, { elev: 0, spawnElev: 0 }));
  let M = 0; for (let i = 0; i < sim.n; i++) M += sim.m[i];
  { const cg = sim.cgPos(); let best = 0, bd = 1e9;
    for (let i = 0; i < sim.n; i++) { const d = Math.hypot(sim.p[i*3] - cg[0], sim.p[i*3+1] - cg[1], sim.p[i*3+2] - cg[2]); if (d < bd) { bd = d; best = i; } }
    sim.setFreight([[best, MASS - M]]); }
  const c = sim.ctl; c.thr = 0; c.brake = 1; c.de = 1; c.da = 0; c.dr = 0; c.gear = 1; c.flap = 0;
  for (let i = 0; i < 180; i++) sim.step(DT);
  const VsH = Vs * Math.sqrt(MASS / M), th0 = pitch(sim), T0 = fwdH(sim), BB = sim.beams || def.beams;
  c.brake = 0; let t = 0, lastTh = th0, iE = 0, lastE = 0, riseT = null, rotT = null, lift = null, air = 0, thL = null, y0 = null, rows = [], fy = null, fb = null;
  for (let s = 0; s < 80 * 60; s++) {
    t = s * DT; const v = sim.cgVel(), Vg = Math.hypot(v[0], v[2]), th = pitch(sim), q = (th - lastTh) / DT; lastTh = th;
    const up = lift !== null, tl = up ? t - lift.t : 0;
    c.thr = up && o.thr != null ? o.thr : THR * Math.min(1, t / 2);
    if (riseT === null && Vg >= 15) riseT = t; if (rotT === null && Vg >= 1.05 * VsH) rotT = t;
    let tgt;
    if (up) tgt = o.hold ? thL : Math.min(10, 3 + 7 * tl / 6); else if (rotT !== null) tgt = 1 + 8 * Math.min(1, (t - rotT) / 3); else if (riseT !== null) tgt = th0 + (1 - th0) * Math.min(1, (t - riseT) / 3); else tgt = null;
    c.de = tgt === null ? 1 : up ? clamp(0.05 * (tgt - th) - 0.02 * q, -0.3, 0.3) : clamp(0.08 * (tgt - th) - 0.03 * q, -0.6, 1);
    c.da = up && o.daFree ? 0 : clamp(-0.05 * bank(sim), -0.5, 0.5);
    const e = errTo(sim, T0), ed = (e - lastE) / DT; lastE = e;
    if (up && o.drFree) c.dr = 0; else { const g = clamp(Math.pow(20 / Math.max(Vg, 5), 2), 0.25, 4); iE = clamp(iE + e * DT, -0.5, 0.5); c.dr = clamp(-g * (2.0 * e + 0.6 * iE + 0.8 * ed), -1, 1); }
    if (up) c.gear = sim.cgPos()[1] > 150 ? 0 : 1;
    sim.step(DT);
    if (sim.wheelsOnGround() === 0) { air += DT; if (air > 0.5 && lift === null) { lift = { t: t - 0.5 }; thL = th; } } else air = 0;
    const d = sim.damage ? sim.damage() : {}, nz = sim.out ? sim.out.nz : null;
    if (fy === null && d.firstYield) fy = { t, beam: d.firstYield.beam, nz, V: Math.hypot(v[0], v[1], v[2]), up };
    if (fb === null && d.firstBreak) fb = { t, beam: d.firstBreak.beam, how: d.firstBreak.how, nz };
    if (up && s % 15 === 14) rows.push('    ' + f(tl, 2) + ' | ' + f(Math.hypot(v[0], v[1], v[2])) + ' | ' + f(sim.cgPos()[1], 0) + ' | ' + f(th) + ' | ' + f(bank(sim)) + ' | ' + f(nz, 2) + ' | ' + f(c.de, 2) + ' ' + f(c.da, 2) + ' ' + f(c.dr, 2) + ' ' + f(c.thr, 2) + ' g' + c.gear + ' | ' + (d.yields || 0) + ' | ' + BEAMS.map(i => BB[i] ? f((BB[i].strain || 0) * 1000, 2) : '-').join(' '));
    if (up && (tl > 25 || (fb && t > fb.t + 2))) break;
  }
  console.log('##### ' + vn + ': lift-off ' + (lift ? f(lift.t) + ' s' : 'NONE') + '; FIRST YIELD ' + (fy ? 'beam ' + fy.beam + ' at ' + f(fy.t) + ' s (' + (fy.up ? f(fy.t - lift.t) + ' s after lift-off' : 'ON THE GROUND') + '), ' + f(fy.V) + ' m/s, nz ' + f(fy.nz, 2) : 'none') + '; FIRST BREAK ' + (fb ? 'beam ' + fb.beam + ' (' + fb.how + ') at ' + f(fb.t) + ' s, nz ' + f(fb.nz, 2) : 'none'));
  console.log('    t after lift-off | V | agl | pitch | bank | nz | de da dr thr gear | yields | strain x1000 of ' + BEAMS.join(' '));
  for (const r of rows) console.log(r);
}
{ // f: the card as it is, the game's autopilot
  const fs = require('fs'), IN = require(path.join(T, 'island_node.js'));
  const W = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });
  const A = W.aerodromes.find(a => a.id === 'HOME'), site = C.siteOf(A.id);
  const sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance();
  if (site && site.stand) C.placeAtStand(sim, A, site.stand); else C.placeAtAerodrome(sim, A);
  C.seatOnGround(sim, (x, z) => W.terrainH(x, z), def.refs);
  let shk = null; const ap = C.makePilot(sim, def, W, { style: 'normal', shakedown: () => shk || (shk = C.genShakedown(def, { corners: false })) });
  ap.setRoute(A, A); ap.departFrom(A, A, site);
  let M = 0; for (let i = 0; i < sim.n; i++) M += sim.m[i];
  const BB = sim.beams || def.beams, c = sim.ctl, rows = []; let lift = null, air = 0, fy = null, fb = null, t = 0, last = null, phs = [];
  for (let s = 0; s < 900 * 60; s++) {
    t = s * DT; ap.update(DT); sim.step(DT);
    if (ap.phase !== last) { phs.push(f(t, 0) + ' ' + ap.phase); last = ap.phase; }
    if (sim.wheelsOnGround() === 0) { air += DT; if (air > 0.5 && lift === null) lift = { t: t - 0.5 }; } else air = 0;
    const d = sim.damage ? sim.damage() : {}, nz = sim.out ? sim.out.nz : null, v = sim.cgVel(), V = Math.hypot(v[0], v[1], v[2]);
    if (fy === null && d.firstYield) fy = { t, beam: d.firstYield.beam, nz, V, ph: ap.phase };
    if (fb === null && d.firstBreak) fb = { t, beam: d.firstBreak.beam, how: d.firstBreak.how, nz, ph: ap.phase };
    if (lift && s % 15 === 14) rows.push('    ' + f(t - lift.t, 2) + ' | ' + f(V) + ' | ' + f(sim.cgPos()[1] - W.terrainH(sim.cgPos()[0], sim.cgPos()[2]), 0) + ' | ' + f(pitch(sim)) + ' | ' + f(bank(sim)) + ' | ' + f(nz, 2) + ' | ' + f(c.de, 2) + ' ' + f(c.da, 2) + ' ' + f(c.dr, 2) + ' ' + f(c.thr, 2) + ' g' + c.gear + ' | ' + (d.yields || 0) + ' | ' + BEAMS.map(i => BB[i] ? f((BB[i].strain || 0) * 1000, 2) : '-').join(' ') + ' | ' + ap.phase);
    if (lift && (t - lift.t > 60 || (fb && t > fb.t + 2))) break;
    if (d.crashed) break;
  }
  const d = sim.damage ? sim.damage() : {};
  console.log('##### f THE CARD AS IT IS (' + f(M, 0) + ' kg), THE GAME\'S AUTOPILOT from HOME: lift-off ' + (lift ? f(lift.t) + ' s' : 'NONE') + '; FIRST YIELD ' + (fy ? 'beam ' + fy.beam + ' at ' + f(fy.t) + ' s (' + fy.ph + ', ' + (lift && fy.t > lift.t ? f(fy.t - lift.t) + ' s after lift-off' : 'before lift-off') + '), ' + f(fy.V) + ' m/s, nz ' + f(fy.nz, 2) : 'none') + '; FIRST BREAK ' + (fb ? 'beam ' + fb.beam + ' (' + fb.how + ') at ' + f(fb.t) + ' s (' + fb.ph + '), nz ' + f(fb.nz, 2) : 'none') + (d.crashed ? '; CRASHED (' + d.reason + ')' : '') + (d.propStrike ? '; PROP STRIKE' : '') + '; status: ' + (ap.status || '-'));
  console.log('    phases: ' + phs.join(', '));
  console.log('    t after lift-off | V | agl | pitch | bank | nz | de da dr thr gear | yields | strain x1000 of ' + BEAMS.join(' ') + ' | phase');
  for (const r of rows) console.log(r);
}
console.log('DONE probe');
