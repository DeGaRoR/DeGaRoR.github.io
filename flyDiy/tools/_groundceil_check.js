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
//   8  AGAINST THE EXACT GROUND (Astra's review): lift-off, the flare and touchdown, a ski hop, a high-wear strip - every frame
//      the bits of the flight with no skip at all (FLYDIY_EXACT_GROUND=1); a bound 0.5 m low leaves it wherever the skip can reach a tyre
//   9  THE WEAR'S MARGIN: the weather's scale at 2.5 and 0.3, the ceiling still over the ground
'use strict';
const path = require('path'), fs = require('fs');
const C = require(path.join(__dirname, 'flight_core.js'));
const IN = require(path.join(__dirname, 'island_node.js'));
let fails = 0; const t0 = Date.now();
const lap = name => console.log(`     (${name} from ${((Date.now() - t0) / 1000).toFixed(0)} s)`);   // (ceilgrid-4: the gate passed the job's 3000 s - where its time goes)
const verdict = (ok, line) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + line); };
const boot = IN.islandBoot('jolene');
if (!boot) { console.log('no Jolene in this checkout - skipped'); console.log('GATE GROUNDCEIL: PASS'); process.exit(0); }
const PREM = fs.readFileSync(path.join(__dirname, 'fixtures', 'island_jolene.json'), 'utf8');
const WR = C.makeWorld(0, { island: C.ISLAND_GEN.makeIsland(boot), premises: PREM, groundRaster: true });
const W0 = C.makeWorld(0, { island: C.ISLAND_GEN.makeIsland(boot), premises: PREM, groundRaster: false });
// THE SHARED WORLD (A0 28 Dec: the gate was ~50 min, most of it a fresh island world per run): every flight below runs on WR (a
// new sim, reset and placed - not a new world); FRESHW(fn) runs fn on a world of its own. Rows 12a / 12b hold that the two give
// the same bits after the runs before them (the memo, the raster's lazy tiles, the wear scales put back)
let GC_FRESH = false;
const gcWorld = () => GC_FRESH ? IN.islandWorld('jolene', { premises: PREM, groundRaster: true }) : WR;
const FRESHW = fn => { GC_FRESH = true; try { return fn(); } finally { GC_FRESH = false; } };
verdict(WR.premises.overlay.raster.on && !W0.premises.overlay.raster.on, 'the raster on in one world, off in the other');
const OFF = fn => { const was = process.env.FLYDIY_GROUNDCEIL; process.env.FLYDIY_GROUNDCEIL = '0'; try { return fn(); } finally { if (was === undefined) delete process.env.FLYDIY_GROUNDCEIL; else process.env.FLYDIY_GROUNDCEIL = was; } };
let s = 20261226; const rnd = () => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return s / 4294967296; };
// the boxes: round every aerodrome (along its strip, across it, at its ends) and on every modifier's box
const boxes = [];
for (const a of WR.aerodromes) {
  if (a.kind === 'water') continue;
  const L = (a.len || 300) / 2 + 60, ux = Math.cos(a.hdg || 0), uz = Math.sin(a.hdg || 0);   // (the strip's axis: (cos hdg, sin hdg), hdg in radians)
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
    // (against the solver's own line: it skips only a node over H + 1e-6 + its 3 cm - master's old bound sits one ulp under the
    //  grade's top on mk_r_shore, inside that 1e-6, as it always did)
    if (top > H + 1e-6) { bad++; if (top - H > worst) { worst = top - H; worstTag = tag; } }
    if (top > H - 0.01) seen1cm++;
  }
  verdict(bad === 0 && n > 100000, `${name}: the ceiling bounds the ground: ${boxes.length} boxes, ${n} points, ${bad} above it${bad ? ' (by ' + worst.toExponential(2) + ' m, ' + worstTag + ')' : ''}`);
  verdict(seen1cm > 0, `${name}: the bound lowered by 1 cm is red on ${seen1cm} boxes (the check sees a centimetre)`);
  verdict(above === 0, `${name}: the new ceiling is never above the old one (${newer} boxes lower, ${same} the same)`);
  if (W === W0) verdict(newer === 0, 'raster off: the ceiling is the old one to the bit on every box (nothing changes off the raster)');
  else verdict(newer > boxes.length / 4, `raster on: the tight ceiling is lower on ${newer} of ${boxes.length} boxes`);
}
// ---- 4 the gain at w15
lap('row 4');
{
  const a = WR.aerodromes.find(q => q.id === 'w15');
  if (!a) verdict(false, 'w15 is in Jolene');
  else {
    const ux = Math.cos(a.hdg), uz = Math.sin(a.hdg), gN = [], gO = [];
    for (let k = 0; k <= 60; k++) {
      const t = (k / 60 - 0.5) * a.len * 0.9, x = a.x + ux * t, z = a.z + uz * t, g = WR.terrainH(x, z), b = [x - 7, z - 6, x + 7, z + 6];
      gN.push(WR.groundMaxRect(...b) - g); gO.push(OFF(() => WR.groundMaxRect(...b)) - g);
    }
    const med = v => { v = v.slice().sort((p, q) => p - q); return v[v.length >> 1]; };
    verdict(med(gN) <= med(gO) / 2 && med(gN) < 1, `w15, a C172's box along the strip: the ceiling over the ground median ${med(gN).toFixed(2)} m (the old ${med(gO).toFixed(2)} m), at most ${Math.max(...gN).toFixed(2)} m`);
  }
}
// ---- 5 the stones
lap('row 5');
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
lap('row 6');
{
  const { loadBuild } = require(path.join(__dirname, '_load_build.js'));
  const def = C.buildGen(C.genMigrateSpec(loadBuild(path.join(__dirname, '..', 'builds', 'cessna172r_2026-11-08.json')).spec));
  const fly = off => {
    const run = () => {
      const W = gcWorld();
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
// ---- 8 AGAINST THE EXACT GROUND (Astra's review, 26 Dec): every frame's cg and every node at the end the same bits as the
lap('row 8');
//      flight that reads the ground for every node every substep (FLYDIY_EXACT_GROUND=1, no skip at all) - full power to 3 m
//      over the ground, then the throttle closed to the touchdown (the last frames before lift-off, the first of the flare at
//      20+ m/s: the ground pass's 3 cm touch sets the next frame's aero cadence); a Cub on skis hopping at tw_ski (its skis
//      never skipped); a C172 the same on w21 with its wear at 2.5 (code 22, the weather's deepest rut, past the old 0.35 margin;
//      w21 is 1002 m: on w18, the same code but 151 m x 5 m, the pilot rightly rejects the take-off after 34 m - worker gc-2, 27 Dec);
//      and a deliberately LOW bound (the skip 0.5 m under the ceiling) must leave the exact flight where the skip can reach a tyre (w15)
{
  const { loadBuild } = require(path.join(__dirname, '_load_build.js'));
  const specOf = f => JSON.parse(JSON.stringify(loadBuild(path.join(__dirname, '..', 'builds', f)).spec));
  const c172 = specOf('cessna172r_2026-11-08.json'), cub = specOf('cub_2026-09-20.json');
  cub.gear = cub.gear || {}; cub.gear.ski = { kind: 'wheel', L: 1.5, W: 0.3, third: {} };
  const EXACT = fn => { const was = process.env.FLYDIY_EXACT_GROUND; process.env.FLYDIY_EXACT_GROUND = '1'; try { return fn(); } finally { if (was === undefined) delete process.env.FLYDIY_EXACT_GROUND; else process.env.FLYDIY_EXACT_GROUND = was; } };
  // the start: the line-up the pilot's own taxi ends on (placeAtLineup, as _radialdiv / _destto), the engine running, the
  // pilot flying the take-off from the hold; 3 m over the ground the pilot lets go and the throttle closes (the controls
  // held as it left them) down to the touchdown, then 5 s of the roll. `ref`: a flight to stop at the first frame off it
  const hop = (spec, id, scales, mode, margin, ref) => {
    const run = () => {
      const def = C.buildGen(C.genMigrateSpec(JSON.parse(JSON.stringify(spec))));
      if (margin !== undefined) def.params.gcMargin = margin;
      const W = gcWorld();
      W.setWearScales(scales || null);
      const a = W.aerodromes.find(q => q.id === id), site = C.siteOf(id);
      const sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance();
      C.placeAtStand(sim, a, site.stand); C.seatOnGround(sim, (x, z) => W.terrainH(x, z), def.refs);
      const q = C.makePilot(sim, def, W, {}); q.setRoute(a, a); q.departFrom(a, a, site); const pose = q.lineupPose();
      sim.reset(0); if (sim.stance) sim.stance(); C.placeAtLineup(sim, a, pose, W, def.refs);
      if (sim.setEngine && sim.eng) for (let i = 0; i < sim.eng.length; i++) sim.setEngine(i, { key: 'both', running: true });
      let ap = C.makePilot(sim, def, W, { style: 'normal' }); ap.setRoute(a, a); ap.departFrom(a, a, site, { atHold: pose });
      const cg = [], t = Date.now(); let reads = 0, h0 = null, up = -1, down = -1, vUp = 0, vDown = 0, off = -1;
      for (let k = 0; k < 4800; k++) {
        const c = sim.cgPos(), hg = c[1] - W.terrainH(c[0], c[2]); if (h0 === null) h0 = hg;
        if (up < 0 && hg > h0 + 3) { up = k; vUp = sim.out.V || 0; ap = null; }
        if (ap) ap.update(1 / 60); else sim.ctl.thr = 0;
        if (up >= 0 && down < 0 && hg < h0 + 0.05) { down = k; vDown = sim.out.V || 0; }
        sim.step(1 / 60); reads += sim.out.gndSampled || 0;
        const e = sim.cgPos(); cg.push(e[0], e[1], e[2]);
        if (ref && !(Object.is(ref.cg[k * 3], e[0]) && Object.is(ref.cg[k * 3 + 1], e[1]) && Object.is(ref.cg[k * 3 + 2], e[2]))) { off = k; break; }
        if (down >= 0 && k > down + 300) break;
      }
      if (scales) W.setWearScales(null);   // (the shared world: its scales put back - 12b)
      return { cg: Float64Array.from(cg), P: Float64Array.from(sim.p), reads, ms: Date.now() - t, up, down, vUp, vDown, off };
    };
    return mode === 'exact' ? EXACT(run) : run();
  };
  const same = (A, B) => { if (A.cg.length !== B.cg.length || A.P.length !== B.P.length) return false; for (let i = 0; i < A.cg.length; i++) if (!Object.is(A.cg[i], B.cg[i])) return false; for (let i = 0; i < A.P.length; i++) if (!Object.is(A.P[i], B.P[i])) return false; return true; };
  const firstDiff = (A, B) => { const n = Math.min(A.cg.length, B.cg.length); for (let i = 0; i < n; i++) if (!Object.is(A.cg[i], B.cg[i])) return (i / 3 | 0); return n === A.cg.length && n === B.cg.length ? -1 : n / 3 | 0; };
  const W25 = { 20: 2.5, 21: 2.5, 22: 2.5 };
  const cases = [['a C172 at w15', c172, 'w15', null], ['a Cub on skis at tw_ski', cub, 'tw_ski', null], ['a C172 on w21, its wear at 2.5', c172, 'w21', W25]];
  // (the low bound: LOW under the ceiling - the flights see a bound once it is under the ground a wheel stands on, which the tight
  //  ceiling sits 0.1-0.6 m over on these strips; the centimetre itself is rows 1-2's, sampled)
  // (27 Dec: on the worn strip the tyres ride the rough strip's cams, which the solver never skips (row 7's third source row) - no bound,
  //  however low, reaches them there: the box run and worker gc-3, the mutant 0.5 and 0.92 m low the same. The mutant is asked where the
  //  tyres are subject to the skip: the graded strip (w15). The worn case proves the wear's margin with the airframe's nodes)
  const LOW = 0.5;
  let lowRed = 0, zeroRed = 0; const timing = [];
  for (const [name, spec, id, sc] of cases) {
    // (the mutants run against the exact flight and stop at their first frame off it; the margin-free one on the first case only)
    const X = hop(spec, id, sc, 'exact'), N = hop(spec, id, sc), L = hop(spec, id, sc, 'new', -LOW, X), Z = name === cases[0][0] ? hop(spec, id, sc, 'new', 0, X) : X;
    const flew = sc ? N.cg.length >= 3 * 600 && Math.hypot(N.cg[N.cg.length - 3] - N.cg[0], N.cg[N.cg.length - 1] - N.cg[2]) > 100 : N.up > 0 && N.down > N.up;
    verdict(same(N, X) && flew, `${name}: ${sc ? 'rolled ' + Math.hypot(N.cg[N.cg.length - 3] - N.cg[0], N.cg[N.cg.length - 1] - N.cg[2]).toFixed(0) + ' m over the worn strip (no lift-off asked), ' : ''}full power, lift-off (frame ${N.up}, ${N.vUp.toFixed(1)} m/s), the throttle closed, touchdown (frame ${N.down}, ${N.vDown.toFixed(1)} m/s) + 5 s: every frame's cg and every node at the end the exact ground's bits (${same(N, X) ? 'the same' : 'differ from frame ' + firstDiff(N, X)})`);
    // (the skis never skipped: the Cub on skis stands on nodes no bound touches)
    if (spec !== cub && !sc && (L.off >= 0 || !same(L, X))) lowRed++;
    if (Z !== X && (Z.off >= 0 || !same(Z, X))) zeroRed++;
    console.log(`     (the bound ${LOW} m low${spec === cub ? ', the skis never skipped' : sc ? ', the tyres on the rough strip cams never skipped' : ''}: ${L.off < 0 && same(L, X) ? 'the same' : 'leaves it at frame ' + (L.off >= 0 ? L.off : firstDiff(L, X))}${Z !== X ? '; the skip at the ceiling itself, no 3 cm: ' + (Z.off < 0 && same(Z, X) ? 'the same' : 'leaves it at frame ' + (Z.off >= 0 ? Z.off : firstDiff(Z, X))) : ''})`);
    timing.push(`${name} ${N.reads}/${X.reads} reads, ${N.ms}/${X.ms} ms`);
  }
  const skipCases = cases.filter(q => q[1] !== cub && !q[3]).length;
  verdict(lowRed === skipCases, `the deliberately low bound (the skip ${LOW} m under the ceiling) leaves the exact flight in ${lowRed} of the ${skipCases} cases whose tyres the skip can reach (the comparison is live)`);
  console.log(`     (the skip at the ceiling with no 3 cm margin, the first version, on the first case: ${zeroRed ? 'leaves it' : 'the same'})`);
  console.log('     (ground reads and ms, the ceiling / the exact ground: ' + timing.join('; ') + ')');
  // 12b THE SHARED WORLD'S CONTROL, after the worn strip (its wear scales put back): the C172's hop at w15 on the shared world is the
  // hop on a world of its own, to the bit
  { const S = hop(c172, 'w15', null), F = FRESHW(() => hop(c172, 'w15', null));
    verdict(same(S, F), '12b SHARED WORLD: the C172\'s hop at w15 after the worn strip on the shared world, against a world of its own: ' + (same(S, F) ? 'the same bits' : 'DIFFER (frame ' + firstDiff(S, F) + ')')); }
}
// ---- 9 THE WEAR'S MARGIN (Astra's review): with the weather's scale at 2.5 and at 0.3 the ceiling still bounds the ground
lap('row 9');
//      over w18 and w7 (their wear codes 22 and 20)
{
  let bad = 0, n = 0, worst = 0;
  for (const sc of [2.5, 0.3]) {
    WR.setWearScales({ 20: sc, 21: sc, 22: sc });
    for (const id of ['w18', 'w7']) {
      const a = WR.aerodromes.find(q => q.id === id); if (!a) { bad++; continue; }
      const ux = Math.cos(a.hdg), uz = Math.sin(a.hdg);
      for (let k = 0; k < 24; k++) {
        const t = (rnd() * 2 - 1) * a.len / 2, c = (rnd() * 2 - 1) * a.wid / 2, x = a.x + ux * t - uz * c, z = a.z + uz * t + ux * c, w = 6 + rnd() * 10;
        const H = WR.groundMaxRect(x - w / 2, z - w / 2, x + w / 2, z + w / 2);
        for (let q = 0; q < 400; q++) { const h = WR.terrainH(x + (rnd() - 0.5) * w, z + (rnd() - 0.5) * w); n++; if (h > H) { bad++; worst = Math.max(worst, h - H); } }
      }
    }
  }
  WR.setWearScales(null);
  verdict(bad === 0 && n > 30000, `the wear at 2.5 and at 0.3 (w18, w7): ${n} points, ${bad} above the ceiling${bad ? ' (by ' + worst.toFixed(3) + ' m)' : ''}`);
}
// ---- 10 CEIL-GRID (WS-791, * Engines · heat 28 Dec; A0's go): ONE ceiling over the box stood 2.3 m over the ground under a C172 on
//      w17's slope and metres over a plane on the sea, so 84-117 of its 117 nodes read the ground every substep (stand-2b). Where the
//      box's ceiling leaves more than a gear under it, the solver cuts the box into cells of ~2 m, each its own ceiling.
//   10a THE CELLS' BOUND: boxes of a cell's size (1.2-2.6 m) round every aerodrome, the water ones too, both worlds: no point above
//       groundMaxRect, and lowered 1 cm it is red (rows 1-2 at the grid's own size)
//   10b TO THE BIT: a C172 standing (engine idle) at w17 (its slope) and w5, and a C172 crashing on w17 (dived in at 30 m/s: a
//       breaking airframe, pieces that leave their cell and the box within a frame): every frame's cg and every node at the end the
//       bits of the exact ground (FLYDIY_EXACT_GROUND=1, no skip) and of the box's one ceiling (FLYDIY_CEILGRID=0)
//       (the sea is row 11's: there the box's ceiling itself was the coast's to lower - COAST-CEIL - and the grid has nothing to cut)
//   10c THE GAIN: fewer ground reads than the box's one ceiling on each standing case
//   10d THE MUTANT: every cell 0.5 m low (params.cgCellMut) leaves the exact flight standing at w17 (the comparison is live)
//   10e A NORMAL FLIGHT (the C172 at w15: stand, taxi, take-off, climb, 7200 frames): no frame cut in the air (the CG over 5 m - the
//       box's one ceiling leaves no node under it there), and the flight with the grid the bits of the one without (FLYDIY_CEILGRID=0)
//       with no more ground reads. (ceilgrid-1, 28 Dec: the taxi cut 1635 frames - over the apron's grading the box's ceiling leaves
//       more than the gear under it, where the cells are the gain - so the row asks the air, not the whole flight)
// ---- 11 COAST-CEIL (WS-791, A0's second step): the island's ceiling takes the coast's min where the whole rectangle is sea
//   11a THE BOUND: boxes of 1.5-40 m round every water aerodrome and its shore, both worlds: no point above groundMaxRect, lowered
//       1 cm it is red, and never above the coast-blind one (globalThis.FLYDIY_COASTCEIL = 0)
//   11b TO THE BIT: a C172 seated on the ground at mk_sea, SEA and w10 (placeStart, not afloat: at mk_sea and SEA that ground is the sea bed - ceilgrid-7 moved off it, the cg at y -12.4 and -5.5), 600 frames: the exact ground's bits and the coast-blind ceiling's
//   11c THE GAIN: fewer ground reads than the coast-blind ceiling on each sea start
//   11d A LAKE IS NOT THE SEA: seated on the ground at cb_sea (Cabin Lake) and w19 (High Lake), the bits of the exact ground and of the coast-blind
//       ceiling, and the same reads as the coast-blind one - the coast's bound leaves an inland lake alone (its carved bed is the
//       lake law's, 28_island lakeBed: a later step). (ceilgrid-2, 28 Dec: 11c asked cb_sea for a gain - a lake, named "sea")
//   11e THE SHORE (A0): at mk_sea and SEA, the Petrel taxiing out of the water onto the beach and the float Cub drifting into the
//       shore, 900 frames: the exact ground's bits, and the nodes within 0.3 m of the ground
//   12 THE SHARED WORLD (A0 28 Dec: ~50 min, a fresh island a run): every flight runs on one raster-on world, a new sim each;
//       (a) after every run, a C172 standing at w17 and the Petrel onto the beach at mk_sea, (b) after the worn strip (its scales
//       put back) the C172's hop at w15 - each against a world of its own, to the bit
{
  // 10a
  const cells = [];
  for (const a of WR.aerodromes) for (let k = 0; k < 16; k++) {
    const L = (a.len || 300) / 2 + 40, ux = Math.cos(a.hdg || 0), uz = Math.sin(a.hdg || 0);
    const t = (rnd() * 2 - 1) * L, c = (rnd() * 2 - 1) * ((a.wid || 20) / 2 + 20), w = 1.2 + rnd() * 1.4, d = 1.2 + rnd() * 1.4;
    const x = a.x + ux * t - uz * c, z = a.z + uz * t + ux * c;
    cells.push({ tag: a.id, b: [x - w / 2, z - d / 2, x + w / 2, z + d / 2] });
  }
  for (const [W, name] of [[WR, 'raster on'], [W0, 'raster off']]) {
    let bad = 0, n = 0, worst = 0, worstTag = '', seen1cm = 0, fin = 0;
    for (const { tag, b } of cells) {
      const [x0, z0, x1, z1] = b, H = W.groundMaxRect(x0, z0, x1, z1); if (Number.isFinite(H)) fin++;
      let top = -Infinity; const at = (x, z) => { const h = W.terrainH(x, z); n++; if (h > top) top = h; };
      for (let x = x0; x <= x1 + 1e-9; x += 0.1) for (let z = z0; z <= z1 + 1e-9; z += 0.1) at(x, z);
      for (let k = 0; k < 60; k++) at(x0 + rnd() * (x1 - x0), z0 + rnd() * (z1 - z0));
      if (top > H + 1e-6) { bad++; if (top - H > worst) { worst = top - H; worstTag = tag; } }
      if (top > H - 0.01) seen1cm++;
    }
    verdict(bad === 0 && n > 50000 && fin > cells.length / 2, `10a ${name}: the ceiling bounds the ground over cells of 1.2-2.6 m: ${cells.length} cells (${fin} finite), ${n} points, ${bad} above it${bad ? ' (by ' + worst.toExponential(2) + ' m, ' + worstTag + ')' : ''}`);
    verdict(seen1cm > 0, `10a ${name}: lowered by 1 cm it is red on ${seen1cm} cells`);
  }
  // 10b-e
  const { loadBuild } = require(path.join(__dirname, '_load_build.js'));
  const c172 = JSON.parse(JSON.stringify(loadBuild(path.join(__dirname, '..', 'builds', 'cessna172r_2026-11-08.json')).spec));
  lap('row 10');
  const ENV = (k, v, fn) => { const was = process.env[k]; process.env[k] = v; try { return fn(); } finally { if (was === undefined) delete process.env[k]; else process.env[k] = was; } };
  // a case: placed as the game starts it (placeStart: the stand, else the strip's spawn), engine at idle, brake on; `dive`: lifted 12 m
  // and sent in at 30 m/s nose down (a crash - A0's edge: pieces leaving their cell); `mut`: params.cgCellMut
  const run = (id, frames, dive, mut, ref) => {
    const def = C.buildGen(C.genMigrateSpec(JSON.parse(JSON.stringify(c172))));
    if (mut !== undefined) def.params.cgCellMut = mut;
    const W = gcWorld();
    const a = W.aerodromes.find(q => q.id === id), st = C.siteOf(id);
    const sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance();
    C.placeStart(sim, a, st && st.stand ? st.stand : null, W.terrainH, def.refs);
    Object.assign(sim.ctl, { thr: 0, brake: dive ? 0 : 1 });
    if (sim.setEngine && sim.eng) for (let i = 0; i < sim.eng.length; i++) sim.setEngine(i, { key: 'both', running: true });
    if (dive) { const ux = Math.cos(a.hdg), uz = Math.sin(a.hdg); for (let i = 0; i < sim.n; i++) { sim.p[i*3+1] += 12; sim.v[i*3] = 26 * ux; sim.v[i*3+1] = -15; sim.v[i*3+2] = 26 * uz; } }
    const cg = [], t = Date.now(); let reads = 0, cut = 0, off = -1;
    for (let k = 0; k < frames; k++) {
      sim.step(1 / 60); reads += sim.out.gndSampled || 0; if (sim.out.gcCells > 0) cut++;
      const e = sim.cgPos(); cg.push(e[0], e[1], e[2]);
      if (ref && !(Object.is(ref.cg[k * 3], e[0]) && Object.is(ref.cg[k * 3 + 1], e[1]) && Object.is(ref.cg[k * 3 + 2], e[2]))) { off = k; break; }
    }
    const dmg = sim.damage ? sim.damage() : null;
    return { cg: Float64Array.from(cg), P: Float64Array.from(sim.p), reads, cut, ms: Date.now() - t, off, breaks: dmg ? dmg.breaks : null };
  };
  const same = (A, B) => { if (A.cg.length !== B.cg.length || A.P.length !== B.P.length) return false; for (let i = 0; i < A.cg.length; i++) if (!Object.is(A.cg[i], B.cg[i])) return false; for (let i = 0; i < A.P.length; i++) if (!Object.is(A.P[i], B.P[i])) return false; return true; };
  const timing = [];
  for (const [name, id, frames, dive] of [['standing at w17', 'w17', 600, false], ['standing at w5', 'w5', 600, false], ['crashing on w17', 'w17', 900, true]]) {
    const N = run(id, frames, dive), X = ENV('FLYDIY_EXACT_GROUND', '1', () => run(id, frames, dive)), O = ENV('FLYDIY_CEILGRID', '0', () => run(id, frames, dive));
    verdict(same(N, X) && same(N, O) && N.cut > 0, `10b a C172 ${name}, ${frames} frames${dive ? ' (' + N.breaks + ' members broken)' : ''}: every frame's cg and every node at the end the bits of the exact ground (${same(N, X) ? 'the same' : 'DIFFER'}) and of the box's one ceiling (${same(N, O) ? 'the same' : 'DIFFER'}); ${N.cut} frames cut`);
    if (!dive) verdict(N.reads < O.reads, `10c ${name}: ${N.reads} ground reads against the box's ${O.reads} (${(100 * N.reads / Math.max(1, O.reads)).toFixed(0)} %), ${N.ms} ms against ${O.ms} ms (the exact ground ${X.reads} reads, ${X.ms} ms)`);
    else verdict(N.breaks > 0, `10b the crash broke the airframe (${N.breaks} members) - the case reaches the pieces`);
    timing.push(`${name} ${N.ms}/${O.ms}/${X.ms} ms`);
  }
  {
    const X = ENV('FLYDIY_EXACT_GROUND', '1', () => run('w17', 600, false)), M = run('w17', 600, false, 0.5, X);
    verdict(M.off >= 0 || !same(M, X), `10d every cell 0.5 m low leaves the exact flight standing at w17 (${M.off >= 0 ? 'at frame ' + M.off : 'at the end'}) - the comparison is live`);
  }
  {
    // 10e: a normal flight at w15 (stand, taxi, take-off, climb) with the grid and without
    const fly = () => {
      const def = C.buildGen(C.genMigrateSpec(JSON.parse(JSON.stringify(c172))));
      const W = gcWorld();
      const a = W.aerodromes.find(q => q.id === 'w15'), site = C.siteOf('w15');
      const sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance(); C.placeAtStand(sim, a, site.stand);
      const ap = C.makePilot(sim, def, W, { style: 'normal' }); ap.setRoute(a, a); ap.departFrom(a, a, site);
      let cut = 0, cutAir = 0, air = 0, maxH = 0, reads = 0; const cg = [], t = Date.now();
      for (let k = 0; k < 7200; k++) {
        ap.update(1 / 60); sim.step(1 / 60); reads += sim.out.gndSampled || 0;
        const c = sim.cgPos(), h = c[1] - W.terrainH(c[0], c[2]); cg.push(c[0], c[1], c[2]);
        if (sim.out.gcCells > 0) { cut++; if (h > 5) cutAir++; } if (h > 5) air++; if (h > maxH) maxH = h;
      }
      return { cg: Float64Array.from(cg), P: Float64Array.from(sim.p), cut, cutAir, air, maxH, reads, ms: Date.now() - t };
    };
    const N = fly(), O = ENV('FLYDIY_CEILGRID', '0', fly);
    verdict(N.cutAir === 0 && N.air > 300, `10e the C172 at w15, stand, taxi, take-off and climb (7200 frames, ${N.air} over 5 m, up to ${N.maxH.toFixed(0)} m): ${N.cutAir} frames cut in the air (${N.cut} on the ground)`);
    verdict(same(N, O) && N.reads <= O.reads, `10e and the flight the bits of the box's one ceiling (${same(N, O) ? 'the same' : 'DIFFER'}): ${N.reads} ground reads against ${O.reads}, ${N.ms} ms against ${O.ms} ms`);
  }
  console.log('     (10: ms grid / the box\'s one ceiling / the exact ground: ' + timing.join('; ') + ')');
  // ---- 11 COAST-CEIL
  lap('row 11');
  const OFFC = fn => { const was = globalThis.FLYDIY_COASTCEIL; globalThis.FLYDIY_COASTCEIL = 0; try { return fn(); } finally { if (was === undefined) delete globalThis.FLYDIY_COASTCEIL; else globalThis.FLYDIY_COASTCEIL = was; } };
  {
    const sea = [];
    for (const a of WR.aerodromes) {
      if (a.kind !== 'water') continue;
      const L = (a.len || 600) / 2 + 150, ux = Math.cos(a.hdg || 0), uz = Math.sin(a.hdg || 0);
      for (let k = 0; k < 40; k++) {
        const t = (rnd() * 2 - 1) * L, c = (rnd() * 2 - 1) * ((a.wid || 60) / 2 + 150), w = 1.5 + rnd() * (k % 3 === 0 ? 38 : 10), d = 1.5 + rnd() * 10;
        const x = a.x + ux * t - uz * c, z = a.z + uz * t + ux * c;
        sea.push({ tag: a.id, b: [x - w / 2, z - d / 2, x + w / 2, z + d / 2] });
      }
    }
    for (const [W, name] of [[WR, 'raster on'], [W0, 'raster off']]) {
      let bad = 0, n = 0, worst = 0, worstTag = '', seen1cm = 0, above = 0, lower = 0;
      for (const { tag, b } of sea) {
        const [x0, z0, x1, z1] = b, H = W.groundMaxRect(x0, z0, x1, z1), Ho = OFFC(() => W.groundMaxRect(x0, z0, x1, z1));
        if (H > Ho) above++; if (H < Ho) lower++;
        const st = (x1 - x0) * (z1 - z0) > 400 ? 0.5 : 0.25; let top = -Infinity;
        const at = (x, z) => { const h = W.terrainH(x, z); n++; if (h > top) top = h; };
        for (let x = x0; x <= x1 + 1e-9; x += st) for (let z = z0; z <= z1 + 1e-9; z += st) at(x, z);
        for (let k = 0; k < 80; k++) at(x0 + rnd() * (x1 - x0), z0 + rnd() * (z1 - z0));
        if (top > H + 1e-6) { bad++; if (top - H > worst) { worst = top - H; worstTag = tag; } }
        if (top > H - 0.01) seen1cm++;
      }
      verdict(bad === 0 && n > 50000 && sea.length > 100, `11a ${name}: the ceiling bounds the ground over ${sea.length} boxes round the water aerodromes, ${n} points, ${bad} above it${bad ? ' (by ' + worst.toExponential(2) + ' m, ' + worstTag + ')' : ''}`);
      verdict(seen1cm > 0, `11a ${name}: lowered by 1 cm it is red on ${seen1cm} boxes`);
      verdict(above === 0 && lower > sea.length / 4, `11a ${name}: never above the coast-blind ceiling, lower on ${lower} of ${sea.length} boxes`);
    }
    const timingC = [];
    for (const [id, lake] of [['mk_sea', false], ['SEA', false], ['w10', false], ['cb_sea', true], ['w19', true]]) {
      if (!WR.aerodromes.find(q => q.id === id)) { verdict(false, `11b ${id}: no such aerodrome`); continue; }
      const N = run(id, 600, false), X = ENV('FLYDIY_EXACT_GROUND', '1', () => run(id, 600, false)), O = OFFC(() => run(id, 600, false));
      if (lake) {
        verdict(same(N, X) && same(N, O) && N.reads === O.reads, `11d a C172 seated on the ground at the lake ${id}, 600 frames: the bits of the exact ground (${same(N, X) ? 'the same' : 'DIFFER'}) and of the coast-blind ceiling (${same(N, O) ? 'the same' : 'DIFFER'}), ${N.reads} ground reads against ${O.reads} - the coast's bound leaves a lake alone`);
        timingC.push(`${id} (lake) ${N.ms}/${O.ms}/${X.ms} ms`); continue;
      }
      verdict(same(N, X) && same(N, O), `11b a C172 seated on the ground at ${id}, 600 frames: every frame's cg and every node at the end the bits of the exact ground (${same(N, X) ? 'the same' : 'DIFFER'}) and of the coast-blind ceiling (${same(N, O) ? 'the same' : 'DIFFER'})`);
      verdict(N.reads < O.reads, `11c seated at ${id}: ${N.reads} ground reads against the coast-blind ${O.reads} (${(100 * N.reads / Math.max(1, O.reads)).toFixed(0)} %), ${N.ms} ms against ${O.ms} ms (the exact ground ${X.ms} ms)`);
      timingC.push(`${id} ${N.ms}/${O.ms}/${X.ms} ms`);
    }
    console.log('     (11: ms coast-ceil / coast-blind / the exact ground: ' + timingC.join('; ') + ')');
    lap('row 11e');
    // 11e THE SHORE (A0 28 Dec: where a wrong sea bound would show): at the sea starts, the nearest shore (the first ground over
    // 0.2 m along 36 bearings from the lane); the amphibian (the Petrel) set on the water 8 m off it (ceilgrid-10: with no rudder held it turns of itself at a third of its throttle, its nose 139 deg off the bearing by frame 900, and its arc ran at most 8.3 m toward the shore - from 35 m and 20 m it never reached the beach at mk_sea; from 8 m it has about 5 m to taxi, its bow some 4 m off the shore), heading in, at a third of its
    // throttle - it taxis out of the water onto the beach; and the float Cub, engine off, 20 m off it, drifting in at 3 m/s - a hull
    // into the shore. 900 frames each: every frame's cg and every node at the end the bits of the exact ground (ceilgrid-4b: no
    // coast-blind leg - 11b holds that A/B at the sea starts - the gate passed 3000 s), and the nodes came within 0.3 m of the ground (the shore reached)
    const cardOf = f => JSON.parse(JSON.stringify(loadBuild(path.join(__dirname, '..', 'builds', f)).spec));
    const PETREL = cardOf('candidates/superpetrel_V4_2.json'), FLOATS = cardOf('pa18_floats_2026-10-23.json');
    const shoreOf = (W, a) => { let best = null;
      for (let k = 0; k < 36; k++) { const ux = Math.cos(k * Math.PI / 18), uz = Math.sin(k * Math.PI / 18);
        for (let d = 20; d <= 800; d += 5) { const h = W.terrainH(a.x + ux * d, a.z + uz * d);
          if (h > 0.2) { if (!best || d < best.d) best = { d, ux, uz }; break; } } }
      return best; };
    const shore = (spec, id, thr, v0, off) => {
      const def = C.buildGen(C.genMigrateSpec(JSON.parse(JSON.stringify(spec))));
      const W = gcWorld();
      const a = W.aerodromes.find(q => q.id === id), S = shoreOf(W, a);
      if (!S) return { err: 'no shore within 800 m of ' + id };
      // placed as the game starts a hydro aeroplane on a water lane (sim_host place: placeAtAerodrome alone - no stance, no seat:
      // ceilgrid-7 found placeStart with terrainH seating them on the sea bed 5-12 m down, the water throwing them out at 1e5 m/s)
      const sim = C.makeSim(def, W); sim.reset(0);
      C.placeAtAerodrome(sim, a);
      // turned about its cg to head in (its nose: +x of the build, as placeAtAerodrome's heading reads it), moved to `off` m off the shore
      const c0 = sim.cgPos(), hd = Math.atan2(S.uz, S.ux), h0 = a.hdg || 0, dth = hd - h0, cs = Math.cos(dth), sn = Math.sin(dth);
      const tx = a.x + S.ux * (S.d - off), tz = a.z + S.uz * (S.d - off);
      for (let i = 0; i < sim.n; i++) { const dx = sim.p[i*3] - c0[0], dz = sim.p[i*3+2] - c0[2];
        sim.p[i*3] = tx + dx * cs - dz * sn; sim.p[i*3+2] = tz + dx * sn + dz * cs; sim.v[i*3] = v0 * S.ux; sim.v[i*3+1] = 0; sim.v[i*3+2] = v0 * S.uz; }
      Object.assign(sim.ctl, { thr, brake: 0 });
      if (thr > 0 && sim.setEngine && sim.eng) for (let i = 0; i < sim.eng.length; i++) sim.setEngine(i, { key: 'both', running: true });
      // the start ON the water: the cg's height over the surface there (ceilgrid-7: -12.4 m at mk_sea, -5.5 m at SEA)
      const wl = typeof W.waterH === 'function' ? W.waterH(tx, tz) : 0, cgUp = sim.cgPos()[1] - (Number.isFinite(wl) ? wl : 0);
      const cg = []; let reads = 0, near = Infinity, vmax = 0, thrown = -1; const t = Date.now();
      for (let k = 0; k < 900; k++) { sim.step(1 / 60); reads += sim.out.gndSampled || 0; const e = sim.cgPos(); cg.push(e[0], e[1], e[2]);
        if (k % 10 === 9) for (let i = 0; i < sim.n; i++) { const g = sim.p[i*3+1] - W.terrainH(sim.p[i*3], sim.p[i*3+2]); if (g < near) near = g; }
        // a thrown aeroplane (a node over 150 m/s or not a number) ends the leg red here: its next frame's box would span kilometres
        // and the ceiling's walk (grLatticeMax, up to 4096 m a side) took the gate past its cap (ceilgrid-4/6: 11e never ended)
        for (let i = 0; i < sim.n; i++) { const s2 = sim.v[i*3] * sim.v[i*3] + sim.v[i*3+1] * sim.v[i*3+1] + sim.v[i*3+2] * sim.v[i*3+2]; if (!(s2 <= vmax * vmax)) vmax = Math.sqrt(s2); }
        if (!(vmax <= 150)) { thrown = k; break; } }
      return { cg: Float64Array.from(cg), P: Float64Array.from(sim.p), reads, near, ms: Date.now() - t, shore: S.d, cgUp, vmax, thrown };
    };
    const sane = N => N.thrown < 0 && N.cgUp > -2 && N.cgUp < 3;
    const saneTxt = N => `the cg ${N.cgUp.toFixed(2)} m over the water at the start (-2..3), the fastest node ${Number.isFinite(N.vmax) ? N.vmax.toFixed(1) : N.vmax} m/s (${N.thrown < 0 ? '<= 150' : 'THROWN at frame ' + N.thrown})`;
    for (const id of ['mk_sea', 'SEA']) for (const [name, spec, thr, v0, off] of [['the Petrel taxiing out onto the beach', PETREL, 0.33, 0, 8], ['the float Cub drifting into the shore', FLOATS, 0, 3, 20]]) {
      const N = shore(spec, id, thr, v0, off);
      if (N.err) { verdict(false, `11e ${id}: ${N.err}`); continue; }
      const X = ENV('FLYDIY_EXACT_GROUND', '1', () => shore(spec, id, thr, v0, off));   // (ceilgrid-4b: against the exact ground alone, 900 frames - A0's ask; the gate passed 3000 s)
      verdict(sane(N) && same(N, X) && N.near < 0.3, `11e ${id}, ${name} (the shore ${N.shore} m from the lane), 900 frames: ${saneTxt(N)}; the bits of the exact ground (${same(N, X) ? "the same" : "DIFFER"}); the nodes came within ${N.near.toFixed(2)} m of the ground (< 0.3: the shore reached); ${N.reads} reads, ${N.ms} / ${X.ms} ms`);
    }
    // 12a THE SHARED WORLD'S CONTROL, after every run on it (rows 1-11e): a C172 standing at w17 and the Petrel onto the beach at mk_sea on
    // the shared world, each against a world of its own, to the bit
    { const S1 = run('w17', 600, false), F1 = FRESHW(() => run('w17', 600, false)), S2 = shore(PETREL, 'mk_sea', 0.33, 0, 8), F2 = FRESHW(() => shore(PETREL, 'mk_sea', 0.33, 0, 8));
      verdict(same(S1, F1) && !S2.err && sane(S2) && same(S2, F2),'12a SHARED WORLD: after every run on it, a C172 standing at w17 (' + (same(S1, F1) ? 'the same bits' : 'DIFFER') + ') and the Petrel onto the beach at mk_sea (' + (S2.err ? S2.err : same(S2, F2) ? 'the same bits' : 'DIFFER') + ') against a world of its own; ' + S1.ms + ' / ' + F1.ms + ' ms'); }
  }
}
// ---- 7 the source
lap('row 7');
{
  const S = fs.readFileSync(path.join(__dirname, '..', 'src', 'core', '27_premises.js'), 'utf8');
  verdict(/if \(!grOn \|\| groundCeilOff\(\)\) return old;\s*const t = grLatticeMax\(ax, az, bx, bz, B\);\s*return t < old \? t : old;/.test(S), 'hMaxRect: the lattice\'s ceiling only under the raster, the lower of the two, the off switch first');
  verdict(/process\.env\.FLYDIY_GROUNDCEIL === '0'/.test(S) && /globalThis\.FLYDIY_GROUNDCEIL === 0/.test(S), 'FLYDIY_GROUNDCEIL=0 (node) / FLYDIY_GROUNDCEIL = 0 (a page) turn it off');
  const V = fs.readFileSync(path.join(__dirname, '..', 'src', 'core', '30_solver.js'), 'utf8');
  // (CEIL-GRID, 28 Dec: the node in the box first, then over its cell's ceiling or the box's - the same exclusions, the same 3 cm)
  verdict(/hbH = H \+ GC_MARGIN \+ 1e-6/.test(V) && /P_\.gcMargin : 0\.03;/.test(V) && /hbLive && \(SKI === null \|\| SKI\.of\[i\] < 0\) && \(!envLive \|\| ENVK\[i\] < 0 \|\| ENVL\[ENVK\[i\]\] === 0\) && p\[i3\] >= hbX0 && p\[i3\] <= hbX1 && p\[i3\+2\] >= hbZ0 && p\[i3\+2\] <= hbZ1 && p\[i3\+1\] - rC\[i\] > \(hbGrid \? hbCell\(p\[i3\], p\[i3\+2\]\) : hbH\)/.test(V), 'the solver: the skip 3 cm over the ceiling (the box\'s, or its cell\'s), never a ski node nor a tyre on the rough strip\'s cams');
  verdict(/const Hc = GM\(ax - CG_EPS, az - CG_EPS, bx \+ CG_EPS, bz \+ CG_EPS\), hc = Hc \+ GC_MARGIN \+ 1e-6 - CG_MUT;\s*hbG\[j \* hbKx \+ k\] = Number\.isFinite\(Hc\) && hc < hbH \? hc : hbH;/.test(V) && /process\.env\.FLYDIY_CEILGRID === '0'/.test(V),
    'CEIL-GRID: each cell\'s ceiling is groundMaxRect over the cell grown by CG_EPS, + the 3 cm, never above the box\'s; FLYDIY_CEILGRID=0 the off switch');
  const I = fs.readFileSync(path.join(__dirname, '..', 'src', 'core', '28_island.js'), 'utf8');
  verdict(/const seaFloor = sd => \{ const t = Math\.min\(1, -sd \/ 500\); return -5\.0 - 9\.0 \* t \* t \* \(3 - 2 \* t\); \};/.test(I) && /if \(!\(sd < 0\)\) return m;\s*const f = seaFloor\(sd\) \+ 1e-6;/.test(I) && /process\.env\.FLYDIY_COASTCEIL === '0'/.test(I),
    'COAST-CEIL: the island\'s ceiling takes seaFloor(the rectangle\'s highest coast) only where that is under 0, the sea floor\'s law the one it bounds (non-decreasing in sd); FLYDIY_COASTCEIL=0 the off switch');
  const Wd = fs.readFileSync(path.join(__dirname, '..', 'src', 'core', '20_world.js'), 'utf8');
  verdict(/let dev = 0\.35; for \(const c of \[20, 21, 22\]\) \{ const d = Math\.abs\(wearScale\(c\) - 1\); if \(d > dev\) dev = d; \}/.test(Wd), 'the world: the wear margin is the live scales\' own, never under 0.35');
  const M = fs.readFileSync(path.join(__dirname, '..', 'src', 'core', '26b_strip_micro.js'), 'utf8');
  verdict(/stoneMax: K\.rocks > 0 \? STONE_H \* 0\.27 : 0/.test(M) && /big \? 0\.07 \+ 0\.2 \* e \* e/.test(M), 'the strip field\'s stoneMax is STONE_H x 0.27, the largest stone radius rockIn gives (0.07 + 0.2)');
}
console.log(`(${((Date.now() - t0) / 1000).toFixed(1)} s)`);
console.log('GATE GROUNDCEIL: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);
