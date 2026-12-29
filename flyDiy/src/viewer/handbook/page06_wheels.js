/* 06 - Wheels. Two chapters: taildraggers need the wheels ahead; nose wheels need the mains behind.
   Numbers (genDesignAids aid.stance, the angle between the vertical through the main wheels and the line to the CG, in the
   design frame; the garage's band: a taildragger's mains 12-25 deg ahead of the CG - 'nose-over under 12'; a tricycle's
   15-25 deg behind - 'it sits on its tail when loaded aft under 15'):
   06A - the Cub (the handbook Cub (CLAIMS.md) through the join): as built 12.96 deg (pass, noseOver 22.8); the mains 0.25 m aft
         (s1AxZ) 2.17 deg, warn ('the mains 0.22 m forward'). The game's physics noses a taildragger over by itself when the
         wheels stop and the CG keeps going; the braking roll-out is the picture of the row, not a timed simulation.
         Pictures: plane_shot profiles of both cards (the variant's own ground attitude, shifted onto the base's ground
         line); the CG mapped from the stance row (1.26 m over the contact, the attitude 11.2 deg tail-down) to 28.3 % /
         53.5 % of the picture in both. The nose-over table of the mains-aft picture measured as page 02's (the propeller
         touches at -23 deg against -24 as built).
   06B - the Cessna 172R (official): as built 24.97 deg, warn - for its nose wheel's share, 0.33 against the band's 8-20 %
         (the game asks the mains aft; a code-against-handbook point, reported); the mains 0.35 m forward 9.82 deg, warn
         ('the mains 0.11 m aft'). The tip-back is the row's own words ('sits on its tail when loaded aft'): the CG moved
         aft by 0.33 m (a loaded back seat and baggage: about a C172's CG range) passes the forward mains and not the
         built ones. Pictures: both profiles (187 px/m, the mains at 33.8 and 29.5 %, the ground 89.17 %); the CG at
         27.3 % / 53.0 % from the row (1.14 m over the contact); the tail touches at 8.25 deg nose-up. */
(function () {
  'use strict';
  const G = typeof window !== 'undefined' ? window : globalThis, SH = G.HANDBOOK_SHARED || (G.HANDBOOK_SHARED = {});
const MAINS_DEF = { icon: 'dot', color: '#e9e2d4', key: 'main wheels', def: 'the two big wheels that carry the weight' };
const CG6_DEF = { icon: 'cg', key: 'centre of gravity', def: 'the centre of the weight forces' };
const NOSE_TAB_AFT = [[0, 0.0, 0.0], [-1, 0.0, 0.0], [-2, 0.0, 0.0], [-3, 0.0, 0.0], [-4, 0.0, 0.0], [-5, 0.0, 0.0], [-6, 0.0, 0.0], [-7, 0.0, 0.0], [-8, 0.0, 0.0], [-9, 0.0, 0.0], [-10, 0.0, 0.0], [-11, 0.0, 0.0], [-12, 0.0, 0.0], [-13, 0.0, 0.0], [-14, 0.0, 0.0], [-15, 0.0, 0.0], [-16, 0.0, 0.0], [-17, 0.0, 0.0], [-18, 0.0, 0.0], [-19, 0.0, 0.0], [-20, 0.0, 0.0], [-21, 0.0, 0.0], [-22, 0.0, 0.0], [-23, 0.0, 0.0], [-24, -0.01, -0.43], [-25, -0.03, -0.87], [-26, -0.06, -1.3], [-27, -0.09, -1.74], [-28, -0.13, -2.17], [-29, -0.18, -2.6], [-30, -0.24, -3.03], [-31, -0.3, -3.46], [-32, -0.37, -3.89], [-33, -0.45, -4.32], [-34, -0.54, -4.75], [-35, -0.63, -5.17], [-36, -0.73, -5.6], [-37, -0.84, -6.02], [-38, -0.96, -6.44], [-39, -1.08, -6.85], [-40, -1.21, -7.27], [-41, -1.35, -7.68], [-42, -1.5, -8.09], [-43, -1.65, -8.5], [-44, -1.81, -8.9], [-45, -1.97, -9.31], [-46, -2.15, -9.71], [-47, -2.33, -10.1], [-48, -2.51, -10.49], [-49, -2.71, -10.88], [-50, -2.91, -11.27], [-51, -3.12, -11.65], [-52, -3.33, -12.03], [-53, -3.55, -12.41], [-54, -3.78, -12.78], [-55, -4.01, -13.14], [-56, -4.25, -13.51], [-57, -4.5, -13.87], [-58, -4.75, -14.22], [-59, -5.01, -14.57], [-60, -5.27, -14.92], [-61, -5.54, -15.26], [-62, -5.82, -15.59], [-63, -6.1, -15.92], [-64, -6.39, -16.25], [-65, -6.69, -16.57], [-66, -6.98, -16.89], [-67, -7.29, -17.2], [-68, -7.6, -17.5], [-69, -7.91, -17.8]];
// the nose-over (page 02's, on a given table): pitch about the main wheels, the offset that keeps the nose on the ground
const noseOverOn = (TAB, a, th0 = 0) => { const at = th => { const k = Math.max(0, Math.min(TAB.length - 1, -th)), i = Math.floor(k), f = k - i, A = TAB[i], B = TAB[Math.min(i + 1, TAB.length - 1)];
    return [+(A[1] + (B[1] - A[1]) * f).toFixed(2), +(A[2] + (B[2] - A[2]) * f).toFixed(2)]; };
  const P = [], Tp = [];
  const th = t => t <= .6 ? th0 + (-63 - th0) * Math.pow(t / .6, 1.7) : t <= .78 ? -63 + 5 * Math.sin((t - .6) / .18 * Math.PI / 2) : -58 - 2 * Math.sin(Math.min(1, (t - .78) / .2) * Math.PI / 2);
  for (let t = 0; t <= 1.0001; t += .05) { const v = +th(t).toFixed(2); P.push([+(a + t).toFixed(3), v]); Tp.push([+(a + t).toFixed(3), at(v)]); }
  return { pitch: P, tip: [[0, [0, 0]], ...Tp] }; };
const PICS_6A = { picture: { w: 1551, le: 378, xle: 0.285, ppm: 216 }, wheels: '20.97% 96.62%',
  images: { side: 'cub_side.webp', aft: 'cub_side_aft.webp' },
  planes: { cub: { img: 'side' }, aft: { img: 'aft' }, gear: { w: 1551, h: 591, img: 'side', fade: 'aft' } } };
const CG6A = [28.3, 53.5], PIV_OK = '20.97% 96.62%', PIV_AFT = '24.27% 96.62%';
const ROLLOUT = [[0, 0], [1, 73], [2, 133], [3, 180], [4, 213], [5, 233], [6, 240], [9, 240]];
const OVER_AFT = noseOverOn(NOSE_TAB_AFT, 2.4, -11);
const GEAR6 = (from, to, name) => ({ kind: 'fix', dur: 6, scene: 'garage', plane: 'gear', pivot: '22.6% 96.62%', dot: CG6A, fade: from === 'ahead' ? 0 : 1,
  verdictAt: 3.6, name, mark: to === 'back' ? '→' : '←', hand: { icon: 'slider', ends: ['ahead', 'back'] },
  keys: { slider: [[0, from === 'ahead' ? -1 : 0], [1.0, from === 'ahead' ? -1 : 0], [3.4, to === 'ahead' ? -1 : 0]],
          fade: [[[0, from === 'ahead' ? 0 : 1], [1.0, from === 'ahead' ? 0 : 1], [3.4, to === 'ahead' ? 0 : 1]], 'ease-in-out'] } });
const PAGE06A = { num: '06', short: 'Wheels', title: 'Taildraggers need the wheels ahead', ...PICS_6A, legend: [MAINS_DEF, CG6_DEF],
  steps: [
    { kind: 'good', name: 'Wheels ahead', dur: 9, scene: 'ground', plane: 'cub', pivot: PIV_OK, dot: CG6A, verdictAt: 6.4,
      ok: { at: 6.2, pos: 'r' }, hand: { icon: 'stick' },
      keys: { roll: [ROLLOUT, 'ease-out'], stick: [[0, -8], [2, -8], [2.8, 16], [6, 16], [6.6, 4]],
              pitch: [[0, -11], [2.0, -11], [3.6, 0]] } },
    GEAR6('ahead', 'back', 'Move the wheels back'),
    { kind: 'bad', name: 'Wheels too far back', dur: 9, scene: 'ground', plane: 'aft', pivot: PIV_AFT, dot: CG6A, verdictAt: 2.9,
      crash: { at: 2.65 }, fail: { at: 2.65, pos: 'r' }, hand: { icon: 'stick' },
      keys: { roll: [[[0, 0], [1, 73], [2, 133], [2.4, 150], [2.65, 158], [3.0, 162], [3.2, 163]], 'linear'], stick: [[0, -8], [2, -8], [2.4, 16], [3.4, 22]],
              pitch: [[[0, -11], [2.4, -11], ...OVER_AFT.pitch.slice(1)], 'linear'], tip: OVER_AFT.tip } },
    GEAR6('back', 'ahead', 'Move the wheels forward') ] };
/* 06B: the Cessna on the ramp, the back seat and the baggage loaded: the CG goes aft */
const PICS_6B = { picture: { w: 1551, le: 0, xle: 0, ppm: 187 }, wheels: '33.8% 89.17%',
  images: { c: 'c172_side.webp', f: 'c172_side_fwd.webp' },
  planes: { c172: { img: 'c' }, fwd: { img: 'f' }, gear: { w: 1551, h: 591, img: 'c', fade: 'f' } } };
const CG6B = [27.3, 53.0], LOAD = 4.0;   // the CG's travel, % of the picture (0.33 m)
const LOADED = (good) => ({ kind: good ? 'good' : 'bad', name: good ? 'Mains well behind' : 'Mains too far forward', dur: 9, scene: 'garage', wide: true,
  plane: good ? 'c172' : 'fwd', pivot: good ? '33.8% 89.17%' : '29.52% 89.17%', dot: CG6B, verdictAt: good ? 6.4 : 4.4,
  ...(good ? { ok: { at: 6.2, pos: 'r' } } : { fail: { at: 4.15, pos: 'r' }, crash: { at: 4.15 } }), hand: { icon: 'slider', ends: ['empty', 'loaded'] },
  keys: { slider: [[0, -1], [1.0, -1], [5.6, 0]],
          dot: [[[0, [0, 0]], [1.0, [0, 0]], [5.6, [LOAD, 0]]], 'linear'],
          ...(good ? {} : { pitch: [[[0, 0], [3.6, 0], [4.15, 8.25], [4.4, 7.2], [4.6, 8.25], [4.75, 7.9], [4.9, 8.25]], 'ease-in'] }) } });
const GEAR6B = (from, to, name) => ({ kind: 'fix', dur: 6, scene: 'garage', wide: true, plane: 'gear', pivot: '31.6% 89.17%', dot: CG6B, fade: from === 'back' ? 0 : 1,
  verdictAt: 3.6, name, mark: to === 'fwd' ? '←' : '→', hand: { icon: 'slider', ends: ['ahead', 'back'] },
  keys: { slider: [[0, from === 'back' ? 0 : -1], [1.0, from === 'back' ? 0 : -1], [3.4, to === 'back' ? 0 : -1]],
          fade: [[[0, from === 'back' ? 0 : 1], [1.0, from === 'back' ? 0 : 1], [3.4, to === 'back' ? 0 : 1]], 'ease-in-out'] } });
const PAGE06B = { num: '06', short: 'Wheels', title: 'Nose wheels need the mains behind', ...PICS_6B, legend: [MAINS_DEF, CG6_DEF],
  steps: [LOADED(true), GEAR6B('back', 'fwd', 'Move the wheels forward'), LOADED(false), GEAR6B('fwd', 'back', 'Move the wheels back')] };
  (G.HANDBOOK_PAGES || (G.HANDBOOK_PAGES = [])).push(Object.assign(PAGE06A, { id: '06A', topic: 'build' }), Object.assign(PAGE06B, { id: '06B', topic: 'build' }));
  if (typeof module !== 'undefined') module.exports = { PAGE06A, PAGE06B };
})();
