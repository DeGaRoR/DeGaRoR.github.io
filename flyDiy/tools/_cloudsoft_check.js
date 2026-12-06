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
//   THE PAGE (headless Chrome, --use-angle=swiftshader, the served index.html; SKIP without Chrome; ~3-6 min under a CPU token)
//     3 the GL is SwiftShader (a real GPU would not be the path under test: GFX.soft is what forces samples 0)
//     4 the boot and fly(): Go until FLYING and the AA rendering (page_rig's own test)
//     5 the scene target at ZERO samples with a depth texture (FLYDIY_AA.target())
//     6 the clouds live and the zero-sample copy RAN in the frames after (CLOUDS.stats.depthCopies grew), none failed (depthCopyErr)
//     7 NO page exception from the first load through those frames (Runtime.exceptionThrown); console errors listed, not judged
//
//   node tools/_cloudsoft_check.js [--q gfx=gamer] [--frames 90] [--cap 540] [--no-browser]
// Verdict contract: one final `GATE CLOUDSOFT: PASS|FAIL`, exit code to match.
'use strict';
const fs = require('fs'), path = require('path');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] != null ? argv[i + 1] : d; };
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok   ' : '  FAIL ') + m); if (!c) fails++; };
const done = () => { console.log('GATE CLOUDSOFT: ' + (fails ? 'FAIL' : 'PASS')); process.exit(fails ? 1 : 0); };

// ---- STATIC
const CJ = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'clouds.js'), 'utf8');
const RJ = fs.readFileSync(path.join(__dirname, 'page_rig.js'), 'utf8');
ok(/if \(r\.properties\.get\(D\)\.__renderTarget !== target\) \{[\s\S]{0,200}?r\.setRenderTarget\(target\); r\.setRenderTarget\(pr, pf, pm\);/.test(CJ)
  && /try \{[\s\S]{0,400}?r\.copyTextureToTexture\(D, dcp\.depthTexture\);\s*\} catch \(e\) \{[\s\S]{0,120}?stats\.depthCopyErr = /.test(CJ)
  && /const dep = depthFor\(r, target\);[^\n]*\n\s*if \(!dep\) \{ if \(main\) \{ rpN = 0; hN = 0; \} return; \}[^\n]*\n\s*U\.uDepth\.value = dep;/.test(CJ),
  '1 clouds.js: an unlinked depth texture re-bound before the copy, a throwing copy caught (depthCopyErr), draw() skips the clouds on a null depth');
ok(/\.\.\.\(o\.args \|\| \[\]\), 'about:blank'\]/.test(RJ), '2 page_rig.js: start({ args }) reaches Chrome\'s command line');
if (argv.includes('--no-browser')) { console.log('  skip the page (--no-browser)'); done(); }

// ---- THE PAGE
(async () => {
  const P = require('./page_rig.js');
  let rig = null;
  const q = opt('q', 'gfx=gamer'), N = +opt('frames', 90), cap = +opt('cap', 540);
  try {
    rig = await P.start({ needGpu: false, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'], q, cap, size: '960x540', name: 'cloudsoft',
      log: t => console.log('  .    ' + String(t).slice(0, 220)) });
  } catch (e) {
    if (/no Chrome found/.test(String(e && e.message))) { console.log('  SKIP the page: ' + e.message); done(); return; }
    ok(false, '4 the boot: ' + String(e && e.message || e).slice(0, 300)); done(); return;
  }
  try {
    ok(/SwiftShader/i.test(rig.gpu || ''), '3 the GL is SwiftShader (' + rig.gpu + ')');
    let flew = true;
    try { await rig.fly(); } catch (e) { flew = false; ok(false, '4 the boot and fly(): ' + String(e && e.message || e).slice(0, 300) + ' - ' + JSON.stringify(await rig.why()).slice(0, 600)); }
    if (flew) ok(true, '4 the boot and fly(): flying, the AA rendering');
    const tgt = await rig.J("(() => { const t = window.FLYDIY_AA && FLYDIY_AA.target && FLYDIY_AA.target(); return t ? { samples: t.samples, depth: !!t.depthTexture, w: t.width, h: t.height } : null; })()");
    ok(!!tgt && tgt.samples === 0 && tgt.depth, '5 the scene target at zero samples with a depth texture (' + JSON.stringify(tgt) + ')');
    const st = () => rig.J("(() => { const C = window.CLOUDS; return C ? { active: !!C.active, ready: !!C.ready, copies: C.stats.depthCopies || 0, err: C.stats.depthCopyErr || 0, rebind: C.stats.depthRebind || 0, dc: C.S.depthCopy } : null; })()");
    const a = await st();
    if (flew) await rig.frames(N);
    const b = await st();
    ok(!!a && !!b && b.active && b.dc && b.copies > a.copies && b.err === 0,
      '6 the clouds live, the zero-sample copy ran ' + (b ? b.copies - (a ? a.copies : 0) : '?') + ' times in ' + N + ' frames, failed ' + (b ? b.err : '?') + ' (before ' + JSON.stringify(a) + ', after ' + JSON.stringify(b) + ')');
    const exc = rig.errors.filter(t => /^EXC /.test(t)), err = rig.errors.filter(t => /^ERR /.test(t));
    ok(exc.length === 0, '7 no page exception from the load through the frames (' + exc.length + (exc.length ? ': ' + exc[0].slice(0, 260) : '') + ')');
    if (err.length) console.log('  info ' + err.length + ' console error line(s), not judged; first: ' + err[0].slice(0, 200));
  } catch (e) {
    ok(false, 'the page run threw: ' + String(e && e.stack || e).slice(0, 400));
  } finally {
    try { await rig.close(); } catch (e) {}
  }
  done();
})();
