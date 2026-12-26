// w18probe.js <tools dir> : GATE GROUNDCEIL (fd176d6) row 8's hop() for each case, copied (normal mode), traced: up/down/vUp, the pilot's phase over time and at frame 4800
'use strict';
const path = require('path'), fs = require('fs'), T = path.resolve(process.argv[2]);
const C = require(path.join(T, 'flight_core.js')), IN = require(path.join(T, 'island_node.js')), { loadBuild } = require(path.join(T, '_load_build.js'));
const PREM = fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8');
const specOf = f => JSON.parse(JSON.stringify(loadBuild(path.join(T, '..', 'builds', f)).spec));
const c172 = specOf('cessna172r_2026-11-08.json'), cub = specOf('cub_2026-09-20.json'); cub.gear = cub.gear || {}; cub.gear.ski = { kind: 'wheel', L: 1.5, W: 0.3, third: {} };
const W25 = { 20: 2.5, 21: 2.5, 22: 2.5 };
const only = process.argv[3];
for (const [name, spec, id, scales] of [['C172 w15', c172, 'w15', null], ['Cub skis tw_ski', cub, 'tw_ski', null], ['C172 w18 wear 2.5', c172, 'w18', W25]]) {
  if (only && !name.includes(only)) continue;
  const def = C.buildGen(C.genMigrateSpec(JSON.parse(JSON.stringify(spec))));
  const W = IN.islandWorld('jolene', { premises: PREM, groundRaster: true }); if (scales) W.setWearScales(scales);
  const a = W.aerodromes.find(q => q.id === id), site = C.siteOf(id);
  const sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance();
  C.placeAtStand(sim, a, site.stand); C.seatOnGround(sim, (x, z) => W.terrainH(x, z), def.refs);
  const q = C.makePilot(sim, def, W, {}); q.setRoute(a, a); q.departFrom(a, a, site); const pose = q.lineupPose();
  sim.reset(0); if (sim.stance) sim.stance(); C.placeAtLineup(sim, a, pose, W, def.refs);
  if (sim.setEngine && sim.eng) for (let i = 0; i < sim.eng.length; i++) sim.setEngine(i, { key: 'both', running: true });
  let ap = C.makePilot(sim, def, W, { style: 'normal' }); ap.setRoute(a, a); ap.departFrom(a, a, site, { atHold: pose });
  let h0 = null, up = -1, down = -1, vUp = 0, vDown = 0, seq = [], lastPh = null, lines = [], phase4800 = null;
  for (let k = 0; k < 4800; k++) {
    const c = sim.cgPos(), hg = c[1] - W.terrainH(c[0], c[2]); if (h0 === null) h0 = hg;
    if (up < 0 && hg > h0 + 3) { up = k; vUp = sim.out.V || 0; ap = null; }
    const ph = ap ? String(ap.phase) : '(let go)'; if (ph !== lastPh) { seq.push(ph + '@' + k); lastPh = ph; }
    if (ap) ap.update(1 / 60); else sim.ctl.thr = 0;
    if (up >= 0 && down < 0 && hg < h0 + 0.05) { down = k; vDown = sim.out.V || 0; }
    if (k % 300 === 0) lines.push(`f${k} ${ph} hg ${(hg - h0).toFixed(2)} V ${(sim.out.V || 0).toFixed(1)} thr ${(+sim.ctl.thr).toFixed(2)} brk ${(+(sim.ctl.brake || 0)).toFixed(2)} pos (${c[0].toFixed(0)}, ${c[2].toFixed(0)}) gy ${W.terrainH(c[0], c[2]).toFixed(1)}`);
    sim.step(1 / 60); if (down >= 0 && k > down + 300) break;
    if (k === 4799) phase4800 = ap ? String(ap.phase) : '(let go)';
  }
  const dm = sim.damage ? sim.damage() : {};
  console.log(`== ${name}: aerodrome ${id} len ${a.len} wid ${a.wid}; lineup pose ${JSON.stringify(pose)}; up ${up} down ${down} vUp ${vUp.toFixed(1)} vDown ${vDown.toFixed(1)}; phase at frame 4800: ${phase4800}; crashed ${!!dm.crashed}`);
  console.log('  phases: ' + seq.join(' ')); console.log('  ' + lines.join('\n  '));
}
