#!/usr/bin/env node
// border.js - WS-894 seed measure (W3, 30 Dec; not a gate yet). THE TREE SHEETS BAKED AT A DISPLAY SCALING: is any tree across a cell border?
// The measure is PERF-REVIEW-2026-12-30/SUGGESTED-FIXES.md's (commit 2890fd4314), unchanged: per sheet (N x N, 8 x 8 cells of T = N/8),
// the share of the cells' 1-texel border texels whose alpha >= 100; a sheet is RIGHT at <= 0.02 (the review: 0.000-0.004 right, up to 0.275 wrong).
// The page: tools/page_rig.js as GATE TREESHEETS starts it (needGpu false, soft (SwiftShader), q gfx=potato, boot 900), with
// o.metrics.deviceScaleFactor = --dsf, args ['--no-sandbox'] (this container runs Chrome as root); flying; settled as TREESHEETS settles (every made sheet judged, the far trees' count steady 5 times).
// The sheets as the audit reads them: WORLD.treeAtlases(), each a.read(px) (the albedo/coverage sheet).
//   node border.js --root <repo root of the tree to test> --dsf 1.5 [--size 960x540] [--q gfx=potato] [--cap 3000]
// Prints one row a sheet and:  BORDER <dsf>: PASS|FAIL (n of m sheets over 0.02)  |  BORDER <dsf>: NO VERDICT (why)
// NO VERDICT when no sheet was read or the renderer's pixel ratio is not min(dsf, 1.75) (the run would not test what it says).
'use strict';
const path = require('path');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] != null ? argv[i + 1] : d; };
const ROOT = path.resolve(opt('root', '.')), DSF = +opt('dsf', 1), LIMIT = 0.02, SIZE = opt('size', '960x540');
const [W, H] = SIZE.split('x').map(Number);
const t0 = Date.now(), at = () => '[' + Math.round((Date.now() - t0) / 1000) + ' s]';
// the scene's instanced count, from the top of the aircraft's tree as GATE TREESHEETS's CARDS finds the scene (FLIGHT_PROBE has no scene() in this build)
const CARDS = "(() => { let top = FLIGHT_PROBE.craft(); while (top.parent) top = top.parent; let n = 0; top.traverse(o => { if (o.isInstancedMesh) n += o.count | 0; }); return n; })()";
(async () => {
  const P = require(path.join(ROOT, 'flyDiy', 'tools', 'page_rig.js'));
  let rig; let verdict = 'NO VERDICT (the page never got that far)';
  try {
    rig = await P.start({ needGpu: false, soft: true, q: opt('q', 'gfx=potato'), cap: +opt('cap', 3000), boot: 900, size: SIZE, name: 'ws894-dsf' + DSF,
      metrics: { width: W, height: H, deviceScaleFactor: DSF, mobile: false }, args: ['--no-sandbox'], log: t => console.log('  .    ' + String(t).slice(0, 200)) });
    await rig.fly();
    console.log('  flying ' + at());
    let last = -1, same = 0, i = 0;
    for (; i < 300 && same < 5; i++) { await rig.frames(3);
      const s = await rig.J("(() => { const a = WORLD.treeAtlases().filter(a => a && a.layer >= 0); return { n: a.length, judged: a.length > 0 && a.every(x => x.check) }; })()");
      const c = await rig.J(CARDS); if (c === last && c > 0 && s.judged) same++; else same = 0; last = c; }
    console.log('  settled after ' + i + ' polls (' + last + ' instanced) ' + at());
    const R = await rig.J(`(() => {
      const out = { dpr: window.devicePixelRatio, pr: window.FLYDIY_RENDERER ? window.FLYDIY_RENDERER.getPixelRatio() : null, sheets: [] };
      for (const a of WORLD.treeAtlases()) {
        if (!a || !a.read || !a.N) continue; const N = a.N, G = 8, T = N / G, px = new Uint8Array(N * N * 4); a.read(px);
        let edge = 0, n = 0;
        for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) for (let q = 0; q < T; q++)
          for (const [x, y] of [[i * T + q, j * T], [i * T + q, j * T + T - 1], [i * T, j * T + q], [i * T + T - 1, j * T + q]]) { n++; if (px[(y * N + x) * 4 + 3] >= 100) edge++; }
        let cov = 0; for (let k = 3; k < px.length; k += 16) if (px[k] >= 100) cov++;
        out.sheets.push({ key: a.key || (a.tag && a.tag.key) || null, series: a.series == null ? null : a.series, layer: a.layer, N, edge, n, share: edge / n, cover: cov / (px.length / 16), check: a.check ? (a.check.cover != null ? a.check.cover : true) : null });
      }
      return out; })()`);
    const want = Math.min(DSF, 1.75);
    console.log('  page: devicePixelRatio ' + R.dpr + ', renderer pixel ratio ' + R.pr + ' (wanted ' + want + '), ' + R.sheets.length + ' sheets read ' + at());
    let over = 0;
    R.sheets.forEach((s, k) => { const bad = s.share > LIMIT; if (bad) over++;
      console.log('  ' + (bad ? 'FAIL ' : 'ok   ') + 'sheet ' + String(k + 1).padStart(2) + '  ' + String(s.key) + ' / ' + String(s.series) + ' (layer ' + s.layer + ', N ' + s.N + '): border ' + s.share.toFixed(4) + ' (' + s.edge + ' of ' + s.n + ' border texels covered), coverage ' + s.cover.toFixed(3) + ' [limit ' + LIMIT + ']'); });
    const mx = R.sheets.reduce((m, s) => Math.max(m, s.share), 0);
    if (!R.sheets.length) verdict = 'NO VERDICT (no sheet read)';
    else if (R.pr !== want) verdict = 'NO VERDICT (the renderer pixel ratio is ' + R.pr + ', not ' + want + ': the scaling did not reach the game)';
    else verdict = (over ? 'FAIL' : 'PASS') + ' (' + over + ' of ' + R.sheets.length + ' sheets over ' + LIMIT + '; the largest border share ' + mx.toFixed(4) + ')';
    const exc = rig.errors.filter(t => /^EXC /.test(t)); console.log('  page exceptions: ' + (exc.length ? exc.length + ', first ' + exc[0].slice(0, 240) : 'none'));
  } catch (e) { verdict = 'NO VERDICT (the run threw: ' + String(e && e.message || e).slice(0, 300) + ')'; }
  finally { try { if (rig) await rig.close(); } catch (e) {} }
  console.log('BORDER dsf ' + DSF + ': ' + verdict + ' ' + at());
  process.exit(/^PASS/.test(verdict) ? 0 : /^FAIL/.test(verdict) ? 1 : 2);
})();
