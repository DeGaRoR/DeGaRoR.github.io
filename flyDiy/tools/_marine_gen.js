// THE MARINE KIT (METLAKATLA, 2026-09-22) - the fifth generator beside the
// house, the shed, the big buildings and the sports grounds: everything a real
// harbour is made of and nothing in the repo could draw.
//
// WHAT WAS MISSING, and why none of it could be faked. The wooden `pier_*` props
// are a fixed, piled, 2.5 m kit that only ever appears as a slot on a house that
// sits in the tide (`pierPlan` in _house_gen.js), and `placeSite` explicitly turns
// that off for every hand-placed item (27_premises.js ~:803). So there was no way
// to stand a pier, a float, a mole or a wharf anywhere - and Metlakatla is a boat
// harbour behind a rubble breakwater, a seaplane float at the end of a trestle, a
// cannery on a pile deck, and a fish farm of net pens.
//
//   marine/trestle pier   a piled walkway out over the water, with a T or an L head
//   marine/float dock     a REAL float: pontoons at water level, finger floats at a
//                         slip pitch, a hinged gangway down to them, pile guides
//   marine/breakwater     a rubble mound: trapezoidal section, armour stone on it
//   marine/wharf deck     a planked platform on timber bents - the thing BIG_GEN
//                         cannot do (it has no stance and no water at all), so the
//                         cannery's warehouses can stand over the tide
//   marine/net pens       the fish farm: a grid of floating collars with nets under
//                         them, walkways, a feed shed on one float, mooring buoys
//
// THE FRAME is the house's, so a site item places the same way: the origin at the
// footprint's centre, x along the LENGTH (a pier runs +x out to sea), z across,
// +z the SHORE side, y up. The water is at `P.waterY` in that frame (the composer
// hands it over, 27_premises.js placeItem) and `P.ground(lx, lz)` is the seabed -
// which is why every pile is carried to where the bottom actually is instead of a
// fixed depth. Nothing here needs the ground cut: `ground.need` is 'none'.
//
// It builds HEADLESS: THREE is optional, the bags are plain arrays, and GATE
// PREMISES rule 3 builds every entry with no renderer at all.
'use strict';
(() => {
const K = window.HOUSE_KIT;
const HG = window.HOUSE_GEN;
const { clamp, sub, add, mul, len, nrm, dot, crs, off, Bag, face, uvFrame, boxAB, beam, plate, cyl } = K;

// ---- the bags -----------------------------------------------------------
// deck: the planking and the float tops; pile: creosoted timber in the water;
// beam: the bents, the stringers, the collars; steel: gangway, rails, cleats,
// guides, the beacon's mast; body: a pontoon's sides (grey plastic or concrete);
// rock: the armour stone; net: the pens' netting, drawn as one translucent
// sheet; buoy: the mooring floats; glass: a lamp's lens.
// WS-131: slab: a slipway's deck, its kerbs and its skirt (concrete, or the dark timber under the planks); planks: a
// timber slipway's boards. Both are the WORLD'S GROUND (userData.hitGround): the deck is cut into world.terrainH
// (27_premises 'slip'), which is what the wheels roll on - neither obstacle raster may make a staircase of it.
const BAGS = ['deck', 'pile', 'beam', 'steel', 'body', 'rock', 'net', 'buoy', 'glass', 'slab', 'planks'];
const EXTRA = [];
const T = (typeof THREE !== 'undefined') ? THREE : null;
const std = (col, o) => T ? new T.MeshStandardMaterial(Object.assign({ userData: { progOwner: 'props / marine kit / piers floats and pens' }, color: col, roughness: 0.92, metalness: 0.0 }, o || {})) : Object.assign({ color: col }, o && o.userData ? { userData: o.userData } : {});

function makeMats() {
  const M = {
    deck: std(0x8b7f6b, { roughness: 0.94 }),
    pile: std(0x4a4038, { roughness: 0.96 }),
    beam: std(0x6b5f4e, { roughness: 0.95 }),
    steel: std(0xb9bfc4, { roughness: 0.5, metalness: 0.55 }),
    body: std(0x9aa2a6, { roughness: 0.75, metalness: 0.05 }),
    rock: std(0x7c7a76, { roughness: 1.0 }),
    net: std(0x2f3a33, { roughness: 0.95, transparent: true, opacity: 0.30, side: T ? T.DoubleSide : 2, depthWrite: false }),
    buoy: std(0xff6a00, { roughness: 0.7 }),
    // (WS-131) the slipway: weathered concrete (applyFinish turns it to timber for a wooden ramp); the planks' boards
    slab: std(0xa29f96, { roughness: 0.93, userData: { progOwner: 'props / marine kit / piers floats and pens', hitGround: true } }),
    planks: std(0x8b7f6b, { roughness: 0.94, userData: { progOwner: 'props / marine kit / piers floats and pens', hitGround: true } }),
    glass: std(0xfff2cc, { roughness: 0.3, emissive: T ? 0xffcc66 : undefined, emissiveIntensity: T ? 0.6 : undefined }),  // pre-ok: held x P below (preHold)
  };
  if (T && M.glass && typeof LIGHT_RIG !== 'undefined' && LIGHT_RIG.preHold) LIGHT_RIG.preHold(M.glass, 'emissiveIntensity', 0.6);   // G2620: the pier lamp's glass x P
  return M;
}
const makeFinish = () => ({ MAT: makeMats(), SHADE_U: T && HG && HG.makeShadeU ? HG.makeShadeU() : null });
const DEFAULT_FINISH = makeFinish();
const MAT = DEFAULT_FINISH.MAT;

const KINDS = ['trestle pier', 'float dock', 'breakwater', 'wharf deck', 'net pens', 'seaplane ramp'];

const DEF = {
  kind: 0,
  // where the water is, and how far it moves. waterY is OVERWRITTEN by the
  // composer with the world's own (27_premises.js placeItem); the default is the
  // bench's, so the bench shows the same thing.
  waterY: -1.4, tide: 3.2,
  // the trestle and the wharf
  L: 60, w: 3.2, deck: 2.6, bay: 4.5, pileR: 0.17, pilesPerBent: 2, batter: 0.07,
  head: 1, headL: 12, headW: 6, rail: 1, railH: 1.05, lamps: 1, lampSpc: 18, ladder: 1,
  fenders: 1, bollards: 1,
  // the float dock
  floatL: 34, floatW: 2.6, freeboard: 0.42, fingers: 4, fingerL: 9, fingerW: 1.25, pitch: 7.5,
  gangway: 1, gangL: 12, gangW: 1.2, guides: 1, cleats: 1, bumper: 1, boats: 0,
  // the breakwater
  crest: 6.0, crestH: 3.6, slope: 1.6, stones: 1, stoneR: 0.95, beacon: 0,
  // the net pens
  rows: 2, cols: 4, pen: 12, collar: 0.85, netD: 9, feedShed: 1, buoys: 1,
  // the common ones
  floorY: 0, slopeX: 0, slopeZ: 0, seed: 1, weather: 0.6, aoGround: 0,
};

// THE RAMP'S ROWS (WS-131): the editor's knobs on a placed ramp too (its catalogue entry's `knobs`, premises_ui)
const RAMP_ROWS = [
  ['rampW', 'ramp width', 6, 40, 0.5, null, P => P.kind === 5],
  ['padL', 'platform length', 4, 60, 0.5, null, P => P.kind === 5],
  ['padH', 'platform over the water', 0.3, 4, 0.05, null, P => P.kind === 5],
  ['grade', 'slope (1 in ...)', 5, 20, 0.5, null, P => P.kind === 5],
  ['toeD', 'toe under the water', 0.3, 3, 0.05, null, P => P.kind === 5],
  ['rampMat', 'material', 0, 1, 1, ['concrete', 'timber'], P => P.kind === 5],
  ['kerbs', 'kerbs', 0, 1, 1, null, P => P.kind === 5],
  ['bollards', 'bollards', 0, 1, 1, null, P => P.kind === 5],
];
// THE SEAPLANE RAMP'S OWN DEFAULTS (WS-131): a platform padL long at padH over the water, then a slope of 1 in `grade` to
// toeD under it (its length follows: (padH + toeD) x grade), rampW wide between its kerbs; rampMat 0 concrete, 1 timber.
// Kept OUT of DEF on purpose: every placed pier, float and wharf resolves its P over DEF, and the island's cook (tools/
// premises_cook.js) keeps that P byte for byte - a key added there re-cooks the whole harbour for nothing
const RAMP_DEF = { rampW: 12, padL: 15, padH: 1.2, grade: 9, toeD: 1.0, rampMat: 0, kerbs: 1, kerbH: 0.18 };
const ROWS = [
  ['the water', [
    ['kind', 'kind', 0, 5, 1, KINDS],
    ['waterY', 'water level', -6, 3, 0.05],
    ['tide', 'tide range', 0, 8, 0.1],
  ]],
  ['the deck', [
    ['L', 'length', 6, 200, 0.5, null, P => P.kind !== 1 && P.kind !== 4],
    ['w', 'width', 1.2, 30, 0.1, null, P => P.kind !== 1 && P.kind !== 4],
    ['deck', 'deck over the water', 0.6, 8, 0.05, null, P => P.kind === 0 || P.kind === 3],
    ['bay', 'bent spacing', 2, 12, 0.25, null, P => P.kind === 0 || P.kind === 3],
    ['pileR', 'pile radius', 0.08, 0.6, 0.01, null, P => P.kind === 0 || P.kind === 3],
    ['pilesPerBent', 'piles a bent', 2, 8, 1, null, P => P.kind === 0 || P.kind === 3],
    ['batter', 'pile batter', 0, 0.3, 0.01, null, P => P.kind === 0 || P.kind === 3],
    ['head', 'head', 0, 2, 1, ['none', 'T', 'L'], P => P.kind === 0],
    ['headL', 'head length', 3, 40, 0.5, null, P => P.kind === 0 && P.head > 0],
    ['headW', 'head width', 2, 30, 0.5, null, P => P.kind === 0 && P.head > 0],
    ['rail', 'handrail', 0, 1, 1, null, P => P.kind !== 2],
    ['railH', 'rail height', 0.6, 1.4, 0.05, null, P => P.rail],
    ['lamps', 'lamps', 0, 1, 1, null, P => P.kind !== 2],
    ['lampSpc', 'lamp spacing', 6, 60, 1, null, P => P.lamps],
    ['ladder', 'ladder down', 0, 1, 1, null, P => P.kind === 0 || P.kind === 3],
    ['fenders', 'fender piles', 0, 1, 1, null, P => P.kind === 3],
    ['bollards', 'bollards', 0, 1, 1, null, P => P.kind === 3 || P.kind === 5],
  ]],
  ['the float', [
    ['floatL', 'main float', 6, 120, 0.5, null, P => P.kind === 1],
    ['floatW', 'float width', 1.2, 6, 0.1, null, P => P.kind === 1],
    ['freeboard', 'freeboard', 0.2, 1.0, 0.02, null, P => P.kind === 1],
    ['fingers', 'finger floats', 0, 16, 1, null, P => P.kind === 1],
    ['fingerL', 'finger length', 3, 24, 0.5, null, P => P.kind === 1],
    ['fingerW', 'finger width', 0.8, 3, 0.05, null, P => P.kind === 1],
    ['pitch', 'slip pitch', 3, 20, 0.25, null, P => P.kind === 1],
    ['gangway', 'gangway', 0, 1, 1, null, P => P.kind === 1],
    ['gangL', 'gangway length', 4, 40, 0.5, null, P => P.kind === 1 && P.gangway],
    ['gangW', 'gangway width', 0.8, 3, 0.05, null, P => P.kind === 1 && P.gangway],
    ['guides', 'pile guides', 0, 1, 1, null, P => P.kind === 1],
    ['cleats', 'cleats', 0, 1, 1, null, P => P.kind === 1],
    ['bumper', 'bumper rail', 0, 1, 1, null, P => P.kind === 1],
  ]],
  ['the mound', [
    ['crest', 'crest width', 2, 20, 0.5, null, P => P.kind === 2],
    ['crestH', 'crest over the water', 0.5, 10, 0.1, null, P => P.kind === 2],
    ['slope', 'side slope (h:1)', 1, 4, 0.1, null, P => P.kind === 2],
    ['stones', 'armour stone', 0, 1, 1, null, P => P.kind === 2],
    ['stoneR', 'stone size', 0.3, 3, 0.05, null, P => P.kind === 2 && P.stones],
    ['beacon', 'head beacon', 0, 1, 1, null, P => P.kind === 2],
  ]],
  ['the pens', [
    ['rows', 'rows', 1, 6, 1, null, P => P.kind === 4],
    ['cols', 'columns', 1, 10, 1, null, P => P.kind === 4],
    ['pen', 'pen side', 5, 30, 0.5, null, P => P.kind === 4],
    ['collar', 'collar width', 0.4, 2.5, 0.05, null, P => P.kind === 4],
    ['netD', 'net depth', 2, 25, 0.5, null, P => P.kind === 4],
    ['feedShed', 'feed shed', 0, 1, 1, null, P => P.kind === 4],
    ['buoys', 'mooring buoys', 0, 1, 1, null, P => P.kind === 4],
  ]],
  ['the ramp', RAMP_ROWS],
  ['the finish', [
    ['seed', 'seed', 0, 9999, 1],
    ['weather', 'weathering', 0, 1, 0.05],
  ]],
];

const PRESETS = {
  // the two long piles off Metlakatla's north point, and the seaplane float's walk out
  'trestle pier': { kind: 0, L: 70, w: 3.2, deck: 2.8, head: 1, headL: 12, headW: 6 },
  'trestle pier, long': { kind: 0, L: 130, w: 3.6, deck: 3.0, bay: 5.0, head: 1, headL: 16, headW: 8, lampSpc: 22 },
  'landing float': { kind: 1, floatL: 20, floatW: 2.6, fingers: 0, gangL: 14 },
  'seaplane float': { kind: 1, floatL: 26, floatW: 3.2, fingers: 2, fingerL: 12, fingerW: 1.6, pitch: 16, gangL: 14, cleats: 1 },
  'boat harbour floats': { kind: 1, floatL: 60, floatW: 2.6, fingers: 8, fingerL: 10, fingerW: 1.25, pitch: 7.5, gangL: 16 },
  'breakwater': { kind: 2, L: 120, crest: 6, crestH: 3.8, slope: 1.6 },
  'breakwater, light': { kind: 2, L: 70, crest: 4.5, crestH: 3.2, slope: 1.5, beacon: 1 },
  'wharf deck': { kind: 3, L: 46, w: 22, deck: 3.2, bay: 4.5, pilesPerBent: 6, rail: 0, fenders: 1, bollards: 1 },
  'wharf deck, small': { kind: 3, L: 24, w: 12, deck: 2.8, bay: 4.0, pilesPerBent: 4, rail: 0 },
  'net pens': { kind: 4, rows: 2, cols: 4, pen: 12, netD: 9 },
  'net pens, large': { kind: 4, rows: 3, cols: 5, pen: 14, netD: 12 },
  // WS-131 (the user 30 Nov): the amphibians' ramp - 15 x 12 m of platform 1.2 m over the water, 19.8 m of 1 in 9 to
  // 1 m under it; the tide mark a hand over the water (the slab wet and dark below it)
  'seaplane ramp': { kind: 5, rampW: 12, padL: 15, padH: 1.2, grade: 9, toeD: 1.0, rampMat: 0, kerbs: 1, kerbH: 0.18, bollards: 1, tide: 0.35, lamps: 0, rail: 0 },
};

const CATS = {
  'trestle pier': 'industrial', 'trestle pier, long': 'industrial',
  'landing float': 'industrial', 'seaplane float': 'airport s', 'boat harbour floats': 'industrial',
  'breakwater': 'landmark', 'breakwater, light': 'landmark',
  'wharf deck': 'industrial', 'wharf deck, small': 'industrial',
  'net pens': 'industrial', 'net pens, large': 'industrial',
  'seaplane ramp': 'airport s',
};

// ---- the plan (headless, no geometry) -----------------------------------
function plan(P0) {
  const P = Object.assign({}, DEF, P0 || {});
  const kind = Math.round(P.kind);
  let L, w;
  if (kind === 1) {                                   // the float: the main plus its fingers
    L = Math.max(P.floatL, (Math.max(0, Math.round(P.fingers)) - 1) * P.pitch + P.fingerW) + (P.gangway ? P.gangL : 0);
    w = P.floatW + (P.fingers > 0 ? 2 * P.fingerL : 0);
  } else if (kind === 5) {                            // the seaplane ramp: its platform, its slope, its kerbs
    const S = slipOf(P);
    L = S.x1 - S.x0; w = 2 * S.hw;
  } else if (kind === 4) {                            // the pens
    L = Math.round(P.cols) * P.pen + P.collar;
    w = Math.round(P.rows) * P.pen + P.collar;
  } else if (kind === 2) {
    // A MOUND'S FOOT IS ITS TOES, not its crest: in 6 m of water a 6 m crest on a
    // 1.6:1 slope is 38 m across the bottom, and a foot that claimed 6 would let a
    // plot, a tree or another item stand inside the rubble.
    L = P.L;
    w = P.crest + 2 * P.slope * (P.crestH + 5.0);
  } else if (kind === 0 && Math.round(P.head) > 0) {
    L = P.L + (Math.round(P.head) === 1 ? 0 : P.headL);
    w = Math.max(P.w, P.headW);
  } else {
    L = P.L; w = P.w;
  }
  const foot = [[-L / 2, -w / 2], [L / 2, -w / 2], [L / 2, w / 2], [-L / 2, w / 2]];
  return { kind, L, w, foot, name: KINDS[kind] };
}

// THE SLIPWAY'S PROFILE (WS-131), in the item's frame: x0 the platform's back, xb the head of the slope, x1 the toe,
// hw the half width of the cut (the deck and its kerbs), yP / yT the platform's top and the toe over the water. The
// ground under it is cut to exactly this (27_premises siteShelves 'slip'); the kit draws its deck on it.
const KERB_W = 0.3, APRON = 3;
// the ramp's look (applyFinish): the 'concrete' set x gain (its diffuse's mean 79/67/54 -> ~ the aprons' 104 luma), the flat
// stand-in at that brightness, the timber's sub-deck
const RAMP_LOOK = { set: 'concrete', gain: 1.5, flat: 0x6f6a62, subdeck: 0x3e372e };
function slipOf(P0) {
  const P = Object.assign({}, DEF, RAMP_DEF, P0 || {});
  const padL = clamp(+P.padL, 4, 60), padH = clamp(+P.padH, 0.3, 4), toeD = clamp(+P.toeD, 0.3, 3), grade = clamp(+P.grade, 5, 20);
  const sl = (padH + toeD) * grade, L = padL + sl;
  // pad (WS-131 (a)): the apron the ground is cut flat to round the deck (27_premises slip modifier) - the core's slipOf is this
  // function's twin (the first composition has no kit: 27_premises CORE_GROUND), GATE WATERRAMP holds them equal
  return { x0: -L / 2, xb: -L / 2 + padL, x1: L / 2, hw: clamp(+P.rampW, 6, 40) / 2 + (P.kerbs ? KERB_W : 0), deckHw: clamp(+P.rampW, 6, 40) / 2,
           yP: padH, yT: -toeD, slope: sl, grade, padL, pad: APRON };
}
// the deck's height over the water at x along it (the profile; the same expression as the modifier's target)
const slipY = (S, x) => (x <= S.xb ? S.yP : S.yP + (S.yT - S.yP) * (x - S.xb) / (S.x1 - S.xb));

// a little deterministic stream, the village's
function rng(seed) {
  let st = ((seed | 0) * 2654435761 + 7) >>> 0;
  return () => { st = (st + 0x6D2B79F5) >>> 0; let t = st; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---- the pieces ---------------------------------------------------------
// THE PILE IS CARRIED TO THE BOTTOM. `g(lx, lz)` is the seabed in the item's own
// frame; a pile that stopped at a fixed depth floated over the deeper end of every
// pier (the same bug buildPierPiles fixed for the wooden kit). A bent leans its
// outer piles out by the batter, as a real one does.
function bent(bags, x, topY, w, n, r, batter, g) {
  const N = Math.max(2, Math.round(n));
  for (let i = 0; i < N; i++) {
    const t = N === 1 ? 0.5 : i / (N - 1);
    const z = (-w / 2 + 0.35) + t * (w - 0.7);
    // the outer piles lean out by the batter, as a real bent's do
    const lean = (t - 0.5) * 2 * batter;
    const bed = Math.min(g(x, z), topY - 0.5) - 0.6;
    cyl(bags.pile, [x, bed, z + lean * (topY - bed)], [lean * 0.999, 1, 0], r, (topY - bed), 9, true, {});
  }
  // the cap beam across the bent
  beam(bags.beam, [x, topY - 0.22, -w / 2 - 0.1], [x, topY - 0.22, w / 2 + 0.1], 0.14, 0.18, [0, 1, 0], 0, {});
}

function planking(bags, x0, x1, z0, z1, y, board) {
  const b = board || 0.16;
  const n = Math.max(1, Math.round((z1 - z0) / b));
  for (let i = 0; i < n; i++) {
    const a = z0 + (z1 - z0) * i / n, c = z0 + (z1 - z0) * (i + 1) / n - 0.012;
    boxAB(bags.deck, [x0, y - 0.06, a], [x1, y, c], {});
  }
}

// yb: the walking level at b when the run climbs (a gangway): the posts stand on the slope and the rails follow it
// (the user, 25 Oct: "the guardrails do not follow the stairs ... looks sloppy"); a flat run when it is left out
function railRun(bags, a, b, y, h, yb) {
  const dx = b[0] - a[0], dz = b[1] - a[1], dy = (yb === undefined ? y : yb) - y;
  const L = Math.hypot(dx, dz);
  if (L < 0.3) return;
  const n = Math.max(1, Math.round(L / 2.2));
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = a[0] + dx * t, z = a[1] + dz * t;
    cyl(bags.steel, [x, y + dy * t, z], [0, 1, 0], 0.035, h, 6, true, {});
  }
  for (const f of [1.0, 0.55]) beam(bags.steel, [a[0], y + h * f, a[1]], [b[0], y + dy + h * f, b[1]], 0.03, 0.03, [0, 1, 0], 0, {});
}

function cleat(bags, x, y, z) {
  boxAB(bags.steel, [x - 0.06, y, z - 0.16], [x + 0.06, y + 0.07, z + 0.16], {});
  cyl(bags.steel, [x, y + 0.03, z - 0.13], [0, 1, 0], 0.045, 0.16, 6, true, {});
  cyl(bags.steel, [x, y + 0.03, z + 0.13], [0, 1, 0], 0.045, 0.16, 6, true, {});
  beam(bags.steel, [x, y + 0.17, z - 0.22], [x, y + 0.17, z + 0.22], 0.045, 0.04, [0, 1, 0], 0, {});
}

// THE LAMPS ARE A LIST, and it matters: render_premises.js placeBuilt iterates
// `stats.lit.lights`, and a NUMBER there threw - inside the builder's own try, so
// every marine item silently built nothing at all and the whole harbour was
// missing from the game while the record said 26 items placed.
function lampPost(bags, lights, x, y, z, h) {
  cyl(bags.steel, [x, y, z], [0, 1, 0], 0.055, h, 7, true, {});
  boxAB(bags.glass, [x - 0.12, y + h, z - 0.12], [x + 0.12, y + h + 0.18, z + 0.12], {}, null);
  lights.push({ x: x, y: y + h + 0.09, z: z, col: [1, 0.88, 0.66], k: 1, range: 22, kind: 'lamp' });
  hitRod('lamp', [x, y, z], [x, y + h + 0.18, z], 0.12);
}

// ---- THE PRO KIT (WS-190) -------------------------------------------------
// The user, 6 Dec: the float piers "pro level of modeling, use existing materials only, pro 3d models, shading,
// materials and weathering". The trestle piers (kind 0) and the floats (kind 1) are built as a timber pier is: boards
// laid ACROSS the walk with gaps and an eased top edge, each its own tone; joists under them; a pile cap on every bent,
// the piles round and carried to the bed; X-bracing on alternate bents; a fascia over the joists' ends; a timber
// handrail of posts, a top and a mid rail; on a float, pontoon modules with their joints, timber walers, galvanised
// cleats and pile hoops, a gangway with a truss rail, a hinge on a concrete abutment and a transition plate. The
// materials are the house library's scanned sets (applyFinish, PRO_LOOK); the weathering the house hook's tide line.
// WHAT DOCKS NEVER MOVES (GATE PIERS 1): plan(), the footprint, the deck's top (deckY), the freeboard, the gangway's two
// ends (stats.gang) and the head / root / tip are the pre-WS-190 builders' exactly. The bags are the same set, so a pier
// is as many draws as before. lod >= 1 (the far pier) keeps the silhouette and drops the small parts (GATE PIERS 2).
// The wharf (kind 3) keeps its own builder and its flat look: it is not a pier. P.pro = 0 asks a pier for the old look
// (NOT a DEF key: every placed item resolves its P over DEF and the island's cook keeps P byte for byte).
const PRO_OFF = P => P.pro === 0 || P.pro === false;
const PRO_KINDS = [0, 1];
const LOD_NEAR_R = 1.6;   // WS-190 (A): the radius a pro pier's lod-0 edge comes off (x F / swapPx, clamped to 60 m: A0 8 Dec (b), the detail only on the pier you are at)
// the sets each bag wears (house_tex.js) and the tint over the set's own colour (1 = as scanned)
const PRO_LOOK = {
  deck: { set: 'rough', tint: 0xe4ddd2, rough: 0.95 },      // silver, sun-bleached sawn boards
  beam: { set: 'rough', tint: 0x9c907e, rough: 0.95 },      // the joists, caps, braces, rails: the same timber, in the shade's tone
  pile: { set: 'rough', tint: 0xc2b8a6, rough: 0.97 },     // weathered piles (the user 8 Dec: 'much darker close to the water ... lighter as they are exposed'; 9 Dec, the stills: creosoted darkwood was nearly the weed's own dark, so the tide's gradient never read): the pier's own sawn timber (the deck's and beams' set, no new texture), lighter than the beams in the shade - the weed mix (house hook, under high water) and the wet ramp make the foot dark
  steel: { set: 'galv', tint: 0xd8dcdc, rough: 0.55 },      // hot-dip galvanised fittings
  body: { set: 'concrete', gain: 1.45, rough: 0.9 },      // precast concrete: the pontoons, the guide piles, the abutment and its steps
  buoy: { set: null, tint: 0xff6a00, rough: 0.78 },   // the strip buoys' own orange (rwy_kit BUOY.edge; 0xe2583a dulled read salmon-pink beside them, 9 Dec). Moulded vinyl: NO library set (the user via A0, 8 Dec: textures no bigger than they look) - the strip buoys' shared painted sheet only (rwy_kit.js buoySheet, 256 x 128), its red dulled as theirs, their sheen
};
// a vertex range's occlusion times k: a board's own tone, the shade under a deck
function aoMul(bag, v0, k) { const a = bag.raw().ao; for (let i = v0; i < a.length; i++) a[i] *= k; }
// WEATHERING UP A THING'S HEIGHT: a vertex range's occlusion from kLo at yLo to kHi at yHi (the weed and the grime
// low on a fender, the sun-faded top)
function aoRamp(bag, v0, yLo, yHi, kLo, kHi) {
  const R = bag.raw(), a = R.ao, p = R.pos;
  for (let i = v0; i < a.length; i++) { const t = clamp((p[i * 3 + 1] - yLo) / Math.max(1e-3, yHi - yLo), 0, 1); a[i] *= kLo + (kHi - kLo) * t; }
}

// ---- THE COLLISION PIECES (WS-190, the user 7 Dec: "realistic collision boxes") ------------------------------------
// A pro pier or float publishes stats.hit: the convex pieces of what it IS, in its own frame (the deck's slab to its
// boards' top, each pile, each fender, the gangway's walk and its rails, the gate), cut from the same numbers the
// meshes are. render_premises registers them as OBSTACLES.pieces (the parked aeroplanes' exact shape) in place of the
// 1 m raster, which stood a 0.24 m fender as a 1 m column. Collected at lod 0 only (build() opens and closes HIT).
let HIT = null, HIT_SOFT = null;
const q3 = v => Math.round(v * 1000) / 1000;
const hitPts = (tag, pts, planes) => { if (HIT) HIT.push(planes ? { tag, pts: pts.map(p => [q3(p[0]), q3(p[1]), q3(p[2])]), planes } : { tag, pts: pts.map(p => [q3(p[0]), q3(p[1]), q3(p[2])]) }); };
// THE FACES COME WITH THE PIECE (WS-190, the collision fix the user OK'd 9 Dec): a box, a bar, a rod is a PRISM - two end
// rings, the same order round - so its faces are its sides and its two ends, known here; OBSTACLES.pieces takes them as
// given (q.planes) instead of the brute-force hull (O(n^4): 0.2 ms a 16-point rod, 3 ms a 30-point ball - a harbour's
// 46 buoys were 140 ms of hull at its placing). [nx, ny, nz, d, ...], n outward, inside where n.p <= d; cut from the
// ROUNDED points the piece publishes, so pts and planes are one shape.
function prismPlanes(A, B) {
  const n = A.length, c = [0, 0, 0], P = [];
  for (const p of A.concat(B)) for (let k = 0; k < 3; k++) c[k] += p[k] / (2 * n);
  const add3 = (p, q, r) => {
    const m = crs(sub(q, p), sub(r, p)), L = len(m);
    if (L < 1e-9) return;
    let N = mul(m, 1 / L), d = dot(N, p);
    if (dot(N, c) > d) { N = mul(N, -1); d = -d; }
    P.push(N[0], N[1], N[2], d);
  };
  for (let i = 0; i < n; i++) add3(A[i], A[(i + 1) % n], B[i]);
  add3(A[0], A[1], A[2]); add3(B[0], B[1], B[2]);
  return P;
}
function hitPrism(tag, A, B) {
  if (!HIT) return;
  const r3 = p => [q3(p[0]), q3(p[1]), q3(p[2])], a = A.map(r3), b = B.map(r3);
  HIT.push({ tag, pts: a.concat(b), planes: prismPlanes(a, b) });
}
function hitBox(tag, mn, mx) {
  if (!HIT) return;
  const ring = y => [[mn[0], y, mn[2]], [mx[0], y, mn[2]], [mx[0], y, mx[2]], [mn[0], y, mx[2]]];
  hitPrism(tag, ring(mn[1]), ring(mx[1]));
}
// a round thing from a to b (upright or leaning): an octagon at each end (the first 8 points the a end, the last 8 the b:
// GATE OBSTACLE 6 reads a pile's centre off them)
function hitRod(tag, a, b, r) {
  if (!HIT) return;
  const ring = c => { const q = []; for (let i = 0; i < 8; i++) { const t = Math.PI * (i + 0.5) / 4; q.push([c[0] + r * Math.cos(t), c[1], c[2] + r * Math.sin(t)]); } return q; };
  hitPrism(tag, ring(a), ring(b));
}
// a bar a -> b, hw to either side (level), hh above and below
function hitBar(tag, a, b, hw, hh) {
  if (!HIT) return;
  const d = nrm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), sl = Math.hypot(d[0], d[2]);
  const s = sl > 1e-6 ? [d[2] / sl, 0, -d[0] / sl] : [0, 0, 1];
  const u = [s[1] * d[2] - s[2] * d[1], s[2] * d[0] - s[0] * d[2], s[0] * d[1] - s[1] * d[0]];
  const ring = c => [[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([i, j]) => [c[0] + s[0] * hw * i + u[0] * hh * j, c[1] + s[1] * hw * i + u[1] * hh * j, c[2] + s[2] * hw * i + u[2] * hh * j]);
  hitPrism(tag, ring(a), ring(b));
}
// A ROUND BUOY'S PIECE IS A BALL (the user 7 Dec, "realistic collision boxes"; OK'd 9 Dec): 66 planes tangent to the round
// at r - a ring of 16 at the waist, 12 at 30 deg, 8 at 55, 4 at 75 either side and the two poles - so the round is held
// exactly and the piece's corners stand at most 5.5 % of r off it (1.5 cm on a 0.28 m float buoy; GATE PIERS holds 2 cm).
// Its points: the six where it touches the round on the axes (the box GATE and the grid read).
const BALL_N = (() => {
  const N = [[0, 1, 0], [0, -1, 0]];
  for (const [la, n, o] of [[0, 16, 0], [30, 12, 0.5], [55, 8, 0], [75, 4, 0.5]]) for (const s of la ? [-1, 1] : [1]) {
    const l = s * la * Math.PI / 180;
    for (let i = 0; i < n; i++) { const t = 2 * Math.PI * (i + o) / n; N.push([Math.cos(l) * Math.cos(t), Math.sin(l), Math.cos(l) * Math.sin(t)]); }
  }
  return N;
})();
function hitBall(tag, c, r) {
  if (!HIT) return;
  const C = [q3(c[0]), q3(c[1]), q3(c[2])], R = q3(r), P = [];
  for (const N of BALL_N) P.push(N[0], N[1], N[2], N[0] * C[0] + N[1] * C[1] + N[2] * C[2] + R);
  HIT.push({ tag, pts: [[C[0] - R, C[1], C[2]], [C[0] + R, C[1], C[2]], [C[0], C[1] - R, C[2]], [C[0], C[1] + R, C[2]], [C[0], C[1], C[2] - R], [C[0], C[1], C[2] + R]], planes: P, ball: [C[0], C[1], C[2], R] });
}
// A LINE IS NOT A THING TO BUMP: a fender's line, a buoy's tie (their vertex range in a bag, for GATE PIERS' coverage row)
function hitSoft(bags, bag, v0) {
  if (!HIT_SOFT) return;
  for (const k in bags) if (bags[k] === bag) { HIT_SOFT.push({ bag: k, v0, v1: bag.verts }); return; }
}

// ---- THE CONTACT BUOYS (WS-190, the user 7 Dec: "include contact buoys and floats next to them, well weathered";
// and after the first look: "they look like a battery now, not like a proper buoy") -----------------------------------
// A LATHE: a solid of revolution about the vertical through (cx, cz) from y0, its profile [dy, r, rib] bottom to top.
// Smooth where it curves (each vertex handed its true normal off the profile's slope); a row flagged `rib` alternates
// its radius round the ring (1 - rib on every other vertex) and shades flat, so the moulded ribs of a vinyl fender
// read as light and dark stripes. u = arc length round the ring, v = height (metres, like everything else).
function lathe(bag, cx, cz, y0, prof, segs, o) {
  const opt = o || {}, N = Math.max(3, segs | 0), rings = [];
  for (let k = 0; k < prof.length; k++) {
    const q = prof[k], row = [];
    for (let i = 0; i < N; i++) { const t = 2 * Math.PI * i / N, rr = q[1] * (q[2] && (i & 1) ? 1 - q[2] : 1); row.push([cx + rr * Math.cos(t), y0 + q[0], cz + rr * Math.sin(t)]); }
    rings.push(row);
  }
  const pn = prof.map((q, k) => { const a = prof[Math.max(0, k - 1)], b = prof[Math.min(prof.length - 1, k + 1)]; const ny = -(b[1] - a[1]), nr = b[0] - a[0], L = Math.hypot(ny, nr) || 1; return [nr / L, ny / L]; });
  for (let k = 0; k + 1 < prof.length; k++) {
    const flat = prof[k][2] || prof[k + 1][2], rRef = Math.max(prof[k][1], prof[k + 1][1]);
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N, t0 = 2 * Math.PI * i / N;
      const a = rings[k][i], b = rings[k][j], c = rings[k + 1][j], d = rings[k + 1][i];
      const mid = 2 * Math.PI * (i + 0.5) / N, pm = pn[k];
      const uvf = opt.sph ? (p => { let da = Math.atan2(p[2] - cz, p[0] - cx) - t0; while (da < -Math.PI) da += 2 * Math.PI; while (da > Math.PI) da -= 2 * Math.PI; if (da < -0.5) da += 2 * Math.PI; return [(t0 + da) / (2 * Math.PI) + (opt.u0 || 0), (p[1] - opt.sph[0]) * opt.sph[1]]; }) : p => { let da = Math.atan2(p[2] - cz, p[0] - cx) - t0; while (da < -Math.PI) da += 2 * Math.PI; while (da > Math.PI) da -= 2 * Math.PI; if (da < -0.5) da += 2 * Math.PI; return [(t0 + da) * rRef + (opt.u0 || 0), p[1] - y0]; };
      const nf = flat ? null : p => { const kk = Math.abs(p[1] - (y0 + prof[k][0])) < 1e-6 ? k : k + 1, n = pn[kk], dx = p[0] - cx, dz = p[2] - cz, L = Math.hypot(dx, dz); if (L < 1e-6) return [0, n[1] > 0 ? 1 : -1, 0]; return nrm([n[0] * dx / L, n[1], n[0] * dz / L]); };
      face(bag, [a, b, c, d], [pm[0] * Math.cos(mid), pm[1], pm[0] * Math.sin(mid)], uvf, nf);   // (uvf: metres, or the sheet's sphere)
    }
  }
  if (opt.capTop && prof[prof.length - 1][1] > 1e-4) face(bag, rings[rings.length - 1], [0, 1, 0]);
  if (opt.capBot && prof[0][1] > 1e-4) face(bag, rings[0].slice().reverse(), [0, -1, 0]);
}
// THE BUOY SHEET'S MAPPING (rwy_kit.js buoySheet): once round (u), and up so the sheet's waterline (v 0.445: the weed)
// lies at yWater and its top (v 1: the paint and the streaks starting) at yTop - [vy0, vs] for lathe's opt.sph
function sphUV(yWater, yTop) { const vs = 0.555 / Math.max(0.05, yTop - yWater); return [yWater - 0.445 / vs, vs]; }
// THE WEAR OF A THING IN THE WATER, per vertex on the occlusion channel: its own tone, a few darker streaks down it
// (rain off the deck, a rope's rub), the scuffs where it rubs (the face towards `rub` [x, z] darkened), the weed low
function wearRound(bag, v0, cx, cz, yLo, yHi, rnd, o) {
  // (the streaks are SMOOTH round the thing - two and three lobes, random phases: a streak stepped per sector on a
  // 12-round lathe lit each face its own gradient and the buoy read as facets, though its normals are smooth)
  const R = bag.raw(), a = R.ao, p = R.pos, opt = o || {};
  const tone = 0.74 + 0.22 * rnd(), ph2 = rnd() * 6.283, ph3 = rnd() * 6.283, sk = 0.16 + 0.14 * rnd();
  for (let i = v0; i < a.length; i++) {
    const x = p[i * 3] - cx, y = p[i * 3 + 1], z = p[i * 3 + 2] - cz, L = Math.hypot(x, z) || 1;
    let k = tone;
    const ang = Math.atan2(z, x), s = 1 - sk * Math.max(0, 0.55 * Math.cos(2 * ang + ph2) + 0.45 * Math.cos(3 * ang + ph3));
    const ty = clamp((y - yLo) / Math.max(1e-3, yHi - yLo), 0, 1);
    k *= 1 - (1 - s) * (0.35 + 0.65 * ty);                                    // a streak, strongest at the top where it starts
    if (opt.rub) { const d = (x * opt.rub[0] + z * opt.rub[1]) / L; if (d > 0.2) k *= 1 - (opt.rubK || 0.38) * (d - 0.2) / 0.8; }
    k *= (opt.kLo || 0.55) + (1 - (opt.kLo || 0.55)) * Math.min(1, ty / (opt.weed || 0.35));   // the weed and the grime low
    a[i] *= k;
  }
}
// A FENDER: a round moulded vinyl fender (the buoy fender a float hangs off its sides) on its line - the moulded band
// round its middle, the eye tube moulded on top with the line through it, its foot in the weed, black rub marks on
// the face against the float, each its own tone (they are bought one at a time). (The user 7 Dec: the upright
// cylinders "look like a battery now, not like a proper buoy".) (x, z): where it touches; o: the outward normal
// [ox, oz]; yTop: where its eye is; h: the drop it may fill; yd the deck. r is kept for the callers' spacing.
function fender(bags, x, z, o, yTop, h, r, rnd, yd) {
  const R = clamp(h * 0.35, 0.15, 0.22), cx = x + o[0] * R, cz = z + o[1] * R, B = bags.buoy, v0 = B.verts;
  const yc = yTop - 0.05 - R, prof = [];   // (the cost: 12 round, rows every 30 deg and the raised belt at the waist -
  // a rounder outline than 8 round x 6 up for the same triangles; the smooth normals carry the rest)
  for (const d of [-90, -60, -30]) prof.push([R * Math.sin(d * Math.PI / 180), R * Math.cos(d * Math.PI / 180)]);
  prof.push([-0.07 * R, 1.035 * R], [0.07 * R, 1.035 * R]);
  for (const d of [30, 60, 90]) prof.push([R * Math.sin(d * Math.PI / 180), R * Math.cos(d * Math.PI / 180)]);
  lathe(B, cx, cz, yc, prof, 12, { u0: rnd(), sph: sphUV(yc - 0.8 * R, yc + R) });   // (a fender hangs clear: the sheet's weed only on its foot, where the wash reaches)
  lathe(B, cx, cz, yc + R * 0.97, [[0, 0.34 * R], [0.06, 0.24 * R]], 6, { capTop: true, sph: sphUV(yc - 0.8 * R, yc + R) });   // the eye tube
  wearRound(B, v0, cx, cz, yc - R, yc + R, rnd, { rub: [-o[0], -o[1]], rubK: 0.4, kLo: 0.62, weed: 0.3 });   // (light: the sheet carries the paint's wear)
  // the line: out of the eye, up and over the deck's edge, flat on the boards to where it is made fast (no loop drawn:
  // Perf Lead 8 Dec - the thin parts go first, a loop is not seen past a few metres)
  const deck = yd === undefined ? yTop + 0.02 : yd, ex = x - o[0] * 0.03, ez = z - o[1] * 0.03, er = 0, ty = yc + R * 0.97 + 0.06;
  const vl = bags.beam.verts;
  beam(bags.beam, [cx, ty + er, cz], [ex, deck + 0.012, ez], 0.01, 0.01, [0, 1, 0], 0, {});
  hitSoft(bags, bags.beam, vl);
  // its piece: a ball round its body and its belt, the eye tube a short rod on top (an upright octagonal post stood
  // 3-4 cm proud of the belt and square off the round at its rims)
  hitBall('fender', [cx, yc, cz], R * 1.035);
  hitRod('eye', [cx, yc + R * 0.9, cz], [cx, ty + er, cz], 0.36 * R);
}
// A FLOAT BUOY next to them: a round mooring buoy riding a third in the water - a moulded band round its middle, a
// galvanised eye on top with its shackle, the weed at the waterline, the streaks, its own tone - on a short line
function floatBuoy(bags, x, z, wy, r, rnd, tie) {
  const B = bags.buoy, v0 = B.verts, yc = wy - r * 0.35, prof = [], NR = 8;
  for (let j = 0; j <= NR; j++) {
    const ph = -Math.PI / 2 + Math.PI * j / NR;
    if (j === NR / 2) { prof.push([-0.08 * r, Math.cos(-0.1) * r], [-0.07 * r, 1.045 * r], [0.07 * r, 1.045 * r], [0.08 * r, Math.cos(0.1) * r]); continue; }
    prof.push([r * Math.sin(ph), r * Math.cos(ph)]);
  }
  lathe(B, x, z, yc, prof, 12, { u0: rnd(), sph: sphUV(wy, yc + r) });   // (the sheet's waterline at the water)
  lathe(B, x, z, yc + r * 0.97, [[0, 0.2 * r], [0.06, 0.17 * r]], 6, { capTop: true, sph: sphUV(wy, yc + r) });   // the moulded boss on top
  wearRound(B, v0, x, z, yc - r, yc + r, rnd, { kLo: 0.65, weed: 0.3 });
  // the galvanised eye (an upright ring) and the shackle the line takes
  const ty = yc + r * 0.97 + 0.06, er = 0.045, n = 4;
  for (let i = 0; i < n; i++) {
    const a0 = Math.PI * i / n * 2, a1 = Math.PI * (i + 1) / n * 2;
    beam(bags.steel, [x + er * Math.cos(a0), ty + er + er * Math.sin(a0), z], [x + er * Math.cos(a1), ty + er + er * Math.sin(a1), z], 0.009, 0.009, [0, 0, 1], 0, {});
  }
  if (tie) { const vl = bags.beam.verts; rope(bags.beam, [x, ty + er * 2, z], tie, 0.12, 3); hitSoft(bags, bags.beam, vl); }
  // its piece: a ball round it and its moulded band, the eye and shackle a short rod on top
  hitBall('buoy', [x, yc, z], r * 1.045);
  hitRod('eye', [x, yc + r * 0.9, z], [x, ty + er * 2 + 0.01, z], er + 0.015);
}
// A LINE that hangs: a -> b in n pieces, sagging `sag` at its middle
function rope(bag, a, b, sag, n) {
  let p = a;
  for (let i = 1; i <= n; i++) { const t = i / n, q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]; beam(bag, p, q, 0.01, 0.01, [0, 1, 0], 0, {}); p = q; }
}
// A GUIDE PILE: the round precast concrete pile the float rides on - the tide's weed band and its barnacles, rust run
// down from the galvanised cap, the cap with its skirt and its crown. lod >= 1: the plain column and the cap.
function guidePile(bags, x, z, bed, top, r, wy, tide, rnd, lod) {
  const B = bags.body, v0 = B.verts, hw = wy + tide;
  const rows = lod >= 1 ? [bed, top - 0.1] : [bed, wy - 0.4, wy + 0.25, Math.min(hw, top - 1.2), top - 0.9, top - 0.1];
  const crust = v => lod < 1 && v > wy - 0.45 && v < wy + 0.3;   // the barnacles: proud of the pile and rough (ribbed)
  const prof = rows.filter((v, i) => i === 0 || v > rows[i - 1] + 0.05).map(v => crust(v) ? [v - bed, r * 1.05, 0.06] : [v - bed, r]);
  prof.push([top - 0.04 - bed, r * 0.9]);
  lathe(B, x, z, bed, prof, lod >= 1 ? 6 : 12, { u0: rnd() * 3, capTop: true });
  if (lod < 1) {
    const R = B.raw(), a = R.ao, p = R.pos, q2 = rnd() * 6.283, q5 = rnd() * 6.283;
    for (let i = v0; i < a.length; i++) {
      const y = p[i * 3 + 1], ang = Math.atan2(p[i * 3 + 2] - z, p[i * 3] - x);
      const s = 1 - 0.4 * Math.max(0, 0.5 * Math.cos(2 * ang + q2) + 0.5 * Math.cos(3 * ang + q5));
      if (y > top - 0.95) a[i] *= s;                                             // rust run from the cap, under its bolts
      if (y > wy - 0.45 && y < wy + 0.3) a[i] *= 0.6;                            // the barnacles and the weed at the water
    }
  }
  aoRamp(B, v0, wy - 0.3, hw + 0.8, 0.5, 1);   // WET LOW, DRY HIGH (the user 8 Dec): dark where the tide washes it, lighter up in the air
  lathe(bags.steel, x, z, top - 0.12, lod >= 1 ? [[0, r * 1.07], [0.14, r * 1.07], [0.24, 0]] : [[0, r * 1.07], [0.14, r * 1.07], [0.16, r * 0.95], [0.22, r * 0.55], [0.25, r * 0.12], [0.26, 0]], lod >= 1 ? 6 : 12, { capBot: false });
  hitRod('pile', [x, bed, z], [x, top + 0.14, z], r * 1.07);
}
// A DOCK PEDESTAL: the float's light (a galvanised service pedestal with its lamp on top, waist high: no wingtip
// meets it), one light each as the tall lamp posts were
function pedestal(bags, lights, x, y, z, ax) {
  const hx = ax === 'x' ? 0.17 : 0.12, hz = ax === 'x' ? 0.12 : 0.17;
  boxAB(bags.steel, [x - hx, y, z - hz], [x + hx, y + 0.92, z + hz], {});
  boxAB(bags.steel, [x - hx - 0.02, y + 0.92, z - hz - 0.02], [x + hx + 0.02, y + 0.95, z + hz + 0.02], {});
  boxAB(bags.glass, [x - hx + 0.02, y + 0.95, z - hz + 0.02], [x + hx - 0.02, y + 1.09, z + hz - 0.02], {}, null);
  boxAB(bags.steel, [x - hx - 0.03, y + 1.09, z - hz - 0.03], [x + hx + 0.03, y + 1.13, z + hz + 0.03], {});
  lights.push({ x, y: y + 1.02, z, col: [1, 0.88, 0.66], k: 1, range: 22, kind: 'lamp' });
  hitBox('pedestal', [x - hx - 0.03, y, z - hz - 0.03], [x + hx + 0.03, y + 1.13, z + hz + 0.03]);
}
// A MARKER LIGHT at a finger's tip: a short galvanised post and its lens (the lamp glass's glow at night, no light)
function marker(bags, x, y, z) {
  cyl(bags.steel, [x, y, z], [0, 1, 0], 0.035, 0.42, 8, true, {});
  boxAB(bags.glass, [x - 0.05, y + 0.42, z - 0.05], [x + 0.05, y + 0.52, z + 0.05], {}, null);
  hitRod('marker', [x, y, z], [x, y + 0.52, z], 0.06);
}
// THE SHADE UNDER THE DECK: what lies under the boards sees little sky - the joists dark, the piles darkening up to
// the cap, open again towards the water where the sky comes in from the side
// (k0: the darkest, right under the boards - 0.5; a pile's 0.72 over its top 1.5 m only, so the tide's ramp reads)
function aoUnder(bag, v0, deckY, depth, k0) {
  const r = bag.raw(), a = r.ao, p = r.pos, lo = k0 === undefined ? 0.5 : k0;
  for (let i = v0; i < a.length; i++) {
    const d = deckY - p[i * 3 + 1];
    if (d <= 0.04) continue;
    const t = Math.min(1, d / depth);
    a[i] *= lo + (0.95 - lo) * t * t;
  }
}
// THE BOARDS: a run of boards laid across [c0, c1], stacked from a0 to a1 along `ax` ('x' or 'z'), their tops at y.
// Each board: its top with an eased edge on both arrises, its sides, its bottom, its ends; its own grain offset and
// tone (the occlusion channel); its top up to 3 mm low (never high: deckY is the walking surface). lod >= 1: one slab.
function boards(bag, ax, a0, a1, c0, c1, y, rnd, lod, o) {
  const opt = o || {}, bw = opt.bw || 0.2, gap = opt.gap || 0.012, t = opt.t || 0.05;
  const M = ax === 'x' ? (a, yy, c) => [a, yy, c] : (a, yy, c) => [c, yy, a];
  const A = ax === 'x' ? [1, 0, 0] : [0, 0, 1], C = ax === 'x' ? [0, 0, 1] : [1, 0, 0];
  const nA = mul(A, -1), nC = mul(C, -1), UP = [0, 1, 0], DN = [0, -1, 0];
  if (lod >= 1) {
    const v0 = bag.verts;
    const p = [M(a0, y, c0), M(a1, y, c0), M(a1, y, c1), M(a0, y, c1)], q = p.map(v => [v[0], y - t, v[2]]);
    face(bag, p, UP, uvFrame(p[0], C, A)); face(bag, q, DN, uvFrame(q[0], C, A));
    face(bag, [p[0], p[1], q[1], q[0]], nC); face(bag, [p[3], p[2], q[2], q[3]], C);
    face(bag, [p[0], p[3], q[3], q[0]], nA); face(bag, [p[1], p[2], q[2], q[1]], A);
    aoMul(bag, v0, 0.9);
    return;
  }
  const n = Math.max(1, Math.round((a1 - a0) / bw)), pitch = (a1 - a0) / n, e = Math.min(0.008, (pitch - gap) * 0.2);
  for (let k = 0; k < n; k++) {
    const v0 = bag.verts;
    const xa = a0 + k * pitch + gap / 2, xb = a0 + (k + 1) * pitch - gap / 2;
    const yt = y - rnd() * 0.003, yb = yt - t, uvo = [rnd() * 4, rnd() * 4];
    const F = (org, U, V) => uvFrame(org, U, V, uvo);
    // the top, the two eased arrises, the two sides, the bottom (u along the board: the grain)
    face(bag, [M(xa + e, yt, c0), M(xb - e, yt, c0), M(xb - e, yt, c1), M(xa + e, yt, c1)], UP, F(M(xa, yt, c0), C, A));
    const ea = nrm(add(UP, nA)), eb = nrm(add(UP, A));
    face(bag, [M(xa, yt - e, c0), M(xa + e, yt, c0), M(xa + e, yt, c1), M(xa, yt - e, c1)], ea, F(M(xa, yt, c0), C, A));
    face(bag, [M(xb - e, yt, c0), M(xb, yt - e, c0), M(xb, yt - e, c1), M(xb - e, yt, c1)], eb, F(M(xa, yt, c0), C, A));
    // (WS-190 cost: a side shows only at the field's two edges - between boards it faces its neighbour across a 12 mm
    //  gap - and no board's own bottom is ever seen: the field's one underside below covers them; 16 -> 10 a board)
    if (k === 0) face(bag, [M(xa, yb, c0), M(xa, yt - e, c0), M(xa, yt - e, c1), M(xa, yb, c1)], nA, F(M(xa, yb, c0), C, UP));
    if (k === n - 1) face(bag, [M(xb, yb, c0), M(xb, yt - e, c0), M(xb, yt - e, c1), M(xb, yb, c1)], A, F(M(xb, yb, c0), C, UP));
    face(bag, [M(xa, yb, c0), M(xb, yb, c0), M(xb, yt, c0), M(xa, yt, c0)], nC, F(M(xa, yb, c0), A, UP));
    face(bag, [M(xa, yb, c1), M(xb, yb, c1), M(xb, yt, c1), M(xa, yt, c1)], C, F(M(xa, yb, c1), A, UP));
    // a board's own tone: most within a few per cent, one in eight a replaced board (fresher) or a tired one (darker)
    const r = rnd();
    aoMul(bag, v0, r < 0.06 ? 1.0 : r < 0.12 ? 0.74 : 0.86 + 0.12 * rnd());
  }
  { const v0 = bag.verts, yu = y - t - 0.004, q = [M(a0, yu, c0), M(a1, yu, c0), M(a1, yu, c1), M(a0, yu, c1)];
    face(bag, q, DN, uvFrame(q[0], C, A)); aoMul(bag, v0, 0.8); }   // the field's underside, under every board
}
// A ROUND PILE from the bed to `top`, its grain along it, smooth-shaded; a worn, slightly smaller top when it stands
// proud of what it carries (`proud`). Leaning by `lean` (x, z per metre of height).
function pile(bags, x, z, bed, top, r, lod, lean, proud) {
  const segs = lod >= 1 ? 6 : 12, h = top - bed, lx = lean ? lean[0] : 0, lz = lean ? lean[1] : 0;
  const dir = nrm([lx, 1, lz]), H = h / dir[1];
  cyl(bags.pile, [x - lx * h, bed, z - lz * h], dir, r, H, segs, !proud, { smooth: true, uvSwap: true, uv: [x * 3.1 % 2, z * 1.7 % 2] });
  if (proud && lod < 1) cyl(bags.pile, [x, top, z], [0, 1, 0], r * 0.92, 0.04, segs, true, { smooth: true });
  hitRod('pile', [x - lx * h, bed, z - lz * h], [x, top + (proud ? 0.04 : 0), z], r);
}
// a timber stick, bevelled at lod 0 (the highlight along its arris is what makes timber read as timber)
const stick = (bag, a, b, hw, ht, up, lod, uv) => beam(bag, a, b, hw, ht, up || [0, 1, 0], 0, lod >= 1 ? { uv } : { bevel: Math.min(0.012, hw * 0.3, ht * 0.3), uv });
// THE TIMBER HANDRAIL: posts every ~2.2 m, a top rail and a mid rail, along a run a -> b at walking level y (yb at b,
// a gangway's climb); lod >= 1: the top rail and every other post
function timberRail(bag, a, b, y, h, lod, yb) {
  const dx = b[0] - a[0], dz = b[1] - a[1], dy = (yb === undefined ? y : yb) - y, L = Math.hypot(dx, dz);
  if (L < 0.3) return;
  // the rail as one slab, deck to the top rail's own top (it sits on the posts, y + h + 0.035, 0.07 either way), past
  // its end posts by their half width
  const hr = h + 0.105, ux = dx / L * 0.05, uz = dz / L * 0.05;
  hitBar('rail', [a[0] - ux, y + hr / 2, a[1] - uz], [b[0] + ux, y + dy + hr / 2, b[1] + uz], 0.06, hr / 2);
  const n = Math.max(1, Math.round(L / 2.2));
  for (let i = 0; i <= n; i++) {
    if (lod >= 1 && i % 2 && i !== n) continue;
    const t = i / n, x = a[0] + dx * t, z = a[1] + dz * t, yy = y + dy * t;
    stick(bag, [x, yy, z], [x, yy + h, z], 0.045, 0.045, [1, 0, 0], lod);
  }
  stick(bag, [a[0], y + h + 0.035, a[1]], [b[0], y + dy + h + 0.035, b[1]], 0.035, 0.07, [0, 1, 0], lod);
  if (lod < 1) stick(bag, [a[0], y + h * 0.5, a[1]], [b[0], y + dy + h * 0.5, b[1]], 0.022, 0.06, [0, 1, 0], lod);
}
// THE GALVANISED CLEAT: a base plate, two stanchions, the horn tapering to its tips
function cleatPro(bags, x, y, z, ax) {
  const M = ax === 'x' ? (u, yy, v) => [x + u, yy, z + v] : (u, yy, v) => [x + v, yy, z + u];
  const s = bags.steel;
  const b0 = M(-0.2, y, -0.07), b1 = M(0.2, y + 0.02, 0.07);
  boxAB(s, [Math.min(b0[0], b1[0]), y, Math.min(b0[2], b1[2])], [Math.max(b0[0], b1[0]), y + 0.02, Math.max(b0[2], b1[2])], { ny: true });
  for (const u of [-0.09, 0.09]) { const p = M(u, y + 0.02, 0); cyl(s, p, [0, 1, 0], 0.032, 0.11, 8, false, { smooth: true }); }
  const a = M(-0.25, y + 0.15, 0), b = M(0.25, y + 0.15, 0), m0 = M(-0.09, y + 0.15, 0), m1 = M(0.09, y + 0.15, 0);
  beam(s, m0, m1, 0.035, 0.03, [0, 1, 0], 0, { bevel: 0.01 });
  beam(s, a, m0, 0.022, 0.022, [0, 1, 0], 0, { bevel: 0.006 });
  beam(s, m1, b, 0.022, 0.022, [0, 1, 0], 0, { bevel: 0.006 });
  // its piece: the horn's length and the plate's width, deck to the horn's top (a wheel rolls over one, a float's
  // step meets it)
  const c0 = M(-0.26, y, -0.075), c1 = M(0.26, y, 0.075);
  hitBox('cleat', [Math.min(c0[0], c1[0]), y, Math.min(c0[2], c1[2])], [Math.max(c0[0], c1[0]), y + 0.185, Math.max(c0[2], c1[2])]);
}

// THE TRESTLE PIER, pro. Same deck, same reach, same head as buildTrestle; built as a pier is.
function buildTrestlePro(bags, P, PL, g, wy, rnd, lights, lod) {
  const y = wy + P.deck;
  const L = P.L, w = P.w, x0 = -PL.L / 2, x1 = x0 + L;
  const T_B = 0.05, J_D = 0.24, CAP = 0.3, yJ = y - T_B, yC = yJ - J_D, yP = yC - CAP;   // boards, joists, the cap, the piles' tops
  const head = Math.round(P.head);
  let hx0 = x1, hx1 = x1, hz0 = -w / 2, hz1 = w / 2;
  if (head === 1) { hz0 = -P.headW / 2; hz1 = P.headW / 2; hx0 = x1 - P.headL; }
  else if (head === 2) { hz0 = -w / 2; hz1 = P.headW; hx0 = x1 - P.headL; }
  const vd = bags.deck.verts, vb = bags.beam.verts, vp = bags.pile.verts;
  // the boards: across the walk, the main run to the head's start, the head its own field
  boards(bags.deck, 'x', x0, head ? hx0 : x1, -w / 2, w / 2, y, rnd, lod);
  if (head) boards(bags.deck, 'x', hx0, hx1, hz0, hz1, y, rnd, lod);
  // the deck as a slab, its boards' top down to the caps' underside (the walk and the head each a piece)
  hitBox('deck', [x0, yC - CAP, -w / 2 - 0.05], [head ? hx0 : x1, y, w / 2 + 0.05]);
  if (head) hitBox('deck', [hx0, yC - CAP, hz0 - 0.05], [hx1, y, hz1 + 0.05]);
  // the joists along the walk (one every ~0.9 m across), the fascia over their ends
  const joists = (xa, xb, za, zb) => {
    const nJ = Math.max(2, Math.round((zb - za) / 0.9) + 1);
    for (let j = 0; j < nJ; j++) {
      if (lod >= 1 && j > 0 && j < nJ - 1) continue;
      const z = za + 0.12 + (zb - za - 0.24) * j / (nJ - 1);
      stick(bags.beam, [xa, yJ - J_D / 2, z], [xb, yJ - J_D / 2, z], 0.05, J_D / 2, [0, 1, 0], lod, [z, 0]);
    }
    if (lod < 1) for (const z of [za - 0.025, zb + 0.025]) stick(bags.beam, [xa, yJ - 0.14, z], [xb, yJ - 0.14, z], 0.022, 0.13, [0, 1, 0], lod, [z * 2, 0]);
  };
  joists(x0, head ? hx0 : x1, -w / 2, w / 2);
  if (head) joists(hx0, hx1, hz0, hz1);
  // a bent: its piles to the bed (the outer ones battered), the double cap across them, X-bracing on alternate bents
  const bent2 = (x, za, zb, nP, brace, last) => {
    const N = Math.max(2, Math.round(nP)), zs = [];
    for (let i = 0; i < N; i++) zs.push(za + 0.35 + (zb - za - 0.7) * (N === 1 ? 0.5 : i / (N - 1)));
    const lowW = wy - P.tide * 0.5 + 0.3;   // the braces stop above half tide (below it they would be in the weed)
    zs.forEach((z, i) => {
      const t = N === 1 ? 0.5 : i / (N - 1), lean = (t - 0.5) * 2 * P.batter;
      const bed = Math.min(g(x, z + lean * 3), yP - 0.5) - 0.6;
      pile(bags, x, z, bed, yP, P.pileR, lod, [0, lean], false);
    });
    // the cap: two timbers either side of the piles' heads, through-bolted (the bolts' heads are galvanised)
    for (const s of lod >= 1 ? [0] : [-1, 1]) {
      const xo = x + s * (P.pileR + 0.04);
      stick(bags.beam, [xo, yC - CAP / 2, za - 0.18], [xo, yC - CAP / 2, zb + 0.18], lod >= 1 ? P.pileR + 0.08 : 0.04, CAP / 2, [0, 1, 0], lod, [x, 0]);
    }
    hitBox('cap', [x - P.pileR - 0.1, yC - CAP, za - 0.18], [x + P.pileR + 0.1, yC, zb + 0.18]);   // its ends past the deck's edge, its bolts
    if (lod < 1) for (const z of zs) cyl(bags.steel, [x - P.pileR - 0.09, yC - CAP / 2, z], [1, 0, 0], 0.025, 2 * P.pileR + 0.18, 6, true, {});
    if (brace && lod < 1 && yC - CAP - lowW > 0.8) {
      const za2 = zs[0], zb2 = zs[zs.length - 1], xf = x + P.pileR + 0.03, top = yC - CAP - 0.05;
      stick(bags.beam, [xf, top, za2], [xf, lowW, zb2], 0.03, 0.09, [1, 0, 0], lod, [x, 1]);
      stick(bags.beam, [xf + 0.07, lowW, za2], [xf + 0.07, top, zb2], 0.03, 0.09, [1, 0, 0], lod, [x, 2]);
      // (the stick's 0.09 is along x - its `up` - and its 0.03 across the run: the bar's hw is level, so 0.09 hw, 0.03 hh)
      hitBar('brace', [xf, top, za2], [xf, lowW, zb2], 0.09, 0.03); hitBar('brace', [xf + 0.07, lowW, za2], [xf + 0.07, top, zb2], 0.09, 0.03);
    }
  };
  const nB = Math.max(2, Math.round(L / P.bay));
  for (let i = 0; i <= nB; i++) {
    const x = x0 + Math.min(L * i / nB, L - 0.2) + (i === 0 ? 0.2 : 0);
    if (head && x > hx0 + 0.3) continue;                 // the head's own bents carry it from there
    bent2(x, -w / 2, w / 2, P.pilesPerBent, i % 2 === 1, i === nB);
  }
  if (head) {
    const nH = Math.max(2, Math.round((hx1 - hx0) / P.bay)), nPH = Math.max(2, Math.round((hz1 - hz0) / 2.2) + 1);
    for (let i = 0; i <= nH; i++) bent2(hx0 + 0.3 + (hx1 - hx0 - 0.6) * i / nH, hz0, hz1, nPH, i % 2 === 0, i === nH);
    // the head's fender piles along its seaward face, standing proud of the deck, and two timber bollards
    const nF = Math.max(2, Math.round((hz1 - hz0) / 2.5));
    for (let i = 0; i <= nF; i++) {
      const z = hz0 + 0.3 + (hz1 - hz0 - 0.6) * i / nF, x = hx1 - 0.16;
      pile(bags, x, z, Math.min(g(x, z), y - 1) - 0.6, y + 0.55, 0.15, lod, null, true);
    }
    if (lod < 1) for (const z of [hz0 + 0.5, hz1 - 0.5]) pile(bags, hx0 + 1.2, z, y - 0.4, y + 0.5, 0.17, lod, null, true);
  }
  // the timber handrail: both sides of the walk, round the head but its seaward face (the boats' side)
  if (P.rail) {
    timberRail(bags.beam, [x0, -w / 2 + 0.05], [head ? hx0 : x1, -w / 2 + 0.05], y, P.railH, lod);
    timberRail(bags.beam, [x0, w / 2 - 0.05], [head ? hx0 : x1, w / 2 - 0.05], y, P.railH, lod);
    if (head) {
      if (hz0 < -w / 2 - 0.3) timberRail(bags.beam, [hx0 + 0.05, -w / 2], [hx0 + 0.05, hz0 + 0.05], y, P.railH, lod);
      if (hz1 > w / 2 + 0.3) timberRail(bags.beam, [hx0 + 0.05, w / 2], [hx0 + 0.05, hz1 - 0.05], y, P.railH, lod);
      timberRail(bags.beam, [hx0, hz0 + 0.05], [hx1 - 0.6, hz0 + 0.05], y, P.railH, lod);
      timberRail(bags.beam, [hx0, hz1 - 0.05], [hx1 - 0.6, hz1 - 0.05], y, P.railH, lod);
    }
  } else if (lod < 1) {   // no rail: a timber kerb along the edges
    for (const z of [-w / 2 + 0.08, w / 2 - 0.08]) { stick(bags.beam, [x0, y + 0.07, z], [head ? hx0 : x1, y + 0.07, z], 0.07, 0.07, [0, 1, 0], lod); hitBar('kerb', [x0, y + 0.07, z], [head ? hx0 : x1, y + 0.07, z], 0.07, 0.07); }
  }
  if (P.lamps) for (let x = x0 + P.lampSpc; x < hx1; x += P.lampSpc) lampPost(bags, lights, x, y, w / 2 - 0.25, 3.0);
  // the ladder down to the water at the head: galvanised stringers and rungs
  if (P.ladder && lod < 1) {
    const lx = hx1 - 0.6, zf = (head ? hz1 : w / 2) + 0.14, yl = wy - P.tide - 0.4;
    for (const dx of [-0.22, 0.22]) cyl(bags.steel, [lx + dx, yl, zf], [0, 1, 0], 0.03, y + 0.9 - yl, 8, true, { smooth: true });
    for (let ry = wy - P.tide; ry < y - 0.1; ry += 0.3) cyl(bags.steel, [lx - 0.22, ry, zf], [1, 0, 0], 0.018, 0.44, 6, false, {});
    hitBox('ladder', [lx - 0.26, yl, zf - 0.04], [lx + 0.26, y + 0.9, zf + 0.04]);
  }
  // THE CONTACT BUOYS: long fenders hung off the head's sides and between its fender piles (where a boat lies
  // alongside), two float buoys riding beside it on their lines; a pier with no head has them along its last 8 m
  if (P.fenderBuoys !== 0 && lod < 1) {
    const fh = Math.min(1.1, Math.max(0.5, y - wy - 0.25)), fr = 0.14, yT = y - 0.1;
    const fz0 = head ? hz0 : -w / 2, fz1 = head ? hz1 : w / 2, fxa = head ? hx0 + 0.8 : Math.max(x0 + 1, x1 - 8), fxb = hx1 - 0.6;
    for (let x = fxa; x <= fxb + 1e-6; x += 3) { fender(bags, x, fz0 - 0.03, [0, -1], yT, fh, fr, rnd, y); fender(bags, x, fz1 + 0.03, [0, 1], yT, fh, fr, rnd, y); }
    if (head) { const nF = Math.max(2, Math.round((hz1 - hz0) / 2.5)); for (let i = 0; i < nF; i++) fender(bags, hx1 + 0.02, hz0 + 0.3 + (hz1 - hz0 - 0.6) * (i + 0.5) / nF, [1, 0], yT, fh, fr, rnd, y); }
    for (const sd of [-1, 1]) { const zb = (sd < 0 ? fz0 : fz1) + sd * 0.55, xb = fxa + 1.4; floatBuoy(bags, xb, zb, wy, 0.3, rnd, [xb + 0.3, y - 0.05, (sd < 0 ? fz0 : fz1)]); }
  }
  aoUnder(bags.beam, vb, y, 2.5); aoUnder(bags.pile, vp, y, 1.5, 0.72); aoUnder(bags.deck, vd, y + 0.001, 0.3);
  // WET LOW, DRY HIGH (the user 8 Dec: "much darker close to the water, then lighter as they are exposed to the air"): the
  // piles and the braces dark through the tide's wash, lightening to their own tone at high water. (9 Dec: the deck's shade
  // ran 5 m down a pile, darkest at its top, and the ramp a metre past high water: the two cancelled, ~0.4 from the water
  // to the cap - one dark colour in the stills. Now the shade is the cap's last 1.5 m and the ramp ends at high water:
  // 0.36 at the water to ~0.72 under the cap, twice as light.)
  { const hw = wy + (P.tide || 2.4); aoRamp(bags.pile, vp, wy - 0.3, hw, 0.38, 1); aoRamp(bags.beam, vb, wy - 0.3, hw + 1, 0.5, 1); }
  return { deckY: y, head: head ? { x0: hx0, x1: hx1, z0: hz0, z1: hz1 } : null, root: [x0, y, 0], tip: [hx1, y, 0] };
}

// THE FLOAT, pro. Same deck height (the freeboard), same reach, same fingers at the same pitch, same gangway ends.
function buildFloatPro(bags, P, PL, g, wy, rnd, lights, lod) {
  const y = wy + P.freeboard, fl = P.floatL, fw = P.floatW, x0 = -fl / 2, x1 = fl / 2;
  const yB = y - 0.07, yK = wy - 0.45;   // the pontoon's top (under the boards' frame) and its keel
  const vd = bags.deck.verts, vbd = bags.body.verts, vbm = bags.beam.verts;
  // the pontoons: modules of ~6 m, their edges chamfered, a joint between them
  const pontoons = (xa, xb, za, zb, along) => {
    const Lr = along === 'x' ? xb - xa : zb - za, nM = lod >= 1 ? 1 : Math.max(1, Math.round(Lr / 6)), J = lod >= 1 ? 0 : 0.03;
    for (let m = 0; m < nM; m++) {
      const t0 = m / nM, t1 = (m + 1) / nM;
      const a = along === 'x' ? [xa + (xb - xa) * t0 + J, (yB + yK) / 2, (za + zb) / 2] : [(xa + xb) / 2, (yB + yK) / 2, za + (zb - za) * t0 + J];
      const b = along === 'x' ? [xa + (xb - xa) * t1 - J, (yB + yK) / 2, (za + zb) / 2] : [(xa + xb) / 2, (yB + yK) / 2, za + (zb - za) * t1 - J];
      const hw = (along === 'x' ? zb - za : xb - xa) / 2 - 0.03;
      beam(bags.body, a, b, hw, (yB - yK) / 2, [0, 1, 0], 0, lod >= 1 ? {} : { bevel: 0.06, uv: [rnd() * 3, rnd() * 3] });
      // the joint's galvanised connector plates, through-bolted on both outer faces (where two modules are tied)
      if (m > 0 && lod < 1) for (const sd of [-1, 1]) {
        if (along === 'x') { const xj = xa + (xb - xa) * t0, zf = sd > 0 ? zb + 0.095 : za - 0.095; boxAB(bags.steel, [xj - 0.14, y - 0.22, Math.min(zf, zf + sd * 0.012)], [xj + 0.14, y - 0.04, Math.max(zf, zf + sd * 0.012)], {}); }
        else { const zj = za + (zb - za) * t0, xf = sd > 0 ? xb + 0.095 : xa - 0.095; boxAB(bags.steel, [Math.min(xf, xf + sd * 0.012), y - 0.22, zj - 0.14], [Math.max(xf, xf + sd * 0.012), y - 0.04, zj + 0.14], {}); }
      }
    }
    // the run as one piece: the pontoon's keel to the boards' top, its walers' faces
    const wb = P.bumper ? 0.1 : 0;
    if (along === 'x') hitBox('float', [xa, yK, za - wb], [xb, y, zb + wb]); else hitBox('float', [xa - wb, yK, za], [xb + wb, y, zb]);
  };
  // the frame under the boards and the walers along both edges (timber), the boards across
  const walers = (xa, xb, za, zb, along) => {
    if (along === 'x') for (const z of [za - 0.04, zb + 0.04]) stick(bags.beam, [xa, y - 0.13, z], [xb, y - 0.13, z], 0.05, 0.09, [0, 1, 0], lod, [z, 0]);
    else for (const x of [xa - 0.04, xb + 0.04]) stick(bags.beam, [x, y - 0.13, za], [x, y - 0.13, zb], 0.05, 0.09, [0, 1, 0], lod, [x, 0]);
  };
  pontoons(x0, x1, -fw / 2, fw / 2, 'x');
  boards(bags.deck, 'x', x0, x1, -fw / 2, fw / 2, y, rnd, lod, { bw: 0.15, t: 0.045 });
  if (P.bumper) walers(x0, x1, -fw / 2, fw / 2, 'x');
  const n = Math.max(0, Math.round(P.fingers)), fingers = [];
  for (let i = 0; i < n; i++) {
    const x = x0 + P.pitch * 0.5 + i * P.pitch;
    if (x > x1 - 0.5) break;
    const s = (i % 2) ? -1 : 1;                 // alternating sides, as a real harbour's
    const z0 = s > 0 ? fw / 2 : -fw / 2 - P.fingerL, z1 = s > 0 ? fw / 2 + P.fingerL : -fw / 2;
    const fa = x - P.fingerW / 2, fb = x + P.fingerW / 2;
    pontoons(fa, fb, s > 0 ? z0 + 0.04 : z0, s > 0 ? z1 : z1 - 0.04, 'z');
    boards(bags.deck, 'z', z0, z1, fa, fb, y, rnd, lod, { bw: 0.15, t: 0.045 });
    if (P.bumper) walers(fa, fb, s > 0 ? z0 + 0.1 : z0, s > 0 ? z1 : z1 - 0.1, 'z');
    // the knee: a galvanised gusset plate on the deck at the finger's root, both corners
    if (lod < 1) for (const xs of [fa, fb]) {
      const zr = s > 0 ? z0 : z1, dz = 0.9 * s, dxk = xs === fa ? -0.9 : 0.9;
      face(bags.steel, [[xs, y + 0.006, zr], [xs + dxk, y + 0.006, zr], [xs, y + 0.006, zr + dz]], [0, 1, 0]);
    }
    fingers.push({ x, fa, fb, z0, z1, s });
    if (lod < 1) {
      const tip = s > 0 ? z1 : z0, root = s > 0 ? z0 : z1, wb = P.bumper ? 0.09 : 0;
      // a contact buoy each side near its tip, where a bow comes in (a berth's boat brings its own along the length),
      // and a float buoy riding off its tip
      if (P.fenderBuoys !== 0) {
        { const zz = root + s * Math.max(1.2, P.fingerL - 1.4); fender(bags, fa - wb, zz, [-1, 0], y - 0.02, Math.min(0.6, P.freeboard + 0.12), 0.095, rnd); fender(bags, fb + wb, zz, [1, 0], y - 0.02, Math.min(0.6, P.freeboard + 0.12), 0.095, rnd); }
        floatBuoy(bags, fb + 0.45, tip + s * 0.35, wy, 0.24, rnd, [fb - 0.1, y + 0.02, tip - s * 0.15]);
      }
      marker(bags, fb - 0.12, y, tip - s * 0.12);    // its tip's marker light
    }
    if (P.cleats && lod < 1) {
      const za = Math.min(z0, z1) + 1.2, zb = Math.max(z0, z1) - 1.2;
      cleatPro(bags, fa + 0.14, y, za, 'z');
      cleatPro(bags, fb - 0.14, y, zb, 'z');
    }
  }
  // cleats along the main float's open sides (a seaplane ties up anywhere along it)
  if (P.cleats && lod < 1) for (let x = x0 + 2; x < x1 - 1; x += 5) for (const z of [-fw / 2 + 0.14, fw / 2 - 0.14]) cleatPro(bags, x, y, z, 'x');
  // THE CONTACT BUOYS along the main float's open sides: every ~3.5 m, clear of a finger's root and of a guide pile
  if (P.fenderBuoys !== 0 && lod < 1) {
    const wb = P.bumper ? 0.09 : 0, fh = Math.min(0.6, P.freeboard + 0.12);
    for (const sd of [-1, 1]) for (let x = x0 + 1.2; x <= x1 - 1.2 + 1e-6; x += 5) {
      if (fingers.some(q => q.s === sd && x > q.fa - 0.7 && x < q.fb + 0.7)) continue;
      if (sd > 0 && P.guides && [0, 1, 2, 3].some(i => Math.abs(x - (x0 + fl * i / 3)) < 0.9)) continue;
      fender(bags, x, sd * (fw / 2 + wb), [0, sd], y - 0.02, fh, 0.1, rnd);
    }
    // two float buoys off the float's seaward end
    for (const zb of [fw / 2 - 0.3, -fw / 2 + 1.35]) floatBuoy(bags, x1 + 0.5, zb, wy, 0.27, rnd, [x1 - 0.1, y + 0.02, zb]);
  }
  // the pile guides: a round pile to the bed, a galvanised hoop riding it, the hoop's bracket bolted to the float
  if (P.guides) for (let i = 0; i <= 3; i++) {
    const x = x0 + fl * i / 3, z = fw / 2 + 0.35;
    const bed = Math.min(g(x, z), wy - 1.0) - 0.6, top = wy + P.tide + 2.2;
    guidePile(bags, x, z, bed, top, 0.22, wy, P.tide, rnd, lod);
    cyl(bags.steel, [x, y - 0.12, z], [0, 1, 0], 0.3, 0.3, lod >= 1 ? 6 : 14, false, { smooth: true });
    hitRod('hoop', [x, y - 0.12, z], [x, y + 0.18, z], 0.3);
    if (lod < 1) boxAB(bags.steel, [x - 0.22, y - 0.1, fw / 2 - 0.02], [x + 0.22, y + 0.02, z - 0.28], {});
    hitBox('bracket', [x - 0.23, y - 0.1, fw / 2 - 0.03], [x + 0.23, y + 0.03, z - 0.27]);
  }
  let gang = null;
  if (P.gangway) {
    // hinged at the shore on its abutment, resting on the float through a transition plate: it leans with the tide
    const gx0 = x0 - P.gangL, gx1 = x0;
    const sy = Math.max(wy + P.tide + 0.6, g(gx0, 0) + 0.4), ye = y + 0.18;
    const w2 = P.gangW / 2;
    gang = { x0: gx0, y0: sy, x1: gx1, y1: ye };
    for (const s of [-1, 1]) stick(bags.steel, [gx0, sy, s * w2], [gx1, ye, s * w2], 0.04, 0.12, [0, 1, 0], lod);
    // its pieces: the walk (stringers and treads) and each truss rail as a slab to its top rail
    // (the walk line itself is the bar's middle: the stringers stand 0.12 either side of it, square to the slope)
    hitBar('gangway', [gx0, sy, 0], [gx1, ye, 0], w2 + 0.045, 0.135);
    // (upright ends: a bar square to the slope cut the top rail's end off at the high, shore end)
    for (const s of [-1, 1]) { const zr = s * w2, ring = (x, yy) => [[x, yy + 0.04, zr - 0.04], [x, yy + 0.04, zr + 0.04], [x, yy + 1.13, zr + 0.04], [x, yy + 1.13, zr - 0.04]];
      hitPrism('gangrail', ring(gx0 - 0.05, sy), ring(gx1 + 0.05, ye + 0.04)); }
    const nS = Math.max(4, Math.round(P.gangL / 0.3));
    for (let i = 0; i < nS; i++) {
      if (lod >= 1 && i % 3) continue;
      const t = (i + 0.5) / nS, x = gx0 + (gx1 - gx0) * t, yy = sy + (ye - sy) * t;
      boxAB(bags.deck, [x - 0.12, yy - 0.04, -w2], [x + 0.12, yy, w2], lod >= 1 ? {} : { uv: undefined }, [rnd() * 3, rnd() * 3]);
      if (lod < 1) boxAB(bags.steel, [x - 0.015, yy, -w2 + 0.05], [x + 0.015, yy + 0.015, w2 - 0.05], { ny: true });   // the anti-slip cleat
    }
    // the truss rail: posts, a top rail, a mid rail, the diagonals between the posts
    for (const s of [-1, 1]) {
      const zr = s * w2;
      const nP = Math.max(2, Math.round(P.gangL / 1.6));
      const at = t => [gx0 + (gx1 - gx0) * t, sy + 0.06 + (ye + 0.1 - sy - 0.06) * t];
      for (let i = 0; i <= nP; i++) { if (lod >= 1 && i % 2 && i !== nP) continue; const [x, yy] = at(i / nP); cyl(bags.steel, [x, yy, zr], [0, 1, 0], 0.025, 1.0, 6, true, {}); }
      cyl(bags.steel, [gx0, sy + 1.06, zr], nrm([gx1 - gx0, ye - sy + 0.04, 0]), 0.03, Math.hypot(gx1 - gx0, ye - sy + 0.04), lod >= 1 ? 5 : 8, true, { smooth: true });
      if (lod < 1) {
        cyl(bags.steel, [gx0, sy + 0.56, zr], nrm([gx1 - gx0, ye - sy + 0.04, 0]), 0.02, Math.hypot(gx1 - gx0, ye - sy + 0.04), 6, true, {});
        for (let i = 0; i < nP; i++) { const [xa, ya] = at(i / nP), [xb, yb] = at((i + 1) / nP); beam(bags.steel, [xa, ya + 0.08, zr], [xb, yb + 0.5, zr], 0.012, 0.012, [0, 1, 0], 0, {}); }
      }
    }
    if (lod < 1) {
      // the transition plate onto the float, the hinge and its concrete abutment ashore
      face(bags.steel, [[gx1 - 0.05, ye, -w2], [gx1 + 0.8, y + 0.012, -w2], [gx1 + 0.8, y + 0.012, w2], [gx1 - 0.05, ye, w2]], [0, 1, 0]);
      cyl(bags.steel, [gx0, sy - 0.06, -w2 - 0.08], [0, 0, 1], 0.06, 2 * w2 + 0.16, 10, true, { smooth: true });
      const gA = g(gx0, 0);
      boxAB(bags.body, [gx0 - 0.9, Math.min(gA, sy - 0.5) - 0.4, -w2 - 0.35], [gx0 + 0.25, sy - 0.12, w2 + 0.35], { ny: true }, [rnd() * 2, rnd() * 2]);
      hitBox('abutment', [gx0 - 0.9, Math.min(gA, sy - 0.5) - 0.4, -w2 - 0.35], [gx0 + 0.25, sy - 0.12, w2 + 0.35]);
      // the hinge (its pin, knuckles and leaves) on the abutment; the gangway's foot on the float (the stringers' ends,
      // the rollers on their tracks) and the transition plate as the ramp it is, not a step
      hitBox('hinge', [gx0 - 0.33, sy - 0.15, -w2 - 0.09], [gx0 + 0.09, sy + 0.03, w2 + 0.09]);
      hitBox('gangfoot', [gx1 - 0.1, y, -w2 - 0.06], [gx1 + 0.25, ye + 0.13, w2 + 0.06]);
      { const pyAt = xx => ye + (y + 0.012 - ye) * (xx - gx1 + 0.05) / 0.85;
        hitPts('plate', [[gx1 + 0.25, y, -w2], [gx1 + 0.25, y, w2], [gx1 + 0.25, pyAt(gx1 + 0.25) + 0.01, -w2], [gx1 + 0.25, pyAt(gx1 + 0.25) + 0.01, w2],
          [gx1 + 0.82, y, -w2], [gx1 + 0.82, y, w2], [gx1 + 0.82, y + 0.02, -w2], [gx1 + 0.82, y + 0.02, w2]]); }
      // THE RAMP THAT RIDES THE TIDE: the hinge's knuckles and leaves ashore; at the float end two rollers under the
      // stringers' feet, each on its galvanised track plate (the gangway's foot rolls along the float as it rises and falls)
      for (const zk of [-w2 + 0.06, 0, w2 - 0.06]) cyl(bags.steel, [gx0, sy - 0.06, zk - 0.11], [0, 0, 1], 0.085, 0.22, 12, true, { smooth: true });
      for (const sd of [-1, 1]) {
        boxAB(bags.steel, [gx0 - 0.32, sy - 0.135, sd * w2 - 0.12], [gx0 - 0.02, sy - 0.115, sd * w2 + 0.12], {});
        const zr = sd * (w2 - 0.02);
        cyl(bags.steel, [gx1 + 0.14, y + 0.084, zr - 0.05], [0, 0, 1], 0.07, 0.1, 12, true, { smooth: true });
        cyl(bags.steel, [gx1 + 0.14, y + 0.084, zr - 0.07], [0, 0, 1], 0.025, 0.14, 8, true, {});
        boxAB(bags.steel, [gx1 + 0.02, y, zr - 0.1], [gx1 + 1.3, y + 0.014, zr + 0.1], { ny: true });
      }
      // ON DRY LAND: STEPS up to the abutment (where its top stands proud of the ground), and THE MARINA GATE on it - posts,
      // a closed gate of pickets, a fence wing to either side
      const dry = gA > wy + 0.25 + P.tide;
      if (dry) {
        const topY = sy - 0.12, xa = gx0 - 0.9, rise0 = topY - gA;
        if (rise0 > 0.3) {
          const n = Math.max(1, Math.round(rise0 / 0.18)), rise = rise0 / (n + 1), run = 0.3, bot = gA - 0.25;
          for (let i = 0; i < n; i++) boxAB(bags.body, [xa - (i + 1) * run, bot, -w2 - 0.05], [xa - i * run, topY - (i + 1) * rise, w2 + 0.05], { ny: true }, [rnd() * 2, rnd() * 2]);
          for (const sd of [-1, 1]) {
            const zs = sd * (w2 + 0.02), xe = xa - n * run;
            cyl(bags.steel, [xa - 0.05, topY, zs], [0, 1, 0], 0.024, 0.95, 8, true, {});
            cyl(bags.steel, [xe + 0.12, gA + rise, zs], [0, 1, 0], 0.024, 0.95, 8, true, {});
            const a = [xa - 0.05, topY + 0.95, zs], b = [xe + 0.12, gA + rise + 0.95, zs];
            cyl(bags.steel, a, nrm([b[0] - a[0], b[1] - a[1], 0]), 0.022, Math.hypot(b[0] - a[0], b[1] - a[1]), 8, true, { smooth: true });
            hitBar('stairrail', [a[0], a[1] - 0.47, zs], [b[0], b[1] - 0.47, zs], 0.03, 0.5);
          }
          hitPts('stairs', [[xa, bot, -w2 - 0.05], [xa, bot, w2 + 0.05], [xa, topY - rise, -w2 - 0.05], [xa, topY - rise, w2 + 0.05],
            [xa - n * run, bot, -w2 - 0.05], [xa - n * run, bot, w2 + 0.05], [xa - n * run, gA + rise, -w2 - 0.05], [xa - n * run, gA + rise, w2 + 0.05]]);
        }
        const xg = gx0 - 0.55, gt = topY, gh = 1.9, pz = w2 + 0.12;
        for (const sd of [-1, 1]) boxAB(bags.steel, [xg - 0.05, gt, sd * pz - 0.05], [xg + 0.05, gt + gh + 0.1, sd * pz + 0.05], {});
        const pickets = (za, zb, yb0, yb1, h) => {
          const np = Math.max(2, Math.round(Math.abs(zb - za) / 0.13));
          for (let i = 0; i <= np; i++) { const z = za + (zb - za) * i / np, yb = yb0 + (yb1 - yb0) * i / np; boxAB(bags.steel, [xg - 0.012, yb + 0.06, z - 0.012], [xg + 0.012, yb + h, z + 0.012], {}); }
          for (const hb of [0.12, h - 0.1]) beam(bags.steel, [xg, yb0 + hb, za], [xg, yb1 + hb, zb], 0.02, 0.025, [0, 1, 0], 0, {});
        };
        pickets(-pz + 0.07, pz - 0.07, gt, gt, gh - 0.05);
        for (const sd of [-1, 1]) {
          const za = sd * (pz + 0.06), zb = sd * (pz + 1.7), ya = g(xg, za), yb = g(xg, zb);
          boxAB(bags.steel, [xg - 0.04, Math.min(ya, yb) - 0.2, zb - 0.04], [xg + 0.04, yb + gh - 0.1, zb + 0.04], {});
          pickets(za, zb, ya, yb, gh - 0.2);
          hitPts('fence', [[xg - 0.06, ya, za], [xg + 0.06, ya, za], [xg - 0.06, ya + gh - 0.2, za], [xg + 0.06, ya + gh - 0.2, za],
            [xg - 0.06, yb, zb], [xg + 0.06, yb, zb], [xg - 0.06, yb + gh - 0.1, zb], [xg + 0.06, yb + gh - 0.1, zb]]);
        }
        hitBox('gate', [xg - 0.06, gt, -pz - 0.05], [xg + 0.06, gt + gh + 0.1, pz + 0.05]);
      }
    }
  }
  // the float's lights: three dock pedestals where the tall lamps stood (the same three lights, waist high)
  if (P.lamps) for (let i = 0; i <= 2; i++) pedestal(bags, lights, x0 + Math.min(fl - 0.4, Math.max(0.4, fl * i / 2)), y, fw / 2 - 0.3, 'x');
  // the rescue ladder off the float's seaward end: galvanised stringers down into the water, grab hoops above the deck
  if (lod < 1) {
    const zl = -fw / 2 + 0.6, xl = x1 + 0.1 + (P.bumper ? 0.06 : 0), yl = wy - 1.1;
    for (const dz of [-0.2, 0.2]) {
      cyl(bags.steel, [xl, yl, zl + dz], [0, 1, 0], 0.024, y - yl, 8, true, { smooth: true });
      beam(bags.steel, [xl, y, zl + dz], [xl - 0.25, y + 0.55, zl + dz], 0.018, 0.018, [0, 0, 1], 0, {});
      beam(bags.steel, [xl - 0.25, y + 0.55, zl + dz], [xl - 0.45, y + 0.02, zl + dz], 0.018, 0.018, [0, 0, 1], 0, {});
    }
    for (let ry = yl + 0.25; ry < y - 0.1; ry += 0.28) cyl(bags.steel, [xl, ry, zl - 0.2], [0, 0, 1], 0.016, 0.4, 6, false, {});
    hitBox('ladder', [xl - 0.47, yl, zl - 0.25], [xl + 0.04, y + 0.57, zl + 0.25]);   // (its grab hoops come back over the deck)
  }
  aoUnder(bags.body, vbd, y, 1.0); aoUnder(bags.beam, vbm, y + 0.02, 0.6); aoUnder(bags.deck, vd, y + 0.001, 0.2);
  return { deckY: y, x0, x1, fw, slips: n, gang };
}

// ---- the builds ---------------------------------------------------------
function buildTrestle(bags, P, PL, g, wy, rnd, lights) {
  const y = wy + P.deck;
  const L = P.L, w = P.w, x0 = -PL.L / 2, x1 = x0 + L;
  planking(bags, x0, x1, -w / 2, w / 2, y);
  for (const s of [-1, 1]) beam(bags.beam, [x0, y - 0.16, s * (w / 2 - 0.25)], [x1, y - 0.16, s * (w / 2 - 0.25)], 0.1, 0.16, [0, 1, 0], 0, {});
  const nB = Math.max(2, Math.round(L / P.bay));
  for (let i = 0; i <= nB; i++) bent(bags, x0 + L * i / nB, y, w, P.pilesPerBent, P.pileR, P.batter, g);
  const head = Math.round(P.head);
  let hx0 = x1, hx1 = x1, hz0 = -w / 2, hz1 = w / 2;
  if (head > 0) {
    if (head === 1) { hz0 = -P.headW / 2; hz1 = P.headW / 2; hx0 = x1 - P.headL; hx1 = x1; }
    else { hz0 = -w / 2; hz1 = P.headW; hx0 = x1 - P.headL; hx1 = x1; }
    planking(bags, hx0, hx1, hz0, hz1, y);
    const nH = Math.max(2, Math.round((hz1 - hz0) / P.bay));
    for (let i = 0; i <= nH; i++) {
      const z = hz0 + (hz1 - hz0) * i / nH;
      for (const x of [hx0 + 0.4, hx1 - 0.4]) {
        const bed = Math.min(g(x, z), y - 0.5) - 0.6;
        cyl(bags.pile, [x, bed, z], [0, 1, 0], P.pileR, y - bed, 9, true, {});
      }
    }
  }
  if (P.rail) {
    railRun(bags, [x0, -w / 2 + 0.06], [hx0, -w / 2 + 0.06], y, P.railH);
    railRun(bags, [x0, w / 2 - 0.06], [hx0, w / 2 - 0.06], y, P.railH);
    if (head > 0) {
      railRun(bags, [hx0, hz0 + 0.06], [hx1, hz0 + 0.06], y, P.railH);
      railRun(bags, [hx1, hz0 + 0.06], [hx1, hz1 - 0.06], y, P.railH);
      railRun(bags, [hx1, hz1 - 0.06], [hx0, hz1 - 0.06], y, P.railH);
    }
  }
  if (P.lamps) for (let x = x0 + P.lampSpc; x < hx1; x += P.lampSpc) lampPost(bags, lights, x, y, w / 2 - 0.25, 3.0);
  if (P.ladder) {
    const lx = hx1 - 0.6;
    for (const s of [-0.22, 0.22]) cyl(bags.steel, [lx, wy - P.tide - 0.4, (head ? hz1 : w / 2) + 0.12 + s * 0], [0, 1, 0], 0.03, y - (wy - P.tide - 0.4), 6, true, {});
    for (let ry = wy - P.tide; ry < y; ry += 0.32) beam(bags.steel, [lx, ry, (head ? hz1 : w / 2) - 0.1], [lx, ry, (head ? hz1 : w / 2) + 0.28], 0.025, 0.02, [0, 1, 0], 0, {});
  }
  return { deckY: y, head: head ? { x0: hx0, x1: hx1, z0: hz0, z1: hz1 } : null, root: [x0, y, 0], tip: [hx1, y, 0] };
}

function buildFloat(bags, P, PL, g, wy, rnd, lights) {
  // A FLOAT IS NOT A PIER ON SHORT LEGS. Its deck sits `freeboard` over the water
  // whatever the tide does, its body is a box in the water, and what holds it in
  // place is a pile GUIDE, not a bent: the collar rides up and down the pile.
  const y = wy + P.freeboard;
  const fl = P.floatL, fw = P.floatW;
  const x0 = -fl / 2, x1 = fl / 2;
  boxAB(bags.body, [x0, wy - 0.45, -fw / 2], [x1, y - 0.07, fw / 2], {});
  planking(bags, x0, x1, -fw / 2, fw / 2, y);
  const n = Math.max(0, Math.round(P.fingers));
  for (let i = 0; i < n; i++) {
    const x = x0 + P.pitch * 0.5 + i * P.pitch;
    if (x > x1 - 0.5) break;
    const s = (i % 2) ? -1 : 1;                 // alternating sides, as a real harbour's
    const z0 = s > 0 ? fw / 2 : -fw / 2 - P.fingerL, z1 = s > 0 ? fw / 2 + P.fingerL : -fw / 2;
    boxAB(bags.body, [x - P.fingerW / 2, wy - 0.35, z0], [x + P.fingerW / 2, y - 0.07, z1], {});
    planking(bags, x - P.fingerW / 2, x + P.fingerW / 2, z0, z1, y);
    // the cleats sit ALONG the finger, not off its end: `z0 + s * L` walked the
    // wrong way on the sides where s is -1 and threw them 11 m into the water
    if (P.cleats) {
      const za = Math.min(z0, z1) + 1.2, zb = Math.max(z0, z1) - 1.2;
      cleat(bags, x - P.fingerW / 2 - 0.02, y, za);
      cleat(bags, x + P.fingerW / 2 + 0.02, y, zb);
    }
  }
  if (P.bumper) for (const s of [-1, 1]) beam(bags.beam, [x0, y - 0.12, s * (fw / 2 + 0.05)], [x1, y - 0.12, s * (fw / 2 + 0.05)], 0.06, 0.1, [0, 1, 0], 0, {});
  if (P.guides) for (let i = 0; i <= 3; i++) {
    const x = x0 + (fl) * i / 3, z = fw / 2 + 0.35;
    const bed = Math.min(g(x, z), wy - 1.0) - 0.6;
    cyl(bags.pile, [x, bed, z], [0, 1, 0], 0.22, (wy + P.tide + 2.2) - bed, 9, true, {});
    boxAB(bags.steel, [x - 0.4, y - 0.05, z - 0.45], [x + 0.4, y + 0.5, z + 0.45], { py: true, ny: true });
  }
  if (P.gangway) {
    // hinged at the shore, resting on the float: it leans with the tide
    const gx0 = x0 - P.gangL, gx1 = x0;
    const sy = Math.max(wy + P.tide + 0.6, g(gx0, 0) + 0.4);
    const w2 = P.gangW / 2;
    for (const s of [-1, 1]) beam(bags.steel, [gx0, sy, s * w2], [gx1, y + 0.18, s * w2], 0.06, 0.12, [0, 1, 0], 0, {});
    const nS = Math.max(4, Math.round(P.gangL / 0.4));
    for (let i = 0; i < nS; i++) {
      const t = (i + 0.5) / nS, x = gx0 + (gx1 - gx0) * t, yy = sy + (y + 0.18 - sy) * t;
      boxAB(bags.deck, [x - 0.16, yy - 0.04, -w2], [x + 0.16, yy, w2], {});
    }
    railRun(bags, [gx0, -w2], [gx1, -w2], sy + 0.1, 1.0, y + 0.28);
    railRun(bags, [gx0, w2], [gx1, w2], sy + 0.1, 1.0, y + 0.28);
  }
  if (P.lamps) for (let i = 0; i <= 2; i++) lampPost(bags, lights, x0 + fl * i / 2, y, fw / 2 - 0.2, 2.6);
  return { deckY: y, x0, x1, fw, slips: n };
}

function buildMound(bags, P, PL, g, wy, rnd, lights) {
  // THE MOUND: a trapezoid swept along x, its toes where the slope meets the bed.
  const top = wy + P.crestH, hw = P.crest / 2;
  const x0 = -P.L / 2, x1 = P.L / 2;
  const n = Math.max(2, Math.round(P.L / 6));
  const rings = [];
  for (let i = 0; i <= n; i++) {
    const x = x0 + (x1 - x0) * i / n;
    const bed = Math.min(g(x, 0), top - 0.8);
    const toe = hw + (top - bed) * P.slope;
    rings.push({ x, bed, toe });
  }
  for (let i = 0; i < n; i++) {
    const a = rings[i], b = rings[i + 1];
    // the two flanks and the crest, as quads
    face(bags.rock, [[a.x, a.bed, -a.toe], [b.x, b.bed, -b.toe], [b.x, top, -hw], [a.x, top, -hw]], null, uvFrame([a.x, a.bed, -a.toe], [1, 0, 0], [0, 1, 0], null));
    face(bags.rock, [[a.x, top, hw], [b.x, top, hw], [b.x, b.bed, b.toe], [a.x, a.bed, a.toe]], null, uvFrame([a.x, top, hw], [1, 0, 0], [0, 0, 1], null));
    face(bags.rock, [[a.x, top, -hw], [b.x, top, -hw], [b.x, top, hw], [a.x, top, hw]], [0, 1, 0], uvFrame([a.x, top, -hw], [1, 0, 0], [0, 0, 1], null));
  }
  // the two ends, closed
  for (const e of [rings[0], rings[n]]) {
    face(bags.rock, [[e.x, e.bed, -e.toe], [e.x, top, -hw], [e.x, top, hw], [e.x, e.bed, e.toe]], null, uvFrame([e.x, e.bed, -e.toe], [0, 0, 1], [0, 1, 0], null));
  }
  if (P.stones) {
    // armour: rough blocks sitting on the flanks and the crest, thinning down the slope
    const N = Math.max(8, Math.round(P.L * 1.4));
    for (let i = 0; i < N; i++) {
      const t = rnd(), x = x0 + (x1 - x0) * t;
      const r0 = rings[Math.min(n, Math.max(0, Math.round(t * n)))];
      const u = rnd() * 2 - 1, s = Math.sign(u) || 1, a = Math.abs(u);
      const zf = hw + a * (r0.toe - hw), yy = top - a * (top - r0.bed);
      const r = P.stoneR * (0.55 + rnd() * 0.9);
      const cx = x, cz = s * zf, cy = yy + r * 0.35;
      boxAB(bags.rock, [cx - r, cy - r * 0.8, cz - r * 0.9], [cx + r * 0.95, cy + r * 0.7, cz + r], {});
    }
  }
  if (P.beacon) {
    cyl(bags.steel, [x1 - 1.4, top, 0], [0, 1, 0], 0.09, 4.2, 7, true, {});
    boxAB(bags.glass, [x1 - 1.62, top + 4.2, -0.22], [x1 - 1.18, top + 4.6, 0.22], {});
    lights.push({ x: x1 - 1.4, y: top + 4.4, z: 0, col: [0.4, 1, 0.5], k: 1, range: 40, kind: 'beacon' });
  }
  return { top, hw, x0, x1 };
}

function buildWharf(bags, P, PL, g, wy, rnd, lights) {
  const y = wy + P.deck, L = P.L, w = P.w;
  const x0 = -L / 2, x1 = L / 2;
  planking(bags, x0, x1, -w / 2, w / 2, y);
  const nB = Math.max(2, Math.round(L / P.bay));
  for (let i = 0; i <= nB; i++) bent(bags, x0 + L * i / nB, y, w, P.pilesPerBent, P.pileR, P.batter, g);
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
    const z = s * (w / 2 - 0.3 - k * (w / 2 - 0.6) / 2.2);
    beam(bags.beam, [x0, y - 0.18, z], [x1, y - 0.18, z], 0.11, 0.2, [0, 1, 0], 0, {});
  }
  if (P.fenders) for (let x = x0 + 3; x < x1; x += 6) for (const s of [-1, 1]) {
    const z = s * (w / 2 + 0.22);
    const bed = Math.min(g(x, z), y - 0.5) - 0.6;
    cyl(bags.pile, [x, bed, z], [0, 1, 0], P.pileR * 0.9, (y + 0.5) - bed, 9, true, {});
  }
  if (P.bollards) for (let x = x0 + 5; x < x1; x += 10) for (const s of [-1, 1]) {
    const z = s * (w / 2 - 0.5);
    cyl(bags.steel, [x, y, z], [0, 1, 0], 0.16, 0.55, 8, true, {});
    cyl(bags.steel, [x, y + 0.55, z], [0, 1, 0], 0.22, 0.12, 8, true, {});
  }
  if (P.rail) { railRun(bags, [x0, -w / 2 + 0.08], [x1, -w / 2 + 0.08], y, P.railH); railRun(bags, [x0, w / 2 - 0.08], [x1, w / 2 - 0.08], y, P.railH); }
  if (P.lamps) for (let x = x0 + P.lampSpc; x < x1; x += P.lampSpc) for (const sd of [-1, 1]) lampPost(bags, lights, x, y, sd * (w / 2 - 0.4), 4.0);
  if (P.ladder) for (const s of [-1, 1]) {
    const z = s * (w / 2 + 0.1), lx = x0 + L * 0.25;
    for (let ry = wy - P.tide; ry < y; ry += 0.32) beam(bags.steel, [lx - 0.2, ry, z], [lx + 0.2, ry, z], 0.025, 0.02, [0, 1, 0], 0, {});
  }
  return { deckY: y, x0, x1, w };
}

function buildPens(bags, P, PL, g, wy, rnd, lights) {
  const R = Math.max(1, Math.round(P.rows)), C = Math.max(1, Math.round(P.cols)), s = P.pen, c = P.collar;
  const X0 = -PL.L / 2, Z0 = -PL.w / 2;
  const y = wy + 0.28;
  // the collar grid: one walkway frame per pen, shared between neighbours
  for (let i = 0; i <= C; i++) {
    const x = X0 + c / 2 + i * s;
    boxAB(bags.body, [x - c / 2, wy - 0.22, Z0], [x + c / 2, y - 0.05, Z0 + R * s + c], {});
    planking(bags, x - c / 2, x + c / 2, Z0, Z0 + R * s + c, y);
  }
  for (let j = 0; j <= R; j++) {
    const z = Z0 + c / 2 + j * s;
    boxAB(bags.body, [X0, wy - 0.22, z - c / 2], [X0 + C * s + c, y - 0.05, z + c / 2], {});
    planking(bags, X0, X0 + C * s + c, z - c / 2, z + c / 2, y);
  }
  // the handrail round the outside
  const ex0 = X0, ex1 = X0 + C * s + c, ez0 = Z0, ez1 = Z0 + R * s + c;
  railRun(bags, [ex0, ez0], [ex1, ez0], y, 1.0);
  railRun(bags, [ex1, ez0], [ex1, ez1], y, 1.0);
  railRun(bags, [ex1, ez1], [ex0, ez1], y, 1.0);
  railRun(bags, [ex0, ez1], [ex0, ez0], y, 1.0);
  // the nets: a tapering box under each pen, drawn as four sheets and a bottom
  for (let i = 0; i < C; i++) for (let j = 0; j < R; j++) {
    const x0 = X0 + c + i * s, x1 = x0 + s - c, z0 = Z0 + c + j * s, z1 = z0 + s - c;
    const k = 0.18, b = wy - P.netD;
    const bx0 = x0 + (x1 - x0) * k / 2, bx1 = x1 - (x1 - x0) * k / 2, bz0 = z0 + (z1 - z0) * k / 2, bz1 = z1 - (z1 - z0) * k / 2;
    face(bags.net, [[x0, wy, z0], [x1, wy, z0], [bx1, b, bz0], [bx0, b, bz0]], null, uvFrame([x0, wy, z0], [1, 0, 0], [0, -1, 0], null));
    face(bags.net, [[x1, wy, z1], [x0, wy, z1], [bx0, b, bz1], [bx1, b, bz1]], null, uvFrame([x1, wy, z1], [-1, 0, 0], [0, -1, 0], null));
    face(bags.net, [[x0, wy, z1], [x0, wy, z0], [bx0, b, bz0], [bx0, b, bz1]], null, uvFrame([x0, wy, z1], [0, 0, -1], [0, -1, 0], null));
    face(bags.net, [[x1, wy, z0], [x1, wy, z1], [bx1, b, bz1], [bx1, b, bz0]], null, uvFrame([x1, wy, z0], [0, 0, 1], [0, -1, 0], null));
    face(bags.net, [[bx0, b, bz0], [bx1, b, bz0], [bx1, b, bz1], [bx0, b, bz1]], [0, -1, 0], uvFrame([bx0, b, bz0], [1, 0, 0], [0, 0, 1], null));
  }
  if (P.feedShed) {
    const fx = ex1 + 4.5, fz = (ez0 + ez1) / 2;
    boxAB(bags.body, [fx - 4, wy - 0.4, fz - 3], [fx + 4, y, fz + 3], {});
    boxAB(bags.deck, [fx - 3.2, y, fz - 2.4], [fx + 3.2, y + 2.6, fz + 2.4], {});
    boxAB(bags.steel, [fx - 3.4, y + 2.6, fz - 2.6], [fx + 3.4, y + 2.9, fz + 2.6], {});
    // the walkway over to it
    planking(bags, ex1, fx - 4, fz - 0.6, fz + 0.6, y);
    railRun(bags, [ex1, fz - 0.6], [fx - 4, fz - 0.6], y, 1.0);
    railRun(bags, [ex1, fz + 0.6], [fx - 4, fz + 0.6], y, 1.0);
  }
  if (P.buoys) for (let i = 0; i < 8; i++) {
    const a = Math.PI * 2 * (i + 0.5) / 8;
    const x = (ex0 + ex1) / 2 + Math.cos(a) * (PL.L / 2 + 9), z = (ez0 + ez1) / 2 + Math.sin(a) * (PL.w / 2 + 9);
    cyl(bags.buoy, [x, wy - 0.35, z], [0, 1, 0], 0.55, 0.95, 8, true, {});
  }
  return { deckY: y, pens: R * C, ex0, ex1, ez0, ez1 };
}

// THE SEAPLANE RAMP (WS-131, the user 30 Nov: "a simple asset, but well made ... A flat part as a platform to start from,
// then a slope getting into the water"). ONE SLAB on the cut ground: its deck exactly on the profile the world cut
// (slipOf, + DECK_LIFT so the 0.5 / 2 m terrain under it never shows through), a skirt down into the bank on every side
// (the feather meets the deck at its edge; the skirt hides the coarse ground mesh's chord), a toe footing, kerbs along
// both sides; timber = boards across on a dark sub-deck. Its tide mark (applyFinish, P.tide over the water) makes the
// part under the water wet, dark and weedy. Cost: the slab (+ the planks on timber) and two steel bollards - two draws
// on concrete, ~150 triangles. The deck is the WORLD'S GROUND (27_premises 'slip'), so its bags carry hitGround.
const DECK_LIFT = 0.02, SKIRT = 1.5;
function buildRamp(bags, P0, PL, g, wy0, rnd, lights, lod) {
  const P = Object.assign({}, RAMP_DEF, P0), S = slipOf(P), timber = Math.round(+P.rampMat) === 1;
  // the water the cut used: the composer's (P.waterY); with none, the platform on the ground at its middle (the shelf's own fallback)
  const wy = isFinite(P.waterY) ? wy0 : g((S.x0 + S.xb) / 2, 0) - S.yP;
  const yAt = x => wy + slipY(S, x) + DECK_LIFT;
  const B = bags.slab, hw = S.deckHw, kw = P.kerbs ? KERB_W : 0, ow = hw + kw, kh = P.kerbs ? clamp(+P.kerbH || 0.18, 0.08, 0.4) : 0;
  const xs = [S.x0, S.xb, S.x1];
  const up = [0, 1, 0];
  // the deck: the platform and the slope (two planes, the crease at xb); on timber a sub-deck 4 cm down under the boards
  const subD = timber ? 0.04 : 0;
  for (let i = 0; i < 2; i++) {
    const a = xs[i], b = xs[i + 1];
    face(B, [[a, yAt(a) - subD, -hw], [b, yAt(b) - subD, -hw], [b, yAt(b) - subD, hw], [a, yAt(a) - subD, hw]], up,
         uvFrame([a, yAt(a), -hw], nrm([b - a, yAt(b) - yAt(a), 0]), [0, 0, 1]));
  }
  // the boards (timber): across the ramp, 0.28 m with a 2 cm gap, a board boundary on the crease; far LODs keep the sub-deck
  if (timber && !(lod >= 2)) {
    const bw = 0.30;
    for (let i = 0; i < 2; i++) {
      const a = xs[i], b = xs[i + 1], n = Math.max(1, Math.round((b - a) / bw));
      for (let k = 0; k < n; k++) {
        const u0 = a + (b - a) * k / n + 0.01, u1 = a + (b - a) * (k + 1) / n - 0.01;
        face(bags.planks, [[u0, yAt(u0), -hw + 0.05], [u1, yAt(u1), -hw + 0.05], [u1, yAt(u1), hw - 0.05], [u0, yAt(u0), hw - 0.05]], up,
             uvFrame([u0, yAt(u0), -hw], [0, 0, 1], nrm([u1 - u0, yAt(u1) - yAt(u0), 0]), [rnd() * 3, rnd() * 3]));
      }
    }
  }
  // the kerbs: a band kw wide, kh over the deck, along both sides (their tops follow the profile)
  if (kw > 0) for (const sd of [-1, 1]) for (let i = 0; i < 2; i++) {
    const a = xs[i], b = xs[i + 1], zi = sd * hw, zo = sd * ow;
    face(B, [[a, yAt(a) + kh, zi], [b, yAt(b) + kh, zi], [b, yAt(b) + kh, zo], [a, yAt(a) + kh, zo]], up);
    face(B, [[a, yAt(a) - subD, zi], [b, yAt(b) - subD, zi], [b, yAt(b) + kh, zi], [a, yAt(a) + kh, zi]], [0, 0, -sd]);
  }
  // the skirt: the outer sides (from the kerb's top) and the two ends, SKIRT under the deck; the toe a footing 0.6 m deeper
  for (const sd of [-1, 1]) for (let i = 0; i < 2; i++) {
    const a = xs[i], b = xs[i + 1], z = sd * ow, t = kh;
    const da = SKIRT + (i === 1 ? 0.6 * (a - S.xb) / (S.x1 - S.xb) : 0), db = SKIRT + (i === 1 ? 0.6 : 0);
    face(B, [[a, yAt(a) + t, z], [b, yAt(b) + t, z], [b, yAt(b) - db, z], [a, yAt(a) - da, z]], [0, 0, sd]);
  }
  face(B, [[S.x0, yAt(S.x0) + kh, -ow], [S.x0, yAt(S.x0) + kh, ow], [S.x0, yAt(S.x0) - SKIRT, ow], [S.x0, yAt(S.x0) - SKIRT, -ow]], [-1, 0, 0]);
  // the toe's end face, down to the footing
  face(B, [[S.x1, yAt(S.x1) - subD, -ow], [S.x1, yAt(S.x1) - subD, ow], [S.x1, yAt(S.x1) - SKIRT - 0.6, ow], [S.x1, yAt(S.x1) - SKIRT - 0.6, -ow]], [1, 0, 0]);
  if (kw > 0) for (const sd of [-1, 1]) {   // the kerbs' ends over the deck, at the back and at the toe
    face(B, [[S.x0, yAt(S.x0) - subD, sd * hw], [S.x0, yAt(S.x0) + kh, sd * hw], [S.x0, yAt(S.x0) + kh, sd * ow], [S.x0, yAt(S.x0) - subD, sd * ow]], [-1, 0, 0]);
    face(B, [[S.x1, yAt(S.x1) - subD, sd * hw], [S.x1, yAt(S.x1) + kh, sd * hw], [S.x1, yAt(S.x1) + kh, sd * ow], [S.x1, yAt(S.x1) - subD, sd * ow]], [1, 0, 0]);
  }
  // two mooring bollards on the kerbs at the head of the slope (a line ashore while the floats sit at the toe)
  if (P.bollards && kw > 0 && !(lod >= 2)) for (const sd of [-1, 1]) {
    const x = S.xb - 1.2, z = sd * (hw + kw / 2), y = yAt(x) + kh;
    cyl(bags.steel, [x, y, z], [0, 1, 0], 0.13, 0.45, 8, true, {});
    cyl(bags.steel, [x, y + 0.45, z], [0, 1, 0], 0.18, 0.1, 8, true, {});
  }
  // the ground the deck IS, in the item's frame (the people and the yard stand on it; stats.ground)
  const groundAt = (lx, lz) => (Math.abs(lz) <= ow ? yAt(clamp(lx, S.x0, S.x1)) : g(lx, lz));
  return { deckY: wy + S.yP + DECK_LIFT, top: wy + S.yP + DECK_LIFT + kh, slip: S, waterLine: wy, groundAt };
}

// ---- build --------------------------------------------------------------
function build(P0, lod, F) {
  const P = Object.assign({}, DEF, P0 || {});
  const PL = plan(P);
  const bags = {};
  for (const k of BAGS.concat(EXTRA)) bags[k] = Bag(k);
  const rnd = rng(P.seed);
  const lights = [];
  // a finite water level or nothing is drawn at all: the composer answers
  // -Infinity where no water body touches the item (27_premises.js waterAt
  // ring-samples for exactly this reason), and every vertex then went to NaN
  const wy = isFinite(P.waterY) ? P.waterY : DEF.waterY;
  // the seabed, in the item's own frame. Without one (the bench, the gate) a flat
  // bottom a few metres under the water, so a pile still has something to reach.
  const g = typeof P.ground === 'function' ? P.ground : ((lx, lz) => wy - 4.5);
  let out;
  // the collision pieces: a pro pier or float at lod 0 (stats.hit; the far build and the old look keep the raster)
  HIT = (!(lod >= 1) && (PL.kind === 0 || PL.kind === 1) && !PRO_OFF(P)) ? [] : null;
  HIT_SOFT = HIT ? [] : null;
  try {
  if (PL.kind === 0) out = PRO_OFF(P) ? buildTrestle(bags, P, PL, g, wy, rnd, lights) : buildTrestlePro(bags, P, PL, g, wy, rnd, lights, lod | 0);
  else if (PL.kind === 1) out = PRO_OFF(P) ? buildFloat(bags, P, PL, g, wy, rnd, lights) : buildFloatPro(bags, P, PL, g, wy, rnd, lights, lod | 0);
  else if (PL.kind === 2) out = buildMound(bags, P, PL, g, wy, rnd, lights);
  else if (PL.kind === 3) out = buildWharf(bags, P, PL, g, wy, rnd, lights);
  else if (PL.kind === 5) out = buildRamp(bags, P, PL, g, wy, rnd, lights, lod);
  else out = buildPens(bags, P, PL, g, wy, rnd, lights);
  if (HIT && HIT.length) { out.hit = HIT; if (HIT_SOFT.length) out.hitSoft = HIT_SOFT; }
  } finally { HIT = null; HIT_SOFT = null; }
  // WS-190 (A; the user's cost rule via A0, 8 Dec: "no more expensive than today's"): a pro pier or float is at full detail only
  // NEAR - its lod-0 edge comes off this radius, not its length (render_premises: the edge R x F / swapPx, at its
  // 60 m floor at the game's view; the far rung's cull keeps the whole extent, so a long pier never loses its far end). Past it, its lod 1:
  // lighter than the old piers. A dock stand then has the pier it is at in full, the rest light.
  if ((PL.kind === 0 || PL.kind === 1) && !PRO_OFF(P)) out.lodR = LOD_NEAR_R;

  let tris = 0, verts = 0, nan = 0; const per = {};
  const bb = { x0: Infinity, y0: Infinity, z0: Infinity, x1: -Infinity, y1: -Infinity, z1: -Infinity };
  for (const k of BAGS) {
    const d = bags[k].data(); per[k] = bags[k].tris; tris += bags[k].tris; verts += bags[k].verts;
    for (let i = 0; i < d.pos.length; i += 3) {
      const x = d.pos[i], yy = d.pos[i + 1], z = d.pos[i + 2];
      if (!isFinite(x) || !isFinite(yy) || !isFinite(z)) { nan++; continue; }
      if (x < bb.x0) bb.x0 = x; if (x > bb.x1) bb.x1 = x;
      if (yy < bb.y0) bb.y0 = yy; if (yy > bb.y1) bb.y1 = yy;
      if (z < bb.z0) bb.z0 = z; if (z > bb.z1) bb.z1 = z;
    }
  }
  const deckY = out.deckY !== undefined ? out.deckY : (out.top || wy);
  const stats = Object.assign({
    lod: lod === undefined ? 0 : lod, tris, verts, per, bbox: bb, nan, degen: 0,
    kind: KINDS[PL.kind], role: 'marine', foot: PL.foot,
    // every generator publishes a height function: the DECK is what stands on this
    ground: out.groundAt || (() => deckY), floorY: deckY, waterY: wy, deckY,
    ridgeY: bb.y1, eaveY: deckY, footprint: PL.L * PL.w, area: PL.L * PL.w,
    lit: { windows: 0, panes: 0, bulbs: 0, lights: lights },
    groundAO: [],
  }, out);
  return { bags, stats, P, MAT: F ? F.MAT : MAT };
}

function applyFinish(P, F) {
  if (!T) return;
  const M = F ? F.MAT : DEFAULT_FINISH.MAT, SHADE_U = F ? F.SHADE_U : DEFAULT_FINISH.SHADE_U;
  if (!HG || !HG.shadeHouse) return;
  // (WS-131) a timber slipway's sub-deck and kerbs are the dark timber, a concrete one's the weathered concrete
  // (WS-131 fix-2, the final stills 1 Dec: "the concrete looks very pale and flat") THE RAMP WEARS THE HOUSE KIT'S SCANNED SETS:
  // concrete = the 'concrete' set (damaged concrete: its diffuse, normal and roughness maps, tiled in metres as the deck's UVs
  // are) lifted by RAMP_LOOK.gain to the island's apron concrete's brightness (the pavement's concreteA x its grade - GATE
  // WATERRAMP 1 holds the two within 15 %); timber = the 'deckwood' boards on a dark sub-deck. The flat colours stand in
  // where no set is loaded (a bench, a gate), at the same brightness. Was 0xa29f96 flat: ~50 % brighter than the aprons
  if (M.slab && M.slab.color && M.slab.color.setHex && Math.round(+P.kind) === 5) {
    const sets = HG && HG.libSets ? HG.libSets() : null, timber = Math.round(+P.rampMat) === 1;
    if (timber) { M.slab.color.setHex(RAMP_LOOK.subdeck); if (sets && sets.deckwood && HG.dressMat) HG.dressMat(M.planks, 'deckwood', 0); }
    else if (sets && sets.concrete && HG.dressMat) { HG.dressMat(M.slab, 'concrete', 0); M.slab.color.setScalar(RAMP_LOOK.gain); }
    else M.slab.color.setHex(RAMP_LOOK.flat);
  } else if (M.slab && M.slab.color && M.slab.color.setHex) M.slab.color.setHex(RAMP_LOOK.flat);
  // (WS-190) THE PIERS AND FLOATS WEAR THE LIBRARY'S SCANNED SETS (PRO_LOOK): sawn timber, creosoted piles, galvanised
  // steel, concrete pontoons - each set's maps, tinted; the flat colours stay where no set is loaded (a bench, a gate)
  if (PRO_KINDS.indexOf(Math.round(+P.kind)) >= 0 && !PRO_OFF(P) && HG.dressMat) {
    const sets = HG.libSets ? HG.libSets() : null;
    for (const k in PRO_LOOK) {
      const L = PRO_LOOK[k], m = M[k];
      if (!m || !sets || !sets[L.set]) continue;
      HG.dressMat(m, L.set, 0, { rough: L.rough, nrm: L.nrm });
      if (m.color && L.gain && m.color.setScalar) m.color.setScalar(L.gain); else if (m.color && m.color.setHex) m.color.setHex(L.tint);   // (the concrete set is dark: the ramp lifts it 1.5x too)
    }
    // THE BUOYS WEAR THE STRIP BUOYS' PAINTED SHEET (the user 8 Dec: "the buoys marking the water strips have been very
    // nicely weathered - why wouldn't you use the same"): rwy_kit.js buoySheet, their red dulled as theirs are, their sheen;
    // the colour READ off the strip's edge buoys (RWY_KIT.BUOY.edge - A0 9 Dec: exactly theirs, never a copy that can drift)
    const RK = typeof window !== 'undefined' && window.RWY_KIT, sheet = RK && RK.buoySheet && M.buoy ? RK.buoySheet(T) : null;
    if (sheet) { M.buoy.map = sheet; if (M.buoy.color && M.buoy.color.setHex) { M.buoy.color.setHex(RK.BUOY && RK.BUOY.edge !== undefined ? RK.BUOY.edge : PRO_LOOK.buoy.tint); RK.buoyDull(M.buoy.color); } M.buoy.roughness = PRO_LOOK.buoy.rough; M.buoy.needsUpdate = true; }
  }
  for (const k of ['deck', 'pile', 'beam', 'steel', 'body', 'rock', 'buoy', 'slab', 'planks']) HG.shadeHouse(M[k], SHADE_U);
  // salt and weed: the timber below the tide is darker and greener than the deck
  for (const k of ['deck', 'pile', 'beam', 'body', 'rock', 'slab', 'planks']) HG.cloudWeather(M[k], P.weather === undefined ? 0.6 : P.weather, 0);
  SHADE_U.uDirtTop.value = (P.waterY === undefined ? DEF.waterY : P.waterY) + (P.tide || 2.4);
  SHADE_U.uDirtH.value = Math.max(0.8, P.tide || 2.4);
  SHADE_U.uDirtK.value = 0.55; SHADE_U.uNoiseK.value = 0.3; SHADE_U.uAOd.value = 0.3; SHADE_U.uSag.value = 0;
  for (const k of ['deck', 'pile', 'beam', 'body', 'rock', 'slab', 'planks']) {
    const ud = M[k].userData && M[k].userData.dirt; if (!ud) continue;
    ud.uDirtGain.value = k === 'pile' ? 1.5 : 1.0;
    ud.uAgeDesat.value = 0.4; ud.uAgeDark.value = 0.35;
    ud.uDirtOwn.value.setHex(0x3c4a3a);     // weed, not dust: this is a tide mark
    ud.uWander.value = 0;
  }
  // (WS-190) the fenders and buoys WEAR THE STRIP BUOYS' LOOK AND NOTHING ELSE (9 Dec, the stills: their orange read
  // salmon-pink on the piers - this block mixed the tide's weed in at 45 %, took 30 % of the chroma and laid the salt cloud
  // over them; the strip buoys have none of it). Their weathering is the strip buoys' painted sheet, as theirs; the house
  // hook keeps only each one's own tone and streaks (the occlusion channel, wearRound) and the light's noise
  if (PRO_KINDS.indexOf(Math.round(+P.kind)) >= 0 && !PRO_OFF(P) && M.buoy) {
    const ud = M.buoy.userData && M.buoy.userData.dirt;
    if (ud) { ud.uDirtGain.value = 0; ud.uAgeDesat.value = 0; ud.uAgeDark.value = 0; ud.uWander.value = 0; }
  }
}

function randomMarine(seed) {
  const rnd = rng(seed);
  const names = Object.keys(PRESETS);
  const P = Object.assign({}, DEF, PRESETS[names[Math.floor(rnd() * names.length)]]);
  P.seed = seed | 0;
  return P;
}

const catOf = name => CATS[name] || 'industrial';
window.MARINE_GEN = { DEF, ROWS, PRESETS, BAGS, EXTRA, MAT, KINDS, build, plan, applyFinish, makeFinish, randomMarine, catOf, slipOf, slipY, DECK_LIFT, RAMP_ROWS, RAMP_DEF, RAMP_LOOK };
// THE CATALOGUE (PREMISES-CONTRACT section 2). ground.need is 'none': everything
// here stands in the water on its own piles or floats on it, and cutting a shelf
// under a pier would flatten the seabed into a table.
window.MARINE_GEN.CATALOGUE_V = 1;
window.MARINE_GEN.CATALOGUE_ALIASES = {};
window.MARINE_GEN.CATALOGUE = Object.keys(PRESETS).map(name => {
  const Pd = Object.assign({}, DEF, PRESETS[name]);
  return {
    key: 'marine/' + name, kind: 'building', gen: 'MARINE_GEN', preset: name, P: Object.assign({}, Pd), frame: 'house',
    params: ov => Object.assign({}, Pd, ov || {}),
    foot: P => plan(Object.assign({}, Pd, P || {})).foot,
    keepOut: 2,
    // (WS-131) the seaplane ramp CUTS its ground: the world's terrain under it is its deck's profile ('slip'), so the
    // wheels roll on what is drawn; everything else stands in the water on its own piles or floats
    ground: Math.round(Pd.kind) === 5 ? { need: 'slip', standing: 'none', falloff: 4, slip: P => slipOf(Object.assign({}, Pd, P || {})) } : { need: 'none', standing: 'none' },
    // (WS-131) where it reads its water (27_premises placeSite / siteShelves): the ramp at its toe, in the water it runs into
    waterAt: Math.round(Pd.kind) === 5 ? (P => [slipOf(Object.assign({}, Pd, P || {})).x1 - 0.5, 0]) : undefined,
    // (WS-131) the knobs a placed item shows in the scenery editor's inspector (premises_ui: the item's P)
    knobs: Math.round(Pd.kind) === 5 ? RAMP_ROWS.map(r => r.slice(0, 6)) : undefined,
    size: P => { const pl = plan(Object.assign({}, Pd, P || {})); return { L: pl.L, w: pl.w }; },
    hooks: () => [], hooksOf: () => [], lod: { dist: [0, 220, 700, 1800] },
    slots: {}, tags: ['marine', KINDS[Math.round(Pd.kind)]], role: 'marine',
    cat: catOf(name), headless: true, gate: 'HOUSE',
    // NO LOT (contract v1.22): a hand-placed site item is dressed like a plot -
    // lot ground, a drive, a car, a FENCE - and a fence round a pier is absurd.
    // Anything that stands in the water declares it wants none of that dressing.
    lot: false,
  };
});
})();
