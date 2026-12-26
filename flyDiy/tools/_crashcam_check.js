#!/usr/bin/env node
// GATE CRASHCAM - THE CAMERA AFTER A CRASH (B22, 26 Dec 2026).
//
// Part 1, the hand (the user, 26 Dec: "ensure that the auto rotation after crash can be stopped with manual controls
// override"). After the cabin round the eye is crushed the cockpit view cuts to the orbit and the orbit drifts round the
// wreck (G1868: WK.drift, WRECK_DRIFT). It stopped only when the VIEW changed - a drag stays in the orbit, so the player
// could not stop it by hand. Now ANY camera input stops it at once and for good (until the next crash arms it):
//   pointer  a press on the view (mouse button or touch)        pan    the middle / right drag (panD)
//   drag     a one-pointer orbit drag (mouse)                   wheel  the wheel
//   touch    a one-finger orbit drag                            view   the view key (viewNext), the eye button, the view pills
//   pinch    a two-finger pinch                                 stick  a stick's look hat / axes (headLook*, headYaw, headPitch)
// THE CHECKS (on src/viewer/app.js, the shipped source):
//   1. one row per kind: its handler calls camHand('<kind>') (where it is written, not merely somewhere);
//   2. camHand / camHandStick run here on a stub: every kind stops the drift and names itself; a second input changes
//      nothing; a centred stick (|v| <= 0.05) does not stop it, a look on the hat does;
//   3. the drift only turns while WK.drift, and the crash cut is still what arms it (flCamMode('orbit'); WK.drift = true);
//   4. only the turn stops: camHand writes WK alone (no az / azT / el / dist), so the picture cannot jump.
//   node tools/_crashcam_check.js [--selftest]   -> "GATE CRASHCAM: PASS|FAIL"
//   --selftest: each kind's call taken out of its handler, a camHand that leaves the drift on, one that moves the eye,
//   a stick that stops on noise, and the cut that no longer arms the drift must each go red.
'use strict';
const fs = require('fs'), path = require('path');
const APP = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'app.js'), 'utf8');
const SELF = process.argv.includes('--selftest');

// the body of the first block that opens at `head` (brace-matched; strings and comments are not parsed - the handlers
// here carry no unbalanced brace in either)
function bodyAt(src, head, from) {
  const i = src.indexOf(head, from || 0); if (i < 0) return null;
  const o = src.indexOf('{', i + head.length - 1); if (o < 0) return null;
  let d = 0;
  for (let k = o; k < src.length; k++) { const c = src[k]; if (c === '{') d++; else if (c === '}' && --d === 0) return src.slice(o, k + 1); }
  return null;
}
function fnSrc(src, name) {
  const i = src.indexOf('function ' + name + '('); if (i < 0) return null;
  const b = bodyAt(src, 'function ' + name + '(', i); return b ? src.slice(i, src.indexOf(b, i)) + b : null;
}
function constSrc(src, name) {   // `const name = (...) => { ... };`
  const i = src.indexOf('const ' + name + ' = '); if (i < 0) return null;
  const b = bodyAt(src, 'const ' + name + ' = ', i); return b ? src.slice(i, src.indexOf(b, i)) + b + ';' : null;
}

function check(app, say) {
  let fails = 0;
  const ok = (c, what, info) => { if (!c) fails++; if (say) console.log('  ' + (c ? 'ok  ' : 'FAIL') + ' ' + what + (info !== undefined ? '  (' + info + ')' : '')); };
  const kinds = (() => { const m = /const CAM_HAND_KINDS = \[([^\]]*)\]/.exec(app); return m ? m[1].split(',').map(x => x.trim().replace(/'/g, '')) : []; })();
  ok(kinds.join(',') === 'pointer,drag,touch,pinch,pan,wheel,view,stick', '0 the kinds of camera input, declared', kinds.join(','));
  // 1. each handler
  const down = bodyAt(app, "canvas.addEventListener('pointerdown', e =>");
  const move = bodyAt(app, "canvas.addEventListener('pointermove', e =>");
  const wheel = bodyAt(app, "canvas.addEventListener('wheel', e =>");
  const next = bodyAt(app, 'function flCamNext()');
  const pan = move && bodyAt(move, 'if (panD)');
  const one = move && bodyAt(move, 'if (touches.size === 1)');
  const two = move && bodyAt(move, 'else if (touches.size === 2)');
  ok(!!down && /camHand\('pointer'\)/.test(down), "1 pointer: a press on the view (mouse or touch) stops the drift");
  ok(!!one && /camHand\(e\.pointerType === 'touch' \? 'touch' : 'drag'\)/.test(one) && /azT \+=/.test(one), "1 drag: the one-pointer orbit drag stops it");
  ok(!!one && /'touch'/.test(one), "1 touch: ...and the one-finger drag, named as a touch");
  ok(!!two && /camHand\('pinch'\)/.test(two), "1 pinch: the two-finger pinch stops it");
  ok(!!pan && /camHand\('pan'\)/.test(pan), "1 pan: the middle / right drag stops it");
  ok(!!wheel && /camHand\('wheel'\)/.test(wheel), "1 wheel: the wheel stops it");
  ok(!!next && /camHand\('view'\)/.test(next) && /o => \{ camHand\('view'\); flCamMode\(o\.value\); \}/.test(app), "1 view: the view key / eye button (flCamNext) and the view pills stop it");
  ok(/if \(WK\.drift && camHandStick\(\)\) camHand\('stick'\);/.test(app), "1 stick: a stick's look (hat / axes) stops it, each frame the drift runs");
  // 2. the functions themselves, on a stub
  const src = [fnSrc(app, 'camHand'), constSrc(app, 'camHandStick')];
  ok(src.every(Boolean), '2 camHand and camHandStick found');
  if (src.every(Boolean)) {
    const run = (vals) => {
      const window = { FLYDIY_INPUT: { val: k => (vals && vals[k]) || 0 } }, WK = { drift: true, handBy: null }, eye = { az: 1, azT: 1.2, el: 0.2, dist: 9 };
      const f = new Function('window', 'WK', 'eye', src.join('\n') + '\nreturn { camHand, camHandStick };')(window, WK, eye);
      return { f, WK, eye };
    };
    let allStop = true, named = true, still = true, eyeKept = true;
    for (const k of kinds) { const r = run(); r.f.camHand(k); allStop = allStop && r.WK.drift === false; named = named && r.WK.handBy === k;
      r.f.camHand('wheel'); still = still && r.WK.drift === false && r.WK.handBy === k;
      eyeKept = eyeKept && r.eye.az === 1 && r.eye.azT === 1.2 && r.eye.el === 0.2 && r.eye.dist === 9; }
    ok(allStop && named, '2 every kind stops the drift and names itself', kinds.length + ' kinds');
    ok(still, '2 ...a second input changes nothing (it stays stopped, the first hand named)');
    const centred = run({ headYaw: 0.04, headLookL: 0.03 }).f.camHandStick(), looked = run({ headLookL: 0.6 }).f.camHandStick(), axis = run({ headPitch: -0.3 }).f.camHandStick();
    ok(!centred && looked && axis, '2 a centred stick does not stop it; the hat or a look axis does', [centred, looked, axis].join(' '));
    // 4. only the turn
    ok(eyeKept && !/\b(az|azT|el|elT|dist|distT)\s*[-+*]?=/.test(src[0]), '4 camHand touches WK alone - the eye eases to where it was going (no jump)');
  }
  // 3. the drift and its arming
  ok(/if \(WK\.drift\) \{ if \(cam\.mode === 'orbit'\) azT \+= WRECK_DRIFT \* frameDt\(\); else WK\.drift = false; \}/.test(app), '3 the drift turns only while WK.drift (and ends when the view leaves the orbit, as before)');
  ok(/flCamMode\('orbit'\); WK\.drift = true;/.test(app), '3 the crushed-cabin cut still arms it (the next crash starts it again)');
  return fails;
}

console.log('GATE CRASHCAM');
let fails = check(APP, true);
if (SELF) {
  console.log('  -- selftest');
  let missed = 0;
  const trial = (what, mut) => { const m = mut(APP); if (m === APP) { console.log('  SELFTEST: the mutation did not apply: ' + what); missed++; return; }
    const f = check(m, false); console.log('  ' + (f ? 'red  ' : 'MISSED') + ' ' + what); if (!f) missed++; };
  trial('the press without its call', a => a.replace("    camHand('pointer');", '    /* */'));
  trial('the drag without its call', a => a.replace("camHand(e.pointerType === 'touch' ? 'touch' : 'drag');", '/* */'));
  trial('the pinch without its call', a => a.replace("      camHand('pinch');", '      /* */'));
  trial('the pan without its call', a => a.replace("      camHand('pan');", '      /* */'));
  trial('the wheel without its call', a => a.replace("    camHand('wheel');", '    /* */'));
  trial('the view key without its call', a => a.replace("    camHand('view');   // B22: the view key", '    /* */   // B22: the view key'));
  trial('the view pills without their call', a => a.replace("o => { camHand('view'); flCamMode(o.value); }", 'o => { flCamMode(o.value); }'));
  trial('the stick never asked', a => a.replace("if (WK.drift && camHandStick()) camHand('stick');", '/* */'));
  trial('a camHand that leaves the drift on', a => a.replace('function camHand(kind) { if (WK.drift) { WK.drift = false; WK.handBy = kind; } }', 'function camHand(kind) { if (WK.drift) { WK.handBy = kind; } }'));
  trial('a camHand that moves the eye', a => a.replace('function camHand(kind) { if (WK.drift) { WK.drift = false; WK.handBy = kind; } }', 'function camHand(kind) { if (WK.drift) { WK.drift = false; WK.handBy = kind; eye.azT = eye.az; } }'));
  trial('a stick that stops on noise', a => a.replace('Math.abs(+HI.val(k) || 0) > 0.05', 'Math.abs(+HI.val(k) || 0) >= 0'));
  trial('the cut that no longer arms the drift', a => a.replace("flCamMode('orbit'); WK.drift = true;", "flCamMode('orbit');"));
  console.log(missed ? '  SELFTEST FAILED (' + missed + ' missed)' : '  selftest: every rule discriminates');
  if (missed) fails++;
}
console.log('GATE CRASHCAM: ' + (fails ? 'FAIL (' + fails + ')' : 'PASS'));
process.exit(fails ? 1 : 0);
