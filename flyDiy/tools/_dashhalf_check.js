#!/usr/bin/env node
// _dashhalf_check.js - GATE DASHHALF: ?dash=half (A0 31 Dec, Perf's dose test on the 1060: its 3 GB at the limit). _cage_panel.js
// DASH: on the Laptop, Retro and Potato presets the gauge faces' texture is the atlas drawn down to half (2048x1024: 10.7 MiB
// with its mips, not 42.7 - the tracker's 11.2 / 44.7 MB) at each upload; every other preset, and no switch, the atlas itself, as before. The atlas is
// painted at its size (the painters' slots and the posts' irradiance are its pixels); the UVs are fractions of it.
//
// The block is LIFTED from the source and run in a sandbox (a canvas stand-in that records its draws):
//   1  the switch: half on retro / potato / laptop with ?dash=half - a 2048x1024 canvas, the atlas drawn into it whole at
//      each upload, 42.7 -> 10.7 MiB; the atlas itself on gamer / ultra / custom / current, without the switch, or with a
//      look-alike (?dash=halfx); the preset read at the first faces material, not at the file's load
//   2  the wiring: the faces' texture is made from atlasShown() after a draw-down, and BOTH repaints (a new signature, the
//      fonts landing) draw down before their upload
//
// Usage: node tools/_dashhalf_check.js [--selftest]      (prints GATE DASHHALF: PASS|FAIL)
//   --selftest: two mutants, each must turn its row red (a: retro left out, row 1; b: the fonts' repaint uploads without
//   the draw-down, row 2)
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const PANEL = fs.readFileSync(path.join(__dirname, '_cage_panel.js'), 'utf8');
const cut = (src, a, b, label) => {
  const i = src.indexOf(a), j = i < 0 ? -1 : src.indexOf(b, i + a.length);
  if (i < 0 || j < 0) throw new Error('DASHHALF: the block "' + label + '" is not in its source');
  return src.slice(i, j);
};
const SRC = { dash: cut(PANEL, '// DASH (A0 31 Dec', '\nfunction facesMaterial() {', '_cage_panel.js DASH'), panel: PANEL };

const rows = [];
const row = (n, ok, label, extra) => { rows.push({ n, ok: !!ok, label: label + (extra ? ' - ' + extra : '') }); return ok; };

function run(src) {
  rows.length = 0;
  { const cases = [['?dash=half', 'retro', true], ['?dash=half', 'potato', true], ['?a=1&dash=half', 'laptop', true], ['?dash=half', 'gamer', false],
                   ['?dash=half', 'ultra', false], ['?dash=half', 'custom', false], ['?dash=half', 'current', false], ['', 'retro', false], ['?dash=halfx', 'retro', false]];
    const bad = [];
    for (const [q, pr, on] of cases) {
      const draws = [];
      const canvas = () => ({ width: 0, height: 0, getContext: () => ({ clearRect() {}, drawImage: (...a) => draws.push(a), imageSmoothingEnabled: false, imageSmoothingQuality: 'low' }) });
      const W = { console, Math, location: { search: q }, document: { createElement: canvas } }; W.window = W;
      vm.createContext(W);
      const r = vm.runInContext(`(function () {
        let atlasCv = { width: 4096, height: 2048, tag: 'atlas' };
        const atlas = () => atlasCv;
        ${src.dash}
        window.GFX = { get: () => ({ preset: ${JSON.stringify(pr)} }) };   // (the settings land after this file: read late)
        const shown = atlasShown(); atlasDown(); atlasDown();
        return { w: shown.width, h: shown.height, atlas: shown === atlasCv, on: window.CAGE_PANEL_DASH.on, mb: window.CAGE_PANEL_DASH.mb };
      })()`, W, { filename: '_cage_panel.js (DASH)' });
      const ok = on ? (r.on && !r.atlas && r.w === 2048 && r.h === 1024 && draws.length === 2 && draws[0][0] && draws[0][0].tag === 'atlas' && draws[0][1] === 0 && draws[0][2] === 0
                       && draws[0][3] === 2048 && draws[0][4] === 1024 && r.mb && r.mb[0] === 42.7 && r.mb[1] === 10.7)
                    : (!r.on && r.atlas && r.w === 4096 && draws.length === 0);
      if (!ok) bad.push((q || '(none)') + ' ' + pr + ' -> ' + JSON.stringify(r) + ' draws ' + draws.length);
    }
    row(1, !bad.length, 'the switch: half (2048x1024, 10.7 MiB not 42.7) on retro / potato / laptop with ?dash=half, the atlas otherwise', bad.join('; ')); }
  { const ups = (src.panel.match(/if \(atlasTex\) \{ atlasDown\(\); atlasTex\.needsUpdate = true; \}/g) || []).length;
    const bare = (src.panel.match(/atlasTex\.needsUpdate = true/g) || []).length;
    const fm = cut(src.panel, 'function facesMaterial() {', 'new THREE.CanvasTexture(cv);', 'facesMaterial');
    row(2, ups === 2 && bare === 2 && /const cv = atlasShown\(\);\s+atlasDown\(\);\s+atlasTex = $/.test(fm),
        'the wiring: the faces\' texture from atlasShown() after a draw-down; both repaints draw down before their upload', 'uploads with the draw-down ' + ups + '/' + bare); }
  return rows.slice();
}

const out = run(SRC);
for (const r of out) console.log((r.ok ? '  ok  ' : '  FAIL') + ' ' + r.n + '  ' + r.label);
let pass = out.length === 2 && out.every(r => r.ok);
if (process.argv.includes('--selftest')) {
  const fonts = 'PG().paintAtlas(g3, LAST.faces, LAST.units, LAST.facts);\n      if (atlasTex) { atlasDown(); atlasTex.needsUpdate = true; }';
  const mut = [
    ['a', 1, Object.assign({}, SRC, { dash: SRC.dash.replace("['retro', 'potato', 'laptop']", "['potato', 'laptop']") })],
    ['b', 2, Object.assign({}, SRC, { panel: SRC.panel.replace(fonts, 'PG().paintAtlas(g3, LAST.faces, LAST.units, LAST.facts);\n      if (atlasTex) atlasTex.needsUpdate = true;') })],
  ];
  for (const [k, n, s] of mut) {
    const changed = s.dash !== SRC.dash || s.panel !== SRC.panel;
    let red = false;
    try { const r = run(s); red = r.some(x => x.n === n && !x.ok); } catch (e) { red = false; }
    console.log('  selftest ' + k + ': ' + (changed && red ? 'caught by row ' + n : 'NOT caught (row ' + n + ')'));
    if (!(changed && red)) pass = false;
  }
}
console.log('GATE DASHHALF: ' + (pass ? 'PASS' : 'FAIL'));
process.exit(pass ? 0 : 1);
