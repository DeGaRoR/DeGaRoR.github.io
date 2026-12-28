/* 07 - Body (series 2: how the body is built). 07A: a body is a row of sections.
   The garage's own words (tools/_cage_parts.js, the Parts tree): Fuselage > Nose · deck, Cabin, Passenger bay, Taper section,
   Boom > Tail cone. The sections are the editor's own click zones (tools/_cage_gen.js cageBodyZones, CAGE_ZONE_RINGS):
   nose = firewall -> the windscreen's foot; cabin = the windscreen's foot -> its pillar; passenger bay -> its pillar;
   taper; boom -> the tail post; tail cone -> the end. Read off the handbook Cub (CLAIMS.md) through the join, in world metres:
     one bay:       nose 2.624..2.298 | cabin ..1.240 | bay ..-0.006 | boom ..-2.715 | tail cone ..-2.830
     two bays:      the second bay -0.006..-1.251 (1.245 m: the bay's length and its pillar); the boom and the cone move aft
     + taper (0.78): taper -1.251..-1.710; the boom and the cone 0.46 m further aft
   The engine's cowl, ahead of the firewall, is not a section of the body: it stays untinted.
   Pictures: quickshot side views in one fixed frame (side [-3.8,5.3,-1.31,1.39]: every render at one scale, the nose and
   the wing where they were), the background keyed; the masks: the body skin's visible pixels (bodymask.py: the 'sheet'
   layer's triangles nearest the eye, so the wing, the struts and the wheels in front of it stay untinted).
   The taper section is GREY in the game (its skin takes no livery when it is switched on: plane_shot shows it so too). */
(function () {
  'use strict';
  const G = typeof window !== 'undefined' ? window : globalThis, SH = G.HANDBOOK_SHARED || (G.HANDBOOK_SHARED = {});
const Z7 = (zs, lab) => zs.map(([key, x, yb]) => ({ key, x, yb, label: lab ? LAB7[key] : null }));
const LAB7 = { nose: 'Nose', cabin: 'Cabin', pax: 'Passenger bay', taper: 'Taper section', boom: 'Boom', tail: 'Tail cone' };
const L7_ONE = [['nose', [13.79, 17.37], 66.2], ['cabin', [17.37, 28.96], 68.8], ['pax', [28.96, 42.62], 66.6], ['boom', [42.62, 72.3], 58.2], ['tail', [72.3, 73.57], 52.2]];
const L7_TWO = [['nose', [13.79, 17.37], 66.2], ['cabin', [17.37, 28.96], 68.8], ['pax', [28.96, 42.62], 67.8], ['pax2', [42.62, 56.26], 65.2], ['boom', [56.26, 85.95], 58.2], ['tail', [85.95, 87.21], 52.2]];
const L7_TAP = [['nose', [13.79, 17.37], 66.2], ['cabin', [17.37, 28.96], 68.8], ['pax', [28.96, 42.62], 69.3], ['pax2', [42.62, 56.26], 69.3], ['taper', [56.26, 61.29], 66.2], ['boom', [61.29, 90.98], 58.2], ['tail', [90.98, 92.24], 52.2]];
const ZL7 = [{ img: 'one', mask: 'oneM', zones: Z7(L7_ONE, 1) }, { img: 'two', mask: 'twoM', zones: Z7(L7_TWO, 1) }, { img: 'tap', mask: 'tapM', zones: Z7(L7_TAP, 1) }];
for (const L of ZL7) for (const z of L.zones) if (z.key === 'pax2') { z.label = LAB7.pax; z.tint = 'pax'; }
const ON7 = (layer, keys) => keys.map(k => layer + '.' + k);
const ALL1 = ['nose', 'cabin', 'pax', 'boom', 'tail'], ALL2 = ['nose', 'cabin', 'pax', 'pax2', 'boom', 'tail'], ALL3 = ['nose', 'cabin', 'pax', 'pax2', 'taper', 'boom', 'tail'];
// a section lighting up: from 0 to 1 over 0.4 s at t
const UP7 = t => [[0, 0], [t, 0], [t + 0.4, 1]];
// a fix step's labels and tints: the old layer's go out before the pictures cross-fade (1.4-2.6 s), the new layer's come in
// after, so two layers' labels never stand on each other
const SWAP7 = (a, ka, b, kb) => Object.fromEntries([...ka.map(k => [a + '.' + k, [[0, 1], [1.0, 1], [1.35, 0]]]), ...kb.map(k => [b + '.' + k, [[0, 0], [2.65, 0], [3.0, 1]]])]);
const PAGE07A = { num: '07', short: 'Body', title: 'A body is a row of sections',
  picture: { w: 1300, le: 0, xle: 0, ppm: 142.45 },
  images: { one: 'body_j_y.webp', oneM: 'body_j_m.webp', two: 'body_pax2_y.webp', twoM: 'body_pax2_m.webp', tap: 'body_p2t_y.webp', tapM: 'body_p2t_m.webp' },
  planes: { body: { zl: ZL7 } },
  legend: [
    { icon: 'sw', color: '#7fd6a8', key: 'nose', def: 'from the engine\'s firewall to the windscreen' },
    { icon: 'sw', color: '#6fb2ff', key: 'cabin', def: 'the pilot\'s seat' },
    { icon: 'sw', color: '#b69cff', key: 'passenger bay', def: 'a row of seats each' },
    { icon: 'sw', color: '#5fd8e4', key: 'taper section', def: 'narrows the body, if you want one' },
    { icon: 'sw', color: '#ff92b4', key: 'boom', def: 'carries the tail' },
    { icon: 'sw', color: '#f3e27a', key: 'tail cone', def: 'closes the end' } ],
  steps: [
    { kind: 'show', name: 'Nose to tail', dur: 8, scene: 'body', plane: 'body', hand: { icon: 'none' }, ly: [1, 0, 0],
      keys: { zt: { '0.nose': UP7(0.6), '0.cabin': UP7(1.5), '0.pax': UP7(2.4), '0.boom': UP7(3.3), '0.tail': UP7(4.2) } } },
    { kind: 'fix', name: 'Add a passenger bay', dur: 7, scene: 'body', plane: 'body', hand: { icon: 'slider', ends: ['one', 'two'] },
      keys: { zt: SWAP7(0, ALL1, 1, ALL2), slider: [[0, -1], [1.0, -1], [2.6, 1]], ly: { 0: [[0, 1], [1.4, 1], [2.6, 0]], 1: [[0, 0], [1.4, 0], [2.6, 1]] } } },
    { kind: 'fix', name: 'Add a taper section', dur: 7, scene: 'body', plane: 'body', hand: { icon: 'slider', ends: ['off', 'on'] },
      keys: { zt: SWAP7(1, ALL2, 2, ALL3), slider: [[0, -1], [1.0, -1], [2.6, 1]], ly: { 1: [[0, 1], [1.4, 1], [2.6, 0]], 2: [[0, 0], [1.4, 0], [2.6, 1]] } } },
    { kind: 'fix', name: 'Back to one bay, no taper', dur: 6, scene: 'body', plane: 'body', hand: { icon: 'slider', ends: ['plain', 'long'] },
      keys: { zt: SWAP7(2, ALL3, 0, ALL1), slider: [[0, 1], [1.0, 1], [2.6, -1]], ly: { 2: [[0, 1], [1.4, 1], [2.6, 0]], 0: [[0, 0], [1.4, 0], [2.6, 1]] } } } ] };

/* 07B - the reference section; 07C - the waist. The garage's own words (the Fuselage's "reference section" rows): roof height,
   keel height, waist height, half width, roof half-width. The frames ahead and aft take values DERIVED from it (measured: the keel
   moves the windscreen's foot and the cabin rings, the passenger and the boom rings stay; tools/ref_match/rings.js) - never
   "copied". The section is cut at z 1.5 m (world), in the cabin, where the body takes the reference section; the side views share
   07A's fixed frame, the cut at 26.1 % of the picture. Cards (through the join, from the handbook Cub (CLAIMS.md)): keel = keelY -1.15;
   kr = keelY -1.15 + roofHalfW 0.25; waist = waistY 0.4 (+ the registration's regC 0.15 -> -0.1: it sits 'metres above the waist',
   and at 0.15 over a raised waist it runs off the top of the boom; under the band it stays whole); wlow = waistY -0.25.
   Measured in the sections: above the waist the sides lean in to the roof, below it they drop straight to the keel's
   rounding - the body is widest from the waist down. The waist band (the Cub's black stripe) is painted along the waist. */
const SEC7 = {"j":{"d":"M352 40L269 41L247 44L242 48L238 74L220 225L218 364L220 386L225 404L235 418L252 426L275 430L302 431L358 431L385 430L408 426L425 418L435 404L440 386L442 364L440 225L420 58L418 48L413 44L391 41Z","w":0.065,"k":-0.624,"hx":0.368,"rx":0.305,"band":48.26},"keel":{"d":"M352 40L269 41L247 44L242 48L238 74L222 201L220 225L219 378L220 409L225 436L235 457L252 469L275 476L302 478L358 478L385 476L408 469L425 457L435 436L440 409L441 378L440 225L420 58L418 48L413 44L391 41Z","w":0.065,"k":-0.779,"hx":0.368,"rx":0.305,"band":48.26},"kr":{"d":"M343 40L295 41L281 44L277 48L220 225L219 378L220 409L225 436L235 457L252 469L283 476L358 478L385 476L408 469L425 457L435 436L440 409L441 378L440 225L383 48L379 44L374 42Z","w":0.065,"k":-0.779,"hx":0.367,"rx":0.202,"band":48.26},"waist":{"d":"M352 40L269 40L247 42L242 45L238 62L222 145L220 162L218 359L220 384L225 403L235 417L252 426L275 430L302 431L377 430L408 426L425 417L435 403L440 384L442 359L440 162L438 145L420 52L418 45L413 42Z","w":0.272,"k":-0.624,"hx":0.368,"rx":0.31,"band":42.52},"wlow":{"d":"M352 40L287 40L256 43L247 45L242 52L240 65L220 295L219 369L220 387L225 404L235 418L252 426L275 430L302 432L385 430L408 426L425 418L435 404L440 387L441 369L440 295L422 88L418 52L413 45L404 43Z","w":-0.17,"k":-0.625,"hx":0.368,"rx":0.302,"band":52.66}};
// the section's drawing: 300 units a metre, the centreline at x 330, 0 m at y 244 (sec7_data / gen7bc.py)
const SX = 330, SM = 300, SU = m => 244 - m * SM, AMB = '#f3c969', INK = '#d9d2c4';
const S7 = {
  ol: d => `<path d="${d}" fill="rgba(255,154,31,.16)" stroke="#efe7d8" stroke-width="4" stroke-linejoin="round"/>`,
  gh: d => `<path d="${d}" fill="none" stroke="#efe7d8" stroke-opacity=".38" stroke-width="2.5" stroke-dasharray="8 7"/>`,
  cl: `<line x1="${SX}" y1="20" x2="${SX}" y2="${SU(-0.84)}" stroke="#efe7d8" stroke-opacity=".3" stroke-width="2" stroke-dasharray="4 8"/>`,
  ah: (x, y, s) => `<path d="M${x} ${y}l${-15 * s} -8v16z" stroke="none"/>` };
// a height: a dashed line across the section, its name at the left; a width: an arrow out from the centreline (or across), its
// name at the right, clear of
// the section's widest box
const HGT7 = (i, key, m, label, hi) => `<g class="hb-sl z${i}-${key}${hi ? ' hi' : ''}"><line x1="${SX - 150}" x2="${SX + 125}" y1="${SU(m)}" y2="${SU(m)}" stroke="${hi ? AMB : INK}" stroke-width="3" stroke-dasharray="10 6"/><text x="${SX - 160}" y="${SU(m) + 9}" text-anchor="end">${label}</text></g>`;
const WID7 = (i, key, m, x, label, hi, both) => { const y = SU(m), x1 = SX + x * SM - 3, x0 = both ? SX - x * SM + 3 : SX, c = hi ? AMB : INK;
  return `<g class="hb-sl z${i}-${key}${hi ? ' hi' : ''}" stroke="${c}" fill="${c}"><line x1="${x0}" x2="${x1 - 8}" y1="${y}" y2="${y}" stroke-width="3"/>${S7.ah(x1, y, 1)}${both ? S7.ah(x0, y, -1) : `<circle cx="${SX}" cy="${y}" r="5" stroke="none"/>`}<text x="${Math.max(x1 + 18, SX + 0.4 * SM)}" y="${y + 9}" stroke="none">${label}</text></g>`; };
// 07B: the five measures of each card; hi = the one the step changes
const REF7 = (i, n, hi) => { const v = SEC7[n];
  return (i ? S7.gh(SEC7.j.d) : '') + S7.cl + S7.ol(v.d) + HGT7(i, 'roof', 0.68, 'roof height', hi === 'roof') + HGT7(i, 'waist', v.w, 'waist height', hi === 'waist') +
    HGT7(i, 'keel', v.k, 'keel height', hi === 'keel') + WID7(i, 'half', v.w - 0.14, v.hx, 'half width', hi === 'half') + WID7(i, 'rhalf', 0.58, v.rx, 'roof half-width', hi === 'rhalf'); };
const K7B = ['roof', 'waist', 'keel', 'half', 'rhalf'];
const PAGE07B = { num: '07', short: 'Body', title: 'One section shapes the whole body',
  picture: { w: 1300, le: 0, xle: 0, ppm: 142.45 },
  images: { j: 'body_j_y.webp', keel: 'body_keel_y.webp', kr: 'body_kr_y.webp' },
  planes: { sec: { sec: { vb: [700, 500], layers: [REF7(0, 'j'), REF7(1, 'keel', 'keel'), REF7(2, 'kr', 'rhalf')], side: ['j', 'keel', 'kr'], cut: 26.1 } } },
  legend: [
    { icon: 'dash', color: AMB, key: 'the cut', def: 'the cabin, where the body takes the reference section' },
    { icon: 'dash', color: INK, key: 'heights', def: 'the roof, the waist, the keel' },
    { icon: 'arr', color: INK, key: 'widths', def: 'centre to side: at the waist, and at the roof' },
    { icon: 'sw', color: '#e8962a', key: 'the other frames', def: 'follow it: change it and the whole body changes' } ],
  steps: [
    { kind: 'show', name: 'The reference section', dur: 9, scene: 'sect', plane: 'sec', hand: { icon: 'none' }, ly: [1, 0, 0],
      keys: { zt: Object.fromEntries(K7B.map((k, j) => ['0.' + k, UP7(0.8 + j * 0.9)])) } },
    { kind: 'fix', name: 'Deeper keel', dur: 7, scene: 'sect', plane: 'sec', hand: { icon: 'slider', ends: ['flat', 'deep'] },
      zon: [...ON7(0, K7B), ...ON7(1, K7B)],
      keys: { slider: [[0, -1], [1.0, -1], [2.6, 1]], ly: { 0: [[0, 1], [1.4, 1], [2.6, 0]], 1: [[0, 0], [1.4, 0], [2.6, 1]] } } },
    { kind: 'fix', name: 'Narrower roof', dur: 7, scene: 'sect', plane: 'sec', hand: { icon: 'slider', ends: ['wide', 'thin'] },
      zon: [...ON7(1, K7B), ...ON7(2, K7B)],
      keys: { slider: [[0, -1], [1.0, -1], [2.6, 1]], ly: { 1: [[0, 1], [1.4, 1], [2.6, 0]], 2: [[0, 0], [1.4, 0], [2.6, 1]] } } },
    { kind: 'fix', name: 'Back to the start', dur: 6, scene: 'sect', plane: 'sec', hand: { icon: 'slider', ends: ['start', 'new'] },
      zon: [...ON7(2, K7B), ...ON7(0, K7B)],
      keys: { slider: [[0, 1], [1.0, 1], [2.6, -1]], ly: { 2: [[0, 1], [1.4, 1], [2.6, 0]], 0: [[0, 0], [1.4, 0], [2.6, 1]] } } } ] };
// 07C: the waist line and the widest span of each card; the waist band pointed out on the side view
const WST7 = (i, n) => { const v = SEC7[n];
  return (i ? S7.gh(SEC7.j.d) : '') + S7.cl + S7.ol(v.d) + HGT7(i, 'waist', v.w, 'waist height', 1) + WID7(i, 'wide', v.w - 0.14, v.hx, 'widest', 0, 1); };
const K7C = ['waist', 'wide', 'band'];
const NOTE7 = n => [{ key: 'band', x: 62, y: SEC7[n].band, label: 'waist band', dn: 1 }];
const PAGE07C = { num: '07', short: 'Body', title: 'The waist is where the body is widest',
  picture: { w: 1300, le: 0, xle: 0, ppm: 142.45 },
  images: { j: 'body_j_y.webp', waist: 'body_waist_y.webp', wlow: 'body_wlow_y.webp' },
  planes: { sec: { sec: { vb: [700, 500], layers: [WST7(0, 'j'), WST7(1, 'waist'), WST7(2, 'wlow')], side: ['j', 'waist', 'wlow'], cut: 26.1, notes: [NOTE7('j'), NOTE7('waist'), NOTE7('wlow')] } } },
  legend: [
    { icon: 'dash', color: AMB, key: 'waist height', def: 'where the sides stop leaning in' },
    { icon: '', key: 'above the waist', def: 'the sides lean in to the roof' },
    { icon: '', key: 'below the waist', def: 'they drop straight to the keel: the widest part' },
    { icon: 'sw', color: '#16130f', key: 'waist band', def: 'the stripe painted along the waist' } ],
  steps: [
    { kind: 'show', name: 'The waist', dur: 8, scene: 'sect', plane: 'sec', hand: { icon: 'none' }, ly: [1, 0, 0],
      keys: { zt: { '0.waist': UP7(0.8), '0.wide': UP7(1.8), '0.band': UP7(2.8) } } },
    { kind: 'fix', name: 'Raise the waist', dur: 7, scene: 'sect', plane: 'sec', hand: { icon: 'slider', ends: ['mid', 'high'] },
      zon: [...ON7(0, K7C), ...ON7(1, K7C)],
      keys: { slider: [[0, -1], [1.0, -1], [2.6, 1]], ly: { 0: [[0, 1], [1.4, 1], [2.6, 0]], 1: [[0, 0], [1.4, 0], [2.6, 1]] } } },
    { kind: 'fix', name: 'Lower the waist', dur: 7, scene: 'sect', plane: 'sec', hand: { icon: 'slider', ends: ['low', 'high'] },
      zon: [...ON7(1, K7C), ...ON7(2, K7C)],
      keys: { slider: [[0, 1], [1.0, 1], [2.6, -1]], ly: { 1: [[0, 1], [1.4, 1], [2.6, 0]], 2: [[0, 0], [1.4, 0], [2.6, 1]] } } },
    { kind: 'fix', name: 'Back to the middle', dur: 6, scene: 'sect', plane: 'sec', hand: { icon: 'slider', ends: ['low', 'mid'] },
      zon: [...ON7(2, K7C), ...ON7(0, K7C)],
      keys: { slider: [[0, -1], [1.0, -1], [2.6, 1]], ly: { 2: [[0, 1], [1.4, 1], [2.6, 0]], 0: [[0, 0], [1.4, 0], [2.6, 1]] } } } ] };

/* 07D - each section sets its own length (the rows: Nose length, Cabin length "aft of the windscreen", bay length, taper
   length, Boom length, cone length). Cards: noseL = noseLen 0.48 -> 0.9 (cage; +0.29 m), nb = + boomLen 3.98 -> 4.8 (+0.56 m).
   Measured in the renders: the cabin and the wing stay where they are; a longer nose carries the engine forward, a longer boom
   carries the tail aft. Zones from cageBodyZones (zones.js / export7.py), each card its own mask. */
const L7D_J = [['nose', [13.79, 17.37], 66.2], ['cabin', [17.37, 28.96], 68.8], ['pax', [28.96, 42.62], 66.6], ['boom', [42.62, 72.3], 58.2], ['tail', [72.3, 73.57], 52.2]];
const L7D_N = [['nose', [10.66, 17.37], 66.2], ['cabin', [17.37, 28.96], 68.8], ['pax', [28.96, 42.62], 66.6], ['boom', [42.62, 72.3], 58.2], ['tail', [72.3, 73.57], 52.2]];
const L7D_NB = [['nose', [10.66, 17.37], 66.2], ['cabin', [17.37, 28.96], 68.8], ['pax', [28.96, 42.62], 66.6], ['boom', [42.62, 78.38], 58.2], ['tail', [78.38, 79.64], 52.2]];
const ZL7D = [{ img: 'one', mask: 'oneM', zones: Z7(L7D_J, 1) }, { img: 'nose', mask: 'noseM', zones: Z7(L7D_N, 1) }, { img: 'nb', mask: 'nbM', zones: Z7(L7D_NB, 1) }];
const PAGE07D = { num: '07', short: 'Body', title: 'Each section sets its own length',
  picture: { w: 1300, le: 0, xle: 0, ppm: 142.45 },
  images: { one: 'body_j_y.webp', oneM: 'body_j_m.webp', nose: 'body_noseL_y.webp', noseM: 'body_noseL_m.webp', nb: 'body_nb_y.webp', nbM: 'body_nb_m.webp' },
  planes: { body: { zl: ZL7D } },
  legend: [
    { icon: 'sw', color: '#7fd6a8', key: 'nose length', def: 'longer: the engine sits further forward' },
    { icon: 'sw', color: '#6fb2ff', key: 'cabin length', def: 'aft of the windscreen' },
    { icon: 'sw', color: '#b69cff', key: 'bay length', def: 'each passenger bay' },
    { icon: 'sw', color: '#ff92b4', key: 'boom length', def: 'longer: the tail sits further aft' },
    { icon: 'sw', color: '#f3e27a', key: 'cone length', def: 'the very end' } ],
  steps: [
    { kind: 'show', name: 'One length per section', dur: 7, scene: 'body', plane: 'body', hand: { icon: 'none' }, ly: [1, 0, 0],
      keys: { zt: { '0.nose': UP7(0.6), '0.cabin': UP7(1.3), '0.pax': UP7(2.0), '0.boom': UP7(2.7), '0.tail': UP7(3.4) } } },
    { kind: 'fix', name: 'Longer nose', dur: 7, scene: 'body', plane: 'body', hand: { icon: 'slider', ends: ['short', 'long'] },
      keys: { zt: SWAP7(0, ALL1, 1, ALL1), slider: [[0, -1], [1.0, -1], [2.6, 1]], ly: { 0: [[0, 1], [1.4, 1], [2.6, 0]], 1: [[0, 0], [1.4, 0], [2.6, 1]] } } },
    { kind: 'fix', name: 'Longer boom', dur: 7, scene: 'body', plane: 'body', hand: { icon: 'slider', ends: ['short', 'long'] },
      keys: { zt: SWAP7(1, ALL1, 2, ALL1), slider: [[0, -1], [1.0, -1], [2.6, 1]], ly: { 1: [[0, 1], [1.4, 1], [2.6, 0]], 2: [[0, 0], [1.4, 0], [2.6, 1]] } } },
    { kind: 'fix', name: 'Back to the start', dur: 6, scene: 'body', plane: 'body', hand: { icon: 'slider', ends: ['start', 'long'] },
      keys: { zt: SWAP7(2, ALL1, 0, ALL1), slider: [[0, 1], [1.0, 1], [2.6, -1]], ly: { 2: [[0, 1], [1.4, 1], [2.6, 0]], 0: [[0, 0], [1.4, 0], [2.6, 1]] } } } ] };

/* 07E - frames and pillars. A frame = the body's ring shape where two sections meet (the garage's rows: windscreen frame, cabin
   frame, passenger frame, boom frame, tail frame; the door-post frame is an expert row and is left out, as the user asked: from
   the windscreen to the cabin pillar straight). A pillar = the short band of skin there (cabPillarW, paxPillarW). Each frame row
   "follows" (null in the card: the value derived from the reference section) until it is unticked. Rings read with rings.js
   (world m): the windscreen's foot 2.298; the cabin pillar 1.308..1.240; the passenger pillar 0.046..-0.005; the tail pillar
   -2.715..-2.769. Bands under 1 % of the picture are drawn 1 % wide so they show. Cards: paxB = frPaxBotY -0.88 (follows:
   -0.656), pbt = + frPaxTopY 0.85 (follows: 0.678): the body holds its depth back to the passenger frame, then tapers into the
   boom (the boom frame still follows). */
const B7 = (c, w) => [+(c - Math.max(w, 1) / 2).toFixed(2), +(c + Math.max(w, 1) / 2).toFixed(2)];
const F7 = [['ws', B7(17.37, 0), 67.4, 'windscreen frame'], ['cab', B7(28.74, 1.04), 69.3, 'cabin frame'], ['pax', B7(42.33, 0.56), 63.9, 'passenger frame'], ['tail', B7(72.6, 0.59), 52.2, 'tail frame']];
const F7L = (ybPax) => F7.map(([key, x, yb, label]) => ({ key, x, yb: key === 'pax' ? ybPax : yb, label, tint: 'frame', row: { ws: 1, cab: 0, pax: 2, tail: 0 }[key] }));
const ZL7E = [{ img: 'one', mask: 'oneM', zones: F7L(63.9) }, { img: 'pb', mask: 'pbM', zones: F7L(66.6) }, { img: 'pbt', mask: 'pbtM', zones: F7L(66.6) }];
const K7E = ['ws', 'cab', 'pax', 'tail'];
const PAGE07E = { num: '07', short: 'Body', title: 'Each frame follows, until you untick it',
  picture: { w: 1300, le: 0, xle: 0, ppm: 142.45 },
  images: { one: 'body_j_y.webp', oneM: 'body_j_m.webp', pb: 'body_paxB_y.webp', pbM: 'body_paxB_m.webp', pbt: 'body_pbt_y.webp', pbtM: 'body_pbt_m.webp' },
  planes: { body: { zl: ZL7E } },
  legend: [
    { icon: 'sw', color: '#8fd3ff', key: 'frame', def: 'the body\'s shape where two sections meet; its pillar is the short band of skin there' },
    { icon: 'sw', color: '#8fd3ff', key: 'follows (ticked)', def: 'it takes its shape from the reference section' },
    { icon: 'sw', color: '#8fd3ff', key: 'own (unticked)', def: 'set its top, its waist or its bottom yourself' } ],
  steps: [
    { kind: 'show', name: 'Frames join the sections', dur: 8, scene: 'body', plane: 'body', hand: { icon: 'none' }, ly: [1, 0, 0],
      keys: { zt: { '0.ws': UP7(0.6), '0.cab': UP7(1.5), '0.pax': UP7(2.4), '0.tail': UP7(3.3) } } },
    { kind: 'fix', name: 'Passenger frame: own bottom', dur: 7, scene: 'body', plane: 'body', hand: { icon: 'slider', ends: ['tick', 'own'] },
      keys: { zt: SWAP7(0, K7E, 1, K7E), slider: [[0, -1], [1.0, -1], [2.6, 1]], ly: { 0: [[0, 1], [1.4, 1], [2.6, 0]], 1: [[0, 0], [1.4, 0], [2.6, 1]] } } },
    { kind: 'fix', name: 'Passenger frame: own top', dur: 7, scene: 'body', plane: 'body', hand: { icon: 'slider', ends: ['tick', 'own'] },
      keys: { zt: SWAP7(1, K7E, 2, K7E), slider: [[0, -1], [1.0, -1], [2.6, 1]], ly: { 1: [[0, 1], [1.4, 1], [2.6, 0]], 2: [[0, 0], [1.4, 0], [2.6, 1]] } } },
    { kind: 'fix', name: 'Ticked again: it follows', dur: 6, scene: 'body', plane: 'body', hand: { icon: 'slider', ends: ['tick', 'own'] },
      keys: { zt: SWAP7(2, K7E, 0, K7E), slider: [[0, 1], [1.0, 1], [2.6, -1]], ly: { 2: [[0, 1], [1.4, 1], [2.6, 0]], 0: [[0, 0], [1.4, 0], [2.6, 1]] } } } ] };
  (G.HANDBOOK_PAGES || (G.HANDBOOK_PAGES = [])).push(Object.assign(PAGE07A, { id: '07A', topic: 'build' }), Object.assign(PAGE07B, { id: '07B', topic: 'build' }), Object.assign(PAGE07C, { id: '07C', topic: 'build' }), Object.assign(PAGE07D, { id: '07D', topic: 'build' }), Object.assign(PAGE07E, { id: '07E', topic: 'build' }));
  if (typeof module !== 'undefined') module.exports = { PAGE07A, PAGE07B, PAGE07C, PAGE07D, PAGE07E };
})();
