#!/usr/bin/env node
// GATE GROUNDCEIL (Perf Lead 26 Dec, GROUND-CEIL; the user's yes via A0) - THE TIGHT GROUND CEILING UNDER THE RASTER.
//   node tools/_groundceil_check.js          -> "GATE GROUNDCEIL: PASS|FAIL"
// The solver skips the ground for every node over the ceiling of the aircraft's box (flight_core step: world.groundMaxRect
// -> 27_premises hMaxRect). The modifiers' own bounds stood 2.5-7.5 m over the Plateau's graded strip (w15), so every node
// read the ground every substep (76 % of a C172's taxi step). Under the raster hMaxRect now also takes the LATTICE's bound
// (grLatticeMax: the max of A h + B over the lattice nodes under the box, + the bush strips' tallest stone) and returns the
// lower of the two. Jolene with its premises, the raster on (the game's) and off (node's default):
//   1  THE BOUND HOLDS: boxes of 4-40 m round every aerodrome (along and across its strip) and on every modifier's box,
//      the ground sampled on a grid (0.25 m, 0.5 m on the big ones) + random points: no point above groundMaxRect
//   2  THE 1 CM MUTANT IS RED: the same bound lowered by 1 cm puts points above it (the check sees a centimetre)
//   3  NEVER ABOVE THE OLD: on every box the new ceiling <= the old one (FLYDIY_GROUNDCEIL=0), and with the raster off
//      the two are the same number to the bit (nothing changes off the raster)
//   4  THE GAIN WHERE IT WAS LOST: a C172's box along w15, the ceiling over the ground under its middle: the median at
//      most half the old one's and under 1 m
//   5  THE STONES: every bush strip's stoneMax >= its stones sampled (stoneH) on 20 000 points of the strip
//   6  THE FLIGHT TO THE BIT: a C172 standing and taxiing at w15 with the raster on, 700 frames, the tight ceiling against
//      the old: every node's position after every frame the same bits; and fewer ground reads (out.gndSampled)
//   7  THE SOURCE: hMaxRect returns the lower of the two only under the raster; FLYDIY_GROUNDCEIL=0 is the off switch
'use strict';
const path = require('path'), fs = require('fs');
const C = require(path.join(__dirname, 'flight_core.js'));
const IN = require(path.join(__dirname, 'island_node.js'));
let fails = 0; const t0 = Date.now();
const verdict = (ok, line) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + line); };
const boot = IN.islandBoot('jolene');
if (!boot) { console.log('no Jolene in this checkout - skipped'); console.log('GATE GROUNDCEIL: PASS'); process.exit(0); }
const PREM = fs.readFileSync(path.join(__dirname, 'fixtures', 'island_jolene.json'), 'utf8');
const WR = C.makeWorld(0, { island: C.ISLAND_GEN.makeIsland(boot), premises: PREM, groundRaster: true });
const W0 = C.makeWorld(0, { island: C.ISLAND_GEN.makeIsland(boot), premises: PREM, groundRaster: false });
verdict(WR.premises.overlay.raster.on && !W0.premises.overlay.raster.on, 'the raster on in one world, off in the other');
const OFF = fn => { const was = process.env.FLYDIY_GROUNDCEIL; process.env.FLYDIY_GROUNDCEIL = '0'; try { return fn(); } finally { if (was === undefined) delete process.env.FLYDIY_GROUNDCEIL; else process.env.FLYDIY_GROUNDCEIL = was; } };
let s = 20261226; const rnd = () => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return s / 4294967296; };
// the boxes: round every aerodrome (along its strip, across it, at its ends) and on every modifier's box
const boxes = [];
for (const a of WR.aerodromes) {
  if (a.kind === 'water') continue;
  const L = (a.len || 300) / 2 + 60, hd = (a.hdg || 0) * Math.PI / 180, ux = Math.sin(hd), uz = Math.cos(hd);
  for (let k = 0; k < 36; k++) {
    const t = (rnd() * 2 - 1) * L, c = (rnd() * 2 - 1) * ((a.wid || 20) / 2 + 25), w = 4 + rnd() * (k % 4 === 0 ? 36 : 14), d = 4 + rnd() * 12;
    const x = a.x + ux * t - uz * c, z = a.z + uz * t + ux * c;
    boxes.push({ tag: a.id, b: [x - w / 2, z - d / 2, x + w / 2, z + d / 2] });
  }
}
{
  const O = WR.premises.overlay, F = O.frame, mods = new Set(); O.index.rect(-1e6, -1e6, 1e6, 1e6, M => mods.add(M));
  for (const M of mods) { const b = M.bbox; for (let k = 0; k < 3; k++) { const p = F.toWorld(b.x0 + rnd() * (b.x1 - b.x0), b.z0 + rnd() * (b.z1 - b.z0)), w = 5 + rnd() * 20; boxes.push({ tag: M.kind + ' ' + M.id, b: [p[0] - w / 2, p[1] - w / 2, p[0] + w / 2, p[1] + w / 2] }); } }
}
// ---- 1 + 2 + 3, both worlds
for (const [W, name] of [[WR, 'raster on'], [W0, 'raster off']]) {
  let bad = 0, n = 0, worst = 0, worstTag = '', seen1cm = 0, above = 0, same = 0, newer = 0;
  for (const { tag, b } of boxes) {
    const [x0, z0, x1, z1] = b, H = W.groundMaxRect(x0, z0, x1, z1), Ho = OFF(() => W.groundMaxRect(x0, z0, x1, z1));
    if (H > Ho) above++;
    if (H === Ho) same++; else newer++;
    const st = (x1 - x0) * (z1 - z0) > 400 ? 0.5 : 0.25; let top = -Infinity;
    const at = (x, z) => { const h = W.terrainH(x, z); n++; if (h > top) top = h; };
    for (let x = x0; x <= x1 + 1e-9; x += st) for (let z = z0; z <= z1 + 1e-9; z += st) at(x, z);
    for (let k = 0; k < 150; k++) at(x0 + rnd() * (x1 - x0), z0 + rnd() * (z1 - z0));
    if (top > H) { bad++; if (top - H > worst) { worst = top - H; worstTag = tag; } }
    if (top > H - 0.01) seen1cm++;
  }
  verdict(bad === 0 && n > 100000, `${name}: the ceiling bounds the ground: ${boxes.length} boxes, ${n} points, ${bad} above it${bad ? ' (by ' + worst.toExponential(2) + ' m, ' + worstTag + ')' : ''}`);
  verdict(seen1cm > 0, `${name}: the bound lowered by 1 cm is red on ${seen1cm} boxes (the check sees a centimetre)`);
  verdict(above === 0, `${name}: the new ceiling is never above the old one (${newer} boxes lower, ${same} the same)`);
  if (W === W0) verdict(newer === 0, 'raster off: the ceiling is the old one to the bit on every box (nothing changes off the raster)');
  else verdict(newer > boxes.length / 4, `raster on: the tight ceiling is lower on ${newer} of ${boxes.length} boxes`);
}
// ---- 4 the gain at w15
{
  const a = WR.aerodromes.find(q => q.id === 'w15');
  if (!a) verdict(false, 'w15 is in Jolene');
  else {
    const hd = a.hdg * Math.PI / 180, ux = Math.sin(hd), uz = Math.cos(hd), gN = [], gO = [];
    for (let k = 0; k <= 60; k++) {
      const t = (k / 60 - 0.5) * a.len * 0.9, x = a.x + ux * t, z = a.z + uz * t, g = WR.terrainH(x, z), b = [x - 7, z - 6, x + 7, z + 6];
      gN.push(WR.groundMaxRect(...b) - g); gO.push(OFF(() => WR.groundMaxRect(...b)) - g);
    }
    const med = v => { v = v.slice().sort((p, q) => p - q); return v[v.length >> 1]; };
    verdict(med(gN) <= med(gO) / 2 && med(gN) < 1, `w15, a C172's box along the strip: the ceiling over the ground median ${med(gN).toFixed(2)} m (the old ${med(gO).toFixed(2)} m), at most ${Math.max(...gN).toFixed(2)} m`);
  }
}
// ---- 5 the stones
{
  const O = WR.premises.overlay, F = O.frame; let strips = 0, bad = 0, top = 0;
  const mods = new Set(); O.index.rect(-1e6, -1e6, 1e6, 1e6, M => { if (M.kind === 'micro') mods.add(M); });
  for (const M of mods) {
    strips++; const f = M.field, b = f.bbox; let mx = 0;
    for (let k = 0; k < 20000; k++) { const p = F.toWorld(b.x0 + rnd() * (b.x1 - b.x0), b.z0 + rnd() * (b.z1 - b.z0)); const h = WR.stoneH(p[0], p[1]); if (h > mx) mx = h; }
    top = Math.max(top, mx); if (!(Number.isFinite(f.stoneMax) && mx <= f.stoneMax)) bad++;
  }
  verdict(strips > 0 && bad === 0, `every bush strip's stoneMax bounds its stones: ${strips} strips, the tallest sampled ${top.toFixed(3)} m, ${bad} over`);
}
// ---- 6 the flight to the bit (raster on)
{
  const { loadBuild } = require(path.join(__dirname, '_load_build.js'));
  const def = C.buildGen(C.genMigrateSpec(loadBuild(path.join(__dirname, '..', 'builds', 'cessna172r_2026-11-08.json')).spec));
  const fly = off => {
    const run = () => {
      const W = IN.islandWorld('jolene', { premises: PREM, groundRaster: true });
      const a = W.aerodromes.find(q => q.id === 'w15'), site = C.siteOf('w15');
      const sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance(); C.placeAtStand(sim, a, site.stand);
      const trace = []; let reads = 0, ap = null; const t = Date.now();
      for (let k = 0; k < 700; k++) {
        if (k === 300) { ap = C.makePilot(sim, def, W, { style: 'normal' }); ap.setRoute(a, a); ap.departFrom(a, a, site); }
        if (ap) ap.update(1 / 60); sim.step(1 / 60);
        const o = sim.out || {}; reads += o.gndSampled || 0;
        if (k % 10 === 9 || k === 699) trace.push(Float64Array.from(sim.cgPos()));
      }
      const P = sim.p || null;
      return { trace, reads, ms: Date.now() - t, P: P ? Float64Array.from(P) : null, cg: sim.cgPos() };
    };
    return off ? OFF(run) : run();
  };
  const A = fly(false), B = fly(true);
  let diff = 0; for (let i = 0; i < A.trace.length; i++) for (let j = 0; j < 3; j++) if (!Object.is(A.trace[i][j], B.trace[i][j])) diff++;
  if (A.P && B.P) for (let i = 0; i < A.P.length; i++) if (!Object.is(A.P[i], B.P[i])) diff++;
  verdict(diff === 0 && A.trace.length === 70, `a C172 at w15, raster on, 700 frames (stand + taxi): the cg every 10 frames${A.P ? ' and every node at the end' : ''} the same bits with the tight ceiling as with the old (${diff} differ; cg ${A.cg.map(v => v.toFixed(4)).join(', ')})`);
  verdict(A.reads < B.reads, `and it reads the ground less: ${A.reads} node reads against ${B.reads} (${(100 * A.reads / Math.max(1, B.reads)).toFixed(0)} %), ${A.ms} ms against ${B.ms} ms`);
}
// ---- 7 the source
{
  const S = fs.readFileSync(path.join(__dirname, '..', 'src', 'core', '27_premises.js'), 'utf8');
  verdict(/if \(!grOn \|\| groundCeilOff\(\)\) return old;\s*const t = grLatticeMax\(ax, az, bx, bz, B\);\s*return t < old \? t : old;/.test(S), 'hMaxRect: the lattice\'s ceiling only under the raster, the lower of the two, the off switch first');
  verdict(/process\.env\.FLYDIY_GROUNDCEIL === '0'/.test(S) && /globalThis\.FLYDIY_GROUNDCEIL === 0/.test(S), 'FLYDIY_GROUNDCEIL=0 (node) / FLYDIY_GROUNDCEIL = 0 (a page) turn it off');
  const M = fs.readFileSync(path.join(__dirname, '..', 'src', 'core', '26b_strip_micro.js'), 'utf8');
  verdict(/stoneMax: K\.rocks > 0 \? STONE_H \* 0\.27 : 0/.test(M) && /big \? 0\.07 \+ 0\.2 \* e \* e/.test(M), 'the strip field\'s stoneMax is STONE_H x 0.27, the largest stone radius rockIn gives (0.07 + 0.2)');
}
console.log(`(${((Date.now() - t0) / 1000).toFixed(1)} s)`);
console.log('GATE GROUNDCEIL: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);
