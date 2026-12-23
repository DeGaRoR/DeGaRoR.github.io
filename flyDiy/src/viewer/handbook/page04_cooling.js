/* 04 - Engine cooling. Two chapters: climbs need big inlets; hot air needs to get out.
   Numbers (genCooling / genCoolRows and the fiche's own cases, genFichePages: the handbook Cub (CLAIMS.md) through the page's join, so
   spec.cooling is measured off the drawn cowl):
   04A - the six inlet rows (cw_apW, apH, pairW, pairH, scoopW, scoopH: the cowl's 'inlets' group) scaled together:
     as built (face 0.057 m2): hot climb (38 C, full power at the best climb speed, FAR 23.1043) 2.08 x the air it needs,
                               pass; oil 90 C climbing, 57 C cruising;
     inlets x 0.5 (0.018 m2):  hot climb 0.86 FAIL (cool.climb: under 1.00), oil 128 C (red line 118); cruise 1.65, 89 C.
   04B - the cowl's 'air and exhaust exit' (cw_exitGap): the Cub draws none (the model then takes its outlet as sized); a
     drawn exit is the air's only way out, in series with the inlet (62_gen_aero: mdot = 1 / sqrt(sum 1 / mdot_i^2)):
     gap 0.20 (exit 0.079 m2): hot climb 1.66 pass, oil 97 C; cruise 3.16, 63 C;
     gap 0.065 (0.026 m2):     hot climb 0.82 FAIL, oil 131 C; cruise 1.57, 91 C (fine) - 'limited by the outlet'.
     (a bigger exit costs drag: 186 against 112 cm2 of cooling drag area - the fiche's 'what it costs'; not shown here)
   The pictures of 04B are the fiche's own drawing, the nose cut open (fiche_physics.js coolNose, the 38 C climb's air: cool
   in, hot out, the band as wide as the air passed, the dashed box the air it needs), its labels taken off.
   The game does not stop or weaken an engine that runs hot: the needle and the garage's row are the whole consequence,
   so the page shows the needle in the red and no more. The dial runs 20 -> 140 C (green 40-118, red 118-140). */
(function () {
  'use strict';
  const G = typeof window !== 'undefined' ? window : globalThis, SH = G.HANDBOOK_SHARED || (G.HANDBOOK_SHARED = {});
const INLET_DEF = { icon: 'dot', color: '#e9e2d4', key: 'inlets', def: 'the openings in the nose that let air in to cool the engine' };
const EXIT_DEF = { icon: 'dot', color: '#e9e2d4', key: 'exit', def: 'the opening under the engine where the warmed air leaves' };
const OIL_DEF = { icon: 'dot', color: '#ea6a4a', key: 'oil', def: 'the engine\'s temperature gauge; the red end is too hot' };
const CGP4 = '29.6% 58%';
const DIAL = T => +((T - 20) / 120).toFixed(3);   // C -> 0..1 of the dial
const PICS_4A = { images: { cub: 'cub_side.webp', big: 'cub_inlet_big.webp', small: 'cub_inlet_small.webp' },
  planes: { cub: { img: 'cub' }, insBig: { img: 'big' }, insSmall: { img: 'small' }, swap: { w: 260, h: 260, img: 'big', fade: 'small' } } };
const PICS_4B = { images: { cub: 'cub_side.webp', big: 'nose_exit_big.webp', small: 'nose_exit_small.webp' },
  planes: { cub: { img: 'cub' }, insBig: { img: 'big' }, insSmall: { img: 'small' }, swap: { w: 700, h: 440, img: 'big', fade: 'small' } } };
// the garage: the cause, big, cross-fading (scene: 'face' a square close-up, 'cut' the fiche's nose cut)
const SWAP = (scene, from, to, name) => ({ kind: 'fix', dur: 6, scene, plane: 'swap', fade: from === 'big' ? 0 : 1, verdictAt: 3.6, name,
  mark: to === 'small' ? '→←' : '←→', hand: { icon: 'slider', ends: ['small', 'big'] },
  keys: { slider: [[0, from === 'big' ? 0 : -1], [1.0, from === 'big' ? 0 : -1], [3.4, to === 'big' ? 0 : -1]],
          fade: [[[0, from === 'big' ? 0 : 1], [1.0, from === 'big' ? 0 : 1], [3.4, to === 'big' ? 0 : 1]], 'ease-in-out'] } });
// cruise, then full power and the nose up into a climb: the bushes slow, the ground sinks away; the camera follows the plane.
// T = [cruise C, climb C] (the fiche's oil); gp the gauge's place
const CLIMB = (good, name, T, gp) => ({ kind: good ? 'good' : 'bad', name, dur: 10.5, scene: 'flight', earth: true, race: 'bushes',
  plane: 'cub', pivot: CGP4, gauge: { pos: gp }, verdictAt: good ? 7.9 : 6.4, hand: { icon: 'stick' },
  ...(good ? { ok: { at: 7.7, pos: 'r' } } : { fail: { at: 6.2, pos: 'r' }, crash: { at: 6.2 } }), inset: { plane: good ? 'insBig' : 'insSmall' },
  keys: { pitch: [[0, -10], [2.6, -10], [3.6, -1], [10.5, -1]], stick: [[0, 0], [2.6, 0], [3.0, 16], [3.9, 5]],
          pylon: [[[0, -2.6], [2.6, -1.0], [10.5, 2.4]], 'linear'],
          earth: [[[0, 0], [3.2, 0], [10.5, 0.22]], 'ease-in'],
          needle: [[[0, DIAL(T[0])], [3.0, DIAL(T[0])], [good ? 8.2 : 6.8, DIAL(T[1])], [10.5, DIAL(T[1] + 1)]], 'ease-in-out'],
          ...(good ? {} : { hot: [[0, 0], [6.2, 0], [6.45, 1], [6.9, .25], [7.35, 1], [7.8, .25], [8.25, 1], [8.7, .25], [9.15, 1], [9.6, .25], [10.05, 1]] }) } });
const PAGE04A = { num: '04', short: 'Cooling', title: 'Climbs need big inlets', ...PICS_4A, legend: [INLET_DEF, OIL_DEF],
  steps: [CLIMB(true, 'Big inlets', [57, 90], 'u'), SWAP('face', 'big', 'small', 'Shrink the inlets'),
          CLIMB(false, 'Small inlets', [89, 128], 'u'), SWAP('face', 'small', 'big', 'Grow the inlets')] };
const PAGE04B = { num: '04', short: 'Cooling', title: 'Hot air needs to get out', ...PICS_4B, legend: [EXIT_DEF, OIL_DEF],
  steps: [CLIMB(true, 'Big exit', [63, 97], 'uw'), SWAP('cut', 'big', 'small', 'Shrink the exit'),
          CLIMB(false, 'Small exit', [91, 131], 'uw'), SWAP('cut', 'small', 'big', 'Open the exit')] };
  (G.HANDBOOK_PAGES || (G.HANDBOOK_PAGES = [])).push(Object.assign(PAGE04A, { id: '04A', topic: 'build' }), Object.assign(PAGE04B, { id: '04B', topic: 'build' }));
  if (typeof module !== 'undefined') module.exports = { PAGE04A, PAGE04B };
})();
