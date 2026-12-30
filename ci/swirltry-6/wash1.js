// WASH-PAIR (A0 30 Dec 21:5x, WS-899): DO COUNTER-ROTATING PROPELLERS CANCEL, AND IS A WING TWIN'S FIN OUT OF THE WASH? The
// same hands-off harness as pullprobe-1 (Jolene's HOME line-up, settled on the brakes 2 s, the throttle to full over 2 s,
// calm, pedal 0, a taildragger's stick forward from 0.4 Vs; a tricycle's stick 0 and +0.25 from 1.2 Vs to lift off), to
// lift-off (no wheel down 0.5 s) or 45 s or a loop past 120 deg, under the swirl AS IS and under FLYDIY_SWIRL=new (read at
// each makeSim). The garage has no coaxial contra-rotating single; the counter-rotating pair it builds is the push-pull
// (GEN_ENG_LAYOUTS pushPull, the rear hand the front's mirror) - its fins on twin booms out of the wake by the design
// tile's rule - so it is flown as built AND with the rear disc forced to the front's hand (def.params.engines[1].sense):
// the difference is what the counter-rotation cancels. The single's mirror (the C172, sense -1) must loop the other way,
// by as much: the sign check
//   node probe.js <flyDiyDir>
'use strict';
const fs = require('fs'), path = require('path');
const FD = path.resolve(process.argv[2] || '.'), T = path.join(FD, 'tools');
const C = require(path.join(T, 'flight_core.js')), IN = require(path.join(T, 'island_node.js')), LB = require(path.join(T, '_load_build.js'));
const DT = 1 / 60;
const JW = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });
const defOf = (f, ed) => { const d = C.buildGen(C.genMigrateSpec(LB.loadBuild(path.join(FD, f)).spec)); if (ed) ed(d); return d; };
const SKY = 'tools/fixtures/test_copies/build_v10_engcfg_pushpull_2026-10-22.json';
const CARDS = [
  ['Twin Otter (user card, both hands +1)', 'builds/player/twin_otter_v2_2026-12-24.json', null],
  ['Skymaster push-pull, counter-rotating as built', SKY, null],
  ['Skymaster push-pull, rear forced to the front hand', SKY, d => { const E = d.params.engines; if (E && E[1]) E[1].sense = (E[0].sense === -1 ? -1 : 1); }],
  ['C172 as built (hand +1)', 'builds/cessna172r_2026-11-08.json', null],
  ['C172 mirrored (hand -1)', 'builds/cessna172r_2026-11-08.json', d => { const E = d.params.engines; if (E && E[0]) E[0].sense = -1; }],
];
const f0 = (v, n = 0) => (v == null || !Number.isFinite(v) ? '-' : v.toFixed(n));
const A = JW.aerodromes.find(a => a.id === 'HOME'), site = C.siteOf(A.id);
const SUM = [];
for (const [nm, file, ed] of CARDS) {
  for (const sw of ['live', 'new']) {
    if (sw === 'new') process.env.FLYDIY_SWIRL = 'new'; else delete process.env.FLYDIY_SWIRL;
    const def = defOf(file, ed), sh = C.machineSheet(def), Vs = sh.Vs || 15;
    const trike = (def.params.ap && def.params.ap.rolloutMode === 'trike') || (def.params.twSteer || 0.5) < 0;
    const senses = (def.params.engines || []).map(e => (e && e.sense === -1) ? -1 : 1).join(' ');
    const s0 = C.makeSim(def, JW); s0.reset(0); if (s0.stance) s0.stance();
    if (site && site.stand) C.placeAtStand(s0, A, site.stand); else C.placeAtAerodrome(s0, A);
    C.seatOnGround(s0, (x, z) => JW.terrainH(x, z), def.refs);
    const ap = C.makePilot(s0, def, JW, {}); ap.setRoute(A, A); ap.departFrom(A, A, site); const ps = ap.lineupPose();
    const sim = C.makeSim(def, JW); sim.reset(0); if (sim.stance) sim.stance(); C.placeAtLineup(sim, A, ps, JW, def.refs);
    if (JW.setWeather) JW.setWeather({ wind: { base: [0, 0, 0], gust: 0, refH: 10 } });
    const c = sim.ctl; c.de = 0; c.da = 0; c.dr = 0; c.thr = 0; c.brake = 1; c.brakeD = 0;
    for (let i = 0; i < 120; i++) sim.step(DT);
    c.brake = 0;
    const xA0 = sim.axes()[0], h0 = Math.atan2(-xA0[2], -xA0[0]), p0 = sim.cgPos(), ux = -xA0[0], uz = -xA0[2], ul = Math.hypot(ux, uz);
    const hdOf = () => { const xA = sim.axes()[0]; let d = Math.atan2(-xA[2], -xA[0]) - h0; d = Math.atan2(Math.sin(d), Math.cos(d)); return -d * 57.29578; };
    const latOf = () => { const p = sim.cgPos(); return ((p[0] - p0[0]) * uz - (p[2] - p0[2]) * ux) / ul; };
    console.log('=== ' + nm + ' | swirl ' + sw + ' | hands ' + senses + ' | Vs ' + f0(Vs, 1) + ' | ' + (trike ? 'tricycle' : 'taildragger') + '   t | V | hdg deg (+ left) | yaw deg/s | lateral m' + (sw === 'new' ? ' | fin yaw N m' : ''));
    let t = 0, hd0 = 0, maxR = 0, air = 0, end = '';
    for (let s = 1; s <= 45 * 60; s++) {
      t = s * DT;
      const v = sim.cgVel(), V = Math.hypot(v[0], v[2]);
      c.thr = Math.min(1, t / 2); c.dr = 0;
      c.de = trike ? (V > 1.2 * Vs ? 0.25 : 0) : (V > 0.4 * Vs ? -0.15 : 0);
      sim.step(DT);
      air = sim.wheelsOnGround() === 0 ? air + DT : 0;
      if (s % 30 === 0) {
        const hd = hdOf(), rate = (((hd - hd0 + 540) % 360) - 180) / 0.5; hd0 = hd; maxR = Math.max(maxR, Math.abs(rate));
        console.log('  ' + f0(t, 1).padStart(4) + ' | ' + f0(V, 1).padStart(5) + ' | ' + f0(hd, 1).padStart(6) + ' | ' + f0(rate, 1).padStart(6) + ' | ' + f0(latOf(), 1) + (sim.out.finYaw != null ? ' | ' + f0(sim.out.finYaw) : ''));
        if (Math.abs(hd) > 120) { end = 'GROUND LOOP'; break; }
      }
      if (air >= 0.5) { end = 'lift-off'; break; }
    }
    const v = sim.cgVel(), line = nm + ' | swirl ' + sw + ': ' + (end || '45 s') + ' at ' + f0(t, 1) + ' s, ' + f0(Math.hypot(v[0], v[2]), 1) + ' m/s, heading ' + f0(hdOf(), 1) + ' deg, peak yaw rate ' + f0(maxR, 1) + ' deg/s, lateral ' + f0(latOf(), 1) + ' m';
    console.log('  END ' + line); SUM.push(line);
  }
}
delete process.env.FLYDIY_SWIRL;
console.log('##### SUMMARY'); for (const l of SUM) console.log('  ' + l);
console.log('DONE probe');
