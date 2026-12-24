/* 05 - Materials. Two chapters: light planes take off sooner; build the wing for the weight.
   Numbers (genShakedown / genDesignCheck, the handbook Cub (CLAIMS.md) through the page's join; the garage's 'Construction' tile,
   cage.intCons, and its 'Wing structure' tile, cage.wgCons):
   05A - Construction 'Aluminium tube' (bolted 6061 tube under fabric, the ultralight's): 396 kg empty, take-off run 95 m,
         climb 3.74 m/s; 'Aluminium' (riveted sheet, a stressed skin): 514 kg, 179 m, 2.96 m/s. (As built, 'Steel tube':
         476 kg, 157 m.) Neither fails a garage row (the lighter body moves the CG aft: the ground stance drops to a warn).
         The race to the hedge reuses page 02A's take-off (157 against 246 m there, 95 against 179 m here): the hedge is the
         picture of the numbers, not a simulated outcome.
   05B - Wing structure 'Foot-launch D-tube' (the garage: 'hang-glider light; built for ~250 kg - heavier, it breaks'):
         427 kg, take-off 108 m, and no garage row fails - but its members are certified for 250 kg, so on the Cub it breaks
         where its physics says: the garage's destroy bench folds its spar at the root at 3.7 g (60_gen_spec, the dtube note;
         GATE LIGHTWING), under the 3.8 g a normal-category aeroplane must hold. The sturdy wing (as built) holds past it.
         Its springs are half as stiff (k x 0.5): the garage step's wobble. The pull-up is the picture of the bench's load;
         the fold is what the bench shows (the spar folding at its root), drawn on the fiche's front view. */
(function () {
  'use strict';
  const G = typeof window !== 'undefined' ? window : globalThis, SH = G.HANDBOOK_SHARED || (G.HANDBOOK_SHARED = {});
  const { PICS, PAGE02A } = SH.p02;   // 05A races 02A's take-off
const TUBE_DEF = { icon: 'dot', color: '#e9e2d4', key: 'aluminium tube', def: 'a frame of bolted tubes covered in fabric' };
const SHEET_DEF = { icon: 'dot', color: '#e9e2d4', key: 'aluminium', def: 'a shell of riveted aluminium sheet' };
const UL_DEF = { icon: 'dot', color: '#e9e2d4', key: 'ultralight wing', def: 'the garage\'s foot-launch wing, built for a plane a fraction of the weight' };
const KG5 = kg => +((kg - 300) / 250).toFixed(3);   // the weight dial: 300 -> 550 kg
const W5 = { tube: KG5(396), sheet: KG5(514) };
const PICS_5A = { picture: PICS.picture, wheels: PICS.wheels, images: { side: 'cub_side.webp' }, planes: { cub: { img: 'side' } } };
const WGAUGE = { label: 'weight', pos: 'l' };
const BUILD5 = (from, to, name) => ({ kind: 'fix', dur: 6, scene: 'garage', plane: 'cub', verdictAt: 3.6, name, mark: '⇄', gauge: WGAUGE,
  hand: { icon: 'slider', ends: ['tube', 'sheet'] },
  keys: { slider: [[0, from === 'tube' ? -1 : 0], [1.0, from === 'tube' ? -1 : 0], [3.4, to === 'tube' ? -1 : 0]],
          needle: [[[0, W5[from]], [1.0, W5[from]], [3.4, W5[to]]], 'ease-in-out'] } });
const PAGE05A = { num: '05', short: 'Materials', title: 'Light planes take off sooner', ...PICS_5A, legend: [TUBE_DEF, SHEET_DEF],
  steps: [{ ...PAGE02A.steps[0], name: 'Light build', inset: null, gauge: WGAUGE, needle: W5.tube },
          BUILD5('tube', 'sheet', 'Build it in aluminium sheet'),
          { ...PAGE02A.steps[2], name: 'Heavy build', inset: null, gauge: WGAUGE, needle: W5.sheet },
          BUILD5('sheet', 'tube', 'Build it in aluminium tube')] };
/* 05B: the front view, the wing in two panels that fold at their roots (cub_fbody: the body, the struts and the centre
   section; cub_fwingL / R: the panels; the roots at 46.34 / 53.66 % across, 26 % down) */
const FPIV5 = '50% 53%';
const PICS_5B = { images: { fb: 'cub_front_body.webp', fl: 'cub_front_wingL.webp', fr: 'cub_front_wingR.webp' },
  planes: { front: { img: 'fb', fold: { l: 'fl', r: 'fr', root: [46.34, 53.66, 26.01] } } } };
const WOBBLE = { light: [[0, 0], [3.4, 0], [3.6, -4], [3.95, 3], [4.3, -2.2], [4.65, 1.4], [5.0, -0.7], [5.4, 0]],
                 sturdy: [[0, 0], [3.4, 0], [3.55, -1.5], [3.75, 1], [3.95, -0.5], [4.15, 0]] };
const WING5 = (from, to, name) => ({ kind: 'fix', dur: 6, scene: 'frontplan', plane: 'front', pivot: FPIV5, verdictAt: 3.6, name, mark: '⇄',
  hand: { icon: 'slider', ends: ['light', 'sturdy'] },
  keys: { slider: [[0, from === 'light' ? -1 : 0], [1.0, from === 'light' ? -1 : 0], [3.4, to === 'light' ? -1 : 0]], fold: [WOBBLE[to], 'ease-in-out'] } });
const PAGE05B = { num: '05', short: 'Materials', title: 'Build the wing for the weight', ...PICS_5B, legend: [UL_DEF],
  steps: [
    { kind: 'good', name: 'Sturdy wing', dur: 9, scene: 'front', earth: true, plane: 'front', pivot: FPIV5, verdictAt: 5.0,
      ok: { at: 4.8, pos: 'r' }, hand: { icon: 'stick' },
      keys: { stick: [[0, 0], [1.3, 0], [1.7, 22], [4.0, 22], [4.6, 6], [5.2, 0]],
              move: [[[0, [0, 0.28]], [1.6, [0, 0.28]], [4.2, [0, 0.08]], [6.5, [0, 0.04]]], 'ease-in-out'],
              fold: [[[0, 0], [1.6, 0], [2.3, 3.5], [4.0, 4], [5.0, 1.2], [6.0, 1]], 'ease-in-out'] } },
    WING5('sturdy', 'light', 'Fit an ultralight wing'),
    { kind: 'bad', name: 'Ultralight wing', dur: 9, scene: 'front', earth: true, plane: 'front', pivot: FPIV5, verdictAt: 3.9,
      crash: { at: 3.62 }, fail: { at: 3.75, pos: 'r' }, hand: { icon: 'stick' },
      keys: { stick: [[0, 0], [1.3, 0], [1.7, 22], [3.6, 22], [4.0, 0]],
              move: [[[0, [0, 0.28]], [1.6, [0, 0.28]], [3.5, [0, 0.13]], [3.62, [0, 0.15]], [3.9, [0.01, 0.26]], [4.6, [0.03, 0.6]], [5.6, [0.06, 1.3]]], 'linear'],
              fold: [[[0, 0], [1.6, 0], [2.3, 5], [3.0, 7.5], [3.45, 10], [3.62, 72], [3.75, 64], [3.9, 70], [4.2, 68]], 'linear'],
              pitch: [[[0, 0], [3.7, 0], [5.6, -16]], 'ease-in'] } },
    WING5('light', 'sturdy', 'Fit a sturdy wing') ] };
  (G.HANDBOOK_PAGES || (G.HANDBOOK_PAGES = [])).push(Object.assign(PAGE05A, { id: '05A', topic: 'build' }), Object.assign(PAGE05B, { id: '05B', topic: 'build' }));
  if (typeof module !== 'undefined') module.exports = { PAGE05A, PAGE05B };
})();
