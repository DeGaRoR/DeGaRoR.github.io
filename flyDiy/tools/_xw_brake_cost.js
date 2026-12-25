// _xw_brake_cost.js (Pilot, 25 Dec; A0's look at HOP-BRAKE): the user's Cub flown HOME > a short strip with 10 kt (5.14 m/s)
// straight across it, from each side; per flight the landing report (the stop, the strip left), the time on the ground with
// a main up and the brake then, and the peak cross. Run it on two trees (with and without HOP-BRAKE) and compare stopS.
//   node tools/_xw_brake_cost.js [strip,strip...]        (default nv_strip,tw_ski; needs tools/flight_core.js built)
'use strict';
const fs = require('fs'), path = require('path');
const C = require('./flight_core.js'), IN = require('./island_node.js'), TR = require('./_tour_lib.js'), PT = require('./pilot_trace.js');
const strips = (process.argv[2] || 'nv_strip,tw_ski').split(',');
for (const sid of strips) for (const side of [1, -1]) {
  const TW = TR.tourWorld(C, IN, fs), W = TW.W, a = W.aerodromes.find(q => q.id === sid);
  if (!a) { console.log(JSON.stringify({ strip: sid, err: 'no strip' })); continue; }
  const h = a.hdg, ws = 5.14, wv = [-Math.sin(h) * ws * side, Math.cos(h) * ws * side];
  W.setWind({ base: [wv[0], 0, wv[1]], gust: 0 });
  const def = TR.defOf(C, PT, TR.BUILDS.cub.key);
  const M = { oneMainS: 0, brakeOneMain: 0, peakCross: 0 };
  let simRef = null;
  const origMake = C.makeSim;
  C.makeSim = (d, w) => { const s = origMake(d, w); simRef = s; const st = s.step; const dt = 1 / 60;
    s.step = (t) => { st(t); const ap = s.__ap; if (!ap || (ap.phase !== 'ROLLOUT' && ap.phase !== 'FLARE')) return;
      const WC = s.wheelContacts ? s.wheelContacts() : null; const onG = s.wheelsOnGround();
      const cg = s.cgPos(), ux = Math.cos(h), uz = Math.sin(h), cr = -(cg[0] - a.x) * uz + (cg[2] - a.z) * ux;
      if (onG > 0) M.peakCross = Math.max(M.peakCross, Math.abs(cr));
      if (WC && WC.mains.length >= 2 && onG > 0 && !WC.mains.every(Boolean)) { M.oneMainS += t || dt; M.brakeOneMain = Math.max(M.brakeOneMain, s.ctl.brake || 0); } };
    return s; };
  const origPilot = C.makePilot;
  C.makePilot = (s, d, w, o) => { const ap = origPilot(s, d, w, o); s.__ap = ap; return ap; };
  let R, err = null;
  try { R = TR.flyTour(C, W, def, ['HOME', sid], { roundOK: sid, tMax: 2800 }); } catch (e) { err = String(e && e.stack || e).slice(0, 300); }
  C.makeSim = origMake; C.makePilot = origPilot;
  const L = R && R.legs[R.legs.length - 1], ld = L && L.arr && L.arr.landing;
  console.log(JSON.stringify({ strip: sid, len: a.len, wid: a.wid, side, err, ok: L ? L.ok : null, outcome: L ? L.outcome : null, faults: L ? L.faults.map(f => f.k + ': ' + f.note) : null,
    stopS: L && L.arr ? L.arr.stopS : null, landing: ld || null, oneMainS: +M.oneMainS.toFixed(2), brakeOneMain: +M.brakeOneMain.toFixed(2), peakCross: +M.peakCross.toFixed(2) }));
}
