// Mechanism check: does three (the game's vendored build) scale setViewport/setScissor by the pixel ratio when a render target is bound?
const { chromium } = require('playwright');
const fs = require('fs');
const THREE_SRC = fs.readFileSync(require('path').resolve(__dirname, '../../../vendor/three.min.js'), 'utf8');
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const pr of [1, 1.1, 1.25, 4/3, 1.5, 1.75]) {
    const p = await b.newPage({ viewport: { width: 400, height: 300 } });
    await p.setContent('<canvas id=c width=400 height=300></canvas>');
    await p.addScriptTag({ content: THREE_SRC });
    const r = await p.evaluate((pr) => {
      const R = new THREE.WebGLRenderer({ canvas: document.getElementById('c') });
      R.setPixelRatio(pr);
      const G = 8, TS = 32, N = G * TS;
      const rt = new THREE.WebGLRenderTarget(N, N, { generateMipmaps: false });
      const sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      sc.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
      // the bake's own sequence (render_world.js drawAll): target bound, then setViewport/setScissor per tile in sheet texels
      R.setRenderTarget(rt); R.autoClear = false; R.setClearColor(0x000000, 0); R.clear(true, true, false); R.setScissorTest(true);
      for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
        mat.color.setRGB((i + 1) / 8, (j + 1) / 8, 0); mat.needsUpdate = false;
        { const k = 1 / R.getPixelRatio(); R.setViewport(i * TS * k, j * TS * k, TS * k, TS * k); R.setScissor(i * TS * k, j * TS * k, TS * k, TS * k); } R.render(sc, cam);
      }
      R.setScissorTest(false);
      const px = new Uint8Array(N * N * 4); R.readRenderTargetPixels(rt, 0, 0, N, N, px);
      // for each intended cell, which tile's colour is at its centre, and how much of the cell holds its own tile
      let right = 0, empty = 0; const sample = [];
      for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
        let own = 0, none = 0, n = 0;
        for (let y = j * TS; y < (j + 1) * TS; y += 2) for (let x = i * TS; x < (i + 1) * TS; x += 2) {
          const k = 4 * (y * N + x), ti = Math.round(px[k] / 255 * 8) - 1, tj = Math.round(px[k + 1] / 255 * 8) - 1; n++;
          if (px[k + 3] === 0) none++; else if (ti === i && tj === j) own++;
        }
        if (own / n > 0.99) right++; if (none / n > 0.99) empty++;
        if (j === 0) sample.push(+(own / n).toFixed(2));
      }
      return { pr, cellsWhollyRight: right, cellsEmpty: empty, of: G * G, row0OwnShare: sample };
    }, pr);
    console.log(JSON.stringify(r));
    await p.close();
  }
  await b.close();
})();
