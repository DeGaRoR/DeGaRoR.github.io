#!/usr/bin/env node
// GATE WATERRAMP (WS-131, the user 30 Nov: "a simple asset, but well made, and it's a ramp for going into or out of the
// water for amphibious planes ... A flat part as a platform to start from, then a slope getting into the water").
//
// THE SEAPLANE RAMP is a catalogue row of the marine kit (tools/_marine_gen.js kind 'seaplane ramp', preset 'seaplane
// ramp'): a site item the scenery editor places like a pier or a float. Its ground is CUT into the world (27_premises
// siteShelves 'slip' -> the modifier kind 'slip'): the wheels roll on world.terrainH, which is the deck's profile. This
// gate reads it on JOLENE (the user's island), the ramp stood on a beach by one of its harbour items, headless:
//   1 THE ROW         the catalogue has 'marine/seaplane ramp', a slip ground, knobs, no lot; it builds (slab + bollards,
//                     no NaN), its deck material is the world's ground (hitGround), the two obstacle rasters skip it
//   2 THE SURFACE     the composed ground under the deck IS the drawn deck (every 0.5 m along three lines, within the
//                     kit's DECK_LIFT + 1 cm), the platform level, the slope at 1 in `grade`, PAVED to the wheels, the
//                     water standing past the toe, no issue; the solver's ceiling (hMaxRect) never under the ground
//   3 INTO THE WATER  the Cessna floats card with the garage's amphibian row (wheels in the floats), parked on the platform, gear
//                     down, rolls down the slope on its wheels (braked to a walk) and floats off past the toe: upright,
//                     nothing broken, afloat with no tyre on the ground
//   4 OUT OF IT       the same aeroplane afloat 15 m past the toe taxis up the slope on its wheels onto the platform and
//                     stops there braked, every wheel on the deck
// On master there is no such row: 1 fails and 3 / 4 cannot run (the taxi rows FAIL).
//   node tools/_ramp_check.js [--show]
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const T = __dirname;
const C = require(path.join(T, 'flight_core.js'));
const LB = require(path.join(T, '_load_build.js'));
const PG = C.PREMISES_GEN;
const SHOW = process.argv.includes('--show');
let bad = 0;
const check = (ok, label, note) => { console.log((ok ? '  ok   ' : '  FAIL ') + label + (note != null ? '  (' + note + ')' : '')); if (!ok) bad++; return ok; };
const f2 = (v, n = 2) => (typeof v === 'number' && isFinite(v)) ? v.toFixed(n) : String(v);
const KEY = 'marine/seaplane ramp';

// ---- the generators, headless (GATE PREMISES' loader, its THREE stub) -------------------------------------------------
function makeTHREE() {
  function Col(c) { this.hex = c; }
  Col.prototype.setHex = function (h) { this.hex = h; };
  Col.prototype.multiplyScalar = function (k) { const c = this.hex, f = v => Math.round(v * k); this.hex = (f((c >> 16) & 255) << 16) | (f((c >> 8) & 255) << 8) | f(c & 255); return this; };
  function Mat(o) { Object.assign(this, { isMat: 1 }, o || {}); this.color = new Col((o && o.color) || 0); }
  class BufferAttribute { constructor(a, n) { this.array = a; this.itemSize = n; } }
  class BufferGeometry { constructor() { this.attributes = {}; this.index = null; } setAttribute(k, a) { this.attributes[k] = a; } setIndex(i) { this.index = i; } computeVertexNormals() {} }
  class Mesh { constructor(g, m) { this.geometry = g; this.material = m; } }
  class Vec2 { constructor(x, y) { this.x = x; this.y = y; } set(x, y) { this.x = x; this.y = y; } }
  class Texture { constructor(img) { this.image = img; this.repeat = new Vec2(1, 1); } }
  return { BufferAttribute, BufferGeometry, Mesh, Texture, Vector2: Vec2, Color: Col, MeshLambertMaterial: Mat, MeshStandardMaterial: Mat, MeshBasicMaterial: Mat,
           DoubleSide: 2, FrontSide: 0, RepeatWrapping: 1000, SRGBColorSpace: 'srgb', LinearSRGBColorSpace: 'srgb-linear' };
}
const GENS = {};
try {
  const ctx = { window: GENS, THREE: makeTHREE(), console, Math, JSON, Float32Array, Object, Array, Set, Map, Number, String, isFinite, parseInt, parseFloat };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const f of ['_house_kit.js', '_house_gen.js', '../src/viewer/sign_tex.js', '_marine_gen.js'])
    vm.runInContext(fs.readFileSync(path.join(T, f), 'utf8'), ctx, { filename: f });
} catch (e) { console.log('  (generators not loaded headless: ' + e.message + ')'); }
const MG = GENS.MARINE_GEN;
const CAT = PG.collect(GENS);
const entry = CAT.entries.get(KEY);

// ---- 1 THE ROW ------------------------------------------------------------------------------------------------------
console.log('1 THE ROW');
const rowOk = check(!!entry, 'the catalogue has ' + KEY, CAT.keys().filter(k => /^marine\//.test(k)).join(', '));
let S = null;
if (rowOk) {
  check(entry.ground && entry.ground.need === 'slip' && typeof entry.ground.slip === 'function', 'its ground is a slip (the world cut to its deck)');
  check(Array.isArray(entry.knobs) && ['rampW', 'padL', 'padH', 'grade', 'toeD', 'rampMat'].every(k => entry.knobs.some(r => r[0] === k)), 'its knobs reach the editor (width, platform, height, slope, toe, material)');
  check(entry.lot === false, 'it takes no lot dressing (no fence round a ramp)');
  S = MG.slipOf(entry.P);
  check(Math.abs(S.padL - 15) < 1e-9 && Math.abs(2 * S.deckHw - 12) < 1e-9 && Math.abs(S.yP - 1.2) < 1e-9 && Math.abs(S.yT + 1.0) < 1e-9 && S.grade === 9,
        'the defaults: a 15 x 12 m platform 1.2 m over the water, 1 in 9 to 1.0 m under it', 'slope ' + f2(S.slope) + ' m');
  for (const mat of [0, 1]) {
    const b = MG.build(Object.assign({}, entry.P, { rampMat: mat }), 0, null), st = b.stats;
    const used = Object.keys(b.bags).filter(k => b.bags[k].tris > 0);
    check(st.tris > 0 && !st.nan && Array.isArray(st.lit.lights), (mat ? 'timber' : 'concrete') + ': it builds, no NaN, a lamp list', st.tris + ' triangles in ' + used.join(' + '));
    check(used.every(k => k === 'slab' || k === 'planks' || k === 'steel'), (mat ? 'timber' : 'concrete') + ': only the slab' + (mat ? ', the planks' : '') + ' and the steel bollards draw', used.join(', '));
    if (!mat) check(st.tris <= 400 && used.length <= 2, 'concrete: two draws, a few hundred triangles at most', used.length + ' draws, ' + st.tris + ' tris');
  }
  // (fix-2) THE RAMP'S CONCRETE IS NO BRIGHTER THAN THE ISLAND'S: the 'concrete' set's mean (tex_means.js) x RAMP_LOOK.gain, and
  // the flat stand-in, against the aprons' concrete - the pavement's concreteA mean x its grade gain, desaturated by its grade -
  // in luma, within 15 %
  { const TM = fs.readFileSync(path.join(T, '..', 'src', 'viewer', 'tex_means.js'), 'utf8'), PV = fs.readFileSync(path.join(T, '..', 'src', 'viewer', 'pavement.js'), 'utf8');
    const mean = k => { const m = new RegExp('"media/tex/' + k + '_diff_[^"]*":\\s*\\[([\\d.]+),\\s*([\\d.]+),\\s*([\\d.]+)\\]').exec(TM); return m ? [+m[1], +m[2], +m[3]] : null; };
    const luma = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    const gA = /concreteA: \[([\d.]+), ([\d.]+)/.exec(PV), aM = mean('ground/concreteA'), hM = mean('house/concrete');
    const apron = aM && gA ? luma(aM) * +gA[1] : NaN, L = MG.RAMP_LOOK || {}, ramp = hM && L.gain ? luma(hM) * L.gain : NaN;
    const fl = L.flat != null ? luma([(L.flat >> 16) & 255, (L.flat >> 8) & 255, L.flat & 255]) : NaN, old = luma([0xa2, 0x9f, 0x96]);
    check(Math.abs(ramp / apron - 1) <= 0.15 && Math.abs(fl / apron - 1) <= 0.15, 'the ramp\'s concrete (the house kit\'s scanned set) is as bright as the island\'s aprons, within 15 %',
          'luma: aprons ' + f2(apron, 0) + ', ramp ' + f2(ramp, 0) + ', its flat stand-in ' + f2(fl, 0) + ' (the old flat ' + f2(old, 0) + ')'); }
  const M = MG.MAT;
  check(M.slab.userData && M.slab.userData.hitGround === true && M.planks.userData && M.planks.userData.hitGround === true && !(M.body.userData && M.body.userData.hitGround),
        'the deck\'s materials are the world\'s ground (hitGround) - and the pontoons\' are not');
  const RP = fs.readFileSync(path.join(T, '..', 'src', 'viewer', 'render_premises.js'), 'utf8'), PB = fs.readFileSync(path.join(T, '..', 'src', 'viewer', 'premises_build.js'), 'utf8');
  check(/userData\.hitGround === true/.test(RP) && /userData\.hitGround === true\) return;/.test(PB), 'both obstacle rasters (shapeOf, packedShape) skip the world\'s ground');
}

// ---- the world: JOLENE (the user's island), the ramp the island's record ships ----------------------------------------
// THE ISLAND, not the analytic world: the ramp is placed on the island, and the analytic world's BASE water (what a site
// item reads while the premises compose: hydrology's reaches) does not hold its sea - every marine item there reads no
// water. THE PLACE (fix-3, the user 1 Dec: "you've placed it somewhere so busy that planes always hit something ... Try one
// in an area with room around too"): the ONE ramp the island's record ships (tools/fixtures/island_jolene.json site
// ws131_ramp: a clear shore at (-2739, -2749), a road 58 m behind it and 41 m from its foot, nothing of the record within 40 m - row 2c). The
// taxi runs compose THAT site alone on the island (this gate's one-ramp record), the catalogue the generators'.
const IN = require(path.join(T, 'island_node.js'));
let W = null, at = null, dir = null, ctr = null;
try { W = IN.islandWorld('jolene', { catalogue: CAT }); } catch (e) { W = null; }
check(!!W, 'the island (jolene) loads');
const uOf = (x, z) => (x - ctr[0]) * dir[0] + (z - ctr[1]) * dir[1];   // the item's u (along, + to the water) of a world point
const FX = JSON.parse(fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8'));
if (rowOk && W) {
  at = ((FX.premises || FX).layers.sites || []).find(st => st.id === 'ws131_ramp' && (st.items || []).some(it => it.key === KEY));
  check(!!at, 'the island\'s record ships one seaplane ramp (site ws131_ramp)', at ? at.at.x + ', ' + at.at.z : 'none');
  if (at) {
    const yw = (at.at.yaw || 0) + Math.PI + ((at.items[0] && at.items[0].yaw) || 0);
    dir = [Math.cos(yw), -Math.sin(yw)]; ctr = [at.at.x, at.at.z];
    const rec = { what: 'flydiy-premises', name: 'ws131 ramp', premises: { v: 2, seed: 1, frame: { kind: 'free', extent: null, anchors: { '*': { x: 0, z: 0, yaw: 0 } } },
      layers: { sites: [{ id: 's_ramp', name: 'seaplane ramp', at: { x: at.at.x, z: at.at.z, yaw: at.at.yaw }, yard: null, fences: [], items: [{ id: 'r1', key: KEY, x: 0, z: 0, yaw: 0 }] }] } } };
    W.premises.set(JSON.stringify(rec));
  } else W = null;
}
const HDG_IN = dir ? Math.atan2(dir[1], dir[0]) : 0;   // nose to the water (placeAtAerodrome's hdg: the nose along (cos, sin))

// ---- 2 THE SURFACE --------------------------------------------------------------------------------------------------
console.log('2 THE SURFACE');
let item = null, water = null, built = null, sh = null;
if (W) {
  const O = W.premises.overlay;
  item = O && O.records.items.find(r => r.key === KEY);
  sh = O && (O.shelves || []).find(q => q.kind === 'slip');
  check(!!item && !!sh, 'the ramp is placed and its ground is cut', O ? O.records.issues.slice(0, 3).join(' / ') : 'no overlay');
  check(O && O.records.issues.length === 0, 'no issue (the toe is in the water)', O && O.records.issues.join(' / '));
}
if (item && sh) {
  water = sh.water;
  check(water !== null && Math.abs(water) < 1e-6, 'the ramp reads the sea (level 0)', f2(water, 3));
  check(Math.abs(sh.level - (water + S.yP)) < 2e-3 && Math.abs(sh.toe - (water + S.yT)) < 2e-3, 'the cut: the platform 1.2 m over the water, the toe 1.0 m under', f2(sh.level, 3) + ' / ' + f2(sh.toe, 3));
  built = MG.build(item.P, 0, null);
  // the drawn deck: the slab's up-facing triangles in the item's frame, ray-cast down at (u, v), carried to the world (+ item.y)
  const d = built.bags.slab.data(), pos = d.pos, idx = d.idx;
  const deckAt = (u, v) => {
    let best = -Infinity;
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
      const ax = pos[a], az = pos[a + 2], bx = pos[b], bz = pos[b + 2], cx = pos[c], cz = pos[c + 2];
      const den = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      if (Math.abs(den) < 1e-12) continue;
      const l1 = ((bz - cz) * (u - cx) + (cx - bx) * (v - cz)) / den, l2 = ((cz - az) * (u - cx) + (ax - cx) * (v - cz)) / den, l3 = 1 - l1 - l2;
      if (l1 < -1e-9 || l2 < -1e-9 || l3 < -1e-9) continue;
      const y = l1 * pos[a + 1] + l2 * pos[b + 1] + l3 * pos[c + 1];
      // the deck faces up: skip the kerbs (over the deck's width) by asking only inside it
      if (y > best) best = y;
    }
    return best + item.y;
  };
  let worst = MG.DECK_LIFT, at = null, n = 0, paved = 0;
  for (const v of [-(S.deckHw - 0.5), 0, S.deckHw - 0.5]) for (let u = S.x0 + 0.25; u <= S.x1 - 0.25; u += 0.5) {
    const w = item.toWorld(u, v), g = W.terrainH(w[0], w[1]), dr = deckAt(u, v), e = dr - g;
    n++; if (Math.abs(e - MG.DECK_LIFT) > Math.abs(worst - MG.DECK_LIFT)) { worst = e; at = [u, v]; }
    if (W.surface(w[0], w[1]) === PG.SURFACE.PAVED) paved++;
  }
  check(Math.abs(worst - MG.DECK_LIFT) <= 0.01, 'the ground under the deck IS the drawn deck (' + n + ' points on three lines; drawn ' + f2(MG.DECK_LIFT * 100, 0) + ' cm over it)',
        'worst ' + f2(worst * 100, 1) + ' cm at u ' + f2(at && at[0], 1) + ' v ' + f2(at && at[1], 1));
  const g = u => { const w = item.toWorld(u, 0); return W.terrainH(w[0], w[1]); };
  const flat = Math.max(...[S.x0 + 1, (S.x0 + S.xb) / 2, S.xb - 1].map(u => Math.abs(g(u) - sh.level)));
  const slope = (g(S.xb + 2) - g(S.x1 - 2)) / (S.x1 - S.xb - 4);
  check(flat < 1e-6 && Math.abs(slope - 1 / S.grade) < 1e-6, 'the platform is level and the slope 1 in ' + S.grade, 'flat ' + f2(flat, 7) + ' m, slope 1 in ' + f2(1 / slope, 2));
  check(paved === n, 'the deck is PAVED to the wheels', paved + ' of ' + n);
  const wl = u => { const w = item.toWorld(u, 0); return W.waterH(w[0], w[1]); };
  check(wl(S.x1 - 1) === 0 && wl(S.x1 + 10) === 0 && !(wl(S.x0 + 2) > -1e8), 'the water stands over the toe and past it, the platform is dry',
        'water ' + f2(wl(S.x1 - 1)) + ' at the toe, ' + f2(wl(S.x0 + 2)) + ' on the platform');
  // the solver's ceiling: the overlay's hMaxRect over 300 small rectangles round the ramp is never under the ground in them
  const O = W.premises.overlay, B0 = W.premises.base;
  let under = 0, worstC = Infinity;
  for (let k = 0; k < 300; k++) {
    const u = S.x0 - 8 + (S.x1 - S.x0 + 16) * ((k * 0.618034) % 1), v = -S.hw - 8 + (2 * S.hw + 16) * ((k * 0.414214) % 1), sz = 0.5 + 3 * ((k * 0.732051) % 1);
    const c0 = item.toWorld(u, v), ax = c0[0] - sz / 2, bx = c0[0] + sz / 2, az = c0[1] - sz / 2, bz = c0[1] + sz / 2;
    let Bb = -Infinity, Hm = -Infinity;
    for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) { const x = ax + (bx - ax) * i / 8, z = az + (bz - az) * j / 8; Bb = Math.max(Bb, B0.terrainH(x, z)); Hm = Math.max(Hm, W.terrainH(x, z)); }
    const H = O.hMaxRect(ax, az, bx, bz, Bb + 0.05);
    worstC = Math.min(worstC, H - Hm); if (H < Hm - 1e-9) under++;
  }
  check(under === 0, 'the solver\'s ceiling over the ramp is never under its ground (300 rectangles)', 'least margin ' + f2(worstC, 4) + ' m');
}

// ---- 2c THE SHIPPED RAMP HAS ROOM (fix-3) -------------------------------------------------------------------------------
if (item && sh && at) {
  const R0 = C.PREMISES_GEN.unwrap(JSON.stringify(FX)).rec;
  let Of = null; try { Of = C.PREMISES_GEN.compose(R0, W.premises.base, { catalogue: CAT, globals: GENS }); } catch (e) { Of = null; }
  const pts = [], P = (u, v) => item.toWorld(u, v), deck = []; for (const u of [S.x0, (S.x0 + S.x1) / 2, S.x1]) for (const v of [-S.hw, 0, S.hw]) deck.push(P(u, v));
  if (Of) { for (const it of Of.records.items) if (!/^ws131_ramp/.test(it.site)) for (const q of (it.foot || [[it.x, it.z]])) pts.push(q);
    for (const p2 of Of.records.plots) for (const q of (p2.poly || [])) pts.push(q);
    for (const st of R0.layers.sites) if (st.id !== 'ws131_ramp') { if (st.at) pts.push([st.at.x, st.at.z]); for (const f of (st.fences || [])) pts.push(f.a, f.b); }
    for (const ob of Of.records.objects || []) pts.push([ob.x, ob.z]); }
  const dMin = pts.length ? Math.min(...deck.map(q => Math.min(...pts.map(r => Math.hypot(r[0] - q[0], r[1] - q[1]))))) : NaN, road = Of ? Of.roadNear(...P(S.x0 - 10, 0)) : NaN;
  check(!!Of && dMin >= 40 && road <= 60 && (Of.records.issues || []).every(t => t.indexOf('ws131') < 0), '2c the island\'s ramp has room: nothing of the record within 40 m of its deck (the town on), a road within 60 m, no issue',
        'nearest ' + f2(dMin, 0) + ' m, road ' + f2(road, 0) + ' m');
}

// ---- 2b THE DRAWN GROUND AND THE FIRST WORLD (WS-131 (a) and (b), 1 Dec, the stills of 30 Nov) ---------------------------
console.log('2b THE DRAWN GROUND AND THE FIRST WORLD');
if (item && sh) {
  // (a) THE COARSE GROUND NEVER CHORDS OVER THE SLAB. The page draws the ground near a premises on a 2 m lattice (the patch)
  // and 0.5 m round the aircraft; a lattice triangle reads world.terrainH at its corners. Over every point of the deck and its
  // kerbs (0.5 m steps), the triangle through the four corners of its lattice cell - either diagonal, the higher - stands no
  // higher than the drawn deck (the profile + DECK_LIFT): on two lattices (2 m, 0.5 m), each at two phases
  const prof = (u) => (u <= S.xb ? sh.level : sh.level + (u - S.xb) * (sh.toe - sh.level) / (S.x1 - S.xb));
  const triMax = (x, z, L, o) => {
    const i = Math.floor((x - o) / L), j = Math.floor((z - o) / L), x0 = o + i * L, z0 = o + j * L, fx = (x - x0) / L, fz = (z - z0) / L;
    const h00 = W.terrainH(x0, z0), h10 = W.terrainH(x0 + L, z0), h01 = W.terrainH(x0, z0 + L), h11 = W.terrainH(x0 + L, z0 + L);
    const a = fx + fz <= 1 ? h00 + (h10 - h00) * fx + (h01 - h00) * fz : h11 + (h01 - h11) * (1 - fx) + (h10 - h11) * (1 - fz);   // the 00-11 split's other diagonal
    const b = fx >= fz ? h00 + (h10 - h00) * fx + (h11 - h10) * fz : h00 + (h11 - h01) * fx + (h01 - h00) * fz;                       // the 00-11 diagonal
    return Math.max(a, b);
  };
  let over = 0, worstO = -Infinity, at = null, nP = 0;
  for (const [L, o] of [[2, 0], [2, 1], [0.5, 0], [0.5, 0.25]]) for (let u = S.x0; u <= S.x1 + 1e-9; u += 0.5) for (let v = -S.hw; v <= S.hw + 1e-9; v += 0.5) {
    const w = item.toWorld(u, v), e = triMax(w[0], w[1], L, o) - (prof(u) + MG.DECK_LIFT); nP++;
    if (e > worstO) { worstO = e; at = [L, o, u, v]; }
    if (e > 1e-3) over++;
  }
  check(over === 0, '(a) the drawn ground (2 m and 0.5 m lattices, both phases) never stands over the deck: the cut is flat ' + f2(+S.pad || 0, 1) + ' m past it',
        nP + ' points, ' + over + ' over; the highest ' + f2(worstO * 100, 1) + ' cm vs the deck at lattice ' + (at && at.join(' / ')));
  // (b) THE FIRST COMPOSITION HAS THE CUT. The page composes the record at boot before the lazy marine kit is in: composed
  // with NO generator at all, the ground under the deck is the same cut (the core's own ground row) - the item waits for
  // its kit (an issue), its ground does not
  let O2 = null; try { O2 = C.PREMISES_GEN.compose(C.PREMISES_GEN.unwrap(W.premises.rec ? C.PREMISES_GEN.envelope('x', W.premises.rec, null, null) : '').rec, W.premises.base, { catalogue: C.PREMISES_GEN.collect({}) }); } catch (e) { O2 = null; }
  const sh2 = O2 && (O2.shelves || []).find(q => q.kind === 'slip');
  let dMax = Infinity;
  if (O2 && sh2) { dMax = 0; for (let u = S.x0 - 2; u <= S.x1 + 2; u += 0.5) for (const v of [-S.hw - 2, 0, S.hw]) { const w = item.toWorld(u, v); dMax = Math.max(dMax, Math.abs(O2.terrainAt(w[0], w[1]) - W.terrainH(w[0], w[1]))); } }
  check(!!sh2 && dMax < 1e-9, '(b) composed with NO generator (the boot\'s first world, the lazy kit not in), the ground is the same cut', sh2 ? 'largest difference ' + f2(dMax * 1000, 4) + ' mm' : 'no slip cut without the kit');
  check(!!O2 && O2.records.items.every(r => r.key !== KEY), '(b) ...and the item itself waits for its kit (nothing drawn without it)');
  // the twins: the core's slipOf (the first world's) and the kit's (the drawn deck's) give the same deck, the preset and wild knobs
  const PSO = C.PREMISES_GEN.slipOf, cases = [{}, { rampW: 20, padL: 30, padH: 2.5, grade: 6, toeD: 2, kerbs: 0 }, { rampW: 7, padL: 5, padH: 0.4, grade: 18, toeD: 0.5 }];
  const same = !!PSO && cases.every(k => { const a = PSO(Object.assign({}, entry.P, k)), b = MG.slipOf(Object.assign({}, entry.P, k)); return ['x0', 'xb', 'x1', 'hw', 'deckHw', 'yP', 'yT', 'pad'].every(f => Math.abs(a[f] - b[f]) < 1e-12); });
  check(same, '(b) the core\'s slipway profile and the kit\'s are twins (the preset and two wild ones)');
  // (c) NOTHING GROWS ON THE DECK (the final stills, 1 Dec: tufts through the concrete): the cover's query kills on every point of
  // the deck and its kerbs, in both laws (the pavement half the tree fill asks, and the cover ring's own)
  const Ov = W.premises.overlay; let grow = 0, nC = 0;
  for (let u = S.x0 + 0.25; u <= S.x1 - 0.25; u += 1) for (let v = -S.hw + 0.25; v <= S.hw - 0.25; v += 1) {
    const w = item.toWorld(u, v), a = Ov.coverAt(w[0], w[1], 1), b = Ov.coverAt(w[0], w[1]); nC++;
    if (!(a && a.kill >= 1) || !(b && b.kill >= 1)) grow++; }
  // (d) NO PLOT ON THE RAMP (the final stills, 1 Dec: a town plot's picket fence and its yard across the ramp): the stills' own
  //  spot - on the Cedar Harbour dock's line at (-3409.5, -9071), where the island's town zones sow plots round it (two of them
  //  reached over the deck before) - composed WITH the island's own record: no plot's polygon meets the deck and its apron
  { const fx = JSON.parse(fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8')), R0 = C.PREMISES_GEN.unwrap(fx).rec;
    const dock = R0.layers.sites.find(st => st.name === 'Cedar Harbour dock');
    const yw = dock ? dock.at.yaw + Math.PI + ((dock.items[0] && dock.items[0].yaw) || 0) : 0, d = [Math.cos(yw), -Math.sin(yw)], ctr = [-3409.5, -9071];
    const Rr = JSON.parse(JSON.stringify(R0));
    Rr.layers.sites.push({ id: 's_ramp_d', name: 'ramp on the town shore', at: { x: ctr[0], z: ctr[1], yaw: Math.atan2(-d[1], d[0]) - Math.PI }, yard: null, fences: [], items: [{ id: 'rd', key: KEY, x: 0, z: 0, yaw: 0 }] });
    let Od = null; try { Od = C.PREMISES_GEN.compose(Rr, W.premises.base, { catalogue: CAT, globals: GENS }); } catch (e) { Od = null; }
    const pd = +S.pad || 0, lat = [-d[1], d[0]], at = (u, v) => [ctr[0] + d[0] * u + lat[0] * v, ctr[1] + d[1] * u + lat[1] * v];
    const keep = [[S.x0 - pd, -S.hw - pd], [S.x1 + pd, -S.hw - pd], [S.x1 + pd, S.hw + pd], [S.x0 - pd, S.hw + pd]].map(q => at(q[0], q[1]));
    const near = Od ? Od.records.plots.filter(p => p.poly && p.poly.some(q => Math.hypot(q[0] - ctr[0], q[1] - ctr[1]) < 80)) : [];
    const onIt = Od ? Od.records.plots.filter(p => p.poly && C.PREMISES_GEN.polysOverlap(p.poly, keep)) : null;
    check(!!dock && !!Od && near.length > 0 && onIt.length === 0, '(d) with the island\'s own record round it (the stills\' spot, town plots beside it), no plot stands on the deck or its apron',
          Od ? near.length + ' plots within 80 m, ' + onIt.length + ' on it' + (onIt.length ? ': ' + onIt.slice(0, 3).map(p => p.id).join(', ') : '') : 'no composition'); }
  check(grow === 0, '(c) nothing grows on the deck: the cover is killed on every point of it (both of the query\'s laws)', nC + ' points, ' + grow + ' where it may grow');
}

// ---- the amphibian: THE CESSNA FLOATS CARD (the validated 'floats' build, bugReports/cessnaFloatsWOrks.json) with the
// garage's amphibian row on (cage.fltAmph 1: wheels in the floats, _cage_float.js), through the game's load door
// (_load_build.js: the join writes gear.floats.amph, the frame hangs the four wheels) - the amphibious-floats card as the
// player makes it. (RETRACT's spec test - the metal 172 with floats grafted on - sits its prop disc in the water: hub
// 0.90 m, D 1.905 m; it drowns its engine on the SEA lane at rest and is no aeroplane to taxi)
const AMPH_RAW = JSON.parse(fs.readFileSync(path.join(T, '..', 'bugReports', 'cessnaFloatsWOrks.json'), 'utf8'));
let AMPH_SPEC = null;
function amphDef() {
  if (!AMPH_SPEC) { const j = JSON.parse(JSON.stringify(AMPH_RAW)); j.spec.cage = Object.assign({}, j.spec.cage, { fltAmph: 1 }); AMPH_SPEC = LB.gameSpec(j); }
  const d = C.buildGen(C.genMigrateSpec(JSON.parse(JSON.stringify(AMPH_SPEC))));
  d.params = Object.assign({}, d.params, { damage: true });
  return d;
}
// the aeroplane stood at (x, z) heading hdg (nose along (cos, sin) in x, z - placeAtAerodrome's), elev; seated on the
// ground when `seat` (G700's seatOnGround), else left at the elevation (afloat: it settles into the water)
function stand(d, x, z, hdg, elev, seat) {
  const sim = C.makeSim(d, W); sim.reset(0);
  C.placeAtAerodrome(sim, { hdg, spawn: [x, z], elev });
  if (seat) C.seatOnGround(sim, W.terrainH, d.refs);
  return sim;
}
function state(sim, d) {
  const p = sim.p, [xA, , zA] = sim.axes(), v = sim.cgVel();
  const cg = (() => { let m = 0, X = 0, Y = 0, Z = 0; for (let i = 0; i < sim.n; i++) { const mi = d.nodes[i].m; m += mi; X += p[i * 3] * mi; Y += p[i * 3 + 1] * mi; Z += p[i * 3 + 2] * mi; } return [X / m, Y / m, Z / m]; })();
  const nose = [-xA[0], -xA[2]], hdg = Math.atan2(nose[1], nose[0]);
  const pitch = Math.asin(Math.max(-1, Math.min(1, -xA[1]))) * 180 / Math.PI, roll = Math.asin(Math.max(-1, Math.min(1, zA[1]))) * 180 / Math.PI;
  const wheels = [...(d.refs.mains || []), d.refs.tw, d.refs.tw2].filter(i => i != null && i >= 0);
  const clr = wheels.map(i => p[i * 3 + 1] - (sim.r ? sim.r[i] : d.nodes[i].r || 0) - W.terrainH(p[i * 3], p[i * 3 + 2]));
  const wet = sim.hydro && sim.hydro.floats ? sim.hydro.floats.reduce((a, f) => a + (f.wet || 0), 0) : 0;
  return { cg, hdg, pitch, roll, spd: Math.hypot(v[0], v[2]), vAlong: v[2], clr, wheels, wet, finite: isFinite(cg[0] + cg[1] + cg[2] + pitch) };
}
const broken = sim => { const D = typeof sim.damage === 'function' ? sim.damage() : null; return !!(D && D.breaks > 0); };
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// the pedal that turns the nose toward a heading error (+ = toward larger hdg): measured on the bows' steering
const HDG_SIGN = 1;

// ---- 3 INTO THE WATER -----------------------------------------------------------------------------------------------
console.log('3 INTO THE WATER');
if (!(W && item && sh)) { check(false, 'the amphibian rolls from the platform into the water and floats off', 'no ramp in this world - nothing to roll down'); }
else {
  const d = amphDef(), uStart = S.x0 + 7, w0 = item.toWorld(uStart, 0);
  check(!!(d.parts && d.parts.amph) && d.refs.tw >= 0 && d.refs.tw2 >= 0 && (d.refs.mains || []).length === 2, 'the card is an amphibian: floats with four wheels (mains on the steps, one in each bow)');
  const sim = stand(d, w0[0], w0[1], HDG_IN, sh.level, true);
  const R = { maxRoll: 0, maxPitch: -99, minPitch: 99, vMaxRamp: 0, t: null, broke: false, finite: true, last: null };
  for (let s = 0; s < 120 * 60; s++) {
    const t = s / 60, st = state(sim, d);
    if (!st.finite) { R.finite = false; break; }
    const u = uOf(st.cg[0], st.cg[2]), onRamp = u < S.x1 + 2 && Math.min(...st.clr) < 0.05;
    sim.ctl.gear = 1;
    sim.ctl.dr = Math.max(-1, Math.min(1, -2.5 * wrap(HDG_IN - st.hdg) * HDG_SIGN));
    // parked 2 s; then off the brakes at idle, braked down the slope to a walk (2.5 m/s); idle power on the water to clear the toe
    if (t < 2) { sim.ctl.thr = 0; sim.ctl.brake = 1; }
    else if (onRamp) { sim.ctl.thr = u < S.xb ? (st.spd < 1.5 ? 0.35 : 0.1) : (st.spd < 0.8 ? 0.25 : 0); sim.ctl.brake = Math.max(0, Math.min(1, (st.spd - 2.5) * 0.6)); }
    else { sim.ctl.thr = 0.3; sim.ctl.brake = 0; }
    sim.step(1 / 60);
    if (t > 2) { R.maxRoll = Math.max(R.maxRoll, Math.abs(st.roll)); R.maxPitch = Math.max(R.maxPitch, st.pitch); R.minPitch = Math.min(R.minPitch, st.pitch); if (onRamp) R.vMaxRamp = Math.max(R.vMaxRamp, st.spd); }
    if (broken(sim)) R.broke = true;
    R.last = st;
    if (u > S.x1 + 12 && st.wet > 0 && Math.min(...st.clr) > 0.1 && R.t === null) { R.t = t; break; }
    if (SHOW && s % 300 === 0) console.log('     t ' + f2(t, 1) + ' u ' + f2(u, 1) + ' spd ' + f2(st.spd) + ' pitch ' + f2(st.pitch, 1) + ' roll ' + f2(st.roll, 1) + ' wet ' + f2(st.wet) + ' clr ' + f2(Math.min(...st.clr)) + ' hdg ' + f2(st.hdg * 180 / Math.PI, 1));
  }
  const L = R.last;
  check(R.finite && R.t !== null, 'the amphibian rolls from the platform down the slope and floats off past the toe',
        R.t !== null ? 'afloat ' + f2(uOf(L.cg[0], L.cg[2]) - S.x1, 1) + ' m past the toe at ' + f2(R.t, 1) + ' s' : 'stopped at u ' + f2(L && uOf(L.cg[0], L.cg[2]), 1) + ' (toe ' + f2(S.x1, 1) + '), wet ' + f2(L && L.wet) + ', lowest tyre ' + f2(L && Math.min(...L.clr)) + ' m over the ground');
  check(!R.broke && R.maxRoll < 10 && R.maxPitch < 15 && R.minPitch > -15, 'upright all the way, nothing broken', 'roll ' + f2(R.maxRoll, 1) + ' deg, pitch ' + f2(R.minPitch, 1) + '..' + f2(R.maxPitch, 1) + ' deg, ' + f2(R.vMaxRamp) + ' m/s at most on the ramp');
}

// ---- 4 OUT OF IT ----------------------------------------------------------------------------------------------------
console.log('4 OUT OF THE WATER');
if (!(W && item && sh)) { check(false, 'the amphibian taxis out of the water up the slope onto the platform', 'no ramp in this world - nothing to climb'); }
else {
  const d = amphDef(), uStart = S.x1 + 15, w0 = item.toWorld(uStart, 0);
  const sim = stand(d, w0[0], w0[1], HDG_IN + Math.PI, water, false);
  const R = { maxRoll: 0, t: null, broke: false, finite: true, last: null, phase: 'settle' };
  const uStop = (S.x0 + S.xb) / 2 + 2;   // the CG over the platform's middle, then the brakes
  for (let s = 0; s < 150 * 60; s++) {
    const t = s / 60, st = state(sim, d);
    if (!st.finite) { R.finite = false; break; }
    const u = uOf(st.cg[0], st.cg[2]);
    sim.ctl.gear = 1;
    sim.ctl.dr = Math.max(-1, Math.min(1, -2.5 * wrap(HDG_IN + Math.PI - st.hdg) * HDG_SIGN));
    if (t < 6) { sim.ctl.thr = 0; sim.ctl.brake = 0; }                                // settle afloat, the wheels down
    else if (u > uStop) { R.phase = 'climb'; sim.ctl.brake = 0;
      // the power the slope asks: up to 0.75 on the slope, eased on the platform to a walk
      sim.ctl.thr = u > S.xb ? Math.min(0.75, 0.35 + 0.1 * Math.max(0, 3 - st.spd)) : Math.max(0, Math.min(0.4, 0.15 + 0.1 * (2 - st.spd))); }
    else { R.phase = 'stop'; sim.ctl.thr = 0; sim.ctl.brake = 1; }
    sim.step(1 / 60);
    if (t > 6) R.maxRoll = Math.max(R.maxRoll, Math.abs(st.roll));
    if (broken(sim)) R.broke = true;
    R.last = st;
    if (R.phase === 'stop' && st.spd < 0.05 && R.t === null) {
      const onDeck = st.wheels.every((i, k) => { const ui = uOf(sim.p[i * 3], sim.p[i * 3 + 2]); return ui > S.x0 && ui < S.xb && st.clr[k] < 0.05; });
      if (onDeck) { R.t = t; break; }
    }
    if (SHOW && s % 300 === 0) console.log('     t ' + f2(t, 1) + ' ' + R.phase + ' u ' + f2(u, 1) + ' spd ' + f2(st.spd) + ' thr ' + f2(sim.ctl.thr) + ' pitch ' + f2(st.pitch, 1) + ' wet ' + f2(st.wet) + ' clr ' + f2(Math.min(...st.clr)) + ' hdg ' + f2(st.hdg * 180 / Math.PI, 1) + ' dr ' + f2(sim.ctl.dr) + ' eng ' + JSON.stringify(sim.eng.map(e => [e.running, e.drown, e.seized])) + ' T ' + f2(sim.out.thrust || sim.out.T));
  }
  const L = R.last;
  check(R.finite && R.t !== null, 'the amphibian taxis out of the water, up the slope, and stops braked on the platform, every wheel on the deck',
        R.t !== null ? 'parked at u ' + f2(uOf(L.cg[0], L.cg[2]), 1) + ' at ' + f2(R.t, 1) + ' s' : R.phase + ' at u ' + f2(L && uOf(L.cg[0], L.cg[2]), 1) + ' (toe ' + f2(S.x1, 1) + ', platform end ' + f2(S.xb, 1) + '), ' + f2(L && L.spd) + ' m/s');
  check(!R.broke && R.maxRoll < 10, 'upright all the way, nothing broken', 'roll ' + f2(R.maxRoll, 1) + ' deg');
}

console.log('GATE WATERRAMP: ' + (bad ? 'FAIL (' + bad + ')' : 'PASS'));
process.exit(bad ? 1 : 0);
