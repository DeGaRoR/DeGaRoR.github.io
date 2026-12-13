#!/usr/bin/env node
// roadpix.js - THE ROADS' PIXEL TEST (runway-fast-3, A0 12 Dec): under 'auto', do the far roads on fewer rows past
// ROADLOD.auto (450 m) x the view's factor change any pixel? One headed GPU boot (page_rig, as map reds' farlod.js).
// At HOME and at a town (the densest square kilometre of road chunks at least 3 km from HOME), from the ground (2.5 m),
// 300 m and 1 km up, four headings each: A-B-A-B pictures, A = the roads full (ROADLOD.auto huge), B = the distance under
// test, then the roads hidden - a ROAD pixel is one hiding the roads changes; it DIFFERS when A and B differ by more than
// 3 (and 6, 12) levels BOTH times while A agrees with itself (<= 2). If 450 m differs, the distance steps up (--steps) at
// that view until it does not. Then the frame's cost: full roads against the chosen distance at the HOME stand and over the
// town at 300 m, FLIGHT_REC's dt/work/gpu medians, A-B-A-B.
//   node roadpix.js --repo <built tree> --out <dir> [--cap 900] [--size 5120x1440] [--steps 450,600,800,1000,1400,2000]
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const SOFT = argv.includes('--soft'), NV = +opt('views', 0);   // the smoke: software GPU, headless (the cloud only - no SwiftShader on the box)
const REPO = path.resolve(opt('repo')), OUT = path.resolve(opt('out')), CAP = +opt('cap', 900), T0 = Date.now(), left = () => CAP - (Date.now() - T0) / 1000 - 30;
const STEPS = opt('steps', '450,600,800,1000,1400').split(',').map(Number);
const log = s => console.log(new Date().toTimeString().slice(0, 8) + ' ' + s), sleep = ms => new Promise(r => setTimeout(r, ms));
fs.mkdirSync(OUT, { recursive: true });
if (process.env.RP_SURVEY === '1') { log('RUN 3c MASK (A0 13 Dec, set before the data): the road mask is a roads-only ID render from the same camera - the road meshes drawn in one flat colour (magenta, then green; unlit, no fog, no tone map; their own depth and polygon offsets), every other layer drawn as usual so occlusion holds; a road pixel = magenta vs green differ > 60 levels, at full OR at the step (the union). No horizon cut. The clouds are frozen in every picture (the drift day held, no history, no jitter); the ms run with them live. The 16 px border and the both-pairs rule stay.'); log('RUN 3c (A0 13 Dec, its own run, not stitched to run 3 or 3b). THE RULE, set before the data (A0): it is the test\'s original design, "a road pixel differing by more than 3 levels in BOTH A-B pairs" = not clean. A difference in one pair only is flicker; its count is logged beside the other ("either"), but it does not fail a view. The stricter "either" reading of run 3 was World\'s, not the design, so this is not a swap after the fact. Clean at 450 m x k on all 24 views (both pairs) = the follow-up auto = 450 may go to Assist, with the table and the ms (dt/work/gpu medians at the HOME stand and over the town). Any view not clean: report it and stop there; the default stays FULL.'); }
const res = { when: new Date().toISOString(), repo: REPO, sha: cp.execFileSync('git', ['-C', REPO, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(), pix: [], cost: [], steps: STEPS };
const save = () => fs.writeFileSync(path.join(OUT, 'roadpix.json'), JSON.stringify(res, null, 1));
const q = (a, p) => { const s = a.filter(v => v != null && isFinite(v)).sort((x, y) => x - y); return s.length ? +s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(2) : null; };
// the page's half: the roads' distance set and composed, a frame's pixels kept, the pictures compared inside the roads' pixels
const PAGE = `(() => { if (window.__RP) return 1; const R = FLYDIY_RENDERER, gl = R.getContext(), AA = FLYDIY_AA, r0 = AA.render, K = {}; let want = null;
  AA.render = function () { const r = r0.apply(this, arguments); if (want) { const f = want; want = null; const w = R.domElement.width, h = R.domElement.height, px = new Uint8Array(w * h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); f({ px, w, h }); } return r; };
  const raf = () => new Promise(r => requestAnimationFrame(r)), RL = () => PAVEMENT.ROADLOD, roads = () => { const o = []; let sc = FLIGHT_PROBE.craft(); while (sc.parent) sc = sc.parent; sc.traverse(m => { if (m.isMesh && m.name === 'road:merged') o.push(m); }); return o; };
  let WU = null, lastT = -1e9, CU = null, CS = null, dayF = null;
  const F = window.__RP = { K, raf, roads,
    freeze: on => { if (on && !WU) { WU = WORLD.worldUpdate; WORLD.worldUpdate = function () {}; } else if (!on && WU) { WORLD.worldUpdate = WU; WU = null; }
      if (typeof CLOUDS !== 'undefined') { if (on && !CU) { CU = CLOUDS.update; CS = { temporal: CLOUDS.S.temporal, jitter: CLOUDS.S.jitter }; dayF = null; CLOUDS.update = function (day, cam, w) { if (!dayF && day) dayF = Object.assign({}, day); return CU.call(this, dayF || day, cam, w); }; CLOUDS.S.temporal = 0; CLOUDS.S.jitter = 0; }
        else if (!on && CU) { CLOUDS.update = CU; CU = null; CLOUDS.S.temporal = CS.temporal; CLOUDS.S.jitter = CS.jitter; } } return !!WU; },
    // the roads in one flat ID colour (unlit, no fog, no tone map; the road's own depth and offsets), everything else as drawn: occlusion kept
    idOn: col => { F.idOff(); const L = []; for (const m of roads()) { const o = m.material, b = new THREE.MeshBasicMaterial({ color: col, fog: false, toneMapped: false }); for (const k of ['polygonOffset', 'polygonOffsetFactor', 'polygonOffsetUnits', 'side', 'depthTest', 'depthWrite']) if (o && k in o) b[k] = o[k]; m.material = b; L.push([m, o, b]); } F._id = L; return L.length; },
    idOff: () => { for (const [m, o, b] of (F._id || [])) { m.material = o; b.dispose(); } F._id = null; },
    // frozen: the roads composed by a direct call (the tick's own 250 ms throttle waited out), at d x the view's factor as 'auto' does
    put: async d => { RL().auto = d; while (performance.now() - lastT < 300) await raf(); const c = FLIGHT_PROBE.camera().getWorldPosition(new THREE.Vector3());
      const D = d * ((FLYDIY_STRIPLOD && FLYDIY_STRIPLOD.k) || 1); PAVEMENT.roadLodTick(c, true, D); lastT = performance.now(); for (let i = 0; i < 12; i++) await raf();
      // A0 13 Dec (1): the state the picture reads is the live tick's - the shipped roadLodTick composed it; every chunk near/far as
      // the rule says from this eye at this distance, the index drawn the composed one, ROADLOD.dist the distance asked
      let n = 0, bad = 0, off = 0; for (const L of RL().set) { if (!L.on || L.g.index !== L.attr || L.g.drawRange.count !== L.w) off++;
        for (const ch of L.ch) { n++; if (ch.n !== (Math.hypot(c.x - ch.x, c.y - ch.y, c.z - ch.z) - ch.r < D)) bad++; } }
      const st = F.state(); st.lod = { D: +D.toFixed(1), n, bad, off, distOk: Math.abs(RL().dist - D) < 1, near: [...RL().set].reduce((a, L) => a + L.ch.filter(x => x.n).length, 0) }; return st; },
    state: () => ({ mode: GFX.get().pavlod, auto: RL().auto, near: RL().near, dist: RL().dist, k: FLYDIY_STRIPLOD ? FLYDIY_STRIPLOD.k : null, tris: [...RL().set].reduce((a, L) => a + (L.on ? L.w : L.full.length) / 3, 0), full: [...RL().set].reduce((a, L) => a + L.full.length / 3, 0), composed: RL().composed, meshes: roads().length, sets: RL().set.size, err: RL().err || null }),
    // the roads at d metres (x the view's factor, as 'auto' does): RL.auto = d, then frames until the compose ran (its 250 ms throttle)
    dist: async d => { RL().auto = d; const c = RL().composed; const t = performance.now(); while (performance.now() - t < 1500) { await raf(); if (RL().composed > c && Math.abs(RL().dist - d * (FLYDIY_STRIPLOD.k || 1)) < 1) break; } for (let i = 0; i < 4; i++) await raf(); return F.state(); },
    town: (hx, hz) => { const C = new Map(); for (const L of RL().set) for (const c of L.ch) { if (Math.hypot(c.x - hx, c.z - hz) < 3000) continue; const k = Math.floor(c.x / 1000) + ',' + Math.floor(c.z / 1000); C.set(k, (C.get(k) || 0) + 1); }
      let best = null; for (const [k, n] of C) if (!best || n > best[1]) best = [k, n]; if (!best) return null; const [i, j] = best[0].split(',').map(Number); return { x: i * 1000 + 500, z: j * 1000 + 500, chunks: best[1] }; },
    keep: async n => { for (let i = 0; i < 10; i++) await raf(); K[n] = await new Promise((r, j) => { want = r; setTimeout(() => j(new Error('no frame in 8 s')), 8000); }); return [K[n].w, K[n].h]; },
    show: on => { for (const m of roads()) m.visible = on; },
    diff: () => { const { w, h } = K.f1, a = K.f1.px, b = K.c1.px, c = K.f2.px, d = K.c2.px, mf = K.mf.px, gf = K.gf.px, mc = K.mc.px, gc = K.gc.px, D = (p, q, i) => Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2]));
      const o = { ffAll: 0, w, h, road: 0, noise3: 0, e3: 0, d3: 0, d6: 0, d12: 0, max: 0, all3: 0, all6: 0, box: [w, h, 0, 0] };
      const BR = 16; for (let i = 0, n = w * h; i < n; i++) { { const X = i % w, Y = (i / w) | 0; if (X < BR || Y < BR || X >= w - BR || Y >= h - BR) continue; }   /* run 3 (A0 13 Dec): a 16 px frame border ignored - run 2 stopped on a 2 x 10 px strip at the top edge, the same at every distance */ const j = i * 4, ff = D(a, c, j); if (ff > 3) o.ffAll++; const x = Math.min(D(a, b, j), D(c, d, j)), s = D(mf, gf, j) > 60 || D(mc, gc, j) > 60;
        if (ff <= 2 && x > 3) { o.all3++; if (x > 6) o.all6++; }
        if (s) { o.road++; if (ff > 3) o.noise3++; if (ff <= 2) { if (Math.max(D(a, b, j), D(c, d, j)) > 3) o.e3++; if (x > 3) { o.d3++; const X = i % w, Y = (i / w) | 0, B = o.box; if (X < B[0]) B[0] = X; if (Y < B[1]) B[1] = Y; if (X > B[2]) B[2] = X; if (Y > B[3]) B[3] = Y; } if (x > 6) o.d6++; if (x > 12) o.d12++; if (x > o.max) o.max = x; } } } return o; },
    crop: async (n, B) => { const k = K[n], x0 = Math.max(0, B[0] - 30), y0 = Math.max(0, B[1] - 30), x1 = Math.min(k.w, B[2] + 30, x0 + 1600), y1 = Math.min(k.h, B[3] + 30, y0 + 900), W = x1 - x0, H = y1 - y0, c = new OffscreenCanvas(W, H), g = c.getContext('2d'), I = g.createImageData(W, H);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const s = ((y1 - 1 - y) * k.w + x0 + x) * 4, t = (y * W + x) * 4; I.data[t] = k.px[s]; I.data[t + 1] = k.px[s + 1]; I.data[t + 2] = k.px[s + 2]; I.data[t + 3] = 255; } g.putImageData(I, 0, 0);
      const u = new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); } }; return 1; })()`;
const BIG = 1e6;
(async () => {
  // (rpsmoke 13 Dec, WORKER-3: 'Chrome never opened its debugging port') the cloud worker runs as root in a container: Chrome
  // needs --no-sandbox there, and CHROME may name Playwright's folder rather than the binary. No change on the box (Windows).
  const pwChrome = d => { try { if (!fs.statSync(d).isDirectory()) return d; } catch (e) { return null; }
    const c = [path.join(d, 'chrome-linux', 'chrome'), path.join(d, 'chrome-linux64', 'chrome')].concat(fs.readdirSync(d).filter(n => /^chromium/.test(n)).sort().reverse()
      .map(n => path.join(d, n, 'chrome-linux', 'chrome'))); return c.find(p => fs.existsSync(p)) || null; };
  if (process.env.CHROME) { const c = pwChrome(process.env.CHROME); if (c) process.env.CHROME = c; }
  else if (fs.existsSync('/opt/pw-browsers')) { const c = pwChrome('/opt/pw-browsers'); if (c) process.env.CHROME = c; }
  const CLOUD_ARGS = process.getuid && process.getuid() === 0 ? ['--no-sandbox', '--disable-dev-shm-usage'] : [];
  log('chrome ' + (process.env.CHROME || '(page_rig default)') + (CLOUD_ARGS.length ? ' ' + CLOUD_ARGS.join(' ') : ''));
  const rig = await require(path.join(REPO, 'flyDiy/tools/page_rig.js')).start({ args: CLOUD_ARGS, size: opt('size', '5120x1440'), cap: CAP, headed: !SOFT, needGpu: !SOFT, soft: SOFT, repo: REPO, name: 'roadpix', q: 'gfx=gamer',
    seed: { 'flydiy.wip': fs.readFileSync(path.join(REPO, 'flyDiy/builds/cessna172r_2026-11-08.json'), 'utf8') } });
  let bad = 0;
  try {
    await rig.fly({ coverMs: 360000 }); res.worldS = (Date.now() - T0) / 1000; await rig.pause(); await rig.ev(PAGE);
    await rig.ev("(() => { try { DAY_CLOCK.preset('afternoon'); DAY_CLOCK.rate(0); } catch (e) {} return 1; })()");
    res.st = await rig.J(`({ gfx: GFX.get().pavlod, canvas: [FLYDIY_RENDERER.domElement.width, FLYDIY_RENDERER.domElement.height], fov: FLIGHT_PROBE.camera().fov, rl: __RP.state() })`);
    log('IN THE WORLD ' + res.worldS.toFixed(0) + ' s, pavlod ' + res.st.gfx + ', canvas ' + res.st.canvas + ', fov ' + res.st.fov + ', roads ' + JSON.stringify(res.st.rl)); save();
    if (res.st.gfx !== 'auto' || !res.st.rl.sets) throw Object.assign(new Error('not auto, or no road under ROADLOD (' + res.st.gfx + ', ' + res.st.rl.sets + ' sets)'), { stop: 1 });
    const H = await rig.J(`(() => { const a = FLIGHT_PROBE.world().aerodromes.find(a => a.id === 'HOME'); return { x: a.x, z: a.z, hdg: a.hdg }; })()`);
    const T = await rig.J(`__RP.town(${H.x}, ${H.z})`); res.sites = { HOME: H, town: T }; log('HOME ' + JSON.stringify(H) + ', the town ' + JSON.stringify(T)); save();
    const ground = async (x, z) => rig.J(`(() => { const W = FLIGHT_PROBE.world(), w = W.waterH ? W.waterH(${x}, ${z}) : NaN, t = W.terrainH(${x}, ${z}); return w > t ? w : t; })()`);
    const shot = async (d) => rig.J(`(async () => { const F = __RP, o = {}; const A = async () => { await F.put(${BIG}); }, B = async () => { o.s = await F.put(${d}); };
      F.freeze(true); try { await A(); await F.keep('f1'); await B(); await F.keep('c1'); await A(); await F.keep('f2'); await B(); await F.keep('c2'); await A(); try { F.idOn(0xff00ff); await F.keep('mf'); F.idOn(0x00ff00); await F.keep('gf'); F.idOff(); await B(); F.idOn(0xff00ff); await F.keep('mc'); F.idOn(0x00ff00); await F.keep('gc'); } finally { F.idOff(); } await A(); await F.raf(); o.d = F.diff(); } finally { F.freeze(false); } return o; })()`);
    const VIEWS = [];
    for (const [site, P] of [['HOME', H], ['town', T]]) { if (!P) { log('no ' + site); bad++; continue; }
      for (const h of [2.5, 300, 1000]) for (const yaw of [0, Math.PI / 2, Math.PI, 3 * Math.PI / 2]) VIEWS.push({ site, x: P.x, z: P.z, h, yaw: yaw + (P.hdg || 0), pitch: h < 10 ? -0.03 : h < 500 ? -0.3 : -0.45 }); }
    if (NV > 0) VIEWS.splice(NV); if (SOFT) log('SMOKE (software GPU, ' + VIEWS.length + ' views, no ms): its pixel counts do not count toward the verdict');
    let at = null, chosen = STEPS[0];
    for (const v of VIEWS) { if (left() < 60) { log('no time for ' + v.site + ' ' + v.h + ' m'); bad++; break; }
      try {
        if (at !== v.site) { await rig.place(v.x, v.z, 3); await sleep(3000); at = v.site; }
        const g = await ground(v.x, v.z); await rig.eye(v.x, g + v.h, v.z, v.yaw, v.pitch); await rig.settleLoad({ maxMs: 15000 }); await rig.frames(30);
        const E = await rig.J(`(() => { const c = FLIGHT_PROBE.camera(), p = c.getWorldPosition(new THREE.Vector3()), d = c.getWorldDirection(new THREE.Vector3()); return { x: p.x, y: p.y, z: p.z, yaw: Math.atan2(d.x, -d.z) }; })()`);
        const dy = Math.abs(((E.yaw - v.yaw) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI), dp = Math.hypot(E.x - v.x, E.y - g - v.h, E.z - v.z);
        v.eyeSeen = E; if (!(dp < 2 && dy < 0.03)) { log('  EYE WRONG at ' + v.site + ' ' + v.h + ' m: asked ' + [v.x, g + v.h, v.z, v.yaw].map(n => n.toFixed(2)) + ', seen ' + [E.x, E.y, E.z, E.yaw].map(n => n.toFixed(2)) + ' - point skipped'); bad++; continue; }
        let pick = null;
        const SURVEY = process.env.RP_SURVEY === '1'; for (const d of (SURVEY ? [450] : STEPS.filter(s => s >= chosen))) { if (left() < 30) break;
          const r = await shot(d); if (SOFT) { log('  SMOKE diff ' + JSON.stringify(r.d)); for (const n of ['f1', 'mf', 'gf', 'mc']) fs.writeFileSync(path.join(OUT, ['smoke', v.site, v.h, v.yaw.toFixed(2), n].join('_') + '.png'), Buffer.from(await rig.ev(`__RP.crop('${n}', [30, 30, ${r.d.w - 31}, ${r.d.h - 31}])`), 'base64')); } const row = { site: v.site, h: v.h, yaw: +v.yaw.toFixed(3), d, state: r.s, diff: r.d }; res.pix.push(row); save();
          log((r.s.lod && (r.s.lod.bad || r.s.lod.off || !r.s.lod.distOk) ? 'LOD STATE WRONG ' + JSON.stringify(r.s.lod) + ' | ' : '') + 'PIX ' + v.site + ' eye ' + v.h + ' m yaw ' + v.yaw.toFixed(2) + ', roads at ' + d + ' m (x k ' + (r.s.k || 1).toFixed(2) + ' = ' + Math.round(r.s.dist) + ' m): road ' + r.d.road + ' px, differ >3 both ' + r.d.d3 + ' (either ' + r.d.e3 + ')' + ', >6 ' + r.d.d6 + ', >12 ' + r.d.d12 + ', most ' + r.d.max + ' | own noise ' + r.d.noise3 + ' | whole picture >3 ' + r.d.all3 + ', >6 ' + r.d.all6 + ' | tris ' + r.s.tris + ' of ' + r.s.full + ' | lod: ' + r.s.lod.near + ' of ' + r.s.lod.n + ' chunks full at ' + r.s.lod.D + ' m, ' + r.s.lod.bad + ' off the rule, ' + r.s.lod.off + ' sets not composed, dist ' + (r.s.lod.distOk ? 'ok' : 'WRONG'));
          if (r.s.lod.bad || r.s.lod.off || !r.s.lod.distOk) { bad++; log('  the picture read a LOD state the live tick would not set: the point does not count'); continue; }
          if (r.d.d6 > 0 && r.d.road > 0) for (const n of ['f1', 'c1']) fs.writeFileSync(path.join(OUT, ['pix', v.site, v.h, v.yaw.toFixed(2), d, n].join('_') + '.png'), Buffer.from(await rig.ev(`__RP.crop('${n}', ${JSON.stringify(r.d.box)})`), 'base64'));
          if (SURVEY) { if (pick == null && r.d.d3 === 0) pick = d; continue; } if (r.d.e3 === 0) { pick = d; break; } }   // CLEAN TWICE (A0 13 Dec): no road pixel differs in EITHER pair
        if (SURVEY) { if (pick !== 450) { log('  NOT CLEAN at 450 m x k (a road pixel differs > 3 in BOTH pairs) at ' + v.site + ' ' + v.h + ' m yaw ' + v.yaw.toFixed(2) + ': the run stops here, the default stays FULL (A0)'); res.stopped = v; save(); bad++; break; } log('  CLEAN at 450 m x k (both pairs 0; one-pair flicker logged above)'); continue; } if (pick == null) { log('  NO STEP CLEAN up to ' + STEPS[STEPS.length - 1] + ' m at this view: the ladder stops here (A0: past 1400 m, report)'); res.stopped = v; save(); bad++; break; }
        if (pick > chosen) { log('  THE DISTANCE RISES to ' + pick + ' m'); chosen = pick; }
      } catch (e) { bad++; log('FAILED ' + v.site + ' ' + v.h + ' ' + (e.message || e)); if (e.stop) break; }
    }
    if (res.stopped) { log(process.env.RP_SURVEY === '1' ? 'STOPPED: a view not clean at 450 m - no cost run' : 'STOPPED: the ladder passed 1400 m - no cost run'); res.chosen = null; save(); throw Object.assign(new Error(process.env.RP_SURVEY === '1' ? 'a view not clean at 450 m' : 'ladder past 1400 m'), { stop: 1, quiet: 1 }); }
    if (process.env.RP_SURVEY === '1') chosen = 450; res.chosen = chosen; log('CHOSEN ' + chosen + ' m'); save();
    // the frame's cost: full roads against the chosen distance, A-B-A-B, 8 s each, the eye still
    for (const [site, P, h] of (SOFT ? [] : [['HOME', H, 2.5], ['town', T, 300]])) { if (!P || left() < 60) continue;
      await rig.place(P.x, P.z, 3); await sleep(3000); const g = await ground(P.x, P.z); await rig.eye(P.x, g + h, P.z, P.hdg || 0, h < 10 ? -0.03 : -0.3); await rig.settleLoad({ maxMs: 15000 }); await rig.frames(60);
      { const E = await rig.J(`(() => { const c = FLIGHT_PROBE.camera(), p = c.getWorldPosition(new THREE.Vector3()); return [p.x, p.y, p.z]; })()`); if (Math.hypot(E[0] - P.x, E[1] - g - h, E[2] - P.z) > 2) { log('  EYE WRONG for the cost at ' + site + ': ' + E.map(n => n.toFixed(1))); bad++; continue; } }
      for (const [lab, d] of [['full', BIG], ['chosen', chosen], ['full', BIG], ['chosen', chosen]]) {
        const r = await rig.J(`(async () => { const s = await __RP.dist(${d}); for (let i = 0; i < 30; i++) await __RP.raf(); const R = FLIGHT_REC.rec, f0 = R.frame, t0 = performance.now(); while (performance.now() - t0 < 8000) await __RP.raf(); const f1 = R.frame, o = { s, cols: {} };
          for (const k of ['dt', 'work', 'render', 'gpu', 'tris']) { const c = R.COLS.indexOf(k); if (c < 0) continue; o.cols[k] = []; for (let f = f0; f < f1; f++) o.cols[k].push(R.val(f, c)); } return o; })()`);
        const row = { site, h, lab, d, tris: r.s.tris, med: Object.fromEntries(Object.entries(r.cols).map(([k, a]) => [k, q(a, 0.5)])) }; res.cost.push(row); save();
        log('COST ' + site + ' ' + h + ' m ' + lab + ' (' + d + '): roads ' + r.s.tris + ' tris | ' + Object.entries(row.med).map(([k, v]) => k + ' ' + v).join(' | ')); } }
    await rig.lossCheck();
  } finally { res.errors = rig.errors.slice(0, 40); save(); await rig.close(); }
  log('DONE: ' + res.pix.length + ' pictures, chosen ' + res.chosen + ' m, bad ' + bad + ', page errors ' + res.errors.length); process.exit(bad ? 1 : 0);
})().catch(e => { log('FAILED ' + (e.stack || e)); save(); process.exit(2); });
