#!/usr/bin/env node
// _lakebed_check.js — GATE LAKEBED (LAKE-HOLES G1335-G1339, the user 2026-10-03): NO LAKE EDGE HAS A GAP.
//
// The lakes were made by CUTTING the ground: every island ground program discarded its fragments a metre inside the lake
// field, and wherever the shore stood over the water the eye saw a vertical gap between the ground's cut edge and the
// flat water (the clear colour through it, worst on far shores). Now the lakebed is CARVED (28_island.js lakeBed, taken
// by makeWorld's terrainH and by the far terrain's patches) and the ground is drawn whole. This gate holds that:
//
//   1. THE CUT IS GONE. No island ground program discards for the lake field (the near ring, the fine tiles, the twin
//      under the premises, the far terrain - one hook makes them all, render_world.js islandGroundHookFor); the far
//      terrain is one material again (no lake-free `|dry` twin); its patches take the bed as they take the sea's shelf;
//      the ring and the fine tiles read world.terrainH (which carries the bed), the fine tiles at a shore too (their blend
//      back to the ring's chords within 30 m of a lake is gone: those chords stood over the water inside the line).
//   2. THE BED (Jolene with its premises, tools/island_node.js). The law: under the level from the line in (`edge` at
//      the line, `depth` by `shoreW`), the bank sloped down to it, only ever lowering the ground. For every drawn lake
//      (the renderer's own field copy lakeR and its quad rules, LIFTED from render_world.js; the quad's level lakeY as
//      the renderer takes it, the median of the physics' waterH): every field texel more than a metre inside the line
//      has its ground UNDER the drawn water - the old cut's census (the raw ground over the drawn water there, i.e. the
//      height of the gap the cut showed) is printed beside it; a lake the premises filled keeps no texel (G753).
//   3. THE EDGE WALK. Along every drawn lake's line (each field texel on the line, the field's gradient for the normal):
//      the ground is continuous across it (no step a 0.1 m walk from 6 m out to 6 m in shows more than the raw DEM's own
//      plus 0.5 m: where two lakes' beds meet the step is their levels' difference, 0.43 m the worst on Jolene), it is
//      under the drawn water 2 m in, and the physics agrees (waterH over terrainH there: the floats
//      ride what is drawn).
//
//   4. THE BANK SHELVES (SHORES G1500): never cut more than LAKE_BED.cap under LAKE-HOLES' bank, continuous over the
//      bank's reach, and 2-4 m out of the line the ground within 1.5 m of the water (the shelf) where the DEM stood over it.
//
//   node tools/_lakebed_check.js   -> "GATE LAKEBED: PASS|FAIL", exit 1 on FAIL
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
let fails = 0;
const ok = (c, msg, extra) => { console.log((c ? '  ok   ' : '  FAIL ') + msg + (extra !== undefined ? '  (' + extra + ')' : '')); if (!c) fails++; };
const RW = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'render_world.js'), 'utf8');
const lift = (src, a, b) => { const i = src.indexOf(a), j = i < 0 ? -1 : src.indexOf(b, i + a.length); return i < 0 || j < 0 ? null : src.slice(i, j); };
console.log('GATE LAKEBED');

// ---- 1. the cut is gone ----------------------------------------------------------------------------------------
{
  const hook = lift(RW, '      const islandGroundHookFor = (side, rock, mir) => sh => {', '      islandGroundHook = islandGroundHookFor(-1, true);');   // (mir: THE MIRROR'S PLAIN GROUND, water 28 Dec - the plain text, the same hook)
  ok(!!hook, '1 the island ground hook found (islandGroundHookFor(side, rock, mir): no `dry` twin)');
  if (hook) {
    const disc = (hook.match(/discard/g) || []).length;
    ok(!/lsd\s*>\s*[0-9.]+\)\s*discard/.test(hook) && !/gLake\([^)]*\)[^;]*discard/.test(hook), '1 no ground program discards for the lake field');
    // (MASTER-GREEN 22 Nov: ROCK-STUDY d98560831, train L40f - the user: "go for faithful V1 implementation" - narrowed the
    // ring's discard to the plain ground, `&& vRM.w < 1.5`: the rock's relief wears the ground's material and is kept inside
    // the disc. Still two discards, still the fine disc's two; the row reads the line as it is now)
    // (MASTER-GREEN 23 Nov, on L40J: PERF-CODEX's shared ground program writes the SAME two discards a second time, behind a
    // uniform instead of a compile-time side - `if (uGroundDiscSide < 0.0) { <the ring's> } else <the tile's>`. Four textual
    // discards, two forms of the fine disc's two: the row holds the shared form whole, the per-side form, and the count)
    const SHARED = "if (uGroundDiscSide < 0.0) { if (uFine.z > 0.0 && distance(vWPi.xz, uFine.xy) < uFine.z && vRM.w < 1.5) discard; } else if (distance(vWPi.xz, uFine.xy) > uFine.z) discard;";
    ok(disc === 4 && hook.includes(SHARED) && hook.includes("side < 0 ? 'if (uFine.z > 0.0 && distance(vWPi.xz, uFine.xy) < uFine.z && vRM.w < 1.5) discard;\\n' : side > 0 ? 'if (distance(vWPi.xz, uFine.xy) > uFine.z) discard;\\n' : ''"),
      '1 the hook\'s only discards are the fine disc\'s (the near ring inside it, a fine tile outside it)', disc + ' discard(s)');
  }
  ok(!/OuterDry|outer-dry|\|dry/.test(RW), '1 the far terrain is one material (the lake-free twin and its quadrant split are gone)');
  ok(RW.includes('const seaFloor = world.island.seaFloor, lakeBed = world.island.lakeBed,') && RW.includes('if (lakeBed) { const b = lakeBed(x, z, y); if (b < y) y = b; }'),
    '1 the far terrain\'s patches take the carved bed (the asset is the raw DEM)');
  // (train 28: METLA-LOAD's ring reads the build read gB = world.terrainHBuild || world.terrainH - accepted only while the
  // build read carves the bed too, 20_world.js lakeCarve on both paths)
  const W20 = fs.readFileSync(path.join(__dirname, '..', 'src', 'core', '20_world.js'), 'utf8');
  const buildCarves = /function terrainHBuild\(x, z\) \{[\s\S]{0,400}lakeCarve\(/.test(W20) && /if \(LAKE_BED\) h = lakeCarve\(/.test(W20);
  ok((RW.includes('posA.setY(i, world.terrainH(posA.getX(i), posA.getZ(i)));') || (RW.includes('posA.setY(i, gB(posA.getX(i), posA.getZ(i)));') && RW.includes('const gB = world.terrainHBuild || world.terrainH;') && buildCarves)) && RW.includes('const H = (x, z) => world.terrainH(x, z) - groundSink(x, z);'),
    '1 the near ring and the fine tiles sample world.terrainH (the carved ground)');
  ok(!/sm\(-30, -6, lakeSD\(x, z\)\)/.test(RW) && RW.includes('pos[k * 3] = x; pos[k * 3 + 1] = H(x, z); pos[k * 3 + 2] = z;'),
    '1 the fine tiles are the carved surface at a shore too (no blend back to the ring\'s 17.6 m chords within 30 m of a lake)');
}

// ---- 2. the bed ------------------------------------------------------------------------------------------------
require(path.join(ROOT, 'tools', 'flight_core.js'));
let IN = null; try { IN = require(path.join(ROOT, 'tools', 'island_node.js')); } catch (e) {}
const fx = fs.readFileSync(path.join(ROOT, 'tools', 'fixtures', 'island_jolene.json'), 'utf8');
let W = null; try { W = IN && IN.islandWorld('jolene', { premises: fx }); } catch (e) { console.log('  (island: ' + e.message + ')'); }
ok(!!W, '2 Jolene composed with its premises (island_node)');
const blkR = lift(RW, '    const LAKE_DRY = ', '    let lakeRPre = null;') + lift(RW, '    const lakeR = (() => {', '    let islandTex = null');
const blkS = lift(RW, '        const lakeTexels = L => {', '        let filled = 0;');
const blkY = lift(RW, '          const cx = (L.x0 + L.x1) / 2, cz = (L.z0 + L.z1) / 2, qx = (L.x1 - L.x0) / 4, qz = (L.z1 - L.z0) / 4;', '          g.translate(cx, lakeY, cz);');
ok(!!blkR && !!blkS && !!blkY, '2 the renderer\'s lake field, quad rules and quad level found in render_world.js (lakeR, lakeTexels .. isSea, lakeY)');
if (W && blkR && blkS && blkY) {
  const I = W.island, G = I.grid, LB = I.LAKE_BED;
  const haveBed = typeof I.lakeBed === 'function' && typeof I.lakeBed.levelAt === 'function';
  ok(haveBed && LB && LB.edge > 0 && LB.depth > LB.edge && LB.shoreW > 0, '2 the island carries the bed and its law',
    LB && ('edge ' + LB.edge + ' m at the line, ' + LB.depth + ' m by ' + LB.shoreW + ' m in, the bank to ' + LB.bank + ' m out'));
  if (haveBed) {
  const env = new Function('ISLA', 'world', 'console', blkR + '\n' + blkS + '\nreturn { lakeR, lakeRsd, lakeTexels, isSea };')(I, W, { log: () => {} });
  const lakeYOf = new Function('world', 'L', blkY + '\nreturn lakeY;').bind(null, W);
  // the island's raw ground (no bed): the base world's, under the same premises - the old cut's census
  const B = W.premises.base, O = W.premises.overlay;
  const rawH = (x, z) => { const b = B.terrainH(x, z); return O && O.terrainH ? O.terrainH(x, z, b) : b; };
  let drawn = 0, filled = 0, sea = 0, tex = 0, over = 0, prem = 0, worstOver = -Infinity, oldGap = 0, oldWorst = 0, oldLakes = 0;
  const drawnL = [];
  for (const L of I.lakes) {
    if (L.level <= 0.2 || L.cells < 3) continue;
    if (env.isSea(L)) { sea++; continue; }
    if (!env.lakeTexels(L).inside) { filled++; continue; }
    const y = lakeYOf(L); drawn++; drawnL.push([L, y]);
    const i0 = Math.max(0, Math.floor((L.x0 - G.x0) / G.cell)), i1 = Math.min(G.w - 1, Math.ceil((L.x1 - G.x0) / G.cell));
    const j0 = Math.max(0, Math.floor((L.z0 - G.z0) / G.cell)), j1 = Math.min(G.h - 1, Math.ceil((L.z1 - G.z0) / G.cell));
    let hadGap = false;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = G.x0 + (i + 0.5) * G.cell, z = G.z0 + (j + 0.5) * G.cell;
      if (env.lakeRsd(x, z) < 1) continue;
      // (the texel's own lake: the one that owns its bed - 28_island lakeBed, one lake a texel; a pond's box inside a big
      // lake's is the pond's water, not the big lake's)
      if (I.lakeBed.levelAt(x, z) !== y) continue;
      tex++;
      const h = W.terrainH(x, z), d = h - y;
      // (a texel a premises modifier holds - a runway's shoulder over a bank - is the premises' ground, not the bed's)
      if (d > -0.05) { const b0 = B.terrainH(x, z); if (Math.abs(rawH(x, z) - b0) > 1e-9) { prem++; continue; } over++; if (d > worstOver) worstOver = d; }
      const g0 = rawH(x, z) - y; if (g0 > 0.1) { oldGap++; hadGap = true; if (g0 > oldWorst) oldWorst = g0; }
    }
    if (hadGap) oldLakes++;
  }
  console.log('  (drawn lakes ' + drawn + ', filled by the premises ' + filled + ', left to the sea ' + sea + '; ' + tex + ' field texels a metre or more inside a drawn line)');
  console.log('  (THE OLD CUT: the raw ground stood over the drawn water at ' + oldGap + ' of them, in ' + oldLakes + ' lakes, up to ' + oldWorst.toFixed(2) + ' m - the gap the cut showed)');
  ok(over === 0, '2 every texel a metre inside a drawn lake has its ground under the drawn water', over + ' over' + (over ? ', worst ' + worstOver.toFixed(2) + ' m' : '') + '; ' + prem + ' a premises modifier holds over it');
  // (A0 20 Dec: the pond beside 02/20 ended in a flat green wedge with a saw-tooth edge) NO LAKE IS DRAWN OVER GROUND THE PREMISES HOLD
  // ABOVE ITS LEVEL - 13/31's graded side stood 4-20 cm over the pond inside its own line. The drawn field on a 2 m grid, where the water
  // shows (the shader's fade over 0.15), over every lake's box: 471 points before render_world's lakeShoreSteps, up to 3.7 m; 37 with it, at the
  // fade's thin end. The pond itself held apart: 63 before, 7
  {
    let on = 0, atPond = 0, read = 0;
    for (const [L, y] of drawnL) {
      const here = Math.hypot((L.x0 + L.x1) / 2 - 241, (L.z0 + L.z1) / 2 - 599) < 15;
      for (let x = L.x0 - 4; x <= L.x1 + 4; x += 2) for (let z = L.z0 - 4; z <= L.z1 + 4; z += 2) {
        const t = Math.max(0, Math.min(1, (env.lakeRsd(x, z) + 3) / 4)); if (t * t * (3 - 2 * t) <= 0.15) continue;
        const own = I.lakeBed.levelAt(x, z); if (own !== -Infinity && own !== y) continue;
        read++; const h = W.terrainH(x, z); if (h <= y - 0.02 || h <= B.terrainH(x, z) + 0.02) continue;
        on++; if (here) atPond++;
      }
    }
    ok(read > 10000 && on <= 50 && atPond <= 10, '2 no lake is drawn over ground the premises hold above its level (a runway\'s graded side in a pond)', on + ' of ' + read + ' points (<= 50), ' + atPond + ' at 02/20\'s pond (<= 10)');
  }
  const pond = I.lakes.find(L => Math.hypot((L.x0 + L.x1) / 2 - 241, (L.z0 + L.z1) / 2 - 599) < 15);
  // (DECLARED EXCEPTION, the user 14 Oct 02:15 via A0, as _looks_check.js section 2 holds it: rev 28 moved / shortened 02/20 - its grade fills only
  //  the part of the pond under it, 28 field texels stay water, ACCEPTED AS MEASURED. G753's "no texel" was the old runway's; more is red)
  const POND_LEFT = 28;
  ok(!!pond && env.lakeTexels(pond).inside <= POND_LEFT, '2 02/20\'s pond: no more water than the user accepted (rev 28: ' + POND_LEFT + ' texels left - the user\'s ruling, 14 Oct)', pond && ('texels ' + env.lakeTexels(pond).inside));
  // the law itself, at a point: the bed only ever lowers, and it is continuous at the line
  let lower = true; for (let k = 0; k < 4000; k++) { const x = -13000 + ((k * 7919) % 38000), z = -29000 + ((k * 104729) % 38000); if (W.terrainH(x, z) > rawH(x, z) + 1e-9) { lower = false; break; } }
  ok(lower, '2 the bed only ever lowers the ground (every ceiling the codec gives still holds)');

  // ---- 3. the edge walk ----------------------------------------------------------------------------------------
  let pts = 0, steps = 0, worstStep = 0, wetFail = 0, physFail = 0, worstAt = '';
  for (const [L, y] of drawnL) {
    const i0 = Math.max(1, Math.floor((L.x0 - G.x0) / G.cell) - 1), i1 = Math.min(G.w - 2, Math.ceil((L.x1 - G.x0) / G.cell) + 1);
    const j0 = Math.max(1, Math.floor((L.z0 - G.z0) / G.cell) - 1), j1 = Math.min(G.h - 2, Math.ceil((L.z1 - G.z0) / G.cell) + 1);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = G.x0 + (i + 0.5) * G.cell, z = G.z0 + (j + 0.5) * G.cell, s = env.lakeRsd(x, z);
      if (Math.abs(s) > G.cell / 2) continue;   // a texel on the line
      const gx = env.lakeRsd(x + 2, z) - env.lakeRsd(x - 2, z), gz = env.lakeRsd(x, z + 2) - env.lakeRsd(x, z - 2), gl = Math.hypot(gx, gz);
      if (gl < 1e-6) continue;
      const nx = gx / gl, nz = gz / gl, px = x - nx * s, pz = z - nz * s;   // onto the line, the normal pointing in
      if (Math.abs(env.lakeRsd(px, pz)) > 1.5) continue;
      // only this lake's own line (the bed 2 m in is this lake's)
      if (px < L.x0 - 8 || px > L.x1 + 8 || pz < L.z0 - 8 || pz > L.z1 + 8 || I.lakeBed.levelAt(px + nx * 2, pz + nz * 2) !== y) continue;
      pts++;
      // a 0.1 m walk: a slope (the bank's, up to 1.75 at 6 m out) moves under 0.2 m a step; a STEP in the ground is a jump
      let prevC = null, prevR = null;
      for (let t = -6; t <= 6.0001; t += 0.1) {
        const qx = px + nx * t, qz = pz + nz * t, hc = W.terrainH(qx, qz), hr = rawH(qx, qz);
        if (prevC !== null) { const st = Math.abs(hc - prevC) - Math.abs(hr - prevR); if (st > worstStep) { worstStep = st; worstAt = qx.toFixed(0) + ', ' + qz.toFixed(0); } if (st > 0.5) steps++; }
        prevC = hc; prevR = hr;
      }
      const ix = px + nx * 2, iz = pz + nz * 2, hi = W.terrainH(ix, iz);
      if (env.lakeRsd(ix, iz) > 1.5 && hi > y - 0.05 && Math.abs(rawH(ix, iz) - B.terrainH(ix, iz)) < 1e-9) wetFail++;
      if (env.lakeRsd(ix, iz) > 1.5 && hi < y - 0.05 && !(W.waterH(ix, iz) >= y - 0.02 && W.waterH(ix, iz) > hi)) physFail++;   // (the physics' surface AT the drawn level, over the ground - MASTER-GREEN 10 Nov: the old "10 cm over the ground" counted rev 28's 7-9 cm shallows by 02/20, where waterH IS the level, as dry)
    }
  }
  ok(pts > 5000, '3 the walk crosses every drawn lake\'s line', pts + ' line points');
  ok(steps === 0, '3 the ground is continuous across every line (no jump over the raw DEM\'s own + 0.5 m on a 0.1 m walk)', steps + ' steps; worst +' + worstStep.toFixed(2) + ' m' + (worstAt ? ' at ' + worstAt : ''));
  ok(wetFail === 0, '3 two metres in, the ground is under the drawn water', wetFail + ' dry');
  ok(physFail === 0, '3 ...and the physics has water there (the floats ride what is drawn)', physFail + ' without');

  // ---- 4. the bank shelves (SHORES G1500) ----------------------------------------------------------------------
  // the bank is a profile (LAKE_BED.prof: a lip, a shelf at the waterline, a 37 deg face) capped at `cap` metres under
  // LAKE-HOLES' bank (s + s^2/16) - never deeper, fading to it at the reach - and continuous over the reach
  if (typeof LB.rise === 'function' && typeof LB.riseOld === 'function' && LB.cap > 0) {
    const LF = I.lake;
    const lakeAt = (x, z) => { const u = (x - G.x0) / G.cell - 0.5, v = (z - G.z0) / G.cell - 0.5; const i = Math.max(0, Math.min(G.w - 2, Math.floor(u))), j = Math.max(0, Math.min(G.h - 2, Math.floor(v)));
      const fu = Math.max(0, Math.min(1, u - i)), fv = Math.max(0, Math.min(1, v - j)), p = j * G.w + i;
      return (((LF[p] * (1 - fu) + LF[p + 1] * fu) * (1 - fv) + (LF[p + G.w] * (1 - fu) + LF[p + G.w + 1] * fu) * fv) - 128) * 4; };
    let bank = 0, over = 0, worstOver = 0, reachSteps = 0, worstReach = 0, shelf = 0, shelfOk = 0;
    for (let j = 1; j < G.h - 1; j++) for (let i = 1; i < G.w - 1; i++) {
      const c = LF[j * G.w + i]; if (c >= 128 || c < 128 - Math.ceil(LB.bank / 4) - 3) continue;
      const x = G.x0 + (i + 0.5) * G.cell, z = G.z0 + (j + 0.5) * G.cell, sd = lakeAt(x, z);
      if (sd >= 0) continue;
      const r = B.terrainH(x, z), gentle = I.lakeBed(x, z);
      if (sd > -LB.bank && gentle < Infinity) {
        bank++;
        const b0 = gentle - LB.rise(-sd), old = Math.min(r, b0 + LB.riseOld(-sd)), h = W.terrainH(x, z);
        if (Math.abs(rawH(x, z) - r) < 1e-9) { const d = old - h - LB.cap; if (d > 0.01) { over++; if (d > worstOver) worstOver = d; } }
        // the shelf: 2-4 m out, where the DEM stood a metre or more over it, the ground is within 1.5 m of the water
        for (const [ox, oz] of [[-2.5, -2.5], [2.5, -2.5], [-2.5, 2.5], [2.5, 2.5]]) {   // (quarter points: a centre's field is a multiple of 4 m)
          const qx = x + ox, qz = z + oz, qs = lakeAt(qx, qz), qg = I.lakeBed(qx, qz);
          if (!(-qs > 2 && -qs < 4) || !(qg < Infinity) || Math.abs(rawH(qx, qz) - B.terrainH(qx, qz)) > 1e-9) continue;
          const q0 = qg - LB.rise(-qs) + LB.edge;   // the water's level there
          if (B.terrainH(qx, qz) > q0 + 1.5) { shelf++; if (W.terrainH(qx, qz) - q0 < 1.5) shelfOk++; }
        }
      }
      // over the reach: a 0.25 m walk out of the lake, the carved ground's change beyond the raw's own
      if (sd < -LB.bank + 3 && sd > -LB.bank - 3) {
        const e = 1.5, gx = lakeAt(x + e, z) - lakeAt(x - e, z), gz = lakeAt(x, z + e) - lakeAt(x, z - e), gl = Math.hypot(gx, gz); if (gl < 1e-6) continue;
        const nx = -gx / gl, nz = -gz / gl; let pc = null, pr = null;
        for (let t = -3; t <= 3; t += 0.25) { const qx = x + nx * t, qz = z + nz * t, hc = W.terrainH(qx, qz), hr = rawH(qx, qz);
          if (pc !== null) { const st = Math.abs(hc - pc) - Math.abs(hr - pr); if (st > worstReach) worstReach = st; if (st > 0.5) reachSteps++; }
          pc = hc; pr = hr; }
      }
    }
    console.log('  (the bank: ' + bank + ' texels within ' + LB.bank + ' m out of a lake line; the shelf 2-4 m out under a bank: ' + shelfOk + ' of ' + shelf + ' within 1.5 m of the water)');
    ok(over === 0, '4 the bank never cuts more than `cap` (' + LB.cap + ' m) under the LAKE-HOLES bank (s + s^2/16)', over + ' over' + (over ? ', worst ' + worstOver.toFixed(2) + ' m' : ''));
    ok(reachSteps === 0, '4 the ground is continuous over the bank reach (no jump over the raw DEM own + 0.5 m on a 0.25 m walk)', reachSteps + ' steps; worst +' + worstReach.toFixed(2) + ' m');
    ok(shelf > 100 && shelfOk / shelf > 0.9, '4 the bank shelves into the water (2-4 m out, under a bank a metre and a half over the water: the ground within 1.5 m of it)', shelfOk + ' of ' + shelf);
  } else ok(false, '4 the bank law carries its profile, the LAKE-HOLES reference and the cap (28_island LAKE_BED.rise / riseOld / cap)');
  }
}
console.log('GATE LAKEBED: ' + (fails ? 'FAIL (' + fails + ')' : 'PASS'));
process.exit(fails ? 1 : 0);
