// bi.js <FD> <card> <site w15|HOME> <OUT prefix> : stand 900 frames, the pilot's departure to the end of DOWNWIND (as sp5.js), raster per env FLYDIY_GROUND_RASTER
// writes <prefix>.cg.bin (Float64 cg x,y,z every frame), <prefix>.p.bin (every node at the end), <prefix>.json (windows: ms, gndSampled per frame)
'use strict';
const path = require('path'), fs = require('fs'), { performance } = require('perf_hooks');
const [FDa, card, siteId, pre] = process.argv.slice(2), FD = path.resolve(FDa), T = path.join(FD, 'tools');
const raster = process.env.FLYDIY_GROUND_RASTER === '1';
const C = require(path.join(T, '_treecrash_lib.js')).core(), { loadBuild } = require(path.join(T, '_load_build.js')), IN = require(path.join(T, 'island_node.js'));
const WI = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8'), groundRaster: raster });
const a = WI.aerodromes.find(q => q.id === siteId), site = C.siteOf(siteId);
const def = C.buildGen(C.genMigrateSpec(loadBuild(path.resolve(FD, card)).spec));
const sim = C.makeSim(def, WI); sim.reset(0); if (sim.stance) sim.stance(); C.placeAtStand(sim, a, site.stand);
const winOf = p => p === 'STAND' ? 'STAND' : p === 'TAXI' ? 'TAXI' : p === 'ROLL' ? 'ROLL' : /^(CLIMB|CROSSWIND|DOWNWIND)/.test(p) ? 'AIR' : null;
const cg = [], ms = [], gs = [], ph = [], W = []; let ap = null, airSeen = false; const MAX = 900 + 60 * 900;
for (let k = 0; k < MAX; k++) {
  if (k === 900) { ap = C.makePilot(sim, def, WI, { style: 'normal' }); ap.setRoute(a, a); ap.departFrom(a, a, site); }
  const p = ap ? String(ap.phase) : 'STAND', w = winOf(p);
  if (airSeen && w !== 'AIR' && p !== 'LIFTOFF') break; if (w === 'AIR') airSeen = true;
  const t0 = performance.now(); if (ap) ap.update(1 / 60); sim.step(1 / 60); ms.push(performance.now() - t0);
  const c = sim.cgPos(); cg.push(c[0], c[1], c[2]); gs.push(sim.out.gndSampled || 0); ph.push(p); W.push(w || '');
  if (p === 'STOPPED' || (sim.damage && sim.damage().crashed)) break;
}
fs.writeFileSync(pre + '.cg.bin', Buffer.from(Float64Array.from(cg).buffer)); fs.writeFileSync(pre + '.p.bin', Buffer.from(Float64Array.from(sim.p).buffer));
const q = (a, f) => { a = a.slice().sort((x, y) => x - y); return a.length ? +a[Math.min(a.length - 1, Math.floor(f * a.length))].toFixed(3) : null; };
const win = {}; for (const w of ['STAND', 'TAXI', 'ROLL', 'AIR']) { const I = W.map((x, i) => x === w ? i : -1).filter(i => i >= 0); win[w] = { steps: I.length, msMed: q(I.map(i => ms[i]), 0.5), msP95: q(I.map(i => ms[i]), 0.95), gndSampledMed: q(I.map(i => gs[i]), 0.5), gndSampledMean: I.length ? +(I.reduce((s, i) => s + gs[i], 0) / I.length).toFixed(1) : null }; }
const seq = []; ph.forEach((p, i) => { if (!seq.length || seq[seq.length - 1][0] !== p) seq.push([p, i]); });
const dm = sim.damage ? sim.damage() : {};
fs.writeFileSync(pre + '.json', JSON.stringify({ card, site: siteId, raster, rasterInfo: WI.premises.overlay.raster && { on: WI.premises.overlay.raster.on }, frames: ms.length, nodes: sim.n, phases: seq, endPhase: ph[ph.length - 1], windows: win, gndSampled: gs, crashed: !!dm.crashed, yields: dm.yields || 0 }));
console.log(path.basename(pre), 'frames', ms.length, 'phases', seq.map(s => s[0] + '@' + s[1]).join(' '), 'raster', raster);
