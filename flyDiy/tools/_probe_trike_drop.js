#!/usr/bin/env node
// PROBE ONLY (* Planes for * Deform, 10 Dec; never lands): a 10 ft/s drop on the wheels, no lift, no forward speed, for every
// listed tricycle: does it rock back on its tail (the rule) or only the metal Cessna (its card)? Then, in memory, the nose
// wheel's members softened (k x f, c x sqrt f): does that stop it?
// node tools/_probe_trike_drop.js [--only=<list n>,...] [--nose=1,0.65,0.45]
'use strict';
const fs = require('fs'), path = require('path'), L = require('./_treecrash_lib.js'), LB = require('./_load_build.js'), C = L.core();
const arg = (k, d) => (process.argv.find(x => x.startsWith('--' + k + '=')) || '--' + k + '=' + d).slice(k.length + 3);
const only = arg('only', '').split(',').filter(Boolean).map(Number), F = arg('nose', '1').split(',').map(Number);
const rows = []; const walk = o => { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === 'object') { if (o.n && typeof o.file === 'string') rows.push(o); else Object.values(o).forEach(walk); } };
walk(JSON.parse(fs.readFileSync(path.join(__dirname, '../builds/lists/plane_lists.json'), 'utf8')));
const deg = s => Math.asin(Math.max(-1, Math.min(1, -s.axes()[0][1]))) * 57.2958, seen = new Set();
for (const r of rows) {
  if (only.length && !only.includes(r.n) || seen.has(r.file)) continue; seen.add(r.file);
  try {
    const j = JSON.parse(fs.readFileSync(path.join(__dirname, '..', r.file), 'utf8'));
    if (((j.spec || j).gear || {}).type !== 'tricycle') continue;
    const spec = LB.gameSpecFull(j).spec;
    for (const f of F) {
      const def = C.buildGen(spec), tw = def.refs.tw, M = def.refs.mains, wh = new Set([...M, tw]), G = def.beams.filter(b => b.cls === 'gear');
      const kOf = i => G.filter(b => b.a === i || b.b === i).reduce((s, b) => s + b.k, 0);
      for (const b of G) if (b.a === tw || b.b === tw) { b.k *= f; b.c *= Math.sqrt(f); }
      let m = 0, cx = 0; for (const n of def.nodes) { m += n.m; cx += n.m * n.p[0]; } cx /= m;
      const xm = def.nodes[M[0]].p[0], xn = def.nodes[tw].p[0], share = (xm - cx) / (xm - xn);
      const { W, strip } = L.flatWorld(0), sim = C.makeSim(def, W);
      if (sim.hydro) { console.log(`list:${r.n} ${r.name}: on water gear, skipped`); break; }
      sim.reset(0); if (sim.stance) sim.stance(); C.placeAtAerodrome(sim, Object.assign({}, strip, { elev: 0, spawnElev: 0 }));
      for (let i = 0; i < 240; i++) sim.step(1 / 60);
      const p0 = deg(sim), clear = i => sim.p[i * 3 + 1] - sim.r[i];
      for (let i = 0; i < sim.n; i++) { sim.p[i * 3 + 1] += 0.02; sim.v[i * 3] = 0; sim.v[i * 3 + 1] = -3.048; sim.v[i * 3 + 2] = 0; }
      let pMax = -99, pMin = 99, lo = 99, loN = -1, loT = 0;
      for (let k = 1; k <= 120; k++) { sim.step(1 / 60); const p = deg(sim); pMax = Math.max(pMax, p); pMin = Math.min(pMin, p); for (let i = 0; i < sim.n; i++) if (!wh.has(i) && clear(i) < lo) { lo = clear(i); loN = i; loT = k / 60; } }
      const st = sim.stats();
      console.log(`list:${r.n} ${r.name} [${spec.gear.suspension} x${spec.gear.stiffness}] nose k x${f}: ${m.toFixed(0)} kg, nose share ${(100 * share).toFixed(0)} %, k at nose node ${(kOf(tw)).toFixed(0)} / a main ${(kOf(M[0])).toFixed(0)}; rest pitch ${p0.toFixed(1)}, then ${pMin.toFixed(1)}..${pMax.toFixed(1)} deg; lowest non-wheel ${(100 * lo).toFixed(1)} cm at ${def.nodes[loN].tag || ''}${loN} x ${def.nodes[loN].p[0].toFixed(2)} t ${loT.toFixed(2)}${st.bad ? ' BAD' : ''}`);
    }
  } catch (e) { console.log(`list:${r.n} ${r.name} THREW ${e.message}`); }
}
