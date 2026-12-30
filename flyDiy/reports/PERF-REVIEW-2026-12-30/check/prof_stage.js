// Review-only probe: at the stand, take a scene census and a V8 CPU profile of N frames. Changes nothing in the repo.
'use strict';
const fs = require('fs');
const path = require('path');
module.exports = async (page, { frames, log }) => {
  const OUT = process.env.PROF_OUT || __dirname;
  const N = +(process.env.PROF_FRAMES || 30);
  const census = async tag => {
    const c = await page.evaluate(() => new Promise(res => {
      const P = window.FLIGHT_PROBE, r = window.FLYDIY_RENDERER, sc = P && P.scene ? P.scene() : null;
      const out = { objs: 0, visObjs: 0, meshes: 0, visMeshes: 0, inst: 0, instCount: 0, lights: 0, mats: 0, autoUpd: 0, noCull: 0, onBefore: 0, castShadow: 0, skinned: 0, byTop: {} };
      const mats = new Set();
      if (sc) {
        const walk = (o, vis, top) => {
          out.objs++; const v = vis && o.visible; if (v) out.visObjs++;
          if (o.matrixAutoUpdate) out.autoUpd++;
          if (o.isLight) out.lights++;
          if (o.isMesh || o.isPoints || o.isLine || o.isSprite) {
            out.meshes++; if (v) { out.visMeshes++; out.byTop[top] = (out.byTop[top] || 0) + 1; }
            if (o.isInstancedMesh) { out.inst++; out.instCount += o.count | 0; }
            if (o.frustumCulled === false) out.noCull++;
            if (o.castShadow) out.castShadow++;
            if (o.isSkinnedMesh) out.skinned++;
            if (o.onBeforeRender && o.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender) out.onBefore++;
            const m = o.material; if (Array.isArray(m)) m.forEach(x => mats.add(x)); else if (m) mats.add(m);
          }
          for (const ch of o.children) walk(ch, v, top);
        };
        for (const ch of sc.children) walk(ch, true, (ch.name || ch.type || '?').slice(0, 40));
      }
      out.mats = mats.size; out.top = sc ? sc.children.length : 0;
      const top = Object.entries(out.byTop).sort((a, b) => b[1] - a[1]).slice(0, 25); out.byTop = top;
      if (!r) return res(out);
      r.info.autoReset = false; r.info.reset();
      requestAnimationFrame(() => requestAnimationFrame(() => {
        out.calls = r.info.render.calls; out.tris = r.info.render.triangles; out.programs = (r.info.programs || []).length;
        out.textures = r.info.memory.textures; out.geometries = r.info.memory.geometries; r.info.autoReset = true;
        try { out.pace = window.FLYDIY_PACE.state(); } catch (e) {}
        try { out.gfx = JSON.parse(localStorage.getItem('flydiy.gfx') || 'null'); } catch (e) {}
        try { out.simw = !!(window.FLYDIY_SIMW && window.FLYDIY_SIMW.live && window.FLYDIY_SIMW.live()); } catch (e) {}
        res(out);
      }));
    }));
    log('CENSUS ' + tag + ' ' + JSON.stringify(c)); return c;
  };
  const R = {};
  R.stand = await census('stand');

  // the impostor sheets, read back the way tools/imp_audit.js does: per-tile coverage + a small contact sheet of the first few
  try {
    R.sheets = await page.evaluate(() => {
      const out = []; if (!(window.WORLD && WORLD.treeAtlases)) return out;
      let k = 0;
      for (const a of WORLD.treeAtlases()) {
        if (!a.read) continue; const N = a.N, G = 8, T = N / G; const px = new Uint8Array(N * N * 4); a.read(px);
        const tiles = [];
        for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { let n = 0, c = 0;
          for (let y = 0; y < T; y += 2) for (let x = 0; x < T; x += 2) { c++; if (px[((j * T + y) * N + (i * T + x)) * 4 + 3] >= 100) n++; }
          tiles.push(+(n / c).toFixed(2)); }
        // edge touch: share of covered texels on each tile's 1-texel border (a whole tree in its gutter touches no border)
        let edge = 0, edgeN = 0;
        for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) for (let q = 0; q < T; q++) {
          for (const [x, y] of [[i * T + q, j * T], [i * T + q, j * T + T - 1], [i * T, j * T + q], [i * T + T - 1, j * T + q]]) { edgeN++; if (px[(y * N + x) * 4 + 3] >= 100) edge++; } }
        const rec = { key: a.key || (a.tag && a.tag.key) || null, series: a.series || null, layer: a.layer, N, check: a.check || null, edgeShare: +(edge / edgeN).toFixed(3), tiles };
        if (k < 3) { const S = 512, cv = document.createElement('canvas'); cv.width = S; cv.height = S; const g = cv.getContext('2d'), im = g.createImageData(S, S), f = N / S;
          for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const s = ((N - 1 - Math.floor(y * f)) * N + Math.floor(x * f)) * 4, d = (y * S + x) * 4, al = px[s + 3] / 255;
            im.data[d] = px[s] * al + 128 * (1 - al); im.data[d + 1] = px[s + 1] * al + 128 * (1 - al); im.data[d + 2] = px[s + 2] * al + 128 * (1 - al); im.data[d + 3] = 255; }
          g.putImageData(im, 0, 0); for (let i = 1; i < G; i++) { g.fillStyle = 'rgba(255,0,0,0.6)'; g.fillRect(i * S / G, 0, 1, S); g.fillRect(0, i * S / G, S, 1); }
          rec.jpg = cv.toDataURL('image/jpeg', 0.8).split(',')[1]; k++; }
        out.push(rec);
      }
      return out;
    });
    R.sheets.forEach((s, i) => { if (s.jpg) { fs.writeFileSync(path.join(OUT, 'sheet' + i + '.jpg'), Buffer.from(s.jpg, 'base64')); delete s.jpg; } });
    R.dpr = await page.evaluate(() => ({ dpr: window.devicePixelRatio, pr: window.FLYDIY_RENDERER.getPixelRatio() }));
    log('SHEETS ' + R.sheets.length + ' dpr ' + JSON.stringify(R.dpr) + ' edge ' + JSON.stringify(R.sheets.slice(0, 8).map(s => [s.key, s.series, s.edgeShare, s.check && s.check.cover])));
  } catch (e) { log('SHEETS failed ' + e.message); }
  fs.writeFileSync(path.join(OUT, 'census.json'), JSON.stringify(R, null, 1));
  // count renderer.render calls per frame (how many times three walks a scene)
  await page.evaluate(() => {
    const r = window.FLYDIY_RENDERER; if (!r || r.__revWrapped) return; r.__revWrapped = true;
    const o = r.render.bind(r); window.__rev = { n: 0, by: {} };
    r.render = function (s, c) { window.__rev.n++; const t = r.getRenderTarget(); const k = (s && (s.name || s.type) || '?') + '>' + (t ? (t.texture && t.texture.name || (t.width + 'x' + t.height)) : 'canvas'); window.__rev.by[k] = (window.__rev.by[k] || 0) + 1; return o(s, c); };
  });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 250 });
  const f0 = await page.evaluate(() => { window.__rev.n = 0; window.__rev.by = {}; return window.__softFrames || 0; });
  const t0 = Date.now();
  await cdp.send('Profiler.start');
  await frames(N);
  const { profile } = await cdp.send('Profiler.stop');
  const f1 = await page.evaluate(() => window.__softFrames || 0);
  R.prof = { frames: f1 - f0, wallMs: Date.now() - t0, renders: await page.evaluate(() => window.__rev) };
  fs.writeFileSync(path.join(OUT, 'stand.cpuprofile'), JSON.stringify(profile));
  log('PROFILE ' + JSON.stringify(R.prof));
  fs.writeFileSync(path.join(OUT, 'census.json'), JSON.stringify(R, null, 1));
  return Object.assign({ skipMain: true }, R);
};
