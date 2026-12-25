#!/usr/bin/env node
// W26 SCRATCH (A0): A FIRM WATER TOUCHDOWN with the game's float certificate, under the reference the environment picks
// (W26_OLD=1 = the bed). The analytic world's SEA lane (the certificate's own), the build placed on it, lifted so its lowest
// node is 0.08 m over the water, given the touchdown speed along its nose and the sink straight down, idle, controls
// neutral, 4 s. Two flights a case: damage ON (breaks, yields) and the PROBE (nothing yields; every member's peak force
// against the cap it is judged by - the worst utilisation and its member).
//   node tools/w26/landing.js [--builds cubf,pa18f,twinf] [--sinks 1.2,1.6]
'use strict';
const path = require('path');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] != null ? argv[i + 1] : d; };
const T = path.join(__dirname, '..'); process.chdir(T);
const C = require(path.join(T, 'flight_core.js'));
const PT = require(path.join(T, 'pilot_trace.js')), TR = require(path.join(T, '_tour_lib.js'));
const FILES = { cubf: 'builds/client_cub_floats_2026-11-13.json', pa18f: 'builds/pa18_floats_2026-10-23.json', twinf: 'builds/candidates/Twin_busher_floats_4b.json', works: 'bugReports/cessnaFloatsWOrks.json' };
const LAW = process.env.W26_OLD === '1' ? 'old' : 'new';
for (const key of opt('builds', 'cubf,pa18f,twinf').split(',')) {
  const def0 = TR.defOf(C, PT, path.join(T, '..', FILES[key]));
  def0.cert = null; const Cc = C.genCertAttach(def0, { world: C.makeWorld() });
  const ap = (def0.params && def0.params.ap) || {};
  const V = +opt('V', 0) || ap.VTd || (ap.VAppr ? 0.9 * ap.VAppr : 0) || 20;
  for (const sink of opt('sinks', '1.2,1.6').split(',').map(Number)) {
    const res = {};
    for (const mode of ['dmg', 'probe']) {
      const def = Object.assign({}, def0, { cert: Cc, params: Object.assign({}, def0.params, { damage: true, damageProbe: mode === 'probe' }) });
      const W = C.makeWorld(), sea = W.aerodromes.find(a => a.id === 'SEA');
      const sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance();
      if (!sim.cert || !sim.cert()) sim.certStamp && sim.certStamp(Cc);
      C.placeAtAerodrome(sim, sea);
      let ymin = Infinity; for (let i = 0; i < sim.n; i++) ymin = Math.min(ymin, sim.p[3 * i + 1]);
      const lv = W.waterH(sim.p[0], sim.p[2]), dy = (Number.isFinite(lv) ? lv : 0) + 0.08 - ymin;
      const xA = sim.axes()[0];
      for (let i = 0; i < sim.n; i++) { sim.p[3 * i + 1] += dy; sim.v[3 * i] = -xA[0] * V; sim.v[3 * i + 1] = -sink; sim.v[3 * i + 2] = -xA[2] * V; }
      sim.ctl.thr = 0; sim.ctl.de = 0; sim.ctl.da = 0; sim.ctl.dr = 0;
      let touch = null;
      for (let s = 0; s < 240; s++) { sim.step(1 / 60);
        if (!touch && sim.hydro && sim.hydro.floats.some(f => (+f.wet || 0) > 0.01)) { let vy = 0, M = 0; for (let i = 0; i < sim.n; i++) { vy += sim.v[3 * i + 1] * sim.m[i]; M += sim.m[i]; } touch = { t: +((s + 1) / 60).toFixed(2), vy: +(vy / M).toFixed(2) }; } }
      if (mode === 'dmg') { const D = sim.damage(); res.dmg = { cert: !!(sim.cert && sim.cert()), certNb: sim.cert && sim.cert() ? sim.cert().nb : null, breaks: D.breaks, yields: D.yields, first: D.firstBreak ? JSON.stringify(D.firstBreak).slice(0, 120) : null, touch }; }
      else { const P = sim.damagePeak(), K = sim.damageCaps(); let w = 0, wi = -1, wk = '';
        for (let b = 0; b < P.t.length; b++) { const ut = P.t[b], uc = P.c[b]; /* PEAK holds the force over the cap already */ const u = Math.max(ut, uc); if (u > w) { w = u; wi = b; wk = ut >= uc ? 'tension' : 'compression'; } }
        res.probe = { worst: +w.toFixed(3), member: wi, kind: wk, touch }; }
    }
    console.log('LAND', LAW, key.padEnd(6), 'V ' + V.toFixed(1) + ' m/s sink ' + sink + ' | touch ' + JSON.stringify(res.dmg.touch) + ' | cert stamped ' + res.dmg.cert + ' (nb ' + res.dmg.certNb + ') | damage ON: breaks ' + res.dmg.breaks + ', yields ' + res.dmg.yields + (res.dmg.first ? ' first ' + res.dmg.first : '') + ' | probe: worst member ' + res.probe.member + ' at ' + res.probe.worst + ' of its cap (' + res.probe.kind + ')');
  }
}
