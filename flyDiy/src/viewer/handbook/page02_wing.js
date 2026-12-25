/* Builder's handbook 02 - Wings.  Two chapters, each a stand-alone loop: good -> change to bad -> bad -> change back to
   good, with a SUCCESS and a FAIL stamp at the moment it works or fails. The loading screen shows a chapter for as long as
   it needs (the loop runs on) and may pick chapters at random. Principles only: no numbers on screen (they stay here, as the evidence);
   text kept to the title, the verdict names and the stamps.
   The order is reversed against page 01 on purpose: a side view cannot show a span, so the page shows the right plane,
   then the wing shortened in the garage (seen from above), then what the short wing does - the cause comes before the crash.
   Numbers: genShakedown on the official Cub (builds/cub_2026-09-20_corrected.json, spec.wings[0].span / cage.wgSpan):
     span 7 m:    take-off run 246 m, glide ratio (L/D) 6.5, stall 18.9 m/s
     span 10.7 m: take-off run 157 m, glide ratio 8.1,      stall 16.0 m/s   (as built)
   Glide distance = glide ratio x height: from 300 m, 1.95 km (7 m) and 2.43 km (10.7 m); the hedge stands at 2 km, the
   field runs from 2.05 to 2.6 km. The crashes (into the hedge past the strip, into the hedge short of the field) are the
   picture of the numbers, not a simulated outcome: the game does not grow hedges at runway ends. */
(function () {
  'use strict';
  const G = typeof window !== 'undefined' ? window : globalThis, SH = G.HANDBOOK_SHARED || (G.HANDBOOK_SHARED = {});
const roll = [[0, 0], [0.5, 0], [2.1, 30], [3.6, 110], [5.1, 240], [6.6, 400], [9.05, 680], [12.4, 1062]];
const rollBad = [[0, 0], [0.5, 0], [2.1, 30], [3.6, 110], [5.1, 240], [6.6, 400], [8.1, 580], [8.75, 660], [8.9, 664]];
const KM = x => 86 - 31.5 * x;             // km from where the engine stops -> cqw of the sky
const GLIDE = { ground: 86, field: [KM(2.05), KM(2.6)],
  marks: [{ x: 98, right: true, text: 'engine stops' }, { x: KM(2.05), text: 'field' }] };
// the nose-over: pitch about the main wheels, and the offset (cqw of the plane box) that keeps the lowest point of the nose on
// the ground past -24 deg (measured on cub_side.webp's outline: [deg, dx, dy]); tips over to -63, settles at -60
const NOSE_TAB = [[0, 0.0, 0.0], [-1, 0.0, 0.0], [-2, 0.0, 0.0], [-3, 0.0, 0.0], [-4, 0.0, 0.0], [-5, 0.0, 0.0], [-6, 0.0, 0.0], [-7, 0.0, 0.0], [-8, 0.0, 0.0], [-9, 0.0, 0.0], [-10, 0.0, 0.0], [-11, 0.0, 0.0], [-12, 0.0, 0.0], [-13, 0.0, 0.0], [-14, 0.0, 0.0], [-15, 0.0, 0.0], [-16, 0.0, 0.0], [-17, 0.0, 0.0], [-18, 0.0, 0.0], [-19, 0.0, 0.0], [-20, 0.0, 0.0], [-21, 0.0, 0.0], [-22, 0.0, 0.0], [-23, 0.0, 0.0], [-24, 0.0, -0.14], [-25, -0.01, -0.51], [-26, -0.02, -0.88], [-27, -0.04, -1.25], [-28, -0.06, -1.61], [-29, -0.09, -1.98], [-30, -0.13, -2.35], [-31, -0.17, -2.71], [-32, -0.23, -3.08], [-33, -0.28, -3.44], [-34, -0.35, -3.8], [-35, -0.41, -4.16], [-36, -0.49, -4.52], [-37, -0.57, -4.88], [-38, -0.66, -5.24], [-39, -0.76, -5.59], [-40, -0.86, -5.95], [-41, -0.96, -6.3], [-42, -1.08, -6.65], [-43, -1.19, -7.0], [-44, -1.32, -7.34], [-45, -1.45, -7.69], [-46, -1.59, -8.03], [-47, -1.73, -8.37], [-48, -1.88, -8.7], [-49, -2.04, -9.04], [-50, -2.2, -9.37], [-51, -2.36, -9.7], [-52, -2.53, -10.02], [-53, -2.71, -10.34], [-54, -2.9, -10.66], [-55, -3.08, -10.98], [-56, -3.28, -11.29], [-57, -3.48, -11.6], [-58, -3.68, -11.9], [-59, -3.89, -12.21], [-60, -4.11, -12.5], [-61, -4.33, -12.8], [-62, -4.56, -13.09], [-63, -4.79, -13.37], [-64, -5.02, -13.66], [-65, -5.26, -13.93], [-66, -5.51, -14.21], [-67, -5.76, -14.48], [-68, -6.01, -14.74], [-69, -6.27, -15.0], [-70, -6.54, -15.26], [-71, -6.81, -15.51], [-72, -7.08, -15.76], [-73, -7.36, -16.0], [-74, -7.64, -16.24], [-75, -7.92, -16.47], [-76, -8.21, -16.7], [-77, -8.51, -16.92], [-78, -8.8, -17.13], [-79, -9.1, -17.35], [-80, -9.41, -17.55]];
const noseAt = th => { const k = Math.max(0, Math.min(NOSE_TAB.length - 1, -th)), i = Math.floor(k), f = k - i, A = NOSE_TAB[i], B = NOSE_TAB[Math.min(i + 1, NOSE_TAB.length - 1)];
  return [+(A[1] + (B[1] - A[1]) * f).toFixed(2), +(A[2] + (B[2] - A[2]) * f).toFixed(2)]; };
const NOSE_OVER = (a, th0 = 0) => { const P = [], Tp = [];
  const th = t => t <= .6 ? th0 + (-63 - th0) * Math.pow(t / .6, 1.7) : t <= .78 ? -63 + 5 * Math.sin((t - .6) / .18 * Math.PI / 2) : -58 - 2 * Math.sin(Math.min(1, (t - .78) / .2) * Math.PI / 2);
  for (let t = 0; t <= 1.0001; t += .05) { const v = +th(t).toFixed(2); P.push([+(a + t).toFixed(3), v]); Tp.push([+(a + t).toFixed(3), noseAt(v)]); }
  return { pitch: P, tip: [[0, [0, 0]], ...Tp] }; };
const TO_CRASH = NOSE_OVER(8.75), GL_CRASH = NOSE_OVER(6.1, -2);
// the garage steps: the span slider, there and back
const SPAN = (from, to, name) => ({ kind: 'fix', dur: 6, scene: 'plan', plane: 'cubTop', span: from, verdictAt: 3.6, name, mark: to < from ? '→←' : '←→',
  hand: { icon: 'slider', ends: ['short', 'long'] },
  keys: { slider: [[0, from > to ? 0 : -1], [1.0, from > to ? 0 : -1], [3.4, from > to ? -1 : 0]], span: [[0, from], [1.0, from], [3.4, to]] } });
const SHORTEN = SPAN(10.7, 7, 'Shorten the wing'), LENGTHEN = SPAN(7, 10.7, 'Lengthen the wing');
const PICS = { picture: { w: 1551, le: 378, xle: 0.285, ppm: 216 }, wheels: '20.6% 96.6%',
  images: { side: 'cub_side.webp', top: 'cub_top.webp' },
  planes: { cub: { img: 'side' },
            cubTop: { top: { img: 'top', w: 1000, h: 647, c: 500, ppm: 93.37, semi: 5.35, root: 1.6, tip: 4.3, band: [137, 298],
                           marks: [{ span: 10.7, kind: 'good' }, { span: 7, kind: 'bad' }] } } } };
const SPAN_DEF = { icon: 'dot', color: '#e9e2d4', key: 'span', def: 'the length of the wing, tip to tip' };
const PAGE02A = { num: '02', short: 'Wings', title: 'Short strips need span', ...PICS, legend: [SPAN_DEF],
  steps: [
    { kind: 'good', name: 'Good wing', dur: 12.4, scene: 'ground', plane: 'cub', verdictAt: 9.4,
      ok: { at: 9.2, pos: 'r' }, hand: { icon: 'stick' }, inset: { plane: 'cubTop', span: 10.7 },
      keys: { roll, stick: [[0, 0], [1.8, 0], [2.3, -10], [4.0, -10], [4.4, 16], [5.2, 16], [5.8, 6]],
              pitch: [[0, 0], [2.2, 0], [3.0, -10], [4.1, -10], [4.9, -6]], up: [[0, 0], [4.3, 0], [5.5, -15], [6.9, -32], [9.05, -58], [12.4, -76]] } },
    SHORTEN,
    { kind: 'bad', name: 'Short wing', dur: 12.4, scene: 'ground', plane: 'cub', verdictAt: 9.0,
      crash: { at: 8.75 }, fail: { at: 8.75, pos: 'r' }, hand: { icon: 'stick' }, inset: { plane: 'cubTop', span: 7 },
      keys: { roll: rollBad, fly: [[[0, [0, 0]], [7.6, [0, 0]], [8.75, [14, 0]]], 'ease-in-out'],
              stick: [[0, 0], [2, 0], [2.5, -10], [4.2, -10], [4.6, 22], [5.3, 22], [5.7, -4], [6.2, -4], [6.6, 24], [7.3, 24], [7.6, 0], [7.9, 0], [8.2, 26], [8.8, 26], [9.1, 0]],
              pitch: [[0, 0], [2.4, 0], [3.4, -10], [4.4, -10], [5.1, -3], [5.7, -3], [6.1, -9], [6.6, -9], [7.3, -1], [7.7, -1], [8.0, -6], [8.2, -6], ...TO_CRASH.pitch], tip: TO_CRASH.tip } },
    LENGTHEN ] };
const PAGE02B = { num: '02', short: 'Wings', title: 'Good glides need span', ...PICS,
  legend: [SPAN_DEF],
  steps: [
    { kind: 'good', name: 'Good wing', dur: 10.4, scene: 'glide', plane: 'cub', glide: GLIDE, verdictAt: 6.3,
      ok: { at: 6.1, pos: 'r' }, hand: { icon: 'stick' }, inset: { plane: 'cubTop', span: 10.7 },
      keys: { path: [[0, [86, 12]], [5.6, [KM(2.43) + 5, 80.5]], [6.1, [KM(2.43), 86]], [6.9, [KM(2.43) - 2.5, 86]]],
              pitch: [[0, -12], [5.5, -12], [6.1, -1], [6.9, 0]] } },
    SHORTEN,
    { kind: 'bad', name: 'Short wing', dur: 10.4, scene: 'glide', plane: 'cub', glide: GLIDE, verdictAt: 6.3,
      crash: { at: 6.1 }, fail: { at: 6.1, pos: 'r' }, hand: { icon: 'stick' }, inset: { plane: 'cubTop', span: 7 },
      keys: { path: [[0, [86, 12]], [5.7, [KM(1.95) + 4, 81]], [6.1, [KM(1.95), 86]], [6.3, [KM(1.95) - 0.5, 86]]],
              pitch: [[0, -12], [5.6, -12], [6.0, -2], ...GL_CRASH.pitch], tip: GL_CRASH.tip } },
    LENGTHEN ] };


/* 02D - Long thin wings glide further. The same area, shaped long and thin or short and deep (the aspect ratio).
   Numbers (genShakedown, the handbook Cub (CLAIMS.md)): 10.7 x 1.7 m: glide ratio 8.1, take-off run 157 m, climb 2.96 m/s;
   7.5 x 2.43 m (the same area): glide ratio 6.1, take-off 148 m, climb 2.12 m/s. From 300 m: 2.43 km against 1.83 km
   (the field from 2.05 km). The crash short of the field is the picture of the numbers. */
const CHORD_DEF = { icon: 'dot', color: '#e9e2d4', key: 'chord', def: 'the depth of the wing, front to back' };
const PICS_C = { ...PICS, planes: { ...PICS.planes,
  cubTopC: { top: { ...PICS.planes.cubTop.top, chord: 1.7, marks: [{ span: 10.7, kind: 'good' }, { span: 7.5, kind: 'bad' }] } } } };
const THIN = [10.7, 1.7], STUBBY = [7.5, 2.43];
const SHAPE = (from, to, name) => ({ kind: 'fix', dur: 6, scene: 'plan', plane: 'cubTopC', span: from, verdictAt: 3.6, name, mark: to[0] < from[0] ? '→←' : '←→',
  hand: { icon: 'slider', ends: ['stubby', 'thin'] },
  keys: { slider: [[0, from[0] > to[0] ? 0 : -1], [1.0, from[0] > to[0] ? 0 : -1], [3.4, from[0] > to[0] ? -1 : 0]], span: [[0, from], [1.0, from], [3.4, to]] } });
const GL_CRASH_D = NOSE_OVER(6.0, -2);
const PAGE02D = { num: '02', short: 'Wings', title: 'Long thin wings glide further', ...PICS_C, legend: [SPAN_DEF, CHORD_DEF],
  steps: [
    { kind: 'good', name: 'Good wing', dur: 10.4, scene: 'glide', plane: 'cub', glide: GLIDE, verdictAt: 6.3,
      ok: { at: 6.1, pos: 'r' }, hand: { icon: 'stick' }, inset: { plane: 'cubTopC', span: THIN },
      keys: { path: [[0, [86, 12]], [5.6, [KM(2.43) + 5, 80.5]], [6.1, [KM(2.43), 86]], [6.9, [KM(2.43) - 2.5, 86]]],
              pitch: [[0, -12], [5.5, -12], [6.1, -1], [6.9, 0]] } },
    SHAPE(THIN, STUBBY, 'Shorten and widen the wing'),
    { kind: 'bad', name: 'Stubby wing', dur: 10.4, scene: 'glide', plane: 'cub', glide: GLIDE, verdictAt: 6.2,
      crash: { at: 6.0 }, fail: { at: 6.0, pos: 'r' }, hand: { icon: 'stick' }, inset: { plane: 'cubTopC', span: STUBBY },
      keys: { path: [[0, [86, 12]], [5.6, [KM(1.83) + 4, 81]], [6.0, [KM(1.83), 86]], [6.2, [KM(1.83) - 0.5, 86]]],
              pitch: [[0, -13], [5.5, -13], [5.9, -2], ...GL_CRASH_D.pitch], tip: GL_CRASH_D.tip } },
    SHAPE(STUBBY, THIN, 'Lengthen and narrow the wing') ] };


/* 02C - Fast planes need small wings. A race to a pylon against the ghost of the plane before the change.
   Numbers (genShakedown, the handbook Cub (CLAIMS.md)): 10.7 x 1.7 m: cruise 31.3 m/s, stall 16.0 m/s; 7 x 1.2 m: cruise 35.6 m/s,
   stall 21.8 m/s (and a take-off run of 333 m against 157: the price, page 02A). The race keeps the ratio of the cruise
   speeds (0.88). The pylon race is the picture of the numbers. */
const AREA_DEF = { icon: 'dot', color: '#e9e2d4', key: 'wing area', def: 'the size of the wing: its span times its chord' };
const PICS_S = { ...PICS, planes: { ...PICS.planes,
  cubTopS: { top: { ...PICS.planes.cubTop.top, chord: 1.7, marks: [{ span: 7, kind: 'good' }, { span: 10.7, kind: 'bad' }] } } } };
const SMALL = [7, 1.2], BIG = [10.7, 1.7], CGP = '29.6% 58%';
const SIZE = (from, to, name) => ({ kind: 'fix', dur: 6, scene: 'plan', plane: 'cubTopS', span: from, verdictAt: 3.6, name, mark: to[0] < from[0] ? '→←' : '←→',
  hand: { icon: 'slider', ends: ['small', 'big'] },
  keys: { slider: [[0, from[0] > to[0] ? 0 : -1], [1.0, from[0] > to[0] ? 0 : -1], [3.4, from[0] > to[0] ? -1 : 0]], span: [[0, from], [1.0, from], [3.4, to]] } });
// the camera follows the plane: the pylon comes in along the ground (plane lengths from its nose), the ghost drifts ahead or
// falls back by the speed difference (12 % of the distance flown)
const RACE_STEP = (good) => ({ kind: good ? 'good' : 'bad', name: good ? 'Good wing' : 'Big wing', dur: 8.5, scene: 'flight', earth: true, race: true,
  plane: 'cub', pivot: CGP, ghost: { plane: 'cub', pitch: -10, pivot: CGP }, verdictAt: 5.7, hand: { icon: 'stick' },
  ...(good ? { ok: { at: 5.5, pos: 'r' } } : { fail: { at: 5.5, pos: 'r' } }), inset: { plane: 'cubTopS', span: good ? SMALL : BIG },
  keys: { fly: [[0, [0, 0]]], pitch: [[0, -10]], stick: [[0, 0]],
          ghost: [[[0, [0, -70]], [0.5, [0, -70]], [5.5, [good ? 34 : -34, -70]], [8.5, [good ? 54 : -54, -70]]], 'linear'],
          pylon: [[[0, good ? -2.8 : -3.14], [0.5, good ? -2.8 : -3.14], [5.5, good ? 0 : -0.34], [8.5, good ? 1.68 : 1.34]], 'linear'] } });
const PAGE02C = { num: '02', short: 'Wings', title: 'Fast planes need small wings', ...PICS_S, legend: [AREA_DEF],
  steps: [RACE_STEP(true), SIZE(SMALL, BIG, 'Grow the wing'), RACE_STEP(false), SIZE(BIG, SMALL, 'Shrink the wing')] };
/* 02E - Dihedral levels the wings. Seen from the front: a gust lifts one wing; hands off the stick.
   Numbers (genDesignCheck, the handbook Cub (CLAIMS.md), spec.wings[0].dihedral / cage.wgDihedral; the garage allows 0 to 6 deg):
     6 deg: roll from sideslip (Clb) -0.13 (pass), spiral mode: a bank doubles in 122 s (pass: 'stable or slower than 20 s')
     0 deg: Clb -0.021 (pass, barely),            spiral: a bank doubles in 12.9 s (warn: 'a bank of 5 deg becomes 10 in
            12.9 s, then tightens into a spiral dive'); as built (1 deg) 15.2 s (warn).
   The game's spiral at 6 deg is nearly neutral, not strongly self-levelling: the roll back to level shows the sideslip's roll
   (six times the flat wing's), the handbook's picture of dihedral (FAA PHAK, lateral stability). The flat wing's roll-off is the
   spiral the check names, its time squeezed (13 s to double becomes 2 s): the tip strike is its picture, not a simulated outcome.
   Pictures: the handbook Cub (CLAIMS.md) with the dihedral at 6 and 0 deg, both through the page's own join, rendered by plane_shot (the
   front orthographic cut, the same box and scale: 130 px/m), cross-faded in the garage step. */
const DIHEDRAL = { icon: 'dot', color: '#e9e2d4', key: 'dihedral', def: 'the wings tilted up towards the tips, seen from the front' };
const FRONT = { w: 1395, h: 352 }, FPIV = '50% 53%';
const PICS_E = { images: { f6: 'cub_front6.webp', f0: 'cub_front0.webp' },
  planes: { front6: { img: 'f6' }, front0: { img: 'f0' },
            frontFade: { ...FRONT, img: 'f6', fade: 'f0', marks: [{ y: 35, kind: 'good' }, { y: 103, kind: 'bad' }] } } };
const TILT = (from, to, name) => ({ kind: 'fix', dur: 6, scene: 'frontplan', plane: 'frontFade', pivot: FPIV, fade: from ? 0 : 1, verdictAt: 3.6, name, mark: to < from ? '↓' : '↑',
  hand: { icon: 'slider', ends: ['flat', 'tilted'] },
  keys: { slider: [[0, from < to ? -1 : 0], [1.0, from < to ? -1 : 0], [3.4, from < to ? 0 : -1]],
          fade: [[[0, from ? 0 : 1], [1.0, from ? 0 : 1], [3.4, to ? 0 : 1]], 'ease-in-out'] } });
const GUST_E = { at: 0.3, x: 84, y: 2, angle: 180 };   // from below, under the right wing
const PAGE02E = { num: '02', short: 'Wings', title: 'Dihedral levels the wings', ...PICS_E, legend: [DIHEDRAL],
  steps: [
    { kind: 'good', name: 'Good wing', dur: 9, scene: 'front', earth: true, plane: 'front6', pivot: FPIV, verdictAt: 6.1,
      gust: GUST_E, ok: { at: 5.9, pos: 'r' }, hand: { icon: 'stick' },
      keys: { pitch: [[0, 0], [1.5, 0], [2.1, -20], [2.6, -23], [3.6, -14], [4.6, -5], [5.4, 1], [6.0, 0]],
              move: [[[0, [0, 0]], [1.8, [0, 0]], [3.2, [-0.03, 0.005]], [4.8, [-0.02, 0]], [6.0, [0, 0]]], 'ease-in-out'], stick: [[0, 0]] } },
    TILT(6, 0, 'Flatten the wing'),
    { kind: 'bad', name: 'Flat wing', dur: 9, scene: 'front', earth: true, plane: 'front0', pivot: FPIV, verdictAt: 4.8,
      gust: GUST_E, crash: { at: 4.6 }, fail: { at: 4.6, pos: 'r' }, hand: { icon: 'stick' },
      keys: { pitch: [[[0, 0], [1.5, 0], [2.1, -20], [2.6, -24], [3.2, -31], [3.8, -43], [4.3, -58], [4.6, -70], [4.85, -100], [5.0, -104]], 'linear'],
              move: [[[0, [0, 0]], [2.6, [0, 0]], [3.2, [-0.01, 0.005]], [3.8, [-0.03, 0.01]], [4.3, [-0.05, 0.02]], [4.6, [-0.06, 0.03]], [4.85, [-0.10, 0.466]], [5.0, [-0.11, 0.48]]], 'linear'],
              stick: [[0, 0]] } },
    TILT(0, 6, 'Tilt the wings up') ] };
  SH.p02 = { PICS, PAGE02A };   // page 05 races this take-off again
  (G.HANDBOOK_PAGES || (G.HANDBOOK_PAGES = [])).push(Object.assign(PAGE02A, { id: '02A', topic: 'build' }), Object.assign(PAGE02B, { id: '02B', topic: 'build' }), Object.assign(PAGE02C, { id: '02C', topic: 'build' }), Object.assign(PAGE02D, { id: '02D', topic: 'build' }), Object.assign(PAGE02E, { id: '02E', topic: 'build' }));
  if (typeof module !== 'undefined') module.exports = { PAGE02A, PAGE02B, PAGE02C, PAGE02D, PAGE02E };
})();
