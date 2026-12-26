// gcprobe.js <tools dir> : GATE GROUNDCEIL's own boxes (same seed, same order) - (a) the raster-off points above the ceiling, in full;
// (b) row 4 as written (degrees, x = sin) and with the strip's heading as the core uses it (radians, x = cos, z = sin)
'use strict';
const path = require('path'), fs = require('fs'), T = path.resolve(process.argv[2]);
const C = require(path.join(T, 'flight_core.js')), IN = require(path.join(T, 'island_node.js'));
const boot = IN.islandBoot('jolene'), PREM = fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8');
const WR = C.makeWorld(0, { island: C.ISLAND_GEN.makeIsland(boot), premises: PREM, groundRaster: true });
const W0 = C.makeWorld(0, { island: C.ISLAND_GEN.makeIsland(boot), premises: PREM, groundRaster: false });
const OFF = fn => { const was = process.env.FLYDIY_GROUNDCEIL; process.env.FLYDIY_GROUNDCEIL = '0'; try { return fn(); } finally { if (was === undefined) delete process.env.FLYDIY_GROUNDCEIL; else process.env.FLYDIY_GROUNDCEIL = was; } };
let s = 20261226; const rnd = () => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return s / 4294967296; };
const boxes = [];
for (const a of WR.aerodromes) { if (a.kind === 'water') continue; const L = (a.len || 300) / 2 + 60, hd = (a.hdg || 0) * Math.PI / 180, ux = Math.sin(hd), uz = Math.cos(hd);
  for (let k = 0; k < 36; k++) { const t = (rnd() * 2 - 1) * L, c = (rnd() * 2 - 1) * ((a.wid || 20) / 2 + 25), w = 4 + rnd() * (k % 4 === 0 ? 36 : 14), d = 4 + rnd() * 12; const x = a.x + ux * t - uz * c, z = a.z + uz * t + ux * c; boxes.push({ tag: a.id, b: [x - w / 2, z - d / 2, x + w / 2, z + d / 2] }); } }
{ const O = WR.premises.overlay, F = O.frame, mods = new Set(); O.index.rect(-1e6, -1e6, 1e6, 1e6, M => mods.add(M));
  for (const M of mods) { const b = M.bbox; for (let k = 0; k < 3; k++) { const p = F.toWorld(b.x0 + rnd() * (b.x1 - b.x0), b.z0 + rnd() * (b.z1 - b.z0)), w = 5 + rnd() * 20; boxes.push({ tag: M.kind + ' ' + M.id, b: [p[0] - w / 2, p[1] - w / 2, p[0] + w / 2, p[1] + w / 2] }); } } }
console.log('boxes', boxes.length);
// (a) the raster world consumes rnd() first in the gate (its loop runs before W0's): replay both in order, report W0's points above
const hx = v => Buffer.from(new Float64Array([v]).buffer).toString('hex');
for (const [W, name] of [[WR, 'raster on'], [W0, 'raster off']]) { let n = 0;
  for (const { tag, b } of boxes) { const [x0, z0, x1, z1] = b, H = W.groundMaxRect(x0, z0, x1, z1), Ho = OFF(() => W.groundMaxRect(x0, z0, x1, z1)); const st = (x1 - x0) * (z1 - z0) > 400 ? 0.5 : 0.25;
    const at = (x, z, how) => { const h = W.terrainH(x, z); n++; if (h > H) { const O = W.premises.overlay, F = O.frame, l = F.toLocal(x, z); const cell = O.rasterCell, tile = O.rasterTile;
      console.log(JSON.stringify({ world: name, tag, box: b, H, Hold: Ho, sameAsOld: H === Ho, point: [x, z], how, h, over: h - H, hHex: hx(h), HHex: hx(H), local: l, rasterCell: cell, cellIJ: cell ? [Math.floor(l[0] / cell), Math.floor(l[1] / cell)] : null, tileIJ: tile ? [Math.floor(l[0] / tile), Math.floor(l[1] / tile)] : null, overSolverMargin: h > H + 1e-6 })); } };
    for (let x = x0; x <= x1 + 1e-9; x += st) for (let z = z0; z <= z1 + 1e-9; z += st) at(x, z, 'grid');
    for (let k = 0; k < 150; k++) at(x0 + rnd() * (x1 - x0), z0 + rnd() * (z1 - z0), 'random'); } console.log(name, 'points', n); }
// (b) row 4
const a = WR.aerodromes.find(q => q.id === 'w15'); console.log('w15 hdg', a.hdg, 'len', a.len, 'x', a.x, 'z', a.z);
const med = v => { v = v.slice().sort((p, q) => p - q); return v[v.length >> 1]; };
for (const [name, ux, uz] of [['as the gate (deg, x=sin)', Math.sin(a.hdg * Math.PI / 180), Math.cos(a.hdg * Math.PI / 180)], ['radians, x=cos z=sin (the core)', Math.cos(a.hdg), Math.sin(a.hdg)]]) {
  const gN = [], gO = [], dg = []; let prev = null;
  for (let k = 0; k <= 60; k++) { const t = (k / 60 - 0.5) * a.len * 0.9, x = a.x + ux * t, z = a.z + uz * t, g = WR.terrainH(x, z), b = [x - 7, z - 6, x + 7, z + 6]; gN.push(WR.groundMaxRect(...b) - g); gO.push(OFF(() => WR.groundMaxRect(...b)) - g); if (prev != null) dg.push(Math.abs(g - prev)); prev = g; }
  console.log(name, 'median new', med(gN).toFixed(3), 'old', med(gO).toFixed(3), 'max new', Math.max(...gN).toFixed(3), 'old max', Math.max(...gO).toFixed(3), 'gate test', med(gN) <= med(gO) / 2 && med(gN) < 1, '| ground step between samples med', med(dg).toFixed(3), 'max', Math.max(...dg).toFixed(3)); }
