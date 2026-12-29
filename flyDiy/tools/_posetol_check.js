#!/usr/bin/env node
// _posetol_check.js - GATE POSETOL (WS-596, A0 25 Dec): THE SKIN'S POSE TOLERANCE NEVER SHOWS. app.js poseTolNow lets a frame keep
// the skin it last posed while every node is within the eye's tolerance (1/4 px at the aeroplane's nearest point, 0.3-3 mm), and
// rigTolOf does the same per rig (PER-MESH, from each rig's own nearest point). No other gate names it, so this one holds its rules:
//   1 BOUNDED   over a taxi, an orbit -> cockpit switch in one frame (and back) and a hard landing, every drawn vertex stays within
//               its bound of the exact pose: the reference page (?posetol=0, the old path, itself 0.3 mm behind at most) flown
//               frame for frame beside it - per mesh, the largest vertex gap <= 0.25 px at that mesh's nearest point to the eye
//               plus the two floors (2 x 0.3 mm). (The 0.3-3 mm is the NODES' tolerance: a skin vertex rides its nodes' frames, so
//               its own gap may be a lever longer - posetol-1 measured 5.2 mm at 0.15 px; the drawn bound is the pixel. The nodes'
//               own row: the largest node move a kept frame hid, in pixels at the nearest point, <= 0.25 - POSE_TOL.S.maxSkipPx);
//   2 DAMAGE    a hard landing that breaks the gear (12 m/s): the frame a break, a part coming off or a yield's set moves the damage state is forced exact (poseTolS.why 'dmg':
//               the floor and every rig written) - that frame's gap within the two floors;
//   3 HELD      the player's pause and photo mode draw the exact pose ('held') - within the two floors from their first frame;
//               (the game has no replay; a future one passes window.FLYDIY_POSE_TOL = 0 - a source row below)
//   4 OFF       ?posetol=0 is the old path: never a skip past the floor, never a link-only frame, every rig written
//   SEES        the game page really skips (frames kept > 0 in the taxi, rigs kept > 0): the bound is not met by never skipping;
//               POSE-LIST (WS-771 part 2, A0 28 Dec): the other lists' items too (struts, gear legs, control surfaces, floats,
//               tail parts: POSE_TOL.S.lst), each decided on its own inputs against the ones it wrote with; row 1 holds them
//               to the same bound (every drawn mesh is compared), row 4 forces them with ?posetol=0. --build dc3: the big twin;
//   1 SEAMS     (A0 28 Dec) two meshes that share an edge keep their buffers on different pictures: the gap between a posed
//               mesh's vertex and its nearest neighbour of another mesh (within 10 mm on the first frame, up to 30000 pairs)
//               against the exact page's, <= 1/4 px a side (0.5 px) + the floors; its negative control is a crack planted on
//               the game page at 2 x the bound at its own point (over) and at 1/2 (not over) - row 1 already bounds each mesh
//               to 1/4 px, so the x30 taxi seldom parts two neighbours;
//   EYE         the chase eye 9 m out, or the card's viewDist when 9 m stands inside the aeroplane's box (the DC-3);
//   5 INSIDE    (WS-771 part 3, A0 29 Dec) an inside piece (a liner, the cabin's leather: material aeroInside) seen from outside
//               ('eye') may lag 1 px, capped per piece by the game (half its gap to the outer skin, the gap less 5 mm, <= 12 mm):
//               row 1 holds such a mesh to min(cap, 1 px) + the floors. The gate MEASURES THE GAP ITSELF (its own point-to-
//               triangle, every vertex of each capped piece to every outer triangle within 30 mm, on the exact page): every cap
//               within half the gate's gap (+ 1 mm), and every frame no capped piece's largest move off the exact pose plus the
//               outer skin's largest reaches the gate's gap (no inside point through the skin). Its negative control: a vertex
//               of the capped piece planted on the game page AT the gap is a crossing, at 1/4 of it is not. --build dc3 / otter
//               / c172: the DC-3 must use the looser tolerance (SEES); a glazed or open cabin uses none (why glass / open);
//   NEGATIVE CONTROL  a last taxi on the game page with window.FLYDIY_POSE_TOLX = 30 (the tolerance widened past its bound) must
//               break row 1's bound (two pages, not three: a page in node boots in ~6 min).
// The pages are the page in node (tools/_page_node.js, a seeded Math.random, a virtual clock), inline (?simw=0: one sim, the
// same steps on every page), the user's Cub, damage on. The pages fly in lockstep: the same controls, the same frames; their
// nodes must agree to the bit (the pose never feeds the physics) or the comparison means nothing (a row).
// Usage: node tools/_posetol_check.js [--build cub] [--frames=N (the taxi, default 240)]. Exit 1 on any FAIL. No --help.
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const argv = process.argv.slice(2);
const arg = (k, d) => { const a = argv.find(x => x.startsWith('--' + k + '=')); if (a) return a.slice(k.length + 3); const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : d; };
const BUILDS = { cub: 'builds/cub_2026-09-20_corrected.json', dc3: 'builds/candidates/dc3_2026-10.json',   // (dc3: WS-771 part 2's big twin, by --build dc3)
  otter: 'builds/player/twin_otter_v2_2026-12-24.json', c172: 'builds/cessna172r_2026-12-26.json' };      // (WS-771 part 3's other cabins)
const BK = arg('build', 'cub'), TAXI = +arg('frames', 240) || 240;
if (require('v8').getHeapStatistics().heap_size_limit < 7e9 && !process.env.POSETOL_CHILD) {
  const r = require('child_process').spawnSync(process.execPath, ['--max-old-space-size=8192', __filename].concat(argv), { stdio: 'inherit', env: Object.assign({}, process.env, { POSETOL_CHILD: '1' }) });
  process.exit(r.status == null ? 1 : r.status);
}
let fails = 0;
const ok = (c, msg, detail) => { if (!c) fails++; console.log((c ? '  PASS ' : '  FAIL ') + msg + (detail ? '  [' + detail + ']' : '')); };
const FLOOR = 3e-4, MAX = 3e-3, PX = 0.25, FLOORS = 2 * FLOOR, PX_IN = 1, IN_C = 0.03, CANVAS_W = 1920, CANVAS_H = 1080;   // (the player's canvas: the page's own window)
// (row 5) the distance from p to the triangle a b c: the plane's when p projects inside it, else the nearest of the three edges
function segD(px, py, pz, ax, ay, az, bx, by, bz) { const ux = bx - ax, uy = by - ay, uz = bz - az, L = ux * ux + uy * uy + uz * uz;
  const t = L > 0 ? Math.max(0, Math.min(1, ((px - ax) * ux + (py - ay) * uy + (pz - az) * uz) / L)) : 0; return Math.hypot(px - ax - t * ux, py - ay - t * uy, pz - az - t * uz); }
function triDist(px, py, pz, T, o) {
  const ax = T[o], ay = T[o + 1], az = T[o + 2], bx = T[o + 3], by = T[o + 4], bz = T[o + 5], cx = T[o + 6], cy = T[o + 7], cz = T[o + 8];
  const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az, nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, nn = nx * nx + ny * ny + nz * nz;
  if (nn > 1e-24) { const t = ((px - ax) * nx + (py - ay) * ny + (pz - az) * nz) / nn, qx = px - t * nx, qy = py - t * ny, qz = pz - t * nz;
    const s = (x0, y0, z0, x1, y1, z1) => { const ex = x1 - x0, ey = y1 - y0, ez = z1 - z0, wx = qx - x0, wy = qy - y0, wz = qz - z0; return (ey * wz - ez * wy) * nx + (ez * wx - ex * wz) * ny + (ex * wy - ey * wx) * nz; };
    if (s(ax, ay, az, bx, by, bz) >= 0 && s(bx, by, bz, cx, cy, cz) >= 0 && s(cx, cy, cz, ax, ay, az) >= 0) return Math.abs(t) * Math.sqrt(nn); }
  return Math.min(segD(px, py, pz, ax, ay, az, bx, by, bz), segD(px, py, pz, bx, by, bz, cx, cy, cz), segD(px, py, pz, cx, cy, cz, ax, ay, az)); }
// (row 5) a crossing: the piece's largest move off the exact pose plus the outer skin's reaches the gate's own gap
const crosses = (eIn, eSkin, gap) => eIn + eSkin >= gap;

// 4 (static): the old path and the forced reasons, read off app.js as written
{ const src = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'app.js'), 'utf8');
  const fn = name => { const i = src.indexOf('function ' + name + '('); return i < 0 ? '' : src.slice(i, src.indexOf('\n  }\n', i) > 0 ? src.indexOf('\n  }\n', i) : i + 4000); };
  const now = fn('poseTolNow');
  ok(/const POSE_TOL_OFF = typeof window !== 'undefined' && \/\[\?&\]posetol=0/.test(src) && /if \(POSE_TOL_OFF \|\| window\.FLYDIY_POSE_TOL === 0 \|\|/.test(now)
    && /function poseLinkOnlyOk\(\) \{ return !POSE_TOL_OFF && window\.FLYDIY_POSE_TOL !== 0/.test(src) && /\/\^\(net\|off\|garage\|held\|dmg\|cam\)\$\/\.test/.test(src),
    '4 ?posetol=0 / FLYDIY_POSE_TOL = 0: the floor everywhere, no link-only frame, every rig written (a future replay sets FLYDIY_POSE_TOL = 0)');
  ok(/held = !!\(userPaused \|\| photoOn\)/.test(now) && /const dmgMoved = dk !== S\.dmgK; S\.dmgK = dk;/.test(now) && now.indexOf('dmgMoved') < now.indexOf('if (POSE_TOL_OFF'),
    '2/3 the pause, photo mode and a moved damage state are forced exact before any other reason (the cockpit\'s included)');
  // (POSETOL dc3, 29 Dec: a forced frame poses even when no node moved - the pause kept the per-item skips' stale buffers, 2.46 mm at
  // 40 m - and a view change is forced: the pose runs on the old view's camera. The frame rows below see both: the pause's held
  // frames and the 'cam' frame are forced frames, within the two floors)
  ok(/const mustExact = !!rigWhy && rigWhy !== 'net' && !model\._poseExact;/.test(src) && /still = same && keptOk && !brkCageOn\(\) && !mustExact;/.test(src)
    && /model\._poseExact = still \? !!model\._poseExact && errS === 0 : !linkOnly && rigForce && \(listForce \|\| POSE_LIST_OFF\);/.test(src)
    && /const camSw = S\.cmPrev !== undefined && S\.cmPrev !== cm; S\.cmPrev = cm;/.test(now) && now.indexOf("S.why = 'cam'") > 0 && now.indexOf("S.why = 'cam'") < now.indexOf('if (POSE_TOL_OFF'),
    '2/3 a forced frame is exact even when nothing moved (mustExact, model._poseExact), and a view change is forced (\'cam\') before the cockpit\'s floor');
  // (POSETOL at the player's canvas, 29 Dec: the orbit written straight since the camera was placed - camSet, a reveal, a new
  // card's view distance - is a view change too: placeCamera records the orbit it drew, the pose forces the frame that finds it moved)
  ok(/function placeCamera\(\) \{\s+CAM_AT\.n\+\+; CAM_AT\.az = az; CAM_AT\.el = el; CAM_AT\.dist = dist;/.test(src)
    && /const camJump = CAM_AT\.n > 0 && \(az !== CAM_AT\.az \|\| el !== CAM_AT\.el \|\| dist !== CAM_AT\.dist\);/.test(now)
    && /if \(\(camSw \|\| camJump\) && !POSE_TOL_OFF && window\.FLYDIY_POSE_TOL !== 0 && !inGarage\) \{ S\.why = 'cam';/.test(now),
    '2/3 the orbit written straight (camSet, a reveal, a new card\'s view) is a view change: the frame that finds it moved since placeCamera is forced (\'cam\')');
  // (POSETOL at the player's canvas, 29 Dec: a still or link-only frame stands only while what the last pose kept - each rig's
  // lag, the lists' largest - plus the nodes' move since fits each tolerance NOW; the rows 1 above see it, these hold the source)
  ok(/const keptOk = nodesIn && poseKeptOk\(errS, tolS\);/.test(src) && /linkOnly = !still && structOk && keptOk && /.test(src)
    && /if \(K\.L > 0 && K\.L \+ errS > tolS\) return false;/.test(src) && /poseRebase\(K\); return errS <= K\.slack; \}/.test(src)
    && /K\.slack -= \(1 - Math\.max\(0, f\)\) \* K\.tmax;/.test(src) && /else poseRebase\(model\._poseK\);/.test(src)
    && /if \(mvR <= tR\) \{ poseTolS\.rigS = \(poseTolS\.rigS \|\| 0\) \+ 1; poseKeepRig\(r, mvR, gainR, tR\); continue; \}/.test(src) && /lstCount\(k, true\); if \(POSE_K && mv > POSE_K\.L\) POSE_K\.L = mv;/.test(src),
    '1 WHAT THE LAST POSE KEPT: a still / link-only frame only while each kept lag + the nodes\' move since fits its tolerance now (a closer view, a grown canvas, a lag near its edge: the frame is posed)');
  ok(/function poseTolX\(\) \{ const k = typeof window !== 'undefined' \? \+window\.FLYDIY_POSE_TOLX : 0; return k > 1 \? k : 1; \}/.test(src),
    '  the negative control\'s widening is 1 unless a page sets FLYDIY_POSE_TOLX > 1');
  ok(/const POSE_LIST_OFF = typeof window !== 'undefined' && \/\[\?&\]poselist=0/.test(src) && (src.match(/!listForce && !POSE_LIST_OFF && /g) || []).length >= 5 && /listForce = !!rigWhy && rigWhy !== 'net';/.test(src),
    '4 POSE-LIST: every other list keeps an item only when the rigs may (listForce: ?posetol=0, held, dmg, a break...; the 1 s net at the floor) and not with ?poselist=0');
  ok(/const inCap = S\.why === 'eye' \? inCapOf\(r\) : 0;/.test(src) && /Math\.min\(INSIDE_CAP, e\.g \/ 2, e\.g - POSE_TOL_MAX - INSIDE_M\)/.test(src) && /if \(!POSE_TOL_OFF\) inStep\(\);/.test(src) && /aeroCabinCoverage\(true, curDef && curDef\.spec\) === 0/.test(src),
    '5 INSIDE: the looser tolerance only on the eye\'s frames, capped by the measured gap (half, and less 5 mm), measured only with the tolerance on, never in an open cabin');
}

async function open(tag, query, pre) {
  const { openPage } = require('./_page_node.js');
  const hooks = { afterScript(name, P) { if (/gfx_settings\.js/.test(name) && P.win.GFX) P.win.GFX.set('preset', 'retro'); if (name === 'src/viewer/app.js' && pre) pre(P.win); } };
  const P = await openPage({ quiet: true, hooks, query: 'gfx=retro&simw=0&damage=1' + (query || ''), storage: { 'flydiy.wip': fs.readFileSync(path.join(ROOT, BUILDS[BK] || BK), 'utf8') } });
  const W = P.win; if (pre) pre(W);
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 900000);
  const n0 = (W.FLYDIY_TRIPS || []).length; W.document.getElementById('bGo').click();
  const tripDone = () => { const T = W.FLYDIY_TRIPS || []; const t = T[T.length - 1]; return T.length > n0 && !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); };
  await P.until(tripDone, 900000);
  const FP = W.FLIGHT_PROBE; for (let i = 0; i < 600 && !(FP.sim() && !FP.over()); i++) await P.frames(1);
  for (let i = 0; i < 20; i++) await P.frames(1);
  // THE PLAYER'S CANVAS (REDS 29 Dec): the node page's canvas reports its own height as its layout height (tools/_page_dom.js),
  // so the game's resize kept the browser's default 300 x 150 - every pixel here (the game's POSE_TOL and this gate alike) was
  // 7x the player's. In play the canvas fills the window at full render scale (retro included): the page's own window, 1920 x
  // 1080 at devicePixelRatio 1, is given to both pages here - the renderer, the canvas and the camera's aspect
  const R = FP.renderer(), cam = FP.camera(); R.setSize(CANVAS_W, CANVAS_H, false); cam.aspect = CANVAS_W / CANVAS_H; cam.updateProjectionMatrix();
  console.log('  (' + tag + ' page live: ' + !!(FP.sim() && !FP.over()) + '; canvas ' + R.domElement.width + ' x ' + R.domElement.height + ')');
  return P;
}

(async () => {
  const pages = { game: await open('game', ''), ref: await open('reference', '&posetol=0') };
  const names = Object.keys(pages), W = n => pages[n].win, FP = n => W(n).FLIGHT_PROBE;
  const all = f => names.forEach(n => f(n, W(n), FP(n)));
  const step = async k => { for (let i = 0; i < k; i++) { for (const n of names) await pages[n].frames(1); frame(); } };
  // the meshes' positions in traversal order (the same model on every page)
  const meshes = n => { const m = FP(n).model(), o = []; if (m && m.grp) m.grp.traverse(x => { if (x.isMesh && x.visible !== false && x.geometry && x.geometry.attributes.position) o.push(x); }); return o; };
  const T = { phase: 'taxi', rows: {}, nodeGap: 0, frames: 0, worst: null };
  const row = (ph, a) => { const R = T.rows[ph] || (T.rows[ph] = { n: 0, maxM: 0, maxPx: 0, over: 0, overW: null, forced: 0, forcedMaxM: 0, forcedOver: 0, negOver: 0, negMaxPx: 0, why: {} }); return R; };
  const V = { x: 0, y: 0, z: 0 };
  function frame() {
    T.frames++;
    const sg = FP('game').sim(), sr = FP('ref').sim(); if (sg && sr && sg.p && sr.p) { let g = 0; for (let i = 0; i < sg.p.length; i++) g = Math.max(g, Math.abs(sg.p[i] - sr.p[i])); T.nodeGap = Math.max(T.nodeGap, g); }
    const S = W('game').POSE_TOL.S, asked = S.frames !== T.lastF; T.lastF = S.frames; const why = asked ? String(S.why || '?') : 'not asked', forced = /^(dmg|held|net|off|garage|cam|not asked)$/.test(why);
    const cam = FP('game').camera(), h = FP('game').renderer().domElement.height || 0, rad = cam.fov * Math.PI / 180;
    const MG = meshes('game'), MR = meshes('ref'), neg = T.phase === 'negative', R = row(T.phase); R.n++; R.why[why] = (R.why[why] || 0) + 1;
    if (MG.length !== MR.length) { R.shape = (R.shape || 0) + 1; return; }
    const e = cam.position;
    // (row 5) the game's caps on this frame (the eye's frames only, once measured), and each mesh's largest vertex move (metres)
    const mg = FP('game').model(), capOf = new Map(), wantE = !!T.inGap, eIn = []; let eSkin = 0;
    if (why === 'eye' && mg && mg.rigs && mg._in && mg._in.st === 'done' && mg._in.ok) for (const r of mg.rigs) if (r && r._inCap > 0 && r.posAttr) capOf.set(r.posAttr, r._inCap);
    for (let k = 0; k < MG.length; k++) {
      const a = MG[k].geometry.attributes.position.array, b = MR[k].geometry.attributes.position.array;
      if (a.length !== b.length) { R.shape = (R.shape || 0) + 1; continue; }
      let d = 0; for (let i = 0; i < a.length; i++) { const x = Math.abs(a[i] - b[i]); if (x > d) d = x; }
      if (wantE && !MR[k].isInstancedMesh && !MR[k].isSkinnedMesh) { let e2 = 0; for (let i = 0; i + 2 < a.length; i += 3) { const dx = a[i] - b[i], dy = a[i + 1] - b[i + 1], dz = a[i + 2] - b[i + 2], s = dx * dx + dy * dy + dz * dz; if (s > e2) e2 = s; }
        if (T.inGap.has(MR[k])) eIn.push([MR[k], Math.sqrt(e2), MG[k].name || k]); else if (!T.inMesh.has(MR[k])) eSkin = Math.max(eSkin, Math.sqrt(e2)); }
      // the mesh's nearest point to the eye (world metres), from every 7th vertex
      const M = MG[k].matrixWorld.elements; let dm = Infinity;
      for (let i = 0; i + 2 < a.length; i += 21) { const x = a[i], y = a[i + 1], z = a[i + 2];
        V.x = M[0] * x + M[4] * y + M[8] * z + M[12]; V.y = M[1] * x + M[5] * y + M[9] * z + M[13]; V.z = M[2] * x + M[6] * y + M[10] * z + M[14];
        const q = Math.hypot(V.x - e.x, V.y - e.y, V.z - e.z); if (q < dm) dm = q; }
      const mpp = h > 0 && dm < Infinity ? rad / h * Math.max(dm, 0.05) : 0;   // world metres a pixel at that point
      const px = mpp > 0 ? (d - FLOORS) / mpp : 0, bound0 = mpp > 0 ? PX * mpp + FLOORS : MAX + FLOORS, cap = capOf.get(MG[k].geometry.attributes.position) || 0;
      const bound = cap > 0 && mpp > 0 ? Math.max(bound0, Math.min(cap, PX_IN * mpp) + FLOORS) : bound0;   // (row 5: a capped inside piece, min(cap, 1 px))
      if (cap > 0 && !neg && d > bound0 + 1e-6) T.inUsed = (T.inUsed || 0) + 1;
      if (d > R.maxM) R.maxM = d; if (px > R.maxPx) R.maxPx = px;
      if (d > bound + 1e-6) { R.over++; if (!R.overW || d - bound > R.overW.by) R.overW = { by: d - bound, d, bound, mesh: MG[k].name || k, why, frame: T.frames }; }
      if (forced) { if (d > R.forcedMaxM) R.forcedMaxM = d; if (d > FLOORS + 1e-6) R.forcedOver++; }
      if (neg && d > bound + 1e-6) R.negOver++; if (neg && px > R.negMaxPx) R.negMaxPx = px;
    }
    // (row 5) no inside point through the skin: each capped piece's largest move + the outer skin's largest, against the gate's gap
    for (const [m, ek, nm] of eIn) { const gap = T.inGap.get(m), q = (ek + eSkin) / gap;
      if (neg) { if (crosses(ek, eSkin, gap)) T.inCrossNeg = (T.inCrossNeg || 0) + 1; continue; }
      if (q > (T.inRatio || 0)) T.inRatio = q;
      if (crosses(ek, eSkin, gap)) { T.inCross = (T.inCross || 0) + 1; if (!T.inCrossW || q > T.inCrossW.q) T.inCrossW = { q: +q.toFixed(3), mesh: nm, inMm: +(ek * 1000).toFixed(3), skinMm: +(eSkin * 1000).toFixed(3), gapMm: +(gap * 1000).toFixed(3), phase: T.phase, why, frame: T.frames }; } }
    // SEAMS (A0 28 Dec, WS-771 part 2): two meshes that share an edge (a strip and its rib, a strut and its fitting) keep their
    // buffers on different pictures, so the gap BETWEEN them is checked too, not only each against the exact page: the pairs of
    // vertices of two different meshes, ONE OF THEM POSED (a skin rig, a strut, a gear leg, a surface, a float, a tail part: the
    // meshes whose buffers a frame may keep), the other its nearest vertex of any other mesh within 10 mm on the first frame (the
    // reference page's) - every 2nd posed vertex, at most 64 pairs a mesh pair and a fair share a posed mesh, 30000 in all. (The
    // first cut took coincident vertices in mesh order: the 30000 filled with still meshes that move together and never part.)
    // Every frame the game page's gap less the reference's, in pixels at that point. Bound: 1/4 px each side (0.5 px) + the floors
    if (!T.seams) { const C = 0.01, q = v => Math.floor(v / C), G = new Map(), WP = [], P = [], cnt = new Map(), mr = FP('ref').model() || {}, posed = new Set();
      for (const L of [mr.rigs, mr.moving, mr.strutRigs, mr.stretchRigs, mr.surfParts, mr.floatRigs, mr.anchorRigs, mr.linkRigs]) for (const r of L || []) if (r && r.posAttr) posed.add(r.posAttr);
      for (let k = 0; k < MR.length; k++) { const a = MR[k].geometry.attributes.position.array, M = MR[k].matrixWorld.elements, w = new Float64Array(a.length);
        for (let i = 0; i + 2 < a.length; i += 3) { const x = a[i], y = a[i + 1], z = a[i + 2];
          const wx = w[i] = M[0] * x + M[4] * y + M[8] * z + M[12], wy = w[i + 1] = M[1] * x + M[5] * y + M[9] * z + M[13], wz = w[i + 2] = M[2] * x + M[6] * y + M[10] * z + M[14];
          const key = q(wx) + ',' + q(wy) + ',' + q(wz); let c = G.get(key); if (!c) G.set(key, c = []); c.push(k, i); }
        WP.push(w); }
      const PK = MR.map(m => posed.has(m.geometry.attributes.position)), nP = PK.filter(Boolean).length, per = Math.max(64, Math.floor(30000 / Math.max(1, nP)));
      for (let k = 0; k < MR.length && P.length < 30000; k++) { if (!PK[k]) continue; const w = WP[k]; let mine = 0;
        for (let i = 0; i + 2 < w.length && mine < per && P.length < 30000; i += 6) { const cx = q(w[i]), cy = q(w[i + 1]), cz = q(w[i + 2]); let best = C, bk = -1, bi = -1;
          for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) { const c = G.get((cx + dx) + ',' + (cy + dy) + ',' + (cz + dz)); if (!c) continue;
            for (let j = 0; j < c.length; j += 2) { const k2 = c[j]; if (k2 === k) continue; const v = WP[k2], i2 = c[j + 1], dd = Math.hypot(v[i2] - w[i], v[i2 + 1] - w[i + 1], v[i2 + 2] - w[i + 2]); if (dd < best) { best = dd; bk = k2; bi = i2; } } }
          if (bk < 0) continue; const pk = k < bk ? k + '|' + bk : bk + '|' + k, n = cnt.get(pk) || 0; if (n >= 64) continue;
          cnt.set(pk, n + 1); P.push([k, i, bk, bi]); mine++; } }
      T.seams = P; T.seamMG = MG.slice(); T.seamMR = MR.slice(); T.seamMax = 0; T.seamOver = 0; T.seamW = null; T.seamPosed = nP; T.seamMeshPairs = cnt.size; }
    seamScan(T.seamMG, T.seamMR, e, h, rad, (px, ex, over) => {
      if (neg) { if (over) T.seamNeg = (T.seamNeg || 0) + 1; return; }
      if (px > T.seamMax) T.seamMax = px;
      if (over) { T.seamOver++; if (!T.seamW || px > T.seamW.px) T.seamW = { px: +px.toFixed(3), mm: +(ex * 1000).toFixed(3), phase: T.phase, why, frame: T.frames }; } }, null, capOf.size ? capOf : null);
    if (forced) R.forced++;
  }
  // every seam pair whose gap opened against the exact page: each(px past the floors, the gap's excess in metres, over the bound?)
  function seamScan(MG, MR, e, h, rad, each, list, skip) {   // (skip: row 5's capped inside pieces this frame, by position attribute)
    const wp = (m, i) => { const a = m.geometry.attributes.position.array, M = m.matrixWorld.elements, x = a[i], y = a[i + 1], z = a[i + 2];
      return [M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14]]; };
    const gap = (L, p) => { const A = wp(L[p[0]], p[1]), B = wp(L[p[2]], p[3]); return [Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]), A]; };
    for (const p of list || T.seams || []) { if (skip && MG[p[0]] && MG[p[2]] && (skip.has(MG[p[0]].geometry.attributes.position) || skip.has(MG[p[2]].geometry.attributes.position))) continue; if (!MG[p[0]] || !MG[p[2]] || !MG[p[0]].visible || !MG[p[2]].visible || !MR[p[0]].visible || !MR[p[2]].visible || p[1] + 2 >= MG[p[0]].geometry.attributes.position.array.length || p[3] + 2 >= MG[p[2]].geometry.attributes.position.array.length) continue;
      const [g, A] = gap(MG, p), [r] = gap(MR, p), ex = g - r; if (!(ex > 0)) continue;
      const dm = Math.max(Math.hypot(A[0] - e.x, A[1] - e.y, A[2] - e.z), 0.05), mpp = h > 0 ? rad / h * dm : 0, px = mpp > 0 ? (ex - 2 * FLOORS) / mpp : 0;
      each(px, ex, mpp > 0 && ex > 2 * PX * mpp + 2 * FLOORS + 1e-6); }
  }
  // (row 5) THE GATE'S OWN GAP, once, on the exact page as it stands: the capped pieces (the game's rigs with a cap) and every
  // other visible mesh not inside as the outer skin (a mesh of several materials by its groups; instanced and skinned meshes left
  // out, as the game does), in world metres; every vertex of a piece to every outer triangle in the 27 cells round it (30 mm
  // cells: a triangle within 30 mm is always among them; none = past 30 mm, the gap taken as 30 mm)
  function measureIn() {
    const mg = FP('game').model() || {}, MG = meshes('game'), MR = meshes('ref'), caps = new Map(), C = IN_C, q = v => Math.floor(v / C), H = C * 0.8661;
    const fin = m => Array.isArray(m) ? m : [m], inMat = m => { const L = fin(m); return L.length > 0 && L.every(x => x && x.userData && x.userData.aeroInside); };
    for (const r of mg.rigs || []) if (r && r._inCap > 0 && r.posAttr) caps.set(r.posAttr, r);
    T.inGap = new Map(); T.inMesh = new Set(); T.inPieces = []; if (MG.length !== MR.length) return;
    const pieces = []; for (let k = 0; k < MR.length; k++) { if (inMat(MR[k].material)) T.inMesh.add(MR[k]); const r = caps.get(MG[k].geometry.attributes.position); if (r) pieces.push({ k, r }); }
    if (!pieces.length) return;
    const wpos = m => { const a = m.geometry.attributes.position.array, M = m.matrixWorld.elements, w = new Float64Array(a.length);
      for (let i = 0; i + 2 < a.length; i += 3) { const x = a[i], y = a[i + 1], z = a[i + 2]; w[i] = M[0] * x + M[4] * y + M[8] * z + M[12]; w[i + 1] = M[1] * x + M[5] * y + M[9] * z + M[13]; w[i + 2] = M[2] * x + M[6] * y + M[10] * z + M[14]; } return w; };
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const p of pieces) { p.w = wpos(MR[p.k]); for (let i = 0; i + 2 < p.w.length; i += 3) for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], p.w[i + c]); hi[c] = Math.max(hi[c], p.w[i + c]); } }
    const G = new Map(), TT = [];
    for (let k = 0; k < MR.length; k++) { const m = MR[k]; if (T.inMesh.has(m) || m.isInstancedMesh || m.isSkinnedMesh) continue;
      const w = wpos(m), ix = m.geometry.index ? m.geometry.index.array : null, n = ix ? ix.length : w.length / 3;
      const gr = Array.isArray(m.material) && m.geometry.groups && m.geometry.groups.length ? m.geometry.groups.map(g => ({ s: g.start, e: g.start + g.count, ins: inMat(m.material[g.materialIndex]) })) : null;
      for (let t = 0; t + 2 < n; t += 3) {
        if (gr) { const g = gr.find(g => t >= g.s && t < g.e); if (!g || g.ins) continue; }
        const o = TT.length; for (let v = 0; v < 3; v++) { const j = (ix ? ix[t + v] : t + v) * 3; TT.push(w[j], w[j + 1], w[j + 2]); }
        const mn = [0, 1, 2].map(c => Math.min(TT[o + c], TT[o + 3 + c], TT[o + 6 + c])), mx = [0, 1, 2].map(c => Math.max(TT[o + c], TT[o + 3 + c], TT[o + 6 + c]));
        if ([0, 1, 2].some(c => mx[c] < lo[c] - C || mn[c] > hi[c] + C)) { TT.length = o; continue; }
        const x0 = q(mn[0]), x1 = q(mx[0]), y0 = q(mn[1]), y1 = q(mx[1]), z0 = q(mn[2]), z1 = q(mx[2]), many = (x1 - x0 + 1) * (y1 - y0 + 1) * (z1 - z0 + 1) > 64;
        for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
          if (many && triDist((x + 0.5) * C, (y + 0.5) * C, (z + 0.5) * C, TT, o) > H) continue;
          const key = x + ',' + y + ',' + z; let L = G.get(key); if (!L) G.set(key, L = []); L.push(o); } } }
    for (const p of pieces) { let g = Infinity; const w = p.w;
      for (let i = 0; i + 2 < w.length; i += 3) { const cx = q(w[i]), cy = q(w[i + 1]), cz = q(w[i + 2]);
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) { const L = G.get((cx + dx) + ',' + (cy + dy) + ',' + (cz + dz)); if (!L) continue;
          for (let j = 0; j < L.length; j++) { const d = triDist(w[i], w[i + 1], w[i + 2], TT, L[j]); if (d < g) g = d; } } }
      const gap = Math.min(g, C); T.inGap.set(MR[p.k], gap);
      T.inPieces.push({ name: p.r.name || MG[p.k].name || p.k, k: p.k, mg: MG[p.k], mr: MR[p.k], cap: p.r._inCap, gap, gameGap: p.r._inGap, capMm: +(p.r._inCap * 1000).toFixed(2), gapMm: +(gap * 1000).toFixed(2), gameGapMm: isFinite(p.r._inGap) ? +(p.r._inGap * 1000).toFixed(2) : null }); }
  }
  // THE CHASE EYE: 9 m out, unless 9 m stands inside the aeroplane's own box (poseTolNow's 'inside': the floor every frame, no frame
  // ever kept - posetol on the DC-3, 29 m of span, 28 Dec); then the card's own chase distance (viewDist, the game's orbit eye),
  // at least 1.2 x the box's half diagonal. The Cub's 9 m stays. (Measured once on the game page: the reference page never boxes)
  const EYED = (() => { const fp = FP('game'), m = fp.model(), d = fp.def(), vd = d && d.params && d.params.viewDist; let Rb = m && m._poseR;
    if (!(Rb > 0) && m) { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];   // (not boxed yet: poseTolNow's own rows, the same way)
      for (const L of [m.rigs, m.moving, m.strutRigs, m.surfParts]) for (const r of L || []) { const a = r && r.posAttr && r.posAttr.array; if (a) for (let i = 0; i + 2 < a.length; i += 3) for (let c = 0; c < 3; c++) { if (a[i + c] < lo[c]) lo[c] = a[i + c]; if (a[i + c] > hi[c]) hi[c] = a[i + c]; } }
      if (hi[0] > lo[0]) Rb = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2; }
    return Rb > 0 && Rb < 1e8 && 9 < 1.2 * Rb ? Math.max(+vd || 0, 1.2 * Rb) : 9; })();
  console.log('  (the chase eye ' + EYED.toFixed(1) + ' m out)');
  all((n, w, fp) => { w.FLYDIY_SKINBREAK = true; w.FLYDIY_WRECK = true; fp.setManual(true); fp.camMode('orbit'); fp.camSet(2.4, 0.25, EYED); });
  // (row 5) the game page measures its inside pieces a slice a picture (FLYDIY_INSIDE_MS 40 here, the virtual clock): wait for it,
  // then the gate measures its own gap on the exact page
  T.phase = 'inside'; W('game').FLYDIY_INSIDE_MS = 40; await step(2); for (let i = 0; i < 3000 && !W('game').POSE_TOL.S.inside; i++) await step(1);
  T.inRep = W('game').POSE_TOL.S.inside || null; { const t0 = Date.now(); measureIn(); console.log('  (inside: the game says ' + JSON.stringify(T.inRep && { why: T.inRep.why, n: T.inRep.n, share: T.inRep.share, err: T.inRep.err })
    + '; the gate measured ' + T.inPieces.length + ' capped pieces in ' + (Date.now() - t0) + ' ms: ' + JSON.stringify(T.inPieces.slice(0, 12).map(p => [p.name, p.capMm, p.gapMm, p.gameGapMm])) + ')'); }
  const S0 = { ...W('game').POSE_TOL.S }, R0 = { ...W('ref').POSE_TOL.S }; S0.lst = JSON.parse(JSON.stringify(S0.lst || {})); R0.lst = JSON.parse(JSON.stringify(R0.lst || {}));   // (the counters' arrays copied, not shared)
  // A the taxi: a quarter throttle, the chase eye EYED out (9 m on the Cub)
  T.phase = 'taxi'; all((n, w, fp) => { fp.sim().ctl.thr = 0.35; }); await step(Math.round(TAXI * 0.6));
  // B the switch: cockpit in one frame, then back to the orbit in one frame
  T.phase = 'cockpit'; all((n, w, fp) => fp.camMode('cockpit')); await step(60);
  T.phase = 'back to orbit'; all((n, w, fp) => { fp.camMode('orbit'); fp.camSet(2.4, 0.25, EYED); }); await step(Math.round(TAXI * 0.4));
  const SG = W('game').POSE_TOL.S, SR = W('ref').POSE_TOL.S;
  const seen = { skipped: SG.skipped - (S0.skipped || 0), rigS: (SG.rigS || 0) - (S0.rigS || 0), refSkip: SR.skipped - (R0.skipped || 0), refLink: SR.linkOnly - (R0.linkOnly || 0), refRigS: (SR.rigS || 0) - (R0.rigS || 0), refMax: SR.maxSkipPx };
  // (WS-771 part 2, POSE-LIST: the other lists' items kept - struts, gear legs, control surfaces, floats, tail parts - POSE_TOL.S.lst)
  const lstK = S => { let k = 0, w = 0; for (const c of Object.values(S.lst || {})) { w += c[0]; k += c[1]; } return { k, w }; }, lstG = lstK(SG), lstR = lstK(SR), lstG0 = lstK(S0), lstR0 = lstK(R0);
  seen.lstS = lstG.k - lstG0.k; seen.refLstS = lstR.k - lstR0.k; seen.lst = JSON.stringify(SG.lst || {});
  // C held: the player's pause, then photo mode (it holds the flight too)
  T.phase = 'pause'; all((n, w) => w.document.getElementById('bPause').click()); await step(30); all((n, w) => w.document.getElementById('bPause').click()); await step(30);
  T.phase = 'photo'; all((n, w) => w.SHOT_MODE && w.SHOT_MODE.enter()); await step(30); all((n, w) => w.FLYDIY_PHOTO && w.FLYDIY_PHOTO.done()); await step(30);
  // F the SEAMS' negative control (REDS 29 Dec: AT the bound, not 100x past it): a crack PLANTED on the game page while row 1
  // holds (after the photo, before the hard landing breaks anything) - a pair's posed vertex (two meshes, two buffers) moved along the pair's own line
  // (a fixed axis when the two coincide), in its mesh's frame, so its seam stands at 2 x the bound at that point (2 x 1/4 px +
  // the floors, against the exact page) and must be over; then at 1/2 the bound and must not be; the vertex put back to the bit
  // each time, no frame drawn between. The pairs hold the MESHES of the first frame (T.seamMG / T.seamMR), never the indices of
  // a later list: a break hides and adds meshes and the indices shift (poselist-4a: the plant moved nothing). (The x30 taxi alone
  // is not one: row 1 holds each mesh within 1/4 px, so two neighbours stay within 1/2 px - its count is still printed.) The px
  // are the player's canvas (1920 x 1080, given to both pages at boot): the same pixels the game's tolerance is taken in
  T.plant = { at2: null, atHalf: null };
  { const MG = T.seamMG || [], MR = T.seamMR || [], cam = FP('game').camera(), h = FP('game').renderer().domElement.height || 0, rad = cam.fov * Math.PI / 180;
    const wpt = (m, i) => { const a = m.geometry.attributes.position.array, M = m.matrixWorld.elements, x = a[i], y = a[i + 1], z = a[i + 2];
      return [M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14]]; };
    const okP = p => MG[p[0]] && MG[p[2]] && MR[p[0]] && MR[p[2]] && MG[p[0]].visible && MG[p[2]].visible && MR[p[0]].visible && MR[p[2]].visible
      && p[1] + 2 < MG[p[0]].geometry.attributes.position.array.length && p[3] + 2 < MG[p[2]].geometry.attributes.position.array.length
      && wpt(MG[p[0]], p[1]).concat(wpt(MG[p[2]], p[3])).every(Number.isFinite);
    // (REDS 29 Dec) the first pair of two meshes with DIFFERENT position attributes: a stale buffer is what parts those; a mirrored
    // twin pair (one geometry, two matrices - poselist-6a/7a's pair 0, its centreline vertex both ends) keeps its buffer for both
    const twin = p => MG[p[0]].geometry.attributes.position === MG[p[2]].geometry.attributes.position;
    let pi = (T.seams || []).findIndex(p => okP(p) && !twin(p)); const kind = pi >= 0 ? 'two buffers' : 'twin (no pair of two buffers)';
    if (pi < 0) pi = (T.seams || []).findIndex(okP); const p = pi >= 0 ? T.seams[pi] : null;
    if (p && h > 0) {
      const A = wpt(MG[p[0]], p[1]), B = wpt(MG[p[2]], p[3]), Ar = wpt(MR[p[0]], p[1]), Br = wpt(MR[p[2]], p[3]);
      const g0 = Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]), r = Math.hypot(Ar[0] - Br[0], Ar[1] - Br[1], Ar[2] - Br[2]), ex0 = g0 - r;
      const u = g0 > 1e-6 ? [(A[0] - B[0]) / g0, (A[1] - B[1]) / g0, (A[2] - B[2]) / g0] : [0, 1, 0];
      const mpp = rad / h * Math.max(Math.hypot(A[0] - cam.position.x, A[1] - cam.position.y, A[2] - cam.position.z), 0.05), bound = 2 * PX * mpp + 2 * FLOORS;
      // the crack is planted in the GAME mesh's vertex BUFFER (the realistic failure: a kept buffer), the world move L x u taken
      // into the mesh's own frame by the inverse of matrixWorld's 3x3; `kind` says which pair it was
      const M = MG[p[0]].matrixWorld.elements, a11 = M[0], a12 = M[4], a13 = M[8], a21 = M[1], a22 = M[5], a23 = M[9], a31 = M[2], a32 = M[6], a33 = M[10];
      const det = a11 * (a22 * a33 - a23 * a32) - a12 * (a21 * a33 - a23 * a31) + a13 * (a21 * a32 - a22 * a31);
      const loc = v => [((a22 * a33 - a23 * a32) * v[0] - (a12 * a33 - a13 * a32) * v[1] + (a12 * a23 - a13 * a22) * v[2]) / det,
                        (-(a21 * a33 - a23 * a31) * v[0] + (a11 * a33 - a13 * a31) * v[1] - (a11 * a23 - a13 * a21) * v[2]) / det,
                        ((a21 * a32 - a22 * a31) * v[0] - (a11 * a32 - a12 * a31) * v[1] + (a11 * a22 - a12 * a21) * v[2]) / det];
      const arr = MG[p[0]].geometry.attributes.position.array, keep = [arr[p[1]], arr[p[1] + 1], arr[p[1] + 2]];
      const plant = k => { const L = k * bound - ex0, d = loc([L * u[0], L * u[1], L * u[2]]); let seen = null, ex1 = 0;
        arr[p[1]] = keep[0] + d[0]; arr[p[1] + 1] = keep[1] + d[1]; arr[p[1] + 2] = keep[2] + d[2];
        try { const A1 = wpt(MG[p[0]], p[1]), B1 = wpt(MG[p[2]], p[3]); ex1 = Math.hypot(A1[0] - B1[0], A1[1] - B1[1], A1[2] - B1[2]) - r;
          seamScan(MG, MR, cam.position, h, rad, (px, ex, over) => { seen = { over, mm: +(ex * 1000).toFixed(3) }; }, [p]); }
        finally { arr[p[1]] = keep[0]; arr[p[1] + 1] = keep[1]; arr[p[1] + 2] = keep[2]; }
        return Object.assign({ over: false, mm: 0 }, seen || {}, { pair: pi, kind, aimMm: +(k * bound * 1000).toFixed(3), movedMm: +(ex1 * 1000).toFixed(3), boundMm: +(bound * 1000).toFixed(3), mpp: +(mpp * 1000).toFixed(3), h }); };
      if (Math.abs(det) > 1e-12) { T.plant.at2 = plant(2); T.plant.atHalf = plant(0.5); } } }
  // G row 5's NEGATIVE CONTROL: on the game page, a vertex of the piece with the largest cap moved off by its gate gap (plus the
  // piece's lag now) is a crossing by the row's own test, at 1/4 of the gap it is not; the vertex put back, no frame drawn between
  T.inPlant = null;
  if ((T.inPieces || []).length) { const P0 = T.inPieces.reduce((a, b) => b.cap > a.cap ? b : a), arr = P0.mg.geometry.attributes.position.array, ref = P0.mr.geometry.attributes.position.array, keep = arr[0];
    const eOf = () => { let e2 = 0; for (let i = 0; i + 2 < arr.length; i += 3) { const dx = arr[i] - ref[i], dy = arr[i + 1] - ref[i + 1], dz = arr[i + 2] - ref[i + 2], s = dx * dx + dy * dy + dz * dz; if (s > e2) e2 = s; } return Math.sqrt(e2); };
    const e0 = eOf(), at = f => { arr[0] = keep + f * P0.gap + (f >= 1 ? e0 : 0); try { const e = eOf(); return { crosses: crosses(e, 0, P0.gap), eMm: +(e * 1000).toFixed(3) }; } finally { arr[0] = keep; } };
    const a1 = at(1), aq = at(0.25); T.inPlant = { piece: P0.name, gapMm: P0.gapMm, capMm: P0.capMm, lagMm: +(e0 * 1000).toFixed(3), sameArr: arr === ref, at1: a1.crosses, at1Mm: a1.eMm, atQ: aq.crosses, atQMm: aq.eMm }; }
  // D a hard landing: DMGCRASHUI's staging - 1 m up, 12 m/s down (past its first gear-breaking sink), the throttle closed - on every page at once
  T.phase = 'hard landing';
  const placed = names.map(n => { const fp = FP(n), sim = fp.sim(), world = fp.world(), c = sim.cgPos(), g = world.terrainH(c[0], c[2]); let yMin = Infinity; for (let i = 1; i < sim.p.length; i += 3) yMin = Math.min(yMin, sim.p[i]);
    sim.ctl.thr = 0; return fp.place({ at: [c[0], g + 1 + (c[1] - yMin), c[2]], zeroV: true, dv: [0, -12, 0] }); });
  await Promise.all(placed);
  await step(240);
  // E the NEGATIVE CONTROL: Fly again on both pages, a last taxi with the game page's tolerance widened x30
  const dmgN0 = W('game').POSE_TOL.S.dmgN || 0; T.st = FP('game').structural ? FP('game').structural() : null; T.skipPx = W('game').POSE_TOL.S.maxSkipPx;
  for (const n of names) { const fp = FP(n); if (!fp.over()) fp.endFlight('stopped'); }
  await step(10); all((n, w) => w.document.getElementById('bGo').click());
  for (let i = 0; i < 400 && names.some(n => FP(n).over() || (FP(n).damage() && FP(n).damage().crashed)); i++) await step(1);
  await step(60); all((n, w, fp) => { w.FLYDIY_SKINBREAK = true; w.FLYDIY_WRECK = true; fp.setManual(true); fp.camMode('orbit'); fp.camSet(2.4, 0.25, EYED); fp.sim().ctl.thr = 0.35; });
  T.phase = 'negative'; W('game').FLYDIY_POSE_TOLX = 30; await step(180); W('game').FLYDIY_POSE_TOLX = 1;
  const dmgN = dmgN0, st = T.st, skipPx = T.skipPx;

  console.log('  (frames ' + T.frames + '; the game page kept ' + seen.skipped + ' frames and ' + seen.rigS + ' rigs; damage moved on ' + dmgN + ' frames; structural ' + JSON.stringify(st && { damaged: st.damaged, broken: st.broken }) + ')');
  for (const [ph, R] of Object.entries(T.rows)) console.log('  (' + ph + ': ' + R.n + ' frames, largest gap ' + (R.maxM * 1000).toFixed(3) + ' mm / ' + R.maxPx.toFixed(3) + ' px past the floors; forced ' + R.forced + ' (largest ' + (R.forcedMaxM * 1000).toFixed(3) + ' mm); why ' + JSON.stringify(R.why) + '; negative ' + R.negOver + ' over, ' + R.negMaxPx.toFixed(2) + ' px)');
  { const hg = FP('game').renderer().domElement.height, hr = FP('ref').renderer().domElement.height, hp = T.plant.at2 && T.plant.at2.h;
    ok(hg === CANVAS_H && hr === CANVAS_H && hp === CANVAS_H, '  the player\'s canvas: both pages draw ' + CANVAS_W + ' x ' + CANVAS_H + ' at the plant and at the end (every px here is the player\'s, not the default 150)', 'game ' + hg + ', reference ' + hr + ', the plant read ' + hp); }
  ok(T.nodeGap === 0, '  the pages fly the same: their nodes agree to the bit every frame', 'largest node gap ' + T.nodeGap);
  ok(seen.skipped > 0 && seen.rigS > 0, 'SEES the game page keeps its pose on some frames and some rigs (the bound is not met by never skipping)', 'kept ' + seen.skipped + ' frames, ' + seen.rigS + ' rigs');
  for (const ph of ['inside', 'taxi', 'cockpit', 'back to orbit', 'hard landing']) { const R = T.rows[ph] || {}; ok(R.n > 0 && !R.over && !R.shape, '1 ' + ph + ': every mesh within 0.25 px of the exact pose at its nearest point (+ the two floors; capped inside pieces up to min(cap, 1 px), row 5)', R.overW ? JSON.stringify(R.overW) : (R.n || 0) + ' frames, ' + ((R.maxPx || 0).toFixed(3)) + ' px'); }
  ok(skipPx > 0 && skipPx <= PX + 1e-9, '1 the nodes: the largest move a kept frame hid is under 0.25 px at the nearest point (POSE_TOL.S.maxSkipPx)', skipPx && skipPx.toFixed(3) + ' px');
  ok(T.seams && T.seams.length > 0 && T.seamPosed > 0 && T.seamOver === 0, '1 SEAMS: no edge a posed mesh shares with a neighbour opens past 1/4 px a side (0.5 px + the floors) against the exact page', (T.seams ? T.seams.length : 0) + ' pairs (' + (T.seamPosed || 0) + ' posed meshes, ' + (T.seamMeshPairs || 0) + ' mesh pairs), largest ' + (T.seamMax || 0).toFixed(3) + ' px' + (T.seamW ? ', worst ' + JSON.stringify(T.seamW) : ''));
  ok(!!(T.plant.at2 && T.plant.at2.over), 'NEGATIVE CONTROL (seams): a crack planted at 2 x the bound at its own point is over (the seam row catches a seam just past 1/2 px)', JSON.stringify(T.plant.at2) + '; the x30 taxi: ' + (T.seamNeg || 0) + ' pair-frames over (info)');
  ok(!!(T.plant.atHalf && !T.plant.atHalf.over), '  a crack planted at 1/2 the bound is not over (the bound is the row\'s, not a hair trigger)', JSON.stringify(T.plant.atHalf));
  { const rep = T.inRep || {}, P = T.inPieces || [], nm = p => [p.name, p.capMm, p.gapMm, p.gameGapMm];
    ok(!!T.inRep && !rep.err, '5 INSIDE: the game measures its inside pieces on its own, a slice a picture (POSE_TOL.S.inside)', JSON.stringify({ why: rep.why, ok: rep.ok, n: rep.n, share: rep.share, err: rep.err }));
    if (BK === 'dc3') ok(P.length > 0 && (T.inUsed || 0) > 0, '5 SEES (DC-3): inside pieces capped, and kept past 1/4 px on the eye\'s frames (the looser tolerance is used)', P.length + ' capped, ' + (T.inUsed || 0) + ' mesh-frames past 1/4 px');
    else console.log('  (5 ' + BK + ': ' + P.length + ' capped, ' + (T.inUsed || 0) + ' mesh-frames past 1/4 px, why ' + rep.why + ')');
    const bad = P.filter(p => !(p.cap <= p.gap / 2 + 1e-3 && p.cap <= p.gap - MAX - 2 * FLOORS));
    ok(bad.length === 0, '5 every capped piece\'s cap within half the gate\'s own gap (+ 1 mm) and under the gap less the skin\'s 3 mm and the floors', bad.length ? JSON.stringify(bad.slice(0, 6).map(nm)) : P.length + ' pieces' + (P.length ? ', smallest gap ' + Math.min(...P.map(p => p.gapMm)).toFixed(2) + ' mm' : ''));
    ok(!T.inCross, '5 no inside point through the skin: every frame, each capped piece\'s largest move off the exact pose + the outer skin\'s stays under the gate\'s gap', T.inCrossW ? JSON.stringify(T.inCrossW) : 'largest share of the gap ' + (T.inRatio || 0).toFixed(3) + '; the x30 taxi: ' + (T.inCrossNeg || 0) + ' crossings (info)');
    if (P.length) { ok(!!(T.inPlant && T.inPlant.at1 === true), 'NEGATIVE CONTROL (inside): a vertex of a capped piece planted AT the gate\'s gap is a crossing', JSON.stringify(T.inPlant));
      ok(!!(T.inPlant && T.inPlant.atQ === false), '  planted at 1/4 of the gap it is not', JSON.stringify(T.inPlant)); } }
  ok(dmgN > 0 && st && st.broken > 0, '2 the hard landing breaks the gear and moves the damage state; those frames are forced (why dmg)', 'dmg frames ' + dmgN + ', broken ' + (st && st.broken));
  { let over = 0; for (const [ph, R] of Object.entries(T.rows)) if (ph !== 'negative') over += R.forcedOver; ok(over === 0, '2/3 every forced frame (dmg, held, net) within the two floors of the exact pose', over + ' mesh-frames over'); }
  for (const ph of ['pause', 'photo']) { const R = T.rows[ph] || {}; ok(R.n > 0 && (R.why.held || 0) >= 25, '3 ' + ph + ': its frames are held (forced exact)', JSON.stringify(R.why || {})); }
  ok(seen.refLink === 0 && seen.refRigS === 0, '4 ?posetol=0: no link-only frame, no rig kept', 'link-only ' + seen.refLink + ', rigs kept ' + seen.refRigS);
  ok(seen.lstS > 0, 'SEES (POSE-LIST) the game page keeps some items of the other lists on posed frames (struts, legs, surfaces, floats, tail parts)', 'kept ' + seen.lstS + ' ' + seen.lst);
  ok(seen.refLstS === 0, '4 ?posetol=0: no item of the other lists kept (POSE-LIST forced as the rigs are)', 'kept ' + seen.refLstS);
  { let neg = 0; for (const R of Object.values(T.rows)) neg += R.negOver; ok(neg > 0, 'NEGATIVE CONTROL: the tolerance widened x30 breaks row 1 (the comparison can see a real gap)', neg + ' mesh-frames over'); }
  const errs = n => pages[n].errors.filter(e => !/impostor bake/.test(e)).length;
  ok(errs('game') === errs('ref'), '  no new page errors', errs('game') + ' vs ' + errs('ref'));
  console.log(fails ? 'GATE POSETOL: ' + fails + ' FAIL' : 'GATE POSETOL: PASS');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e && e.stack || e); process.exit(1); });
