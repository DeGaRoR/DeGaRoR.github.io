// Pilot probe (not a gate, never landed): UNIFY's STRIP leg HOME > tw_ski, the archetype cub + the user's Cub (expert),
// printing the arrival's whole plan record (technique, the uphill energy plan `up`), the departure's way/taxi and the
// mass at the approach. Usage: node tools/_p_unify.js   (run once per flight_core.js)
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), T = __dirname;
const PT = require(path.join(T, 'pilot_trace.js')); PT.loadPanel();
const C = require(path.join(T, 'flight_core.js'));
const IN = require(path.join(T, 'island_node.js'));
const TR = require(path.join(T, '_tour_lib.js'));
const SH = require(path.join(ROOT, 'src', 'viewer', 'sim_host.js'));
let HOST = null; const mk0 = SH.makeSimHost;
SH.makeSimHost = function () { const H = mk0.apply(this, arguments); HOST = H; return H; };
const W = TR.tourWorld(C, IN, fs).W;
const CUB = path.join(ROOT, 'builds', 'cub_2026-09-20_corrected.json');
for (const [what, file] of [['archetype cub', 'cub'], ['user Cub', CUB]]) {
  const def = TR.defOf(C, PT, file); let dep = null;
  const t0 = Date.now();
  TR.flyTour(C, W, def, ['HOME', 'tw_ski'], { game: { profile: undefined, lineup: true }, roundOK: 'nv_strip', tMax: 1800,
    tick: null, log: L => {
      const ap = HOST && HOST.ap, Rp = ap && ap.report, A = Rp && Rp.appr, s = HOST && HOST.sim;
      let m = null; try { m = s && (s.mass || (s.state && s.state.mass) || (s.massNow && s.massNow())); } catch (e) {}
      console.log(what + ' ' + L.from + '>' + L.to + ' on ' + L.landedOn + ' ok ' + L.ok + ' mass ' + (m && m.toFixed ? m.toFixed(2) : m)
        + ' backCut ' + (ap && ap.backCut) + ' dirWhy ' + JSON.stringify(ap && (ap.dirWhy || ap.toWhy) || null));
      console.log('  appr ' + JSON.stringify(A || null));
      console.log('  phases ' + (Rp && Rp.phases ? Rp.phases.map(p => p.k || p.phase || p).join('>') : '-'));
    } });
  console.log('  (' + ((Date.now() - t0) / 1000).toFixed(0) + ' s wall)');
}
