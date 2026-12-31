#!/usr/bin/env node
// measure.js - GFREE-1 read (Garage·phone, 31 Dec; A0: the ready's three numbers). A READ, not a gate.
// Usage: node measure.js <flyDiy dir> <out dir> [cases]      (cases: base,both - default both of them; a GPU token is the runner's)
// Each case on ?gfx=retro, the real GPU: boot -> the garage settles 8 s ->
//   1  DASH: the atlas draw-down (4096x2048 -> 2048x1024, imageSmoothingQuality high) + the half texture's upload with mips,
//      against the full atlas's upload - 5 reps each, synced by a 1-pixel readPixels (the upload is then really done)
//   2  GF_N (5) round trips: fly (page_rig: the game's own roll-out) -> 5 s -> back by #bHangar2 (the player's own door): the
//      'rollin' trip's ms (FLYDIY_TRIPS, its last step = first light) and to its done frame; the median of the N
//   3  the first trip only: FLYDIY_GFREE (the MB freed, by item; three's texture count before/after), a cockpit still (the
//      tapes at the case's atlas), and the room's first picture back + one a second later (A0: nothing may arrive after it)
'use strict';
const fs = require('fs'), path = require('path');
const FLY = path.resolve(process.argv[2] || '.'), OUT = path.resolve(process.argv[3] || 'out');
const CASES = { base: 'gfx=retro&audio=0', both: 'gfx=retro&audio=0&gfree=1&dash=half', gfree: 'gfx=retro&audio=0&gfree=1', dash: 'gfx=retro&audio=0&dash=half' };
const pick = (process.argv[4] || 'base,both').split(',');
fs.mkdirSync(OUT, { recursive: true });
const t00 = Date.now(), log = s => console.error('[+' + Math.round((Date.now() - t00) / 1000) + 's] ' + s);
const sleep = ms => new Promise(r => setTimeout(r, ms));

const DASH_MS = `(() => {
  const R = window.FLYDIY_RENDERER, P = window.CAGE_PANEL, cv = P && P.atlas && P.atlas();
  if (!R || !cv) return { error: 'no renderer / atlas' };
  const gl = R.getContext(), px = new Uint8Array(4), sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const half = document.createElement('canvas'); half.width = cv.width >> 1; half.height = cv.height >> 1;
  const g = half.getContext('2d'), up = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; R.initTexture(t); sync(); return t; };
  const runs = { down: [], halfUp: [], fullUp: [] };
  sync();
  for (let i = 0; i < 5; i++) {
    let t0 = performance.now();
    g.clearRect(0, 0, half.width, half.height); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(cv, 0, 0, half.width, half.height);
    g.getImageData(0, 0, 1, 1);   // (the 2D canvas's own work flushed)
    runs.down.push(performance.now() - t0);
    t0 = performance.now(); const a = up(half); runs.halfUp.push(performance.now() - t0); a.dispose();
    t0 = performance.now(); const b = up(cv); runs.fullUp.push(performance.now() - t0); b.dispose();
  }
  const med = a => { const s = a.slice().sort((x, y) => x - y); return +s[s.length >> 1].toFixed(2); };
  return { atlas: [cv.width, cv.height], dash: window.CAGE_PANEL_DASH || null, downMs: med(runs.down), halfUpMs: med(runs.halfUp), fullUpMs: med(runs.fullUp),
           halfTotalMs: +(med(runs.down) + med(runs.halfUp)).toFixed(2), runs: Object.fromEntries(Object.entries(runs).map(([k, v]) => [k, v.map(x => +x.toFixed(2))])) };
})()`;
const TEX = `(() => { try { const m = window.FLYDIY_RENDERER.info.memory; return { textures: m.textures, geometries: m.geometries }; } catch (e) { return null; } })()`;

const BACK = `(async () => {
  const t0 = performance.now(), R = window.FLYDIY_RENDERER, f0 = R.info.render.frame, n0 = (window.FLYDIY_TRIPS || []).length;
  document.getElementById('bHangar2').click();
  let trip = null;
  for (let i = 0; i < 900; i++) {
    await new Promise(r => requestAnimationFrame(r));
    const T = window.FLYDIY_TRIPS || []; trip = T.slice(n0).reverse().find(t => t.kind === 'rollin') || trip;
    if (trip && trip.done) break;
  }
  return JSON.stringify({ tripMs: trip ? trip.ms : null, steps: trip ? trip.steps.map(s => [s.id, s.ms != null ? s.ms : null]) : null,
    doneMs: Math.round(performance.now() - t0), frames: R.info.render.frame - f0 });
})()`;
const LATER = `(() => { const G = window.FLYDIY_GFREE || null; return { gfree: G && { back: G.back, backMs: G.backMs, away: G.away },
  env: window.GARAGE_ROOMS && GARAGE_ROOMS.env ? GARAGE_ROOMS.env() : null }; })()`;
async function shot(rig, file) {
  try { const png = await rig.grab(); fs.writeFileSync(path.join(OUT, file), png); return png.info || true; }
  catch (e) {   // (the garage: the AA path may not grab there - the page's own screenshot of the canvas)
    try { const r = await rig.cmd('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(OUT, file), Buffer.from(r.result.data, 'base64')); return { cdp: true }; }
    catch (e2) { return { error: String(e).slice(0, 200) + ' / ' + String(e2).slice(0, 200) }; } }
}
const med = a => { const s = a.filter(x => x != null).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : null; };
async function one(name) {
  const rig = await require(path.join(FLY, 'tools', 'page_rig.js')).start({ cap: +(process.env.GF_CAP || 1500), q: CASES[name], size: '1600x900', needGpu: true, boot: 300, name: 'gfree-' + name });
  const res = { name, q: CASES[name], gpu: rig.gpu, loops: [] };
  try {
    await sleep(8000);
    res.preset = await rig.J(`(window.GFX && GFX.get ? GFX.get().preset : null)`);
    res.dashMs = await rig.J(DASH_MS);
    res.texGarage = await rig.J(TEX);
    log(name + ' preset ' + res.preset + ' dash ' + JSON.stringify(res.dashMs && { down: res.dashMs.downMs, halfUp: res.dashMs.halfUpMs, fullUp: res.dashMs.fullUpMs }));
    const N = +(process.env.GF_N || 5);
    for (let k = 0; k < N; k++) {
      const L = {}; const tFly = Date.now();
      await rig.fly();
      L.flyS = Math.round((Date.now() - tFly) / 100) / 10;
      await sleep(5000);
      if (k === 0) {
        res.gfree = await rig.J(`(window.FLYDIY_GFREE || null)`);
        res.texFlight = await rig.J(TEX);
        log(name + ' gfree ' + JSON.stringify(res.gfree && { mb: res.gfree.mb, items: res.gfree.items, ms: res.gfree.ms, tex: [res.gfree.texBefore, res.gfree.texAfter] }));
        try { await rig.ev(`(FLIGHT_PROBE.camMode('cockpit'), true)`); await rig.frames(90); await sleep(1500); res.cabin = await shot(rig, 'cabin_' + name + '.png'); await rig.ev(`(FLIGHT_PROBE.camMode('chase'), true)`); }
        catch (e) { res.cabinError = String(e).slice(0, 300); }
      }
      L.back = JSON.parse(await rig.ev(BACK, 120000));
      if (k === 0) { L.first = await shot(rig, 'back_' + name + '_first.png'); await sleep(1000); L.second = await shot(rig, 'back_' + name + '_1s.png'); }
      await sleep(3000);
      Object.assign(L, await rig.J(LATER));
      res.loops.push(L);
      log(name + ' loop ' + (k + 1) + ' fly ' + L.flyS + ' s, back trip ' + L.back.tripMs + ' ms (done ' + L.back.doneMs + ')');
    }
    res.backTripMedian = med(res.loops.map(l => l.back && l.back.tripMs));
    res.backDoneMedian = med(res.loops.map(l => l.back && l.back.doneMs));
    res.texBack = await rig.J(TEX);
    res.errors = (rig.errors || []).slice(0, 12);
  } catch (e) { res.error = String(e && e.stack || e).slice(0, 600); log(name + ' ERROR ' + e); try { res.why = await rig.why(); } catch (e2) {} }
  finally { await rig.close().catch(() => {}); }
  return res;
}
(async () => {
  const out = { at: new Date().toISOString(), fly: FLY, cases: [] };
  for (const n of pick) { out.cases.push(await one(n)); fs.writeFileSync(path.join(OUT, 'gfree.json'), JSON.stringify(out, null, 1)); }
  log('wrote ' + path.join(OUT, 'gfree.json'));
})();
