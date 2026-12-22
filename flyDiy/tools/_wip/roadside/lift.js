#!/usr/bin/env node
// lift.js <flyDiy/tools dir> [--json out] - WS-369: how far the border rule raises each border vertex on Jolene's roads, by
// distance outside the road's edge, and the biggest spots (road, x, z, lift, dE, the true ground there). Side off vs on, the
// page's own builders (pavement.js of that tree), heights = terrainH (the harness's; the page's worker reads terrainHBuild).
'use strict';
const fs = require('fs'), path = require('path');
const T = process.argv[2], argv = process.argv.slice(3), arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const PT = require(path.join(T, 'pilot_trace.js')); PT.loadPanel();
const C = require(path.join(T, 'flight_core.js'));
const THREE = require(path.join(T, '..', 'vendor', 'three.min.js'));
const PAV = require(path.join(T, '..', 'src', 'viewer', 'pavement.js'));
const IN = require(path.join(T, 'island_node.js'));
const PG = C.PREMISES_GEN;
const W = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });
const O = W.premises.overlay, hAt = W.terrainH, rec = O.rec;
const nearRunway = pts => !!(pts && pts.length && (O.runways || []).some(r => !(PG.runwayIsWater && PG.runwayIsWater(r)) && pts.some(q => PG.sdPoly(PG.runwayBox(r, 0), q[0], q[1]) < 150)));
const BINS = [0.25, 0.5, 1, 2, 3, 5, 1e9], bin = BINS.map(() => ({ n: 0, n1: 0, n5: 0, n50: 0, max: 0 }));
const top = [], keep = (e) => { for (const t of top) if (Math.hypot(t.x - e.x, t.z - e.z) < 60) { if (e.L > t.L) Object.assign(t, e); return; } top.push(e); top.sort((a, b) => b.L - a.L); if (top.length > 12) top.pop(); };
let roads = 0, verts = 0, moved = 0; const per = [];
for (const rd of O.roads) {
  if (rd.ribbon === false) continue; const L = PG.RUNWAY_LOOKS[rd.look]; if (!L || !L.cls) continue;
  const RS = PAV.resolve(rd, rec, L), pr = PG.polyRoad(rd.pts, rd.w);
  const o = { road: pr, w: rd.w, shoulderW: PAV.shoulderFor(RS.band, RS.recipe), cls: RS.cls, seed: 1, toWorld: (x, z) => O.frame.toWorld(x, z), heightAt: hAt, lift: 0.07, step: 3,
    resV: Math.max(0.5, rd.w / 6), refine: nearRunway(rd.pts), liftAt: O.pavedAt ? PAV.liftOver(O.pavedAt, rd.id) : null, sinkD0: PAV.opaqueDepth(RS.cls, rd.w / 2, RS.recipe) };
  const g0 = PAV.roadGeometry(THREE, Object.assign({}, o, { side: false })), g1 = PAV.roadGeometry(THREE, Object.assign({}, o, { side: true }));
  const P0 = g0.attributes.position.array, P1 = g1.attributes.position.array, A = g1.attributes.aPav.array, n = P0.length / 3; roads++; verts += n;
  let rmax = 0, r5 = 0;
  for (let k = 0; k < n; k++) { const Lf = P1[k * 3 + 1] - P0[k * 3 + 1]; if (!(Lf > 0)) continue; moved++;
    const out = -A[k * 4 + 2], b = bin[BINS.findIndex(x => out <= x)]; b.n++; if (Lf > 0.01) b.n1++; if (Lf > 0.05) b.n5++; if (Lf > 0.5) b.n50++; if (Lf > b.max) b.max = Lf;
    if (Lf > rmax) rmax = Lf; if (Lf > 0.05) r5++;
    if (Lf > 0.3) keep({ road: rd.id, look: rd.look, w: rd.w, x: +P1[k * 3].toFixed(1), z: +P1[k * 3 + 2].toFixed(1), L: +Lf.toFixed(3), out: +out.toFixed(2), shoulder: +o.shoulderW.toFixed(2), yGround: +hAt(P1[k * 3], P1[k * 3 + 2]).toFixed(2), y0: +P0[k * 3 + 1].toFixed(2), y1: +P1[k * 3 + 1].toFixed(2) }); }
  per.push({ id: rd.id, max: +rmax.toFixed(3), n5: r5 });
}
console.log('roads', roads, 'vertices', verts, 'raised', moved);
console.log('by distance outside the edge (m): n raised / >1 cm / >5 cm / >50 cm / max (m)');
BINS.forEach((x, i) => console.log('  <= ' + (x > 1e8 ? 'inf' : x) + ': ' + bin[i].n + ' / ' + bin[i].n1 + ' / ' + bin[i].n5 + ' / ' + bin[i].n50 + ' / ' + bin[i].max.toFixed(3)));
console.log('roads by max lift:', per.sort((a, b) => b.max - a.max).slice(0, 10).map(r => r.id + ' ' + r.max + ' m (' + r.n5 + ' >5 cm)').join(', '));
console.log('TOP spots (60 m apart):'); for (const t of top) console.log('  ' + JSON.stringify(t));
if (arg('--json')) fs.writeFileSync(arg('--json'), JSON.stringify({ bin, BINS, per, top }, null, 1));
