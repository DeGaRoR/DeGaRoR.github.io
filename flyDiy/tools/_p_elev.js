// PROBE: the elevator's answer in free flight. Held level 3 s by hand, then the elevator frozen at a step: the pitch 1 s and 2 s on
'use strict';
const fs = require('fs'), path = require('path');
{ const T = __dirname, src = fs.readFileSync(path.join(__dirname, 'arch_fly.js'), 'utf8');
  eval(src.slice(src.indexOf('function loadPanel()'), src.indexOf('loadPanel();')).replace(/__dirname/g, JSON.stringify(__dirname)).replace('function loadPanel()', 'global.loadPanel = function ()')); global.loadPanel(); }
const DS = require('./_cage_design.js'), C = require('./flight_core.js'), IN = require('./island_node.js'), LB = require('./_load_build.js');
const W = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(__dirname, 'fixtures', 'island_jolene.json'), 'utf8') });
const H = W.aerodromes.find(a => a.id === 'HOME');
const defOf = key => { const A = DS.ARCHETYPES.find(x => x.key === key), s0 = DS.designBake(A.sel, A.over); return C.buildGen(C.genMigrateSpec(LB.gameSpecFull({ v: s0.v, birth: 1, spec: s0 }).spec)); };
const cl = (x, m) => Math.max(-m, Math.min(m, x));
function airborne(def, h, V) {
  const sim = C.makeSim(def, W); sim.reset(0); C.placeAtLineup(sim, H, { x: H.x, z: H.z, hdg: H.hdg }, W, def.refs); for (let i = 0; i < 60; i++) sim.step(1 / 60);
  const P = Float64Array.from(sim.p), cg = sim.cgPos(), y = W.terrainH(H.x, H.z) + h; sim.reset(0); const fx = Math.cos(H.hdg), fz = Math.sin(H.hdg);
  for (let i = 0; i < sim.n; i++) { sim.p[i*3] = P[i*3] - cg[0] + H.x; sim.p[i*3+1] = P[i*3+1] - cg[1] + y; sim.p[i*3+2] = P[i*3+2] - cg[2] + H.z; sim.v[i*3] = fx * V; sim.v[i*3+1] = 0; sim.v[i*3+2] = fz * V; }
  for (let i = 0; i < sim.eng.length; i++) sim.setEngine(i, { key: 'off' }); return sim; }
const st = sim => { const x = sim.axes()[0], z = sim.axes()[2], v = sim.cgVel(); const p = Math.asin(cl(-x[1], 1)) * 57.3, g = Math.atan2(v[1], Math.hypot(v[0], v[2])) * 57.3; return { p, g, a: p - g, V: Math.hypot(...v), b: -Math.asin(cl(z[1], 1)) * 57.3 }; };
for (const key of (process.argv[2] || 'ls4,motorglider').split(',')) {
  const def = defOf(key);
  for (const V of [26, 32, 40]) {
    console.log('== ' + key + ' at ' + V + ' m/s: the elevator step -> pitch / alpha / speed at 0.5, 1, 2 s');
    for (const de of [-0.5, -0.2, 0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 1]) {
      const sim = airborne(def, 500, V); let p0 = null, out = [], d0 = 0;
      for (let fr = 0; fr < 60 * 5; fr++) {
        const s = st(sim), q = p0 == null ? 0 : (s.p - p0) * 60; p0 = s.p;
        sim.ctl.da = cl(-0.03 * s.b, 0.5); sim.ctl.dr = 0; sim.ctl.thr = 0;
        if (fr < 180) { sim.ctl.de = cl(0.03 * (0 - s.p) - 0.015 * q + 0.1, 0.5); d0 = sim.ctl.de; } else sim.ctl.de = de;
        sim.step(1 / 60);
        if (fr === 179 || fr === 209 || fr === 239 || fr === 299) { const e = st(sim); out.push(e.p.toFixed(1) + '/' + e.a.toFixed(1) + '/' + e.V.toFixed(0)); }
      }
      console.log('  de ' + de.toFixed(1).padStart(4) + '  (held at ' + d0.toFixed(2) + ')  ' + out.join('   '));
    }
  }
}
