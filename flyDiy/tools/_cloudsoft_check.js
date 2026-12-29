#!/usr/bin/env node
// _cloudsoft_check.js - GATE CLOUDSOFT (WS-224, World, 6 Dec 2026): the world boots and flies at ZERO samples without one throw.
//
// Why: the clouds read the scene's depth through a COPY when the scene target has no MSAA (G1532: the AA 'off' tier, the laptop
// budget's MSAA cap 0, a software renderer). On 6 Dec * World · night sea saw that copy throw "Invalid value used as weak map key"
// EVERY FRAME on SwiftShader at ?gfx=gamer, from the first flying frames on: three's depth copy looks up the depth texture's link
// back to its target, which a swapped or disposed depth texture no longer has. No gate booted the page at zero samples, so it
// shipped. This one does, on software GL - it takes NO GPU slot (CPU token only).
//
//   STATIC (node, ~0 s)
//     1 clouds.js: the copy re-binds a target whose depth texture lost its link, a copy that still throws is caught (stats.depthCopyErr,
//       one warning) and draw() skips the clouds for that frame on a null depth (never the target's own depth: the feedback loop)
//     2 page_rig.js passes extra Chrome flags (start({ args })), so a software-GL boot is the shared harness, not a new one
//   THE PAGE (headless Chrome, --use-angle=swiftshader, the served index.html; SKIP without Chrome; one boot per CASE, under a CPU token)
//     the cases (* Perf Lead, 6 Dec - the three roads to zero samples): gamer, potato, retro (GFX.soft() at every rung with clouds;
//     !S.able has no flag and runs the same code) and aaoff (potato, flying, the player's AA 'off' set live through GFX.set - see
//     CASES for why not gfx=current + a seed); rows 3-7 for each
//     3 the GL is SwiftShader (a real GPU would not be the path under test: GFX.soft is what forces samples 0)
//     4 the boot and fly(): Go until FLYING and the AA rendering (page_rig's own test)
//     5 the scene target at ZERO samples with a depth texture (FLYDIY_AA.target())
//     6 the clouds live and the zero-sample copy RAN in the frames after (CLOUDS.stats.depthCopies grew), none failed (depthCopyErr)
//     7 NO page exception from the first load through those frames (Runtime.exceptionThrown); console errors listed, not judged
//
//   node tools/_cloudsoft_check.js [--cases potato,aaoff | gamer,retro | all] [--q <over each case's>] [--frames 12] [--cap 900] [--no-browser]
//   THE BATTERY RUNS potato + aaoff (* Perf Lead 6 Dec: aaoff is the road real players reach on a real GPU, the settings' AA 'off'): software GL takes seconds a frame, one case is ~5-8 min on a busy box (6 Dec: 455 s), four
//   would be half an hour of all-core SwiftShader in every battery. gamer and retro by hand: --cases all (gamer at software GL
//   may outrun page_rig's 150 s a call in fly() on a loaded box - 6 Dec, a FAIL that says so, not a pass).
// Verdict contract: one final `GATE CLOUDSOFT: PASS|FAIL`, exit code to match.
'use strict';
const fs = require('fs'), path = require('path');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] != null ? argv[i + 1] : d; };
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok   ' : '  FAIL ') + m); if (!c) fails++; };
const done = () => { console.log('GATE CLOUDSOFT: ' + (fails ? 'FAIL' : 'PASS')); process.exit(fails ? 1 : 0); };

// ---- STATIC
const CJ = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'clouds.js'), 'utf8');
const RJ = fs.readFileSync(path.join(__dirname, 'page_rig.js'), 'utf8');
ok(/if \(P\.get\(D\)\.__renderTarget !== target\) r\.setRenderTarget\(target\);\s*if \(P\.get\(dcp\.depthTexture\)\.__renderTarget !== dcp\) r\.setRenderTarget\(dcp\);\s*r\.setRenderTarget\(pr, pf, pm\);/.test(CJ)
  && /try \{[\s\S]{0,700}?r\.copyTextureToTexture\(D, dcp\.depthTexture\);\s*\} catch \(e\) \{[\s\S]{0,120}?stats\.depthCopyErr = [\s\S]{0,300}?tEnd\(q\);\s*stats\.depthCopies = /.test(CJ)
  && /const dep = depthFor\(r, target\);[^\n]*\n\s*if \(!dep\) \{ if \(main\) \{ rpN = 0; hN = 0; \} return; \}[^\n]*\n\s*U\.uDepth\.value = dep;/.test(CJ),
  '1 clouds.js: an unlinked depth texture (the scene\'s or the copy\'s) re-bound before the copy, a throwing copy caught (depthCopyErr), a good one counted (depthCopies), draw() skips the clouds on a null depth');
ok(/\.\.\.\(o\.args \|\| \[\]\), 'about:blank'\]/.test(RJ), '2 page_rig.js: start({ args }) reaches Chrome\'s command line');
if (argv.includes('--no-browser')) { console.log('  skip the page (--no-browser)'); done(); }

// ---- THE PAGE: one boot per case (* Perf Lead, 6 Dec: the three runtime roads to zero samples - GFX.soft() at every rung with
// clouds, the player's AA 'off', and !S.able, which has no flag and runs the same code as the soft road)
const CASES = {
  gamer:   { q: 'gfx=gamer' },                                    // the soft road at the default rung (where * World · night sea saw it)
  potato:  { q: 'gfx=potato' },                                   // the soft road at the weak rungs (clouds 'half')
  retro:   { q: 'gfx=retro' },
  // the player's AA 'off' (AA_TIERS.off: samples 0), TAKEN AS A PLAYER TAKES IT: flying, the graphics menu's row set live
  // (GFX.set('aa', 'off') - 'live (reallocates the frame)'), at potato. Why not the old seed at gfx=current (8 Dec, A0: keep it
  // in the battery at a cheaper tier if what it tests does not hang on the tier): (1) the seed never took - ?gfx= applies the
  // preset's aa over flydiy.aa2 (both runs read tier 'full'), so the case never was AA off; (2) the copy it guards
  // (clouds.js depthFor) reads only target.samples === 0, not the rung nor the clouds' mode; (3) gfx=current on software GL
  // is > 5 s a frame, the case ran past its 900 s cap and the battery's 1200 s wall. Row 5 asserts the tier really is 'off'
  aaoff:   { q: 'gfx=potato', live: { aa: 'off' } },
};
const want = (c => c === 'all' ? Object.keys(CASES) : c.split(',').filter(Boolean))(String(opt('cases', 'potato,aaoff')));
for (const k of want) if (!CASES[k]) { ok(false, 'no case "' + k + '" (cases: ' + Object.keys(CASES).join(', ') + ')'); done(); }
(async () => {
  const P = require('./page_rig.js');
  const N = +opt('frames', 12), cap = +opt('cap', 900);
  for (const k of want) {
    const C = CASES[k], q = opt('q', C.q), T0 = Date.now(), tag = '[' + k + '] ';
    console.log('  ---- ' + k + ': ?' + q + (C.seed ? ' seed ' + JSON.stringify(C.seed) : ''));
    let rig = null;
    try {
      rig = await P.start({ needGpu: false, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'], q, seed: C.seed, cap, size: C.size || '960x540', name: 'cloudsoft-' + k,
        log: t => console.log('  .    ' + String(t).slice(0, 220)) });
    } catch (e) {
      if (/no Chrome found/.test(String(e && e.message))) { console.log('  SKIP the page: ' + e.message); done(); return; }
      ok(false, tag + '4 the boot: ' + String(e && e.message || e).slice(0, 300)); continue;
    }
    try {
      ok(/SwiftShader/i.test(rig.gpu || ''), tag + '3 the GL is SwiftShader (' + rig.gpu + ')');
      let flew = true;
      try { await rig.fly(); } catch (e) { flew = false; ok(false, tag + '4 the boot and fly(): ' + String(e && e.message || e).slice(0, 300) + ' - ' + JSON.stringify(await rig.why()).slice(0, 600)); }
      if (flew) ok(true, tag + '4 the boot and fly(): flying, the AA rendering');
      const TGT = "(() => { const A = window.FLYDIY_AA, t = A && A.target && A.target(); return { tier: A && A.tier ? A.tier() : null, mark: window.__CS_MARK || 0, rt: t ? { samples: t.samples, depth: !!t.depthTexture, w: t.width, h: t.height } : null }; })()";
      let pre = null;
      if (flew && C.live) {   // the graphics menu's rows, set live as the player sets them, then a few frames for the new target
        // (* Perf Lead 8 Dec) the tier read BEFORE the set must differ from after (else the switch was never exercised), and a
        // mark on the page must survive the set (a row that reloads the page would otherwise pass on a fresh boot, unseen)
        await rig.J('(window.__CS_MARK = 1)'); pre = await rig.J(TGT);
        for (const kk in C.live) console.log('  .    ' + tag + 'GFX.set(' + kk + ', ' + C.live[kk] + '): ' + JSON.stringify(await rig.J("(() => { const S = window.GFX.set(" + JSON.stringify(kk) + ", " + JSON.stringify(C.live[kk]) + "); return S ? S[" + JSON.stringify(kk) + "] : null; })()")));
        await rig.frames(3);
      }
      const tgt = await rig.J(TGT);
      const sw = !C.live || !C.live.aa || (!!pre && pre.tier !== C.live.aa && tgt.tier === C.live.aa && tgt.mark === 1);
      ok(!!tgt && !!tgt.rt && tgt.rt.samples === 0 && tgt.rt.depth && sw,
        tag + '5 the scene target at zero samples with a depth texture' + (C.live && C.live.aa ? ', the AA tier switched ' + (pre && pre.tier) + ' -> ' + C.live.aa + ' live, the page not reloaded' : '') + ' (before ' + JSON.stringify(pre) + ', after ' + JSON.stringify(tgt) + ')');
      const st = () => rig.J("(() => { const C = window.CLOUDS; return C ? { active: !!C.active, ready: !!C.ready, copies: C.stats.depthCopies || 0, err: C.stats.depthCopyErr || 0, rebind: C.stats.depthRebind || 0, dc: C.S.depthCopy } : null; })()");
      const a = await st();
      if (flew) for (let i = 0; i < N; i++) await rig.frames(1);   // one frame a call: a software frame can take seconds, a call has 150 s
      const b = await st();
      ok(!!a && !!b && b.active && b.dc && b.copies > a.copies && b.err === 0,
        tag + '6 the clouds live, the zero-sample copy ran ' + (b ? b.copies - (a ? a.copies : 0) : '?') + ' times in ' + N + ' frames, failed ' + (b ? b.err : '?') + ' (before ' + JSON.stringify(a) + ', after ' + JSON.stringify(b) + ')');
      const exc = rig.errors.filter(t => /^EXC /.test(t)), err = rig.errors.filter(t => /^ERR /.test(t));
      ok(exc.length === 0, tag + '7 no page exception from the load through the frames (' + exc.length + (exc.length ? ': ' + exc[0].slice(0, 260) : '') + ')');
      if (err.length) console.log('  info ' + tag + err.length + ' console error line(s), not judged; first: ' + err[0].slice(0, 200));
    } catch (e) {
      ok(false, tag + 'the page run threw: ' + String(e && e.stack || e).slice(0, 400));
    } finally {
      try { await rig.close(); } catch (e) {}
    }
    console.log('  .    ' + tag + Math.round((Date.now() - T0) / 1000) + ' s');
  }
  done();
})();
