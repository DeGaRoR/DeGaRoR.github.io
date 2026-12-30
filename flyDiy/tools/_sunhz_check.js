#!/usr/bin/env node
// GATE SUNHZ - the sun behind a hill (SUN-HORIZON, b23: the user 26 Dec 22:31 on the Plateau, a low sun, the eye on the ground: "the sun
// is not entirely hidden behind the hill, which is really odd. It also slightly flickers."). The glare's terrain walk stepped x1.7 from
// 40 m (... 965, 1641, 2790 m), the halo's x1.35: a hilltop between two points was never seen. sky_glare.js horizon() now walks the
// world's cells by their true ceiling (20_world groundMaxRect) and reads the rest on a world lattice; the glare and the halo share it.
//   node tools/_sunhz_check.js            (SUNHZ_SRC=<dir with sky_glare.js + app.js> reads the sources from there: a dry run before a ready)
// Rows: 0 the sources; 1 the module; 2 on the shipped island at the Plateau Wild Strip (w15) - the horizon against a dense brute walk at
// every 2 deg, a sun a disc under it hidden whole (the old walk let it through somewhere: shown), half a sun over the ridge half;
// 3 a still sun over 60 frames of a small eye motion: the new share steady; 4 the cost (reads a walk) and the cache; 5 no ceiling.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const TOOLS = __dirname, ROOT = path.join(TOOLS, '..'), SRC = process.env.SUNHZ_SRC || path.join(ROOT, 'src', 'viewer');
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok   ' : '  FAIL ') + m); if (!c) fails++; return c; };
const end = () => { console.log('GATE SUNHZ: ' + (fails ? 'FAIL' : 'PASS')); process.exit(fails ? 1 : 0); };
const SG = fs.readFileSync(path.join(SRC, 'sky_glare.js'), 'utf8'), APP = fs.readFileSync(path.join(SRC, 'app.js'), 'utf8');

// ---- 0 the sources
ok(/HZ\.cap = hzCap\(W\)/.test(SG) && /W\.groundMaxRect\(B\.x0, B\.z0, B\.x1, B\.z1\)/.test(SG), '0 the walk stops at the ground\'s own ceiling (the header has no hMax)');
ok(/function horizon\(o, dir, W\)/.test(SG) && /W\.groundMaxRect\(ix \* S, iz \* S, ix \* S \+ S, iz \* S \+ S\)/.test(SG), '0 the horizon walks the world\'s cells by their true ceiling');
ok(/seen\[k\] = rayClear\(camera\.position, _d, !!hzW\) \? 1 : 0;/.test(SG) && /\* \(hzW \? sunClear\(camera\.position, dir, hzW, 0\.006\) : 1\);/.test(SG), '0 the glare: its rays judge the meshes, the horizon the ground');
ok(/if \(terrainH && dir\.y < 0\.35 && !noTerrain\)/.test(SG), '0 the old terrain walk only when the horizon is off');
ok(/SKY_GLARE\.sunClear\(c, d, world, 0\.0087\)/.test(APP) && /SKY_GLARE\.setWorld\(inShed \? null : world\)/.test(APP), '0 the halo reads the same walk; app hands the glare the world (none in the shed)');
ok(/get\('sunhz'\) === '0'\) HZ\.on = 0;/.test(SG), '0 ?sunhz=0 keeps the old walks');

// ---- 1 the module
const ctx = { window: {}, performance: { now: () => Number(process.hrtime.bigint()) / 1e6 }, URLSearchParams, console };
vm.createContext(ctx); vm.runInContext(SG, ctx, { filename: 'sky_glare.js' });
const G = ctx.window.SKY_GLARE;
if (!ok(G && typeof G.horizon === 'function' && typeof G.sunClear === 'function' && G.HZ, '1 the module answers horizon / sunClear / HZ')) end();

// ---- 2 the Plateau
let C = null, IN = null, W = null;
try { C = require(path.join(TOOLS, 'flight_core.js')); IN = require(path.join(TOOLS, 'island_node.js')); } catch (e) { ok(false, '2 the core loads (' + String(e.message).slice(0, 160) + ')'); end(); }
const txt = fs.readFileSync(path.join(TOOLS, 'fixtures', 'island_jolene.json'), 'utf8'), REC = JSON.parse(txt);
try { W = IN.islandWorld('jolene', { premises: txt }); } catch (e) { ok(false, '2 the island builds (' + e.message + ')'); end(); }
const w15 = (REC.layers.runways || []).find(r => r.id === 'w15');
if (!ok(w15 && w15.c && typeof W.groundMaxRect === 'function' && W.island, '2 the shipped island, its Plateau Wild Strip (w15) and the ground\'s ceiling')) end();
const B = W.bounds, CAP = W.groundMaxRect(B.x0, B.z0, B.x1, B.z1);   // (the ground's own ceiling: the island header has no hMax, island.hMax reads 0)
if (!ok(CAP < Infinity && CAP > W.terrainH(w15.c[0], w15.c[1]), '2 the ground\'s ceiling over the world stands over the strip (' + CAP.toFixed(1) + ' m)')) end();
const tEndOf = (o, ux, uz) => { let t = 40000;
  if (ux > 1e-9) t = Math.min(t, (B.x1 - o.x) / ux); else if (ux < -1e-9) t = Math.min(t, (B.x0 - o.x) / ux);
  if (uz > 1e-9) t = Math.min(t, (B.z1 - o.z) / uz); else if (uz < -1e-9) t = Math.min(t, (B.z0 - o.z) / uz); return t; };
// the reference: a dense walk (0.5 m, then 0.04 % of the distance) to the edge or the summit's reach - the true horizon to ~0.0002
function brute(o, ux, uz) { const tE = tEndOf(o, ux, uz); let best = -Infinity;
  for (let t = 12; t < tE; t += Math.max(0.5, 0.0004 * t)) { if (best > -1 && (CAP - o.y) / t <= best) break; const s = (W.terrainH(o.x + ux * t, o.z + uz * t) - o.y) / t; if (s > best) best = s; }
  return best; }
// the old glare walk, as it was (rayClear's terrain part) and its five rays (the fan +-0.006)
const SAMPLES = [[0, 0], [0.006, 0], [-0.006, 0], [0, 0.006], [0, -0.006]];
function oldClear(o, d) { if (!(d.y < 0.35)) return true; let t = 40;
  for (let i = 0; i < 14; i++) { if (W.terrainH(o.x + d.x * t, o.z + d.z * t) > o.y + d.y * t) return false; t *= 1.7; } return true; }
const oldShare = (o, dir) => { let n = 0; for (const [ax, ay] of SAMPLES) { const d = { x: dir.x + ax, y: dir.y + ay, z: dir.z }; const l = Math.hypot(d.x, d.y, d.z); d.x /= l; d.y /= l; d.z /= l; if (oldClear(o, d)) n++; } return n / 5; };
const dirOf = (az, s) => { const ux = Math.sin(az), uz = -Math.cos(az), l = Math.hypot(1, s); return { x: ux / l, y: s / l, z: uz / l, ux, uz }; };
const gy = W.terrainH(w15.c[0], w15.c[1]);
const EYES = [['the strip, the eye 2 m up', { x: w15.c[0], y: gy + 2, z: w15.c[1] }],
              ['the stand, 1.6 m', { x: w15.stand.x, y: W.terrainH(w15.stand.x, w15.stand.z) + 1.6, z: w15.stand.z }]];
let worst = 0, oldLeaks = 0, oldLeakAt = null, newLeaks = 0, halfBad = 0, n = 0; const reads = [], msA = [];
for (const [nm, o] of EYES) {
  for (let a = 0; a < 360; a += 2) {
    const az = a * Math.PI / 180, ux = Math.sin(az), uz = -Math.cos(az), ref = brute(o, ux, uz);
    if (!(ref > -0.5)) continue; n++;
    // a sun a disc (0.008, ~0.46 deg) under the ridge: hidden whole by the exact walk
    const dU = dirOf(az, ref - 0.008);
    const h = G.horizon(o, dU, W); reads.push(G.HZ.reads); msA.push(G.HZ.ms);
    worst = Math.max(worst, Math.abs(h - ref));
    if (G.sunClear(o, dU, W, 0.006) > 0.02) newLeaks++;
    const os = oldShare(o, dU); if (os > 0) { oldLeaks++; if (!oldLeakAt || os > oldLeakAt.os) oldLeakAt = { nm, a, os, o, az, ref }; }
    // half a sun over the ridge: half
    const sh = G.sunClear(o, dirOf(az, ref), W, 0.006); if (Math.abs(sh - 0.5) > 0.15) halfBad++;
  }
}
console.log('  2: ' + n + ' azimuths over ' + EYES.length + ' eyes; the walk vs the dense one, worst ' + worst.toFixed(5) + ' (tangent); the old walk let a sun a disc under the ridge through at ' + oldLeaks +
  (oldLeakAt ? ' (the most: ' + oldLeakAt.nm + ', az ' + oldLeakAt.a + ' deg, ' + (oldLeakAt.os * 100).toFixed(0) + ' % of the fan)' : ''));
ok(n >= 300, '2 the azimuths judged (' + n + ')');
ok(worst <= 0.0015, '2 the horizon within 0.0015 (~0.09 deg) of the dense walk at every azimuth (' + worst.toFixed(5) + ')');
ok(newLeaks === 0, '2 a sun a disc under the ridge: hidden whole, everywhere (' + newLeaks + ' leaks)');
ok(oldLeaks > 0, '2 the old walk let it through somewhere - the user\'s report, on this island (' + oldLeaks + ' azimuths)');
ok(halfBad === 0, '2 half a sun over the ridge gives half, +-0.15 (' + halfBad + ' off)');

// ---- 3 steady: the worst old azimuth, a still sun 0.003 under its ridge, the eye moving 60 frames by cm
if (oldLeakAt) {
  const { o, az, ref } = oldLeakAt, d = dirOf(az, ref - 0.003), px = Math.cos(az), pz = Math.sin(az);
  const nw = [], od = [];
  for (let f = 0; f < 60; f++) { const e = { x: o.x + px * 0.02 * f, y: o.y + 0.01 * Math.sin(f * 0.7), z: o.z + pz * 0.02 * f }; nw.push(G.sunClear(e, d, W, 0.006)); od.push(oldShare(e, d)); }
  const rg = A => Math.max(...A) - Math.min(...A), jumps = A => A.slice(1).filter((v, i) => Math.abs(v - A[i]) > 0.1).length;
  console.log('  3: 60 frames, the eye 1.2 m sideways: new share ' + Math.min(...nw).toFixed(3) + '..' + Math.max(...nw).toFixed(3) + ' (' + jumps(nw) + ' jumps > 0.1), old ' + Math.min(...od).toFixed(2) + '..' + Math.max(...od).toFixed(2) + ' (' + jumps(od) + ' jumps)');
  ok(jumps(nw) === 0 && rg(nw) <= 0.15, '3 the new share steady over 60 frames of eye motion (range ' + rg(nw).toFixed(3) + ', no frame-to-frame jump over 0.1)');
} else ok(false, '3 no old leak to judge steadiness on');

// ---- 4 the cost, the cache
reads.sort((a, b) => a - b); msA.sort((a, b) => a - b);
const med = A => A[A.length >> 1], p95 = A => A[Math.floor(A.length * 0.95)];
console.log('  4: ground reads a walk median ' + med(reads) + ', p95 ' + p95(reads) + ', max ' + reads[reads.length - 1] + '; ms (node, cells cold then warm) median ' + med(msA).toFixed(3) + ', p95 ' + p95(msA).toFixed(3) + '; cells read ' + G.HZ.cellsRead);
ok(med(reads) <= 600 && p95(reads) <= 2500, '4 a walk reads the ground a few hundred times (median ' + med(reads) + ' <= 600, p95 ' + p95(reads) + ' <= 2500)');
{ const o = EYES[0][1], d = dirOf(1.0, 0.02); G.horizon(o, d, W); const n0 = G.HZ.n; G.horizon({ x: o.x + 0.01, y: o.y, z: o.z }, d, W); ok(G.HZ.n === n0, '4 a still eye and sun: no new walk (the cache, 5 cm)'); }

// ---- 5 no ceiling (the analytic world): the dense walk, still exact on a ridge
{ const Wa = { terrainH: (x, z) => (Math.abs(z + 1500) < 6 ? 150 : 0), bounds: { x0: -12000, z0: -12000, x1: 12000, z1: 12000 } };
  const o = { x: 0, y: 2, z: 0 }, s = (150 - 2) / 1500;   // a 12 m wide wall 1.5 km north, 150 m high - between the old x1.7 points 965 and 1641
  const hid = G.sunClear(o, dirOf(0, s - 0.01), Wa, 0.006);   // (the old x1.7 walk's points at 965 / 1641 m straddle the wall)
  ok(hid < 0.02, '5 no ceiling: the dense walk sees a thin wall the old walk stepped over (share ' + hid.toFixed(3) + ')'); }

// ---- 6 the world-wide ceiling KEPT (WS-862, A0 30 Dec: the walk over the whole world cost 137 ms cold, 67-71 warm - never in a
// flight frame): the island's part walked once for the world's life, the premises' part once per record (inside the set), every
// other ask from the kept answer; the page works it out while the world loads; a true bound still; only the world's own bounds
{ const K = W.groundMaxRect.world, WB = fs.readFileSync(path.join(SRC, 'world_boot.js'), 'utf8');
  ok(/world\.groundMaxRect\(b\.x0, b\.z0, b\.x1, b\.z1\)/.test(WB), '6 the page asks the world-wide ceiling while the world loads (world_boot.js)');
  if (ok(K && typeof K.walks === 'number' && typeof K.asks === 'number', '6 the world-wide ceiling is kept and counted (groundMaxRect.world)')) {
    const w0 = K.walks, a0 = K.asks;
    ok(w0 === 2, '6 since the world was made: the island walked once and the premises once (' + w0 + ' walks over ' + a0 + ' asks, rows 2-4 among them)');
    let same = 0; for (let i = 0; i < 50; i++) if (W.groundMaxRect(B.x0, B.z0, B.x1, B.z1) === CAP) same++;
    ok(K.walks === w0 && K.asks === a0 + 50 && same === 50, '6 fifty more asks: no walk, the same answer (' + (K.walks - w0) + ' walks, ' + same + ' of 50 the same)');
    let top = -Infinity, cells = 0;
    for (let x = B.x0; x + 256 <= B.x1; x += 1024) for (let z = B.z0; z + 256 <= B.z1; z += 1024) { const m = W.groundMaxRect(x, z, x + 256, z + 256); cells++; if (m < Infinity && m > top) top = m; }
    ok(cells > 1000 && top <= CAP, '6 a true bound: over every one of ' + cells + ' cells of 256 m on a 1 km lattice (their highest ' + top.toFixed(1) + ' m, the kept ' + CAP.toFixed(1) + ' m)');
    ok(W.groundMaxRect(B.x0 - 1, B.z0 - 1, B.x1 + 1, B.z1 + 1) === Infinity && W.groundMaxRect(B.x0, B.z0, B.x0 + 301, B.z0 + 301) === Infinity, '6 only the world\'s own bounds answer past the span (a box 1 m wider, a 301 m box: Infinity)');
    W.premises.set(txt);
    const w1 = K.walks; W.groundMaxRect(B.x0, B.z0, B.x1, B.z1);
    ok(w1 === w0 + 1 && K.walks === w1, '6 a new premises record: its part walked once inside the set, the island not again, the next ask from the kept answer (' + (w1 - w0) + ' in the set, ' + (K.walks - w1) + ' after)');
  }
}
end();
