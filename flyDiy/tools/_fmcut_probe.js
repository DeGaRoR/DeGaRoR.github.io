#!/usr/bin/env node
// _fmcut_probe.js - a PROBE (test branch only, never in a ready): FM-CUT (the forest mist's march under its ceiling) draws
// the same picture as no cut. Made from _cldskip_probe.js: the STILL verdict toggles CLOUDS.S.fmCut instead of S.skip, three
// ways: the day as it is; every band of the mist forced full (uMist[7] = 1, 1, 1, base 300 m, rho of a thick mist) so the
// pockets are there to cut round; and that forced mist seen from 1200 m higher (rays coming down through the ceiling).
//
// * World airfields, 25 Dec (A0, batch 2: look-neutral only). The clouds composites now discard at once where the block mask says no march
// texel round them holds alpha >= 0.002 (clouds.js cloudSkipMask). This boots the page on software GL (no GPU slot: a CPU token, or a cloud
// container), pauses the game, holds the clouds' drift (CLOUDS.S.driftK 0), and reads the canvas back after FLYDIY_AA.render with the skip
// off and on, in turn, at the same eye:
//   A  no history (CLOUDS.S.temporal 0, no shimmer): every frame of a held scene is the same, so skip off vs on must be EQUAL, byte for byte
//      (the baseline off vs off says the scene really held still);
//   B  the history on (the game's own path): frames differ by the jitter alone, so off vs on is judged against off vs off (no larger).
// Each comparison: the pixels that differ, the largest channel step, the mean step. Verdict line: PROBE CLDSKIP: SAME | DIFFERENT | UNHELD - from STILL: the last frame's render call made again in one task, skip off/on/off, byte for byte.
//
//   node tools/_fmcut_probe.js [--q gfx=retro] [--size 640x360] [--settle 4] [--hist 24] [--cap 1500]
'use strict';
const path = require('path');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : d; };
const P = require(path.join(__dirname, 'page_rig.js'));
const Q = opt('q', 'gfx=retro'), SIZE = opt('size', '640x360'), SETTLE = +opt('settle', 4), HIST = +opt('hist', 24), CAP = +opt('cap', 1500);
// the page's half: one frame's pixels after FLYDIY_AA.render, kept by name; diff(a, b) in the page (no PNG round trip)
const HOOK = `(() => {
  if (window.__FMC) return 'ok (again)';
  const AA = window.FLYDIY_AA, R = window.FLYDIY_RENDERER, gl = R.getContext(), orig = AA.__fmcOrig || AA.render; AA.__fmcOrig = orig;
  let want = null; const keep = {};
  let last = null;
  AA.render = function () { last = { self: this, args: Array.prototype.slice.call(arguments) }; const r = orig.apply(this, arguments);
    if (want) { const d = want; want = null; const c = R.domElement, px = new Uint8Array(c.width * c.height * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, px); d({ px, w: c.width, h: c.height }); }
    return r; };
  window.__FMC = {
    // STILL: the last frame's render call made again, back to back in ONE task (no game frame between): off (warm: the reprojection's
    // last matrix becomes this one), off, ON, off, ON, off - nothing but CLOUDS.S.skip changes between them
    still: (force, lift) => { if (!last) return { err: 'no frame seen' }; const c = R.domElement, S = window.CLOUDS.S, s0 = S.fmCut, out = [];
      const L = window.ATMO.apUniforms.uMist.value, keepL = Array.prototype.slice.call(L, 28, 36);
      const cam = last.args.find(a => a && a.isCamera), keepY = cam ? cam.position.y : 0;
      const prep = () => { if (force) { L[28] = 1; L[29] = 1; L[30] = 1; L[31] = 300; L[34] = Math.max(L[34], window.FMIST.rhoOf(0.9)); L[35] = 1; }
        if (lift && cam) { cam.position.y = keepY + lift; cam.updateMatrixWorld(true); } };
      const unprep = () => { for (let i = 0; i < 8; i++) L[28 + i] = keepL[i]; if (lift && cam) { cam.position.y = keepY; cam.updateMatrixWorld(true); } };
      const one = sk => { S.fmCut = sk; prep(); orig.apply(last.self, last.args); gl.bindFramebuffer(gl.FRAMEBUFFER, null); const px = new Uint8Array(c.width * c.height * 4); gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, px); return px; };
      const cmp = (A, B) => { let n = 0, mx = 0; for (let i = 0; i < A.length; i += 4) { const d = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])); if (d) { n++; if (d > mx) mx = d; } } return { pixels: n, max: mx }; };
      try { one(0); const f = [0, 1, 0, 1, 0].map(one); let lit = 0; for (let i = 0; i < f[0].length; i += 4) if (f[0][i] + f[0][i + 1] + f[0][i + 2] > 0) lit++;
        return { force: !!force, lift: lift || 0, eyeY: cam ? +keepY.toFixed(1) : null, ceil: window.FMIST.ceilY(cam.position.x, cam.position.z, L[44] + 50, force ? 1 : L[28], force ? 1 : L[29], force ? 1 : L[30], force ? 300 : L[31]), w: c.width, h: c.height, lit, offOff: cmp(f[0], f[2]), offOn: cmp(f[0], f[1]), onOn: cmp(f[1], f[3]), onOff: cmp(f[3], f[4]) }; }
      finally { S.fmCut = s0; unprep(); } },
    info: () => { const L = window.ATMO.apUniforms.uMist.value, C = window.CLOUDS; return { on: L[35], k: [L[28], L[29], L[30]], base: L[31], rho: L[34], reach: L[44], fmCut: C.S.fmCut }; },
    cap: name => new Promise((res, rej) => { want = f => { keep[name] = f; res({ w: f.w, h: f.h }); }; setTimeout(() => rej(new Error('no frame in 20 s')), 20000); }),
    diff: (a, b) => { const A = keep[a], B = keep[b]; if (!A || !B) return { err: 'missing ' + a + ' / ' + b };
      let n = 0, mx = 0, s = 0; const N = A.px.length / 4;
      for (let i = 0; i < A.px.length; i += 4) { const d = Math.max(Math.abs(A.px[i] - B.px[i]), Math.abs(A.px[i + 1] - B.px[i + 1]), Math.abs(A.px[i + 2] - B.px[i + 2])); if (d) { n++; s += d; if (d > mx) mx = d; } }
      return { pixels: n, share: +(n / N).toFixed(5), max: mx, mean: n ? +(s / n).toFixed(2) : 0 }; } };
  return 'hooked';
})()`;
(async () => {
  const rig = await P.start({ needGpu: false, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'].concat(process.getuid && process.getuid() === 0 ? ['--no-sandbox'] : []), q: Q, cap: CAP, size: SIZE, name: 'fmcut' });
  let verdict = 'DIFFERENT';
  try {
    await rig.fly(); await rig.pause();
    console.log('  gl: ' + JSON.stringify(rig.gpu));
    console.log('  hook: ' + await rig.ev(HOOK));
    const st = await rig.J("(() => { const C = window.CLOUDS; return C ? { active: !!C.active, fmCut: C.S.fmCut, temporal: C.S.temporal, mode: C.S.mode, fmA: !!(window.FMIST && FMIST.A), ceilY: !!(window.FMIST && FMIST.ceilY) } : null; })()");
    console.log('  clouds: ' + JSON.stringify(st) + ' | mist lanes: ' + JSON.stringify(await rig.J('__FMC.info()')));
    if (!st || st.fmCut === undefined || !st.ceilY) throw new Error('this build has no FM-CUT (CLOUDS.S.fmCut / FMIST.ceilY)');
    if (!st.fmA) throw new Error('the forest mist march is not on in this build (FMIST.A false): nothing to prove');
    await rig.ev('(CLOUDS.S.driftK = 0, CLOUDS.S.shimmer = 0, CLOUDS.S.temporal = 0, 1)'); const SL = [];
    for (const [force, lift] of [[0, 0], [1, 0], [1, 1200]]) for (let t = 0; t < 3; t++) { await rig.frames(SETTLE); const r = await rig.J('__FMC.still(' + force + ', ' + lift + ')'); SL.push(r); console.log('  still ' + (force ? 'forced' : 'day') + (lift ? ' +' + lift + ' m' : '') + ' ' + t + ': ' + JSON.stringify(r)); }
    const stillHeld = SL.every(r => r && !r.err && r.offOff.pixels === 0), stillSame = stillHeld && SL.every(r => r.offOn.pixels === 0 && r.onOff.pixels === 0 && r.onOn.pixels === 0);
    console.log('  STILL held: ' + stillHeld + ' | off vs on equal, byte for byte: ' + stillSame + ' (lit pixels ' + SL.map(r => r && r.lit).join(', ') + ')');
    verdict = !stillHeld ? 'UNHELD' : stillSame ? 'SAME' : 'DIFFERENT';
    console.log('  after: ' + JSON.stringify(await rig.J('__FMC.info()')) + ', page errors: ' + JSON.stringify(rig.errors.slice(-5)));
  } catch (e) { console.log('  ERROR ' + (e && e.stack || e)); verdict = 'ERROR'; }
  await rig.close();
  console.log('PROBE FMCUT: ' + verdict);
  process.exit(verdict === 'SAME' ? 0 : 1);
})();
