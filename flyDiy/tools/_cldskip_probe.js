#!/usr/bin/env node
// _cldskip_probe.js - a PROBE (test branch only, never in a ready): CLOUD-SKIP draws the same picture as no skip.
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
//   node tools/_cldskip_probe.js [--q gfx=retro&cloud=0.5] [--size 640x360] [--settle 4] [--hist 24] [--cap 1500]
'use strict';
const path = require('path');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : d; };
const P = require(path.join(__dirname, 'page_rig.js'));
const Q = opt('q', 'gfx=retro&cloud=0.5'), SIZE = opt('size', '640x360'), SETTLE = +opt('settle', 4), HIST = +opt('hist', 24), CAP = +opt('cap', 1500);
// the page's half: one frame's pixels after FLYDIY_AA.render, kept by name; diff(a, b) in the page (no PNG round trip)
const HOOK = `(() => {
  if (window.__CSK) return 'ok (again)';
  const AA = window.FLYDIY_AA, R = window.FLYDIY_RENDERER, gl = R.getContext(), orig = AA.__cskOrig || AA.render; AA.__cskOrig = orig;
  let want = null; const keep = {};
  let last = null;
  AA.render = function () { last = { self: this, args: Array.prototype.slice.call(arguments) }; const r = orig.apply(this, arguments);
    if (want) { const d = want; want = null; const c = R.domElement, px = new Uint8Array(c.width * c.height * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, px); d({ px, w: c.width, h: c.height }); }
    return r; };
  window.__CSK = {
    // STILL: the last frame's render call made again, back to back in ONE task (no game frame between): off (warm: the reprojection's
    // last matrix becomes this one), off, ON, off, ON, off - nothing but CLOUDS.S.skip changes between them
    still: () => { if (!last) return { err: 'no frame seen' }; const c = R.domElement, S = window.CLOUDS.S, s0 = S.skip, out = [];
      const one = sk => { S.skip = sk; orig.apply(last.self, last.args); gl.bindFramebuffer(gl.FRAMEBUFFER, null); const px = new Uint8Array(c.width * c.height * 4); gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, px); return px; };
      const cmp = (A, B) => { let n = 0, mx = 0; for (let i = 0; i < A.length; i += 4) { const d = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])); if (d) { n++; if (d > mx) mx = d; } } return { pixels: n, max: mx }; };
      try { one(0); const f = [0, 1, 0, 1, 0].map(one); let lit = 0; for (let i = 0; i < f[0].length; i += 4) if (f[0][i] + f[0][i + 1] + f[0][i + 2] > 0) lit++;
        return { w: c.width, h: c.height, lit, offOff: cmp(f[0], f[2]), offOn: cmp(f[0], f[1]), onOn: cmp(f[1], f[3]), onOff: cmp(f[3], f[4]) }; }
      finally { S.skip = s0; } },
    cap: name => new Promise((res, rej) => { want = f => { keep[name] = f; res({ w: f.w, h: f.h }); }; setTimeout(() => rej(new Error('no frame in 20 s')), 20000); }),
    diff: (a, b) => { const A = keep[a], B = keep[b]; if (!A || !B) return { err: 'missing ' + a + ' / ' + b };
      let n = 0, mx = 0, s = 0; const N = A.px.length / 4;
      for (let i = 0; i < A.px.length; i += 4) { const d = Math.max(Math.abs(A.px[i] - B.px[i]), Math.abs(A.px[i + 1] - B.px[i + 1]), Math.abs(A.px[i + 2] - B.px[i + 2])); if (d) { n++; s += d; if (d > mx) mx = d; } }
      return { pixels: n, share: +(n / N).toFixed(5), max: mx, mean: n ? +(s / n).toFixed(2) : 0 }; } };
  return 'hooked';
})()`;
(async () => {
  const rig = await P.start({ needGpu: false, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'].concat(process.getuid && process.getuid() === 0 ? ['--no-sandbox'] : []), q: Q, cap: CAP, size: SIZE, name: 'cldskip' });
  let verdict = 'DIFFERENT';
  try {
    await rig.fly(); await rig.pause();
    console.log('  gl: ' + JSON.stringify(rig.gpu));
    console.log('  hook: ' + await rig.ev(HOOK));
    const st = await rig.J("(() => { const C = window.CLOUDS; return C ? { active: !!C.active, skip: C.S.skip, temporal: C.S.temporal, mode: C.S.mode, driftK: C.S.driftK, cover: (window.FLIGHT_PROBE && FLIGHT_PROBE.world && FLIGHT_PROBE.world().day || {}).cloudCover } : null; })()");
    console.log('  clouds: ' + JSON.stringify(st));
    if (!st || st.skip === undefined) throw new Error('this build has no CLOUDS.S.skip (CLOUD-SKIP)');
    await rig.ev('(CLOUDS.S.driftK = 0, CLOUDS.S.shimmer = 0, 1)');
    const run = async (tag, temporal, settle) => {
      await rig.ev('(CLOUDS.S.temporal = ' + temporal + ', 1)'); const seq = [['off1', 0], ['off2', 0], ['on1', 1], ['on2', 1], ['off3', 0]];
      for (const [nm, v] of seq) { await rig.ev('(CLOUDS.S.skip = ' + v + ', 1)'); await rig.frames(settle); await rig.ev("__CSK.cap('" + tag + nm + "')"); }
      const D = {}; for (const [a, b] of [['off1', 'off2'], ['off2', 'on1'], ['on1', 'on2'], ['on2', 'off3']]) D[a + '-' + b] = await rig.J("__CSK.diff('" + tag + a + "', '" + tag + b + "')");
      console.log('  ' + tag + ' (temporal ' + temporal + ', ' + settle + ' frames each): ' + JSON.stringify(D)); return D; };
    // THE PROOF: the same frame drawn again in one task, skip off / on / off (no history: temporal 0; three different frames of the game)
    await rig.ev('(CLOUDS.S.temporal = 0, 1)'); const SL = [];
    for (let t = 0; t < 3; t++) { await rig.frames(SETTLE); const r = await rig.J('__CSK.still()'); SL.push(r); console.log('  still ' + t + ': ' + JSON.stringify(r)); }
    const stillHeld = SL.every(r => r && !r.err && r.offOff.pixels === 0), stillSame = stillHeld && SL.every(r => r.offOn.pixels === 0 && r.onOff.pixels === 0 && r.onOn.pixels === 0);
    console.log('  STILL held: ' + stillHeld + ' | off vs on equal, byte for byte: ' + stillSame + ' (lit pixels ' + SL.map(r => r && r.lit).join(', ') + ')');
    const A = await run('A_', 0, SETTLE), B = await run('B_', 1, HIST);
    const held = A['off1-off2'].pixels === 0 && A['on1-on2'].pixels === 0;
    const sameA = A['off2-on1'].pixels === 0 && A['on2-off3'].pixels === 0;
    const base = Math.max(B['off1-off2'].mean, B['on1-on2'].mean), sameB = B['off2-on1'].mean <= base * 1.25 + 0.5 && B['on2-off3'].mean <= base * 1.25 + 0.5;
    console.log('  A held still: ' + held + ' | A off vs on equal: ' + sameA + ' | B off vs on within the jitter (base mean ' + base + '): ' + sameB);
    if (!held) console.log('  NOTE: the scene did not hold still with no history (something else moves): A cannot prove equality, B decides');
    console.log('  (A / B: run-order information only, the verdict is STILL)');
    verdict = !stillHeld ? 'UNHELD' : stillSame ? 'SAME' : 'DIFFERENT';
    const s2 = await rig.J("(() => ({ skip: CLOUDS.S.skip, errs: (CLOUDS.stats && CLOUDS.stats.depthCopyErr) || 0 }))()");
    console.log('  after: ' + JSON.stringify(s2) + ', page errors: ' + JSON.stringify(rig.errors.slice(-5)));
  } catch (e) { console.log('  ERROR ' + (e && e.stack || e)); verdict = 'ERROR'; }
  await rig.close();
  console.log('PROBE CLDSKIP: ' + verdict);
  process.exit(verdict === 'SAME' ? 0 : 1);
})();
