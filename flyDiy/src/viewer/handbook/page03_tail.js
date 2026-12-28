/* Builder's handbook 03 - Tail.  Stand-alone looping chapters (good -> change to bad -> bad -> change back to good), with a
   SUCCESS and a FAIL stamp at the moment. Principles only: no numbers on screen (they stay here, as the evidence).
   Numbers: genDesignCheck on the official Cub (builds/cub_2026-09-20_corrected.json):
   A  tail length (spec.fuselage.tailArm and cage.boomLen together, the tail following): as built margin at the worst
      loading 0.039 (warn), tail power Vh 0.375 (pass); 1 m shorter (the picture's): margin 0.018 (warn), Vh 0.292 (warn),
      short-period damping 0.67 -> 0.62 (still pass), flare 1.07 x Vs (warn); 1.5 m shorter: the same verdicts. The tailplane moved 1.5 m forward on the same body
      (tail.place.dx -1.5): margin -0.025 FAIL ("below zero the aeroplane diverges in pitch: any bump grows").
      NOT PREDICTED by the game's check: the growing up-and-down. The swing the pilot feeds by chasing it, a little late
      (pilot-induced oscillation), is the handbook's picture (FAA PHAK: a less stable aeroplane is more sensitive in pitch;
      FAA AFH, porpoising) and the user's own flights with a short tail; the dive into the ground is its picture.
   B  tailplane size (tail.Sh x k, hSpan and hChord x sqrt k): as built flare 1.0 x Vs (pass), elevator Cm 0.168 (pass);
      half the area: flare 1.35 x Vs FAIL (full up elevator cannot reach the stall: it lands fast), elevator -0.004 FAIL.
      The nose-low touchdown, the bounce and the nose-over are the handbook's picture of a landing that cannot flare (FAA
      AFH, landing: a nose-low touchdown on the main wheels bounces; porpoising ends in a prop strike), not a simulated outcome.
   The card: the handbook Cub (the corrected official Cub, wingtip coloured, throttle moved in) - the only Cub of the
   handbook. Pictures: its profile; the same card with the boom 1 m shorter (fuselage.tailArm, cage.boomLen, tail.hX and
   tail.vX each -1 m) rendered by plane_shot and set at the same scale (220 px/m in the raw profiles) on the wheel line
   and the propeller tip (cub_side_short.webp); and its top view sliced twice (the boom between the wing and the tail scales; the tailplane's
   panels scale and its tips move). */
(function () {
  'use strict';
  const G = typeof window !== 'undefined' ? window : globalThis, SH = G.HANDBOOK_SHARED || (G.HANDBOOK_SHARED = {});
const NOSE_TAB = [[0, 0.0, 0.0], [-24, 0.0, -0.14], [-25, -0.01, -0.51], [-26, -0.02, -0.88], [-27, -0.04, -1.25], [-28, -0.06, -1.61], [-29, -0.09, -1.98], [-30, -0.13, -2.35], [-31, -0.17, -2.71], [-32, -0.23, -3.08], [-33, -0.28, -3.44], [-34, -0.35, -3.8], [-35, -0.41, -4.16], [-36, -0.49, -4.52], [-37, -0.57, -4.88], [-38, -0.66, -5.24], [-39, -0.76, -5.59], [-40, -0.86, -5.95], [-41, -0.96, -6.3], [-42, -1.08, -6.65], [-43, -1.19, -7.0], [-44, -1.32, -7.34], [-45, -1.45, -7.69], [-46, -1.59, -8.03], [-47, -1.73, -8.37], [-48, -1.88, -8.7], [-49, -2.04, -9.04], [-50, -2.2, -9.37], [-51, -2.36, -9.7], [-52, -2.53, -10.02], [-53, -2.71, -10.34], [-54, -2.9, -10.66], [-55, -3.08, -10.98], [-56, -3.28, -11.29], [-57, -3.48, -11.6], [-58, -3.68, -11.9], [-59, -3.89, -12.21], [-60, -4.11, -12.5], [-61, -4.33, -12.8], [-62, -4.56, -13.09], [-63, -4.79, -13.37], [-64, -5.02, -13.66]];
const noseAt = th => { if (th > -24) return [0, 0]; let A = NOSE_TAB[1]; for (const B of NOSE_TAB.slice(1)) { if (B[0] <= th) { const f = A[0] === B[0] ? 0 : (A[0] - th) / (A[0] - B[0]);
  return [+(A[1] + (B[1] - A[1]) * f).toFixed(2), +(A[2] + (B[2] - A[2]) * f).toFixed(2)]; } A = B; } return [A[1], A[2]]; };
const NOSE_OVER = (a, th0 = 0) => { const P = [], Tp = [];
  const th = t => t <= .6 ? th0 + (-63 - th0) * Math.pow(t / .6, 1.7) : t <= .78 ? -63 + 5 * Math.sin((t - .6) / .18 * Math.PI / 2) : -58 - 2 * Math.sin(Math.min(1, (t - .78) / .2) * Math.PI / 2);
  for (let t = 0; t <= 1.0001; t += .05) { const v = +th(t).toFixed(2); P.push([+(a + t).toFixed(3), v]); Tp.push([+(a + t).toFixed(3), noseAt(v)]); }
  return { pitch: P, tip: [[0, [0, 0]], ...Tp] }; };
const CGP = '29.6% 58%';                        // the flight pivot: the Cub's centre of gravity on the profile
const TOP = { img: 'top', w: 1000, h: 647, c: 500, ppm: 93.37 };
const PICS = { picture: { w: 1551, le: 378, xle: 0.285, ppm: 216 }, wheels: '20.6% 96.6%',
  images: { side: 'cub_side.webp', short: 'cub_side_short.webp', top: 'cub_top.webp' },
  planes: { cub: { img: 'side' }, cubShort: { img: 'short' },
            cubTopBoom: { top: { ...TOP, len: { band: [330, 505], markRow: 585, markX: [1.55, 1.95] },
                                 marks: [{ len: 0, kind: 'good' }, { len: -1, kind: 'bad' }] } },
            cubTopStab: { top: { ...TOP, semi: 1.42, root: 0.14, tip: 1.0, band: [512, 647],
                                 marks: [{ span: 2.84, kind: 'good' }, { span: 2.0, kind: 'bad' }] } } } };
const TAILPLANE = { icon: 'dot', color: '#e9e2d4', key: 'tailplane', def: 'the small wing at the back; its hinged part, the elevator, lifts the nose' };
const ARM = { icon: 'dot', color: '#e9e2d4', key: 'tail length', def: 'how far the tailplane sits behind the wing' };
// the garage steps (top view): the tail's length, the tailplane's size
const LEN = (from, to, name) => ({ kind: 'fix', dur: 6, scene: 'plan', plane: 'cubTopBoom', len: from, verdictAt: 3.6, name, mark: to < from ? '↑' : '↓',
  hand: { icon: 'slider', ends: ['short', 'long'] },
  keys: { slider: [[0, from < to ? -1 : 0], [1.0, from < to ? -1 : 0], [3.4, from < to ? 0 : -1]], len: [[0, from], [1.0, from], [3.4, to]] } });
const STAB = (from, to, name) => ({ kind: 'fix', dur: 6, scene: 'plan', plane: 'cubTopStab', span: from, verdictAt: 3.6, name, mark: to < from ? '→←' : '←→',
  hand: { icon: 'slider', ends: ['small', 'big'] },
  keys: { slider: [[0, from < to ? -1 : 0], [1.0, from < to ? -1 : 0], [3.4, from < to ? 0 : -1]], span: [[0, from], [1.0, from], [3.4, to]] } });
const GUST_IN = [[0, [130, 0]], [1.62, [30, 0]], [2.16, [8, 0]]];
const PAGE03A = { num: '03', short: 'Tail', title: 'Steady flight needs a long tail', ...PICS, legend: [ARM, TAILPLANE],
  steps: [
    { kind: 'good', name: 'Good tail', dur: 9, scene: 'flight', earth: true, plane: 'cub', pivot: CGP, verdictAt: 6.1,
      gust: { at: 1.2 }, ok: { at: 5.9, pos: 'r' }, hand: { icon: 'stick' }, inset: { plane: 'cubTopBoom', len: 0 },
      keys: { fly: [[...GUST_IN, [2.9, [3, -9]], [3.7, [-2, 5]], [4.5, [-6, -3]], [5.3, [-10, 1]], [6.1, [-24, 1]], [9, [-125, 6]]], 'linear'],
              pitch: [[0, -10], [1.8, -10], [2.3, -3], [3.1, -15], [3.9, -7.5], [4.7, -11.5], [5.5, -9.4], [6.2, -10]], stick: [[0, 0]] } },
    LEN(0, -1, 'Shorten the tail'),
    { kind: 'bad', name: 'Short tail', dur: 9, scene: 'flight', earth: true, plane: 'cubShort', pivot: CGP, verdictAt: 6.75,
      gust: { at: 1.2 }, crash: { at: 6.55 }, fail: { at: 6.55, pos: 'r' }, hand: { icon: 'stick' }, inset: { plane: 'cubTopBoom', len: -1 },
      keys: { fly: [[...GUST_IN, [2.6, [7, -8]], [3.3, [6, 8]], [4.0, [5, -13]], [4.7, [4, 13]], [5.4, [3, -18]], [6.0, [2, 20]], [6.55, [1, 63]]], 'ease-in-out'],
              pitch: [[0, -10], [1.8, -10], [2.3, -3], [3.0, -18], [3.7, 0], [4.4, -25], [5.1, 7], [5.8, -36], [6.55, -55]],
              stick: [[0, 0], [2.5, 0], [2.9, -10], [3.4, 15], [4.1, -18], [4.8, 22], [5.5, -26], [6.1, 26], [6.55, 26], [7.2, 0]] } },
    LEN(-1, 0, 'Lengthen the tail') ] };
// the landing: the runway comes in from the left (roll < 0: the threshold is still ahead), the flare, the touchdown
const APPROACH = [[0, -560], [5.0, -130]];
const B_CRASH = NOSE_OVER(6.85, -13);
const PAGE03B = { num: '03', short: 'Tail', title: 'Flares need a big tailplane', ...PICS, legend: [TAILPLANE],
  steps: [
    { kind: 'good', name: 'Good tailplane', dur: 11.4, scene: 'ground', plane: 'cub', verdictAt: 6.7,
      ok: { at: 6.5, pos: 'r' }, hand: { icon: 'stick' }, inset: { plane: 'cubTopStab', span: 2.84 },
      keys: { roll: [...APPROACH, [6.4, -40], [7.4, 0], [8.4, 33], [9.4, 50], [10.4, 57], [11.4, 59]],
              up: [[[0, -80], [5.0, -9], [5.7, -2.5], [6.4, 0]], 'linear'],
              pitch: [[0, -12], [4.9, -12], [6.3, 0]], stick: [[0, 0], [4.7, 0], [5.6, 18], [8.4, 18], [9.2, 8]] } },
    STAB(2.84, 2.0, 'Shrink the tailplane'),
    { kind: 'bad', name: 'Small tailplane', dur: 11.4, scene: 'ground', plane: 'cub', verdictAt: 7.05,
      crash: { at: 6.85 }, fail: { at: 6.85, pos: 'r' }, hand: { icon: 'stick' }, inset: { plane: 'cubTopStab', span: 2.0 },
      keys: { roll: [...APPROACH, [5.9, -62], [6.85, -4], [7.05, 0], [7.3, 1]],
              up: [[[0, -80], [5.0, -9], [5.9, 0], [6.05, -7], [6.2, -11], [6.35, -12], [6.5, -11], [6.65, -7], [6.85, 0]], 'linear'],
              pitch: [[0, -12], [4.9, -12], [5.6, -8], [5.9, -7], [6.3, -3.5], [6.85, -13], ...B_CRASH.pitch], tip: B_CRASH.tip,
              stick: [[0, 0], [4.7, 0], [5.4, 26], [7.2, 26], [7.6, 0]] } },
    STAB(2.0, 2.84, 'Grow the tailplane') ] };
/* 03C - Crosswinds need a big fin. Seen from above: a wind across the runway; the plane crabs into it on the approach, and
   the rudder (the fin's hinged part) swings the nose straight just before the wheels touch.
   Numbers (genDesignCheck, the handbook Cub (CLAIMS.md), cage.finHeight and cage.finChord x 0.5 through the page's own join: the fin and
   its rudder a quarter of the area): as built, full rudder holds a 13.6 kt crosswind (pass; the rule asks 6.2 kt, FAR 23.233);
   the small fin holds 9.0 kt (pass) and fails the tail volume (Vv 0.007, fail < 0.012: 'the fin is too small or too close').
   Fin x 0.7: 12.6 kt; x 0.35: 10.3 kt; x 0.12 (the full fin cut to an eighth): 4.6 kt (warn). The page's wind is one the big fin
   holds and the small one cannot (between 9 and 13.6 kt; no number on screen). The landing crabbed, the swerve and the
   ground loop are the handbook's picture of a crosswind beyond the rudder (FAA AFH, crosswind landings; ground loop), not
   a simulated outcome.
   Pictures: the top view; the side view without its fin and the fin as its own layer (plane_shot --hide fin, the same frame,
   keyed and cut: the fin scales about its root); three pictures. */
const SIDE_F = { img: 'nofin', fin: { img: 'fin', origin: '90.59% 71.91%' } };
const PICS_F = { picture: PICS.picture, wheels: PICS.wheels,
  images: { top: 'cub_top.webp', nofin: 'cub_side_nofin.webp', fin: 'cub_side_fin.webp' },
  planes: { top: { img: 'top' }, finned: { ...SIDE_F, crop: [60, 22, 100, 86], pw: 1551, ph: 591 },
            finGarage: { ...SIDE_F, ticks: [{ x: [99.5, 104], y: 33.84, kind: 'good' }, { x: [99.5, 104], y: 52.88, kind: 'bad' }] } } };
const FIN_DEF = { icon: 'dot', color: '#e9e2d4', key: 'fin', def: 'the upright surface at the tail; its hinged part, the rudder, swings the nose left and right' };
const XW_DEF = { icon: 'dot', color: '#e9e2d4', key: 'crosswind', def: 'wind blowing across the runway' };
const FIN = (from, to, name) => ({ kind: 'fix', dur: 6, scene: 'garage', plane: 'finGarage', fin: from, verdictAt: 3.6, name, mark: to < from ? '↓' : '↑',
  hand: { icon: 'slider', ends: ['small', 'big'] },
  keys: { slider: [[0, from < to ? -1 : 0], [1.0, from < to ? -1 : 0], [3.4, from < to ? 0 : -1]], fin: [[0, from], [1.0, from], [3.4, to]] } });
// the approach: the runway comes down the screen (plane widths); the threshold passes under the plane at 3.6 s, the wheels touch at 4.2
const APP_RWY = [[0, 0], [4.2, 9.7]], WIND = [[0, 0], [10, 140]], SHADOW = [[0, [14, 22]], [4.2, [0, 0]]];
const XW_PIV = '50% 28%';
const PAGE03C = { num: '03', short: 'Tail', title: 'Crosswinds need a big fin', ...PICS_F, legend: [FIN_DEF, XW_DEF],
  steps: [
    { kind: 'good', name: 'Good fin', dur: 10, scene: 'xwind', xwind: true, shadow: true, plane: 'top', pivot: XW_PIV, verdictAt: 5.6,
      ok: { at: 5.4, pos: 'r' }, hand: { icon: 'stick' }, inset: { plane: 'finned', fin: 1 },
      keys: { rwy: [[...APP_RWY, [5.4, 11.9], [6.6, 13.3], [7.8, 14.2], [10, 14.6]], 'ease-out'], wind: WIND, shadow: [SHADOW, 'ease-in'],
              pitch: [[0, -14], [3.3, -14], [4.0, 0]], move: [[0, [0, 0]]], stick: [[0, 0]] } },
    FIN(1, 0.5, 'Shrink the fin'),
    { kind: 'bad', name: 'Small fin', dur: 10, scene: 'xwind', xwind: true, shadow: true, plane: 'top', pivot: XW_PIV, verdictAt: 5.9,
      crash: { at: 5.7 }, fail: { at: 5.7, pos: 'r' }, hand: { icon: 'stick' }, inset: { plane: 'finned', fin: 0.5 },
      keys: { rwy: [[...APP_RWY, [5.0, 11.2], [5.7, 12.1], [6.4, 12.6], [7.0, 12.75]], 'ease-out'], wind: WIND, shadow: [SHADOW, 'ease-in'],
              pitch: [[[0, -14], [3.3, -14], [4.0, -8], [4.2, -8], [4.8, -20], [5.3, -55], [5.7, -115], [6.1, -175], [6.6, -205], [7.0, -212]], 'linear'],
              move: [[[0, [0, 0]], [4.2, [0, 0]], [4.8, [-0.08, 0]], [5.3, [-0.32, 0.02]], [5.7, [-0.66, 0.05]], [6.1, [-0.95, 0.08]], [6.6, [-1.12, 0.1]], [7.0, [-1.16, 0.1]]], 'linear'],
              stick: [[0, 0]] } },
    FIN(0.5, 1, 'Grow the fin') ] };
  (G.HANDBOOK_PAGES || (G.HANDBOOK_PAGES = [])).push(Object.assign(PAGE03A, { id: '03A', topic: 'build' }), Object.assign(PAGE03B, { id: '03B', topic: 'build' }), Object.assign(PAGE03C, { id: '03C', topic: 'build' }));
  if (typeof module !== 'undefined') module.exports = { PAGE03A, PAGE03B, PAGE03C };
})();
