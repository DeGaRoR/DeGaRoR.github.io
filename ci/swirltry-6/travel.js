// WS-899 (A0 30 Dec 21:2x): CAN THE AEROPLANE STILL FLY WITH ITS CONTROLS' REAL TRAVEL? The C172 and the Cub, each test once
// with TODAY's authority (full stick = ctl 1 = 57.3 deg) and once with REAL travel (ctl = stick x GEN_TRAVEL in radians:
// 28 / 25 / 27 deg elevator / aileron / rudder, the hand's ?travel=real). The autopilot flies the circuit at Jolene's HOME
// (its own law, untouched); the state is saved on the DOWNWIND (15 s in) and on the FINAL (3 s in), and every test starts
// from the saved state (sim.snap / unsnap, the solver's own):
//   (a) THE FLARE: from the final, power off, full back stick, wings held level: the highest angle of attack, the highest
//       pitch, the lowest speed, 6 s or the ground
//   (b) THE ROLL: from the downwind and from the final, full right aileron, the pitch stick held, the rudder 0: the peak
//       roll rate and the time to roll through 30 and 60 deg (FAR 23.157's floor: 60 deg in 5 s at 1.2 Vs, take-off
//       configuration, 4 s approach, <= 6000 lb)
//   (c) THE CROSSWIND TAKE-OFF: the rudder assist's gate harness (HOME's line-up, the hand's stick, the pedal 0) with the
//       assist at Direction 100 % - the autopilot's own ground law - stopped at the hand's travel, the wind 3, 5 and the
//       type's demonstrated figure across (C172 15 kt = 7.7 m/s, the POH; Cub about 12 kt = 6.2 m/s, a secondary source)
//   node probe.js <flyDiyDir>
'use strict';
const fs = require('fs'), path = require('path');
const FD = path.resolve(process.argv[2] || '.'), T = path.join(FD, 'tools');
const C = require(path.join(T, 'flight_core.js')), IN = require(path.join(T, 'island_node.js')), LB = require(path.join(T, '_load_build.js'));
const DT = 1 / 60, D2R = Math.PI / 180, R2D = 180 / Math.PI;
const W = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });
const HOME = W.aerodromes.find(a => a.id === 'HOME');
const CARDS = [['C172', 'builds/cessna172r_2026-11-08.json', 7.7], ['Cub', 'builds/cub_2026-09-20_corrected.json', 6.2]];
const GT = C.GEN_TRAVEL || { elevator: 28, aileron: 25, rudder: 27 };
const AUTH = { today: { de: 1, da: 1, dr: 1 }, real: { de: GT.elevator * D2R, da: GT.aileron * D2R, dr: GT.rudder * D2R } };
const f1 = v => (v == null || !Number.isFinite(v) ? '-' : v.toFixed(1));
const say = s => console.log(s);
say('travel (deg) elevator ' + GT.elevator + ' aileron ' + GT.aileron + ' rudder ' + GT.rudder + ' -> real ctl de ' + AUTH.real.de.toFixed(3) + ' da ' + AUTH.real.da.toFixed(3) + ' dr ' + AUTH.real.dr.toFixed(3));
const att = sim => {
  const [xA, yU, zR] = sim.axes(), v = sim.cgVel(), o = sim.out || {};
  const va = [v[0] - (o.windX || 0), v[1] - (o.windY || 0), v[2] - (o.windZ || 0)];
  const u = -(va[0] * xA[0] + va[1] * xA[1] + va[2] * xA[2]), w = va[0] * yU[0] + va[1] * yU[1] + va[2] * yU[2];
  return { ph: Math.atan2(-zR[1], yU[1]) * R2D, th: Math.asin(Math.max(-1, Math.min(1, -xA[1]))) * R2D, al: Math.atan2(-w, u) * R2D,
           V: Math.hypot(va[0], va[1], va[2]), vy: v[1], onG: sim.wheelsOnGround(), agl: sim.cgPos()[1] - W.terrainH(sim.cgPos()[0], sim.cgPos()[2]) };
};
for (const [nm, file, xwRef] of CARDS) {
  const def = C.buildGen(C.genMigrateSpec(LB.loadBuild(path.join(FD, file)).spec)), sh = C.machineSheet(def), Vs = sh.Vs || 15;
  const G = (def.params && def.params.gen) || {}, dg = a => (a == null ? '-' : f1(Math.abs(a) < 1.5 ? a * R2D : a));
  say('##### ' + nm + ' Vs ' + f1(Vs) + ' m/s, the stall\'s body angle clean ' + dg(G.aStall) + ' deg, landing ' + dg(G.aStallLdg) + ' deg (the shakedown\'s)');
  // the circuit, the autopilot's; `fwd` loads the aeroplane FORWARD first (A0: the flare's hard case) - every seat from the
  // front filled at the rules' occupant mass, full fuel, then ballast at the pilot's seat to the gross (real_check's own
  // 'mtowF' recipe: freightStrapSeatBill), no baggage
  const site = C.siteOf(HOME.id);
  function circuit(fwd) {
    const sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance();
    let load = 'the card\'s own';
    if (fwd) {
      const sp = def.spec, nS = Math.max(sp.seats || 0, Array.isArray(sp.occupied) ? sp.occupied.length : 0, sp.occupants || 1);
      const occKg = (C.GEN_RULES && C.GEN_RULES.occupantKg) || 80, occ = Array.isArray(sp.occupied) ? sp.occupied : null;
      const adds = [];
      for (let i = 0; i < Math.min(2, nS); i++) { const had = (occ ? occ[i] : i < (sp.occupants != null ? sp.occupants : (sp.crew || 1))) ? occKg : 0; if (occKg - had) adds.push(...C.freightStrapSeatBill(def, i, occKg - had)); }
      const m0 = def.nodes.reduce((a, n) => a + n.m, 0) + adds.reduce((a, x) => a + x[1], 0), mt = sh.mtow || sp.mtow || null;
      if (mt && mt > m0 + 0.5) adds.push(...C.freightStrapSeatBill(def, 0, mt - m0));
      if (adds.length) sim.setFreight(adds.map(a => [a[0], a[1]]));
      load = 'FORWARD: front seats ' + occKg + ' kg, full fuel, ' + (mt ? 'ballast at the pilot to ' + f1(mt) + ' kg' : 'no gross known: no ballast') + ' (' + f1(sim.totalM) + ' kg)';
    }
    if (site && site.stand) C.placeAtStand(sim, HOME, site.stand); else C.placeAtAerodrome(sim, HOME);
    C.seatOnGround(sim, (x, z) => W.terrainH(x, z), def.refs);
    let shk = null;
    const ap = C.makePilot(sim, def, W, { style: 'normal', shakedown: () => shk || (shk = C.genShakedown(def, { corners: false })) });
    ap.setRoute(HOME, HOME); ap.departFrom(HOME, HOME, site);
    const S = {}; let phT = 0, last = null;
    for (let s = 0; s < 900 * 60 && !(S.fin); s++) {
      ap.update(DT); sim.step(DT);
      const ph = ap.phase; if (ph !== last) { phT = 0; last = ph; } else phT += DT;
      if (ph === 'DOWNWIND' && !S.dw && phT >= 15) S.dw = { s: sim.snap(), c: Object.assign({}, sim.ctl), a: att(sim) };
      if (ph === 'FINAL' && !S.fin && phT >= 3) S.fin = { s: sim.snap(), c: Object.assign({}, sim.ctl), a: att(sim) };
    }
    say('  circuit, load ' + load);
    for (const k of ['dw', 'fin']) say('    saved ' + k + ': ' + (S[k] && S[k].s ? 'V ' + f1(S[k].a.V) + ' m/s (' + f1(S[k].a.V / Vs) + ' Vs), agl ' + f1(S[k].a.agl) + ' m, bank ' + f1(S[k].a.ph) + ', flap ' + f1(S[k].c.flap) + ', de ' + f1(S[k].c.de * 57.3) + ' deg' : 'NONE (phase ' + ap.phase + ')'));
    return { sim, S };
  }
  const CIRC = [circuit(false), circuit(true)];
  for (const [an, K] of Object.entries(AUTH)) {
   for (let ci = 0; ci < CIRC.length; ci++) {
    const { sim, S } = CIRC[ci], tag = ci ? ' FWD CG' : '';
    const from = k => { if (!S[k] || !S[k].s || !sim.unsnap(S[k].s)) return false; Object.assign(sim.ctl, S[k].c); return true; };
    // (a) the flare
    if (from('fin')) {
      let alM = -99, thM = -99, vM = 1e9, t = 0, why = '6 s';
      for (; t < 6; t += DT) {
        const A = att(sim); sim.ctl.thr = 0; sim.ctl.de = K.de; sim.ctl.da = Math.max(-K.da, Math.min(K.da, -0.05 * A.ph)); sim.ctl.dr = 0;
        sim.step(DT); const B = att(sim);
        alM = Math.max(alM, B.al); thM = Math.max(thM, B.th); vM = Math.min(vM, B.V);
        if (B.onG > 0) { why = 'the ground at ' + f1(t) + ' s'; break; }
      }
      say('  (a) ' + nm + tag + ' ' + an.padEnd(5) + ' FLARE full back stick, power off: alpha max ' + f1(alM) + ' deg, pitch max ' + f1(thM) + ' deg, speed min ' + f1(vM) + ' m/s (' + f1(vM / Vs) + ' Vs), until ' + why);
    } else say('  (a) ' + nm + ' ' + an + ' FLARE: no final saved');
    // (b) the roll (the card's own load only)
    if (!ci) for (const k of ['dw', 'fin']) {
      if (!from(k)) { say('  (b) ' + nm + ' ' + an + ' ROLL from ' + k + ': none saved'); continue; }
      const de0 = sim.ctl.de, p0 = att(sim).ph; let pPk = 0, t30 = null, t60 = null, prev = p0, t = 0;
      for (; t < 5; t += DT) {
        sim.ctl.da = K.da; sim.ctl.dr = 0; sim.ctl.de = de0;
        sim.step(DT); const A = att(sim);
        let d = A.ph - prev; d = ((d + 540) % 360) - 180; prev = A.ph; pPk = Math.max(pPk, Math.abs(d) / DT);
        let tot = A.ph - p0; tot = Math.abs(((tot + 540) % 360) - 180);
        if (t30 === null && tot >= 30) t30 = t; if (t60 === null && tot >= 60) { t60 = t; break; }
      }
      say('  (b) ' + nm + ' ' + an.padEnd(5) + ' ROLL from ' + (k === 'dw' ? 'the downwind' : 'the final   ') + ' (' + f1(S[k].a.V / Vs) + ' Vs): peak ' + f1(pPk) + ' deg/s, 30 deg in ' + f1(t30) + ' s, 60 deg in ' + f1(t60) + ' s');
    }
   }
    // (c) the crosswind take-off
    const p0 = (() => { const s2 = C.makeSim(def, W); s2.reset(0); if (s2.stance) s2.stance(); if (site && site.stand) C.placeAtStand(s2, HOME, site.stand); else C.placeAtAerodrome(s2, HOME);
      C.seatOnGround(s2, (x, z) => W.terrainH(x, z), def.refs); const a2 = C.makePilot(s2, def, W, {}); a2.setRoute(HOME, HOME); a2.departFrom(HOME, HOME, site); return a2.lineupPose(); })();
    const trike = (def.params.ap && def.params.ap.rolloutMode === 'trike') || (def.params.twSteer || 0.5) < 0;
    for (const xw of [3, 5, xwRef]) {
      const s3 = C.makeSim(def, W); s3.reset(0); if (s3.stance) s3.stance(); C.placeAtLineup(s3, HOME, p0, W, def.refs);
      const xA0 = s3.axes()[0], cg0 = s3.cgPos(), WH = C.flightWhere(W, cg0[0], cg0[2]), h0 = WH && WH.aero ? WH.aero.hdg || 0 : Math.atan2(-xA0[2], -xA0[0]);
      const sg = Math.cos(h0) * -xA0[0] + Math.sin(h0) * -xA0[2] >= 0 ? 1 : -1, ux = sg * Math.cos(h0), uz = sg * Math.sin(h0);
      W.setWeather({ wind: { base: [-xw * uz, 0, xw * ux], gust: 0, refH: 10 } });
      const RA = C.makeRudderAssist(s3, def, W), c = s3.ctl;
      c.de = 0; c.da = 0; c.dr = 0; c.thr = 0; c.brake = 1; for (let i = 0; i < 120; i++) s3.step(DT); c.brake = 0;
      let worst = 0, hW = 0, lift = null, air = 0, t = 0, drMax = 0;
      for (let s = 0; s < 60 * 60; s++) {
        t = s * DT; const v = s3.cgVel(), V = Math.hypot(v[0], v[2]);
        c.thr = Math.min(1, t / 2); c.de = K.de * (V > 1.15 * Vs ? 0.25 : (!trike && V > 0.4 * Vs ? -0.15 : 0)); c.da = 0; c.dr = 0; c.brakeD = 0;
        const fV = Math.max(0, Math.min(1, (V - 4) / 6)), lim = 1 + (K.dr - 1) * fV;   // (input.js travelLim: the rudder's stop fades in from 4 to 10 m/s)
        RA.step(DT, c, 0, 'dir', 1, lim); drMax = Math.max(drMax, Math.abs(c.dr) / lim * K.dr);
        s3.step(DT);
        const cg = s3.cgPos(), xA = s3.axes()[0], off = -(cg[0] - cg0[0]) * uz + (cg[2] - cg0[2]) * ux;
        const hd = Math.atan2(-xA[2] * ux - -xA[0] * uz, -xA[0] * ux + -xA[2] * uz) * R2D;
        if (lift === null) { worst = Math.max(worst, Math.abs(off)); hW = Math.max(hW, Math.abs(hd)); }
        if (s3.wheelsOnGround() === 0) { air += DT; if (air > 1 && lift === null) lift = t - 1; } else air = 0;
        if (lift !== null && t > lift + 2) break;
        if (Math.abs(hd) > 120) break;
      }
      say('  (c) ' + nm + ' ' + an.padEnd(5) + ' CROSSWIND ' + f1(xw) + ' m/s (' + f1(xw / 0.5144) + ' kt): worst ' + f1(worst) + ' m off the line, heading ' + f1(hW) + ' deg, the rudder at most ' + (drMax / K.dr * 100).toFixed(0) + ' % of its travel, lift-off ' + (lift == null ? 'NONE' : 't ' + f1(lift) + ' s'));
    }
  }
}
say('DONE probe');
