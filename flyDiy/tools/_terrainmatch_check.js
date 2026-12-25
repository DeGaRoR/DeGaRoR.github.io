#!/usr/bin/env node
// _terrainmatch_check.js - GATE TERRAINMATCH (G2115-G2119, TERRAIN-MATCH): THE DRAWN GROUND IS THE SOLVER'S WHERE WHEELS AND
// WRECKAGE TOUCH, at every Jolene aerodrome, on the gamer and potato budgets - and no budget's triangles grew to get there.
//
// The finding (DMG-SETTLE G2044, tools/dmg_settle_terrain.js): the drawn ground sat under the solver's (world.terrainH, the
// premises raster) by a median 3.2 cm, 5-13 cm at a site's worst, 0.4-0.7 m at three over-runs. tools/terrain_match.js
// measures the page's stack (the pavement, the premises' patch at its 2 m level, the fine tiles, the far terrain, and the 1 m
// contact tier under the aeroplane: src/viewer/ground_tier.js) at every stand, strip, lane and over-run, names each cause, and
// sets the aeroplanes on the stands. Held here, on the shipped sources:
//   1. THE SITES, both budgets: p95 within 5 mm and the worst within 30 mm everywhere off a crease or a step of terrainH itself
//      (a cut's bank, a DEM seam, the coast: no surface drawn through one meets it) - ALLOW below names the two that are not;
//      the over-runs on the patch, its border (the tuck, the far terrain) nowhere in them.
//   2. THE WHEELS: the user's Cub (builds/cub_2026-09-20_corrected.json), the Jodel, the metal Cessna settled at every stand -
//      the drawn ground under every wheel within 11 mm of terrainH.
//   3. THE LAWS, by unit: the near level's sink (render_premises sinkNear) only where the 1-ring is under the opaque interior;
//      a pavement's lift off over another pavement's interior (pavement.js liftOver); a strip's lift pinned at liftIn inside
//      its ends; the rows refined where the ground curves, never on the analytic world; a grass road's 1 cm margin.
//   4. THE TIER: its geometry (the edge band ON the layer it replaces to the float, the core on the law), the layer's uniform,
//      the hooks (render_world's ground hook sinks by uTier; the patch's materials and the fine tiles take their own; the
//      tier's copies share their layer's program and draw by a polygon offset), build.js ships ground_tier.js before
//      render_world.js.
//   5. THE BUDGET: at FRAMECOST's two views (HOME's stand and the half-way point of its taxi) the premises' patch (every block
//      at the level its distance draws: tools/patch_census.js) + the pavement within 3 km + the tier, against master's own
//      numbers (frozen below) - on potato's budget (patchTolPx 3) and gamer's (1). The patch's skirts between two chunks of one
//      block (never seen: one LOD, one row of vertices) pay for the tier and the refined rows.
//
//   node tools/_terrainmatch_check.js   -> "GATE TERRAINMATCH: PASS|FAIL", exit 1 on FAIL
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const T = __dirname, ROOT = path.join(T, '..');
let fails = 0;
const ok = (c, msg, extra) => { console.log((c ? '  ok   ' : '  FAIL ') + msg + (extra !== undefined ? '  (' + extra + ')' : '')); if (!c) fails++; };
const node = (args, mb) => execFileSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8', maxBuffer: (mb || 64) * 1024 * 1024, env: Object.assign({}, process.env, { FLYDIY_GROUND_RASTER: '1' }) });
const TMP = fs.mkdtempSync(path.join(require('os').tmpdir(), 'terrainmatch-'));

// ---- 1-2. the sites and the wheels (tools/terrain_match.js, its own processes: the preset is read at its load) ----------
const TOL = { p95: 5, worst: 30, wheel: 11 };
// ALLOW: a site over the bound, its own bound and why (an entry admits that site only)
// (EASTPOINT, 15 Dec: the user, "5 cm is ok, no more though, and no everywhere" - one place, no general tolerance. Not needed: the grass
//  cells round a strip are split (pavement.js localSplit), nv_strip's two over-runs stand in the plain bounds and their entries are gone)
const ALLOW = [
  { id: 'nv_strip stand', p95: 15, worst: 50, why: 'nv_meadow: a grass polygon at its 2 m grid - refined it is +27 k triangles at nv_strip, where potato\'s count would grow (pavement.js REFINE: grass polygons not refined)' },
  // (AFB-0220, 13 Nov, A RE-PIN, NOT A FIX - master's own, unmasked: terrain_match.js drew every site's jitter off ONE stream in record
  //  order, so adding Jolene's xw_rough moved tw_ski's sample; seeded per runway now, tw_ski's overrun end reads its real worst, 34.2 mm on
  //  its apron's concrete rim at (343, -7877) - master's 29.6 was the old stream's luck. Tightening it back is the apron's rim, Game's)
  { id: 'tw_ski overrun end', worst: 40, why: 'its apron\'s concrete rim at (343, -7877): 34.2 mm, master\'s own (unmasked by the per-runway sample, AFB-0220)' },
  { id: 'nv_strip lane', p95: 10, why: 'nv_meadow (as nv_strip stand)' },
  { id: 'mn_strip overrun start', p95: 8, why: 'mn_main across its 18 m on the cut past the end: rows across 3 m (REFINE.roadV off: 13 k more over Jolene)' },
  { id: 'w3 overrun start', worst: 45, why: 'r5\'s rim where r40\'s square end meets its side: G1001\'s side lift over a sliver pavedAt names r40\'s (so the site\'s edge filter keeps it); the 0.42 m pit under r40\'s cap past that end is gone (27_premises pastJoinedEnd, 2 Nov)' },
  // (BUMPINESS, the user 16 Nov ~23:00: every strip at the user's red marks, a dot = 0.2 chaos - A NAMED COST, DIRT-STRIP, for A0's
  //  ruling as w3 / w8 / xw_rough were: a bumpy ribbon draped over its own bumps leaves mm between its rows and terrainH)
  { id: 'w2 strip', p95: 8, worst: 85, why: "BUMPINESS: 02/20's band at chaos 0.4 (the user 16 Nov), its 1758 m ribbon draped over the bumps; worst 55.5 mm at (567.5, -45.2) on the crumble's dirt apron, which is not refined to the bumps; AFB39: chaos 0.6, worst 80.9 mm at (723.5, -423.1) on the apron's concrete rim" + ' - AFB39 (the user\'s rev 39 save), user accepted the surface from the still, 13 Dec (terrainmatch-2026-12-13: w2_strip_close.png / _wide.png)' },
  { id: 'xw_rough overrun start', worst: 45, why: "BUMPINESS: w2 bumpy beside the lane (the user 16 Nov): 34.7 mm on its dirt apron at (861.6, -702.7); AFB39: band 12, 43.3 mm there" + ' - AFB39 (the user\'s rev 39 save), user accepted the surface from the still, 13 Dec (terrainmatch-2026-12-13: xw_rough_overrun_start_close.png / _wide.png)' },
  { id: 'nv_strip strip', p95: 12, why: "BUMPINESS: nv_strip at chaos 0.4 (the user 16 Nov) under nv_meadow's 2 m grass grid (as nv_strip stand)" },
  { id: 'w5 strip', p95: 6, why: "BUMPINESS: w5 at chaos 0.4 (the user 16 Nov) under the user's grass apron a11~d at its 2 m grid (as w5 overrun end)" },
  { id: 'w6 strip', worst: 105, why: "BUMPINESS: w6 at chaos 0.8 (the user 16 Nov): 100.9 mm where a road's rim crosses it at (-4248.7, -22120.2) - the road is not draped over the strip's bumps (a visible seam; listed for the roads' owner)" },
  { id: 'w5 overrun end', p95: 15, worst: 50, why: 'a11~d: the user\'s grass apron across it at its 2 m grid, as nv_meadow (pavement.js REFINE: grass polygons not refined - translucent, the patch seen through it); its gravel apron within 27 mm (2 Nov, master d1a754b94)' },
  // (AFB39 TERRAINMATCH STILLS, 13 Dec: the user, via A0, on the ten stills at these rows' worst points - "stills show no issue to me".
  //  Each bound sits just above today's value on master 542b256e4 (gamer and potato read the same), equal to the stilled run's)
  { id: 'w14 strip', worst: 62, why: "AFB39: the user's micro and approach on w14 (Forest Air Club); worst 58.8 mm at (-5455.5, -13284.2) on its dirt apron" + ' - AFB39 (the user\'s rev 39 save), user accepted the surface from the still, 13 Dec (terrainmatch-2026-12-13: w14_strip_close.png / _wide.png)' },
  { id: 'tw_ski strip', p95: 8, why: "AFB39: the strip moved by the user (Skyline 333.7 m); p95 7.5 mm, worst 9.9 at (255.2, -7711.7) on its grass" + ' - AFB39 (the user\'s rev 39 save), user accepted the surface from the still, 13 Dec (terrainmatch-2026-12-13: tw_ski_strip_close.png / _wide.png)' },
  { id: 'tw_ski lane', p95: 8.5, why: "AFB39 (as tw_ski strip): p95 7.8 mm (9.0 in one earlier run of the same tree), worst 21.1 at (332, -7859.8) on its dirt apron" + ' - AFB39 (the user\'s rev 39 save), user accepted the surface from the still, 13 Dec (terrainmatch-2026-12-13: tw_ski_lane_close.png / _wide.png)' },
  { id: 'w20 strip', worst: 40, why: "AFB39, Pacific Airfield: worst 37.0 mm at (-8264.6, -18859.1) under the sand apron a54, 0.5 m from taxiway r59's graded edge" + ' - AFB39 (the user\'s rev 39 save), user accepted the surface from the still, 13 Dec (terrainmatch-2026-12-13: w20_strip_close.png / _wide.png)' },
  { id: 'w21 overrun end', worst: 37, why: "AFB39, Pacific's gravel strip: worst 34.5 mm at (-8697.9, -19473.3), 1.5 m inside the sand pads a55 / a56" + ' - AFB39 (the user\'s rev 39 save), user accepted the surface from the still, 13 Dec (terrainmatch-2026-12-13: w21_overrun_end_close.png / _wide.png)' },
  { id: 'w21 overrun start', worst: 37, why: "AFB39, Pacific's gravel strip: worst 34.9 mm at (-8130.4, -18516.7) on the sand pads' rim" + ' - AFB39 (the user\'s rev 39 save), user accepted the surface from the still, 13 Dec (terrainmatch-2026-12-13: w21_overrun_start_close.png / _wide.png)' },
  { id: 'w23 strip', p95: 8, why: "AFB39, the Glider Field: p95 7.4 mm, worst -12.9 at (-1613.9, -7912.5) on the concrete pad a69 beside the gravel a68" + ' - AFB39 (the user\'s rev 39 save), user accepted the surface from the still, 13 Dec (terrainmatch-2026-12-13: w23_strip_close.png / _wide.png)' },
];
const allow = id => ALLOW.find(a => a.id === id) || {};
const inBound = (id, p95, worst) => { const A = allow(id); return p95 <= (A.p95 || TOL.p95) && Math.abs(worst) <= (A.worst || TOL.worst); };
// this table can tell: East Point's over-run end as it was (p95 15.7, worst 51.3 mm) is red, and so is 40 mm on a strip with no entry
ok(!inBound('nv_strip overrun end', 15.7, 51.3) && !inBound('nv_strip overrun end', 4.9, 51.3) && !inBound('nv_strip overrun start', 4, 45.3) && !allow('w15 strip').id && !inBound('w15 strip', 4, 40) && inBound('w15 strip', 4, 29),
  'the bounds: East Point\'s over-runs as they were are red, and 40 mm on another strip is red');
for (const preset of ['gamer', 'potato']) {
  const jf = path.join(TMP, 'tm_' + preset + '.json');
  node([path.join(T, 'terrain_match.js'), '--preset', preset, '--brief', '--json', jf].concat(preset === 'gamer' ? [] : ['--nowheels']));
  const R = JSON.parse(fs.readFileSync(jf, 'utf8'));
  const gated = R.rows.filter(r => r.n && r.kind !== 'rim' && r.kind !== 'edge');
  ok(gated.length >= 25, preset + ': the sites measured (every land strip with a record: stand, strip, lanes, both over-runs)', gated.length + ' sites');
  for (const r of gated) {
    const A = allow(r.id), bp = A.p95 || TOL.p95, bw = A.worst || TOL.worst;
    ok(inBound(r.id, r.p95s, r.worstS), `${preset} ${r.id}: |drawn - terrainH| p95 ${r.p95s.toFixed(1)} mm (<= ${bp}), worst ${r.worstS.toFixed(1)} (<= ${bw}) off ${r.creased} creased / stepped points` + (A.why ? ' [ALLOW: ' + A.why + ']' : ''),
      r.worstS ? 'worst at ' + r.atS + ' on ' + r.onS : '');
    // the construction's own faults are gone from every site: no pavement's sink in a visible triangle, no patch border,
    // no far terrain, no 2 m or 5 m lattice under the aeroplane
    const bad = Object.entries(r.causes || {}).filter(([k]) => /sunk vertex|border's tuck|far terrain|fine tiles|2 m lattice/.test(k));
    if (bad.length) ok(false, `${preset} ${r.id}: none of its points over 10 mm by the construction's old faults`, bad.map(([k, q]) => q.n + ' x ' + k).join('; '));
  }
  if (preset === 'gamer') {
    ok(R.wheels && R.wheels.length >= 12, 'the wheels: the Cub, the Jodel and the metal Cessna at every stand', (R.wheels || []).length + ' placings');
    let worst = 0, at = '';
    for (const w of R.wheels || []) for (const q of w.per) if (Math.abs(q.mm) > Math.abs(worst)) { worst = q.mm; at = w.aero + ' ' + w.build + ' on ' + q.on; }
    ok(Math.abs(worst) <= TOL.wheel, `the drawn ground under every wheel within ${TOL.wheel} mm of terrainH`, 'worst ' + worst.toFixed(1) + ' mm, ' + at);
  }
}

// ---- 1b. the over-runs are the patch's ----------------------------------------------------------------------------
const GD = (() => { const a = process.argv; a.push('--none'); process.env.FLYDIY_GROUND_RASTER = '1'; try { return require(path.join(T, 'ground_drawn.js')); } finally { a.pop(); } })();
const W = GD.W, O = W.premises.overlay, PL = GD.PATCH, GT = require(path.join(ROOT, 'src', 'viewer', 'ground_tier.js'));
const PAV = require(path.join(ROOT, 'src', 'viewer', 'pavement.js'));
{
  let n = 0, shallow = 0, worst = Infinity, at = '';
  const need = PL.PATCH_TUCK.ring1 + GT.S.patch.half * Math.SQRT2;
  for (const a of W.aerodromes) {
    if (!a.len || !a.wid || a.kind === 'water' || !a.premises) continue;
    const c = Math.cos(a.hdg), s = Math.sin(a.hdg);
    for (const sg of [1, -1]) for (let u = 3; u <= 100; u += 4) for (let v = -a.wid / 2; v <= a.wid / 2; v += a.wid / 4) {
      const uu = sg * (a.len / 2 + u), x = a.x + uu * c + v * s, z = a.z + uu * s - v * c, d = GD.covers(x, z) ? PL.patchDepth(x, z) : 0;
      n++; if (d < need) shallow++; if (d < worst) { worst = d; at = a.id + (sg > 0 ? ' end' : ' start') + ' +' + u + ' m'; }
    }
  }
  ok(n > 300 && shallow === 0, `every over-run (3-100 m past each end, the strip's width) lies ${need.toFixed(1)} m and more inside the patch (ring1 + the tier's half-diagonal): no tuck, no far terrain, the tier stands there`, n + ' points, the shallowest ' + worst.toFixed(1) + ' m at ' + at);
}

// ---- 3. the laws ----------------------------------------------------------------------------------------------------
const THREE = require(path.join(ROOT, 'vendor', 'three.min.js'));
const RP = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'render_premises.js'), 'utf8');
const RW = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'render_world.js'), 'utf8');
{
  // the near level's sink: from SINK0_IN (the 2 m cell's diagonal) further in than the coarse levels' - so every triangle of a
  // sunk vertex lies inside the opaque interior (pavedAt's depth is 1-Lipschitz)
  ok(/const sink0In = \(\) => PL\.res\[0\] \* Math\.SQRT2;/.test(RP) && /sinkAt\(q\.d - \(refinedPave\(q\.id\) \? sink0In\(\) : 0\),/.test(RP), 'render_premises: the near level sinks from SINK0_IN = res[0] x sqrt2 further in under a refined pavement (sinkNear; the town\'s roads keep the line)');
  ok(/const YL = L === 0 \? Y1 : Y;/.test(RP), '...the near level is drawn from Y1, the coarse levels from Y (G660\'s sink from the opaque line, unchanged)');
  // a 1-ring of the 2 m grid round a vertex whose depth is d0 + SINK0_IN reaches d0 at the least: the deep sink starts there
  const d0 = PAV.opaqueDepth('concrete', 20, null, 'strip'), D = PL.SINK0_IN;
  ok(Math.abs(D - 2 * Math.SQRT2) < 1e-12 && PAV.sinkAt(d0 + D - 1e-9 - D, d0, 10) === PAV.SINK.pre, 'the deep sink is 0 at a vertex SINK0_IN inside the opaque line (only the edge\'s 7 cm)', (D).toFixed(3) + ' m');
  // the pockets are gone: along every Jolene pavement edge, the near level's surface between the vertices (the patch law, on
  // its own triangles) at the opaque line and 3 m outside it, against the ground: nothing sunk past the 7 + 2 cm of the edge
  let worst = 0, n = 0, at = '';
  for (const a of W.aerodromes) {
    if (!a.len || !a.wid || a.kind === 'water' || !a.premises) continue;
    const c = Math.cos(a.hdg), s = Math.sin(a.hdg);
    for (let u = -0.45; u <= 0.45; u += 0.01) for (const sg of [1, -1]) for (const out of [0, 0.5, 1, 2, 3]) {
      const v = sg * (a.wid / 2 + out), x = a.x + c * u * a.len + s * v, z = a.z + s * u * a.len - c * v;
      if (!GD.covers(x, z) || PL.patchDepth(x, z) < PL.PATCH_TUCK.tuckW) continue;
      const q = O.pavedAt(x, z); if (q && q.dPre > 0) continue;   // (inside a pavement - another's, past this edge: the patch is sunk under it, out of sight)
      const e = PL.at(x, z) - W.terrainHBuild(x, z); n++; if (e < worst) { worst = e; at = a.id + ' ' + out + ' m out'; }
    }
  }
  ok(n > 1000 && worst > -(PAV.SINK.pre + PL.PATCH_TUCK.drop + 0.005), 'along every strip\'s edge (the line, 0.5-3 m out) the near level stands within the edge\'s 7 + 2 cm of the ground - no pocket of the deep sink (was 5-13 cm, 0.4 m at mn_strip)', n + ' points, the deepest ' + (worst * 1000).toFixed(1) + ' mm at ' + at);
}
{
  // liftOver: a pavement's lift off over another's interior, falling over liftIn; 1 off every other pavement
  const fake = (x, z, reach, skip) => (skip === 'A' && x > 0 ? { d: x } : null);
  const L = PAV.liftOver(fake, 'A');
  ok(L(-1, 0) === 1 && L(PAV.SINK.liftIn, 0) === 0 && L(PAV.SINK.liftIn / 2, 0) > 0.4 && L(PAV.SINK.liftIn / 2, 0) < 0.6, 'pavement.js liftOver: 1 off another pavement, 0 from liftIn inside it (its own lift law)');
  // a strip's ends: the lift ends SINK.liftIn inside them (a row pinned there), as it does inside the sides
  const flat = () => 0, st = PAV.stripGeometry(THREE, { len: 200, wid: 20, hdg: 0, cx: 0, cz: 0, heightAt: flat, lift: 0.07, resU: 6, resV: 3, sinkD0: 0.3 });
  const P = st.attributes.position.array, A = st.attributes.aPav.array; let atIn = -1, pastIn = 0;
  for (let k = 0; k < P.length / 3; k++) { const u = A[k * 4], v = A[k * 4 + 1]; if (Math.abs(v) > 5) continue;
    if (Math.abs(u - PAV.SINK.liftIn) < 1e-6) atIn = P[k * 3 + 1]; if (u >= PAV.SINK.liftIn - 1e-6 && u <= 200 - PAV.SINK.liftIn + 1e-6) pastIn = Math.max(pastIn, P[k * 3 + 1]); }
  ok(atIn === 0 && pastIn === 0, 'pavement.js stripGeometry: a row at liftIn inside each end, the strip at the ground from it in (tw_ski\'s start: +52 mm 1.5 m in)', 'at liftIn ' + atIn + ', past it ' + pastIn);
  // the rows earn their spacing: a strip on a crest (a parabola along) gains rows where it curves; the same strip with no
  // sinkD0 (the analytic world) keeps its own
  const crest = (x, z) => -0.002 * x * x;
  const g1 = PAV.stripGeometry(THREE, { len: 200, wid: 20, hdg: 0, cx: 0, cz: 0, heightAt: crest, lift: 0.07, resU: 6, resV: 3, sinkD0: 0.3 });
  const g0 = PAV.stripGeometry(THREE, { len: 200, wid: 20, hdg: 0, cx: 0, cz: 0, heightAt: crest, lift: 0.07, resU: 6, resV: 3 });
  const cols = g => g.userData.pav.cols;
  let worst = 0; { const Q = g1.attributes.position.array, I = g1.index.array, AP = g1.attributes.aPav.array;
    for (let t = 0; t < I.length; t += 3) { const a = I[t], b = I[t + 1], c = I[t + 2]; if (Math.min(AP[a * 4 + 2], AP[b * 4 + 2], AP[c * 4 + 2]) < PAV.SINK.liftIn) continue;
      const cx = (Q[a * 3] + Q[b * 3] + Q[c * 3]) / 3, cz = (Q[a * 3 + 2] + Q[b * 3 + 2] + Q[c * 3 + 2]) / 3, cy = (Q[a * 3 + 1] + Q[b * 3 + 1] + Q[c * 3 + 1]) / 3; worst = Math.max(worst, Math.abs(cy - crest(cx, cz))); } }
  ok(cols(g1) > cols(g0) && worst <= PAV.REFINE.tol * 1.5, 'pavement.js REFINE: a strip on a crest gains rows where it curves (its triangles\' centres within the tolerance past liftIn); no sinkD0 (the analytic world): its own rows', cols(g0) + ' -> ' + cols(g1) + ' rows along, worst centre ' + (worst * 1000).toFixed(2) + ' mm');
  ok(/refine: nearRunway\(rd\.pts\)/.test(RP) && /refine: RS\.cls !== 'grass' && nearRunway\(pp\.poly\)/.test(RP) && PAV.REFINE.roadV === false, 'render_premises: an aerodrome\'s roads (along) and its opaque aprons refine - the town\'s, the harbour\'s and the grass ones do not (a grass one\'s cells round a strip alone, below)');
  // (EASTPOINT, 15 Dec) the grass cells round a strip, split one by one (pavement.js localSplit; render_premises stripBoxes)
  ok(/local: stripBoxes\(pp\.poly, RS\.cls\)/.test(RP) && /if \(cls !== 'grass'/.test(RP), '...but a grass one\'s cells round a strip split where they stray from their law (polySpec local: the strip\'s box, its over-runs, 6 m beside)');
  // RIG SPEC = GAME SPEC (World 24 Dec, after disc-f: LIFT-CUT's park flag was in render_premises' polySpec and in neither node rig,
  // so the rigs drew every apron uncut while this gate passed): every key polySpec hands polyGeometry is handed by the rigs too -
  // tools/ground_drawn.js (this gate's sites, the probes) and tools/ground_surface.js (CONTACT's survey). The values may differ
  // (seed, the rig's own heightAt); a key may be missing only by a line of RIG_SKIP with its reason. And the record marks parks.
  {
    const keysOf = (src, at) => { const i0 = src.indexOf(at); if (i0 < 0) return null; let k = src.indexOf('{', i0 + at.length - 1), d = 0, q = null, prev = '', tok = '';
      const out = new Set(); for (; k < src.length; k++) { const c = src[k];
        if (q) { if (c === '\\') k++; else if (c === q) q = null; continue; }
        if (c === '/' && src[k + 1] === '/') { k = src.indexOf('\n', k); continue; }
        if (c === "'" || c === '"' || c === '`') { q = c; prev = c; continue; }
        if ('({['.includes(c)) { d++; prev = c; tok = ''; continue; }
        if (')}]'.includes(c)) { if (--d === 0) return out; prev = c; tok = ''; continue; }
        if (/[\w$]/.test(c)) { if (!tok) tok = { s: k, after: prev }; tok.e = k + 1; continue; }
        if (/\s/.test(c)) continue;
        if (c === ':' && d === 1 && tok && (tok.after === '{' || tok.after === ',')) out.add(src.slice(tok.s, tok.e));
        prev = c; tok = ''; }
      return out; };
    const GDs = fs.readFileSync(path.join(T, 'ground_drawn.js'), 'utf8'), GSs = fs.readFileSync(path.join(T, 'ground_surface.js'), 'utf8');
    const game = keysOf(RP, 'const polySpec = (pp, RS) => ({');
    const RIG_SKIP = { 'ground_surface.js': { refine: 'CONTACT\'s survey predates REFINE / localSplit (G2115, EASTPOINT): its aprons unrefined, as they were', local: 'the same' } };
    ok(game && game.size >= 9 && game.has('liftCut') && game.has('sinkD0') && game.has('refine'), 'render_premises polySpec: its keys read', game ? [...game].join(' ') : 'not found');
    for (const [name, src] of [['ground_drawn.js', GDs], ['ground_surface.js', GSs]]) {
      const rig = keysOf(src, 'PAV.polyGeometry(THREE, {'), skip = RIG_SKIP[name] || {};
      const miss = game && rig ? [...game].filter(k => !rig.has(k) && !skip[k]) : ['(not read)'];
      ok(rig && miss.length === 0, `tools/${name}: polyGeometry gets every key of the game's polySpec (liftCut included)`, miss.length ? 'missing ' + miss.join(' ') : [...rig].join(' ') + (Object.keys(skip).length ? '; skipped by RIG_SKIP: ' + Object.keys(skip).join(' ') : ''));
      ok(/liftCut: !!pp\.park/.test(src), `tools/${name}: its liftCut is the record's park flag, as the game's`); }
    // (REDS 25 Dec, A0: "parks > 0" read the record of 24 Dec morning. WS-541 (491713bdf5, A0's D1 a) undrew the 14 stand parks - zone and
    //  name kept, no disc - so Jolene lays no park pavement and the row went red on a record decision, not a fault. The row now holds the
    //  AGREEMENT: the pavements marked park are exactly the material entries the record's DRAWN plane parks lay (read here off the record
    //  itself through PREMISES_GEN.areaEntries, not off the overlay), and the game cuts by that flag. A park drawn again is held at once)
    const PGt = require(path.join(T, 'flight_core.js')).PREMISES_GEN, REC = JSON.parse(fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8'));
    const C27 = fs.readFileSync(path.join(ROOT, 'src', 'core', '27_premises.js'), 'utf8');
    const want = new Set(); for (const a of (REC.layers && REC.layers.areas) || []) { const Pz = a && a.props; if (Pz && Pz.zone && Pz.zone.type === 'plane_park' && Pz.draw) for (const q of PGt.areaEntries(a)) if (q.layer === 'material') want.add(q.entry.id); }
    const zones = ((REC.layers && REC.layers.areas) || []).filter(a => a && a.props && a.props.zone && a.props.zone.type === 'plane_park').length;
    const parks = (O.pavePolys || []).filter(p => p.park), got = new Set(parks.map(p => p.id));
    ok(want.size === got.size && [...want].every(id => got.has(id)) && /liftCut: !!pp\.park/.test(RP) && /Pz\.zone\.type === 'plane_park' && Pz\.draw\)/.test(C27),
      'the pavements cut are exactly the ones the record\'s drawn plane parks lay (27_premises parkDraws -> park; the game\'s liftCut reads it)',
      zones + ' plane_park zones, ' + want.size + ' drawn, ' + got.size + ' pavements marked park' + (want.size ? ': ' + [...got].join(' ') : ' (WS-541: the stand parks undrawn - nothing to cut)'));
  }
  {
    const hL = (x, z) => 3 * Math.sin(x / 9) * Math.cos(z / 7) + 0.4 * Math.sin(x / 2.3) + 0.02 * x, box = [45, 35, Math.cos(0.4), Math.sin(0.4), 30, 9];
    const base = { poly: [[0, 0], [90, 10], [80, 70], [20, 60]], cls: 'grass', seed: 3, shoulderW: 7, heightAt: hL, lift: 0.08, res: 2, yaw: 0.3, sinkD0: Infinity };
    const bytes = g => ['position', 'aPav', 'aPavK', 'aPavT', 'uv'].map(a => g.attributes[a].array).concat([g.index.array]).map(a => Buffer.from(a.buffer, a.byteOffset, a.byteLength));
    const G0 = PAV.polyGeometry(THREE, base), B0 = bytes(G0), same = o => bytes(PAV.polyGeometry(THREE, Object.assign({}, base, o))).every((b, i) => b.equals(B0[i]));
    ok(same({ local: null }) && same({ local: [] }) && same({ local: [[900, 900, 1, 0, 30, 9]] }), 'pavement.js localSplit: no box, or none on the polygon - the arrays byte for byte');
    const g = PAV.polyGeometry(THREE, Object.assign({}, base, { local: [box] })), p = g.attributes.position.array, I = g.index.array;
    const areaOf = (P, J) => { let s = 0, bad = 0; for (let t = 0; t < J.length; t += 3) { const [a, b, c] = [J[t], J[t + 1], J[t + 2]], A = (P[b * 3 + 2] - P[a * 3 + 2]) * (P[c * 3] - P[a * 3]) - (P[b * 3] - P[a * 3]) * (P[c * 3 + 2] - P[a * 3 + 2]); if (!(A > 1e-6)) bad++; s += A / 2; } return [s, bad]; };
    const [a0] = areaOf(G0.attributes.position.array, G0.index.array), [a1, bad] = areaOf(p, I);
    // an edge one triangle owns, with a vertex at its middle: a whole cell beside a split one. That vertex stands ON the edge, or the seam opens
    const E = new Map(); for (let t = 0; t < I.length; t += 3) for (const [a, b] of [[I[t], I[t + 1]], [I[t + 1], I[t + 2]], [I[t + 2], I[t]]]) { const k = Math.min(a, b) + ',' + Math.max(a, b); E.set(k, (E.get(k) || 0) + 1); }
    const V = new Map(); for (let k = 0; k < p.length / 3; k++) V.set(p[k * 3].toFixed(3) + ',' + p[k * 3 + 2].toFixed(3), k);
    let seams = 0, gap = 0; for (const [k, m] of E) { if (m !== 1) continue; const [a, b] = k.split(',').map(Number), v = V.get(((p[a * 3] + p[b * 3]) / 2).toFixed(3) + ',' + ((p[a * 3 + 2] + p[b * 3 + 2]) / 2).toFixed(3)); if (v === undefined) continue; seams++; gap = Math.max(gap, Math.abs(p[v * 3 + 1] - (p[a * 3 + 1] + p[b * 3 + 1]) / 2)); }
    ok(I.length > G0.index.count && bad === 0 && Math.abs(a1 - a0) < 0.01 && p.every(Number.isFinite), '...a box on it: cells split, every face up, the same ground covered', G0.index.count / 3 + ' -> ' + I.length / 3 + ' triangles, ' + bad + ' bad, area ' + (a1 - a0).toFixed(4) + ' m2 off');
    ok(seams > 20 && gap < 1e-5, '...no gap at a split cell\'s edge (its middle on the whole neighbour\'s chord)', seams + ' seams, ' + (gap * 1000).toFixed(4) + ' mm');
  }
  // a grass road: its 1 cm margin (the patch 1 cm under, the road 1 cm over past its lift) - not the 7 + 2 cm
  ok(PAV.translucent('grass', 'road') && !PAV.translucent('grass', 'strip') && !PAV.translucent('grass', 'poly') && !PAV.translucent('gravel', 'road'), 'pavement.js translucent: a grass road alone (its tracks drawn, the grass between them the patch)');
  ok(PAV.sinkAt(5, Infinity, 5, PAV.SINK.tl) === PAV.SINK.tl && PAV.SINK.tl === 0.01, 'sinkAt under a grass road: 1 cm, no pre-sink', PAV.sinkAt(5, Infinity, 5, PAV.SINK.tl));
  const rd = { pts: [[0, 0], [100, 0]], w: 4 }; const PG = require(path.join(T, 'flight_core.js')).PREMISES_GEN, pr = PG.polyRoad(rd.pts, rd.w);
  const gr = PAV.roadGeometry(THREE, { road: pr, w: 4, cls: 'grass', heightAt: flat, lift: 0.07, step: 3, resV: 0.7, sinkD0: Infinity });
  const GP = gr.attributes.position.array, GA = gr.attributes.aPav.array; let mid = null; for (let k = 0; k < GP.length / 3; k++) if (Math.abs(GA[k * 4 + 1]) < 1e-6 && GA[k * 4] > 10) { mid = GP[k * 3 + 1]; break; }
  ok(mid !== null && Math.abs(mid - PAV.SINK.tl) < 1e-6, '...and the grass road stands 1 cm over the ground on its middle', mid);
  ok(/PAVEMENT\.translucent\(q\.cls, q\.kind\)\)\) \{ const d = q\.dPre/.test(RP), 'render_premises patchDrop: no 2 cm under a grass road (its own margin is the gap)');
}

// ---- 4. the tier ----------------------------------------------------------------------------------------------------
{
  const C = require(path.join(T, 'flight_core.js'));
  const PT = PL.PATCH_TUCK, R = 2;
  const law = (x, z) => { const r = Math.min(1, PL.patchDepth(x, z) / PT.tuckW); return W.terrainH(x, z) - PL.dropAt(x, z) * r - PT.tuck * (1 - r) * (1 - r); };
  const sink = (x, z) => PL.sink0Of(x, z), layerY = (x, z) => PL.vertex(x, z);
  for (const id of ['w3', 'mn_strip']) {
    const st = C.siteOf(id).stand, [cx, cz] = GT.centreOf(st.x, st.z), S = GT.S.patch;
    const spec = { cx, cz, half: S.half, step: S.step, cell: R, layer: GT.lattice(R, layerY), base: law, sink, nR: R, uv: () => [0, 0], coarse: false };
    const g = GT.build(THREE, spec); let r; do { r = g.next(); } while (!r.done);
    const { Y, N } = r.value; let eL = 0, eC = 0, nL = 0, nC = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = cx - S.half + i * S.step, z = cz - S.half + j * S.step, t = S.half - Math.max(Math.abs(x - cx), Math.abs(z - cz)), w = GT.weight(t, R), y = Y[j * N + i];
      if (w <= 0) { eL = Math.max(eL, Math.abs(y - PL.at(x, z))); nL++; }
      if (w >= 1) { eC = Math.max(eC, Math.abs(y - (law(x, z) - sink(x, z)))); nC++; }
    }
    ok(nL > 400 && eL < 1e-6 && nC > 900 && eC < 1e-9, `the tier at ${id}'s stand: its edge band ON the patch's near level (its own triangles) and its core ON the law`, `band ${nL} vertices, ${(eL * 1000).toFixed(4)} mm; core ${nC}, ${(eC * 1000).toFixed(6)} mm`);
    const u = GT.sinkU(cx, cz, S.half, R);
    ok(u[2] === S.half - R && u[3] === GT.S.drop && 2 * R + GT.S.ramp < S.half, '...the layer\'s uniform sinks its vertices more than a cell inside (their triangles within 2 cells: the band) - the core starts after the ramp', JSON.stringify(u));
    const tris = (N - 1) * (N - 1) * 2; ok(tris === 8192, '...one draw of ' + tris + ' triangles');
    { const nor = r.value.geometry.getAttribute('normal').array; let bad = 0; for (let k = 0; k < nor.length; k += 3) { const l = Math.hypot(nor[k], nor[k + 1], nor[k + 2]); if (!(Math.abs(l - 1) < 1e-3 && nor[k + 1] > 0)) bad++; }
      ok(bad === 0, '...every normal of the tier finite, unit and up (11 Nov, the black bars: its +z edge row was NaN)', bad + ' bad of ' + nor.length / 3); }
  }
  ok(/uniform vec4 uTier;/.test(RW) && /if \(max\(tD\.x, tD\.y\) < uTier\.z\) \{ transformed\.y -= uTier\.w; vWPi\.y -= uTier\.w; \}/.test(RW), 'render_world: the ground hook sinks a vertex under the tier by uTier (a vertex test: no discard, early-Z kept)');
  ok(/uTier: \{ value: new THREE\.Vector4\(0, 0, 0, 0\) \}/.test(RW) && /sh\.uniforms\.uTier = TIER_U\.fine;/.test(RW) && /tierU: TIER_U\.patch/.test(RW) && /if \(o\.tierU && !tier\) sh\.uniforms\.uTier = o\.tierU;/.test(RP), '...off for every ground program (the ring, the far terrain) but the patch\'s (opts.tierU) and the fine tiles\' (TIER_U.fine)');
  ok(/m\.onBeforeCompile = islandGroundHookFine; islandKeyed\(m, 'island-fine'\)/.test(RW) && /if \(tier\) \{ M\.polygonOffset = true;/.test(RP) && /m\.polygonOffset = true; m\.polygonOffsetFactor = -1;/.test(RW), '...the tier\'s own materials: the same program keys as their layer\'s, their own uniforms (no sink), a polygon offset over the band they share');
  ok(/if \(groundTier && cg\) groundTier\.update\(cg, fdt\);/.test(RW) && /if \(groundTier\) groundTier\.invalidate\(\);/.test(RW), '...worldUpdate drives it (the aeroplane\'s position), a live edit of the ground drops it');
  const B = fs.readFileSync(path.join(T, 'build.js'), 'utf8'), iT = B.indexOf("'ground_tier.js'"), iW = B.indexOf("'render_world.js'");
  ok(iT > 0 && iW > iT, 'build.js ships ground_tier.js before render_world.js');
}

// ---- 5. the budget --------------------------------------------------------------------------------------------------
{
  // (was: train 37b's (068584d) numbers, re-taken below) the two views: the patch drawn (tools/patch_census.js on its render_premises.js) and
  // the pavement within 3 km (tools/ground_drawn.js's meshes on its pavement.js)
  // potato's patchTolPx read off gfx_settings.js BUDGETS: 3 on train 37b; 6 on train 38 (POTATO-DEEP G1528, measured on
  // origin/claude/potato-deep-g1520's render_premises.js: 377 600 / 395 520) - the base the budget row of that train is held to
  const GFXS = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'gfx_settings.js'), 'utf8'), mP = /potato:\s*\{[^}]*patchTolPx: (\d+)/.exec(GFXS), POT = mP ? +mP[1] : 1;
  // RE-TAKEN 2 Nov on master d1a754b94 (the rebase): since train 38 the user's own roads and aprons (rev 28's r39-r45, a24-a30,
  // the AFB, the mine pad) took the pavement within 3 km of HOME from 258 858 to 720 454 / 727 302 triangles and the patch
  // under them with it - master's own growth, not this branch's. The same counts on master's sources: patch_census.js --src
  // master's render_premises.js, ground_drawn.js's meshes on master's pavement.js. The branch's tier and refined rows are
  // paid for by the skirts it drops (2 Nov: potato -3 / -8 k, gamer -53 / -59 k under master at the two views)
  const PATCH0 = { 6: { 'HOME stand': 476864, 'HOME taxi': 485568 } }[POT];
  ok(!!PATCH0, 'potato\'s patchTolPx (' + POT + ') has its base here (master d1a754b94)');
  const PAV0 = { 'HOME stand': 720454, 'HOME taxi': 727302 };
  // THE USER'S BUMPS (DIRT-STRIP chaos-on, 10 Nov; A0 approved as the named cost): w3 and w8 bumpy (chaos 0.20 / 0.40) draw their
  // ribbons refined to the bumps' scale (26b REFINE_MIN / REFINE_MIN_V) - the HOME-taxi view's pavement + patch measured 1 212 870 ->
  // 1 218 494 (+5 624, +0.46 %) on master e789e77cb; allowed on both views (HANDOVER: DIRT-STRIP, the bumps' cost)
  // + THE 5 cm ROWS ACROSS A RUT'S WALL, now paid on w3/w8 (DIRT-STRIP 10 Nov, A0 OK 13:55: HANDOVER "the 5 cm rows" named "nothing paid
  //  today" while every strip was flat): potato HOME taxi 1 218 494 -> 1 226 310 (+7 816, +0.64 %) on claude/dirt-strip-vet-2
  // + THE REFINED BUMPY STRIPS AS THE GAME DRAWS THEM (DIRT-STRIP 11 Nov; A0 10 Nov ~21:35 "name it"): ground_drawn now builds w3 / w8
  //  as render_world does - L37a's real cost on master, measured: potato HOME taxi 1226310 -> 1438368 (+212058); gamer HOME taxi 2044742 -> 2242608 (+197866) (the rows by chaos saved
  //  nothing: refineAxis lands 5 and 8 cm floors on the same ~9.4 cm rows)
  const BUMPS = 225498; for (const k in PAV0) PAV0[k] += BUMPS;
  // + THE ROUGH LANE'S BUMPS, A NAMED COST (AFB-0220, A0's RULING 13 Nov, the user's standing rule "ship with the cost named and listed,
  //  never sacrifice features"): xw_rough, Jolene 02/20's 1000 x 18 m firm-mud STOL lane at micro chaos 0.55 (Pilot-vetted), drawn refined
  //  to its bumps as w3 / w8 are - 764 192 triangles, all of it within 3 km of both views (ground_drawn.js's meshes; chaos 0.4 would be
  //  662 656, 600 m 422 664: the length pays, not the chaos). Listed for the perf week: a distance LOD on the bump refinement. The rest of
  //  02/20's dressing fits under the old pin (its long polygons cut every 36 m: polyGeometry draws a polygon's whole bounding box)
  // + 02/20's DRESSING (the same ruling, measured): the crumbled band's dirt, the clean 3-5 m concrete core and the 26 remnant slabs,
  //  cut every 36 m (79 segments) - 201 360 triangles within 3 km of both views, near its floor (each segment's grid carries the
  //  pavement's 7.5 m shoulder: pavement.js shoulderFor; the crumble reaches |v| 10 so w2's edge lights (|v| 9) stand flush in it, not cut
  //  in its clear - GATE RWYLIGHTS); master's own slack at the HOME-taxi view (~37 k) takes part of it
  // (WS-389, 19 Dec, the user: "Redo 02/20 anyways": the dressing is out of the record, so its named cost is out of this budget - 201 360 -> 0)
  const AFB_DRESS = 0;
  const XW_ROUGH = 764192; for (const k in PAV0) PAV0[k] += XW_ROUGH + AFB_DRESS;
  // + THE BUMPINESS, A NAMED COST (DIRT-STRIP; the user 16 Nov ~23:00, red marks on the Jolene Airstrips table: w2 0.4, w1 0.6, w5 0.4,
  //  w6 0.8, w7 0.4, w8 0.6, mn_strip / nv_strip 0.4, w4 / tw_ski / mt_strip 0.2): every bumpy ribbon drawn refined to its bumps as
  //  w3 / w8 / xw_rough are - within 3 km of the two views, measured on afb-0220-b2 3ac6200cf (patch_census + ground_drawn): HOME stand
  //  +1 164 732, HOME taxi +1 388 258 triangles (02/20's 1758 m band at 0.4 pays most: the length pays, not the chaos). Listed for the
  //  perf week with xw_rough's: a distance LOD on the bump refinement
  const BUMPINESS = { 'HOME stand': 1164732, 'HOME taxi': 1388258 };
  // + AFB-0220-B3's merge (DIRT-STRIP integrating, A0 17 Nov: world-rail-veg + snow-mud-rail + skyline-resort-2 with the above): the
  //  premises patch +144 triangles at both views (patch 398176 -> 398320 stand, 382288 -> 382432 taxi; the pavement unchanged)
  for (const k in BUMPINESS) BUMPINESS[k] += 144;
  const BASE = { potato: { 'HOME stand': (PATCH0 || {})['HOME stand'] + PAV0['HOME stand'], 'HOME taxi': (PATCH0 || {})['HOME taxi'] + PAV0['HOME taxi'] }, gamer: { 'HOME stand': 1222208 + PAV0['HOME stand'], 'HOME taxi': 1304000 + PAV0['HOME taxi'] } };
  // RE-TAKEN 9 Nov (HOME-LAYOUT, A0's call), THE TWO "HOME stand" ROWS ONLY: SCENERY - the user's validated HOME layout moved the
  // start's stand (the medium hangar's) 60 m along the row, and this row measures within 3 km OF THE STAND: the same eye 60 m
  // west, +10 568 (potato, +0.88 %) / +14 584 (gamer, +0.75 %) triangles, measured on L36d (before the bumps). The HOME taxi rows
  // went down and keep their pins. Rebased on L37a: the user's bumps (BUMPS above) ride on top, as on every other row
  if (POT === 6) BASE.potato['HOME stand'] = 1207886 + BUMPS + XW_ROUGH + AFB_DRESS;
  BASE.gamer['HOME stand'] = 1957246 + BUMPS + XW_ROUGH + AFB_DRESS;   // (+ AFB-0220's named costs above)
  for (const pr in BASE) for (const k in BUMPINESS) BASE[pr][k] += BUMPINESS[k];   // (+ the bumpiness, named above)
  const C = require(path.join(T, 'flight_core.js')), home = C.siteOf('HOME'), tp = home.taxiOut, m = tp[Math.floor(tp.length / 2)];
  const views = { 'HOME stand': [home.stand.x, home.stand.z], 'HOME taxi': m };
  const pav = {}; for (const [k, [x, z]] of Object.entries(views)) { let t = 0; for (const M of GD.MESHES) { const cx = (M.box[0] + M.box[2]) / 2, cz = (M.box[1] + M.box[3]) / 2; if (Math.hypot(cx - x, cz - z) < 3000) t += M.idx.length / 3; } pav[k] = t; }
  const tier = 2 * Math.pow(Math.round(2 * GT.S.patch.half / GT.S.patch.step), 2);
  for (const [preset, tol] of [['potato', POT], ['gamer', 1]]) {
    const jf = path.join(TMP, 'pc_' + tol + '.json');
    node([path.join(T, 'patch_census.js'), '--tolpx', String(tol), '--json', jf]);
    const P = JSON.parse(fs.readFileSync(jf, 'utf8'));
    for (const v of P.views) {
      if (!BASE[preset][v.id]) continue;
      const now = v.tris + pav[v.id] + tier;
      ok(now <= BASE[preset][v.id], `${preset} (patchTolPx ${tol}) ${v.id}: the patch + the pavement within 3 km + the tier no more than master's (d1a754b94)`, `${BASE[preset][v.id]} -> ${now} (patch ${v.tris}, pavement ${pav[v.id]}, tier ${tier})`);
    }
  }
  ok(/if \(nc !== undefined && KIND\[nc\] === KIND\[c\] && blockOf\(nc\) === blockOf\(c\)\) continue;/.test(RP), 'render_premises: no skirt on an edge two chunks of one block share (one LOD: one row of vertices)');
}

try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (e) {}
console.log('GATE TERRAINMATCH: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);
