// ab_sweep.js - THE PAIRED A/B SWEEPS (PERF-LEAD 14 Dec, A0's job 2 after Codex's studies e43239648: #3 the garage's own
// budget, #1 the water's mirror, and the strip). Nothing without ?absweep=<garage|strip|lake>.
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
//           (sky only) | mirror live | base  (the mirror's own switches: WS-280) | MIR-LOW (14 Dec): the capture at 1/4 blurred 2 |
//           1/8 blurred 3 | 1/8 blurred 3, the ripples' push x2 | base
//   aa      flying (A0 14 Dec, Codex's point b - a READING, the user rules): paused at HOME, the stand and the runway poses: the AA row
//           4x ('soft') against 8x ('smooth'), ABBA twice, 20 s windows; the frame's size never changes (no dynamic resolution)
// Each sweep ends with an 'absweep' 'done' event and a line on screen: "sweep done - save the log".
(function () {
  'use strict';
  const W = typeof window !== 'undefined' ? window : null;
  if (!W || !W.location) return;
  const m = /[?&]absweep=(garage|strip|lake|aa)\b/.exec(W.location.search || '');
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

  const winOf = cond => (KIND === 'strip' || KIND === 'aa' ? 20 : WIN);   // (the strip's windows: 20 s, ABBA x2 - see strip())
  async function segment(cond, apply, undo) {
    let ok = true;
    let screenMs = null;
    try { if (apply) { const r = await apply(); if (typeof r === 'number') screenMs = r; } } catch (e) { ok = false; console.warn('absweep: ' + cond, e); }
    await wait(SETTLE);
    ev('start', cond, { ok, screenMs, view: [innerWidth, innerHeight, devicePixelRatio], gfx: gget() });
    await wait(winOf(cond));
    ev('end', cond);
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
  const meshesOf = root => { const a = []; if (root && root.traverse) root.traverse(o => { if (o.isMesh || o.isPoints || o.isLine || o.isSprite) a.push(o); }); return a; };

  async function garage() {
    say('waiting for the garage and the world behind it - hands off the mouse');
    for (;;) { const L = W.FLYDIY_LAB, p = P(); if (p && p.garage && p.garage() && p.garage().room && L && L.gfS && (L.gfS.done || !L.gf)) break; await wait(1); }
    await wait(10);
    const g = P().garage();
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

  async function aa() {
    await flying();
    const p = P(), ap = p.ap(), f = ap && ap.route && ap.route.from, Wd = p.world();
    if (!f) { say('no runway known - sweep not run'); ev('done', 'no runway'); return; }
    const len = f.len || 800, ux = Math.cos(f.hdg), uz = Math.sin(f.hdg), thx = f.x - ux * len / 2, thz = f.z - uz * len / 2, yaw = Math.atan2(ux, -uz), H = (x, z) => Wd.terrainH(x, z);
    await p.place({ at: [thx, H(thx, thz) + 2, thz], zeroV: true }); await wait(6);
    for (const [nm, x, y, z, pi] of [['stand', thx - ux * 12, H(thx, thz) + 3, thz - uz * 12, -0.12], ['runway', thx, H(thx, thz) + 2, thz, -0.02]]) {
      await at(x, y, z, yaw, pi);
      const T = [['aa 8x', ...rowPair('aa', 'msaa')], ['aa 4x', ...rowPair('aa', 'msaa4')], ['aa 4x 2', ...rowPair('aa', 'msaa4')], ['aa 8x 2', ...rowPair('aa', 'msaa')],
        ['aa 8x 3', ...rowPair('aa', 'msaa')], ['aa 4x 3', ...rowPair('aa', 'msaa4')], ['aa 4x 4', ...rowPair('aa', 'msaa4')], ['aa 8x 4', ...rowPair('aa', 'msaa')]];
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
    // MIR-LOW (the user 14 Dec: a low-res reflection, blurred, distorted - water.js's lab dials, set live on W.WATER.mirror and re-captured
    // at once): the capture at a quarter / an eighth of the screen a side, blurred 2 / 3 of its texels, the ripples' push doubled
    const labPair = (frac, blur, dist) => { let was = null; const M = () => (W.WATER && W.WATER.mirror) || null;
      return [() => { const m = M(); if (!m) return; was = { res: m.res, blur: m.blur, perturb: m.perturb }; m.res = frac / (m.guard || 1); m.blur = blur; m.perturb = was.perturb * dist; m.last = null; },
        () => { const m = M(); if (!m || !was) return; m.res = was.res; m.blur = was.blur; m.perturb = was.perturb; m.last = null; was = null; }]; };
    const T = [['base'], ['mirror off', ...rowPair('mirror', 'off')], ['mirror live', ...rowPair('mirror', 'live')], ['base 2'],
      ['mirror 1/4 blur 2', ...labPair(0.25, 2, 1)], ['mirror 1/8 blur 3', ...labPair(0.125, 3, 1)], ['mirror 1/8 blur 3 dist 2', ...labPair(0.125, 3, 2)], ['base 3']];
    for (let i = 0; i < T.length; i++) { say((i + 1) + '/' + T.length + ' ' + T[i][0]); await segment('lake: ' + T[i][0], T[i][1], T[i][2]); }
  }

  const run = async () => {
    try { ev('begin', KIND); if (KIND === 'garage') await garage(); else if (KIND === 'strip') await strip(); else if (KIND === 'aa') await aa(); else await lake(); ev('done', KIND); say('sweep done - save the log (the log button) and send it'); }
    catch (e) { ev('done', 'error: ' + String(e && e.message || e).slice(0, 160)); say('stopped by an error: ' + (e && e.message)); }
  };
  if (document.readyState === 'complete') run(); else W.addEventListener('load', run);
})();
