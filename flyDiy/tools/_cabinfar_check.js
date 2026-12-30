#!/usr/bin/env node
// _cabinfar_check.js - GATE CABINFAR (WS-299, the user 15 Dec): THE CABIN IS SIMPLIFIED OUTSIDE THE COCKPIT VIEW, AND THE
// COCKPIT VIEW DRAWS EXACTLY WHAT IT DID. src/viewer/cabin_far.js, app.js cabinFar (?cabinfar=0 off).
//
// HOW: the page in node (tools/_page_node.js: dev.html's scripts, the recording GL, the virtual clock), per build TWO pages
// run the same script - ON (the default, simple) and OFF (?cabinfar=0: the full cabin everywhere, what master draws) - and
// their records are compared. Every draw three makes is caught at WebGLRenderer.renderBufferDirect. The script: roll out, the
// chase settled, 4 frames counted; an impact mark on the glazing while the cabin is simple; the COCKPIT entered and its FIRST
// frame caught draw by draw; 5 frames on; the chase again; the option to full and back; the damage rule.
//   C1 IT SAVES: at the chase ON draws at least 60 fewer main draws than the whole cabin with every gauge, and fewer than OFF,
//      where the gauge cull already hides most of them (C16); the simple cabin is ONE draw; the
//      shadow pass is the same count.
//   C2 NO NEW PROGRAM: after the whole script the renderer holds no program key ON that OFF does not.
//   C3 THE COCKPIT IS MASTER'S: its first frame draws, draw for draw (owner, material, sizes, in order), what OFF draws; no
//      simple mesh on it; 5 frames on the counts agree.
//   C4 THE HANDS NEVER STOPPED: every gauge's pose is OFF's to the bit after the simple frames and in the cockpit.
//   C5 THE GLASS MARK: the aeroplane-wide crack block holds the same values ON and OFF. Read as it goes on: the mark is the test
//      hook's (FLYDIY_GLASS_TEST), which app.js glassMarks drops on purpose when the damage record first changes, and a PC-6
//      standing still takes permanent sets within 60 frames (0 to 2594, 16 Dec). Once it stands clean, read it later again.
//   C6 BACK TO THE CHASE: the first frame after the cockpit is simple again, the same draw count as before.
//   C7 THE SOURCE: cabinFar runs after the eye is placed and before the render; the module makes no material of its own kind.
//   C8 THE OPTION, on a held world, 48 frames each and twice over: 'full' draws OFF's count of the same frames, 'simple' saves
//      what the chase saved; a frame with every sun map drawn has OFF's shadow draws, and the cabin asks for no redraw.
//   C14 WHEN IT IS MADE: under the roll-out's screen. C15: the doors' handles and the backs of the open sheets are in it.
//   C9 WHAT IT HOLDS: a dash picture, the low seats, and a control mesh for the pedals, throttle and stick or yoke.
//   C13 THE CONTROLS MOVE in the one mesh: a control turned by its group lands within 2 mm of that group's matrix; one that
//      has not moved is not written again.
//   C10 THE DAMAGE RULE, on made-up states of this airframe: a broken or loose gear, wing or tail member, and a bend under
//      BEND metres at the cabin, keep the simple cabin; a broken member round it, a bend over BEND and a cabin node on a loose
//      piece bring the full one; it holds when the bend eases under the threshold, and lets go on a clean state only.
//   C11 A FIRM LANDING (2.7 m/s onto the wheels, flown by the solver) breaks nothing and never switches the cabin.
//   C12 A CRASH (a trunk at 30 m/s) hurts the cabin: simple to full ONCE, full to the end; the next flight is simple again.
//   C18 A TREE OFF TO THE SIDE, flown by the solver: whenever it tears the real cabin's own triangles the cabin goes full, once,
//      whichever members broke. On the C172 it must tear it (there the fuselage's own members stay whole: the rule that counted
//      those alone left a whole panel in a torn cabin, seen in the stills of 16 Dec).
//   C19 A DROP, harder until something breaks (7, 10, 13 m/s). At 7 the C172 breaks its gear and nothing else, and 68 to 99 triangles
//      of its cabin go with it: full, once, all the same. The PC-6 stands that one whole: the simple cabin stays.
//   C16 THE GAUGE CULL STAYS (app.js gaugeCull, live since hotfix 188): whenever the whole cabin is the one drawn outside - the
//      option off, a hurt cabin - it hides the gauges it hid before; OFF (?cabinfar=0) is that game, so every saving here is
//      measured against it, and the rows that compare draws add back the gauges OFF has culled.
//   C17 THE DASH IS THERE: a ray from the pilot's side at each dial meets the one mesh (its front faces) where the dial stands.
//      (The counts and the picture were right while the picture's surface was missing: only the stills showed it.)
// Usage: node tools/_cabinfar_check.js [--build builds/x.json[,...]]   (one final `GATE CABINFAR: PASS|FAIL`)
'use strict';
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..'), argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const BUILDS = opt('build', 'builds/cub_2026-09-20_corrected.json,builds/cessna172r_2026-11-08.json').split(',');

// ---- C17: is the dash there to be seen? A ray from 0.3 m in front of each dial (the dials' mean normal), front faces only, as
// the renderer draws the mesh: it must meet it within 8 cm of the dial
function dashSeen(THREE, m) {
  const D = m.data, F = m.cabinFar, n = new THREE.Vector3(), spots = [];
  for (const [lay, key, v0, v1] of D.layers) { if (lay !== 'crew' || !D.groups[key] || ((D.mats || m.mats || {})[key] || {}).panel !== 'faces' || v1 <= v0) continue;
    const p = D.groups[key].pos, q = D.groups[key].nrm, c = new THREE.Vector3(); for (let v = v0; v < v1; v++) { n.x += q[v * 3]; n.y += q[v * 3 + 1]; n.z += q[v * 3 + 2]; c.x += p[v * 3]; c.y += p[v * 3 + 1]; c.z += p[v * 3 + 2]; } spots.push(c.multiplyScalar(1 / (v1 - v0))); }
  if (!F || !F.far.length || !spots.length) return { dials: spots.length, seen: 0, miss: [] };
  n.normalize(); const o = F.far[0], rc = new THREE.Raycaster(), toW = v => v.applyMatrix4(o.matrixWorld), d = n.clone().negate().transformDirection(o.matrixWorld); o.updateWorldMatrix(true, false); rc.layers.enableAll(); rc.far = 5;
  const mid = spots.map(s => s.dot(n)).sort((a, b) => a - b)[spots.length >> 1], on = spots.filter(s => Math.abs(s.dot(n) - mid) < 0.1), r = { dials: on.length, seen: 0, miss: [] };
  for (const s of on) { rc.set(toW(s.clone().addScaledVector(n, 0.3)), d); const h = rc.intersectObject(o, false)[0]; if (h && Math.abs(h.distance - 0.3) < 0.08) r.seen++; else r.miss.push(h ? (h.distance - 0.3).toFixed(2) + 'm' : 'all'); }
  return r;
}

// ---- one page (a child process): --page <build> <on|off> <out.json>
async function page(build, mode, out) {
  const { openPage } = require('./_page_node.js');
  const P = await openPage({ quiet: true, storage: { 'flydiy.wip': fs.readFileSync(path.join(ROOT, build), 'utf8') }, query: 'simw=0&damage=1' + (mode === 'off' ? '&cabinfar=0' : '') });
  const W = P.win, rec = {};
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
  W.document.getElementById('bGo').click();
  const tripDone = () => { const t = W.FLYDIY_TRIPS && W.FLYDIY_TRIPS[W.FLYDIY_TRIPS.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); };
  await P.until(() => W.FLYDIY_TRIPS ? tripDone() : (W.BOOT.state === 'gone' && W.BOOT.set === 'rollout'), 900000);
  await P.frames(40);
  const FP = W.FLIGHT_PROBE, R = W.FLYDIY_RENDERER, m = FP.model(), THREE = W.THREE;
  FP.camSettle(); await P.frames(2);
  let log = null, cam = null; const camN = new Map();
  const orig = R.renderBufferDirect;
  R.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
    if (log) { const sh = !!(material && (material.isMeshDepthMaterial || material.isMeshDistanceMaterial)); if (sh) { log.shadow++; const g = geometry && geometry.attributes && geometry.attributes.position, k = (object.name || object.type) + '/' + (g ? g.count : 0); log.cast[k] = (log.cast[k] || 0) + 1; } else { log.main++; if (camera && camera.isPerspectiveCamera) camN.set(camera, (camN.get(camera) || 0) + 1);
      if (log.keys) { const own = W.PROGRAMS && W.PROGRAMS.ownersOf ? (W.PROGRAMS.ownersOf(material) || [])[0] : ''; const g = geometry || {}, a = g.attributes && g.attributes.position;
        log.keys.push([own || material.type, material.name || '', a ? a.count : 0, g.index ? g.index.count : 0, group ? group.start + ':' + group.count : '-'].join('|')); } } }
    return orig.apply(this, arguments);
  };
  const count = async (n, keys) => { log = { main: 0, shadow: 0, cast: {}, keys: keys ? [] : null }; await P.frames(n); const L = log; log = null; return { main: L.main / n, shadow: L.shadow / n, cast: L.cast, keys: L.keys }; };
  const pose = () => m.gauges.map(g => { const o = g.obj; return [o.position.x, o.position.y, o.position.z, o.quaternion.x, o.quaternion.y, o.quaternion.z, o.quaternion.w].join(','); }).join(';');
  const farShown = () => { let n = 0; m.grp.traverse(o => { if (o.userData && o.userData.cabinFar && o.visible) n++; }); return n; };
  // the meshes the gauge cull (app.js gaugeCull, GATE GAUGECULL) hides now: it works only where the whole cabin is drawn
  const culled = () => (m.gauges || []).reduce((a, g) => { if (g.gcHid) for (const c of g.obj.children) c.traverse(o => { if ((o.isMesh || o.isLine) && o.visible !== false && !(o.userData && o.userData.pickPad)) a++; }); return a; }, 0);
  // the chase
  rec.chase = await count(4); rec.chase.culled = culled(); cam = [...camN.entries()].sort((x, y) => y[1] - x[1]).map(x => x[0])[0] || null;
  rec.info = W.CABIN_FAR ? W.CABIN_FAR.stats(m) : null; rec.farChase = farShown();
  rec.dash = W.CABIN_FAR ? dashSeen(THREE, m) : null;
  // 90 frames on, a glass mark put on with the gauges hidden
  // (the block is read as the mark goes on, and again from the cockpit: a game whose damage record moves between the two makes its
  // marks again and drops a test one - the PC-6, 16 Dec, with the option on and off alike - so the two records are printed)
  const U = W.AEROSKIN && W.AEROSKIN.aeroSharedU ? W.AEROSKIN.aeroSharedU(THREE) : null;
  const crack = () => U ? ['uCrackN', 'uCrackP', 'uCrackQ'].map(k => { const v = U[k] && U[k].value; return k + '=' + (v == null ? '-' : Array.isArray(v) ? v.map(x => x && x.toArray ? x.toArray().join(',') : x).join(';') : v.toArray ? v.toArray().join(',') : String(v)); }).join(' ') : 'no block';
  const dmgSig = () => { const D = W.FLYDIY_DMG_STATE ? W.FLYDIY_DMG_STATE() : null; return D ? D.br.length + ' broken, yields:dents ' + D.sS : 'no record'; };
  await P.frames(30); rec.mark = W.FLYDIY_GLASS_TEST ? W.FLYDIY_GLASS_TEST(1) : 'no hook'; rec.crackPut = crack(); rec.dmgPut = dmgSig(); await P.frames(60);
  rec.poseChase = pose();
  // the cockpit: its first frame, draw by draw
  FP.camMode('cockpit');
  rec.cockpit1 = await count(1, true);
  rec.farCockpit = farShown();
  rec.cockpit5 = await count(5);
  rec.poseCockpit = pose();
  rec.crack = crack(); rec.dmgLate = dmgSig();
  // back to the chase
  FP.camMode('chase');
  rec.back1 = await count(1); rec.back1.culled = culled(); rec.farBack = farShown();
  // the option, on one HELD world: simple, full, simple, full, 48 frames each (the shadow maps are redrawn in turn); OFF counts
  // the same frames, so every figure has its own moment's twin
  const hold = async on => { if (!!W.FLYDIY_HELD !== on) W.document.getElementById('bPause').click(); await P.frames(6); return !!W.FLYDIY_HELD === on; };
  // (the chase settled first: on the way back from the cockpit the full cabin's parts leave the picture one by one.) The
  // shadow pass is compared on ONE frame a window with every sun map drawn - the near map asked for, the far map's cadence
  // at 1: how OFTEN the near map is redrawn over 48 frames differed by one either way between the two pages, so it is
  // judged by its reasons (shadow_near CACHE.stat.whys, printed): none may be the aeroplane's own that OFF does not have
  // (20 Dec: BOTH PAGES DRAW THE NEAR MAP ON THE FRAME BEFORE A WINDOW. A switch simple / full hides some parts and shows others, so
  // the near map is drawn again at it - on the ON page alone; its next redraws (the pilots' heads, the aeroplane's other parts creeping
  // past the cache's limit) then fell on other frames than OFF's: 2 against 1 in one window, 1 against 2 in the next. THE SWITCH'S OWN
  // REDRAW IS LEFT OUT OF THE WINDOWS ON PURPOSE (A0): the game switches too and pays it there; it is counted apart and printed. The
  // comparison is as strict as before, and the row names the part behind each redraw. partsAt with it: the cache lists the aeroplane's
  // parts anew every cacheMaxS (2 s), and a new list has no poses yet, so that frame redraws as 'craft' though nothing moved - 8 times in
  // 960 frames on either page, each on its own beat: a 48-frame window caught ON's and missed OFF's.
  // WHAT 48 FRAMES DO NOT PROVE: counted over 960 frames the Cub is even and the Cessna differs, ON / OFF a window: simple 19 / 18 'craft', twice
  // (the one more is a pilot's head), full 12 'craft' + 2 'age' / 17, twice; 66 / 70 in all, none of them named cabinFar. A0 took it as met in
  // substance, not to the letter. The 'age' ones are read from the rule (a map 2 s old is drawn again when nothing else asked), NOT tested. No
  // threshold changed. The counter-test: the simple cabin made to move = 12 redraws named cabinFar on ON, 0 on OFF, red on both aeroplanes)
  FP.camSettle(); await P.frames(60); const CA = W.SHADOW_NEAR && W.SHADOW_NEAR.CACHE, SR = W.SHADOW_RATE;
  let MV = {};
  if (CA) { let mv = CA.mover, last = null, wy = CA.stat.why;   // the part behind every 'craft' redraw, by name (CACHE.mover is cleared as the map is asked for)
    const nm = o => { const a = []; for (let p = o; p && a.length < 2; p = p.parent) if (p.name || p.type !== 'Group') a.push(p.name || p.type); return a.join(' < ') || '?'; };
    Object.defineProperty(CA, 'mover', { configurable: true, get: () => mv, set: v => { mv = v; if (v) last = v; } });
    Object.defineProperty(CA.stat, 'why', { configurable: true, get: () => wy, set: w => { wy = w; if (w === 'craft') { const k = nm(last); MV[k] = (MV[k] || 0) + 1; } } }); }
  rec.heldOk = await hold(true); rec.held = [];
  for (const f of ['simple', 'full', 'simple', 'full']) { if (W.CABIN_FAR) W.CABIN_FAR.S.mode = f; const s0 = CA ? CA.stat.drawn : 0; await P.frames(2); const sw = CA ? CA.stat.drawn - s0 : 0; await P.frames(6); if (CA) { CA.at = CA.partsAt = -1e9; await P.frames(1); } MV = {}; const w0 = CA ? Object.assign({}, CA.stat.whys) : {}; const c = await count(48), why = {}, cut = culled(), movers = MV; MV = {};
    if (CA) for (const k in CA.stat.whys) if (CA.stat.whys[k] !== (w0[k] || 0)) why[k] = CA.stat.whys[k] - (w0[k] || 0);
    // (TV3, A0 30 Dec - the user: "deliver a smooth brutus 5": SHMOVE is on by default; this count wants the big map redrawn THIS frame, as
    //  every = 1 always asked, so the switch is held off for the one frame and put back - the count itself unchanged)
    const every = SR && SR.every, mv0 = !!(SR && SR.move && SR.move().on); if (SR) SR.every = 1; if (mv0) SR.move(false); if (CA) CA.at = -1e9; const d0 = CA ? CA.stat.drawn : 0; const one = await count(1); if (SR) SR.every = every; if (mv0) SR.move(true);
    rec.held.push({ f, main: c.main, culled: cut, shadow: one.shadow, cast: one.cast, why, movers, sw, asked: !!SR && !!CA && CA.stat.drawn === d0 + 1, far: farShown() }); }
  if (W.CABIN_FAR) W.CABIN_FAR.S.mode = 'simple';
  rec.heldOk = (await hold(false)) && rec.heldOk;
  // the doors' handles this card has as controls (the Cessna's have none: its doors are not the player's)
  rec.doors = ((m.data || {}).parts || []).filter(p => p.ctl && /^edCtl_door/.test(p.ctl.name || '')).map(p => p.ctl.name.replace('edCtl_', ''));
  rec.programs = (R.info.programs || []).map(p => p.cacheKey).sort();
  rec.gauges = m.gauges.length; rec.errors = (P.errors || []).slice(0, 5).map(String);
  R.renderBufferDirect = orig;
  if (mode === 'on') try { await damage(P, W, FP, m, rec, farShown, culled); } catch (e) { rec.dmgError = String(e && e.stack || e).slice(0, 500); }
  fs.writeFileSync(out, JSON.stringify(rec)); process.exit(0);
}

// ---- C10-C12, on the ON page once its frames are recorded: the rule on made-up states, then two real flights
async function damage(P, W, FP, m, rec, farShown, culled) {
  const CF = W.CABIN_FAR, X = m.cabinFar, sim = FP.sim(), world = FP.world(); let args = null;
  const fr = CF.frame; CF.frame = function (...a) { args = a; return fr.apply(this, a); }; await P.frames(1); CF.frame = fr;
  const def = args[5], toDef = args[6], nb = def.beams.length, nn = def.nodes.length;
  let k = 0; const st = o => Object.assign({ br: [], nPc: 1, pc: null, set: new Float32Array(nb), sS: '1:0', vB: ++k, vD: 0, bend: null }, o), F0 = () => ({ far: X.far, grp: X.grp, hurt: null, hurtKey: '', zone: null });
  const Z = (() => { const F = F0(); CF.hurt(F, st({}), def, toDef); return F.zone; })();
  const of = sec => def.beams.findIndex((b, i) => b.sec === sec && !Z.beams.has(i) && !(Z.tied && Z.tied.has(i))), zb = [...Z.beams].find(i => def.beams[i].L > 0.3), L = def.beams[zb].L, one = D => CF.hurt(F0(), D, def, toDef);
  const bent = (bi, d) => { const D = st({}); D.set[bi] = d / def.beams[bi].L; return D; }, pc = i => { const a = new Int32Array(nn); a[i] = 1; return a; };
  const gear = of('gear'), wing = of('wings'), tail = of('tail'), far = def.nodes.findIndex((n, i) => !Z.nodes.has(i) && /^S0/.test(n.tag || '') === false && i !== 0);
  const F = F0(), held = [CF.hurt(F, bent(zb, CF.BEND * 1.2), def, toDef), CF.hurt(F, bent(zb, CF.BEND * 0.5), def, toDef), CF.hurt(F, st({ sS: '0:0' }), def, toDef), CF.hurt(F, bent(zb, CF.BEND * 0.5), def, toDef)];
  rec.rule = { zone: Z.beams.size, x: [+Z.x0.toFixed(2), +Z.x1.toFixed(2)], fus: def.beams.filter(b => b.sec === 'fuselage').length, secs: [...new Set([...Z.beams].map(i => def.beams[i].sec))],
    keep: { none: one(null), gear: one(st({ br: [gear] })), wing: one(st({ br: [wing] })), tail: one(st({ br: [tail] })), gearBent: one(bent(gear, 0.2)), small: one(bent(zb, CF.BEND * 0.8)), piece: one(st({ br: [tail], nPc: 2, pc: pc(far) })) },
    full: { broken: one(st({ br: [zb] })), bent: one(bent(zb, -CF.BEND * 1.2)), kink: one(st({ bend: new Map([[zb, { dk: CF.BEND * 1.2 }]]) })), piece: one(st({ br: [tail], nPc: 2, pc: pc([...Z.nodes][0]) })), tied: !!Z.tied && Z.tied.size > 0 && [...Z.tied].every(i => one(st({ br: [i] }))) }, tiedSecs: [...new Set([...(Z.tied || [])].map(i => def.beams[i].sec))], held, found: gear >= 0 && wing >= 0 && tail >= 0 };
  // C13: turn each control's group, let the module pose it, read the mesh back
  { const g = X.far[0].geometry.attributes.position.array, bad = c => { const e = c.obj.matrix.elements; let w = 0; for (let i = 0, k = c.v0 * 3; i < c.p.length; i += 3, k += 3) { const [x, y, z] = [c.p[i], c.p[i + 1], c.p[i + 2]];
      w = Math.max(w, Math.hypot(g[k] - (e[0] * x + e[4] * y + e[8] * z + e[12]), g[k + 1] - (e[1] * x + e[5] * y + e[9] * z + e[13]), g[k + 2] - (e[2] * x + e[6] * y + e[10] * z + e[14]))); } return w; };
    const before = X.moving.map(bad), T3 = W.THREE, n0 = X.poses; let moved = 0;
    for (const c of X.moving) { c.obj.matrix.multiply(new T3.Matrix4().makeRotationX(0.2)); c.obj.matrixAutoUpdate = false; moved = Math.max(moved, bad(c)); }
    fr.apply(CF, args); const after = X.moving.map(bad), n1 = X.poses; fr.apply(CF, args); const n2 = X.poses; await P.frames(2);
    rec.pose = { n: X.moving.length, before: +Math.max(...before).toFixed(5), moved: +moved.toFixed(3), after: +Math.max(...after).toFixed(5), wrote: n1 - n0, again: n2 - n1 }; }
  const DS = () => (W.FLYDIY_DMG_STATE ? W.FLYDIY_DMG_STATE() : null), low = () => { let y = Infinity; for (let i = 1; i < sim.p.length; i += 3) y = Math.min(y, sim.p[i]); return y; };
  const watch = async (T, end) => { const sim = FP.sim(), t0 = sim.t, r = { frames: 0, changes: 0, start: farShown() > 0, br: 0, hurt: null }; let was = r.start;
    while (sim.t - t0 < T && r.frames < T * 60 + 900) { await P.frames(1); r.frames++; const now = farShown() > 0; if (now !== was) { r.changes++; was = now; } const D = DS(); if (D) { r.br = Math.max(r.br, D.br.length); r.sS = D.sS; } if (end && end()) break; }
    r.end = was; r.secs = +(sim.t - t0).toFixed(2); r.hurt = (CF.stats(FP.model()) || {}).hurt || null; return r; };
  const place = async o => { let ok = false; FP.place(o).then(() => { ok = true; }); await P.until(() => ok, 120000); };
  FP.setManual(true); sim.ctl.thr = 0; FP.camMode('chase'); await P.frames(5);
  { const c = sim.cgPos(), g = world.terrainH(c[0], c[2]); await place({ at: [c[0], g + 0.3 + c[1] - low(), c[2]], zeroV: true, dv: [0, -1.2, 0] }); rec.firm = await watch(3); }
  { const [xA] = sim.axes(), hl = Math.hypot(xA[0], xA[2]), fx = -xA[0] / hl, fz = -xA[2] / hl, c = sim.cgPos(), g = world.terrainH(c[0], c[2]);
    await place({ at: [c[0], g + 4 + c[1] - low(), c[2]], zeroV: true, dv: [30 * fx, 0, 30 * fz] });
    const c2 = sim.cgPos(), tx = c2[0] + fx * 40, tz = c2[2] + fz * 40, gt = world.terrainH(tx, tz); world.treeHits.set('fill:cabinfar', [tx, tz, gt, 0.3, gt + 10]);
    rec.crash = await watch(5); rec.crash.culled = culled(); if (world.treeHits.drop) world.treeHits.drop('fill:cabinfar'); else if (world.treeHits.delete) world.treeHits.delete('fill:cabinfar'); }
  if (!FP.over()) FP.endFlight('crashed'); await P.frames(5);
  { const b = W.document.getElementById('bGo'); if (b) b.click(); let n = 0; for (; n < 600; n++) { await P.frames(1); const D = DS(); if (!FP.over() && !(D && D.br.length) && farShown() > 0) break; } const D = DS(); rec.again = { frames: n, over: FP.over(), br: D ? D.br.length : null, simple: farShown() > 0 }; }
  // C18, C19: hits where the fuselage's own members may all stay whole. Torn: the triangles the skin's break took out of the cabin's own
  // meshes (skin_break.js: three indices on one point), read off the meshes here and not through the rule
  const fresh = async () => { if (!FP.over()) FP.endFlight('crashed'); await P.frames(5); const b = W.document.getElementById('bGo'); if (b) b.click(); for (let n = 0; n < 900; n++) { await P.frames(1); const D = DS(); if (!FP.over() && !(D && D.br.length) && farShown() > 0) break; } await P.frames(30); };
  const hit = async (tree, v) => { const F2 = FP.model().cabinFar, sim = FP.sim(), torn = () => { let n = 0; for (const o of F2.live) { const ix = o.geometry && o.geometry.index && o.geometry.index.array; if (ix) for (let i = 0; i + 2 < ix.length; i += 3) if (ix[i] === ix[i + 1] && ix[i + 1] === ix[i + 2]) n++; } return n; };
    const low = () => { let y = Infinity; for (let i = 1; i < sim.p.length; i += 3) y = Math.min(y, sim.p[i]); return y; };
    FP.setManual(true); sim.ctl.thr = 0; sim.ctl.brake = 0; await P.frames(5); const t0 = torn(), [xA] = sim.axes(), hl = Math.hypot(xA[0], xA[2]), fx = -xA[0] / hl, fz = -xA[2] / hl, c = sim.cgPos(), g = world.terrainH(c[0], c[2]);
    await place({ at: [c[0], g + (tree ? 0.05 : 0.4) + c[1] - low(), c[2]], zeroV: true, dv: tree ? [v * fx, 0, v * fz] : [0, -v, 0] });
    if (tree) { const a = sim.cgPos(), tx = a[0] + fx * 6 - fz * SIDE.off, tz = a[2] + fz * 6 + fx * SIDE.off, gt = world.terrainH(tx, tz); world.treeHits.set('fill:cabinfar2', [tx, tz, gt, 0.25, gt + 10]); }
    const w = await watch(tree ? 4 : 2.5), D = DS(), Z2 = F2.zone; if (tree) { if (world.treeHits.drop) world.treeHits.drop('fill:cabinfar2'); else if (world.treeHits.delete) world.treeHits.delete('fill:cabinfar2'); }
    return Object.assign(w, { torn: torn() - t0, fuselageBroken: D.br.filter(i => Z2 && Z2.beams.has(i)).length, secs: [...new Set(D.br.map(i => def.beams[i].sec))] }); };
  rec.side = await hit(true, SIDE.v); await fresh();
  rec.soft = []; for (const v of SIDE.drops) { const h = Object.assign(await hit(false, v), { v }); if (h.br > 0) { rec.drop = h; break; } rec.soft.push(h); await fresh(); }   // harder until something breaks
}

const SIDE = { v: 7, off: 2.5, drops: [7, 10, 13] };   // m/s, m: the C172's own fuselage members stay whole in it (measured 16 Dec: 5 wing and bracing members broken, 2068 triangles gone)
const CHECKS = []; let FAIL = 0, doorCards = 0;
const check = (id, ok, what, detail) => { CHECKS.push([id, ok]); if (!ok) FAIL++; console.log((ok ? 'ok   ' : 'FAIL ') + id + ' ' + what + (detail ? ' | ' + detail : '')); };
const run = (build, mode, out) => new Promise(res => { const c = spawn(process.execPath, ['--max-old-space-size=6144', __filename, '--page', build, mode, out], { stdio: ['ignore', 'pipe', 'pipe'] }); let e = ''; c.stderr.on('data', d => e += d); c.stdout.on('data', d => e += d); c.on('exit', code => res({ code, e })); });

(async () => {
  if (argv[0] === '--page') return page(argv[1], argv[2], argv[3]);
  // C7: the source
  const app = fs.readFileSync(path.join(ROOT, 'src/viewer/app.js'), 'utf8'), mod = fs.readFileSync(path.join(ROOT, 'src/viewer/cabin_far.js'), 'utf8');
  const call = app.indexOf('    cabinFar();'), place = app.indexOf('storyIntroPlace();             // G3380'), rend = app.indexOf('THE ONLY RENDER TO THE DEFAULT FRAMEBUFFER');
  check('C7', call > place && place > 0 && call < rend && !/new THREE\.\w*Material|ShaderMaterial/.test(mod) && /CABIN_FAR\.frame\(THREE, model, cam\.mode === 'cockpit', inGarage, D, def/.test(app), 'cabinFar after the eye is placed, before the render; its material is the gauge faces\' clone');
  check('C14', /tripPhase\(trip, 'world', \(\) => \{ cabinReady\(\); tripClose\(trip\); reveal\(\); \}\)/.test(app), 'the cabin is made under the roll-out\'s screen, before the trip closes (in the browser its frames draw nothing until the screen has lifted)');
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'cabinfar-'));
  for (const b of BUILDS) {
    const tag = path.basename(b, '.json'), A = path.join(tmp, tag + '_on.json'), B = path.join(tmp, tag + '_off.json');
    const [ra, rb] = await Promise.all([run(b, 'on', A), run(b, 'off', B)]);
    if (ra.code || rb.code || !fs.existsSync(A) || !fs.existsSync(B)) { check('RUN ' + tag, false, 'the two pages ran', 'on exit ' + ra.code + ' ' + ra.e.slice(-300) + ' | off exit ' + rb.code + ' ' + rb.e.slice(-300)); continue; }
    const a = JSON.parse(fs.readFileSync(A, 'utf8')), o = JSON.parse(fs.readFileSync(B, 'utf8'));
    const I = a.info || {};
    console.log('-- ' + tag + ': chase main ON ' + a.chase.main + ' / OFF ' + o.chase.main + ', shadow ' + a.chase.shadow + ' / ' + o.chase.shadow + '; ' + JSON.stringify(I));
    // whose the shadow draws are that differ (printed only when the counts do)
    const castDiff = (x, y) => [...new Set([...Object.keys(x.cast), ...Object.keys(y.cast)])].filter(k => (x.cast[k] || 0) !== (y.cast[k] || 0)).map(k => k + ' ' + (x.cast[k] || 0) + '/' + (y.cast[k] || 0)).slice(0, 12).join(', ');
    if (a.chase.shadow !== o.chase.shadow) console.log('   chase casters ON/OFF: ' + castDiff(a.chase, o.chase));
    (a.held || []).forEach((h, i) => { if (o.held && o.held[i] && h.shadow !== o.held[i].shadow) console.log('   held ' + i + ' ' + h.f + ' casters ON/OFF: ' + castDiff(h, o.held[i])); });
    const save = o.chase.main + o.chase.culled - a.chase.main;   // against the whole cabin with every gauge drawn
    check('C1 ' + tag, save >= 60 && o.chase.main - a.chase.main > 0 && a.farChase === 1 && o.farChase === 0 && a.chase.shadow === o.chase.shadow, 'the chase saves 60 draws or more (the gauge cull\'s counted in), the simple cabin is one draw, the shadow pass unchanged', save + ', of them the gauge cull\'s already ' + o.chase.culled + ', so OFF - ON ' + (o.chase.main - a.chase.main) + '; simple cabin ' + a.farChase + ' draws, shadow ' + a.chase.shadow + ' / ' + o.chase.shadow);
    const offP = new Set(o.programs), extra = a.programs.filter(k => !offP.has(k));
    check('C2 ' + tag, a.programs.length > 0 && extra.length === 0, 'no program ON that OFF does not hold', a.programs.length + ' / ' + o.programs.length + (extra.length ? ', extra: ' + extra.map(k => k.slice(0, 90)).join(' || ') : ''));
    const same = a.cockpit1.keys.length === o.cockpit1.keys.length && a.cockpit1.keys.every((k, i) => k === o.cockpit1.keys[i]);
    let firstDiff = ''; if (!same) { const n = Math.max(a.cockpit1.keys.length, o.cockpit1.keys.length); for (let i = 0; i < n; i++) if (a.cockpit1.keys[i] !== o.cockpit1.keys[i]) { firstDiff = 'draw ' + i + ': ON ' + a.cockpit1.keys[i] + ' / OFF ' + o.cockpit1.keys[i]; break; } }
    check('C3 ' + tag, same && a.farCockpit === 0 && a.cockpit5.main === o.cockpit5.main && a.cockpit5.shadow === o.cockpit5.shadow, 'the cockpit\'s FIRST frame draws what OFF draws, draw for draw; nothing simple on it; 5 frames on the same counts', 'first frame ' + a.cockpit1.keys.length + ' / ' + o.cockpit1.keys.length + (firstDiff ? ', ' + firstDiff : '') + '; 5 frames main ' + a.cockpit5.main + ' / ' + o.cockpit5.main);
    check('C4 ' + tag, a.poseChase === o.poseChase && a.poseCockpit === o.poseCockpit && a.poseChase.length > 0, 'every gauge\'s pose is OFF\'s to the bit after the simple frames and in the cockpit');
    check('C17 ' + tag, !!a.dash && a.dash.dials >= 5 && a.dash.seen === a.dash.dials, 'the dash is there: a ray from the pilot\'s side at each dial meets the simple cabin\'s mesh where the dial stands', a.dash ? a.dash.seen + ' of ' + a.dash.dials + (a.dash.miss.length ? ', missed by ' + a.dash.miss.join(' ') : '') : 'no simple cabin');
    const placed = r => !!(r.mark && Number.isInteger(r.mark.at)) && /uCrackN=1 /.test(r.crackPut);   // (the hook returns the mark it placed, null with no glazing)
    check('C5 ' + tag, placed(a) && placed(o) && a.mark.at === o.mark.at && a.crackPut === o.crackPut && a.crack === o.crack, 'the glass mark put on while simple: the crack block the same ON and OFF', 'ON point ' + (a.mark && a.mark.at) + ' ' + String(a.crackPut).slice(0, 110) + ', from the cockpit ' + String(a.crack).slice(0, 9) + ' (' + a.dmgPut + ' -> ' + a.dmgLate + '; OFF ' + o.dmgPut + ' -> ' + o.dmgLate + ')' + ' | OFF point ' + (o.mark && o.mark.at) + ' ' + (o.crackPut === a.crackPut && o.crack === a.crack ? 'the same blocks' : String(o.crackPut).slice(0, 300) + ' | ' + String(o.crack).slice(0, 300)));
    check('C6 ' + tag, o.back1.main + o.back1.culled - a.back1.main === save && a.farBack === 1, 'the first chase frame after the cockpit is simple again', 'OFF + its culled gauges - ON ' + (o.back1.main + o.back1.culled - a.back1.main) + ' (was ' + save + '), culled in OFF ' + o.back1.culled + ' (was ' + o.chase.culled + ')');
    { const H = a.held || [], G = o.held || [];
      const ok = a.heldOk && o.heldOk && H.length === 4 && G.length === 4 && H.every((h, i) => h.asked && G[i].asked && h.shadow > 0 && h.shadow === G[i].shadow && (h.why.craft || 0) <= (G[i].why.craft || 0) && (h.f === 'full' ? h.far === 0 && h.main === G[i].main : h.far === 1 && Math.abs(G[i].main + G[i].culled - h.main - save) < 1e-6));   // (means over 48 frames: one draw in one frame is 0.02, a rounding of the sum 1e-13)
      console.log('   the switch before each window: near redraws in its 2 frames ON ' + H.map(h => h.sw).join(' ') + ' / OFF ' + G.map(h => h.sw).join(' ') + ' (the first window follows no switch)');
      const fu = H.filter(h => h.f === 'full'), gu = G.filter(h => h.f === 'full');
      check('C16 ' + tag, fu.length === 2 && gu.length === 2 && fu.every((h, i) => h.culled > 0 && h.culled === gu[i].culled && h.main === gu[i].main) && !!a.crash && !!a.crash.hurt && a.crash.culled > 0, 'the whole cabin outside still has its gauges culled: with the option off, as many as without the simple cabin and the same draws; and from a hurt cabin', a.dmgError || 'option off: culled ' + fu.map((h, i) => h.culled + ' / ' + (gu[i] ? gu[i].culled : '-') + ', draws ' + h.main.toFixed(2) + ' / ' + (gu[i] ? gu[i].main.toFixed(2) : '-')).join('; ') + '; after the crash (' + (a.crash && a.crash.hurt) + ') culled ' + (a.crash && a.crash.culled));
      check('C8 ' + tag, !!ok, 'the option on a held world: full draws OFF\'s count, simple saves the chase\'s, over 48 frames each, twice; a frame with every sun map drawn has OFF\'s shadow draws, and the aeroplane asks for no redraw OFF does not', H.map((h, i) => h.f + ' ' + h.main.toFixed(2) + ' / ' + (G[i] ? G[i].main.toFixed(2) : '-') + ' shadow ' + h.shadow.toFixed(2) + ' / ' + (G[i] ? G[i].shadow.toFixed(2) : '-') + ' redraws ' + JSON.stringify(h.why) + ' / ' + JSON.stringify(G[i] ? G[i].why : null) + ' by ' + JSON.stringify(h.movers) + ' / ' + JSON.stringify(G[i] ? G[i].movers : null) + (h.asked ? '' : ' NOT DRAWN')).join(', ')); }
    check('C9 ' + tag, !!I.dash && I.seatTris > 0 && /pedal/.test(I.controls) && /throttle/.test(I.controls) && /stick|yoke|wheel/i.test(I.controls), 'a dash picture, the low seats, the pedals, the throttle and the stick or yoke', 'dash ' + I.dash + ', ' + I.onDash + ' objects on it, seats ' + I.seatTris + ' triangles, controls ' + (I.controls || []).join(' ') + ' (' + I.ctlVerts + ' vertices), made in ' + I.ms + ' ms');
    doorCards += (a.doors || []).length ? 1 : 0;
    check('C15 ' + tag, Array.isArray(a.doors) && a.doors.every(d => (I.fixed || []).includes(d)) && I.backTris > 0, 'every door handle the card has is in the mesh, and the open sheets have their backs (seen through the doors\' gaps)', 'the card\'s: ' + ((a.doors || []).join(' ') || 'none') + '; at rest: ' + (I.fixed || []).join(' ') + ', back triangles ' + I.backTris);
    const Q = a.rule, all = (x, v) => !!x && Object.values(x).every(y => y === v);
    check('C10 ' + tag, !!Q && Q.found && Q.zone > 0 && Q.zone < Q.fus && Q.secs.join() === 'fuselage' && Q.tiedSecs.length > 0 && !Q.tiedSecs.includes('gear') && all(Q.keep, false) && all(Q.full, true) && JSON.stringify(Q.held) === '[true,true,false,false]', 'the damage rule: the fuselage round the cabin, broken or lastingly bent, and any member but the gear\'s that the cabin\'s parts are tied to, broken; held until the repair', a.dmgError || JSON.stringify(Q));
    const V = a.pose;
    check('C13 ' + tag, !!V && V.n > 0 && V.before <= 0.0021 && V.moved > 0.01 && V.after < 1e-4 && V.wrote === V.n && V.again === 0, 'the controls move in the one mesh, and are written only when they moved', a.dmgError || JSON.stringify(V));
    check('C11 ' + tag, !!a.firm && a.firm.start && a.firm.br === 0 && a.firm.changes === 0 && a.firm.end, 'a firm landing breaks nothing and keeps the simple cabin on every frame', a.dmgError || JSON.stringify(a.firm));
    check('C12 ' + tag, !!a.crash && a.crash.start && !!a.crash.hurt && a.crash.changes === 1 && !a.crash.end && !!a.again && a.again.simple && a.again.br === 0, 'a crash switches the cabin to full once; the next flight is simple again', a.dmgError || JSON.stringify(a.crash) + ', next flight ' + JSON.stringify(a.again));
    check('C18 ' + tag, !!a.side && a.side.start && (a.side.torn > 0 ? !!a.side.hurt && a.side.changes === 1 && !a.side.end : !/cessna172/.test(tag)), 'a tree off to the side that tears the real cabin switches it to full once, whichever members broke', a.dmgError || JSON.stringify(a.side));
    // (harder until something breaks, as no one speed does for every gear. Broke at, 16 Dec: C172, Cub, Jodel, Beaver 7 m/s; PC-6 10, whole at
    // 7. A drop that breaks nothing must keep the simple cabin. Nothing broken at the last speed = no a.drop = RED: the row never passes empty)
    check('C19 ' + tag, !!a.drop && a.drop.start && a.drop.br > 0 && a.soft.every(h => h.start && h.torn === 0 && (h.hurt ? h.changes === 1 && !h.end : h.changes === 0 && h.end)) && (a.drop.torn > 0 ? !!a.drop.hurt && a.drop.changes === 1 && !a.drop.end : !/cessna172/.test(tag)), 'a drop hard enough to break the gear: the cabin is full, once, if the break tore it, the gear alone broken too; a softer one that breaks nothing keeps the simple cabin, unless it bent it', a.dmgError || JSON.stringify(a.drop) + ', softer ' + JSON.stringify(a.soft));
    if (a.errors.length || o.errors.length) console.log('   page errors: ON ' + JSON.stringify(a.errors).slice(0, 300) + ' | OFF ' + JSON.stringify(o.errors).slice(0, 300));
  }
  if (!opt('build')) check('C15', doorCards > 0, 'one of the cards at least has door handles to find');
  console.log('GATE CABINFAR: ' + (FAIL ? 'FAIL (' + FAIL + ')' : 'PASS'));
  process.exit(FAIL ? 1 : 0);
})().catch(e => { console.log('FAIL thrown: ' + (e && e.stack || e)); console.log('GATE CABINFAR: FAIL (thrown)'); process.exit(1); });
