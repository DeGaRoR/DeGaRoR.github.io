#!/usr/bin/env node
// GATE SHMOVE (WS-384, Perf Lead 29 Dec 2026) - the big sun map is redrawn when it has something new to show, never more often than today.
//
// The big world sun map (render_world.js, 1 km round the aeroplane, ~2 000 casters) was redrawn every 3rd frame: +4.6 ms on a third of the
// pictures on the 3080 (A0's evenness study); ?shrate=9 gave +2 to +4 points on time at home (the 3080's 5K pairs, 29 Dec). With ?shmove=1
// (default ON since TV3, 30 Dec - the user: "deliver a smooth brutus 5"; ?shmove=0 today's every 3rd) shDecide - cut whole from the file between SHMOVE-DECIDE BEGIN / END - asks for a redraw only when the aeroplane moved
// SHMOVE.m, the sun turned SHMOVE.deg, a registered mover moved, or SHMOVE.maxN frames passed; and never before SHADOW_RATE.every frames.
//   1. OFF IS TODAY - the switch off, the count every 3rd frame exactly as the old line (++n % every === 0), and every frame at shrate 1
//   2. STANDING STILL - no redraw for maxN frames, then one (new trees, anything unregistered)
//   3. TAXIING / FLYING - a redraw once the aeroplane has moved m (6 m), never before `every` frames (at 50 m/s: every 4th frame at 30 fps)
//   4. THE SUN AND THE MOVERS - a sun turned 0.05 deg, or an animal's near rig (SHADOW_RATE.moving), redraws at the next allowed frame
//   5. THE WIRING - the redraw site asks shDecide with this frame's aeroplane and sun, resets its count on a draw (a resize too); due()
//      (PLANT-CALM) asks the same; the default ON (TV3), ?shmove=0 off; animals.js reports its near rigs
//   5b. THE MOVERS' WATCH - a tracked root (a tram's cabin, the tow car, its trailer) shown within SHMOVE.near that moved or turned is a
//      mover; a far one, a still one, a hidden one are not; one taken out of the scene is forgotten; the crowd reports its walkers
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
  const st = run(dec, true, 3, 200, still); r.still = st[0] === 2 && gaps(st).every(g => g === 30); r.stillN = st.length;   // (the first once the ceiling allows it: frame 2)
  const taxi = run(dec, true, 3, 300, f => [100 + f * 0.35, 50, 200]), tg = gaps(taxi);   // 10.5 m/s at 30 fps: 6 m in 18 frames
  r.taxi = tg.length > 5 && tg.every(g => g === 18); r.taxiGap = tg[1];
  const fly = run(dec, true, 3, 120, f => [f * 1.7, 300, 0]), fg = gaps(fly);          // 51 m/s: 1.7 m a frame -> 6 m in 4 frames
  r.fly = fg.every(g => g === 4); r.flyGap = fg[1];
  const fast = run(dec, true, 3, 60, f => [f * 30, 300, 0]); r.ceil = gaps(fast).every(g => g >= 3);   // 900 m/s: still never under every 3rd
  const sunR = run(dec, true, 3, 100, still, f => f >= 40 ? turn(SUN0, 0.1) : SUN0);
  r.sun = sunR.includes(40) && !sunR.includes(39); r.sunAt = sunR.filter(f => f >= 30 && f < 64).join(' ');   // (0.1 deg of azimuth = 0.08 deg of arc at this elevation: over the 0.05 line)
  const sunL = run(dec, true, 3, 100, still, f => f >= 40 ? turn(SUN0, 0.05) : SUN0); r.sunLow = !sunL.some(f => f >= 40 && f < 62) && sunL.includes(62); r.sunLowAt = sunL.filter(f => f >= 30 && f < 64).join(' ');   // the twin (REDS 29 Dec): 0.05 deg of azimuth = 0.04 of arc, under the line - no redraw till maxN
  const mv = run(dec, true, 3, 60, still, null, f => f >= 10 && f < 20); r.mover = [10, 13, 16, 19].every(f => mv.includes(f)) && !mv.some(f => f > 2 && f < 10) && mv.includes(49) && !mv.some(f => f > 19 && f < 49); r.moverAt = mv.filter(f => f < 52).join(' ');
  return r;
};
const r = rows(real);
verdict(r.off, 'off is today: the switch off draws on exactly the old count (frames 2, 5, 8 ... at every 3rd), every frame at shrate 1');
verdict(r.still && r.stillN === 7, 'standing still: the first draw, then one every maxN (30) frames - ' + r.stillN + ' in 200 frames (want 7; today: 66)');
verdict(r.taxi && r.fly && r.ceil, 'moving: taxiing at 10.5 m/s a draw every ' + r.taxiGap + ' frames (6 m), flying at 51 m/s every ' + r.flyGap + ' (today\'s 3 is the ceiling: never under it at any speed)');
verdict(r.sun && r.sunLow && r.mover, 'the sun turned 0.08 deg of arc redraws at once (draws ' + r.sunAt + ', want 32 40), 0.04 waits for maxN (' + r.sunLowAt + ', want 32 62); an animal\'s near rig moving keeps today\'s every 3rd while it moves, and only then (' + r.moverAt + ', want 2 10 13 16 19 49) - sun ' + r.sun + ', under ' + r.sunLow + ', mover ' + r.mover);
// 5. the wiring. THE DEFAULT IS ON since TV3 (A0 30 Dec, the user: "deliver a smooth brutus 5" - they fly it before the release; without their
// yes it goes back off): the switch's own expression read and run - no location, '', ?shmove=1 on; ?shmove=0 (alone or among others) off
const onX = (/const SHMOVE = \{ on: ([^\n]*?), m: 6,/.exec(RW) || [])[1];
let onOk = false, onSay = 'the switch\'s line not found';
if (onX) { const at = s => new Function('location', 'return ' + onX)(s === null ? undefined : { search: s });
  const want = [[null, true], ['', true], ['?shmove=1', true], ['?a=2&shmove=1', true], ['?shmove=0', false], ['?a=2&shmove=0&b=1', false], ['?myshmove=0', true]];
  const bad = want.filter(([s, w]) => at(s) !== w);
  onOk = !bad.length; onSay = 'default ON (TV3), ?shmove=0 off' + (bad.length ? ' - WRONG for ' + bad.map(([s]) => s === null ? 'no location' : s || '(none)').join(' ') : ''); }
const site = /const shDue = shDecide\(SHMOVE, Math\.max\(1, SHADOW_RATE\.every \| 0\), SHADOW_RATE\.n, cg, \[SUN\.x, SUN\.y, SUN\.z\]\);/.test(RW)
  && /if \(resized \|\| !sun\.shadow\.map \|\| SUNW\.dirty \|\| \(SUNW\.on && shDue\)\) \{ sun\.shadow\.needsUpdate = true; SHMOVE\.since = 0; SHMOVE\.last = \[cg\[0\], cg\[2\]\]; SHMOVE\.lastSun = /.test(RW)
  && /SHADOW_RATE\.due = \(\) => [^\n]*shDecide\(SHMOVE,[^\n]*SHMOVE\.cgNow/.test(RW) && /SHMOVE\.cgNow = cg;/.test(RW)
  && onOk
  && /SR\.moving\('animals', nearRigs > 0\)/.test(AN);
verdict(site, 'the wiring: the redraw site and due() ask shDecide with this frame\'s aeroplane and sun, a draw (a resize too) resets the count; ' + onSay + '; animals.js reports its near rigs');
// 5b. the movers' watch (A0 29 Dec: a car, a tram, another plane close by must not step at 1 Hz): shWatch cut whole
const wi = RW.indexOf('// SHMOVE-WATCH BEGIN'), wj = RW.indexOf('// SHMOVE-WATCH END');
let watchOk = false, watchMsg = 'the SHMOVE-WATCH markers not found';
if (wi > 0 && wj > wi) {
  const shWatch = new Function(RW.slice(wi, wj) + '\nreturn shWatch;')();
  const root = { visible: true, parent: null }, scene = { visible: true, parent: null }; root.parent = scene;
  const obj = (x, z) => ({ visible: true, parent: root, matrixWorld: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, 0, z, 1] } });
  const S = { near: 300, eps: 0.03, watch: [], movers: {} }, cg = [0, 50, 0];
  const add = (o, tag) => S.watch.push({ o, tag, p: [NaN, NaN, NaN, NaN, NaN, NaN] });
  const tram = obj(100, 0), far = obj(900, 0), car = obj(50, 50); add(tram, 'tram'); add(far, 'far'); add(car, 'car');
  shWatch(S, cg); const first = S.movers.track;                                          // first sight: a redraw (they have just appeared)
  shWatch(S, cg); const still = S.movers.track;                                          // nobody moved
  far.matrixWorld.elements[12] += 5; shWatch(S, cg); const farMoved = S.movers.track;    // a far one moved: stays at 1 Hz
  tram.matrixWorld.elements[12] += 0.2; shWatch(S, cg); const near = S.movers.track, tag = S.trackHit;   // the tram moved 0.2 m near
  car.matrixWorld.elements[0] = 0.99; car.matrixWorld.elements[2] = 0.14; shWatch(S, cg); const turned = S.movers.track;   // the car turned on the spot
  root.visible = false; tram.matrixWorld.elements[12] += 1; shWatch(S, cg); const hidden = S.movers.track; root.visible = true;
  tram.parent = null; shWatch(S, cg); const dropped = S.watch.length === 2 && !S.watch.some(w => w.o === tram);
  watchOk = first && !still && !farMoved && near && tag === 'tram' && turned && !hidden && dropped;
  watchMsg = 'first sight ' + first + ', still ' + still + ', far moved ' + farMoved + ', the tram 0.2 m near ' + near + ' (' + tag + '), the car turned ' + turned + ', hidden ' + hidden + ', taken out forgotten ' + dropped;
}
const regs = /if \(SHMOVE\.on && SHMOVE\.watch\.length\) shWatch\(SHMOVE, cg\);/.test(RW)
  && /SR\.track\(c, 'tram'\)/.test(fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'render_premises.js'), 'utf8'))
  && /shTrack\(rig\.g, 'car'\)/.test(fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'drive_mode.js'), 'utf8'))
  && /shTrack\(TW\.model\.group, 'trailer'\)/.test(fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'drive_mode.js'), 'utf8'))
  && /SR\.moving\('crowd', walkers > 0\)/.test(fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'crowd.js'), 'utf8'));
verdict(watchOk && regs, 'the movers\' watch: ' + watchMsg + '; tracked: the trams\' cabins, the tow car, its trailer; reported: the crowd\'s walkers' + (regs ? '' : ' - A REGISTRATION IS MISSING'));
// 6. the controls
const every3 = (S, e, n) => (n + 1) % e === 0;
const noDist = (S, e, n, cg, sun) => { const c = Object.assign({}, S, { m: Infinity }); const v = real(c, e, n, cg, sun); S.why = c.why; return v; };
const early = (S, e, n, cg, sun) => real(S, 1, n, cg, sun);
const noDeg = (S, e, n, cg, sun) => { const c = Object.assign({}, S, { deg: 0 }); const v = real(c, e, n, cg, sun); S.why = c.why; return v; };
const c1 = rows(every3), c2 = rows(noDist), c3 = rows(early), c4 = rows(noDeg);
verdict(!c1.still && !(c2.taxi && c2.fly) && !c3.ceil && !c4.sunLow, 'the controls: today\'s every 3rd (standing ' + c1.stillN + ' draws), a rule without the distance (taxi gap ' + c2.taxiGap + '), one under the ceiling, a sun line of 0 - all caught');
console.log('GATE SHMOVE: ' + (fails ? 'FAIL (' + fails + ')' : 'PASS'));
process.exit(fails ? 1 : 0);
