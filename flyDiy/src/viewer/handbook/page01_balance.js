/* Builder's handbook 01 - Balance.  Two chapters, each a stand-alone loop: good -> change to bad -> bad -> change back to
   good, with a SUCCESS and a FAIL stamp at the moment it works or fails. Principles only: no numbers on screen.
   Measured (genAidBalance on the official Cub, builds/cub_2026-09-20_corrected.json, wing station spec.wings[0].xLE, + aft;
   cBar 1.70 m):
     as built:            CG 0.664 m, NP 0.965 m, margin 17.7 %   (the game's band: comfortable 5 to 40 %)
     wing 0.8 m forward:  CG 0.487 m, NP 0.244 m, margin -14.3 %  (unstable: the neutral point ahead of the weight)
     wing 0.9 m back:     CG 0.842 m, NP 1.619 m, margin 45.7 %   (past the game's 40 % nose-heavy line)
   NOT MODELLED by the game's aids: the elevator running out of authority at a forward balance (it only warns). The
   nose-heavy take-off that cannot raise its nose is the handbook's picture (FAA PHAK, weight and balance: a forward centre
   of gravity needs more elevator to rotate and to flare), not a simulated outcome; the hedge crash is its picture too.
   Pictures: the Cub without its wing, and its wing with the struts, from one plane_shot profile (the wing slides). */
(function () {
  'use strict';
  const G = typeof window !== 'undefined' ? window : globalThis, SH = G.HANDBOOK_SHARED || (G.HANDBOOK_SHARED = {});
const AS_BUILT = { cg: 0.664, np: 0.965 }, FWD = { cg: 0.487, np: 0.244 }, HEAVY = { cg: 0.842, np: 1.619 };
const GREEN = '#8dbb55', RED = '#e0573a', AMBER = '#e6a13a';
const roll = [[0, 0], [0.5, 0], [2.1, 30], [3.6, 110], [5.1, 240], [6.6, 400], [9.05, 680], [12.4, 1062]];
const rollBad = [[0, 0], [0.5, 0], [2.1, 30], [3.6, 110], [5.1, 240], [6.6, 400], [8.1, 580], [8.75, 660], [8.9, 664]];
// the nose-over: pitch about the main wheels, and the offset (cqw of the plane box) that keeps the lowest point of the nose on
// the ground past -24 deg (measured on cub_side.webp's outline: [deg, dx, dy]); tips over to -63, settles at -60
const NOSE_TAB = [[0, 0.0, 0.0], [-1, 0.0, 0.0], [-2, 0.0, 0.0], [-3, 0.0, 0.0], [-4, 0.0, 0.0], [-5, 0.0, 0.0], [-6, 0.0, 0.0], [-7, 0.0, 0.0], [-8, 0.0, 0.0], [-9, 0.0, 0.0], [-10, 0.0, 0.0], [-11, 0.0, 0.0], [-12, 0.0, 0.0], [-13, 0.0, 0.0], [-14, 0.0, 0.0], [-15, 0.0, 0.0], [-16, 0.0, 0.0], [-17, 0.0, 0.0], [-18, 0.0, 0.0], [-19, 0.0, 0.0], [-20, 0.0, 0.0], [-21, 0.0, 0.0], [-22, 0.0, 0.0], [-23, 0.0, 0.0], [-24, 0.0, -0.14], [-25, -0.01, -0.51], [-26, -0.02, -0.88], [-27, -0.04, -1.25], [-28, -0.06, -1.61], [-29, -0.09, -1.98], [-30, -0.13, -2.35], [-31, -0.17, -2.71], [-32, -0.23, -3.08], [-33, -0.28, -3.44], [-34, -0.35, -3.8], [-35, -0.41, -4.16], [-36, -0.49, -4.52], [-37, -0.57, -4.88], [-38, -0.66, -5.24], [-39, -0.76, -5.59], [-40, -0.86, -5.95], [-41, -0.96, -6.3], [-42, -1.08, -6.65], [-43, -1.19, -7.0], [-44, -1.32, -7.34], [-45, -1.45, -7.69], [-46, -1.59, -8.03], [-47, -1.73, -8.37], [-48, -1.88, -8.7], [-49, -2.04, -9.04], [-50, -2.2, -9.37], [-51, -2.36, -9.7], [-52, -2.53, -10.02], [-53, -2.71, -10.34], [-54, -2.9, -10.66], [-55, -3.08, -10.98], [-56, -3.28, -11.29], [-57, -3.48, -11.6], [-58, -3.68, -11.9], [-59, -3.89, -12.21], [-60, -4.11, -12.5], [-61, -4.33, -12.8], [-62, -4.56, -13.09], [-63, -4.79, -13.37], [-64, -5.02, -13.66], [-65, -5.26, -13.93], [-66, -5.51, -14.21], [-67, -5.76, -14.48], [-68, -6.01, -14.74], [-69, -6.27, -15.0], [-70, -6.54, -15.26], [-71, -6.81, -15.51], [-72, -7.08, -15.76], [-73, -7.36, -16.0], [-74, -7.64, -16.24], [-75, -7.92, -16.47], [-76, -8.21, -16.7], [-77, -8.51, -16.92], [-78, -8.8, -17.13], [-79, -9.1, -17.35], [-80, -9.41, -17.55]];
const noseAt = th => { const k = Math.max(0, Math.min(NOSE_TAB.length - 1, -th)), i = Math.floor(k), f = k - i, A = NOSE_TAB[i], B = NOSE_TAB[Math.min(i + 1, NOSE_TAB.length - 1)];
  return [+(A[1] + (B[1] - A[1]) * f).toFixed(2), +(A[2] + (B[2] - A[2]) * f).toFixed(2)]; };
const NOSE_OVER = (a, th0 = 0) => { const P = [], Tp = [];
  const th = t => t <= .6 ? th0 + (-63 - th0) * Math.pow(t / .6, 1.7) : t <= .78 ? -63 + 5 * Math.sin((t - .6) / .18 * Math.PI / 2) : -58 - 2 * Math.sin(Math.min(1, (t - .78) / .2) * Math.PI / 2);
  for (let t = 0; t <= 1.0001; t += .05) { const v = +th(t).toFixed(2); P.push([+(a + t).toFixed(3), v]); Tp.push([+(a + t).toFixed(3), noseAt(v)]); }
  return { pitch: P, tip: [[0, [0, 0]], ...Tp] }; };
const TO_CRASH = NOSE_OVER(8.75, -9);
// the garage steps: the wing slides, the posts follow, the margin bar changes colour
const MOVE = (from, to, A, B, cA, cB, name) => ({ kind: 'fix', dur: 6, scene: 'garage', plane: 'cub', wing: from, ...A,
  barColors: [cA, cB], verdictAt: 3.6, name, mark: to < from ? '←' : '→', hand: { icon: 'slider' },
  keys: { pitch: [[0, 0]], slider: [[0, from], [1.0, from], [3.4, to]], wing: [[0, from], [1.0, from], [3.4, to]],
          cg: [[0, A.cg], [1.0, A.cg], [3.4, B.cg]], np: [[0, A.np], [1.0, A.np], [3.4, B.np]], bar: [[0, 0], [1.8, 0], [3.0, 1]] } });
const PICS = { picture: { w: 1551, le: 378, xle: 0.285, ppm: 216 }, wheels: '20.6% 96.6%',
  images: { body: 'cub_side_body.webp', wing: 'cub_side_wing.webp' }, planes: { cub: { body: 'body', wing: 'wing' } } };
const LEGEND = (barColor) => [
  { icon: 'cg', key: 'centre of gravity', def: 'the centre of the weight forces' },
  { icon: 'np', key: 'neutral point', def: "where a gust's extra lift pushes" },
  { icon: 'bar', color: barColor, key: 'margin', def: 'the gap between them' } ];
const GUST_IN = [[0, [130, 0]], [1.62, [30, 0]], [2.16, [8, 0]]];
const PAGE01A = { num: '01', short: 'Balance', title: 'Weight ahead of the lift', ...PICS, legend: LEGEND(GREEN),
  steps: [
    { kind: 'good', name: 'Stable', dur: 8, scene: 'flight', plane: 'cub', ...AS_BUILT, barColor: GREEN, verdictAt: 4.6,
      gust: { at: 1.2 }, ok: { at: 4.4, pos: 'r' }, hand: { icon: 'stick' },
      keys: { fly: [...GUST_IN, [3.06, [-16, -22]], [3.96, [-45, -12]], [4.86, [-80, -14]], [5.94, [-135, -14]], [8, [-240, -14]]],
              pitch: [[0, -10], [1.8, -10], [2.25, 0], [3.06, -14], [3.96, -8.5], [4.68, -10]],
              lift: [[0, .7], [1.98, .7], [2.52, 1.35], [3.42, .9], [4.32, .7]] } },
    MOVE(0, -0.8, AS_BUILT, FWD, GREEN, RED, 'Move the wing forward'),
    { kind: 'bad', name: 'Unstable', dur: 7.6, scene: 'flight', plane: 'cub', wing: -0.8, ...FWD, barColor: RED, verdictAt: 3.7,
      gust: { at: 1.2 }, fail: { at: 3.5, pos: 'r' }, hand: { icon: 'stick' },
      keys: { fly: [...GUST_IN, [3.06, [-6, -25]], [3.96, [-14, -70]], [4.86, [-18, -135]], [5.94, [-20, -200]]],
              pitch: [[[0, -10], [1.8, -10], [2.25, -1], [3.06, 12], [3.96, 35], [4.86, 70], [5.94, 110]], 'ease-in'],
              lift: [[0, .7], [1.98, .7], [2.7, 1.35]], arrows: [[0, 1], [3.6, 1], [4.32, 0]] } },
    MOVE(-0.8, 0, FWD, AS_BUILT, RED, GREEN, 'Move the wing back') ] };
const PAGE01B = { num: '01', short: 'Balance', title: 'Weight not too far ahead', ...PICS, legend: LEGEND(GREEN),
  steps: [
    { kind: 'good', name: 'Balanced', dur: 12.4, scene: 'ground', plane: 'cub', ...AS_BUILT, barColor: GREEN, verdictAt: 9.4,
      ok: { at: 9.2, pos: 'r' }, hand: { icon: 'stick' },
      keys: { roll, stick: [[0, 0], [1, 0], [1.5, 24]],
              pitch: [[0, 0], [4.3, 0], [5.1, 2.5]], up: [[0, 0], [4.3, 0], [5.5, -15], [6.9, -32], [9.05, -58], [12.4, -76]] } },
    MOVE(0, 0.9, AS_BUILT, HEAVY, GREEN, AMBER, 'Move the wing back'),
    { kind: 'warn', name: 'Nose heavy', dur: 12.4, scene: 'ground', plane: 'cub', wing: 0.9, ...HEAVY, barColor: AMBER, verdictAt: 9.0,
      crash: { at: 8.75 }, fail: { at: 8.75, pos: 'r' }, hand: { icon: 'stick' },
      keys: { roll: rollBad, fly: [[[0, [0, 0]], [7.6, [0, 0]], [8.75, [14, 0]]], 'ease-in-out'],
              stick: [[0, 0], [1, 0], [1.5, 24], [2.9, 24], [3.25, 6], [3.7, 26], [4.6, 26], [4.95, 6], [5.4, 26], [6.3, 26], [6.65, 6], [7.1, 26], [8, 26], [8.35, 6], [8.6, 26], [8.9, 26], [9.2, 0]],
              pitch: [[0, 0], [1.72, 0], [2.82, -10], [3.4, -10.3], [4.0, -7.4], [4.8, -10.5], [5.7, -7.3], [6.5, -10.5], [7.4, -7.2], [8.2, -9], ...TO_CRASH.pitch], tip: TO_CRASH.tip } },
    MOVE(0.9, 0, HEAVY, AS_BUILT, AMBER, GREEN, 'Move the wing forward') ] };
  (G.HANDBOOK_PAGES || (G.HANDBOOK_PAGES = [])).push(Object.assign(PAGE01A, { id: '01A', topic: 'build' }), Object.assign(PAGE01B, { id: '01B', topic: 'build' }));
  if (typeof module !== 'undefined') module.exports = { PAGE01A, PAGE01B };
})();
