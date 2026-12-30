#!/usr/bin/env node
// impfill_probe.js - PROBE, not a gate (World-rocks, 30 Dec 2026, A0: a new tester on the live release f24c47152ea4 saw the far trees
// drawn as FILLED RECTANGLES - brown or yellow-green quads, the leaves too coarse, one quad a whole tree with its background filled).
// Which fault gives exactly that picture? Each CASE boots the live game on SwiftShader (zero samples: no alpha-to-coverage, as on a
// player's AA 'off' / a target that got no samples) with ONE fault injected before the load by an init script (a WebGL wrapper - the
// game's code untouched), then grabs the same views and lists the bake's own verdicts ('impostor sheet L..' flight-log events).
//   control  nothing injected
//   cut0     the draw's cut read as 0 (A0's suspect a: IMPA.tbl's cut lost) - '_iCut = 0.0'
//   soft0    the LOOK-1 soft edge at zero samples: the raw mip coverage under alphaTest 0.01, as when FLYDIY_AA's target says >= 4
//            samples but the frame gets none (uISoft follows target.samples, render_world.js ~10341) - A0's step 1 of WS-850, the
//            fault made on purpose; on the WS-850 AA-REAL branch the report adds FLYDIY_AA.report() (asked and real samples) per case
//   nomip    the arrays' generateMipmap skipped (A0's suspect b, levels never filled)
//   coarse   the arrays sampled 3 levels too coarse (A0's suspect b, a wrong level: TEXTURE_MIN_LOD 3 after each generateMipmap)
//   alpha1   the bake's transparent-black clear written with alpha 1 (the sheet's background opaque: the read-back's cover ~100 %)
//   row0cut  (WS-850 ROW-GUARD) the TABLE row's cut read as 0 in the vertex shader - with the guard's floor it must look like control
//   rowbig   (WS-850 ROW-GUARD) the table row's size read 50 x - the guard must hide those far trees (the near 3D trees stay)
// node flyDiy/tools/perf/impfill_probe.js <outDir> [--cases control,cut0,...] [--q gfx=potato] [--size 960x540] [--cap 1200]
// Writes <outDir>/<case>_<view>.png and <outDir>/report.json; prints one line per case. Needs Chrome (page_rig.js).
'use strict';
const fs = require('fs'), path = require('path');
const out = process.argv[2] && !/^--/.test(process.argv[2]) ? process.argv[2] : 'impfill_out';
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] != null ? argv[i + 1] : d; };
fs.mkdirSync(out, { recursive: true });

const HITS = 'window.__IF = window.__IF || { hits: {} }; const hit = k => { window.__IF.hits[k] = (window.__IF.hits[k] || 0) + 1; };';
const repl = pairs => '(() => { ' + HITS + ' const P = ' + JSON.stringify(pairs) + ';' +
  ' for (const C of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) { if (!C) continue; const f = C.prototype.shaderSource;' +
  '  C.prototype.shaderSource = function (sh, src) { for (const [a, b] of P) if (typeof src === "string" && src.indexOf(a) >= 0) { src = src.split(a).join(b); hit(a.slice(0, 32)); } return f.call(this, sh, src); }; } })();';
const CASES = {
  control: '(() => { ' + HITS + ' })();',
  cut0: repl([['_iCut = _bk ? max(uICut, uBarkCut) : uICut;', '_iCut = 0.0;']]),
  soft0: repl([['uISoft * smoothstep(1.0, 2.5, _tp)', 'smoothstep(1.0, 2.5, _tp)']]),
  nomip: '(() => { ' + HITS + ' const C = window.WebGL2RenderingContext; if (!C) return; const f = C.prototype.generateMipmap;' +
    ' C.prototype.generateMipmap = function (t) { if (t === this.TEXTURE_2D_ARRAY) { hit("skip"); return; } return f.call(this, t); }; })();',
  coarse: '(() => { ' + HITS + ' const C = window.WebGL2RenderingContext; if (!C) return; const f = C.prototype.generateMipmap;' +
    ' C.prototype.generateMipmap = function (t) { const r = f.call(this, t); if (t === this.TEXTURE_2D_ARRAY) { this.texParameterf(t, this.TEXTURE_MIN_LOD, 3.0); hit("minlod3"); } return r; }; })();',
  row0cut: repl([['uCy = impP0.x; uDiam = impP0.y;', 'impP0.w = 0.0; uCy = impP0.x; uDiam = impP0.y;']]),
  rowbig: repl([['uCy = impP0.x; uDiam = impP0.y;', 'impP0.y *= 50.0; uCy = impP0.x; uDiam = impP0.y;']]),
  alpha1: '(() => { ' + HITS + ' for (const C of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) { if (!C) continue; const f = C.prototype.clearColor;' +
    ' C.prototype.clearColor = function (r, g, b, a) { if (r === 0 && g === 0 && b === 0 && a === 0) { hit("a1"); a = 1; } return f.call(this, r, g, b, a); }; } })();',
};
// the views, from the aircraft's CG: [name, dx, dy, dz, yaw, pitch] - four quarter turns at a man's height and at 40 m
const VIEWS = [];
for (let i = 0; i < 4; i++) { VIEWS.push(['g' + i, 0, 2.5, 0, i * Math.PI / 2, 0.03]); VIEWS.push(['h' + i, 0, 40, 0, i * Math.PI / 2, -0.22]); }
const SHEETS = "(() => { const R = window.FLIGHT_REC; const ev = R && R.events ? R.events(4000) : []; return ev.map(e => { try { return typeof e === 'string' ? e : JSON.stringify(e); } catch (x) { return String(e); } }).filter(t => /impostor/.test(t)).map(t => t.slice(0, 300)); })()";

(async () => {
  const P = require(path.join(__dirname, '..', 'page_rig.js'));
  const want = String(opt('cases', Object.keys(CASES).join(','))).split(',').filter(Boolean);
  const report = { q: opt('q', 'gfx=potato'), cases: {} };
  for (const k of want) {
    if (!CASES[k]) { console.log('no case ' + k); continue; }
    const T0 = Date.now(), R = report.cases[k] = { shots: [], sheets: [], hits: null, errors: [] };
    let rig = null;
    try {
      rig = await P.start({ needGpu: false, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'], q: report.q, cap: +opt('cap', 1200), size: opt('size', '960x540'),
        name: 'impfill-' + k, init: CASES[k], log: t => console.log('  .    [' + k + '] ' + String(t).slice(0, 200)) });
      R.gpu = rig.gpu;
      await rig.fly();
      // the bake's verdicts: wait for the atlas to settle (the roll-out's bakes), at most 4 min
      for (let i = 0; i < 48; i++) { const s = await rig.J(SHEETS); if (s.some(t => /atlas settled/.test(t))) break; await rig.frames(10); }
      await rig.pause();
      for (const [name, dx, dy, dz, yaw, pitch] of VIEWS) {
        try { await rig.eyeNear(dx, dy, dz, yaw, pitch); const png = await rig.grab({ settle: 20, craft: false });
          const f = path.join(out, k + '_' + name + '.png'); fs.writeFileSync(f, png); R.shots.push({ name, file: path.basename(f), info: png.info });
        } catch (e) { R.errors.push(name + ': ' + String(e && e.message || e).slice(0, 200)); if (e && e.stop) break; }
      }
      R.sheets = await rig.J(SHEETS);
      R.hits = await rig.J('(window.__IF && window.__IF.hits) || null');
      R.aa = await rig.J('(window.FLYDIY_AA && window.FLYDIY_AA.report) ? window.FLYDIY_AA.report() : null');
      R.pageErrors = rig.errors.slice(0, 20);
    } catch (e) {
      R.errors.push('run: ' + String(e && e.stack || e).slice(0, 400));
    } finally { try { if (rig) await rig.close(); } catch (e) {} }
    R.s = Math.round((Date.now() - T0) / 1000);
    const judged = R.sheets.filter(t => /impostor sheet L/.test(t));
    const cov = judged.map(t => { const m = /cover ([0-9.]+) %/.exec(t); return m ? +m[1] : null; }).filter(v => v != null);
    console.log('CASE ' + k + ': ' + R.shots.length + ' shots, ' + judged.length + ' sheets judged (cover ' + (cov.length ? Math.min(...cov).toFixed(1) + '..' + Math.max(...cov).toFixed(1) + ' %' : '-') +
      '), verdicts ' + JSON.stringify(judged.reduce((m, t) => { const v = / (GOOD|EMPTY|BLACK|UNJUDGED) /.exec(t); const kk = v ? v[1] : '?'; m[kk] = (m[kk] || 0) + 1; return m; }, {})) +
      ', injected ' + JSON.stringify(R.hits) + ', aa ' + JSON.stringify(R.aa && { tier: R.aa.tier, samples: R.aa.samples, real: R.aa.real }) + ', ' + R.errors.length + ' errors, ' + R.s + ' s');
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 1));
  }
  console.log('PROBE IMPFILL: DONE');
})().catch(e => { console.log('PROBE IMPFILL threw: ' + (e && e.stack || e)); process.exit(1); });
