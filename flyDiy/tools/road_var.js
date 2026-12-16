#!/usr/bin/env node
// GROUND SURFACE (A6-GROUND, G1001) — the DRAWN ground under each wheel against the height the wheel stands on, along a
// real taxi, in node.
//
// The wheel's contact is the core's world.terrainH at the wheel node (30_solver.js). What the eye sees under the tyre is
// a MESH: the pavement's drape (pavement.js stripGeometry / roadGeometry / polyGeometry: terrainH + lift x liftK at its
// vertices, linear between them) or the premises' ground patch (render_premises.js buildPatch: terrainH - 2 cm - the
// G660 sink on a 2 m grid, linear between). This rig builds those meshes with the page's own modules and arguments
// (pavement.js under node with the vendor three; the premises composition off tools/island_node.js), flies THE PILOT
// (43_pilot.js) out of a Jolene stand the way the game does (placeAtStand + departFrom), and at every step reads, for
// every wheel: the drawn surface right under the node (the mesh on top there), terrainH, and the tyre's drawn bottom
// (node y - r: tools/ground_gap.js measures the drawn tyre ON its node within 5 mm).
//
//   node tools/ground_surface.js [--build cub|stock|<json>] [--from HOME] [--secs 150] [--csv file] [--grid]
//     --grid: no flight - the surface gap on a 1 m grid over every paved polygon, road and strip on Jolene (the
//             statistics per surface kind: mean / p5 / p95 / worst, in mm)
// The gap printed is DRAWN SURFACE - CONTACT HEIGHT (mm): + = the drawn surface stands over the height the wheel meets
// (the tyre looks sunk), - = under it (the tyre looks afloat). "tyre" = drawn tyre bottom - drawn surface.
'use strict';
const fs = require('fs');
const path = require('path');
const T = __dirname;
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };

const PT = require(path.join(T, 'pilot_trace.js'));
PT.loadPanel();
const C = require(path.join(T, 'flight_core.js'));
const THREE = require(path.join(T, '..', 'vendor', 'three.min.js'));
const PAV = (process.env.GS_PAV ? require(process.env.GS_PAV) : require(path.join(T, '..', 'src', 'viewer', 'pavement.js')));
const IN = require(path.join(T, 'island_node.js'));
const PG = C.PREMISES_GEN;

const FX = path.join(T, 'fixtures', 'island_jolene.json');
const W = IN.islandWorld('jolene', { premises: fs.readFileSync(FX, 'utf8') });
const O = W.premises.overlay;
const hAt = W.terrainH;

// ---- the drawn meshes, built as the game builds them --------------------------------------------------------------
const LK = process.env.GS_LIFT != null ? +process.env.GS_LIFT : 1;   // a trial: the builders' lift scaled
const MESHES = [];         // { name, kind, order, pos (Float32Array), idx, dE (per vertex), grid }
function indexMesh(name, kind, order, g, d0) {
  const pos = g.attributes.position.array, idx = g.index.array, pav = g.attributes.aPav ? g.attributes.aPav.array : null;
  const CELL = 4, cells = new Map();
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (let t = 0; t < idx.length; t += 3) {
    let a0 = Infinity, b0 = Infinity, a1 = -Infinity, b1 = -Infinity;
    for (let k = 0; k < 3; k++) { const v = idx[t + k]; a0 = Math.min(a0, pos[v * 3]); a1 = Math.max(a1, pos[v * 3]); b0 = Math.min(b0, pos[v * 3 + 2]); b1 = Math.max(b1, pos[v * 3 + 2]); }
    x0 = Math.min(x0, a0); x1 = Math.max(x1, a1); z0 = Math.min(z0, b0); z1 = Math.max(z1, b1);
    for (let i = Math.floor(a0 / CELL); i <= Math.floor(a1 / CELL); i++) for (let j = Math.floor(b0 / CELL); j <= Math.floor(b1 / CELL); j++) {
      const k = i * 100003 + j; let L = cells.get(k); if (!L) cells.set(k, L = []); L.push(t);
    }
  }
  MESHES.push({ name, kind, order, pos, idx, pav, cells, CELL, box: [x0, z0, x1, z1], d0 });
}
// the mesh's own surface at (x, z): { y, dE } by barycentrics in xz, or null
function meshAt(M, x, z) {
  if (x < M.box[0] || x > M.box[2] || z < M.box[1] || z > M.box[3]) return null;
  const L = M.cells.get(Math.floor(x / M.CELL) * 100003 + Math.floor(z / M.CELL));
  if (!L) return null;
  const P = M.pos, I = M.idx;
  for (const t of L) {
    const a = I[t], b = I[t + 1], c = I[t + 2];
    const ax = P[a * 3], az = P[a * 3 + 2], bx = P[b * 3], bz = P[b * 3 + 2], cx = P[c * 3], cz = P[c * 3 + 2];
    const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
    if (Math.abs(d) < 1e-12) continue;
    const l1 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, l2 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d, l3 = 1 - l1 - l2;
    if (l1 < -1e-7 || l2 < -1e-7 || l3 < -1e-7) continue;
    const y = l1 * P[a * 3 + 1] + l2 * P[b * 3 + 1] + l3 * P[c * 3 + 1];
    const dE = M.pav ? l1 * M.pav[a * 4 + 2] + l2 * M.pav[b * 4 + 2] + l3 * M.pav[c * 4 + 2] : 0;
    return { y, dE };
  }
  return null;
}
{
  const rec = O.rec;
  // THE PAGE'S OWN ROWS (16 Dec 2026): within 150 m of a runway the page refines a road's and a paved polygon's rows where
  // the ground curves (render_premises.js nearRunway, REFINE_NEAR, roadSpec / polySpec): the same rule here, or this rig
  // measures a coarser ribbon than the one drawn. GS_REFINE=0: as before
  const nearRunway = pts => process.env.GS_REFINE !== '0' && !!(pts && pts.length && (O.runways || []).some(r => !(PG.runwayIsWater && PG.runwayIsWater(r)) && pts.some(q => PG.sdPoly(PG.runwayBox(r, 0), q[0], q[1]) < 150)));
  if (process.env.GS_FLAT && PAV.SIDE) PAV.SIDE.flat = +process.env.GS_FLAT;
  if (process.env.GS_CAP && PAV.SIDE) PAV.SIDE.cap = +process.env.GS_CAP; const tR = Date.now();
  globalThis.BUILD = () => {
  for (const rd of O.roads) {
    if (rd.ribbon === false) continue;
    const L = PG.RUNWAY_LOOKS[rd.look]; if (!L || !L.cls) continue;
    const RS = PAV.resolve(rd, rec, L);
    const pr = PG.polyRoad(rd.pts, rd.w);
    const g = PAV.roadGeometry(THREE, { road: pr, w: rd.w, shoulderW: PAV.shoulderFor(RS.band, RS.recipe), cls: RS.cls, seed: 1,
      toWorld: (x, z) => O.frame.toWorld(x, z), heightAt: (x, z) => { globalThis.NH++; return hAt(x, z); }, lift: LK * 0.07, step: 3, resV: Math.max(0.5, rd.w / 6), refine: nearRunway(rd.pts), side: process.env.GS_SIDE !== '0', liftAt: O.pavedAt ? PAV.liftOver(O.pavedAt, rd.id) : null,
      sinkD0: PAV.opaqueDepth(RS.cls, rd.w / 2, RS.recipe) });
    indexMesh('road:' + rd.id, 'road', 3, g, PAV.opaqueDepth(RS.cls, rd.w / 2, RS.recipe));
  }
  };
}
// the premises' ground patch, level 0 (2 m grid, the diagonal (i+1, j)-(i, j+1)), sunk under the pavement (G660) - its
// law LIFTED from render_premises.js (G1541, tools/_patch_law.js: the drop where a lot can be, the border's tuck, the
// pavement's sink with pavedAt's kind as the page passes it; this rig kept its own copy until then: a flat 2 cm drop)
const PL = require(path.join(T, '_patch_law.js'))(O, PG, hAt);
const patchAt = PL.at;
// what the eye sees at (x, z): the pavement on top where it is opaque (inside its edge), else the patch
function drawnAt(x, z) {
  let best = null;
  for (const M of MESHES) {
    const q = meshAt(M, x, z);
    if (!q || q.dE < 0.3) continue;
    if (!best || M.order > best.order) best = { y: q.y, kind: M.kind, name: M.name, order: M.order, dE: q.dE };
  }
  if (best) return best;
  return { y: patchAt(x, z), kind: 'ground', name: 'patch', dE: -1 };
}

const pct = (a, p) => { if (!a.length) return NaN; const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const stat = a => ({ n: a.length, mean: a.reduce((s, x) => s + x, 0) / Math.max(1, a.length), p5: pct(a, 0.05), p95: pct(a, 0.95), min: a.reduce((m, x) => Math.min(m, x), Infinity), max: a.reduce((m, x) => Math.max(m, x), -Infinity) });
const fmt = s => s.n ? `n ${String(s.n).padStart(6)}  mean ${s.mean.toFixed(1).padStart(6)}  p5 ${s.p5.toFixed(1).padStart(6)}  p95 ${s.p95.toFixed(1).padStart(6)}  min ${s.min.toFixed(1).padStart(6)}  max ${s.max.toFixed(1).padStart(6)}` : 'n 0';


const fs9 = require('fs'), PTS = fs9.readFileSync('D:/Dev/_tmp/world/box/side_0_0.15.txt', 'utf8').split('\n').map(l => l.match(/^\s+dump (\S+) (\S+) (\S+) (\S+) dE/)).filter(Boolean).map(m => ({ id: m[1], x: Math.round((+m[2] - 0.137) * 2) / 2 + 0.137, z: Math.round((+m[3] - 0.291) * 2) / 2 + 0.291 }));
const HILL = new Set(['road:r66', 'road:r69', 'road:r5', 'road:r25', 'road:r64']);
const run = (nm, o, deep) => { process.env.GS_SIDE = o ? '1' : '0'; if (o) Object.assign(PAV.SIDE, { flat: 0.03, crest: 0.03, edge: 0 }, o); MESHES.length = 0; globalThis.NH = 0; const t = Date.now(); BUILD(); const ms = Date.now() - t, by = new Map(MESHES.map(M => [M.name, M])); let bad = 0; for (const p of PTS) { const q = meshAt(by.get(p.id), p.x, p.z); if (q && 1000 * (q.y - patchAt(p.x, p.z)) < 5) bad++; }
  let line = nm.padEnd(30) + ' ms ' + ms + ' reads ' + globalThis.NH + ' side left ' + bad;
  if (deep) { const z = { side: 0, edge: 0, inner: 0 }, h = {}; for (const M of MESHES) if (HILL.has(M.name)) for (let x = Math.ceil(M.box[0]); x <= M.box[2]; x += 0.25) for (let zz = Math.ceil(M.box[1]); zz <= M.box[3]; zz += 0.25) { const q = meshAt(M, x + 0.137, zz + 0.091); if (!q || q.dE < -1.2 || q.dE > 2) continue; const g = 1000 * (q.y - patchAt(x + 0.137, zz + 0.091)); if (g < 0) { const k = q.dE < 0 ? 'side' : q.dE < 0.75 ? 'edge' : 'inner'; z[k]++; if (q.dE >= 0) { const b = Math.floor(g / 10) * 10; h[b] = (h[b] || 0) + 1; } } }
    line += ' | five hill roads at 25 cm, under the ground: ' + JSON.stringify(z) + ' inside the edge by 10 mm: ' + JSON.stringify(h); }
  console.log(line); };
const LAWPAV = require(path.join(__dirname, '..', 'src', 'viewer', 'pavement.js')), PRE0 = PAV.SINK.pre;
const pre = p => { PAV.SINK.pre = p; LAWPAV.SINK.pre = p; };
run('warm', null); run('off', null, 1); run('border only', {}, 1); run('edge may rise 3 cm', { edge: 0.03 }, 1);
for (const p of [0.12, 0.17, 0.22, 0.3]) { pre(p); run('ground under the edge sunk ' + p, {}, 1); run('  and border off', null, 1); }
pre(0.17); run('sunk 0.17 and edge 3 cm', { edge: 0.03 }, 1); pre(PRE0); run('off again', null); process.exit(0);
