/* 08 - Fin (series 3: how the fin is drawn in the garage). The garage's own words (tools/_cage_parts.js, part "Fin & rudder";
   tools/_cage_design.js, the "Tail stereotype" starter and FIN_ARCH):
     08A  the five stereotypes - Rounded, Straight taper, Swept, Broad slab, Tall & slender - each writes the whole tail (fin and
          tailplane: an outline and the size that goes with it) ONCE; the size rows and the expert rows reshape it from there.
     08B  the size rows: height (x the drawn), tip chord (of the root), sweep (deg, the post rakes), rudder chord (of the root).
     08C  three expert rows: the leading edge's root length (forward point), the corner sharpness (0 rounded .. 3 crisp, corner
          by corner), the mid row = the horn cut's line (finMidY: the rudder's top reaching forward over the fin, finCut 2).
   Cards: the handbook Cub (CLAIMS.md) through the join, one row changed each (fin/p/e_*.json). Measured through the join (spec.tail Sv,
   spec.controls.rudder.chord = the cut's area share):
     the Cub      Sv 0.983 m2, rudder 0.607      | height 1.3   Sv 1.233 | tip chord 0.5  Sv 0.838 | sweep 25 deg  Sv 0.991
     rudder chord 0.35 (from 0.207): rudder 0.731 | root forward 0.5  Sv 1.093 | all corners sharp 3  Sv 0.991
     horn cut lower (mid row -0.70): rudder 0.688 | higher (-0.36): rudder 0.578
     the stereotypes on the Cub: rudder 0.601 / 0.429 / 0.405 / 0.594 / 0.393 (Rounded / Straight / Swept / Broad / Tall).
   Pictures: quickshot side views, two fixed frames (A, the stereotypes: side [1.40, 3.90, -0.40, 2.22]; S, the rows:
   [1.40, 3.80, -0.40, 1.72]), keyed, 900 px wide, then cropped to the fin (S: x 14-92 %, y 4-92 %; A: x 14-92 %, y 5-93 %); the body fades out to the
   left (CSS mask). */
(function () {
  'use strict';
  const G = typeof window !== 'undefined' ? window : globalThis, SH = G.HANDBOOK_SHARED || (G.HANDBOOK_SHARED = {});
// the pictures are cropped to the fin (frame S: x 14-92 %, y 4-92 % of the 900 px render): notes are written in the render's
// % and mapped here; a leader's length (cqw of the picture) grows with the crop
const CR8 = ns => ns.map(L => L.map(n => ({ ...n, x: +((n.x - 14) / 0.78).toFixed(2), y: +((n.y - 4) / 0.88).toFixed(2), h: n.h != null ? +(n.h / 0.78).toFixed(2) : n.h })));
const UP8 = t => [[0, 0], [t, 0], [t + 0.4, 1]];
// a row moved and moved back inside one step: the Cub, the change (1.4-2.4 s), held, then back (5.2-6.2 s)
const THERE8 = (k) => ({ 0: [[0, 1], [1.4, 1], [2.4, 0], [5.2, 0], [6.2, 1]], [k]: [[0, 0], [1.4, 0], [2.4, 1], [5.2, 1], [6.2, 0]] });
// its notes: the Cub's go out before each cross-fade and come back after it, the change's show only while it is held (no two
// layers' notes ever stand together, as SWAP7)
const NOTE8 = (k, key) => ({ ['0.' + key]: [[0, 1], [1.0, 1], [1.35, 0], [6.25, 0], [6.6, 1]], [k + '.' + key]: [[0, 0], [2.45, 0], [2.8, 1], [4.85, 1], [5.2, 0]] });
const KNOB8 = [[0, -1], [1.2, -1], [2.4, 1], [5.2, 1], [6.2, -1]];

const ST8 = [['rounded', 'Rounded'], ['straight', 'Straight taper'], ['swept', 'Swept'], ['broad', 'Broad slab'], ['tall', 'Tall & slender']];
const PAGE08A = { num: '08', short: 'Fin', title: 'A stereotype is a whole tail to start from',
  picture: { w: 702, le: 0, xle: 0, ppm: 1 },
  // every picture named in full: the packer and the game's media check find them by their names
  images: { rounded: 'finA_rounded_y.webp', straight: 'finA_straight_y.webp', swept: 'finA_swept_y.webp', broad: 'finA_broad_y.webp', tall: 'finA_tall_y.webp' },
  planes: { tail: { lay: { side: ST8.map(([k]) => k) } } },
  legend: [
    { icon: 'sw', color: '#f0b36a', key: 'stereotype', def: 'an outline and the size that goes with it, for the fin and the tailplane' },
    { icon: 'sw', color: '#f0b36a', key: 'picked once', def: 'the size rows and the expert rows reshape it from there' } ],
  steps: ST8.map(([k, name], i) => ({ kind: 'show', name, dur: 5, scene: 'tailp', plane: 'tail', hand: { icon: 'tiles', n: 5, on: i },
    ly: ST8.map((_, j) => j === i ? 1 : 0) })) };

// 08B notes, % of the picture (frame S), measured off each render
const N8B = [
  [{ key: 'height', x: 56.5, y: 20.5, label: 'height', dir: 'r', h: 6 }, { key: 'tip', x: 69.7, y: 31, label: 'tip chord', dir: 'r', h: 6 },
   { key: 'sweep', x: 37.2, y: 45, label: 'sweep', dir: 'l', h: 7 }, { key: 'rud', x: 59.2, y: 45, label: 'rudder chord', dir: 'r', h: 18 }],
  [{ key: 'height', x: 56.5, y: 8.4, label: 'height', dir: 'r', h: 11 }],   // past the beacon
  [{ key: 'tip', x: 66, y: 31, label: 'tip chord', dir: 'r', h: 6 }],
  [{ key: 'sweep', x: 44.6, y: 45, label: 'sweep', dir: 'l', h: 7 }],
  [{ key: 'rud', x: 52.6, y: 45, label: 'rudder chord', dir: 'r', h: 25 }] ];
const PAGE08B = { num: '08', short: 'Fin', title: 'The size rows reshape the whole fin',
  picture: { w: 702, le: 0, xle: 0, ppm: 1 },
  images: { j: 'finS_j_y.webp', h: 'finS_h13_y.webp', tip: 'finS_tip5_y.webp', sw: 'finS_sw25_y.webp', rud: 'finS_hg35_y.webp' },
  planes: { tail: { lay: { side: ['j', 'h', 'tip', 'sw', 'rud'], notes: CR8(N8B) } } },
  legend: [
    { icon: 'sw', color: '#f3c969', key: 'height', def: 'how tall, as a share of the drawn fin' },
    { icon: 'sw', color: '#f3c969', key: 'tip chord', def: 'the top\'s length, as a share of the root\'s' },
    { icon: 'sw', color: '#f3c969', key: 'sweep', def: 'how far the fin leans back' },
    { icon: 'sw', color: '#f3c969', key: 'rudder chord', def: 'the moving part\'s share of the root' } ],
  steps: [
    { kind: 'show', name: 'Four size rows', dur: 8, scene: 'tail', plane: 'tail', hand: { icon: 'none' }, ly: [1, 0, 0, 0, 0],
      keys: { zt: { '0.height': UP8(0.6), '0.tip': UP8(1.4), '0.sweep': UP8(2.2), '0.rud': UP8(3.0) } } },
    { kind: 'fix', name: 'Taller', dur: 8, scene: 'tail', plane: 'tail', hand: { icon: 'slider', ends: ['short', 'tall'] },
      keys: { zt: NOTE8(1, 'height'), slider: KNOB8, ly: THERE8(1) } },
    { kind: 'fix', name: 'Smaller tip', dur: 8, scene: 'tail', plane: 'tail', hand: { icon: 'slider', ends: ['wide', 'narrow'] },
      keys: { zt: NOTE8(2, 'tip'), slider: KNOB8, ly: THERE8(2) } },
    { kind: 'fix', name: 'More sweep', dur: 8, scene: 'tail', plane: 'tail', hand: { icon: 'slider', ends: ['upright', 'raked'] },
      keys: { zt: NOTE8(3, 'sweep'), slider: KNOB8, ly: THERE8(3) } },
    { kind: 'fix', name: 'Wider rudder', dur: 8, scene: 'tail', plane: 'tail', hand: { icon: 'slider', ends: ['narrow', 'wide'] },
      keys: { zt: NOTE8(4, 'rud'), slider: KNOB8, ly: THERE8(4) } } ] };

// 08C notes: the leading edge at mid height, the tip's leading corner, the horn cut's line (left of the fin, one above the other)
const N8C = [
  [{ key: 'corner', x: 49.2, y: 24, label: 'corner', dir: 'l', h: 7 }, { key: 'horn', x: 46, y: 35.8, label: 'horn cut', dir: 'l', h: 10 },
   { key: 'le', x: 34.6, y: 50, label: 'leading edge', dir: 'l', h: 7 }],
  [{ key: 'le', x: 16, y: 58, label: 'leading edge', dir: 'up', h: 9 }],   // up, not left: on a phone a left label runs off the screen
  [{ key: 'corner', x: 48.1, y: 24, label: 'corner', dir: 'l', h: 7 }],
  [{ key: 'horn', x: 46, y: 43, label: 'horn cut', dir: 'l', h: 10 }],
  [{ key: 'horn', x: 46, y: 33, label: 'horn cut', dir: 'l', h: 10 }] ];
const PAGE08C = { num: '08', short: 'Fin', title: 'Expert rows move one point at a time',
  picture: { w: 702, le: 0, xle: 0, ppm: 1 },
  images: { j: 'finS_j_y.webp', le: 'finS_le3_y.webp', sh: 'finS_sh3_y.webp', lo: 'finS_mD2_y.webp', hi: 'finS_mU2_y.webp' },
  planes: { tail: { lay: { side: ['j', 'le', 'sh', 'lo', 'hi'], notes: CR8(N8C) } } },
  legend: [
    { icon: 'sw', color: '#f3c969', key: 'leading edge', def: 'its root can run forward along the body' },
    { icon: 'sw', color: '#f3c969', key: 'corner', def: 'each corner from rounded to crisp' },
    { icon: 'sw', color: '#f3c969', key: 'horn cut', def: 'where the rudder\'s top reaches forward over the fin' } ],
  steps: [
    { kind: 'show', name: 'One point at a time', dur: 8, scene: 'tail', plane: 'tail', hand: { icon: 'none' }, ly: [1, 0, 0, 0, 0],
      keys: { zt: { '0.corner': UP8(0.6), '0.horn': UP8(1.4), '0.le': UP8(2.2) } } },
    { kind: 'fix', name: 'Longer leading edge', dur: 8, scene: 'tail', plane: 'tail', hand: { icon: 'slider', ends: ['short', 'long'] },
      keys: { zt: NOTE8(1, 'le'), slider: KNOB8, ly: THERE8(1) } },
    { kind: 'fix', name: 'Sharp corners', dur: 8, scene: 'tail', plane: 'tail', hand: { icon: 'slider', ends: ['round', 'sharp'] },
      keys: { zt: NOTE8(2, 'corner'), slider: KNOB8, ly: THERE8(2) } },
    { kind: 'fix', name: 'Move the horn cut', dur: 10, scene: 'tail', plane: 'tail', hand: { icon: 'slider', ends: ['low', 'high'] },
      keys: { zt: { '0.horn': [[0, 1], [1.0, 1], [1.35, 0], [9.05, 0], [9.4, 1]], '3.horn': [[0, 0], [2.45, 0], [2.8, 1], [4.25, 1], [4.6, 0]], '4.horn': [[0, 0], [5.65, 0], [6.0, 1], [7.65, 1], [8.0, 0]] }, slider: [[0, 0], [1.2, 0], [2.4, -1], [4.6, -1], [5.6, 1], [8, 1], [9, 0]],
              ly: { 0: [[0, 1], [1.4, 1], [2.4, 0], [8, 0], [9, 1]], 3: [[0, 0], [1.4, 0], [2.4, 1], [4.6, 1], [5.6, 0]], 4: [[0, 0], [4.6, 0], [5.6, 1], [8, 1], [9, 0]] } } } ] };
  (G.HANDBOOK_PAGES || (G.HANDBOOK_PAGES = [])).push(Object.assign(PAGE08A, { id: '08A', topic: 'build' }), Object.assign(PAGE08B, { id: '08B', topic: 'build' }), Object.assign(PAGE08C, { id: '08C', topic: 'build' }));
  if (typeof module !== 'undefined') module.exports = { PAGE08A, PAGE08B, PAGE08C };
})();
