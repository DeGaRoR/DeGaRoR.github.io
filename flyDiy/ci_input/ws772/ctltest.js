// WS-772 CONTROL TEST (read-only, core only, no page): ws772-5 showed the page's autopilot, in ROLL at the water start, ramping
// flap 0 -> 0.1 over 0.5 s (0.2 /s) and the elevator 0 -> 0.38 (0.88 /s), and setting ctl.fuel = 3, ctl.trim = 0 - and the
// first sponson tie breaking at 0.226 s. Which of them breaks be103 when the core alone flies the water start?
// Each run: buildGen of the joined card, makeSim on a world with no wind, placeAtAerodrome on the sea lane, idle, 300 steps.
// Usage: node ctltest.js <flyDiy dir> [card ...]
'use strict';
const path = require('path');
const FD = path.resolve(process.argv[2] || '.'), CARDS = process.argv.slice(3).length ? process.argv.slice(3) : ['builds/boatlab/be103.json', 'builds/boatlab/fourBare.json'];
const C = require(path.join(FD, 'tools/flight_core.js')), LB = require(path.join(FD, 'tools/_load_build.js'));
const r3 = v => v == null ? null : Math.round(v * 1000) / 1000;
const RUNS = {
  base:      () => {},
  ap:        (c, t) => { c.flap = Math.min(1, 0.2 * t); c.de = 0.88 * t; c.fuel = 3; c.trim = 0; },
  flapRamp:  (c, t) => { c.flap = Math.min(1, 0.2 * t); },
  deRamp:    (c, t) => { c.de = 0.88 * t; },
  fuelTrim:  (c, t) => { c.fuel = 3; c.trim = 0; },
  flap05:    (c, t) => { c.flap = 0.05; },
  flap10:    (c, t) => { c.flap = 0.1; },
  flapFull:  (c, t) => { c.flap = 1; },
};
(async () => {
  for (const file of CARDS) {
    let got = LB.loadBuild(file); if (got && typeof got.then === 'function') got = await got;
    const def0 = C.buildGen(C.genMigrateSpec(JSON.parse(JSON.stringify(got.spec))));
    const tag = bi => def0.nodes[def0.beams[bi].a].tag + '-' + def0.nodes[def0.beams[bi].b].tag;
    const W = C.makeWorld(); if (W.setWind) W.setWind(null);
    const wet = a => a && (typeof C.stripSurface === 'function' ? C.stripSurface(a).cls === 'water' : a.kind === 'water');
    const sea = (W.aerodromes || []).find(wet) || { hdg: Math.PI / 2, spawn: [0, 1285], elev: 0 };
    console.log(file + ' flaps: ' + JSON.stringify((def0.params && def0.params.flap) || (def0.refs && def0.refs.flap) || null).slice(0, 200));
    for (const [name, ctlAt] of Object.entries(RUNS)) {
      const d = Object.assign({}, def0, { params: Object.assign({}, def0.params, { damage: true }) });
      const sim = C.makeSim(d, W); sim.reset(0); C.placeAtAerodrome(sim, sea); sim.ctl.thr = 0;
      let first = null;
      for (let f = 0; f < 300; f++) { ctlAt(sim.ctl, f / 60); sim.step(1 / 60); const D = sim.damage(); if (D && D.breaks > 0 && first == null) first = (f + 1) / 60; }
      const D = sim.damage() || {};
      console.log('  ' + name.padEnd(9) + ' yields ' + String(D.yields || 0).padStart(4) + ' breaks ' + (D.breaks || 0) + (first != null ? ' first @' + r3(first) + ' ' + D.firstBreak.beam + ':' + tag(D.firstBreak.beam) + ':' + D.firstBreak.how : '') + '  cg ' + r3(sim.cgPos()[1]));
    }
  }
  process.exit(0);
})();
