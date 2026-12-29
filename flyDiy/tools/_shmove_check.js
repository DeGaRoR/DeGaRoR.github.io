#!/usr/bin/env node
// GATE SHMOVE (WS-384, Perf Lead 29 Dec 2026) - the big sun map is redrawn when it has something new to show, never more often than today.
//
// The big world sun map (render_world.js, 1 km round the aeroplane, ~2 000 casters) was redrawn every 3rd frame: +4.6 ms on a third of the
// pictures on the 3080 (A0's evenness study); ?shrate=9 gave +2 to +4 points on time at home (the 3080's 5K pairs, 29 Dec). With ?shmove=1
// (default OFF) shDecide - cut whole from the file between SHMOVE-DECIDE BEGIN / END - asks for a redraw only when the aeroplane moved
// SHMOVE.m, the sun turned SHMOVE.deg, a registered mover moved, or SHMOVE.maxN frames passed; and never before SHADOW_RATE.every frames.
//   1. OFF IS TODAY - the switch off, the count every 3rd frame exactly as the old line (++n % every === 0), and every frame at shrate 1
//   2. STANDING STILL - no redraw for maxN frames, then one (new trees, anything unregistered)
//   3. TAXIING / FLYING - a redraw once the aeroplane has moved m (6 m), never before `every` frames (at 50 m/s: every 4th frame at 30 fps)
//   4. THE SUN AND THE MOVERS - a sun turned 0.05 deg, or an animal's near rig (SHADOW_RATE.moving), redraws at the next allowed frame
//   5. THE WIRING - the redraw site asks shDecide with this frame's aeroplane and sun, resets its count on a draw (a resize too); due()
//      (PLANT-CALM) asks the same; ?shmove=1 read, default off; animals.js reports its near rigs
//   6. THE CONTROLS - today's every-3rd (ignores the rules), a rule that forgets the distance, and one that redraws before `every`: all caught
//
// node tools/_shmove_check.js
'use strict';
const fs = require('fs'), path = require('path');
let fails = 0; const verdict = (ok, s) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + s); };
const RW = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'render_world.js'), 'utf8');
const AN = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'animals.js'), 'utf8');
const i = RW.indexOf('// SHMOVE-DECIDE BEGIN'), j = RW.indexOf('// SHMOVE-DECIDE END');
if (i < 0 || j < i) { console.log('FAIL shDecide: the SHMOVE-DECIDE markers not found in render_world.js'); console.log('GATE SHMOVE: FAIL (1)'); process.exit(1); }
const real = new Function(RW.slice(i, j) + '\nreturn shDecide;')();
const SUN0 = [0.5, 0.6, 0.62];
const turn = (v, deg) => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [v[0] * c - v[2] * s, v[1], v[0] * s + v[2] * c]; };
// a run of frames as the redraw site does it: decide, count, and on a draw take the place and the sun
const run = (dec, on, every, frames, path_, sunAt, moverAt) => {
  const S = { on, m: 6, deg: 0.05, maxN: 30, since: 0, last: null, lastSun: null, movers: {}, why: '' }; let n = 0; const draws = [];
  for (let f = 0; f < frames; f++) {
    const cg = path_(f), sun = sunAt ? sunAt(f) : SUN0; S.movers.animals = moverAt ? moverAt(f) : false;
    const due = dec(S, every, n, cg, sun); n++; S.since++;
    if (due) { draws.push(f); S.since = 0; S.last = [cg[0], cg[2]]; S.lastSun = sun.slice(); }
  }
  return draws;
};
const still = () => [100, 50, 200], gaps = d => d.slice(1).map((x, k) => x - d[k]);
const rows = dec => {
  const r = {};
  const off3 = run(dec, false, 3, 30, still), off1 = run(dec, false, 1, 10, still);
  let old = []; { let n = 0; for (let f = 0; f < 30; f++) if ((++n % 3) === 0) old.push(f); }
  r.off = off3.join() === old.join() && off1.length === 10;
  const st = run(dec, true, 3, 200, still); r.still = st[0] === 2 && gaps(st).every(g => g === 30);   // (the first once the ceiling allows it: frame 2) r.stillN = st.length;
  const taxi = run(dec, true, 3, 300, f => [100 + f * 0.35, 50, 200]), tg = gaps(taxi);   // 10.5 m/s at 30 fps: 6 m in 18 frames
  r.taxi = tg.length > 5 && tg.every(g => g === 18); r.taxiGap = tg[1];
  const fly = run(dec, true, 3, 120, f => [f * 1.7, 300, 0]), fg = gaps(fly);          // 51 m/s: 1.7 m a frame -> 6 m in 4 frames
  r.fly = fg.every(g => g === 4); r.flyGap = fg[1];
  const fast = run(dec, true, 3, 60, f => [f * 30, 300, 0]); r.ceil = gaps(fast).every(g => g >= 3);   // 900 m/s: still never under every 3rd
  const sunR = run(dec, true, 3, 100, still, f => f >= 40 ? turn(SUN0, 0.06) : SUN0); r.sun = sunR.includes(40) && !sunR.includes(39);
  const mv = run(dec, true, 3, 60, still, null, f => f >= 10 && f < 20); r.mover = [10, 13, 16, 19].every(f => mv.includes(f)) && !mv.some(f => f > 2 && f < 10) && mv.includes(49) && !mv.some(f => f > 19 && f < 49);
  return r;
};
const r = rows(real);
verdict(r.off, 'off is today: the switch off draws on exactly the old count (frames 2, 5, 8 ... at every 3rd), every frame at shrate 1');
verdict(r.still, 'standing still: the first draw, then one every maxN (30) frames - ' + r.stillN + ' in 200 frames (today: 66)');
verdict(r.taxi && r.fly && r.ceil, 'moving: taxiing at 10.5 m/s a draw every ' + r.taxiGap + ' frames (6 m), flying at 51 m/s every ' + r.flyGap + ' (today\'s 3 is the ceiling: never under it at any speed)');
verdict(r.sun && r.mover, 'the sun turned 0.05 deg redraws at once; an animal\'s near rig moving keeps today\'s every 3rd while it moves, and only then');
// 5. the wiring
const site = /const shDue = SUNW\.on && shDecide\(SHMOVE, Math\.max\(1, SHADOW_RATE\.every \| 0\), SHADOW_RATE\.n, cg, \[SUN\.x, SUN\.y, SUN\.z\]\);/.test(RW)
  && /if \(resized \|\| !sun\.shadow\.map \|\| SUNW\.dirty \|\| shDue\) \{ sun\.shadow\.needsUpdate = true; SHMOVE\.since = 0; SHMOVE\.last = \[cg\[0\], cg\[2\]\]; SHMOVE\.lastSun = /.test(RW)
  && /SHADOW_RATE\.due = \(\) => [^\n]*shDecide\(SHMOVE,[^\n]*SHMOVE\.cgNow/.test(RW) && /SHMOVE\.cgNow = cg;/.test(RW)
  && /on: typeof location !== 'undefined' && \/\[\?&\]shmove=1/.test(RW) && !/SHMOVE = \{ on: true/.test(RW)
  && /SR\.moving\('animals', nearRigs > 0\)/.test(AN);
verdict(site, 'the wiring: the redraw site and due() ask shDecide with this frame\'s aeroplane and sun, a draw (a resize too) resets the count; ?shmove=1, default off; animals.js reports its near rigs');
// 6. the controls
const every3 = (S, e, n) => (n + 1) % e === 0;
const noDist = (S, e, n, cg, sun) => { const c = Object.assign({}, S, { m: Infinity }); const v = real(c, e, n, cg, sun); S.why = c.why; return v; };
const early = (S, e, n, cg, sun) => real(S, 1, n, cg, sun);
const c1 = rows(every3), c2 = rows(noDist), c3 = rows(early);
verdict(!c1.still && !(c2.taxi && c2.fly) && !c3.ceil, 'the controls: today\'s every 3rd (standing ' + c1.stillN + ' draws), a rule without the distance (taxi gap ' + c2.taxiGap + '), and one under the ceiling - all caught');
console.log('GATE SHMOVE: ' + (fails ? 'FAIL (' + fails + ')' : 'PASS'));
process.exit(fails ? 1 : 0);
