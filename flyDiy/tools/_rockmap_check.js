#!/usr/bin/env node
// _rockmap_check.js - GATE ROCKMAP (WS-139, MOUNTAIN-VEG 30 Nov 2026). The user, 30 Nov: "The 3d rocks splattered by the mountain
// climate need to impact the medium range texture, just like coastal rocks do. I had asked this already. Can we do it, ensuring that
// performance does not suffer, loading and fps?" The far ROCK MAP (rock_map.js: the rocks' own top view in a 2 km map the ground
// reads where the meshes thin) was put to sleep with ROCK-STUDY's R1 behind ?rocks=1 by PERF-CODEX 6963a7236 (21 Nov). It wakes on
// its own switch, and its plan (cover_ring.js rockPlan) is made cheap: the biomes' knobs held, the far lattice, a mix's rockMapK /
// farBushK (every K-th of the ring's own rocks drawn sqrt(K) wider). In the page in node (tools/_page_node.js, gamer):
//   1 THE MAP IS AWAKE by default (WORLD.ground.rockMap(): master needs ?rocks=1), at its sizes (2048 px map, 1024 px atlas, 1.5 ms)
//   2 THE SAME ROCKS (round mt_strip and tw_ski, the subalpine): every rock the map plans is one the ring plants - the reference
//     rockPlan(cx, cz, true) is the ring's own lattice, every rock - at the same x z, sqrt(K) wider, about 1 / K of them per species
//   3 THE COAST UNCHANGED: a mix with no rockMapK (the shingle, the shore) plans exactly the ring's rocks, as before the sleep
//   4 NOTHING ON A STRIP: no record of the map inside any land strip's outline (len/2 x wid/2 + 1 m) round the two strips
//   5 THE COST (the user's "performance does not suffer"): the 2 km square round mt_strip, its live cells' mean plan <= 1.5 ms and
//     the map's instances (rocks + bush sprites) <= 80 000 - by value, printed
//   6 THE MAP PAINTS: after the eye stands at mt_strip and the page runs, the map has planned cells and rendered (its rect is live)
//   7 NO MAP WITH THE COVER OFF (DEFAULTS-1, A0 16 Dec): the menu's cover row on 'off' - the map's rect is dead, nothing planned or
//     rendered at a fresh place, no programs warmed; the row back on, live - it plans, renders and its rect is live again
//   8 THE ROCKS' RING ASKS THE GROUND UNDER ITS STONES ONLY (ROCK-GRID, 20 Dec; the 55 m/s pass at HOME left 254 of its cells waiting): the ring
//     as it ships against every node asked (the dial everyNode), round six airfields of different ground - 8a every rock the same, value for value
//     (shape, place, size, turn, lean, colour, fade draw); 8b at most 40 of a 64 m cell's 289 nodes asked, round each of them
//   9 THE ROCKS ARE NOT STARVED (ROCK-SHARE, 20 Dec; the first pass after a load left 402 of their cells waiting): the rocks' ring alone flown over
//     HOME, 20 s at 55 m/s and 62 m up, 30 frames a second, the frame's ledger already spent by the other rings on EVERY frame, on a clock of the
//     gate's own (so many us a call: a cell costs 1 ms, three times what it costs in node; no machine's speed in it) - 9a no cell of it missing
//     inside 300 m on any frame; 9b nothing planted on a frame that draws the sun map (one in three); 9c a frame's cost is the
//     share (0.5 ms) and the cell it had started; 9d, 9e, 9f the same flight spoiled three ways (no share, no sun map's rule, four times the share) is seen
// Usage: node --max-old-space-size=6144 tools/_rockmap_check.js. Exit 1 on a FAIL. Ends with: GATE ROCKMAP: PASS|FAIL. No --help.
'use strict';
const path = require('path');
const ROOT = path.join(__dirname, '..');
let fails = 0;
const ok = (c, label, detail) => { if (!c) fails++; console.log((c ? 'ok   ' : 'FAIL ') + label + (detail ? '  [' + detail + ']' : '')); };
(async () => {
  const { openPage } = require('./_page_node.js');
  const P = await openPage({ quiet: true, wip: 'default', gfx: { preset: 'gamer' } });
  const W = P.win;
  const cerr = []; try { const ce = W.console.error, cw = W.console.warn; W.console.error = (...a) => { cerr.push(a.join(' ')); try { ce.apply(W.console, a); } catch (e) {} }; W.console.warn = (...a) => { if (/rock map|cover ring/.test(a.join(' '))) cerr.push(a.join(' ')); try { cw.apply(W.console, a); } catch (e) {} }; } catch (e) {}
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 900000);
  await P.frames(30);
  W.document.getElementById('bGo').click();
  await P.until(() => { const L = W.FLYDIY_TRIPS, t = L && L[L.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); }, 900000);
  await P.frames(30);
  const Wd = W.FLIGHT_PROBE.world(), cov = W.TREE_FILL.cover(), BIO = W.TREE_FILL.biomes();
  const RM = W.WORLD && W.WORLD.ground && W.WORLD.ground.rockMap ? W.WORLD.ground.rockMap() : null;
  // 1
  const why = W.WORLD && W.WORLD.ground && W.WORLD.ground.rockMapWhy ? W.WORLD.ground.rockMapWhy() : '?';
  { const g = RM ? RM.get() : null;
    ok(!!(g && g.on && !g.off && g.px === 2048 && g.atlasPx === 1024 && g.budgetMs === 1.5),
      '1 the far rock map is awake by default (no ?rocks=1), map 2048 px, atlas 1024 px, plan budget 1.5 ms a frame',
      g ? 'on ' + g.on + ', px ' + g.px + ', atlas ' + g.atlasPx + ', budget ' + g.budgetMs : 'no rock map in this page: ' + why); }
  const C = 32, strip = id => Wd.aerodromes.find(a => a.id === id);
  // (ROCK-DARK, 19 Dec: the new rock look thins by the ring's own rockFarK, 2, where the mix says 8 - one stone in eight, 2.8 x too wide, ran its
  //  clusters into the dark blots the user circled. The number held to here is the one in force, exactly: was the mix's alone)
  const CG = cov.get(), K = m => { const F = BIO.mixes[m] && BIO.mixes[m].forest, k = F && F.rockMapK ? F.rockMapK : 1; return CG.rockNew > 0 ? Math.min(k, CG.rockFarK || 1) : k; };
  const cellsRound = (a, half) => { const out = [], n = Math.ceil(half / C), cx = Math.floor(a.x / C), cz = Math.floor(a.z / C);
    for (let dz = -n; dz <= n; dz++) for (let dx = -n; dx <= n; dx++) out.push([cx + dx, cz + dz]); return out; };
  const key = r => r.p.key + '|' + r.x.toFixed(3) + '|' + r.z.toFixed(3);
  // 2 + 3 + 4 on the squares round the two mountain strips (600 m) and the coast start (1 km)
  const lands = Wd.aerodromes.filter(a => typeof a.hdg === 'number' && a.len > 0 && a.wid > 0 && a.kind !== 'water' && a.kind !== 'meadow');
  // a bush sprite stays where the world lets the bushes grow (world.bushAeroBlocked); a rock off the strip's own surface (wid/2: the ring's
  // pavement law keeps it off the running surface, its 1 m shoulder is ground)
  const inStrip = (x, z, m) => lands.some(a => { const dx = x - a.x, dz = z - a.z, c = Math.cos(a.hdg), s = Math.sin(a.hdg); return Math.abs(dx * c + dz * s) < a.len / 2 && Math.abs(-dx * s + dz * c) < a.wid / 2 + m; });
  const stripBad = [];
  const rocksOf = L => (L || []).filter(r => !(r.p && r.p.kind === 'cover'));
  let mCells = 0, mRocks = 0, mRef = 0, stray = 0, badS = 0, onStrip = 0, kSeen = new Set(), kRef = 0, kMap = 0, kK = 1;
  for (const id of ['mt_strip', 'tw_ski']) { const a = strip(id); if (!a) { ok(false, '2 the strip ' + id + ' exists'); continue; }
    for (const [cx, cz] of cellsRound(a, 600)) {
      const far = cov.rockPlan(cx, cz); if (!far || !far.length) continue;
      const ref = rocksOf(cov.rockPlan(cx, cz, true)), byKey = new Map(ref.map(r => [key(r), r]));
      const fr = rocksOf(far); mCells++; mRocks += fr.length; mRef += ref.length;
      for (const r of far) { const bush = r.p && r.p.kind === 'cover'; if (bush ? !!(Wd.bushAeroBlocked && Wd.bushAeroBlocked(r.x, r.z)) : inStrip(r.x, r.z, 0)) { onStrip++; if (stripBad.length < 5) stripBad.push((bush ? 'bush ' : 'rock ') + r.p.key + ' @' + r.x.toFixed(1) + ',' + r.z.toFixed(1)); } }
      // the cell's K (its centre mix's rockMapK): read off its own records against the ring's
      const perSp = {}, perRef = {}; let kCell = 0;
      for (const r of ref) perRef[r.p.key] = (perRef[r.p.key] || 0) + 1;
      for (const r of fr) { const q = byKey.get(key(r)); if (!q) { stray++; continue; } perSp[r.p.key] = (perSp[r.p.key] || 0) + 1;
        const k = Math.round((r.s / q.s) * (r.s / q.s)); if (!kCell) kCell = k; if (k !== kCell || Math.abs(Math.sqrt(k) - r.s / q.s) > 1e-6) badS++; }
      if (kCell) { kSeen.add(kCell); if (kCell > 1) { kRef += ref.length; kMap += fr.length; kK = kCell; } } }
  }
  const share = kRef ? kMap / kRef : 0;
  ok(mCells > 50 && stray === 0 && badS === 0 && [...kSeen].every(k => k === K('subalpine') || k === K('scree') || k === 1) && kK > 1 && share > 0.8 / kK && share < 1.2 / kK,
    '2 THE SAME ROCKS: every rock the map plans round mt_strip / tw_ski is one the ring plants (same subject, x, z), sqrt(K) wider; a thinned cell keeps about 1 / K of them',
    mCells + ' live cells, ' + mRocks + ' map rocks of ' + mRef + ' ring rocks, K seen ' + [...kSeen].join('/') + ' (subalpine ' + K('subalpine') + ', scree ' + K('scree') + '), stray ' + stray + ', size off ' + badS + '; thinned cells keep ' + kMap + ' of ' + kRef + ' (' + (share * kK).toFixed(2) + ' x 1/' + kK + ')');
  ok(onStrip === 0, '4 NOTHING ON A STRIP round mt_strip / tw_ski: no bush sprite where the world keeps the bushes out (world.bushAeroBlocked - its clearances, and a strip\'s outline once WS-117 lands), no rock on a strip\'s surface (wid/2)', onStrip + ' inside' + (stripBad.length ? ': ' + stripBad.join('; ') : ''));
  // 3 the coast: the start's square (the shingle, the shore - no rockMapK): the map's rocks ARE the ring's
  { const cs = strip('nv_strip'), pos = cs ? [cs.x, 0, cs.z] : null; let cells = 0, same = 0, diff = 0;
    const kCoast = Math.max(K('shingle'), K('shore'));
    if (pos) for (const [cx, cz] of cellsRound({ x: pos[0], z: pos[2] }, 1000)) { const far = rocksOf(cov.rockPlan(cx, cz)); if (!far.length) continue; cells++;
      const ref = rocksOf(cov.rockPlan(cx, cz, true)); if (JSON.stringify(far.map(key)) === JSON.stringify(ref.map(key))) same++; else diff++; }
    ok(!!pos && kCoast === 1 && cells > 20 && diff === 0, '3 THE COAST UNCHANGED (round nv_strip, the shore): the shingle / shore keep K 1 and their map plans exactly the ring\'s rocks',
      'K shingle ' + K('shingle') + ' shore ' + K('shore') + '; ' + cells + ' live cells round nv_strip, ' + same + ' identical, ' + diff + ' differ'); }
  // 5 the cost: the 2 km square round mt_strip
  { const a = strip('mt_strip'); let live = 0, ms = 0, inst = 0, mx = 0;
    if (a) for (const [cx, cz] of cellsRound(a, 1000)) { const t0 = performance.now(); const L = cov.rockPlan(cx, cz); const dt = performance.now() - t0;
      if (L && L.length) { live++; ms += dt; inst += L.length; if (dt > mx) mx = dt; } }
    const mean = live ? ms / live : 0;
    ok(live > 500 && mean <= 1.5 && inst <= 80000, '5 THE COST round mt_strip (2 km): the mean plan of a live cell <= 1.5 ms and the map\'s instances <= 80 000',
      live + ' live cells, mean ' + mean.toFixed(2) + ' ms (max ' + mx.toFixed(1) + '), total ' + ms.toFixed(0) + ' ms, instances ' + inst); }
  // 6 the map paints at mt_strip
  { const a = strip('mt_strip'); let st = null;
    if (RM && a) { const y = Wd.terrainH(a.x, a.z) + 60; W.FLIGHT_PROBE.devFree(a.x, y, a.z, 0, -0.3);
      for (let i = 0; i < 60; i++) { await P.frames(10); st = RM.stat(); if (st.renders > 0 && st.rocks > 0) break; } }
    ok(!!(st && st.renders > 0 && st.rocks > 0 && st.planned > 0), '6 THE MAP PAINTS at mt_strip: cells planned, rocks in the map, rendered',
      st ? 'planned ' + st.planned + ', rocks ' + st.rocks + ', renders ' + st.renders + ', sprites ' + st.sprites + ', last plan ' + (+st.lastPlanMs).toFixed(2) + ' ms' : 'no map'); }
  // 7 the cover row off, and on again, live
  { const a = strip('tw_ski'), was = W.GFX.get().cover, rect = () => { const u = W.WORLD.ground.rockRect ? W.WORLD.ground.rockRect() : null; return u ? u.w : null; };
    let off = null, on = null;
    if (RM && a) { const go = async s => { W.FLIGHT_PROBE.devFree(s.x, Wd.terrainH(s.x, s.z) + 60, s.z, 0, -0.3); };
      W.GFX.set('cover', 'off'); await P.frames(5); const s0 = RM.stat(); await go(a); await P.frames(60); const s1 = RM.stat();
      off = { asleep: s1.asleep, planned: s1.planned - s0.planned, renders: s1.renders - s0.renders, rect: rect(), warm: RM.warm() };
      W.GFX.set('cover', was); for (let i = 0; i < 60; i++) { await P.frames(10); const s = RM.stat(); if (s.renders > s1.renders && s.planned > s1.planned) break; }
      const s2 = RM.stat(); on = { asleep: s2.asleep, planned: s2.planned - s1.planned, renders: s2.renders - s1.renders, rect: rect(), warm: !!RM.warm() }; }
    ok(!!off && off.asleep === true && off.planned === 0 && off.renders === 0 && off.rect === 0 && off.warm === null,
      "7a NO MAP WITH THE COVER OFF: the menu's cover row on 'off' - nothing planned, rendered or read at a fresh place, no programs warmed", JSON.stringify(off));
    ok(!!on && on.asleep === false && on.planned > 0 && on.renders > 0 && on.rect === 1 && on.warm, '7b ...the row back on (live, no reload): the map plans, renders and is read again', JSON.stringify(on)); }
  // 8 (the drawn instances read back off the ring's batches, not a copy kept by the code under test)
  { const RL = W.TREE_FILL.rockLayer ? W.TREE_FILL.rockLayer() : null, rows = [], bad = []; let total = 0, worst = 0, control = 0;
    if (RL) { const dials = RL.get(), M = new W.THREE.Matrix4(), V = new W.THREE.Vector4();
      RL.set({ on: true, maxCells: 99999 });
      const drawn = () => { const out = []; RL.root.traverse(b => { if (!b.isBatchedMesh) return; const n = b.maxInstanceCount;
        for (let i = 0; i < n; i++) { let g; try { g = b.getGeometryIdAt(i); } catch (e) { continue; }   // (a free slot)
          b.getMatrixAt(i, M); b.getColorAt(i, V); out.push([b.material.uuid, b.castShadow ? 1 : 0, g, ...M.elements, V.x, V.y, V.z, V.w].join(',')); } }); return out.sort(); };
      const plant = (a, every) => { RL.set({ everyNode: every }); RL.replant(); const s0 = RL.stat().nodes, r = RL.plantNear(a.x, Wd.terrainH(a.x, a.z) + 60, a.z, 500, 1e9);
        return { L: drawn(), cells: r.built, nodes: (RL.stat().nodes - s0) / Math.max(1, r.built) }; };
      for (const id of ['HOME', 'mt_strip', 'nv_strip', 'w2', 'w11', 'w14']) { const a = strip(id); if (!a) { bad.push(id + ' is missing'); continue; }
        const now = plant(a, dials.everyNode), ref = plant(a, 1); let diff = Math.abs(now.L.length - ref.L.length);
        for (let i = 0; i < Math.min(now.L.length, ref.L.length); i++) if (now.L[i] !== ref.L[i]) diff++;
        if (diff) bad.push(id + ' ' + diff + ' differ'); if (!ref.L.length) bad.push(id + ' has no rock');
        total += ref.L.length; worst = Math.max(worst, now.nodes); control = Math.max(control, ref.nodes);
        rows.push(id + ' ' + now.L.length + ' rocks, ' + now.nodes.toFixed(1) + ' nodes a cell'); }
      RL.set(dials); RL.replant(); }
    ok(!!RL && !bad.length && total > 500, "8a THE ROCKS' RING, ITS GROUND ASKED UNDER THE STONES ONLY: every rock the one planted with every node asked, value for value, round six airfields", bad.length ? bad.join('; ') : total + ' rocks');
    ok(!!RL && rows.length === 6 && worst > 0 && worst <= 40 && control > 280, '8b ...and at most 40 nodes a cell asked round each (all of them: ' + control.toFixed(0) + ')', rows.join('; ')); }
  // 9 - THE LIMITS COME FROM THE RULE, none from a run: SH the share asked of the rocks (0.5 ms a frame, A0's), CELL = 1 the clock's own unit
  // (a cell's mean cost round HOME is made 1 ms). A frame may end the cell it had started when the share ran out, so ANY frame: SH + CELL. The sun map's
  // frames plant nothing, two in three are left, so the MEAN: (SH + CELL) x 2/3. And a flight must have planted the cells that stand inside 300 m at
  // its end: they lay past the ring's 800 m at its start (it flies 1100 m), so fewer than pi 300^2 / cell^2 planted = it measured nothing
  { const RL = W.TREE_FILL.rockLayer ? W.TREE_FILL.rockLayer() : null, CRG = W.COVER_RING, a = strip('HOME'), cam = W.FLIGHT_PROBE.camera ? W.FLIGHT_PROBE.camera() : null, SR = W.SHADOW_RATE, clk = P.clock;
    const SH = 0.5, CELL = 1, NEAR = 300, ANY = SH + CELL, MEAN = ANY * 2 / 3;
    let R = null, calls = 0, need = 0; const why = !RL ? 'no rock layer' : !CRG.LEDGER ? 'no ledger to spend' : !a ? 'no HOME' : !cam ? 'no camera' : !SR ? 'no SHADOW_RATE' : !clk ? 'no clock' : '';
    if (!why) { const dials = RL.get(), step0 = clk.step, due0 = SR.due, tl0 = W.document.timeline, pos0 = cam.position.clone(), V = 55, FM = 1000 / 30, N = 600, C9 = dials.cell, R9 = dials.reach, U = V * N * FM / 2000;
      const dx = Math.cos(a.hdg), dz = Math.sin(a.hdg), y = Wd.terrainH(a.x, a.z) + 62; let t = clk.t + 60000, n = 0, due = false; need = Math.floor(Math.PI * NEAR * NEAR / (C9 * C9));
      SR.due = () => due; W.document.timeline = { get currentTime() { return n; } };
      // one frame: the eye there, the clock at its start, the ledger spent (or not), the rocks' update alone
      const frame = (u, spent) => { n++; t += FM; clk.t = Math.max(clk.t, t); t = clk.t; due = n % 3 === 0; cam.position.set(a.x + dx * u, y, a.z + dz * u); CRG.LEDGER.at = n; CRG.LEDGER.spent = spent ? CRG.LEDGER_MS : 0; RL.update(); return RL.stat(); };
      // a flight: the ring full at its start, then 600 frames; blind: the rings cannot see the sun map's cadence (sunMapFrame reads window's)
      const fly = (shareMs, blind) => { RL.set({ shareMs }); RL.replant(); if (blind) W.SHADOW_RATE = undefined;
        try { for (let i = 0; i < 4; i++) { clk.step = 1e-7; RL.plantNear(a.x - dx * U, y, a.z - dz * U, R9 + C9, 1e9); frame(-U, false); }
          clk.step = CELL / Math.max(1, calls); let near = 0, worst = 0, onSun = 0, ms = 0, most = 0; const first = RL.stat();
          for (let i = 0; i < N; i++) { const before = RL.stat(), st = frame(-U + V * i * FM / 1000, true), g = RL.gaps();
            if (g.m && g.d !== null && g.d < NEAR) near++; worst = Math.max(worst, g.m); if (due && (st.nodes !== before.nodes || st.built !== before.built)) onSun++; ms += st.plantMs; most = Math.max(most, st.plantMs); }
          const end = RL.stat(); return { near, worst, onSun, ms: ms / N, most, queued: end.queued, built: end.built - first.built, shared: (end.shared || 0) - (first.shared || 0) };
        } finally { W.SHADOW_RATE = SR; } };
      try { RL.set({ on: true, maxCells: 99999 }); RL.replant();
        // what a cell costs on the gate's clock: the calls it makes, then the step that makes it CELL
        clk.step = 1e-5; RL.plantNear(a.x, y, a.z, R9 + C9 * 2, 1e9); RL.replant(); const c0 = clk.t, b = RL.plantNear(a.x, y, a.z, 400, 1e9).built; calls = (clk.t - c0) / 1e-5 / Math.max(1, b);
        R = { as: fly(dials.shareMs), none: fly(0), big: fly(SH * 4), blind: fly(dials.shareMs, true) };
      } finally { SR.due = due0; if (tl0 === undefined) delete W.document.timeline; else W.document.timeline = tl0; clk.step = step0; cam.position.copy(pos0); CRG.LEDGER.at = null; CRG.LEDGER.spent = 0; RL.set(dials); RL.replant(); } }
    const r = R && R.as, full = q => !!q && q.built >= need, A = q => full(q) && q.near === 0, B9 = q => full(q) && q.onSun === 0, C = q => full(q) && q.ms <= MEAN && q.most <= ANY;
    const fA = q => q.near + ' of 600 frames with a cell missing inside 300 m, at most ' + q.worst + ' missing in all, ' + q.queued + ' waiting at the end, ' + q.built + ' planted', fC = q => 'mean ' + q.ms.toFixed(2) + ', most ' + q.most.toFixed(2) + ' ms';
    ok(A(r), "9a THE ROCKS ARE NOT STARVED: 20 s at 55 m/s over HOME with the frame's ledger spent before their turn on every frame, no cell of theirs missing inside 300 m", r ? fA(r) + ' (at least ' + need + '), ' + r.shared + ' frames on the share, ' + calls.toFixed(0) + ' clock calls a cell' : why);
    ok(B9(r), '9b ...and nothing planted on a frame that draws the sun map (one in three)', r ? r.onSun + ' of 200' : why);
    ok(C(r), '9c ...for at most the share and the cell it had started: ' + ANY + ' ms on any frame, ' + MEAN.toFixed(2) + ' on the mean (a cell = 1 ms)', r ? fC(r) : why);
    ok(!!R && R.none.near > 0, '9d THE SAME FLIGHT SPOILED IS SEEN: without the share rocks are missing inside 300 m', R ? fA(R.none) : why);
    ok(!!R && R.blind.onSun > 0, "9e ...without the sun map's rule something is planted on its frames", R ? R.blind.onSun + ' of 200' : why);
    ok(!!R && full(R.big) && !C(R.big), '9f ...with a share four times too big it costs more than 9c allows', R ? fC(R.big) : why); }
  const cerr2 = cerr.filter(x => !/sheet EMPTY/.test(x)); if (cerr2.length) console.log('page console: ' + cerr2.slice(0, 5).map(x => x.slice(0, 300)).join(' | '));
  const errs = P.errors.filter(x => !/sheet EMPTY/.test(x)); if (errs.length) console.log('page errors: ' + errs.slice(0, 3).join(' | '));
  console.log('GATE ROCKMAP: ' + (fails ? 'FAIL' : 'PASS'));
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAILED ' + (e && e.stack || e)); console.log('GATE ROCKMAP: FAIL'); process.exit(1); });
