// SKISARDENT skis_packed landing, traced: phase, s along mt_strip, height over ground, V, sink, throttle - 1 Hz from FINAL, 10 Hz on the ground
'use strict';
const fs = require('fs'), path = require('path');
const T = process.env.TOOLS || __dirname;
const PT = require(path.join(T, 'pilot_trace.js')); PT.loadPanel();
const C = require(path.join(T, 'flight_core.js')); const IN = require(path.join(T, 'island_node.js')); const TR = require(path.join(T, '_tour_lib.js'));
const W = TR.tourWorld(C, IN, fs).W, A = id => W.aerodromes.find(q => q.id === id);
const STRIP = A('mt_strip'), HOME = A('HOME');
const code = +(process.argv[2] || 8);
const surf0 = W.surface.bind(W);
const along = (x, z) => (x - STRIP.x) * Math.cos(STRIP.hdg) + (z - STRIP.z) * Math.sin(STRIP.hdg);
const across = (x, z) => -(x - STRIP.x) * Math.sin(STRIP.hdg) + (z - STRIP.z) * Math.cos(STRIP.hdg);
const onStrip = (x, z) => Math.abs(along(x, z)) <= STRIP.len / 2 + 10 && Math.abs(across(x, z)) <= (STRIP.wid || 12) / 2 + 3;
W.surface = (x, z) => { const r = surf0(x, z); if (!(Math.hypot(x - STRIP.x, z - STRIP.z) < 600 && W.terrainH(x, z) > 960)) return r; return r >= 8 && !onStrip(x, z) ? r : code; };
const def = TR.defOf(C, PT, path.join(T, 'fixtures', 'test_copies', 'pc6_skis.json'));
const H = TR.gameHost(C, W, def, HOME, STRIP, { profile: 'expert', lineup: false });
const sim = H.sim; H.queueCmd({ cmd: 'start' });
console.log('STRIP', JSON.stringify({ len: STRIP.len, wid: STRIP.wid, hdg: STRIP.hdg, landHdg: STRIP.landHdg, elev: STRIP.elev, endsG: [-STRIP.len / 2, STRIP.len / 2].map(s => W.terrainH(STRIP.x + Math.cos(STRIP.hdg) * s, STRIP.z + Math.sin(STRIP.hdg) * s).toFixed(1)) }));
let t = 0, lastSay = 0, ph0 = null, fin = false;
for (let k = 0; k < 1500 * 60; k++) {
  H.step(); t += 1 / 60;
  const ap = H.ap, ph = ap.phase, vs = ap.report.verdicts;
  while (lastSay < vs.length) { const v = vs[lastSay++]; if (fin) console.log('SAY', t.toFixed(1), v.code, (v.note || '').slice(0, 160)); }
  if (ph === 'FINAL' || ph === 'FLARE' || ph === 'ROLLOUT' || ph === 'STOPPED' || ph === 'GOAROUND') fin = true;
  if (ph !== ph0) { console.log('PH', t.toFixed(1), ph0, '->', ph); ph0 = ph; }
  const cg = sim.cgPos(), v = sim.cgVel(), Vg = Math.hypot(v[0], v[2]);
  const hag = cg[1] - W.terrainH(cg[0], cg[2]);
  const every = fin ? (hag < 20 ? 6 : 60) : 0;
  if (every && k % every === 0) console.log('T', t.toFixed(1), ph, 's', along(cg[0], cg[2]).toFixed(1), 'c', across(cg[0], cg[2]).toFixed(1), 'h', hag.toFixed(1), 'V', Vg.toFixed(1), 'vy', v[1].toFixed(2), 'thr', (sim.ctl.throttle != null ? sim.ctl.throttle : NaN).toFixed(2), 'de', (sim.ctl.de || 0).toFixed(2), 'ski', sim.out.ski);
  const D = sim.damage ? sim.damage() : null;
  if (D && D.over) { console.log('OVER', t.toFixed(1), D.reason); break; }
  if (ph === 'STOPPED' && t > 30) { console.log('STOPPED at s', along(cg[0], cg[2]).toFixed(1)); break; }
}
