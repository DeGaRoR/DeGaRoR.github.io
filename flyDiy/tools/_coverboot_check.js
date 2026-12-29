#!/usr/bin/env node
// _coverboot_check.js - GATE COVERBOOT (WS-152, MOUNTAIN-VEG 1 Dec 2026). Train L40F's merge of grass-cards-2b (c6fd6134d, 17 Nov)
// lost render_world.js's `const rockSync = () => ...` and kept its call: the cover ring's boot block (a callback held till after the
// sliced build) threw 'rockSync is not defined' there and skipped all that follows it - the stand cards (the far forest), the rock
// map, the cliffs, the rock ring, GFX.reapply (the menu's cover row reaching the ring) - and the cover ring never took the rocks'
// ring's split (the big rocks drawn twice). The held callbacks' runner only warned ('world: after the build'), so no gate saw it for
// two weeks. In the page in node (tools/_page_node.js, gamer), after the boot and the roll-out:
//   1 NOTHING HELD THREW: WORLD.afterBuildErrs() is empty, and no 'world: after the build' / 'cover ring:' line was logged
//   2 THE COVER BLOCK RAN TO ITS END: the cliffs' api made (WORLD.ground.cliffs()) on the island, the block's last maker; and the STAND
//     CARDS NOT made (WS-152-2, the user 1 Dec after the bench: "a steep cost, I don't think it's worth it": off unless ?stands=1)
//   3 THE MENU REACHED THE RING: GFX.reapply ran once the cover ring was made (G1460)
//   4 NO ROCK DRAWN TWICE: with the rocks' own ring on, the cover ring keeps only the rocks under its split (rockSplit the same, > 0)
// Prints the rings' instances by value (the cover ring, the rocks' ring, the stand cards) at the start. Exit 1 on a FAIL.
// Usage: node --max-old-space-size=6144 tools/_coverboot_check.js. Ends with: GATE COVERBOOT: PASS|FAIL. No --help.
'use strict';
let fails = 0;
const ok = (c, label, detail) => { if (!c) fails++; console.log((c ? 'ok   ' : 'FAIL ') + label + (detail ? '  [' + detail + ']' : '')); };
(async () => {
  const { openPage } = require('./_page_node.js');
  const P = await openPage({ quiet: true, wip: 'default', gfx: { preset: 'gamer' } });
  const W = P.win;
  const logged = [];
  try { for (const k of ['warn', 'error']) { const f = W.console[k]; W.console[k] = (...a) => { const t = a.map(x => (x && x.message) || String(x)).join(' ');
    if (/world: after the build|cover ring:|stand cards?:|cliffs:/.test(t)) logged.push(t.slice(0, 200)); try { f.apply(W.console, a); } catch (e) {} }; } } catch (e) {}
  // 3: GFX.reapply, wrapped before the world's build reaches the cover block (the block looks it up when it calls it)
  let reAfterRing = 0;
  await P.until(() => !!(W.GFX && W.GFX.reapply) || (W.BOOT && W.BOOT.state === 'gone'), 900000);
  if (W.GFX && W.GFX.reapply) { const r0 = W.GFX.reapply; W.GFX.reapply = function () { if (W.TREE_FILL && W.TREE_FILL.cover && W.TREE_FILL.cover()) reAfterRing++; return r0.apply(this, arguments); }; }
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 900000);
  await P.frames(30);
  W.document.getElementById('bGo').click();
  await P.until(() => { const L = W.FLYDIY_TRIPS, t = L && L[L.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); }, 900000);
  await P.frames(60);
  const WF = W.WORLD, TF = W.TREE_FILL, Wd = W.FLIGHT_PROBE.world();
  // 1
  const errs = WF && WF.afterBuildErrs ? WF.afterBuildErrs() : null;
  ok(!!errs && errs.length === 0 && logged.filter(t => /world: after the build|cover ring:/.test(t)).length === 0,
    '1 nothing held till after the build threw (WORLD.afterBuildErrs() empty, no \'world: after the build\' / \'cover ring:\' line)',
    (errs ? errs.length + ' recorded' + (errs.length ? ': ' + errs.join(' | ') : '') : 'no WORLD.afterBuildErrs') + (logged.length ? '; logged: ' + logged.slice(0, 3).join(' | ') : ''));
  // 2
  // (WS-152-2, the user 1 Dec after the bench: the stand cards "a steep cost, I don't think it's worth it" - off unless ?stands=1)
  const stands = TF && TF.stands ? TF.stands() : null;
  const cliffs = WF && WF.ground && WF.ground.cliffs ? WF.ground.cliffs() : null, cliffsDue = typeof W.CLIFFS !== 'undefined' && !!(Wd && Wd.island);
  ok(!stands && cliffsDue && !!cliffs,
    '2 the cover ring\'s boot block ran to its end (the cliffs\' api made) and the stand cards stay off by default (?stands=1 only)',
    'stand cards ' + (stands ? 'MADE (they should be off)' : 'off') + ', cliffs ' + (cliffsDue ? (cliffs ? 'made' : 'MISSING') : 'not due (no CLIFFS / island)'));
  // 3
  ok(reAfterRing > 0, '3 the graphics menu reached the ring: GFX.reapply ran once the cover ring was made (G1460)', reAfterRing + ' call(s) after the ring');
  // 4
  const cov = TF && TF.cover ? TF.cover() : null, rl = TF && TF.rockLayer ? TF.rockLayer() : null;
  const cg = cov ? cov.get() : null, rg = rl ? rl.get() : null;
  ok(!!(cg && rg) && (!rg.on || (rg.rockSplit > 0 && cg.rockSplit === rg.rockSplit)),
    '4 no rock drawn twice: the cover ring keeps only the rocks under the rocks\' ring\'s split',
    cg && rg ? 'rocks\' ring on ' + rg.on + ', its split ' + rg.rockSplit + ' m, the cover ring\'s ' + cg.rockSplit + ' m' : 'no cover ring / rocks\' ring');
  // by value
  const st = r => { try { const s = r && r.stat ? r.stat() : null; return s ? (s.instances !== undefined ? s.instances + ' inst, ' + s.live + ' live cells' : JSON.stringify(s).slice(0, 120)) : 'none'; } catch (e) { return 'stat threw'; } };
  console.log('  at the start: cover ring ' + st(cov) + '; rocks\' ring ' + st(rl) + '; stand cards ' + st(stands));
  console.log('GATE COVERBOOT: ' + (fails ? 'FAIL' : 'PASS'));
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL threw: ' + (e && e.stack || e)); console.log('GATE COVERBOOT: FAIL'); process.exit(1); });
