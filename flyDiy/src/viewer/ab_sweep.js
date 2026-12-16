// ab_sweep.js - THE PAIRED A/B SWEEPS (PERF-LEAD 14 Dec, A0's job 2 after Codex's studies e43239648: #3 the garage's own
// budget, #1 the water's mirror, and the strip). Nothing without ?absweep=<garage|strip|lake|ladder>.
//
// Why in the page: the user runs them on the GTX 1060 and the 1660 Ti, where no rig runs. The page steps through the pairs
// itself, the camera held still, and marks each segment in the game's own flight log ('absweep' events: start / end, the
// condition's name); the log is saved as always (the log button) and read on the box by tools/perf/log_read.js --sweep.
// Nothing is measured here: the frames, the GPU by pass (?recgpu=pass), the census and gpumem are the recorder's own.
//
// THE SWEEPS (each condition: SETTLE s to settle, then WIN s marked; every condition put back before the next one):
//   garage  in the shed, the world ready behind it, the camera as the player left it (hands off the mouse):
//           base | no aeroplane (the room alone) | no room (the aeroplane alone, under the same lights) | base |
//           shadows off | the shed glass's transmission off | post off (bloom, look, lens, rays, eye) | AA off | base
//           (no render-scale step: the garage stays at full scale, the user 30 Nov; no dynamic resolution, the user 12 Dec)
//   strip   flying (press Go first; ABBA twice, 20 s windows): paused, the free eye at HOME - the stand (the aeroplane at the threshold, 12 m
//           behind it, 3 m up), the runway from the threshold, a 200 m final at 60 m - each pose: base | shadows off |
//           far strips coarse ('pavlod') | base
//   lake    flying: paused; the nearest water within 2 km of the aeroplane (a ring search of the world's waterH), the free eye
//           300 m short of it at 40 m, looking at it: base | mirror off
//           (sky only) | mirror live | base  (the mirror's own switches: WS-280)
//   ladder  flying: paused, the eye at ?abat=<x>,<z>,<heading>[,<metres up>[,<pitch>[,<turn>]]], the afternoon: each suspect off in turn, a base
//           every three (A0 15 Dec, what sets 43 ms at w15 with the grass nearly gone); &abset=grass: the field and the AA, alone and together
// Each sweep ends with an 'absweep' 'done' event and a line on screen: "sweep done - save the log".
(function () {
  'use strict';
  const W = typeof window !== 'undefined' ? window : null;
  if (!W || !W.location) return;
  const m = /[?&]absweep=(garage|strip|lake|ladder)\b/.exec(W.location.search || '');
  if (!m) return;
  const KIND = m[1], SETTLE = 4, WIN = 15;
  const raf = () => new Promise(r => requestAnimationFrame(r));
  const wait = s => new Promise(r => setTimeout(r, s * 1000));
  const P = () => W.FLIGHT_PROBE || null, REC = () => W.FLIGHT_REC || null, G = () => W.GFX || null;
  const ev = (phase, cond, extra) => { const R = REC(); if (R && R.event) R.event('absweep', null, JSON.stringify(Object.assign({ sweep: KIND, phase, cond }, extra || {}))); };
  let banner = null;
  const say = t => { try { if (!banner) { banner = document.createElement('div'); banner.style.cssText = 'position:fixed;left:50%;top:8px;transform:translateX(-50%);z-index:99999;background:rgba(20,20,20,.85);color:#fff;font:14px sans-serif;padding:6px 12px;border-radius:6px;pointer-events:none'; document.body.appendChild(banner); } banner.textContent = 'A/B sweep (' + KIND + '): ' + t; } catch (e) {} console.log('absweep: ' + t); };
  const gset = (k, v) => { const g = G(); if (!g || !g.set) return; try { g.set(k, v); } catch (e) { console.warn('absweep: GFX.set ' + k, e); } };
  const gget = () => { const g = G(); return g && g.get ? Object.assign({}, g.get()) : {}; };
  // THE MENU'S OWN PATH (14 Dec: a bare GFX.set('shadows') relinked 62 programs on the next frame - a 77 s freeze no player
  // meets): the rows go in as the menu puts them (gfx_settings.js / diag.js: GFX.set, then FLYDIY_SETTLE - G640's settings
  // screen links them off the frame), and the sweep waits for the screen to go: its seconds are what the player waits
  const settled = async keys => {
    if (typeof W.FLYDIY_SETTLE === 'function' && !keys.every(k => k === 'fps')) { try { W.FLYDIY_SETTLE(keys.length === 1 ? keys[0] : 'screen'); } catch (e) { console.warn('absweep: settle', e); } }
    const t0 = performance.now(); await raf(); await raf();
    let still = 0, gone = t0;   // gone 8 polls in a row (rollout_perf.js's rule): a screen that has not yet come up is not a screen gone
    for (;;) { const B = W.BOOT, idle = !B || (B.state === 'gone' && !(typeof B.busy === 'function' && B.busy()));
      if (idle) { if (!still) gone = performance.now(); if (++still >= 8) break; } else still = 0;
      if (performance.now() - t0 > 180000) break; await wait(0.1); }
    return Math.round(gone - t0);
  };

  const winOf = cond => (KIND === 'strip' ? 20 : WIN);   // (the strip's windows: 20 s, ABBA x2 - see strip())
  const counts = () => { const U = W.UNI_CACHE, K = W.WALK_SKIP, R = W.FLYDIY_RENDERER, Q = W.PROG_SORT, H = W.HOUSE_LOOSE; if (!U && !K && !Q && !H) return null; return { sortLists: Q && Q.stats ? Q.stats.lists || 0 : 0, houseSkipped: H && H.stats ? H.stats.skipped || 0 : 0, frame: R && R.info ? R.info.render.frame : 0, uniSent: U ? U.stats.sent : 0, uniKept: U ? U.stats.kept : 0, walkSweeps: K ? K.stats.sweeps : 0 }; };
  async function segment(cond, apply, undo) {
    let ok = true;
    let screenMs = null;
    try { if (apply) { const r = await apply(); if (typeof r === 'number') screenMs = r; } } catch (e) { ok = false; console.warn('absweep: ' + cond, e); }
    await wait(SETTLE);
    ev('start', cond, { ok, screenMs, view: [innerWidth, innerHeight, devicePixelRatio], gfx: gget() });
    const st0 = counts(); await wait(winOf(cond));
    const c0 = st0, c1 = counts();   // (what the switches did in this window: an arm whose counter stands still did nothing)
    let cabin; try { const C = W.CABIN_FAR && W.CABIN_FAR.stats ? W.CABIN_FAR.stats(W.FLIGHT_PROBE.model()) : null; if (C) cabin = { simple: C.simple, hurt: C.hurt }; } catch (e) {}
    const sort = W.PROG_SORT && W.PROG_SORT.stats ? Object.assign({}, W.PROG_SORT.stats) : undefined;   // (the last list it sorted: before = after, or no draws = it did nothing)
    const pav = W.PAV_SPLIT || W.PAV_CUTS ? { cut: W.PAV_SPLIT ? W.PAV_SPLIT.value : undefined, linked: W.PAV_SPLIT ? W.PAV_SPLIT.linked : undefined, cuts: W.PAV_CUTS ? Object.fromEntries(Object.entries(W.PAV_CUTS).map(([k, o]) => [k, o.stats || o.on])) : undefined } : undefined;
    const near = W.SHADOW_NEAR && W.SHADOW_NEAR.READ && W.SHADOW_NEAR.READ.on ? W.SHADOW_NEAR.READ.flag : undefined;   // (1 = the far map read, 2 = not)
    ev('end', cond, c1 || sort || cabin || pav || LITE || near !== undefined ? { near, lamps: LITE ? lampsOf(LITE.S) : undefined, pav, did: c1 ? Object.fromEntries(Object.keys(c1).map(k => [k, c1[k] - (c0 && c0[k] || 0)])) : undefined, sort, cabin } : null);
    try { if (undo) { const r = await undo(); if (typeof r === 'number') ev('undo', cond, { screenMs: r }); } } catch (e) { console.warn('absweep: undo ' + cond, e); }
    await raf(); await raf();
  }
  const rowPair = (k, v) => { let was; return [() => { was = gget()[k]; gset(k, v); return settled([k]); }, () => { if (was === undefined) return null; gset(k, was); return settled([k]); }]; };
  const rowsPair = kv => { let was = {}; return [() => { const g = gget(); for (const k in kv) { was[k] = g[k]; gset(k, kv[k]); } return settled(Object.keys(kv)); },
    () => { const ks = Object.keys(was).filter(k => was[k] !== undefined); for (const k of ks) gset(k, was[k]); return ks.length ? settled(ks) : null; }]; };
  const capPair = n => { let was; const A = () => W.FLYDIY_AA;
    return [async () => { was = gget().aa; gset('aa', 'msaa4'); await settled(['aa']); if (A() && A().setMsaaCap) A().setMsaaCap(n); return settled(['aa']); },
      async () => { const g = G(), cap = g && g.budget ? g.budget().msaa : null; if (A() && A().setMsaaCap) A().setMsaaCap(cap == null ? null : cap); gset('aa', was); return settled(['aa']); }]; };
  const visPair = list => { let hid = []; return [() => { hid = list().filter(o => o.visible); for (const o of hid) o.visible = false; }, () => { for (const o of hid) o.visible = true; hid = []; }]; };
  const underProp = o => { for (let p = o; p; p = p.parent) if (p.name && /^~?prop:/.test(p.name)) return true; return false; };
  // &abset=lights (A0 16 Dec): what the craft share's spare lamps cost (Garage's LIGHT-SLOTS: 2 point + 1 spot at intensity 0 for a plane with fewer). Two
  // pages differ by more than the 0.3 ms asked about, so the group is shown and hidden inside ONE page; both forms linked and drawn before the first
  // window (a light count is a program key). The counter: the point and spot lights the scene draws with, in every window's end event
  let LITE = null;   // { S, g }
  const lampsOf = S => { const n = { point: 0, spot: 0, spare: 0 }; S.traverseVisible(o => { if (o.isPointLight) n.point++; else if (o.isSpotLight) n.spot++; else return; if (o.parent === LITE.g) n.spare++; }); return n; };
  const calm = async () => { const t0 = performance.now(); let ok = 0, last = t0; while (ok < 90 && performance.now() - t0 < 240000) { await raf(); const t = performance.now(); ok = t - last < 120 ? ok + 1 : 0; last = t; } return Math.round(performance.now() - t0); };
  async function lightsRun(S, tag) {
    let g = null; S.traverse(o => { if (!g && o.name === 'craftLightStandIns') g = o; });
    if (!g) { say('no spare lamps in this scene - sweep not run'); ev('done', 'no craftLightStandIns in ' + tag); return false; }
    LITE = { S, g }; const spare = v => { g.visible = v; };
    for (const v of [false, true, false, true]) { spare(v); ev('warm', tag, { spare: v, ms: await calm(), lamps: lampsOf(S) }); }
    const off = [() => { spare(false); return calm(); }, () => { spare(true); return calm(); }];
    const T = [['spare on'], ['spare off', ...off], ['spare on 2'], ['spare off 2', ...off], ['spare on 3'], ['spare off 3', ...off], ['spare on 4'], ['spare off 4', ...off], ['spare on 5']];
    for (let i = 0; i < T.length; i++) { say(tag + ' ' + (i + 1) + '/' + T.length + ' ' + T[i][0]); await segment(tag + ': ' + T[i][0], T[i][1], T[i][2]); }
    LITE = null; return true;
  }
  const LIGHTS_SET = /[?&]abset=lights\b/.test(W.location.search || '');
  const meshesOf = root => { const a = []; if (root && root.traverse) root.traverse(o => { if (o.isMesh || o.isPoints || o.isLine || o.isSprite) a.push(o); }); return a; };

  async function garage() {
    say('waiting for the garage and the world behind it - hands off the mouse');
    for (;;) { const L = W.FLYDIY_LAB, p = P(); if (p && p.garage && p.garage() && p.garage().room && L && L.gfS && (L.gfS.done || !L.gf)) break; await wait(1); }
    await wait(10);
    const g = P().garage();
    if (LIGHTS_SET) { let S = g.room; while (S && S.parent) S = S.parent; await lightsRun(S, 'shed'); return; }
    let glass = [];
    const T = [
      ['base'],
      ['no aeroplane', ...visPair(() => [g.craft])],
      ['no room', ...visPair(() => meshesOf(g.room))],
      // (the room's share named: its props - every mesh under a 'prop:' / '~prop:' node - and the rest, the shell: walls, roof, floor, doors, lamps' fittings)
      ['no props', ...visPair(() => meshesOf(g.room).filter(o => underProp(o)))],
      ['no shell', ...visPair(() => meshesOf(g.room).filter(o => !underProp(o)))],
      ['base 2'],
      ['shadows off', ...rowPair('shadows', 'off')],
      ['shed glass off', () => { glass = []; if (g.room) g.room.traverse(o => { const M = o.material; if (M && M.isMeshPhysicalMaterial && M.transmission > 0) { glass.push([M, M.transmission]); M.transmission = 0; } }); }, () => { for (const [M, t] of glass) M.transmission = t; }],
      ['post off', ...rowsPair({ bloom: 'off', look: 'off', lens: 'off', rays: 'off', eye: 'off' })],
      // the ladder's AA rows (A0 14 Dec): Retro's own 4 samples, the budget's cap at 2 (aa_resolve setMsaaCap, live), none
      ['aa 4 samples', ...rowPair('aa', 'msaa4')],
      ['aa 2 samples', ...capPair(2)],
      ['aa off', ...rowPair('aa', 'off')],
      ['base 3'],
    ];
    for (let i = 0; i < T.length; i++) { say((i + 1) + '/' + T.length + ' ' + T[i][0] + ' - hands off'); await segment(T[i][0], T[i][1], T[i][2]); }
  }

  async function flying() {
    say('press Go and fly: the sweep starts once the aeroplane is flying');
    for (;;) { const p = P(), s = p && p.sim && p.sim(); if (s && p.ap && p.ap() && W.FLYDIY_LAB && !(document.getElementById('bPause') || {}).hidden && typeof p.devFree === 'function') break; await wait(1); }
    await wait(8);
    const b = document.getElementById('bPause'); if (b && /pause/i.test(b.textContent)) b.click();
    await wait(2);
  }
  async function at(x, y, z, yaw, pitch) { P().devFree(x, y, z, yaw, pitch); await wait(6); }

  async function strip() {
    await flying();
    const p = P(), ap = p.ap(), f = ap && ap.route && ap.route.from, Wd = p.world();
    if (!f) { say('no runway known - sweep not run'); ev('done', 'no runway'); return; }
    const len = f.len || 800, ux = Math.cos(f.hdg), uz = Math.sin(f.hdg), thx = f.x - ux * len / 2, thz = f.z - uz * len / 2, yaw = Math.atan2(ux, -uz), H = (x, z) => Wd.terrainH(x, z);
    await p.place({ at: [thx, H(thx, thz) + 2, thz], zeroV: true }); await wait(6);
    const poses = [['stand', thx - ux * 12, H(thx, thz) + 3, thz - uz * 12, -0.12], ['runway', thx, H(thx, thz) + 2, thz, -0.02],
                   ['final 200 m', thx - ux * 200, H(thx - ux * 200, thz - uz * 200) + 60, thz - uz * 200, -0.25]];
    for (const [nm, x, y, z, pi] of poses) {
      await at(x, y, z, yaw, pi);
      // (ABBA twice, 20 s windows - the first 3080 run read the strip at +-3 ms of noise on 15 s: each change sits between two
      //  bases, and the pair is run twice, so a drift over the minutes shows as base 1..5 apart and log_read can pair each)
      const T = [['base'], ['shadows off', ...rowPair('shadows', 'off')], ['base 2'], ['far strips coarse', ...rowPair('pavlod', 'coarse')], ['base 3'],
        ['far strips coarse 2', ...rowPair('pavlod', 'coarse')], ['base 4'], ['shadows off 2', ...rowPair('shadows', 'off')], ['base 5']];
      for (let i = 0; i < T.length; i++) { say(nm + ' ' + (i + 1) + '/' + T.length + ' ' + T[i][0]); await segment(nm + ': ' + T[i][0], T[i][1], T[i][2]); }
    }
  }

  async function lake() {
    await flying();
    const p = P(), Wd = p.world(), c = p.sim().cgPos ? p.sim().cgPos() : null;
    let L = null;
    if (c && Wd && Wd.waterH && Wd.terrainH) for (let r = 100; r <= 2000 && !L; r += 100) for (let k = 0; k < 32 && !L; k++) {
      const a = k * Math.PI / 16, x = c[0] + r * Math.cos(a), z = c[2] + r * Math.sin(a), w = Wd.waterH(x, z);
      if (Number.isFinite(w) && w > Wd.terrainH(x, z) + 0.3) L = { x, z, y: w, ux: Math.cos(a), uz: Math.sin(a) }; }
    if (!L) { say('no water within 2 km of the aeroplane - sweep not run'); ev('done', 'no lake'); return; }
    const x = L.x - L.ux * 300, z = L.z - L.uz * 300, yaw = Math.atan2(L.ux, -L.uz);
    await at(x, Math.max(Wd.terrainH(x, z), L.y) + 40, z, yaw, -0.12);
    ev('lake', 'water at', { x: Math.round(L.x), z: Math.round(L.z) });
    // MIR-MASK (PERF-LEAD 15 Dec): the mask off and on by turns (ABBA), from the low pass (40 m) and then from the water (4 m)
    const MK = () => W.WATER && W.WATER.mirror, mask = v => () => { const M = MK(); if (M) { M.mask = v; M.last = null; } };
    const T = [['base'], ['mirror off', ...rowPair('mirror', 'off')], ['mirror live', ...rowPair('mirror', 'live')], ['base 2'],
      ['mask off', mask(false), mask(true)], ['mask on'], ['mask on 2'], ['mask off 2', mask(false), mask(true)]];
    for (let i = 0; i < T.length; i++) { say((i + 1) + '/' + T.length + ' ' + T[i][0]); await segment('lake: ' + T[i][0], T[i][1], T[i][2]); }
    await at(x, L.y + 4, z, yaw, -0.05);
    const T2 = [['eye: mask off', mask(false), mask(true)], ['eye: mask on'], ['eye: mask on 2'], ['eye: mask off 2', mask(false), mask(true)]];
    for (let i = 0; i < T2.length; i++) { say((i + 1) + '/' + T2.length + ' ' + T2[i][0]); await segment('lake: ' + T2[i][0], T2[i][1], T2[i][2]); }
  }

  // THE LADDER (PERF-LEAD 15 Dec, A0's ask): what a frame is made of at one place - each suspect off alone, by its menu row or by its
  // materials' owner (PROGRAMS' word: the material hidden, not the object, so no matrix walk or cull changes with it)
  async function ladder() {
    const a = (/[?&]abat=([-\d.,]+)/.exec(W.location.search) || [])[1]; if (!a) { say('?abat= missing - sweep not run'); ev('done', 'no place'); return; }
    const [x, z, hdg, up, pitch, turn] = a.split(',').map(Number), SET = (/[?&]abset=(\w+)/.exec(W.location.search) || [])[1] || 'all';
    await flying();
    const p = P(), H = p.world().terrainH(x, z), d = (v, o) => Number.isFinite(v) ? v : o;
    try { W.DAY_CLOCK.preset('afternoon'); W.DAY_CLOCK.rate(0); } catch (e) {}
    // THE EYE IS THE CHASE VIEW'S (15 Dec 22:10: the eye stood 2.2 m over the spot the aeroplane was put on - INSIDE its cabin, looking out of a
    // window, in every ladder before this; the aeroplane's heading was the pilot's, another one a boot). On the ground: the aeroplane turned to
    // face down the strip, the eye 12 m behind it, 1.5 m aside and 3.6 m up, looking over it. In the air (up > 10): the free eye, the aeroplane below
    const AIR = up > 10, nose = () => { const q = p.sim().axes()[0]; return Math.atan2(-q[2], -q[0]); };
    let turned = 0; if (!AIR) try { turned = nose() - hdg; } catch (e) { turned = 0; }
    await p.place({ at: [x, H + 2, z], zeroV: true, turn: turned });
    if (AIR) await at(x, H + up, z, Math.atan2(Math.cos(hdg), -Math.sin(hdg)) + d(turn, 0.7), d(pitch, -0.12));
    else { const c = Math.cos(hdg), n = Math.sin(hdg), B = 12, S = 1.5; await at(x - B * c + S * n, H + d(up, 3.6), z - B * n - S * c, Math.atan2(c, -n) + d(turn, 0), d(pitch, -0.14)); }
    { let h = NaN; try { h = nose(); } catch (e) {} ev('view', AIR ? 'air' : 'chase', { noseOff: +(((h - hdg + 9.42477796) % 6.28318531) - 3.14159265).toFixed(3), strip: hdg }); }
    await wait(45);   // (the rings planted, the textures in)
    // the aeroplane's casters the shadow fold left with a draw of their own, and why (the fold's own counts): a 'fold' event once a run
    try { const M = p.model && p.model(), F = M && M.shadowFold, by = {}; let n = 0;
      if (M && M.grp) M.grp.traverse(o => { if (!o.isMesh || !o.castShadow || (o.userData && o.userData.shadowFoldMesh)) return; for (let q = o; q && q !== M.grp; q = q.parent) if (!q.visible) return;
        const m = [].concat(o.material)[0], k = [].concat((m && m.userData && m.userData.progOwner) || o.name || '?')[0]; by[k] = (by[k] || 0) + 1; n++; });
      ev('fold', F ? 'folded ' + F.from + ' into ' + F.to : 'none', { skip: F && F.skip, left: n, by }); } catch (e) {}
    const field = () => W.TREE_FILL && W.TREE_FILL.grass && W.TREE_FILL.grass(), sceneOf = () => { let o = field() && field().root; while (o && o.parent) o = o.parent; return o; };
    let fieldWas = false;   // (put back as it was: Retro has no field, and 'off: false' planted 16 M triangles of it under every later window - 15 Dec)
    const grass = [() => { const g = field().get ? field().get() : {}; fieldWas = !!g.off; field().set({ off: true }); }, () => { field().set({ off: fieldWas }); }];
    const hide = re => { let hid = []; return [() => { const S = sceneOf(), M = new Set(); hid = []; S.traverse(o => { if (o.isMesh && !(o.userData && o.userData.censusOwner)) for (const m of [].concat(o.material)) if (m && m.visible) M.add(m); });
      for (const m of M) if (re.test([].concat((m.userData && m.userData.progOwner) || '')[0])) { m.visible = false; hid.push(m); } ev('hidden', String(re), { materials: hid.length }); }, () => { for (const m of hid) m.visible = true; hid = []; }]; };
    const both = (q, r) => [async () => { await q[0](); return r[0](); }, async () => { await q[1](); return r[1](); }], aa8 = rowPair('aa', 'msaa');
    // &abset=js (A0 15 Dec): the three cuts of the render call's JavaScript, each alone, then together, bases between; the page is opened with
    // the switches on (?mwfix=1&unicache=1&progsort=1) so their hooks are in, and each arm sets all three
    const CF = W.CABIN_FAR, GC = W.GAUGE_CULL, PSW = [['simple cabin', CF && CF.S && { set: b => { CF.S.force = b ? 'simple' : 'full'; } }], ['gauge cull', GC && { set: b => { GC.on = b; } }]].filter(q => q[1]);
    const JSW = SET === 'plane' ? PSW : [['mwfix', W.WALK_SKIP], ['unicache', W.UNI_CACHE], ['progsort', W.PROG_SORT], ['houses loose', W.HOUSE_LOOSE]].filter(q => q[1] && typeof q[1].set === 'function');
    const js = (...on) => [() => { for (const [n, o] of JSW) o.set(on.includes(n)); }, () => {}], all = JSW.map(q => q[0]);
    // (the clouds row with the forest mist on 'automatic' changes the mist's method and RELOADS the page - gfx_settings.js; the w3 ladder of 15 Dec died
    // there: the mist keeps its method for the window)
    const noReload = q => { let was; return [() => { if (W.FMIST) { was = W.FMIST.automatic; W.FMIST.automatic = false; } return q[0](); }, async () => { const r = await q[1](); if (W.FMIST) W.FMIST.automatic = was; return r; }]; };
    // &abset=pave: the pavement's price by its parts (?pavsplit=1, pavement.js PAV-SPLIT) and any live switch of World's (window.PAV_CUTS: { name: { set(b), stats } });
    // &abset=shadow: drawing the shadow maps (their redraw held, the maps still read) against having none; &abset=w3: both; &abset=hid: pavement hidden, short
    const SP = W.PAV_SPLIT, cut = n => [() => { SP.value = SP.BITS[n]; }, () => { SP.value = 0; }], CUTS = Object.entries(W.PAV_CUTS || {});
    const hold = (() => { let L = []; return [() => { const S = sceneOf(); L = []; S.traverse(o => { if (o.isLight && o.castShadow && o.shadow) { L.push(o.shadow); Object.defineProperty(o.shadow, 'needsUpdate', { configurable: true, enumerable: true, get: () => false, set: () => {} }); } });
      ev('held', 'shadow maps', { maps: L.length, size: L.map(s => s.mapSize.x) }); }, () => { for (const s of L) Object.defineProperty(s, 'needsUpdate', { configurable: true, enumerable: true, writable: true, value: true }); L = []; }]; })();
    const PAVT = () => { const cuts = CUTS.map(([n, o]) => [n, () => o.set(true), () => o.set(false)]), parts = SP ? ['passes', 'seethrough', 'noise', 'taps', 'relief', 'ruts', 'marks', 'all'].map(n => ['split ' + n, ...cut(n)]) : [];
      const both2 = CUTS.length > 1 ? [['cuts all', () => { for (const [, o] of CUTS) o.set(true); }, () => { for (const [, o] of CUTS) o.set(false); }]] : [], hid = n => ['pavement off' + n, ...hide(/^pavement \//)], o = [['base']]; let k = 1;
      const again = a => a.map(([n, x, y]) => [n + ' 2', x, y]).reverse(); [...cuts, ...both2, ...again(both2), ...again(cuts), hid(''), ...parts, ...again(parts.filter(p => !/marks|ruts/.test(p[0]))), hid(' 2')].forEach((a, i) => { o.push(a); if (i % 2) o.push(['base ' + ++k]); }); if (!/^base/.test(o[o.length - 1][0])) o.push(['base ' + ++k]); return o; };
    // &abset=sread (?shadread=1, shadow_near.js READ): the empty far map read / not read, bases between; the same page without the switch is the
    // other side of the pair (its taps cannot be skipped). The counter: the near flag's value (1 = the far map is read, 2 = not)
    if (SET === 'lights') { await lightsRun(sceneOf(), 'strip'); return; }
    const farRead = [() => { W.SHADOW_NEAR.S.farSkip = false; }, () => { W.SHADOW_NEAR.S.farSkip = true; }];
    const SRT = () => { const R = W.SHADOW_NEAR && W.SHADOW_NEAR.READ; ev('shadread', R && R.on ? 'on' : 'off', R || {}); return R && R.on ? [['base'], ['far map read', ...farRead], ['base 2'], ['far map read 2', ...farRead], ['base 3'], ['shadows off', ...rowPair('shadows', 'off')], ['base 4']]
      : [['base'], ['base 2'], ['shadows off', ...rowPair('shadows', 'off')], ['base 3']]; };
    const SHAT = () => [['shadow base'], ['shadow maps held', ...hold], ['shadows off', ...rowPair('shadows', 'off')], ['shadow base 2'], ['shadows off 2', ...rowPair('shadows', 'off')], ['shadow maps held 2', ...hold], ['shadow base 3']];
    // &abset=relief (?pavsplit=1; World 16 Dec, f0046d2a9): the relief block's own parts beside the block whole, each twice, a base after every second
    const RELT = () => { const parts = ['relief', 'sets', 'holes', 'tracks', 'bumps', 'pebbles'].map(n => ['split ' + n, ...cut(n)]), o = [['base']]; let k = 1;
      [...parts, ...parts.slice().reverse().map(([n, x, y]) => [n + ' 2', x, y])].forEach((a, i) => { o.push(a); if (i % 2) o.push(['base ' + ++k]); }); return o; };
    // &abset=rest (A0 16 Dec): what fills a strip's frame beside the pavement - each owner off alone, seen from behind, a base after every second
    const RSTT = () => { const o = [['base']]; let k = 1;
      [['terrain off', ...hide(/^terrain \//)], ['grass field off', ...grass], ['forest off', ...hide(/^forest \//)], ['ground plain', ...rowPair('ground', 'plain')], ['shadows off', ...rowPair('shadows', 'off')], ['town and props off', ...hide(/^(town|props) \//)],
        ['pavement off', ...hide(/^pavement \//)], ['aircraft off', ...hide(/^aircraft \//)], ['clouds off', ...noReload(rowPair('clouds', 'off'))], ['forest off 2', ...hide(/^forest \//)]].forEach((a, i) => { o.push(a); if (i % 2) o.push(['base ' + ++k]); }); return o; };
    // &abset=ground (World for the user's Retro decision, 16 Dec): plain ground against quick+ ('v2b') in one paused view, three times each, each the neighbour of both;
    // the recorder writes gpumem at every change. Picked live: what a visit STARTED on quick+ loads and holds is a load of its own
    const GRDT = () => { const p = rowPair('ground', 'plain'), q = rowPair('ground', 'v2b'); return [['ground plain', ...p], ['ground quick+', ...q], ['ground quick+ 2', ...q], ['ground plain 2', ...p], ['ground plain 3', ...p], ['ground quick+ 3', ...q]]; };
    // &abset=cuts (A0 16 Dec): World's exit off / on three times over (the number must hold), then lean and both, an 'off' between every two
    const CUTT = () => { const on = (...n) => [() => { for (const [k, o] of CUTS) o.set(n.includes(k)); }, () => { for (const [, o] of CUTS) o.set(false); }], o = [['base']]; let k = 1;
      for (const [n, w] of [['exit', ['exit']], ['exit 2', ['exit']], ['exit 3', ['exit']], ['lean', ['lean']], ['lean 2', ['lean']], ['exit and lean', ['exit', 'lean']], ['exit and lean 2', ['exit', 'lean']]]) { o.push([n, ...on(...w)]); o.push(['base ' + ++k]); } return o; };
    const HIDT = () => [['base'], ['pavement off', ...hide(/^pavement \//)], ['base 2'], ['pavement off 2', ...hide(/^pavement \//)], ['base 3']];
    if (SET === 'js' || SET === 'plane') ev('switches', all.join(' ') || 'none');
    if (SP || CUTS.length) ev('switches', 'split ' + (SP ? SP.linked + ' linked, lost ' + SP.miss.length : 'none') + ', cuts ' + (CUTS.map(c => c[0]).join(' ') || 'none'));
    if (SET === 'plane') { js(...all)[0](); await wait(3); js()[0](); await wait(3); }   // (both forms made and drawn once before the first window)
    const T = SET === 'js' || SET === 'plane'
      ? [['base', ...js()], ...all.map(n => [n, ...js(n)]), ['all', ...js(...all)], ['base 2', ...js()], ['all 2', ...js(...all)], ...all.slice().reverse().map(n => [n + ' 2', ...js(n)]), ['base 3', ...js()]]
      : SET === 'cuts' ? CUTT() : SET === 'pave' ? PAVT() : SET === 'ground' ? GRDT() : SET === 'relief' || SET === 'relief_lights' ? RELT() : SET === 'rest' ? RSTT() : SET === 'sread' ? SRT() : SET === 'shadow' ? SHAT() : SET === 'w3' ? [...PAVT(), ...SHAT()] : SET === 'hid' ? HIDT()
      : SET === 'grass'
      ? [['base 8x', ...aa8], ['field off, 8x', ...both(grass, rowPair('aa', 'msaa'))], ['4x', ...rowPair('aa', 'msaa4')], ['field off, 4x', ...both(grass, rowPair('aa', 'msaa4'))], ['field off, 4x 2', ...both(grass, rowPair('aa', 'msaa4'))], ['4x 2', ...rowPair('aa', 'msaa4')], ['field off, 8x 2', ...both(grass, rowPair('aa', 'msaa'))], ['base 8x 2', ...aa8]]
      : [['base'], ['grass field off', ...grass], ['forest off', ...hide(/^forest \//)], ['shadows off', ...rowPair('shadows', 'off')], ['base 2'],
        ['clouds off', ...noReload(rowPair('clouds', 'off'))], ['ground plain', ...rowPair('ground', 'plain')], ['post off', ...rowsPair({ bloom: 'off', look: 'off', lens: 'off', rays: 'off', eye: 'off', glare: 'off' })], ['base 3'],
        ['terrain off', ...hide(/^terrain \//)], ['pavement off', ...hide(/^pavement \//)], ['town and props off', ...hide(/^(town|props) \//)], ['base 4'],
        ['aircraft off', ...hide(/^aircraft \//)], ['mist off', ...rowPair('mist', 'off')], ['aa 8x', ...aa8], ['aa 4x', ...rowPair('aa', 'msaa4')], ['base 5'],
        ['pavement off 2', ...hide(/^pavement \//)], ['base 6'], ['shadows off 2', ...rowPair('shadows', 'off')], ['base 7']];   // (A0 15 Dec: both again, apart from each other and from their first windows)
    for (let i = 0; i < T.length; i++) { say((i + 1) + '/' + T.length + ' ' + T[i][0]); await segment('ladder: ' + T[i][0], T[i][1], T[i][2]); }
    if (SET === 'relief_lights') await lightsRun(sceneOf(), 'strip');
  }

  const run = async () => {
    try { ev('begin', KIND); if (KIND === 'garage') await garage(); else if (KIND === 'ladder') await ladder(); else if (KIND === 'strip') await strip(); else await lake(); ev('done', KIND); say('sweep done - save the log (the log button) and send it'); }
    catch (e) { ev('done', 'error: ' + String(e && e.message || e).slice(0, 160)); say('stopped by an error: ' + (e && e.message)); }
  };
  if (document.readyState === 'complete') run(); else W.addEventListener('load', run);
})();
