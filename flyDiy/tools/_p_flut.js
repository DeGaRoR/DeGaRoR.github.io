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
// FREE FLIGHT, NO LINE: a steady glide at a held speed; every second the fin top's side-to-side swing (the cabin's frame, peak to peak) and the tail's load against its limit
for (const key of (process.argv[2] || 'ls4').split(',')) { const d0 = defOf(key), sh = C.machineSheet(d0); if (process.env.CERT === '1') d0.cert = C.genCertify(d0, { world: null });
  const N = d0.nodes.map(q => q.p), xMax = Math.max(...N.map(q => q[0])), core = [], top = [], bm = [];
  const fin = N.map((q, i) => [i, q]).filter(([i, q]) => q[0] > xMax - 1.2 && Math.abs(q[2]) < 0.25), yT = Math.max(...fin.map(([i, q]) => q[1])); fin.forEach(([i, q]) => { if (q[1] > yT - 0.3) top.push(i); else if (q[1] < yT - 0.8) bm.push(i); });
  N.forEach((q, i) => { if (q[0] < 2.5 && Math.abs(q[2]) < 0.8) core.push(i); });
  console.log('== ' + key + ' Vs ' + sh.Vs.toFixed(1) + ' Vcruise ' + sh.Vcruise + ' mass ' + '; fin top nodes ' + top.length + ', boom end ' + bm.length + ', cert ' + !!d0.cert);
  for (const V of (process.env.VS || '28,30,32,33,34,35,36,38,42').split(',').map(Number)) {
    const def = Object.assign({}, d0, { params: Object.assign({}, d0.params, { damage: true, damageProbe: true }) }), sim = airborne(def, 1500, V); const ser = []; let p0 = null, lo = 9, hi = -9, out = [], de = 0.05, I = 0;
    for (let fr = 0; fr < 60 * 16; fr++) { const e = st(sim), q = p0 == null ? 0 : (e.p - p0) * 60; p0 = e.p; const err = e.V - V; I = cl(I + err * 0.05 / 60, 0.2);
      const want = cl(-Math.asin(Math.min(0.5, 0.03 + (V / 40) ** 2 * 0.06)) * 57.3 + err * 2.5, 18); de = cl(0.02 * (want - e.p) - 0.012 * q + 0.05 + I * 0.5, 0.35);
      sim.ctl.de = de; sim.ctl.da = cl(-0.02 * e.b, 0.4); sim.ctl.dr = fr > 120 && fr < 132 ? 0.15 : 0; sim.ctl.thr = 0; sim.step(1 / 60);
      const zA = sim.axes()[2], m = a => { let x = 0; for (const i of a) x += sim.p[i*3]*zA[0] + sim.p[i*3+1]*zA[1] + sim.p[i*3+2]*zA[2]; return x / a.length; }, y = m(top) - m(core);
      lo = Math.min(lo, y); hi = Math.max(hi, y); ser.push([fr / 60, e.V, y, m(bm) - m(core)]);
      if (fr % 60 === 59) { const P = sim.damagePeak(); let pk = 0, pi = -1; def.beams.forEach((b, k) => { if (b.cls !== 'tail') return; const x = Math.max(P.t[k], P.c[k]); if (x > pk) { pk = x; pi = k; } }); out.push((fr + 1) / 60 + 's V' + e.V.toFixed(1) + ' ' + ((hi - lo) * 100).toFixed(1) + 'cm ' + pk.toFixed(2)); P.t.fill(0); P.c.fill(0); lo = 9; hi = -9; } }
    { const w = 30, d = ser.map((q, i) => { const a = ser.slice(Math.max(0, i - w), i + w + 1); return q[2] - a.reduce((x, r) => x + r[2], 0) / a.length; }), z = []; for (let i = 181; i < d.length; i++) if (d[i - 1] < 0 && d[i] >= 0) z.push(ser[i - 1][0] + (-d[i - 1] / (d[i] - d[i - 1])) / 60); const g = z.slice(1).map((x, i) => x - z[i]).sort((a, b) => a - b); console.log('PERIOD at V ' + V + ': median ' + (g.length ? g[g.length >> 1].toFixed(3) + ' s over ' + g.length + ' swings (a frame is 0.017 s)' : 'no swing'));
      fs.writeFileSync(path.join(process.env.FLUT_OUT || path.join(__dirname, '..', '..', '..'), 'fl_' + (process.env.TAG || 'x') + '_' + key + '_' + V + '.csv'), 't,V,finTopSide_m,boomEndSide_m\n' + ser.map(q => q.map(x => x.toFixed(4)).join(',')).join('\n')); }
    console.log('V ' + V + ': ' + out.filter((x, i) => i > 1).join(' | ')); } }
