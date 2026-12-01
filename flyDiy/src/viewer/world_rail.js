// world_rail.js - THE WORLD RAIL: the right-hand rail of the world's art (2026-09-24)
//
// The user: "everything related to normal flight operations should be on the left rail, and everything
// related to world editing should be on the right rail ... There's art to be done now, and it needs proper
// tools." The left rail flies; this one paints. Its structure is the TERRAIN TYPE: the island's map says
// what kind of ground a point is (island_prep's ttype, 0-11, and the three the splat derives - cliff, old
// forest, dense scrub), and a type names two things -
//   a BIOME   (28c_biomes.js: a bench mix - trees, bushes, grass & flowers, stones, debris; each species
//             with its own numbers), planted by the fill, the stands and the cover ring;
//   a GROUND  (splat_ground.js: up to three DETAIL sets near, three AERIAL sets past the detail fade, a
//             cloud mask between them, then the imagery's stack as the macro), each set graded and
//             recoloured in the library.
// Sections, top to bottom on the rail:
//   COVERAGE   the global map: the stack as layers (eye, blend, opacity, solo), the terrain-type map, the
//              global colour
//   TYPES      one terrain type: its biome and its ground
//   MATERIALS  the library of ground sets, side by side at one scale, each set's grade and recolour
//   FILTERING  tiling, blending, distance, the texture filtering (mip bias, anisotropy, the normal's fade,
//              specular anti-alias, the detail's contrast)
//   VEGETATION the fill's rule and the cover ring
//   CLIFFS     'rock & cliffs': the island's own rock (ROCK-STUDY R1: the splat's rock* knobs and the trondhjemite tiles'
//              grade), the photoscanned cliff faces and the rocks at distance
//   GROUND FX  the dust and the mud (groundfx_look.js): the clouds, the rates, the sizes, each surface's throw and colour,
//              the mud on the aeroplane (the coat, the computed deposit, the drying), the rain on the aeroplane
//   SCENERY    the scenery editor (premises_ui.js, the old "world editor") and the maps
//   EXPORT     every setting in one JSON, the changes against the defaults, import, reset
//
// It owns no rendering state: every control is a getter/setter over a handle the world publishes
// (WORLD.ground, its splat and rock map, TREE_FILL, TREE_LEAF, WORLD.envAlbedo), exactly as F8 did.
// What those handles do not persist themselves (the ground's colour knobs, the biomes, the ring, the
// species sizes and tints, the cliffs) this file keeps as THE LOOK (localStorage flydiy.worldlook.v1) and
// puts back when the world is up. F9 shows or hides the rail; ?scenery=1 (app.js) opens it with the
// flight held. Alt+click on the ground picks the terrain type under the mouse.
(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const W = window;
  const LOOK_KEY = 'flydiy.worldlook.v1', UI_KEY = 'flydiy.worldrail.ui';

  // ---- small things ---------------------------------------------------------------------------
  const $ = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; return e; };
  const clone = o => (o === undefined ? undefined : JSON.parse(JSON.stringify(o)));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const UI = Object.assign({ shown: false, sec: 'cover', wide: false, code: 2, tab: 'biome', folds: {}, lib: null, cmpM: 16, cmp: false }, lsGet(UI_KEY, {}));
  const saveUI = () => lsSet(UI_KEY, UI);
  const fmt = (v, d) => (Math.abs(v) >= 100 ? v.toFixed(0) : v.toFixed(d === undefined ? 2 : d));

  // ---- the world's handles --------------------------------------------------------------------
  const WF = () => W.WORLD || null;
  const G = () => (WF() && WF().ground) || null;
  const SP = () => { const g = G(); return (g && g.splat && g.splat()) || null; };
  const TF = () => W.TREE_FILL || null;
  const BIO = () => { const t = TF(); return (t && t.biomes && t.biomes()) || null; };
  const ISL = () => { const fp = W.FLIGHT_PROBE, w = fp && fp.world && fp.world(); return (w && w.island) || null; };
  const PACK = () => W.TREE_PACK || W.TREE_PACK_REG || null;
  const RING = () => { const t = TF(); return (t && t.cover && t.cover()) || null; };
  // GRASS-DENSE G2566: the grass field (cover_ring.js layer 'grass') and the premises' law for the grass by the runways
  // (27_premises.js GRASS_SIDES) - their dials are the look's: `grass` (the field's, less its on/off - the A/B and the GRAPHICS
  // row's) and `gsides`
  const RKS = () => { const t = TF(); return (t && t.rockLayer && t.rockLayer()) || null; };   // MOUNTAIN-VEG 17 Nov: the rocks' own ring
  const rkSet = o => { const t = TF(); if (t && t.rockLayerSet) t.rockLayerSet(o); };
  const FLD = () => { const t = TF(); return (t && t.grass && t.grass()) || null; };
  const fieldNow = () => { const f = FLD(); if (!f) return null; const o = clone(f.get()); delete o.on; delete o.off; return o; };
  // GRASS-CARDS (16 Nov): the lawn (cover_ring.js layer 'lawn') - the mown ground's grass cards; its dials are the look's `lawn`, its
  // switch `lawnOn` (as the field's)
  const LWN = () => { const t = TF(); return (t && t.lawn && t.lawn()) || null; };
  const lawnNow = () => { const f = LWN(); if (!f) return null; const o = clone(f.get()); delete o.on; delete o.off; return o; };
  const GSD = () => (W.PREMISES_GEN && W.PREMISES_GEN.grassSides ? W.PREMISES_GEN : null);
  // GRASS-ON-GREEN (16 Nov): the grass law SET through the world (world.setGrassSides) - sim_link replays it on the physics worker's
  // world, so the look and the wheels' ground never split (`hard`, the clears: 20_world giveWay)
  const gsSet = o => { const w = W.FLIGHT_PROBE && W.FLIGHT_PROBE.world && W.FLIGHT_PROBE.world(); return w && w.setGrassSides ? w.setGrassSides(o) : GSD().grassSides(o); };
  // SNOW-MUD LADDER (A0 for the user, 16 Nov: every new world setting editable here): the ground's weather ladder (07f GROUND_WX) -
  // set THROUGH THE WORLD (world.setGroundLadder), so the physics worker's world takes the same (sim_link replays it)
  const GWX = () => (typeof GROUND_WX !== 'undefined' && GROUND_WX.ladder ? GROUND_WX : null);
  const WLD = () => { const fp = W.FLIGHT_PROBE; return (fp && fp.world && fp.world()) || null; };
  const ladderSet = o => { const w = WLD(); if (w && w.setGroundLadder) w.setGroundLadder(o); else if (GWX()) GWX().ladder(o); };
  const replantGrass = () => { const t = TF(); if (!t) return; const r = t.cover && t.cover(), f = t.grass && t.grass(); if (r) r.replant(); if (f) f.replant(); };
  const CLF = () => { const g = G(); return (g && g.cliffs && g.cliffs()) || null; };
  // THE RUNWAY LOOK (G1394, RUNWAY-LOOK): the pavement module's live overlay (PAVEMENT.look) - per surface type, the
  // surface's and the side's colour, the wear, the side's width and blend; over every pavement's own (the premises')
  const PVL = () => (W.PAVEMENT && W.PAVEMENT.look ? W.PAVEMENT : null);
  // GROUND-FX (the user, 16 Nov via A0: "every new world setting editable in the world editor ... dust and mud particles
  // count"): the knobs' table and their get / set / delta over dust.js, aeroweather.js and ground_deposit.js
  const GFXL = () => W.GROUNDFX_LOOK || null;
  const RMAP = () => { const g = G(); return (g && g.rockMap && g.rockMap()) || null; };
  const ready = () => !!(WF() && G() && G().on && G().on());

  // ---- THE TERRAIN TYPES: names, colours (the ground's own palette, gTTCol) and the derivations ----
  const NAMES = { 0: 'sea', 1: 'lake', 2: 'heath', 3: 'muskeg', 4: 'sand', 5: 'scree', 6: 'rock', 7: 'scrub', 8: 'forest', 9: 'snow', 10: 'built', 11: 'shingle', 12: 'cliff', 13: 'forest old', 14: 'scrub dense', 17: 'bank', 18: 'lake shore', 19: 'subalpine' };
  const TTC = { 0: [5, 13, 77], 1: [13, 89, 242], 2: [191, 217, 64], 3: [89, 140, 38], 4: [242, 217, 140], 5: [140, 128, 115], 6: [77, 71, 71],
                7: [153, 166, 13], 8: [5, 89, 13], 9: [250, 250, 255], 10: [242, 26, 26], 11: [168, 156, 132], 12: [120, 104, 98], 13: [3, 61, 8], 14: [111, 122, 10], 17: [70, 62, 58], 18: [110, 150, 70], 19: [128, 140, 92] };
  const css = c => `rgb(${c[0]},${c[1]},${c[2]})`;
  const DERIVED = { 12: { from: 6, lo: 'cliffLo', hi: 'cliffHi', unit: '°', what: 'rock steeper than', max: 70 },
                    13: { from: 8, lo: 'oldLo', hi: 'oldHi', unit: ' m', what: 'forest under a canopy taller than', max: 35 },
                    14: { from: 7, lo: 'denseLo', hi: 'denseHi', unit: ' m', what: 'scrub under a canopy taller than', max: 6 } };
  const PARENT_OF = { 12: 6, 13: 8, 14: 7 };
  // 17 THE BANK (SHORES-2 G1958): derived from EVERY type by the water (the steep faces within the bank's reach of a lake or
  // the coast) - a ground and its blend, no biome (it plants nothing of its own: the planters keep their type's)
  const BANK = 17;
  // 18 THE LAKE SHORE (G3430, the user 25 Oct: "a proper biome with its mask"): derived from every type by a lake's line
  // (28c_biomes SHORE, the cover ring's band) - a biome; its ground is its own type's until the splat carries an 18
  const SHORE = 18;
  // 19 SUBALPINE (MOUNTAIN-VEG 15 Nov, 28c_biomes subCode): derived from heath and scrub above a height ramp - a VEGETATION code like
  // the lake shore (its biome; the ground stays the type below it). Its own panel: the ramp, the thinning and the dial (subPanel)
  const SUB = 19;
  const EDITABLE = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, BANK, SHORE, SUB];
  // WORLD-RAIL-VEG (16 Nov, the user: every world setting in the world editor): the biomes' own knobs (28c_biomes KNOBS - the
  // subalpine's, the forest edge's) and the shaped cards' rows (the alpine shrubs: cover_ring.js shapedCards)
  const BKN = () => (typeof BIOMES !== 'undefined' && BIOMES.KNOBS) || {};
  const SHAPE_KEYS = [['alpha', 'cut (alpha)', 0.05, 0.9, 0.01], ['size', 'height (the card)', 0.1, 5, 0.05, ' m'], ['bend', 'bend', 0, 0.8, 0.01], ['lean', 'lean', 0, 0.8, 0.01],
    ['tilt', 'tilt (carpet)', 0, 89, 1, '°'], ['upright', 'upright cards (carpet)', 0, 1.5, 0.05]];
  const colOf = name => { const P = PACK(); return (P && P.collections.find(c => c.name === name)) || null; };
  const shapedNames = () => { const r = RING(); return (r && r.shapes) ? r.shapes() : []; };
  const shapeNow = name => { const c = colOf(name), r = RING(); if (!c) return null; const pl = c.place || {}, D = (r && r.cardDef) ? r.cardDef() : {};
    return { alpha: (c.tint && c.tint.alpha) || 0.5, size: pl.size || 1, bend: pl.bend === undefined ? D.bend : pl.bend, lean: pl.lean === undefined ? D.lean : pl.lean,
             tilt: pl.tilt === undefined ? D.tilt : pl.tilt, upright: pl.upright === undefined ? D.upright : pl.upright }; };
  const shapesNow = () => { const o = {}; for (const n of shapedNames()) o[n] = shapeNow(n); return o; };
  // one shaped species' row moved: its pack row (tint.alpha, place), then the ring re-builds its cards
  const shapeSet = (name, o) => { const c = colOf(name); if (!c) return; c.place = c.place || {}; c.tint = c.tint || {};
    for (const k in o) { if (k === 'alpha') c.tint.alpha = +o[k]; else c.place[k] = +o[k]; }
    const r = RING(); if (r && r.reshape) r.reshape(name); };
  const urlHas = k => { try { return new RegExp('[?&]' + k + '=').test(location.search); } catch (e) { return false; } };
  // the catalogue's kinds, as the user's five categories (+ the cliffs, their own section)
  const CATS = [
    { k: 'trees', label: 'trees', kinds: ['tree', 'dead'] },
    { k: 'bushes', label: 'bushes', kinds: ['shrub'] },
    { k: 'grass', label: 'grass & flowers', kinds: ['cover'] },
    { k: 'stones', label: 'stones', kinds: ['rock'] },
    { k: 'debris', label: 'debris', kinds: ['debris'] },
  ];
  const kindOf = name => { const P = PACK(); const c = P && P.collections.find(q => q.name === name); return c ? (c.kind || 'tree') : '?'; };
  const pretty = name => name.replace(/\.glb$/, '').replace(/_trees_pack_lods_gameready|realistic_|_-_free_download/g, '').replace(/_/g, ' ');

  // ---- THE DEFAULTS, for the diff (taken at load, before any look is put back) ------------------
  const DEF = { biomes: null, ground: null, stack: null, island: null, ring: null, grass: null, lawn: null, gsides: null, ladder: null, env: null, cliffs: null, rain: null, tints: null, leafMaster: null, kindTint: null, treeMix: null, fillDensity: null, thin: null, bioKnobs: null, shrubCards: null };
  const tintsNow = () => { const L = W.TREE_LEAF, o = {}; if (L && L.collections) for (const col of L.collections()) o[col.name] = clone(col.tint || {}); return o; };
  // G1385 (EDITOR-VEG): the grass's and the bushes' own masters (trees.js KIND_MASTER: cover, shrub)
  const kindTintNow = () => { const L = W.TREE_LEAF; if (!L || !L.kinds) return null; const o = {}; for (const k of L.kinds()) o[k] = L.kindMaster(k); return o; };
  // the biomes the look keeps: a premises polygon's own mix ('@' + its id, G1385) is the record's, not the look's
  const ownMixes = M => { const o = {}; for (const k in M) if (k[0] !== '@') o[k] = M[k]; return o; };
  const takeDefaults = () => {
    const P = PACK(); if (P && P.biomes && !DEF.biomes) DEF.biomes = clone({ map: P.biomes.map, mixes: ownMixes(P.biomes.mixes) });
    const g = G(); if (g && !DEF.ground) { DEF.ground = clone(g.get()); DEF.stack = clone(g.stack()); }
    const t = TF(); if (t && t.island && !DEF.island) { DEF.island = clone(t.island()); DEF.fillDensity = t.get ? t.get() : null; DEF.thin = t.thin ? t.thin() : null; }
    const r = RING(); if (r && !DEF.ring) DEF.ring = clone(r.get());
    if (RKS() && !DEF.rockLayer) DEF.rockLayer = clone(RKS().get());
    if (FLD() && !DEF.grass) { DEF.grass = fieldNow(); DEF.grassOn = !!FLD().get().on; }
    if (LWN() && !DEF.lawn) { DEF.lawn = lawnNow(); DEF.lawnOn = !!LWN().get().on; }
    if (GSD() && !DEF.gsides) DEF.gsides = clone(GSD().GRASS_SIDES_DEF);
    if (GWX() && !DEF.ladder) DEF.ladder = clone(GWX().LADDER_DEF);
    const c = CLF(); if (c && !DEF.cliffs) DEF.cliffs = clone(c.get());
    if (W.RAIN_FX && !DEF.rain) DEF.rain = rainNow();   // RAIN (16 Nov): the streaks' look
    if (WF() && WF().envAlbedo && DEF.env === null) DEF.env = WF().envAlbedo();
    const L = W.TREE_LEAF; if (L && L.collections && !DEF.tints) { DEF.tints = tintsNow(); if (L.master) DEF.leafMaster = clone(L.master()); }
    if (L && L.kinds && !DEF.kindTint) DEF.kindTint = kindTintNow();
    if (W.TREE_MIX && !DEF.treeMix) DEF.treeMix = { furnished: W.TREE_MIX.furnished, spread: W.TREE_MIX.spread };
    if (t && t.knobs && !DEF.bioKnobs) DEF.bioKnobs = clone(t.knobs());
    if (RING() && RING().shapes && !DEF.shrubCards) DEF.shrubCards = shapesNow();
  };

  // ---- THE LOOK: what the handles do not keep, kept here ----------------------------------------
  // lookNow() is the WHOLE state (the export's); the browser keeps only its DELTA against the shipped defaults
  // (lookDelta), so a look saved before a new default is baked never pins the old value, and applyLook sets only
  // what differs from what is standing - a boot with nothing changed re-plants nothing (every biome, fill, ring
  // and cliff setter below evicts and rebuilds: G582's audit, the user: "we have spent many sessions on performance").
  const GROUND_KEYS = ['light', 'sat', 'shore', 'classBlur', 'edgeWobble', 'snow', 'waterMap'];
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const deltaOf = (cur, def) => { if (!cur) return null; if (!def) return clone(cur); const o = {}; for (const k in cur) if (!same(cur[k], def[k])) o[k] = clone(cur[k]); return Object.keys(o).length ? o : null; };
  let saveT = 0;
  const lookNow = () => {
    const o = {};
    const g = G(); if (g) { const q = g.get(); o.ground = {}; for (const k of GROUND_KEYS) if (k in q) o.ground[k] = q[k]; }
    if (WF() && WF().envAlbedo) o.envAlbedo = WF().envAlbedo();
    const t = TF(); if (t) { if (t.island) o.island = t.island(); if (t.speciesSizes) o.speciesSize = t.speciesSizes(); if (t.get) o.fillDensity = t.get(); if (t.thin) o.thin = t.thin(); }
    // (a code the shipped map names and this one does not is saved as null: "none" - a code missing from a saved map is left alone)
    const B = BIO(); if (B) { const map = clone(B.map); if (DEF.biomes) for (const k in DEF.biomes.map) if (!(k in map)) map[k] = null; o.biomes = { map, mixes: clone(ownMixes(B.mixes)) }; }
    if (t && t.knobs) o.bioKnobs = t.knobs();
    const r = RING(); if (r) o.ring = r.get();
    if (r && r.shapes) o.shrubCards = shapesNow();
    if (FLD()) { o.grass = fieldNow(); o.grassOn = !!FLD().get().on; }
    if (LWN()) { o.lawn = lawnNow(); o.lawnOn = !!LWN().get().on; }
    if (RKS()) o.rockLayer = RKS().get();   // (the switch apart: the look keeps the user's choice)
    if (GSD()) o.gsides = GSD().grassSides();
    if (GWX()) o.ladder = GWX().ladder();
    const c = CLF(); if (c) o.cliffs = c.get();
    if (W.RAIN_FX) o.rain = rainNow();
    const L = W.TREE_LEAF; if (L && L.collections) { o.tints = tintsNow(); if (L.master) o.leafMaster = clone(L.master()); }
    if (L && L.kinds) o.kindTint = kindTintNow();
    if (W.TREE_MIX) o.treeMix = { furnished: W.TREE_MIX.furnished, spread: W.TREE_MIX.spread };
    if (PVL()) o.runway = PVL().look();
    if (GFXL()) o.groundfx = GFXL().now();
    return o;
  };
  const lookDelta = () => {
    const N = lookNow(), o = {}, put = (k, v) => { if (v !== null && v !== undefined) o[k] = v; };
    if (N.ground && DEF.ground) { const b = {}; for (const k of GROUND_KEYS) b[k] = DEF.ground[k]; put('ground', deltaOf(N.ground, b)); }
    if (DEF.env !== null && N.envAlbedo !== undefined && N.envAlbedo !== DEF.env) o.envAlbedo = N.envAlbedo;
    put('island', deltaOf(N.island, DEF.island));
    if (N.speciesSize && Object.keys(N.speciesSize).length) o.speciesSize = N.speciesSize;
    if (N.fillDensity !== undefined && N.fillDensity !== DEF.fillDensity) o.fillDensity = N.fillDensity;
    if (N.thin && !same(N.thin, DEF.thin)) o.thin = N.thin;
    if (N.biomes && DEF.biomes) { const map = same(N.biomes.map, DEF.biomes.map) ? null : N.biomes.map, mixes = deltaOf(N.biomes.mixes, DEF.biomes.mixes);
      if (map || mixes) o.biomes = Object.assign({}, map ? { map } : {}, mixes ? { mixes } : {}); }
    put('ring', deltaOf(N.ring, DEF.ring)); put('cliffs', deltaOf(N.cliffs, DEF.cliffs)); put('rain', deltaOf(N.rain, DEF.rain));
    put('bioKnobs', deltaOf(N.bioKnobs, DEF.bioKnobs)); put('shrubCards', deltaOf(N.shrubCards, DEF.shrubCards));
    put('grass', deltaOf(N.grass, DEF.grass)); put('gsides', deltaOf(N.gsides, DEF.gsides)); put('ladder', deltaOf(N.ladder, DEF.ladder));
    if (N.grassOn !== undefined && DEF.grassOn !== undefined && N.grassOn !== DEF.grassOn) o.grassOn = N.grassOn;
    put('lawn', deltaOf(N.lawn, DEF.lawn));
    if (N.lawnOn !== undefined && DEF.lawnOn !== undefined && N.lawnOn !== DEF.lawnOn) o.lawnOn = N.lawnOn;
    put('tints', deltaOf(N.tints, DEF.tints)); put('leafMaster', deltaOf(N.leafMaster, DEF.leafMaster)); put('kindTint', deltaOf(N.kindTint, DEF.kindTint)); put('treeMix', deltaOf(N.treeMix, DEF.treeMix));
    if (N.runway && Object.keys(N.runway).length) o.runway = N.runway;   // the overlay IS a delta (over the premises' look)
    if (GFXL()) { const d = GFXL().delta(); if (Object.keys(d).length) o.groundfx = d; }   // (against the shipped knobs)
    return o;
  };
  const saveLook = () => { clearTimeout(saveT); saveT = setTimeout(() => { const d = lookDelta(); if (Object.keys(d).length) lsSet(LOOK_KEY, d); else { try { localStorage.removeItem(LOOK_KEY); } catch (e) {} } }, 250); };
  // set only what differs from what is standing: each of these setters evicts, replants or rebuilds
  const applyLook = (o, full) => {
    if (!o) return;
    if (PVL() && (o.runway || full)) { if (full) PVL().look(null, null); if (o.runway) PVL().look(null, o.runway); }
    if (GFXL() && (o.groundfx || full)) GFXL().apply(o.groundfx || {}, full);   // (plain values: no rebuild, the draw reads them each frame)
    const g = G();
    if (g && o.ground) { const q = g.get(), d = {}; for (const k in o.ground) if (q[k] !== o.ground[k]) d[k] = o.ground[k]; if (Object.keys(d).length) g.set(d); }
    if (o.stack && g) { const S = g.stack(); o.stack.forEach((l, i) => { if (S[i] && (S[i].on !== l.on || S[i].mode !== l.mode || S[i].op !== l.op)) g.setLayer(i, { on: l.on, mode: l.mode, op: l.op }); }); }
    if (o.splat && SP() && !same(SP().state(), Object.assign({}, SP().state(), o.splat))) SP().load(o.splat);
    if (o.envAlbedo !== undefined && WF() && WF().envAlbedo && WF().envAlbedo() !== o.envAlbedo) WF().envAlbedo(o.envAlbedo);
    const t = TF();
    if (t) {
      if (o.island && t.setIsland) { const I = t.island(), d = {}; for (const k in o.island) if (!same(I[k], o.island[k])) d[k] = o.island[k]; if (Object.keys(d).length) t.setIsland(d); }
      if (o.speciesSize && t.speciesSize) { const cur = t.speciesSizes();
        if (full) for (const k in cur) if (!(k in o.speciesSize)) t.speciesSize(k, 1);
        for (const k in o.speciesSize) if ((cur[k] || 1) !== o.speciesSize[k]) t.speciesSize(k, o.speciesSize[k]); }
      if (o.fillDensity && t.set && t.get() !== o.fillDensity) t.set(o.fillDensity);
      if (o.thin && t.thin && !same(t.thin(), o.thin)) t.thin(o.thin[0], o.thin[1]);
    }
    const B = BIO();
    if (B && o.biomes && t) {
      let dirty = false;
      if (o.biomes.mixes) for (const name in o.biomes.mixes) if (!same(B.mixes[name], o.biomes.mixes[name])) { B.mixes[name] = clone(o.biomes.mixes[name]); dirty = true; }
      if (full && o.biomes.mixes) for (const name of Object.keys(B.mixes)) if (name[0] !== '@' && !(name in o.biomes.mixes) && DEF.biomes && !(name in DEF.biomes.mixes)) { delete B.mixes[name]; dirty = true; }
      const map = o.biomes.map || o.biomes.biomes;
      // every code the look names (WORLD-RAIL-VEG: it was 0..14, so the lake shore's and the subalpine's never came back); a code it does
      // not name keeps what stands - a look saved before a code existed does not take it away (null in the look is "none")
      if (map) for (const k of Object.keys(map)) { const c = +k; if (!(c >= 0)) continue; const want = map[k] || null; if ((B.map[c] || null) !== want) { B.set(c, want); dirty = true; } }
      // ONE replant for the lot (setMix clears the pools, evicts the fill and replants the ring once)
      if (dirty) { const any = Object.keys(B.mixes)[0]; if (any) t.setMix(any, ['forest', 'count'], (B.mixOf(any).forest || {}).count || 0); }
    }
    // the biomes' knobs (one replant for the lot); a dial the address bar sets (?subalpine=, ?forestedge=: an A/B) is the address bar's
    if (t && t.knobs && (o.bioKnobs || full)) { const cur = t.knobs(), want = Object.assign({}, full ? (DEF.bioKnobs || {}) : {}, o.bioKnobs || {}), d = {};
      if (full) for (const k in cur) if (!(k in want) && k !== 'subOn' && k !== 'edgeOn') d[k] = null;
      for (const k in want) if (!same(cur[k], want[k])) d[k] = want[k];
      if (urlHas('subalpine')) delete d.subOn; if (urlHas('forestedge')) delete d.edgeOn;
      if (Object.keys(d).length) t.knobs(d); }
    const r = RING(); if (r && o.ring) { const d = deltaOf(Object.assign({}, r.get(), o.ring), r.get()); if (d) r.set(d); }
    if (r && r.shapes && (o.shrubCards || full)) for (const n of r.shapes()) { const want = Object.assign({}, full && DEF.shrubCards ? DEF.shrubCards[n] : {}, (o.shrubCards || {})[n] || {}), cur = shapeNow(n), d = {};
      for (const k in want) if (cur && !same(cur[k], want[k])) d[k] = want[k]; if (Object.keys(d).length) shapeSet(n, d); }
    { const rk = RKS(); if (rk && o.rockLayer) { const d = deltaOf(Object.assign({}, rk.get(), o.rockLayer), rk.get()); if (d) { delete d.off; rkSet(d); } } }
    if (o.grassOn !== undefined && FLD() && !!FLD().get().on !== !!o.grassOn && t && t.field) t.field(!!o.grassOn);
    const fl = FLD(); if (fl && o.grass) { const cur = fieldNow(), d = deltaOf(Object.assign({}, cur, o.grass), cur); if (d) { delete d.on; delete d.off; fl.set(d); } }
    if (o.lawnOn !== undefined && LWN() && !!LWN().get().on !== !!o.lawnOn && t && t.lawnOn) t.lawnOn(!!o.lawnOn);
    const lw = LWN(); if (lw && o.lawn) { const cur = lawnNow(), d = deltaOf(Object.assign({}, cur, o.lawn), cur); if (d) { delete d.on; delete d.off; lw.set(d); } }
    if (GSD() && o.gsides) { const cur = GSD().grassSides(), d = deltaOf(Object.assign({}, cur, o.gsides), cur); if (d) { gsSet(d); replantGrass(); } }
    if (GWX() && (o.ladder || full)) { const cur = GWX().ladder(), want = Object.assign({}, full ? DEF.ladder || GWX().LADDER_DEF : cur, o.ladder || {}), d = deltaOf(want, cur); if (d) ladderSet(d); }   // (SNOW-MUD LADDER)
    const c = CLF(); if (c && o.cliffs) { const d = deltaOf(Object.assign({}, c.get(), o.cliffs), c.get()); if (d) c.set(d); }
    if (W.RAIN_FX && o.rain) rainSet(o.rain);
    const L = W.TREE_LEAF;
    if (L && o.tints && L.tintOf) { const cur = tintsNow(); for (const n in o.tints) if (!same(Object.assign({}, cur[n], o.tints[n]), cur[n])) L.tintOf(n, o.tints[n]); }
    if (L && o.leafMaster && L.tint && L.master && !same(Object.assign({}, L.master(), o.leafMaster), L.master())) L.tint(o.leafMaster);
    if (L && o.kindTint && L.kindTint) for (const k in o.kindTint) { const cur = L.kindMaster(k); if (cur && !same(Object.assign({}, cur, o.kindTint[k]), cur)) L.kindTint(k, o.kindTint[k]); }
    if (L && full && L.kindTint && DEF.kindTint) for (const k in DEF.kindTint) if (!(o.kindTint && o.kindTint[k]) && !same(L.kindMaster(k), DEF.kindTint[k])) L.kindTint(k, DEF.kindTint[k]);
    if (W.TREE_MIX && o.treeMix && (W.TREE_MIX.furnished !== (o.treeMix.furnished === undefined ? W.TREE_MIX.furnished : o.treeMix.furnished) || W.TREE_MIX.spread !== (o.treeMix.spread === undefined ? W.TREE_MIX.spread : o.treeMix.spread))) {
      Object.assign(W.TREE_MIX, o.treeMix); if (W.TREE_MIX.apply) W.TREE_MIX.apply(); }
  };

  // ---- THE EXPORT: everything, the changes against the defaults, and where each part goes -----------
  const flatten = (o, p, out) => { out = out || {}; if (o === null || typeof o !== 'object') { out[p] = o; return out; }
    if (Array.isArray(o)) { out[p] = JSON.stringify(o); return out; }
    for (const k of Object.keys(o)) flatten(o[k], p ? p + '.' + k : k, out); return out; };
  const diff = (a, b, prefix) => {
    const A = flatten(a || {}, ''), B = flatten(b || {}, ''), out = [];
    for (const k of new Set([...Object.keys(A), ...Object.keys(B)])) {
      const x = A[k], y = B[k];
      if (x === y) continue;
      if (typeof x === 'number' && typeof y === 'number' && Math.abs(x - y) < 1e-9) continue;
      out.push({ path: prefix + '.' + k, was: x === undefined ? '(none)' : x, now: y === undefined ? '(removed)' : y });
    }
    return out;
  };
  const exportAll = () => {
    const L = lookNow(), sp = SP(), g = G();
    const recipe = (typeof GROUND_FIELDS !== 'undefined') ? GROUND_FIELDS.RECIPE : null;
    const out = {
      flydiy_world_look: 1,
      date: new Date().toISOString(),
      world: (W.ISLAND_BOOT && W.ISLAND_BOOT.id) || W.FLYDIY_WORLD || null,
      where: {
        splat: 'src/core/28b_ground_fields.js RECIPE (codes, knobs, grade)',
        biomes: 'tools/_trees_tuning.json { biomes, mixes }, then python tools/tree_prep.py',
        stack: 'src/viewer/render_world.js STACK', ground: 'src/viewer/render_world.js GROUND',
        island: 'src/viewer/render_world.js FILL.island', ring: 'src/viewer/cover_ring.js defaults', cliffs: 'src/viewer/cliffs.js S', rain: 'src/viewer/rain.js LOOK',
        speciesSize: 'render_world.js SP_SIZE (new)',
        bioKnobs: 'src/core/28c_biomes.js KNOBS (sub*: the subalpine, edge*: the forest edge); subOn / edgeOn: the dials (?subalpine=0, ?forestedge=0)',
        shrubCards: "tools/_trees_tuning.json the species' place (size, bend, lean, tilt, upright) and tint.alpha, then python tools/tree_prep.py", tints: 'tools/_trees_tuning.json per-collection tint',
        ladder: 'src/core/07f_ground_wx.js LADDER_DEF (the ground\'s weather ladder: rungs, wear, darkening, film, the override\'s water)',
        leafMaster: 'src/viewer/trees.js MASTER', kindTint: 'src/viewer/trees.js KIND_MASTER (cover = the grass, shrub = the bushes)',
        runway: "the premises' rec.pavement (the editor's PAVEMENT section, runway look) or src/viewer/pavement.js RECIPE (pv / sf / gr keys)",
        groundfx: 'dust: src/viewer/dust.js LOOK / L / CLS; wx: src/viewer/aeroweather.js AERO_MUD; gd: src/viewer/ground_deposit.js K / PBR / DEF / SP (the key is handle:path)',
      },
      splat: sp ? sp.state() : null,
      stack: g ? g.stack() : null,
    };
    Object.assign(out, L);
    const ch = [];
    if (recipe && out.splat) {
      // the grades compared through their defaults (a set touched once carries every key), macroExp left out (the game derives it)
      const GD = { gain: '#ffffff', sat: 1, gloss: 1, grass: 0, hue: 0, contrast: 1, selHue: 0, selWidth: 0, selShift: 0, selSat: 1, selLight: 1, selSoft: 0.5 };
      const keys = new Set([...Object.keys(recipe.grade || {}), ...Object.keys(out.splat.grade || {})]);
      const norm = gr => { const o = {}; for (const k of keys) o[k] = Object.assign({}, GD, (gr || {})[k] || {}); return o; };
      const kb = Object.assign({}, sp.filterDefaults(), recipe.knobs), kn = Object.assign({}, out.splat.knobs); delete kb.macroExp; delete kn.macroExp;
      ch.push(...diff({ codes: recipe.codes, knobs: kb, grade: norm(recipe.grade) }, { codes: out.splat.codes, knobs: kn, grade: norm(out.splat.grade) }, 'splat'));
    }
    if (DEF.stack && out.stack) ch.push(...diff(DEF.stack, out.stack, 'stack'));
    if (DEF.ground && out.ground) { const b = {}; for (const k of GROUND_KEYS) b[k] = DEF.ground[k]; ch.push(...diff(b, out.ground, 'ground')); }
    if (DEF.biomes && out.biomes) ch.push(...diff(DEF.biomes, out.biomes, 'biomes'));
    if (DEF.island && out.island) ch.push(...diff(DEF.island, out.island, 'island'));
    if (DEF.ring && out.ring) ch.push(...diff(DEF.ring, out.ring, 'ring'));
    if (DEF.grass && out.grass) ch.push(...diff(DEF.grass, out.grass, 'grass'));
    if (DEF.lawn && out.lawn) ch.push(...diff(DEF.lawn, out.lawn, 'lawn'));
    if (DEF.gsides && out.gsides) ch.push(...diff(DEF.gsides, out.gsides, 'gsides'));
    if (DEF.ladder && out.ladder) ch.push(...diff(DEF.ladder, out.ladder, 'ladder'));
    if (DEF.cliffs && out.cliffs) ch.push(...diff(DEF.cliffs, out.cliffs, 'cliffs'));
    if (DEF.rain && out.rain) ch.push(...diff(DEF.rain, out.rain, 'rain'));
    if (DEF.bioKnobs && out.bioKnobs) ch.push(...diff(DEF.bioKnobs, out.bioKnobs, 'bioKnobs'));
    if (DEF.shrubCards && out.shrubCards) ch.push(...diff(DEF.shrubCards, out.shrubCards, 'shrubCards'));
    if (DEF.env !== null && out.envAlbedo !== undefined && Math.abs(DEF.env - out.envAlbedo) > 1e-9) ch.push({ path: 'envAlbedo', was: DEF.env, now: out.envAlbedo });
    if (out.speciesSize && Object.keys(out.speciesSize).length) for (const k in out.speciesSize) ch.push({ path: 'speciesSize.' + k, was: 1, now: out.speciesSize[k] });
    // G1385: the colours - every species' tint, the trees' master, the grass's and the bushes' - with the rest
    if (DEF.tints && out.tints) ch.push(...diff(DEF.tints, out.tints, 'tints'));
    if (DEF.leafMaster && out.leafMaster) ch.push(...diff(DEF.leafMaster, out.leafMaster, 'leafMaster'));
    if (DEF.kindTint && out.kindTint) ch.push(...diff(DEF.kindTint, out.kindTint, 'kindTint'));
    if (out.runway) for (const k in out.runway) ch.push({ path: 'runway.' + k, was: PVL().RECIPE[k], now: out.runway[k] });
    if (GFXL() && out.groundfx) { const D = GFXL().defaults(), d = GFXL().delta(), js = v => (Array.isArray(v) ? JSON.stringify(v) : v);
      for (const k in d) ch.push({ path: 'groundfx.' + k, was: js(D[k]), now: js(d[k]) }); }
    out.changes = ch;
    return out;
  };

  // ---- THE PREVIEWS -----------------------------------------------------------------------------
  // A GROUND SET, AS THE SHADER GRADES IT: the diff map through the grade (gain x the imagery's
  // normalisation x saturation), the recolour (splat_ground's sRecolour, line for line), shown at a
  // fixed mean so a dark set is still legible (the exposure is a scale: the hues are the shader's).
  const toLin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const toSRGB = v => { v = clamp(v, 0, 1); return 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055); };
  const LUT = new Float32Array(256); for (let i = 0; i < 256; i++) LUT[i] = toLin(i);
  const hexLin = h => { const n = parseInt(String(h || '#ffffff').slice(1), 16); return [toLin((n >> 16) & 255), toLin((n >> 8) & 255), toLin(n & 255)]; };
  const luma = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;
  const hueTurn = (r, g, b, a) => { if (!a) return [r, g, b]; const k = 0.57735027, ca = Math.cos(a), sa = Math.sin(a), d = k * (r + g + b) * (1 - ca);
    return [r * ca + k * (b - g) * sa + k * d, g * ca + k * (r - b) * sa + k * d, b * ca + k * (g - r) * sa + k * d]; };
  const hueOf = (r, g, b) => Math.atan2(1.7320508 * (g - b), 2 * r - g - b);
  const smooth = (a, b, x) => { const t = clamp((x - a) / Math.max(1e-6, b - a), 0, 1); return t * t * (3 - 2 * t); };
  const SRC = new Map();   // key -> { w, h, px: Uint8ClampedArray } (the diff map at 256)
  const srcOf = (key, cb) => {
    if (SRC.has(key)) return cb(SRC.get(key));
    const s = SP() && SP().images(key); if (!s) return;
    const img = s.diff;
    const go = () => { if (!img.naturalWidth) return; const N = 256, c = document.createElement('canvas'); c.width = c.height = N;
      const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, N, N);
      const d = { w: N, h: N, px: x.getImageData(0, 0, N, N).data }; SRC.set(key, d); cb(d); };
    if (img.complete && img.naturalWidth) go(); else img.addEventListener('load', go, { once: true });
  };
  // the graded texel (linear) - the preview's and the eyedropper's
  const gradeFn = key => {
    const sp = SP(); const g = sp.grade(key), kn = sp.knobs(), nm = sp.norm()[key] || [1, 1, 1], kA = kn.albedoNorm === undefined ? 1 : kn.albedoNorm;
    const gain = hexLin(g.gain).map((v, i) => v * (1 + (nm[i] - 1) * kA));
    const d2r = Math.PI / 180, sat = g.sat === undefined ? 1 : g.sat;
    const A = [(g.hue || 0) * d2r, (g.selHue || 0) * d2r, (g.selWidth || 0) * d2r, (g.selShift || 0) * d2r];
    const B = [g.selSat === undefined ? 1 : g.selSat, g.selLight === undefined ? 1 : g.selLight, g.contrast === undefined ? 1 : g.contrast, g.selSoft === undefined ? 0.5 : g.selSoft];
    const set = (typeof SPLAT_TEX_SETS !== 'undefined' && SPLAT_TEX_SETS ? SPLAT_TEX_SETS : []).find(s => s.key === key); const mn = set ? set.mean : [0.2, 0.2, 0.2];
    const mean = Math.max(1e-3, 0.2126 * mn[0] * gain[0] + 0.7152 * mn[1] * gain[1] + 0.0722 * mn[2] * gain[2]);
    return { gain, sat, A, B, mean, pre: (r, g2, b) => {   // grade only (what the selection's hue is measured on, before the recolour)
      r *= gain[0]; g2 *= gain[1]; b *= gain[2]; const l = luma(r, g2, b); r = l + (r - l) * sat; g2 = l + (g2 - l) * sat; b = l + (b - l) * sat;
      if (B[2] !== 1) { r = Math.max(0, mean + (r - mean) * B[2]); g2 = Math.max(0, mean + (g2 - mean) * B[2]); b = Math.max(0, mean + (b - mean) * B[2]); }
      return hueTurn(r, g2, b, A[0]); } };
  };
  const recolour = (F, r, g, b, showMask) => {
    let c = F.pre(r, g, b); const A = F.A, B = F.B;
    if (A[2] > 0) {
      const l = luma(c[0], c[1], c[2]), ch = Math.hypot(c[0] - l, c[1] - l, c[2] - l);
      const dh = Math.abs(((hueOf(c[0], c[1], c[2]) - A[1] + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI);
      const w = (1 - smooth(A[2] * (1 - B[3]), A[2], dh)) * smooth(0, 0.02 + 0.1 * B[3], ch / Math.max(l, 1e-3));
      if (showMask) return [c[0] + (1 - c[0]) * w, c[1] * (1 - w), c[2] + (1 - c[2]) * w, w];
      let t = hueTurn(c[0], c[1], c[2], A[3] * w); const lt = luma(t[0], t[1], t[2]), ks = 1 + (B[0] - 1) * w, kl = 1 + (B[1] - 1) * w;
      c = [Math.max(0, (lt + (t[0] - lt) * ks) * kl), Math.max(0, (lt + (t[1] - lt) * ks) * kl), Math.max(0, (lt + (t[2] - lt) * ks) * kl)];
    }
    return c;
  };
  const graded = new Map();   // key -> canvas (256, the recoloured set) - invalidated on any grade change
  const gradedOf = (key, cb, showMask) => srcOf(key, d => {
    const F = gradeFn(key), N = d.w, out = new ImageData(N, N), o = out.data, p = d.px;
    // the display exposure: the graded mean to 0.18 (a scale - the hue and the contrast are the shader's)
    const ex = 0.18 / F.mean;
    for (let i = 0; i < N * N * 4; i += 4) {
      const c = recolour(F, LUT[p[i]], LUT[p[i + 1]], LUT[p[i + 2]], showMask);
      o[i] = toSRGB(c[0] * ex); o[i + 1] = toSRGB(c[1] * ex); o[i + 2] = toSRGB(c[2] * ex); o[i + 3] = 255;
    }
    const cv = document.createElement('canvas'); cv.width = cv.height = N; cv.getContext('2d').putImageData(out, 0, 0);
    if (!showMask) graded.set(key, cv);
    cb(cv);
  });
  const dropGraded = key => { if (key) graded.delete(key); else graded.clear(); };
  // draw a set into a canvas: `metres` across the canvas (the set tiled at its own repeat), or one repeat
  const drawSet = (canvas, key, metres, showMask) => {
    const paint = cv => {
      const x = canvas.getContext('2d'), N = canvas.width, rep = (SP().library().find(l => l.key === key) || { metres: 1 }).metres;
      x.clearRect(0, 0, N, canvas.height);
      const pat = x.createPattern(cv, 'repeat'), k = metres ? (N * rep / metres) / cv.width : N / cv.width;
      if (pat.setTransform) pat.setTransform(new DOMMatrix([k, 0, 0, k, 0, 0]));
      x.fillStyle = pat; x.fillRect(0, 0, N, canvas.height);
    };
    if (!showMask && graded.has(key)) paint(graded.get(key)); else gradedOf(key, paint, showMask);
  };

  // A SPECIES, RENDERED: the pack's own mesh (trees.js treeBuild, the lightest rung) through the game's
  // own renderer into a small target, read back once and kept. Anything that throws leaves the glyph.
  const THUMB = new Map(), TQ = [];
  let tBusy = false, tRT = null, tScene = null, tCam = null;
  const thumbOf = (name, canvas) => {
    if (THUMB.has(name)) { const s = THUMB.get(name); if (s) canvas.getContext('2d').drawImage(s, 0, 0, canvas.width, canvas.height); else glyph(canvas, name); return; }
    glyph(canvas, name); TQ.push([name, canvas]); if (!tBusy) setTimeout(thumbPump, 30);
  };
  const glyph = (canvas, name) => { const x = canvas.getContext('2d'), N = canvas.width; x.fillStyle = 'rgba(255,255,255,.05)'; x.fillRect(0, 0, N, canvas.height);
    x.fillStyle = 'rgba(244,239,230,.55)'; x.font = '600 ' + Math.round(N / 4) + 'px IBM Plex Sans, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(({ tree: 'T', dead: 'D', shrub: 'B', cover: 'G', rock: 'S', debris: 'd', cliff: 'C' })[kindOf(name)] || '?', N / 2, canvas.height / 2); };
  function thumbPump() {
    const job = TQ.shift(); if (!job) { tBusy = false; return; }
    tBusy = true;
    const [name, canvas] = job;
    if (!THUMB.has(name)) THUMB.set(name, renderThumb(name));
    const s = THUMB.get(name); for (const [n, c] of [[name, canvas]].concat(TQ.filter(j => j[0] === name))) { if (s) c.getContext('2d').drawImage(s, 0, 0, c.width, c.height); }
    for (let i = TQ.length - 1; i >= 0; i--) if (TQ[i][0] === name) TQ.splice(i, 1);
    setTimeout(thumbPump, 16);
  }
  function renderThumb(name) {
    try {
      const THREE = W.THREE, R = W.FLIGHT_PROBE && W.FLIGHT_PROBE.renderer && W.FLIGHT_PROBE.renderer();
      if (!THREE || !R || !W.treeList || !W.treeBuild) return null;
      const e = W.treeList('all').find(q => q.col.name === name); if (!e) return null;
      const S = 128;
      if (!tRT) { tRT = new THREE.WebGLRenderTarget(S, S, { samples: 4 }); tScene = new THREE.Scene(); tCam = new THREE.PerspectiveCamera(28, 1, 0.05, 2000);
        tScene.add(new THREE.HemisphereLight(0xdfe9ff, 0x5a4a38, 1.6)); const sun = new THREE.DirectionalLight(0xfff1dc, 2.4); sun.position.set(3, 5, 4); tScene.add(sun); }
      const lods = e.sub.rungs ? e.sub.rungs.length : 1;
      const b = W.treeBuild(THREE, e.key, Math.min(1, lods - 1));
      const grp = new THREE.Group();
      for (const p of b.parts) { const m = new THREE.InstancedMesh(p.geo, p.mat, 1); m.setMatrixAt(0, new THREE.Matrix4()); m.frustumCulled = false; grp.add(m); }
      tScene.add(grp);
      const bb = b.bb || [-1, 0, -1, 1, 2, 1];
      const cx = (bb[0] + bb[3]) / 2, cy = (bb[1] + bb[4]) / 2, cz = (bb[2] + bb[5]) / 2;
      const rad = 0.5 * Math.hypot(bb[3] - bb[0], bb[4] - bb[1], bb[5] - bb[2]);
      const dist = rad / Math.sin(14 * Math.PI / 180) * 1.02;
      tCam.position.set(cx + dist * 0.62, cy + dist * 0.38, cz + dist * 0.69); tCam.near = dist / 50; tCam.far = dist * 3; tCam.updateProjectionMatrix(); tCam.lookAt(cx, cy, cz);
      const prevT = R.getRenderTarget(), prevC = new THREE.Color(), prevA = R.getClearAlpha(); R.getClearColor(prevC);
      const prevAuto = R.autoClear, prevSh = R.shadowMap.autoUpdate;
      R.shadowMap.autoUpdate = false; R.autoClear = true;
      R.setRenderTarget(tRT); R.setClearColor(0x000000, 0); R.clear(); R.render(tScene, tCam);
      const buf = new Uint8Array(S * S * 4); R.readRenderTargetPixels(tRT, 0, 0, S, S, buf);
      R.setRenderTarget(prevT); R.setClearColor(prevC, prevA); R.autoClear = prevAuto; R.shadowMap.autoUpdate = prevSh;
      tScene.remove(grp); for (const m of grp.children) m.dispose && m.dispose();
      // the target holds linear light (the tone map and the sRGB encode are the screen's): encode here
      const cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d'), id = x.createImageData(S, S);
      const lin = (R.outputColorSpace !== 'srgb-linear');
      for (let y = 0; y < S; y++) for (let i = 0; i < S; i++) {
        const s = ((S - 1 - y) * S + i) * 4, d = (y * S + i) * 4, a = buf[s + 3] / 255;
        const f = v => { const u = v / 255 / Math.max(a, 1e-3); const t = u / (1 + u * 0.35); return lin ? toSRGB(t) : 255 * clamp(t, 0, 1); };
        id.data[d] = f(buf[s]); id.data[d + 1] = f(buf[s + 1]); id.data[d + 2] = f(buf[s + 2]); id.data[d + 3] = buf[s + 3];
      }
      x.putImageData(id, 0, 0);
      return cv;
    } catch (err) { if (W.console) console.warn('world rail: no preview for ' + name + ': ' + (err && err.message)); return null; }
  }

  // THE MAPS: the island's rasters into small canvases (the layers' thumbnails, the terrain-type map)
  const WCPAL = { 10: [0, 100, 0], 20: [255, 187, 34], 30: [255, 255, 76], 40: [240, 150, 255], 50: [250, 0, 0], 60: [180, 180, 180], 70: [240, 240, 240], 80: [0, 100, 200], 90: [0, 150, 160], 95: [0, 207, 117], 100: [250, 230, 160] };
  const rasterCanvas = (N, fn) => {
    const I = ISL(); if (!I || !I.grid) return null;
    const gw = I.grid.w, gh = I.grid.h, M = Math.max(gw, gh), NW = Math.round(N * gw / M), NH = Math.round(N * gh / M);
    const cv = document.createElement('canvas'); cv.width = NW; cv.height = NH;
    const x = cv.getContext('2d'), id = x.createImageData(NW, NH);
    for (let j = 0; j < NH; j++) for (let i = 0; i < NW; i++) {
      const gi = Math.floor((i + 0.5) * gw / NW), gj = Math.floor((j + 0.5) * gh / NH), k = gj * gw + gi;
      const c = fn(k, gi, gj, I) || [0, 0, 0, 0]; const d = (j * NW + i) * 4;
      id.data[d] = c[0]; id.data[d + 1] = c[1]; id.data[d + 2] = c[2]; id.data[d + 3] = c[3] === undefined ? 255 : c[3];
    }
    x.putImageData(id, 0, 0); return cv;
  };
  const LAYER_PX = {
    class: (k, i, j, I) => { const c = I.coverU8 && I.coverU8[k]; return WCPAL[c] || [0, 60, 140]; },
    tint: (k, i, j, I) => { const a = I.albedo || I.tint; if (!a) return null; const n = I.grid.w * I.grid.h, s = a.length / n; return s >= 3 ? [a[k * s], a[k * s + 1], a[k * s + 2]] : [a[k], a[k], a[k]]; },
    radar: (k, i, j, I) => { const v = I.ori1 ? I.ori1[k] : 0; return [v, v, v]; },
    shade: (k, i, j, I) => { const v = I.canopyU8 ? 255 - clamp(I.canopyU8[k] * 8, 0, 200) : 255; return [v, v, v]; },
    snow: (k, i, j, I) => { const g = G(), wd = W.FLIGHT_PROBE && W.FLIGHT_PROBE.world(); const x = I.grid.x0 + (i + 0.5) * I.grid.cell, z = I.grid.z0 + (j + 0.5) * I.grid.cell; const h = (I.terrainH || wd.terrainH)(x, z); return h > (g ? g.get().snow : 900) ? [245, 245, 250] : [40, 44, 52]; },
    ttype: (k, i, j, I) => { const t = I.ttype ? I.ttype[k] : 0; return TTC[t] || [255, 0, 255]; },
  };
  const TMAP = new Map();
  const layerThumb = (src, N) => { const key = src + N; if (!TMAP.has(key) || src === 'snow') TMAP.set(key, rasterCanvas(N, LAYER_PX[src] || LAYER_PX.ttype)); return TMAP.get(key); };
  let SHARE = null;   // the terrain types' shares of the land
  const shares = () => { if (SHARE) return SHARE; const I = ISL(); SHARE = {}; if (!I || !I.ttype) return SHARE; let n = 0;
    for (let k = 0; k < I.ttype.length; k += 3) { const t = I.ttype[k]; if (t >= 2) { SHARE[t] = (SHARE[t] || 0) + 1; n++; } }
    for (const t in SHARE) SHARE[t] /= Math.max(1, n); return SHARE; };

  // ---- the rows (the flight screen's own grammar: .fr / .frng / .pill / .fsel / .fnote) ---------
  let binds = [], live = [];
  const refresh = () => { for (const b of binds) { try { b(); } catch (e) {} } };
  const changed = () => { saveLook(); refresh(); };
  const row = (p, label, ...kids) => { const r = $('div', 'wr-r'); const l = $('label', null, label); l.title = label; r.appendChild(l); for (const k of kids) if (k) r.appendChild(k); p.appendChild(r); return r; };
  const note = (p, t, cls) => { const n = $('div', 'wr-note' + (cls ? ' ' + cls : ''), t); p.appendChild(n); return n; };
  const liveNote = (p, fn) => { const n = note(p, ''); const f = () => { try { n.textContent = fn(); } catch (e) { n.textContent = '-'; } }; f(); live.push(f); return n; };
  const range = (p, label, lo, hi, step, get, set, f, def) => {
    const inp = $('input', 'frng'); inp.type = 'range'; inp.min = lo; inp.max = hi; inp.step = step;
    // G2938 (the user, 12 Oct: "the density for fireweed does not go low enough. For all these, I need relaxed bounds and
    // manual number input"): THE READOUT IS THE FIELD, as the scenery inspector's (G3017, premises_host.js slider) - focus
    // shows the bare number, Enter or leaving commits it ONCE through the slider's own setter, Escape gives up. A typed
    // value may pass the slider's ends (the slider widens to it, fit below); only the physical bound holds it: a share
    // (a 0..1 slider) in 0..1, a slider from 0 at >= 0, one whose floor is above 0 (a cell, a spacing: a divisor) at a
    // tenth of that floor, an angle (-180..180, 0..359) wrapped; nothing snaps to the step (0.02 of fireweed is 0.02)
    const out = $('input', 'wr-o'); out.type = 'text'; out.setAttribute('inputmode', 'decimal'); out.title = 'type a value - Enter sets it, Escape gives up';
    const show = v => { out.value = f ? f(v) : fmt(v); };
    const ANG = (+lo === -180 && +hi === 180) || (+lo === 0 && (+hi === 359 || +hi === 360));
    const bound = n => { if (ANG) return ((n - +lo) % 360 + 360) % 360 + +lo;
      const fl = +lo > 0 ? +lo / 10 : +lo === 0 ? 0 : -Infinity, ce = (+lo >= 0 && +hi <= 1) ? 1 : Infinity;
      return +Math.max(fl, Math.min(ce, n)).toFixed(6); };
    // G2936 (the user: "the lightness is at 3, the sliders go to 2"): A SLIDER NEVER CAPS BELOW A VALUE IN USE - a typed
    // value, a saved look's, a payload's: the bounds widen to hold it (an <input type=range> clamps its value to max, so the
    // first touch wrote the cap back); and a setter that throws (G2935's SPL) no longer skips the show and the save
    const fit = v => { if (!isFinite(v)) return; if (v > +inp.max) inp.max = v; if (v < +inp.min) inp.min = v; };
    const put = v => { fit(v); try { set(v); } finally { show(v); changed(); } };
    inp.oninput = () => { const v = +inp.value; try { set(v); } finally { show(v); saveLook(); } };
    inp.onchange = () => refresh();
    let typing = false;
    out.onfocus = () => { typing = true; let g; try { g = +get(); } catch (e) { g = NaN; } out.value = isFinite(g) ? String(+g.toFixed(6)) : ''; if (out.select) out.select(); };
    out.onchange = () => { if (!typing) return; typing = false; const n = parseFloat(String(out.value).replace(',', '.'));
      if (isFinite(n)) { const q = bound(n); fit(q); inp.value = q; put(q); } else b(); };
    out.onblur = () => { if (typing) out.onchange(); b(); };
    out.onkeydown = ev => { if (ev.key === 'Enter') { out.onchange(); if (out.blur) out.blur(); } else if (ev.key === 'Escape') { typing = false; b(); if (out.blur) out.blur(); }
      if (ev.stopPropagation) ev.stopPropagation(); };   // (the rail's and the game's keys stay out of a typed number)
    const r = row(p, label, inp, out);
    if (def !== undefined) { r.firstChild.classList.add('wr-def'); r.firstChild.title = label + ' - double-click: back to ' + (f ? f(def) : def); r.firstChild.ondblclick = () => { inp.value = def; put(def); }; }
    const b = () => { let v; try { v = +get(); } catch (e) { v = NaN; } if (isFinite(v)) { inp.disabled = false; fit(v); inp.value = v; if (!typing) show(v); } else { inp.disabled = true; if (!typing) out.value = '-'; } };
    b(); binds.push(b); return r;
  };
  const select = (p, label, opts, get, set) => {
    const s = $('select', 'fsel wr-sel'); for (const o of opts) { const e = $('option', null, o[1]); e.value = o[0]; s.appendChild(e); }
    s.onchange = () => { set(s.value); changed(); };
    const b = () => { try { s.value = String(get()); } catch (e) {} }; b(); binds.push(b);
    return row(p, label, s);
  };
  const pills = (p, list, isOn, pick, cls) => {
    const w = $('div', 'fpills wr-pills' + (cls ? ' ' + cls : ''));
    const bs = list.map(o => { const b = $('button', 'pill', o.label); b.type = 'button'; if (o.title) b.title = o.title; b.onclick = () => { pick(o); changed(); }; w.appendChild(b); return [b, o]; });
    const f = () => { for (const [b, o] of bs) b.classList.toggle('on', !!isOn(o)); }; f(); binds.push(f);
    p.appendChild(w); return w;
  };
  const toggle = (p, label, get, set) => pills(row(p, label), [{ label: 'on', v: 1 }, { label: 'off', v: 0 }], o => (!!get()) === !!o.v, o => set(o.v));
  const colour = (p, label, get, set) => { const i = $('input', 'wr-col'); i.type = 'color'; const o = $('output', 'wr-o');
    i.oninput = () => { set(i.value); o.textContent = i.value; saveLook(); }; i.onchange = () => refresh();
    const b = () => { try { i.value = get(); o.textContent = i.value; } catch (e) {} }; b(); binds.push(b); return row(p, label, i, o); };
  const button = (p, label, fn, cls) => { const b = $('button', 'pill' + (cls ? ' ' + cls : ''), label); b.type = 'button'; b.onclick = () => { fn(b); }; p.appendChild(b); return b; };
  // A SECTION: a card with a head that folds; the state is remembered per title
  const sec = (p, title, open, sub) => {
    const c = $('div', 'wr-card'), h = $('div', 'wr-ch'), b = $('div', 'wr-cb');
    const t = $('span', 'wr-ct', title); h.appendChild(t); if (sub) h.appendChild($('span', 'wr-cs', sub));
    const shut = UI.folds[title] === undefined ? !open : UI.folds[title];
    if (shut) c.classList.add('shut');
    h.onclick = () => { const s = c.classList.toggle('shut'); UI.folds[title] = s; saveUI(); };
    c.appendChild(h); c.appendChild(b); p.appendChild(c); return b;
  };

  // ---- THE SECTIONS -----------------------------------------------------------------------------
  const ICON = {
    cover: 'M3 5.5 9 3l6 2.5L9 8Z|M3 9l6 2.5L15 9|M3 12.5 9 15l6-2.5',
    types: 'M3 3h5v5H3Z|M10 3h5v5h-5Z|M3 10h5v5H3Z|M10 10h5v5h-5Z',
    library: 'M3 4h12v10H3Z|M3 8h12|M7 4v10|M11 4v10',
    filter: 'M3 14c3-8 9-8 12 0|M5 14l2-6|M13 14l-2-6|M9 14V6',
    veg: 'M9 15.4V8.2|M9 8.2C9 5.6 7 4.2 5 4.6c.4 2.6 2 4 4 3.6Z|M9 10.4c0-2.6 2-4 4-3.6-.4 2.6-2 4-4 3.6Z|M3.6 15.4h10.8',
    cliffs: 'M2 15l4-9 3 4 2-3 5 8Z|M6 6l1 3',
    runway: 'M6 2.5h6l2 13H4Z|M9 4v2|M9 8v2|M9 12v2',
    groundfx: 'M2.5 14.5c1.2-2.4 3.4-2.4 4.6 0 1.2-2.4 3.4-2.4 4.6 0 .9-1.6 2.3-1.9 3.3-.9|M4.5 10a1 1 0 1 0 2 0 1 1 0 1 0-2 0|M8.2 6.4a1.3 1.3 0 1 0 2.6 0 1.3 1.3 0 1 0-2.6 0|M12.4 9.6a.9.9 0 1 0 1.8 0 .9.9 0 1 0-1.8 0',
    scenery: 'M9 16.2s-5-4.6-5-8.3a5 5 0 0 1 10 0c0 3.7-5 8.3-5 8.3Z|M9 9.7a1.9 1.9 0 1 0 0-3.8 1.9 1.9 0 0 0 0 3.8Z',
    file: 'M5 2.5h6l3 3v10H5Z|M11 2.5v3h3|M7.5 10.5 9.5 12.5 12 8.5',
  };
  const SECS = [
    { k: 'cover', label: 'coverage', title: 'The global map: the layers, the terrain types, the colour', build: buildCover },
    { k: 'types', label: 'types', title: 'One terrain type: its biome and its ground', build: buildTypes },
    { k: 'library', label: 'materials', title: 'The ground sets side by side, each set’s grade and recolour', build: buildLibrary },
    { k: 'filter', label: 'filtering', title: 'Tiling, blending, distance, texture filtering', build: buildFilter },
    { k: 'veg', label: 'vegetation', title: 'The fill’s rule, the cover ring, the trees’ colour', build: buildVeg },
    { k: 'cliffs', label: 'rock & cliffs', title: 'The island\u2019s own rock (its tiles, exposure, joints, green, roughness, fades), the photoscanned cliffs and the rocks at distance', build: buildCliffs },
    { k: 'runway', label: 'runways', title: 'The runways\u2019 and roads\u2019 look per surface type: the surface, the wear, the sides', build: buildRunway },
    { k: 'groundfx', label: 'ground fx', title: 'The dust and the mud: the clouds, how much each source throws, the sizes, each surface, the mud on the aeroplane', build: buildGroundFx },
    { k: 'scenery', label: 'air & map', title: 'The air while you work and the maps (the scenery editor and the test mode are the left rail\u2019s DEV)', build: buildScenery },
    { k: 'file', label: 'export', title: 'Export, import, the changes against the defaults, reset', build: buildFile },
  ];

  // ---- THE RUNWAYS (G1394) ----
  // every look knob of the pavement module (PAVEMENT.KNOBS' runway-look rows), per surface type, live over every strip,
  // road and apron in the page (a row repack: no rebuild). The premises carry their own (the editor's PAVEMENT section):
  // this is the world look's overlay over them, saved with the look and exported with it.
  function buildRunway(body) {
    const P = PVL();
    if (!P) { note(body, 'no pavement module on this page'); return; }
    note(body, 'per surface type: the surface\u2019s brightness and tint, its wear, and the sides\u2019 colour, width and blend into the island\u2019s ground. Live over every runway, road and apron; the declared width is the drawn width whatever the surface (the sides are added outside it).');
    const NM = { pv: 'paved', sf: 'gravel, dirt, sand, mud', gr: 'grass', sn: 'snow' };   // (WS-141: snow its own surface type)
    for (const g of Object.keys(P.LOOK_GROUPS)) {
      const S = sec(body, NM[g] || g, g === 'pv', P.LOOK_GROUPS[g].join(', '));
      for (const row of P.KNOBS) {
        if (row.length < 2 || P.LOOK_KEYS.indexOf(row[0]) < 0 || row[0].slice(0, 2) !== g) continue;
        const k = row[0];
        range(S, row[1], row[2], row[3], row[4], () => { const L = P.look(); return L[k] !== undefined ? L[k] : P.RECIPE[k]; }, v => P.look(null, { [k]: +v }), v => (+v).toFixed(2), P.RECIPE[k]);
      }
    }
    button(body, 'back to the premises\u2019 look', () => { P.look(null, null); saveLook(); open('runway', true); });
    ladderRows(body);
  }
  // THE WEATHER LADDER (SNOW-MUD, 15-16 Nov): the strips drawn "(weather)" - dirt, grass, sand - climb with the soil's water (the
  // last four days' rain, sun and wind): dirt to firm mud to soft mud, grass and sand dry to wet. Their thresholds, how much the
  // ruts and holes deepen or firm on each rung, how much darker and shinier the ground goes, and the water the weather panel's
  // 'the ground' override holds. Live (the wheels, the drawn strips and their dust), kept in the look, exported, reset here
  function ladderRows(body) {
    const X = GWX();
    if (!X) return;
    const S = sec(body, 'weather ladder', false, 'dirt / grass / sand (weather): the rungs, the ruts, the colour'), D = DEF.ladder || X.LADDER_DEF, Rg = X.LADDER_RANGE;
    const r = (label, k, step, f) => range(S, label, Rg[k][0], Rg[k][1], step, () => X.ladder()[k], v => ladderSet({ [k]: +v }), f || (v => (+v).toFixed(2)), D[k]);
    const pct = v => Math.round(+v * 100) + ' %', x = v => 'x' + (+v).toFixed(2);
    note(S, 'the rung: a dirt strip\u2019s mud (0 dry .. 1 soaked) and a grass or sand strip\u2019s water decide it');
    r('firm mud from (mud)', 'mudFirm', 0.01); r('soft mud from (mud)', 'mudSoft', 0.01);
    r('wet grass from (water)', 'grassWet', 0.01); r('wet sand from (water)', 'sandWet', 0.01);
    note(S, 'the ruts, holes and lumps on a bumpy strip, on each rung (1 = as the strip was made)');
    r('ruts: dry dirt', 'wearDirtDry', 0.01, x); r('ruts: firm mud', 'wearDirtFirm', 0.01, x); r('ruts: soft mud', 'wearDirtSoft', 0.01, x); r('ruts: wet sand', 'wearSandWet', 0.01, x);
    note(S, 'how much darker the ground goes soaked (the dust and mud it throws follow), and its wet shine');
    r('darker: dirt', 'darkDirt', 0.01, pct); r('darker: grass', 'darkGrass', 0.01, pct); r('darker: sand', 'darkSand', 0.01, pct);
    r('shine: dirt', 'filmDirt', 0.01); r('shine: grass', 'filmGrass', 0.01); r('shine: sand', 'filmSand', 0.01);
    note(S, 'the soil\u2019s water the weather panel\u2019s \u2018the ground\u2019 override holds');
    r('override: dry', 'forceDry', 0.01); r('override: firm mud', 'forceFirm', 0.01); r('override: soft mud', 'forceSoft', 0.01);
    liveNote(S, () => { const w = WLD(), R = w && w.soilNow ? w.soilNow() : null; if (!R) return 'no soil on this page';
      const nm = { 0: 'dry grass', 6: 'dry dirt', 7: 'dry sand', 11: 'firm mud', 12: 'soft mud', 13: 'wet grass', 14: 'wet sand' };
      return 'now: the soil\u2019s water ' + (R.wet * 100).toFixed(0) + ' %' + (w.groundForce ? ' (held: ' + w.groundForce + ')' : '') + ' - dirt (weather) is ' + nm[X.resolve(20, R)] + ', grass ' + nm[X.resolve(21, R)] + ', sand ' + nm[X.resolve(22, R)]; });
    button(S, 'back to the shipped ladder', () => { ladderSet(null); saveLook(); open('runway', true); });
  }

  // ---- COVERAGE ----
  function buildCover(body) {
    const g = G();
    if (!g || !g.on()) { note(body, 'No island under this world: the analytic ground has no layers or terrain types.'); return; }
    // THE VIEW: the composite, or one map alone (the bench's layer views)
    const V = sec(body, 'view', true, 'what the ground shows');
    const MODES = g.modes();
    pills(V, MODES.map((m, i) => ({ label: m, v: i })), o => g.get().mode === o.v, o => g.set({ mode: o.v }), 'wr-small');
    note(V, 'the composite, or one map alone on the ground itself - "terrain type" is the map everything else is organised by');
    // THE LAYERS, top first (the way Photoshop lists them): the ground sets over the stack
    const L = sec(body, 'layers', true, 'top first · eye · blend · opacity · solo');
    const list = $('div', 'wr-layers'); L.appendChild(list);
    const sp = SP();
    const soloOf = { class: 4, tint: 1, radar: 2, shade: 3, snow: 8 };
    const mkLayer = (o) => {
      const r = $('div', 'wr-layer');
      const eye = $('button', 'wr-eye'); eye.type = 'button'; eye.title = 'show / hide';
      eye.innerHTML = '<svg viewBox="0 0 18 18"><path d="M1.5 9s2.8-5 7.5-5 7.5 5 7.5 5-2.8 5-7.5 5S1.5 9 1.5 9Z"/><circle cx="9" cy="9" r="2.2"/></svg>';
      eye.onclick = () => { o.setOn(!o.on()); changed(); };
      const th = $('div', 'wr-lthumb'); if (o.thumb) th.appendChild(o.thumb); else th.classList.add('wr-lthumb-none');
      const mid = $('div', 'wr-lmid'); const nm = $('div', 'wr-lname', o.name); mid.appendChild(nm);
      if (o.sub) mid.appendChild($('div', 'wr-lsub', o.sub));
      const ctl = $('div', 'wr-lctl'); mid.appendChild(ctl);
      if (o.blend) { const s = $('select', 'fsel wr-sel'); g.blends().forEach((b, i) => { const e = $('option', null, b); e.value = i; s.appendChild(e); }); s.onchange = () => { o.blend(+s.value); changed(); }; ctl.appendChild(s); binds.push(() => { s.value = String(o.mode()); }); }
      if (o.op) { const i = $('input', 'frng'); i.type = 'range'; i.min = 0; i.max = 1; i.step = 0.01; const out = $('output', 'wr-o'); i.oninput = () => { o.op(+i.value); out.textContent = Math.round(+i.value * 100) + '%'; saveLook(); }; ctl.appendChild(i); ctl.appendChild(out);
        binds.push(() => { i.value = o.opv(); out.textContent = Math.round(o.opv() * 100) + '%'; }); }
      const solo = $('button', 'pill wr-solo', 'solo'); solo.type = 'button'; solo.title = 'show this map alone on the ground';
      if (o.solo === undefined) solo.style.visibility = 'hidden';
      solo.onclick = () => { g.set({ mode: g.get().mode === o.solo ? 0 : o.solo }); changed(); };
      r.appendChild(eye); r.appendChild(th); r.appendChild(mid); r.appendChild(solo);
      binds.push(() => { r.classList.toggle('off', !o.on()); solo.classList.toggle('on', o.solo !== undefined && g.get().mode === o.solo); });
      list.appendChild(r);
    };
    if (sp) mkLayer({ name: 'ground sets', sub: 'the detail and aerial sets by terrain type (the splat) - fades to the stack below with distance',
      thumb: (() => { const c = $('canvas'); c.width = c.height = 36; const first = (sp.code(2) || {}).tex; if (first && first[0]) setTimeout(() => drawSet(c, first[0], 0), 0); return c; })(),
      on: () => sp.on(), setOn: v => sp.set({ on: v ? 1 : 0 }) });
    const ST = g.stack();
    for (let i = ST.length - 1; i >= 0; i--) {
      const src = ST[i].src;
      const labels = { class: ['land cover', 'WorldCover classes, blurred and wobbled'], tint: ['imagery', 'Landsat true colour (the albedo)'], radar: ['radar relief', 'IFSAR, the relief’s light and dark'], shade: ['canopy shade', 'the canopy’s height, darkening the woods'], snow: ['snow', 'above the snowline, under 35°'] }[src] || [src, ''];
      mkLayer({ name: labels[0], sub: labels[1], thumb: layerThumb(src, 36), solo: soloOf[src],
        on: () => !!g.stack()[i].on, setOn: v => g.setLayer(i, { on: v ? 1 : 0 }),
        mode: () => g.stack()[i].mode, blend: v => g.setLayer(i, { mode: v }),
        opv: () => g.stack()[i].op, op: v => g.setLayer(i, { op: v }) });
    }
    note(L, 'the order is fixed (the shader composes it bottom up); the eye, the blend and the opacity are live and remembered. Solo paints that map alone on the ground.');
    // THE TERRAIN TYPES: the map, with its legend - a click on either opens the type
    const T = sec(body, 'terrain types', true, 'the map that organises the rest');
    mapWidget(T, 300);
    const lg = $('div', 'wr-legend'); T.appendChild(lg);
    const SH = shares();
    for (const c of EDITABLE) {
      const b = $('button', 'wr-leg'); b.type = 'button';
      const sw = $('span', 'wr-sw'); sw.style.background = css(TTC[c]); b.appendChild(sw);
      b.appendChild($('span', null, NAMES[c])); b.appendChild($('em', null, SH[c] ? (SH[c] * 100).toFixed(1) + '%' : (PARENT_OF[c] || c === BANK || c === SHORE || c === SUB ? 'derived' : '-')));
      b.onclick = () => { UI.code = c; open('types'); };
      lg.appendChild(b);
    }
    toggle(row(T, ''), 'show on the ground', () => g.get().mode === 9, v => g.set({ mode: v ? 9 : 0 }));
    // THE GLOBAL COLOUR
    const C = sec(body, 'global colour', true, 'the stack’s grade and the environment');
    const gs = k => v => g.set({ [k]: v });
    range(C, 'lightness', 0, 4, 0.02, () => g.get().light, gs('light'), null, DEF.ground ? DEF.ground.light : undefined);
    range(C, 'saturation', 0, 3, 0.02, () => g.get().sat, gs('sat'), null, DEF.ground ? DEF.ground.sat : undefined);
    if (WF().envAlbedo) range(C, 'env. albedo', 0, 3, 0.02, () => WF().envAlbedo(), v => WF().envAlbedo(v), null, DEF.env === null ? undefined : DEF.env);
    note(C, 'env. albedo: one gain over the ground (after the sets) and the vegetation; the aeroplane, the buildings and the sky keep theirs');
    if (sp) {
      const kn = k => () => sp.knobs()[k], ss = k => v => sp.set({ [k]: v });
      range(C, 'to imagery', 0, 1, 0.05, kn('albedoNorm'), ss('albedoNorm'), null, 1);
      range(C, 'tint under', 0, 1, 0.05, kn('macroNear'), ss('macroNear'), null, 0.45);
      range(C, 'light kept', 0, 1, 0.05, kn('macroLum'), ss('macroLum'), null, 0.6);
      range(C, 'macro strength', 0, 1, 0.05, kn('macroMix'), ss('macroMix'), null, 0.85);
      if (sp.knobs().vegLush !== undefined) range(C, 'green lushness', 0, 1, 0.02, kn('vegLush'), ss('vegLush'), null, (typeof GROUND_FIELDS !== 'undefined' && GROUND_FIELDS.RECIPE.knobs.vegLush !== undefined) ? GROUND_FIELDS.RECIPE.knobs.vegLush : undefined);
      note(C, 'to imagery: each set’s mean pulled onto the imagery’s colour where it stands (1 = the imagery is the level). Tint under: how much of the near ground’s colour is the imagery’s; light kept: how much of its light and dark. Macro strength: how far the imagery takes over in the distance.');
    }
    const Cs = sec(body, 'map edges and water', false);
    range(Cs, 'shore band', 0, 1, 0.05, () => g.get().shore, gs('shore'));
    range(Cs, 'class blur', 0, 200, 5, () => g.get().classBlur, gs('classBlur'), v => v + ' m');
    range(Cs, 'class wobble', 0, 60, 2, () => g.get().edgeWobble, gs('edgeWobble'), v => v + ' m');
    range(Cs, 'snowline', 300, 1200, 10, () => g.get().snow, v => { g.set({ snow: v }); TMAP.clear(); }, v => v + ' m');
    select(Cs, 'water', [['1', 'the map’s lakes'], ['0', 'off']], () => String(g.get().waterMap), v => g.set({ waterMap: +v }));
  }

  // the terrain-type map: the raster, the camera's mark, a hover readout, a click opens the type
  function mapWidget(p, N, sel) {
    const wrap = $('div', 'wr-map'); p.appendChild(wrap);
    const base = rasterCanvas(N, (k, i, j, I) => { const t = I.ttype ? I.ttype[k] : 0; const c = TTC[t] || [0, 0, 0]; if (sel !== undefined && t !== sel && !(PARENT_OF[sel] === t)) return [c[0] * 0.25 + 20, c[1] * 0.25 + 20, c[2] * 0.25 + 22]; return c; });
    if (!base) { note(p, 'no terrain-type raster'); return; }
    base.className = 'wr-mapc'; wrap.appendChild(base);
    const ov = $('canvas', 'wr-mapo'); ov.width = base.width; ov.height = base.height; wrap.appendChild(ov);
    const tip = $('div', 'wr-maptip'); wrap.appendChild(tip);
    const I = ISL(), gw = I.grid.w, gh = I.grid.h;
    const toCell = e => { const r = base.getBoundingClientRect(); const u = (e.clientX - r.left) / r.width, v = (e.clientY - r.top) / r.height; return [Math.floor(u * gw), Math.floor(v * gh)]; };
    wrap.onmousemove = e => { const [i, j] = toCell(e); if (i < 0 || j < 0 || i >= gw || j >= gh) { tip.textContent = ''; return; }
      const t = I.ttype[j * gw + i]; const x = I.grid.x0 + (i + 0.5) * I.grid.cell, z = I.grid.z0 + (j + 0.5) * I.grid.cell;
      tip.textContent = NAMES[t] + ' · ' + x.toFixed(0) + ', ' + z.toFixed(0); };
    wrap.onmouseleave = () => { tip.textContent = ''; };
    wrap.onclick = e => { const [i, j] = toCell(e); if (i < 0 || j < 0 || i >= gw || j >= gh) return; const t = I.ttype[j * gw + i]; if (t >= 2) { UI.code = t; open('types'); } };
    wrap.ondblclick = e => { const [i, j] = toCell(e); const x = I.grid.x0 + (i + 0.5) * I.grid.cell, z = I.grid.z0 + (j + 0.5) * I.grid.cell; flyTo(x, z); };
    wrap.title = 'click: open that terrain type · double-click: take the free camera there';
    const mark = () => { const cam = camNow(); const x = ov.getContext('2d'); x.clearRect(0, 0, ov.width, ov.height); if (!cam) return;
      const u = (cam.position.x - I.grid.x0) / (gw * I.grid.cell) * ov.width, v = (cam.position.z - I.grid.z0) / (gh * I.grid.cell) * ov.height;
      const d = new W.THREE.Vector3(); cam.getWorldDirection(d); x.strokeStyle = '#fff'; x.fillStyle = '#ff5a36'; x.lineWidth = 1.5;
      x.beginPath(); x.moveTo(u, v); x.lineTo(u + d.x * 14, v + d.z * 14); x.stroke(); x.beginPath(); x.arc(u, v, 3.5, 0, 7); x.fill(); x.stroke(); };
    mark(); live.push(mark);
  }
  const hAt = (x, z) => { const I = ISL(); if (I && I.terrainH) return I.terrainH(x, z); const w = W.FLIGHT_PROBE && W.FLIGHT_PROBE.world(); return w && w.terrainH ? w.terrainH(x, z) : 0; };
  const camNow = () => (WF() && WF().camera) || null;   // the world's camera (FLIGHT_PROBE.camera is the shed's)
  const flyTo = (x, z) => {
    const I = ISL(); if (!I) return;
    const S = W.SCENERY, D = W.DEV_CAM; if (!D) return;
    if (S && !S.on && S.enter) S.enter();
    setTimeout(() => { D.pos.set(x, hAt(x, z) + 80, z + 60); D.pitch = -0.6; D.yaw = Math.PI; }, S && !S.on ? 800 : 0);
  };

  // ---- TYPES ----
  function buildTypes(body) {
    const B = BIO(), sp = SP();
    if (!B && !sp) { note(body, 'No island under this world: no terrain types.'); return; }
    // the chips
    const chips = $('div', 'wr-chips'); body.appendChild(chips);
    for (const c of EDITABLE) {
      const b = $('button', 'wr-chip' + (UI.code === c ? ' on' : '')); b.type = 'button';
      const sw = $('span', 'wr-sw'); sw.style.background = css(TTC[c]); b.appendChild(sw); b.appendChild($('span', null, NAMES[c]));
      b.onclick = () => { UI.code = c; saveUI(); open('types', true); };
      chips.appendChild(b);
    }
    const code = UI.code;
    const hd = $('div', 'wr-thead'); body.appendChild(hd);
    const big = $('span', 'wr-sw wr-swbig'); big.style.background = css(TTC[code]); hd.appendChild(big);
    const hx = $('div'); hd.appendChild(hx);
    hx.appendChild($('div', 'wr-tname', NAMES[code]));
    const SH = shares();
    hx.appendChild($('div', 'wr-tsub', code === BANK ? 'derived from every type by the water: the steep faces of the lake banks and the coast' : code === SHORE ? 'derived from every type by a lake: the gentle land within the shore band - its biome here (a premises biome polygon paints or erases it); the ground stays the type below it' : code === SUB ? 'derived from heath and scrub above a height ramp: their biome there, thinned on the high summits and the ridge tops; the ground stays the type below it · biome ' + ((B && B.mixAt(code)) || 'none') : PARENT_OF[code] ? 'derived from ' + NAMES[PARENT_OF[code]] + ' in the shader and the planters' : ((SH[code] ? (SH[code] * 100).toFixed(1) + '% of the land' : 'not on this map') + ' · biome ' + ((B && B.mixAt(code)) || 'none'))));
    const pk = button(hd, 'under the eye', () => { const cam = camNow(); const t = TF(); if (!cam || !t || !t.at) return; const a = t.at(cam.position.x, cam.position.z); if (a && a.code >= 2) { UI.code = a.code; open('types', true); } });
    pk.title = 'the terrain type under the camera (or alt+click the ground)';
    if (DERIVED[code] && sp) {
      // WORLD-RAIL-VEG: the planters read the splat's live knobs now (BIOMES.ground), so a move here replants (TREE_FILL.knobs({}))
      const D = DERIVED[code], K = sec(body, 'the split', true, D.what), RD = (typeof GROUND_FIELDS !== 'undefined') ? GROUND_FIELDS.RECIPE.knobs : {};
      const tf = TF(), put = k => v => { sp.set({ [k]: v }); if (tf && tf.knobs) tf.knobs({}); };
      range(K, 'from', 0, D.max, 0.5, () => sp.knobs()[D.lo], put(D.lo), v => v + D.unit, RD[D.lo]);
      range(K, 'full at', 0, D.max, 0.5, () => sp.knobs()[D.hi], put(D.hi), v => v + D.unit, RD[D.hi]);
      note(K, 'the ground blends across the split; the trees and the cover ring draw per point on the same curve (each move replants)');
    }
    if (code === SUB) subPanel(body);
    if (code === BANK && sp) bankPanel(body, sp);
    // where it is
    const Mp = sec(body, 'where it is', false);
    mapWidget(Mp, 300, code);
    // the tabs
    const tabs = $('div', 'wr-tabs'); body.appendChild(tabs);
    for (const [k, l] of (code === BANK ? [['ground', 'ground']] : (code === SHORE || code === SUB) ? [['biome', 'biome']] : [['biome', 'biome'], ['ground', 'ground']])) { const b = $('button', 'wr-tab' + (UI.tab === k || code === BANK || code === SHORE || code === SUB ? ' on' : ''), l); b.type = 'button'; b.onclick = () => { UI.tab = k; saveUI(); open('types', true); }; tabs.appendChild(b); }
    if ((UI.tab === 'ground' && code !== SHORE && code !== SUB) || code === BANK) groundTab(body, code); else biomeTab(body, code);
  }
  // A ROW OF THE BIOMES' KNOBS (WORLD-RAIL-VEG): the value standing (the editor's over the shipped), set through TREE_FILL.knobs (one
  // replant); double-click: the shipped value (28c_biomes KNOBS)
  const bk = (p, label, k, lo, hi, st, f) => { const t = TF(), B = BIO(); if (!t || !t.knobs || !B) return;
    range(p, label, lo, hi, st, () => B.knobs()[k], v => t.knobs({ [k]: v }), f, BKN()[k]); };
  const bkDial = (p, label, k, url) => { const t = TF(), B = BIO(); if (!t || !t.knobs || !B) return;
    toggle(p, label, () => B[k] !== false, v => t.knobs({ [k]: !!v }));
    if (urlHas(url)) note(p, 'the address bar sets this one (?' + url + '=): a saved look does not override it', 'wr-warn'); };
  // THE SUBALPINE'S OWN ROWS (MOUNTAIN-VEG 15 Nov; the user 16 Nov: every new world setting in the world editor): where heath and scrub
  // take the subalpine biome (a height ramp, its edge broken by a noise), and where it thins (the high summits, the ridge tops)
  function subPanel(body) {
    const B = BIO(); if (!B || !TF() || !TF().knobs) return;
    const R = sec(body, 'where it grows', true, 'heath and scrub above a height');
    bkDial(R, 'the subalpine', 'subOn', 'subalpine');
    const m = v => v.toFixed(0) + ' m';
    bk(R, 'from', 'subH0', 0, 1500, 5, m); bk(R, 'full at', 'subH1', 0, 1500, 5, m); bk(R, 'ragged edge', 'subJit', 0, 200, 1, v => '±' + v.toFixed(0) + ' m');
    note(R, 'heath and scrub take the subalpine biome from the first height and fully by the second; the ragged edge swings that height by a 140 m noise, so the line wanders up and down the slopes. Off: heath and scrub keep their own biomes everywhere.');
    const T = sec(body, 'where it thins', true, 'the high summits, the ridge tops');
    bk(T, 'summits from', 'subTop0', 0, 2000, 5, m); bk(T, 'summits at', 'subTop1', 0, 2000, 5, m);
    bk(T, 'summits keep', 'subTopKeep', 0, 1, 0.01, v => Math.round(v * 100) + ' %');
    bk(T, 'ridge: over its surroundings', 'subRidgeDh', 0, 60, 0.5, v => v.toFixed(1) + ' m');
    bk(T, 'ridge keeps', 'subRidgeKeep', 0, 1, 0.01, v => Math.round(v * 100) + ' %');
    note(T, 'between the two summit heights the biome’s trees and cover thin to the share kept; a point standing that far over the mean of four points 110 m round it is a ridge top and keeps the ridge’s share. What it plants is the biome below (the subalpine mix).');
  }
  // THE BANK'S OWN ROWS (SHORES-2 G1958, the user: "these textures should be accessible through the world editor"): where the
  // bank's rock comes (the reach, the slope it takes over between), how it blends (the ramp's softness, the noise that breaks
  // its edge and that noise's size) and the wet band at the water's edge - the splat's knobs, saved with its state (the
  // browser's copy and the world look's export, like every other ground setting); its sets are the ground tab's below
  function bankPanel(body, sp) {
    const kn = k => () => sp.knobs()[k], ss = k => v => sp.set({ [k]: v });
    const D = (typeof GROUND_FIELDS !== 'undefined') ? GROUND_FIELDS.RECIPE.knobs : {};
    const K = sec(body, 'where the bank is', true, 'steep faces by the water');
    range(K, 'reach', 0, 80, 1, kn('bankReach'), ss('bankReach'), v => v ? v + ' m' : 'off', D.bankReach);
    range(K, 'rock from', 0, 70, 0.5, kn('bankLo'), ss('bankLo'), v => v + '\u00b0', D.bankLo);
    range(K, 'full at', 0, 80, 0.5, kn('bankHi'), ss('bankHi'), v => v + '\u00b0', D.bankHi);
    range(K, 'over the crest', 0, 12, 0.5, kn('bankLip'), ss('bankLip'), v => v ? v + ' m' : 'off', D.bankLip);
    note(K, 'reach: how far from a lake\u2019s line or the coast a face can be bank (0 = off: the faces keep their type\u2019s ground). The rock comes in from the first slope and is full by the second. Over the crest: how far the rock spills over the top of the sea’s step, ragged.');
    const Bl = sec(body, 'the blend', true, 'how the rock meets the cover');
    range(Bl, 'softness', 0, 20, 0.5, kn('bankSoft'), ss('bankSoft'), v => '\u00b1' + v + '\u00b0', D.bankSoft);
    range(Bl, 'ragged edge', 0, 30, 0.5, kn('bankJit'), ss('bankJit'), v => v ? '\u00b1' + (v / 2).toFixed(1) + '\u00b0' : 'off', D.bankJit);
    range(Bl, 'edge cell', 1, 20, 0.5, kn('bankCell'), ss('bankCell'), v => v + ' m', D.bankCell);
    note(Bl, 'softness widens the slope ramp each side; the ragged edge swings it by a noise of that cell size, so the rock thins into the grass over metres along a broken line. Inside the ramp the taller texel wins (the height blend, FILTERING).');
    const Wt = sec(body, 'the wet band', true, 'the water\u2019s edge');
    range(Wt, 'lakes', 0, 8, 0.1, kn('bankWet'), ss('bankWet'), v => v ? v + ' m' : 'off', D.bankWet);
    range(Wt, 'the sea', 0, 3, 0.05, kn('bankWetSea'), ss('bankWetSea'), v => v ? v + ' m up' : 'off', D.bankWetSea);
    note(Wt, 'the ground darkened and glossed as wet: over a lake, the first metres from its line; by the sea, up to that height over the water - both edges broken by the same noise.');
  }

  function biomeTab(body, code) {
    const B = BIO(), t = TF();
    if (!B || !t) { note(body, 'No biomes in this build.'); return; }
    if (code === 9 || code === 10) note(body, (code === 9 ? 'Snow' : 'Built ground') + ' plants nothing by default; pick a biome to change that.');
    const mixNames = Object.keys(B.mixes).filter(m => m[0] !== '@');   // (a premises polygon's own mix is the record's)
    const users = m => EDITABLE.filter(c => B.map[c] === m).map(c => NAMES[c]);
    const S = sec(body, 'the biome', true, 'the mix this type plants');
    select(S, 'biome', [['', '- none -']].concat(mixNames.map(m => [m, m + (users(m).length ? '  (' + users(m).join(', ') + ')' : '')])), () => B.map[code] || '', v => { t.setBiome(code, v || null); open('types', true); });
    const mix = B.mixAt(code);
    const act = $('div', 'wr-acts'); S.appendChild(act);
    button(act, mix ? 'own copy for ' + NAMES[code] : 'new biome', () => {
      let n = (mix ? mix : 'biome') + '_' + NAMES[code].replace(/\s+/g, '_'), k = 2; while (B.mixes[n]) n = n.replace(/_\d+$/, '') + '_' + k++;
      B.mixes[n] = mix ? clone(B.mixOf(mix)) : { species: {}, forest: { count: 0, radius: 220, under: 0, rocks: 0 } };
      t.setBiome(code, n); changed(); open('types', true);
    }).title = 'a copy of the biome that only this type uses (the others keep theirs)';
    if (!mix) { note(S, 'nothing is planted on ' + NAMES[code] + '.'); return; }
    const u = users(mix); if (u.length > 1) note(S, 'shared: ' + u.join(', ') + ' plant this biome - an edit here changes them all ("own copy" splits it off).', 'wr-warn');
    const M = () => B.mixOf(mix), F = () => (M().forest || (M().forest = {}));
    const fs = k => v => t.setMix(mix, ['forest', k], v);
    const St = sec(body, 'the stand', true, 'how much grows');
    // G2936 (the user, 12 Oct: the muskeg's "3000 · 197/ha" while almost nothing grows, and no way to add trees): WHAT
    // STANDS, beside the count. The fill plants at most one tree a grid point (TREE_FILL.get(): the density setting's
    // grid); a mix's share of the points is min(1, its trees/m2 x the point's area x biomeGain), so past that count
    // (full) the slider changes nothing; the grid drops 10 % and the clumps leave their bare share. The figure is the
    // stand where the canopy map is full or a canopy floor stands it (below 6 m of canopy the map thins it further).
    // Max 6000: the payload's own counts (5000) sit inside it, so a touch never clamps them.
    const stand = () => { const ng = (t.get && t.get()) || 128, spc = 1024 / ng, gain = ((t.island && t.island()) || {}).biomeGain || 3.5;
      const kind = Math.min(1, B.density(mix) * spc * spc * gain), r = F().radius || 220;
      return { ha: kind / (spc * spc) * 0.9 * (1 - Math.min(0.95, F().clump || 0)) * 1e4, full: kind >= 1, at: Math.ceil(Math.PI * r * r / (spc * spc * gain) / 10) * 10 }; };
    range(St, 'trees', 0, 6000, 10, () => F().count || 0, fs('count'), v => { const P = stand();
      return v + ' · ' + (B.density(mix) * 10000).toFixed(0) + '/ha · stands ~' + P.ha.toFixed(0) + '/ha' + (P.full ? ' (full from ' + P.at + ')' : ''); });
    range(St, 'clumps: bare', 0, 0.9, 0.05, () => F().clump || 0, fs('clump'), v => v ? (v * 100).toFixed(0) + ' % of the ground bare' : 'off (an even stand)');
    range(St, 'clump size', 8, 80, 1, () => F().clumpM || 30, fs('clumpM'), v => v + ' m');
    range(St, 'canopy floor', 0, 20, 0.5, () => F().canopyFloor || 0, fs('canopyFloor'), v => v ? v + ' m' + (v >= 6 ? ' (the full stand everywhere)' : '') : 'off (the canopy map rules)');
    // the clumps' own edge and density (the user 16 Nov: the muskeg "higher density when there are trees, and therefore subject to the forest border as well")
    range(St, 'clump edge', 0, 0.4, 0.01, () => F().clumpEdge || 0, fs('clumpEdge'), v => v ? 'fades over ' + v.toFixed(2) + ' (noise)' : 'off (a cut-out island)');
    range(St, 'clump edge: trees', 0, 1, 0.05, () => (F().clumpEdgeDens === undefined ? 0.8 : F().clumpEdgeDens), fs('clumpEdgeDens'), v => (v * 100).toFixed(0) + ' % at the line');
    range(St, 'second tree in a clump', 0, 1, 0.05, () => F().extra || 0, fs('extra'), v => v ? (v * 100).toFixed(0) + ' % of the points' : 'off');
    range(St, 'shrubs', 0, 100, 0.5, () => F().under || 0, fs('under'), v => v + ' /1000 m²');
    range(St, 'stones', 0, 1000, 1, () => F().rocks || 0, fs('rocks'), v => v + ' /1000 m²');
    range(St, 'debris', 0, 1000, 1, () => F().debris || 0, fs('debris'), v => v + ' /1000 m²');
    range(St, 'blotch', 0, 1, 0.05, () => F().blotch || 0, fs('blotch'));
    range(St, 'blotch size', 4, 60, 1, () => F().blotchM || 18, fs('blotchM'), v => v + ' m');
    range(St, 'size spread', 0, 1, 0.01, () => F().coverSpread || 0, fs('coverSpread'));
    note(St, 'trees: the stand’s count in its 220 m disc (x the biome gain in VEGETATION) and what stands of it: at most one tree a grid point of the density setting - past "full" only a higher density adds trees; clumps: the share of the ground left bare between the tree islands, and their size; canopy floor: the stand’s height where the canopy map says less - the map stops thinning it there (6 m and over: the full stand wherever this biome is), and the trees take that height; shrubs, stones, debris: the cover ring’s, near the eye; blotch: clearings and thickets on a noise of that size');
    // the five categories
    const P = PACK();
    for (const C of CATS) {
      const inMix = Object.keys(M().species || {}).filter(sp => C.kinds.includes(kindOf(sp)));
      const Cb = sec(body, C.label, true, inMix.length + ' species');
      const grid = $('div', 'wr-species'); Cb.appendChild(grid);
      for (const sp of inMix) speciesCard(grid, mix, sp);
      const avail = P ? P.collections.filter(c => C.kinds.includes(c.kind || 'tree') && !(M().species || {})[c.name]) : [];
      if (avail.length) {
        const s = $('select', 'fsel wr-sel wr-add'); const o0 = $('option', null, '+ add from the catalogue…'); o0.value = ''; s.appendChild(o0);
        for (const c of avail) { const o = $('option', null, pretty(c.name) + ' (' + c.kind + ')'); o.value = c.name; s.appendChild(o); }
        s.onchange = () => { if (!s.value) return; const name = s.value, kd = kindOf(name);
          const row0 = { proportion: 1 }; if (kd === 'cover') Object.assign(row0, { density: 0.5 }); if (kd === 'rock') Object.assign(row0, { size: 4 }); if (kd === 'debris') Object.assign(row0, { tilt: 1, bury: 0.2, tint: 0.3 });
          // G2936 (the user: "adding a new species from the biome tab does not generate a new section"): setMix threw out of
          // its catalogue re-read (G2935's SPL, master since G906) before the tab re-rendered - the card now comes whatever it does
          M().species = M().species || {}; M().species[name] = row0; try { t.setMix(mix, ['species', name, 'proportion'], 1); } finally { changed(); open('types', true); } };
        Cb.appendChild(s);
      }
    }
  }
  // ONE SPECIES: its picture, its numbers (the planters' own keys, by kind), its removal
  const SPK = {
    tree: [['proportion', 0, 20, 0.05, 1], ['dead', 0, 1, 0.01, 0]],
    dead: [['proportion', 0, 20, 0.05, 1]],
    shrub: [['proportion', 0, 20, 0.05, 1], ['size', 0, 8, 0.05, 1]],
    cover: [['proportion', 0, 20, 0.05, 1], ['density', 0, 20, 0.01, 0, ' /m²'], ['size', 0, 8, 0.05, 1], ['patch', 0, 60, 0.5, 0, ' m'], ['patchShare', 0, 1, 0.01, 0.25]],
    rock: [['proportion', 0, 20, 0.05, 1], ['size', 0, 80, 0.1, 1], ['bury', 0, 0.8, 0.02, 0], ['tilt', 0, 1, 0.05, 0], ['tint', 0, 1, 0.05, 0], ['cluster', 0, 1, 1, 0], ['shore', 0, 1, 1, 0]],
    debris: [['proportion', 0, 20, 0.05, 1], ['size', 0, 6, 0.001, 1], ['tilt', 0, 1, 0.05, 0], ['bury', 0, 0.8, 0.02, 0], ['cluster', 0, 1, 1, 0], ['hollow', 0, 1, 0.05, 0], ['tint', 0, 1, 0.05, 0], ['dim', 0, 3, 0.02, 1]],
  };
  const SPK_NOTE = { patchShare: 'patch share', proportion: 'share' };
  function speciesCard(grid, mix, sp) {
    const B = BIO(), t = TF(), kd = kindOf(sp);
    const card = $('div', 'wr-spc'); grid.appendChild(card);
    const top = $('div', 'wr-spt'); card.appendChild(top);
    const cv = $('canvas', 'wr-spimg'); cv.width = cv.height = 72; top.appendChild(cv); thumbOf(sp, cv);
    const nm = $('div', 'wr-spn'); nm.appendChild($('b', null, pretty(sp))); nm.appendChild($('span', 'wr-kind', kd)); top.appendChild(nm);
    const P = PACK(), col = P && P.collections.find(c => c.name === sp);
    if (col && col.credit && col.credit.author) nm.appendChild($('div', 'wr-cred', col.credit.author.replace(/\s*\(.*\)$/, '')));
    const x = $('button', 'wr-x', '×'); x.type = 'button'; x.title = 'remove from this biome';
    x.onclick = () => { delete B.mixOf(mix).species[sp]; const F = B.mixOf(mix).forest || {}; try { t.setMix(mix, ['forest', 'count'], F.count || 0); } finally { changed(); open('types', true); } };
    top.appendChild(x);
    const body = $('div', 'wr-spb'); card.appendChild(body);
    const rowOf = () => B.mixOf(mix).species[sp] || {};
    for (const [k, lo, hi, st, d, unit] of (SPK[kd] || SPK.tree))
      range(body, SPK_NOTE[k] || k, lo, hi, st, () => (rowOf()[k] === undefined ? d : rowOf()[k]), v => t.setMix(mix, ['species', sp, k], v), v => (st >= 1 ? v.toFixed(0) : fmt(v, st < 0.01 ? 3 : 2)) + (unit || ''), d);
    if (kd === 'tree' || kd === 'dead') {
      if (t.speciesSize) range(body, 'size', 0.1, 5, 0.05, () => t.speciesSize(sp), v => t.speciesSize(sp, v), v => 'x' + v.toFixed(2), 1);
      const L = W.TREE_LEAF, c = L && L.collections && L.collections().find(q => q.name === sp);
      if (c) {
        range(body, 'hue', -0.5, 0.5, 0.005, () => c.tint.hue || 0, v => L.tintOf(sp, { hue: v }), v => v.toFixed(3), 0);
        range(body, 'saturation', 0, 3, 0.02, () => (c.tint.sat === undefined ? 1 : c.tint.sat), v => L.tintOf(sp, { sat: v }), null, 1);
        range(body, 'lightness', 0, 4, 0.02, () => (c.tint.light === undefined ? 1 : c.tint.light), v => L.tintOf(sp, { light: v }), null, 1);
        range(body, 'bark', 0, 4, 0.02, () => (c.tint.bark === undefined ? 1 : c.tint.bark), v => L.tintOf(sp, { bark: v }), null, 1);
      }
      note(body, 'a tree’s height is the canopy map’s x the size gain (VEGETATION); size and colour here are the species’, in every biome');
    } else if (kd === 'cover' && col && col.maps && shapedNames().includes(sp)) {
      // WORLD-RAIL-VEG: A SHAPED CARD'S ROWS (the alpine shrubs, MOUNTAIN-VEG): its cut, its size, the shape's bend and lean, and for the
      // carpet its tilt and its upright cards - the species' own, in every biome; each move re-builds its cards (COVER ring reshape)
      const D = (DEF.shrubCards && DEF.shrubCards[sp]) || {};
      for (const [k, label, lo, hi, st, unit] of SHAPE_KEYS) {
        if ((k === 'tilt' || k === 'upright') && (col.place || {}).shape !== 'carpet') continue;
        range(body, label, lo, hi, st, () => { const q = shapeNow(sp); return q ? q[k] : NaN; }, v => shapeSet(sp, { [k]: v }), v => (st >= 1 ? v.toFixed(0) : v.toFixed(2)) + (unit || ''), D[k]);
      }
      note(body, 'the picture on the shrub bench’s shapes: the cut is the alpha under which a texel is dropped (lower: fuller, more painted); the size its height; bend and lean curve and splay the cards; a carpet’s tilt lays its cards toward the ground and its upright cards stand between them');
    } else if (kd === 'shrub' || (kd === 'cover' && !(col && col.maps))) {
      // GRASS-DENSE G2566: the grass field's length here (GRASS-STUDY §4.4): the tuft's median top, its spread, the density by this
      // biome (1 = the meadow's) - the row's own, else the field's table for the mix
      const CRm = W.COVER_RING, FT = CRm && CRm.FIELD_TYPES && CRm.FIELD_SPECIES && CRm.FIELD_SPECIES.includes(sp) ? (CRm.FIELD_TYPES[mix] || CRm.FIELD_TYPES.grassland) : null;
      if (FT) for (const [k, label, lo, hi, st, f] of [['h', 'field: length', 0, 2, 0.01, v => v.toFixed(2) + ' m'], ['sigma', 'field: spread', 0, 0.6, 0.01, null], ['dens', 'field: density x', 0, 6, 0.05, null],
          ['fieldPatch', 'field: patch size', 0, 40, 0.5, v => v ? v.toFixed(1) + ' m' : 'off (no patches)'], ['fieldShare', 'field: grass share', 0, 1, 0.01, v => (v * 100).toFixed(0) + ' % of the ground']])
        range(body, label, lo, hi, st, () => (rowOf()[k] === undefined ? (FT[k] === undefined ? (k === 'fieldShare' ? 1 : 0) : FT[k]) : rowOf()[k]), v => t.setMix(mix, ['species', sp, k], v), f, FT[k] === undefined ? (k === 'fieldShare' ? 1 : 0) : FT[k]);
      // G1385: a bush's and a grass's own colour (the flowers are their pictures: no tint); the kind's master is in VEGETATION
      const L = W.TREE_LEAF, c = L && L.collections && L.collections().find(q => q.name === sp);
      if (c) {
        range(body, 'hue', -0.5, 0.5, 0.005, () => c.tint.hue || 0, v => L.tintOf(sp, { hue: v }), v => v.toFixed(3), 0);
        range(body, 'saturation', 0, 3, 0.02, () => (c.tint.sat === undefined ? 1 : c.tint.sat), v => L.tintOf(sp, { sat: v }), null, 1);
        range(body, 'lightness', 0, 4, 0.02, () => (c.tint.light === undefined ? 1 : c.tint.light), v => L.tintOf(sp, { light: v }), null, 1);
      }
    }
  }

  function groundTab(body, code) {
    const sp = SP();
    if (!sp) { note(body, 'The ground sets are off in this build (?splat=0, or no library).'); return; }
    const C = () => sp.code(code) || { tex: [null, null, null], scale: [1, 1, 1], far: [null, null, null], farScale: [0, 0, 0], mix: [30, 3, 0, 0], vary: [0, 0, 20] };
    const setArr = (key, j, v) => { const c = C(); const a = (c[key] || [null, null, null]).slice(); a[j] = v; sp.setCode(code, { [key]: a }); };
    const LIB = sp.library(), metres = k => { const l = LIB.find(x => x.key === k); return l ? l.metres : 1; };
    const kn = sp.knobs();
    note(body, 'the method: up to three DETAIL sets near the eye, mixed by a cloud mask and blended by their heights; between ' + kn.detailFrom + ' and ' + kn.detailTo + ' m they give way to up to three AERIAL sets (photographed from above, larger repeats); from ' + kn.macroFrom + ' m the imagery’s stack takes over (full by ' + kn.macroTo + ' m). An empty aerial slot keeps the detail set.');
    const slots = (title, key, skey, far) => {
      const S = sec(body, title, true, far ? kn.detailFrom + '-' + kn.detailTo + ' m and beyond' : 'near the eye');
      const g = $('div', 'wr-slots'); S.appendChild(g);
      ['A', 'B', 'C'].forEach((L, j) => {
        const cell = $('div', 'wr-slot'); g.appendChild(cell);
        const cv = $('canvas', 'wr-slotimg'); cv.width = cv.height = 96; cell.appendChild(cv);
        const k = (C()[key] || [])[j];
        const eff = k || (far ? C().tex[j] : null);
        if (eff) drawSet(cv, eff, 0); else { const x = cv.getContext('2d'); x.fillStyle = 'rgba(255,255,255,.04)'; x.fillRect(0, 0, 96, 96); }
        if (!k && far && eff) cell.classList.add('wr-inh');
        cell.appendChild($('div', 'wr-slotl', L + (L === 'A' ? ' (base)' : ''))) ;
        const s = $('select', 'fsel wr-sel'); const o0 = $('option', null, far ? '= the detail set' : '- none -'); o0.value = ''; s.appendChild(o0);
        for (const l of LIB) { const o = $('option', null, l.key + ' · ' + l.metres + ' m'); o.value = l.key; s.appendChild(o); }
        s.value = k || ''; s.onchange = () => { setArr(key, j, s.value || null); if (s.value) setArr(skey, j, metres(s.value)); changed(); open('types', true); };
        cell.appendChild(s);
        if (k) {
          const inp = $('input', 'frng'); inp.type = 'range'; inp.min = 0.5; inp.max = 120; inp.step = 0.5; inp.value = (C()[skey] || [1, 1, 1])[j] || metres(k);
          const out = $('output', 'wr-o', inp.value + ' m'); inp.oninput = () => { setArr(skey, j, +inp.value); out.textContent = inp.value + ' m'; saveLook(); };
          const rr = $('div', 'wr-slotr'); rr.appendChild(inp); rr.appendChild(out); cell.appendChild(rr);
          const ed = $('button', 'pill wr-small', 'recolour'); ed.type = 'button'; ed.onclick = () => { UI.lib = k; saveUI(); open('library'); }; cell.appendChild(ed);
        }
      });
    };
    slots('detail sets', 'tex', 'scale', false);
    slots('aerial sets', 'far', 'farScale', true);
    const M = sec(body, 'the mask', true, 'how the sets share the ground');
    range(M, 'cell', 2, 200, 1, () => C().mix[0], v => setArr('mix', 0, v), v => v + ' m');
    range(M, 'sharpness', 0.1, 6, 0.1, () => C().mix[1], v => setArr('mix', 1, v));
    range(M, 'A ← → B', -1, 1, 0.05, () => C().mix[2], v => setArr('mix', 2, v));
    range(M, 'C share', -1, 1, 0.05, () => C().mix[3], v => setArr('mix', 3, v));
    note(M, 'the cell is the mask’s blob size; a negative A↔B favours A. The height blend (FILTERING) decides the edge inside a blob: the taller texel wins.');
    const V = sec(body, 'variation', true, 'the colour swing over the ground');
    range(V, 'hue swing', 0, 90, 1, () => (C().vary || [0, 0, 20])[0], v => setArr('vary', 0, v), v => v + '°');
    range(V, 'value swing', 0, 1, 0.01, () => (C().vary || [0, 0, 20])[1], v => setArr('vary', 1, v));
    range(V, 'swing cell', 2, 120, 1, () => (C().vary || [0, 0, 20])[2], v => setArr('vary', 2, v), v => v + ' m');
    select(V, 'orient', [['', 'as is'], ['sea', 'face the sea (the beach)']], () => C().orient || '', v => sp.setCode(code, { orient: v || undefined }));
    // the sets this type draws, each one's recolour inline
    const used = [...new Set([].concat(C().tex, C().far || []).filter(Boolean))];
    if (used.length) {
      const R = sec(body, 'recolour the sets', false, 'shared with every type that uses them');
      for (const k of used) { const f = sec(R, k, false, (metres(k)) + ' m repeat'); setEditor(f, k); }
    }
  }

  // ---- MATERIALS ----
  function buildLibrary(body) {
    const sp = SP();
    if (!sp) { note(body, 'The ground sets are off in this build.'); return; }
    const LIB = sp.library();
    const usedBy = k => EDITABLE.filter(c => { const r = sp.code(c); return r && (r.tex.includes(k) || (r.far || []).includes(k)); });
    const V = sec(body, 'the library', true, LIB.length + ' sets');
    pills(V, [{ label: 'each at its repeat', v: 0 }, { label: '4 m', v: 4 }, { label: '16 m', v: 16 }, { label: '64 m', v: 64 }, { label: '200 m', v: 200 }],
      o => (UI.cmp ? UI.cmpM : 0) === o.v, o => { UI.cmp = o.v > 0; UI.cmpM = o.v || UI.cmpM; saveUI(); open('library', true); }, 'wr-small');
    note(V, UI.cmp ? 'every set drawn over the same ' + UI.cmpM + ' m of ground - its true grain against the others' : 'each tile is one repeat of its set');
    const grid = $('div', 'wr-lib' + (UI.wide ? ' wide' : '')); V.appendChild(grid);
    for (const l of LIB) {
      const c = $('div', 'wr-libc' + (UI.lib === l.key ? ' on' : '')); grid.appendChild(c);
      const cv = $('canvas'); cv.width = cv.height = 112; c.appendChild(cv); drawSet(cv, l.key, UI.cmp ? UI.cmpM : 0);
      const u = usedBy(l.key);
      c.appendChild($('div', 'wr-libn', l.key)); c.appendChild($('div', 'wr-libm', l.metres + ' m · ' + (u.length ? u.map(x => NAMES[x]).join(', ') : 'unused')));
      c.onclick = () => { UI.lib = UI.lib === l.key ? null : l.key; saveUI(); open('library', true); };
    }
    if (UI.lib) { const E = sec(body, UI.lib, true, 'grade and recolour'); setEditor(E, UI.lib); }
    else note(body, 'pick a set to grade and recolour it');
  }
  // ONE SET'S GRADE AND RECOLOUR: the preview (the shader's own grade, on the CPU), the eyedropper
  // picks the hue to select, the selection shown in magenta here and on the ground
  let maskKey = null;
  function setEditor(p, key) {
    const sp = SP();
    const wrap = $('div', 'wr-sedit'); p.appendChild(wrap);
    const pv = $('div', 'wr-prev'); wrap.appendChild(pv);
    const cv = $('canvas', 'wr-pimg'); cv.width = cv.height = 220; pv.appendChild(cv);
    const bar = $('canvas', 'wr-hbar'); bar.width = 220; bar.height = 14; pv.appendChild(bar);
    const pcap = $('div', 'wr-note', 'click the picture: select that colour’s hue'); pv.appendChild(pcap);
    let showSel = false, raw = false;
    const repaint = () => { dropGraded(key); if (raw) { srcOf(key, d => { const x = cv.getContext('2d'); const c = document.createElement('canvas'); c.width = c.height = d.w; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(d.px), d.w, d.w), 0, 0); x.drawImage(c, 0, 0, cv.width, cv.height); }); }
      else drawSet(cv, key, 0, showSel); paintBar(); };
    const paintBar = () => { const x = bar.getContext('2d'), gd = sp.grade(key); for (let i = 0; i < bar.width; i++) { const h = i / bar.width * 360; x.fillStyle = `hsl(${h},70%,45%)`; x.fillRect(i, 0, 1, bar.height); }
      if (gd.selWidth > 0) { const toX = h => ((h % 360) + 360) % 360 / 360 * bar.width, c = hueToHsl(gd.selHue), w = gd.selWidth / 360 * bar.width;
        x.strokeStyle = '#fff'; x.lineWidth = 2; x.strokeRect(toX(c) - w, 1, 2 * w, bar.height - 2); x.strokeRect(toX(c) - w + bar.width, 1, 2 * w, bar.height - 2); x.strokeRect(toX(c) - w - bar.width, 1, 2 * w, bar.height - 2); } };
    // the shader's hue (0 red, 120 green, -120 blue, about the grey axis) against the HSL wheel's: the same order, near enough to draw the band
    const hueToHsl = h => h;
    const set = o => { sp.setGrade(key, o); repaint(); saveLook(); };
    cv.onclick = e => { const r = cv.getBoundingClientRect(); const u = (e.clientX - r.left) / r.width, v = (e.clientY - r.top) / r.height;
      srcOf(key, d => { const i = Math.floor(u * d.w), j = Math.floor(v * d.w), k = (j * d.w + i) * 4, F = gradeFn(key);
        const c = F.pre(LUT[d.px[k]], LUT[d.px[k + 1]], LUT[d.px[k + 2]]); let h = hueOf(c[0], c[1], c[2]) * 180 / Math.PI; if (h < 0) h += 360;
        const gd = sp.grade(key); set({ selHue: Math.round(h), selWidth: gd.selWidth > 0 ? gd.selWidth : 30 }); refresh(); }); };
    const ctl = $('div', 'wr-sctl'); wrap.appendChild(ctl);
    pills(ctl, [{ label: 'as graded', v: 0 }, { label: 'selection', v: 1 }, { label: 'as shipped', v: 2 }], o => (raw ? 2 : showSel ? 1 : 0) === o.v,
      o => { raw = o.v === 2; showSel = o.v === 1; repaint(); }, 'wr-small');
    const g = () => sp.grade(key);
    const S1 = $('div', 'wr-sub'); ctl.appendChild(S1); S1.appendChild($('div', 'wr-subh', 'the whole set'));
    colour(S1, 'gain', () => g().gain, v => set({ gain: v }));
    range(S1, 'saturation', 0, 3, 0.02, () => g().sat, v => set({ sat: v }), null, 1);
    range(S1, 'hue turn', -180, 180, 1, () => g().hue, v => set({ hue: v }), v => v + '°', 0);
    range(S1, 'contrast', 0, 3, 0.02, () => g().contrast, v => set({ contrast: v }), null, 1);
    range(S1, 'gloss', 0, 1, 0.05, () => g().gloss, v => set({ gloss: v }), null, 1);
    range(S1, 'dark \u2192 grass', 0, 1, 0.02, () => g().grass || 0, v => set({ grass: v }), null, 0);
    const S2 = $('div', 'wr-sub'); ctl.appendChild(S2); S2.appendChild($('div', 'wr-subh', 'one colour of it'));
    range(S2, 'pick hue', 0, 359, 1, () => ((g().selHue % 360) + 360) % 360, v => set({ selHue: v }), v => v + '°');
    range(S2, 'band', 0, 120, 1, () => g().selWidth, v => set({ selWidth: v }), v => v ? '±' + v + '°' : 'off', 0);
    range(S2, 'softness', 0, 1, 0.05, () => g().selSoft, v => set({ selSoft: v }), null, 0.5);
    range(S2, 'shift hue', -180, 180, 1, () => g().selShift, v => set({ selShift: v }), v => v + '°', 0);
    range(S2, 'saturation', 0, 4, 0.02, () => g().selSat, v => set({ selSat: v }), null, 1);
    range(S2, 'lightness', 0, 4, 0.02, () => g().selLight, v => set({ selLight: v }), null, 1);
    const mrow = row(S2, 'on the ground');
    pills(mrow, [{ label: 'magenta', v: 1 }, { label: 'off', v: 0 }], o => (maskKey === key) === !!o.v, o => { maskKey = o.v ? key : null; sp.showMask(maskKey); });
    note(S2, 'select the grass in a grass-and-rock set (pick its green, widen the band) and turn only it; the rock keeps its colour. Grey texels are never selected.');
    const acts = $('div', 'wr-acts'); ctl.appendChild(acts);
    button(acts, 'reset this set', () => { const R = (typeof GROUND_FIELDS !== 'undefined' && GROUND_FIELDS.RECIPE.grade[key]) || {};
      sp.setGrade(key, Object.assign({ gain: '#ffffff', sat: 1, gloss: 1, grass: 0, hue: 0, contrast: 1, selHue: 0, selWidth: 0, selShift: 0, selSat: 1, selLight: 1, selSoft: 0.5 }, R)); repaint(); changed(); });
    repaint();
  }

  // ---- FILTERING ----
  function buildFilter(body) {
    const sp = SP();
    if (!sp) { note(body, 'The ground sets are off in this build.'); return; }
    const kn = k => () => sp.knobs()[k], ss = k => v => sp.set({ [k]: v }), D = Object.assign({}, (typeof GROUND_FIELDS !== 'undefined' ? GROUND_FIELDS.RECIPE.knobs : {}), sp.filterDefaults());
    const F = sec(body, 'texture filtering', true, 'the noise and the shimmer');
    range(F, 'mip bias', -1, 3, 0.1, kn('lodBias'), ss('lodBias'), v => (v > 0 ? '+' : '') + v.toFixed(1), D.lodBias);
    pills(row(F, 'anisotropy'), [1, 2, 4, 8, 16].map(v => ({ label: v + 'x', v })), o => (sp.knobs().aniso | 0) === o.v, o => sp.set({ aniso: o.v }));
    note(F, 'mip bias: + blurs the sets (a coarser mip everywhere), - sharpens and shimmers. Anisotropy keeps them sharp at grazing angles; lower it for a softer far field (a re-upload: a short hitch).');
    range(F, 'detail contrast', 0, 1.5, 0.02, kn('conNear'), ss('conNear'), null, D.conNear);
    range(F, '... far', 0, 1.5, 0.02, kn('conFar'), ss('conFar'), null, D.conFar);
    range(F, '... from', 0, 1000, 10, kn('conFrom'), ss('conFrom'), v => v + ' m', D.conFrom);
    range(F, '... far by', 10, 3000, 10, kn('conTo'), ss('conTo'), v => v + ' m', D.conTo);
    note(F, 'the grain of the sets about their own mean: 1 as shipped, under 1 calmer. The far value is where a texel is under a pixel - its grain can only fizz there.');
    range(F, 'relief', 0, 3, 0.05, kn('nrmK'), ss('nrmK'), null, D.nrmK);
    range(F, 'relief fades', 0, 2000, 25, kn('nrmFadeFrom'), ss('nrmFadeFrom'), v => v + ' m', D.nrmFadeFrom);
    range(F, 'relief gone by', 0, 4000, 25, kn('nrmFadeTo'), ss('nrmFadeTo'), v => v ? v + ' m' : 'never', D.nrmFadeTo);
    range(F, 'specular AA', 0, 1.5, 0.05, kn('specAA'), ss('specAA'), v => v ? v.toFixed(2) : 'off', D.specAA);
    range(F, 'sheen', 0, 1, 0.05, kn('sheen'), ss('sheen'), null, D.sheen);
    note(F, 'the frame-to-frame sparkle is the sets’ relief and gloss under the sun at sub-pixel size: the relief fades out with distance, the specular AA roughens a glossy set by the pixel’s footprint, sheen 0 is matte everywhere. Nothing here is recomputed per frame: the noise fields are fixed in the world.');
    const T = sec(body, 'anti-tiling', true, 'the repeats broken up');
    toggle(T, 'hex tiling', () => sp.knobs().hexOn, v => sp.set({ hexOn: v }));
    range(T, 'hex cells', 0.5, 6, 0.5, kn('hexN'), ss('hexN'), v => v + ' /tile', D.hexN);
    range(T, 'hex rotation', 0, 180, 5, kn('hexRot'), ss('hexRot'), v => v + '°', D.hexRot);
    range(T, 'hex seam', 0.02, 1, 0.02, kn('hDepth'), ss('hDepth'), null, D.hDepth);
    range(T, 'triplanar', 0, 16, 1, kn('triK'), ss('triK'), v => v ? 'k ' + v : 'off', D.triK);
    note(T, 'every repeat is cut into hex cells, each turned at random and blended by height at the seams (hex seam: the height window; small = crisp stones, large = soft cross-fades). Triplanar keeps a steep slope from smearing.');
    const B = sec(body, 'between terrain types', false);
    range(B, 'blend radius', 0.5, 3, 0.1, kn('splatBlend'), ss('splatBlend'), v => v + ' cells', D.splatBlend);
    range(B, 'edge wobble', 0, 40, 1, kn('splatWobble'), ss('splatWobble'), v => v + ' m', D.splatWobble);
    range(B, 'seam depth', 0.02, 1, 0.02, kn('seamDepth'), ss('seamDepth'), null, D.seamDepth);
    const Ds = sec(body, 'distance', false, 'detail → aerial → imagery');
    range(Ds, 'detail fades', 0, 2000, 25, kn('detailFrom'), ss('detailFrom'), v => v + ' m', D.detailFrom);
    range(Ds, 'detail gone by', 50, 4000, 25, kn('detailTo'), ss('detailTo'), v => v + ' m', D.detailTo);
    range(Ds, 'imagery from', 0, 10000, 100, kn('macroFrom'), ss('macroFrom'), v => v + ' m', D.macroFrom);
    range(Ds, 'imagery full by', 100, 30000, 100, kn('macroTo'), ss('macroTo'), v => v + ' m', D.macroTo);
    liveNote(Ds, () => { const gf = W.GFX && W.GFX.S ? W.GFX.S.ground : null; return 'the GRAPHICS menu’s "ground blend" (' + (gf || '?') + ') may pull the detail fade in and cut the sets per type - "full" leaves these numbers alone'; });
    const Mi = sec(body, 'micro', false, 'pools, the water’s edge, the beach');
    range(Mi, 'pool wet', 0, 0.8, 0.01, kn('pudCover'), ss('pudCover'), null, D.pudCover);
    range(Mi, 'pool edge', 0.002, 0.05, 0.001, kn('pudEdge'), ss('pudEdge'), v => v.toFixed(3), D.pudEdge);
    range(Mi, 'pool scale', 0.5, 8, 0.5, kn('pudSlope'), ss('pudSlope'), v => 'x' + v, D.pudSlope);
    if (sp.knobs().pudFlat !== undefined) {
      range(Mi, 'pool flat', 0, 15, 0.5, kn('pudFlat'), ss('pudFlat'), v => v + '\u00b0', D.pudFlat);
      range(Mi, 'pool shore far', 0, 20, 0.5, kn('pudFar'), ss('pudFar'), null, D.pudFar);
      range(Mi, 'pool open water', 0, 1, 0.01, kn('pudRim'), ss('pudRim'), null, D.pudRim);
      range(Mi, 'pool margin wet', 0, 1, 0.01, kn('pudWet'), ss('pudWet'), null, D.pudWet);
      note(Mi, 'pool flat: water only where the ground is under this slope; shore far widens the pools\u2019 shore with distance so it survives a pixel; open water: where the open water starts in the pool; margin wet: how dark the wet margin goes (1 dry)');
    }
    range(Mi, 'lake edge', 0.2, 8, 0.2, kn('lakeEdge'), ss('lakeEdge'), v => v + ' m', D.lakeEdge);
    range(Mi, 'beach angle', -180, 180, 5, kn('beachRot'), ss('beachRot'), v => v + '°', D.beachRot);
  }

  // ---- VEGETATION ----
  function buildVeg(body) {
    const t = TF();
    if (!t) { note(body, 'No vegetation handle yet.'); return; }
    if (t.onIsland && t.onIsland()) {
      const I = sec(body, 'the rule', true, 'the map says where and how tall');
      const isl = k => v => t.setIsland({ [k]: v }), D = DEF.island || {};
      range(I, 'cover from', 0, 30, 0.5, () => t.island().from, isl('from'), v => v + ' m', D.from);
      range(I, 'full cover', 1, 60, 1, () => t.island().full, isl('full'), v => v + ' m', D.full);
      range(I, 'size gain', 0, 5, 0.05, () => t.island().gain, isl('gain'), null, D.gain);
      range(I, 'size min', 0, 2, 0.05, () => t.island().min, isl('min'), null, D.min);
      range(I, 'size max', 0, 8, 0.1, () => t.island().max, isl('max'), null, D.max);
      range(I, 'biome gain', 0, 20, 0.1, () => t.island().biomeGain, isl('biomeGain'), null, D.biomeGain);
      range(I, 'biome wobble', 0, 30, 1, () => t.island().biomeWobble, isl('biomeWobble'), v => v + ' m', D.biomeWobble);
      note(I, 'the terrain type says the kind of stand, the canopy map how much of it stands and how tall (canopy x size gain over the model’s height), NDVI its vigour; biome gain scales every biome’s tree count; wobble reads the type a little off the point, so a biome’s edge is not the map’s cell edge');
    }
    const Fd = sec(body, 'the fill', false, 'the far forest');
    range(Fd, 'grid', 16, 400, 8, () => t.get(), v => t.set(v), v => v + ' (' + (1024 / v).toFixed(1) + ' m)');
    if (t.thin) { range(Fd, 'thin from', 500, 8000, 100, () => t.thin()[0], v => t.thin(v, t.thin()[1]), v => v + ' m'); range(Fd, 'thin to', 1000, 9000, 100, () => t.thin()[1], v => t.thin(t.thin()[0], v), v => v + ' m'); }
    const r = RING();
    if (r) {
      const R = sec(body, 'the cover ring', true, 'grass, flowers, bushes, stones, debris near the eye'), cs = k => v => r.set({ [k]: v }), D = DEF.ring || {};
      range(R, 'reach', 60, 400, 10, () => r.get().reach, cs('reach'), v => v + ' m', D.reach);
      range(R, 'full to', 10, 200, 5, () => r.get().near, cs('near'), v => v + ' m', D.near);
      range(R, 'taper', 0, 1, 0.05, () => r.get().taper, cs('taper'), null, D.taper);
      range(R, 'density', 0, 6, 0.01, () => r.get().density, cs('density'), null, D.density);
      range(R, 'shrubs', 0, 6, 0.05, () => r.get().shrubs, cs('shrubs'), null, D.shrubs);
      range(R, 'stones', 0, 6, 0.05, () => r.get().rocks, cs('rocks'), null, D.rocks);
      range(R, 'AGL full', 10, 200, 5, () => r.get().aglFull, cs('aglFull'), v => v + ' m', D.aglFull);
      range(R, 'AGL off', 30, 400, 5, () => r.get().aglOff, cs('aglOff'), v => v + ' m', D.aglOff);
      liveNote(R, () => { const st = r.stat(); return st ? 'under the eye: ' + (st.mixAt || 'no biome') + ' · ' + st.live + ' cells, ' + st.instances + ' instances · ' + st.lastMs.toFixed(1) + ' ms last build' : ''; });
    }
    // THE FOREST EDGE (FOREST-EDGE 16 Nov, the user: "a ramp of tree sizes on the surroundings, then bushes"; WORLD-RAIL-VEG: every
    // number of it here): the size ramp inside the edge, the band of bushes and weeds outside it, the distance field's cells
    const B0 = BIO();
    if (B0 && B0.edgeField && t.knobs) {
      const E = sec(body, 'the forest edge', true, 'trees fading out from the wood, then bushes and weeds');
      bkDial(E, 'the edge', 'edgeOn', 'forestedge');
      const m = v => v.toFixed(0) + ' m', x = v => 'x' + v.toFixed(2), pc = v => (v * 100).toFixed(0) + ' %';
      bk(E, 'trees reach out to', 'edgeReach', 0, 60, 0.5, m); bk(E, 'reach wanders', 'edgeReachVar', 0, 1, 0.05, v => '±' + (v * 100).toFixed(0) + ' %');
      bk(E, 'wander size', 'edgeReachM', 10, 300, 5, m);
      bk(E, 'trees at the line', 'edgeTreeDens', 0, 1, 0.01, pc); bk(E, 'fall-off', 'edgeFall', 0.3, 4, 0.1, v => '^' + v.toFixed(1));
      bk(E, 'gaps', 'edgeClump', 0, 0.9, 0.05, v => pc(v) + ' bare'); bk(E, 'gap size', 'edgeClumpM', 4, 60, 1, m);
      bk(E, 'size at the line', 'edgeSizeIn', 0.1, 1.2, 0.01, x); bk(E, 'size at the reach', 'edgeSizeOut', 0.05, 1, 0.01, x);
      note(E, 'outside a forest the wood’s own trees (its mix, read 10 m inside) stand out to the reach, which wanders by that share over a noise of that size: the share of points planted falls from "trees at the line" to none at the reach (by the fall-off), with gaps between clumps, and a tree is that size of the wood’s canopy at the line, down to a sapling at the reach. Off: the forest stops at its drawn line, as before.');
      const Ei = sec(body, 'inside the edge', false, 'the old ramp (off)');
      bk(Ei, 'ramp inside', 'edgeIn', 0, 1, 1, v => v ? 'on' : 'off');
      bk(Ei, 'young trees to', 'edgeYoung', 0, 40, 0.5, m); bk(Ei, 'full size at', 'edgeFull', 1, 80, 0.5, m);
      bk(Ei, 'size at the edge', 'edgeMin', 0.3, 1, 0.01, x); bk(Ei, 'size at "young to"', 'edgeMid', 0.3, 1, 0.01, x);
      bk(Ei, 'handed back by', 'edgeOut', 5, 200, 1, m); bk(Ei, 'size there', 'edgeOutK', 0.3, 1.2, 0.01, x);
      note(Ei, 'the first version, off since the user’s read of it (it filled and grew the first 60 m inside): a tree inside takes the wood’s own canopy (the tallest of 16 points 30 to 45 m round it) times this ramp.');
      const Bd = sec(body, 'the edge’s band', true, 'bushes, then weeds, past the trees');
      bk(Bd, 'bushes from', 'edgeShrubIn', 0, 1, 0.05, v => pc(v) + ' of the reach'); bk(Bd, 'bushes to (past the reach)', 'edgeShrubOut', 0, 20, 0.5, m);
      bk(Bd, 'weeds to (past the reach)', 'edgeWeedOut', 0, 30, 0.5, m);
      bk(Bd, 'bushes', 'edgeShrubDens', 0, 2, 0.01, v => v.toFixed(2) + ' /m²'); bk(Bd, 'weeds', 'edgeWeedDens', 0, 2, 0.01, v => v.toFixed(2) + ' /m²');
      note(Bd, 'the cover ring’s, near the eye: bushes (the blueberry and Elliottia cards, raspberry, sapling; none in the subalpine) from that share of the reach to past it, weeds (fireweed, foam flower) from there on. The taller weedy grass in the same band is the grass field’s (below).');
      const Fe = sec(body, 'the edge’s distance field', false, 'how the edge is measured');
      bk(Fe, 'cell', 'edgeCell', 2, 24, 1, m); bk(Fe, 'tile', 'edgeTile', 64, 512, 16, m); bk(Fe, 'margin', 'edgeMargin', 12, 120, 6, m);
      note(Fe, 'the distance to the edge is measured on cells of this size, a tile at a time, seeing an edge up to the margin past the tile’s side (further out a point counts as deep in the wood). A finer cell follows the edge closer and costs more to build; each move here re-measures.');
    }
    // THE ROCKS' OWN RING (MOUNTAIN-VEG 17 Nov; the user: "rock should be visible for a little while ... yours maybe don't have to go
    // that far, but have to go a bit further"; and their texture: "the approach of coloring them with the same texture as the ground")
    const rk = RKS();
    if (rk) {
      const Gr = sec(body, 'the rocks’ own ring', false, 'the bigger rocks, further out'), D = DEF.rockLayer || {}, rs = k => v => rkSet({ [k]: v });
      toggle(Gr, 'the rocks’ ring (off: every rock in the cover ring, to its reach)', () => rk.get().on, v => rkSet({ on: !!v }));
      toggle(Gr, 'the rock ring’s skin (off: the scans’ own pictures)', () => !!rk.get().rockSkin, v => rkSet({ rockSkin: v ? 1 : 0 }));
      range(Gr, 'a rock this tall or more', 0, 2, 0.05, () => rk.get().rockSplit, rs('rockSplit'), v => v.toFixed(2) + ' m', D.rockSplit);
      range(Gr, 'full to', 20, 400, 5, () => rk.get().near, rs('near'), v => v + ' m', D.near);
      range(Gr, 'gone at', 100, 900, 10, () => rk.get().reach, rs('reach'), v => v + ' m', D.reach);
      range(Gr, 'taper', 0, 2, 0.05, () => rk.get().taper, rs('taper'), null, D.taper);
      range(Gr, 'AGL full', 20, 600, 10, () => rk.get().aglFull, rs('aglFull'), v => v + ' m', D.aglFull);
      range(Gr, 'AGL off', 50, 1000, 10, () => rk.get().aglOff, rs('aglOff'), v => v + ' m', D.aglOff);
      note(Gr, 'the rock rows’ rocks at least this tall (the model’s height x its scale) are planted by a ring of their own, out to “gone at” and seen up to “AGL off” over the ground; the cover ring keeps the smaller ones near the eye. The same rocks in the same places either way. The skin: the rock ring’s boulder look (the ground’s rock photograph, moss on top), tuned with that ring; off, the scanned rocks’ own pictures.');
    }
    // THE GRASS FIELD (GRASS-DENSE G2566; the user: "the parameters touched will be implemented in the editor, so I can further
    // tune things myself"): every number the field plants and fades by, and the law the premises answer by beside the runways.
    // Double-click a label: back to the shipped value. The length per ground type is on the biome's grass card (TYPES > biome)
    const fl = FLD();
    if (fl) {
      const Gf = sec(body, 'the grass field', true, 'the grass: dense, short, the ground’s colour'), fs = k => v => fl.set({ [k]: v }), D = DEF.grass || {};
      toggle(Gf, 'the field (off: today’s patches)', () => fl.get().on, v => { const t = TF(); if (t && t.field) t.field(!!v); });
      range(Gf, 'tufts / m² (meadow)', 0, 1000, 0.5, () => fl.get().tufts, fs('tufts'), v => v + ' (' + (v * 3).toFixed(0) + ' cards)', D.tufts);
      range(Gf, 'full to', 2, 60, 1, () => fl.get().near, fs('near'), v => v + ' m', D.near);
      range(Gf, 'gone at', 20, 250, 5, () => fl.get().reach, fs('reach'), v => v + ' m', D.reach);
      range(Gf, 'taper', 0, 2, 0.05, () => fl.get().taper, fs('taper'), null, D.taper);
      range(Gf, 'size fade', 0, 1, 0.05, () => fl.get().sizeFade, fs('sizeFade'), null, D.sizeFade);
      range(Gf, 'size fade: reference', 0.05, 1, 0.01, () => fl.get().hRef, fs('hRef'), v => v.toFixed(2) + ' m', D.hRef);
      range(Gf, 'size fade: tall reach x', 1, 2, 0.05, () => fl.get().sizeMax, fs('sizeMax'), v => 'x' + v.toFixed(2), D.sizeMax);
      // G2571 (the user: "a gradient from dark at the bottom ... That will greatly help anchor the grass"): black at the root to white
      range(Gf, 'root darkening', 0, 1, 0.01, () => fl.get().root, fs('root'), v => Math.round(v * 100) + ' %', D.root);
      range(Gf, 'root darkening: height', 0.05, 1, 0.01, () => fl.get().rootH, fs('rootH'), v => Math.round(v * 100) + ' % of the tuft', D.rootH);
      // G2572 (the user: "the lakes seem to clear the grass within a few metres"): the ground's height over a lake's water a tuft needs
      range(Gf, 'by a lake: ground over the water', 0, 0.5, 0.01, () => fl.get().lakeMargin, v => { fl.set({ lakeMargin: v }); replantGrass(); }, v => v.toFixed(2) + ' m', D.lakeMargin);
      range(Gf, 'AGL full', 5, 200, 1, () => fl.get().aglFull, fs('aglFull'), v => v + ' m', D.aglFull);
      range(Gf, 'AGL off', 10, 400, 5, () => fl.get().aglOff, fs('aglOff'), v => v + ' m', D.aglOff);
      range(Gf, 'height x', 0, 6, 0.05, () => fl.get().hK, fs('hK'), null, D.hK);
      range(Gf, 'height spread x', 0, 6, 0.05, () => fl.get().sigmaK, fs('sigmaK'), null, D.sigmaK);
      range(Gf, 'clumps: cell', 1, 12, 0.5, () => fl.get().clumpM, fs('clumpM'), v => v + ' m', D.clumpM);
      range(Gf, 'clumps: amount', 0, 0.8, 0.02, () => fl.get().clumpAmp, fs('clumpAmp'), null, D.clumpAmp);
      range(Gf, 'bare patches', 0, 1, 0.05, () => fl.get().blotch, fs('blotch'), null, D.blotch);
      // (17 Nov, the user: the dead grass "almost black. It's not believable"): a tuft coloured by dark ground is lifted to this floor
      range(Gf, 'darkest tuft', 0, 0.2, 0.005, () => fl.get().minAlb || 0, fs('minAlb'), v => v ? v.toFixed(3) + ' (linear)' : 'off', D.minAlb);
      range(Gf, 'cards a tuft', 1, 8, 1, () => fl.get().cards, fs('cards'), null, D.cards);
      range(Gf, 'tuft shapes (draws)', 1, 6, 1, () => fl.get().variants, fs('variants'), null, D.variants);
      range(Gf, 'block (cells a side)', 1, 6, 1, () => fl.get().block, fs('block'), v => v + ' (' + v * 16 + ' m)', D.block);
      toggle(Gf, 'colour: the ground as drawn', () => fl.get().colour, v => fl.set({ colour: v ? 1 : 0 }));
      range(Gf, 'colour: level to the ground', 0, 4, 0.01, () => fl.get().match, fs('match'), v => 'x' + v.toFixed(2), D.match);
      range(Gf, 'colour: tuft to tuft', 0, 1, 0.01, () => fl.get().vary, fs('vary'), v => '±' + Math.round(v * 100) + ' %', D.vary);
      range(Gf, 'shortest grass (every mown height)', 0, 1, 0.01, () => fl.get().minH, fs('minH'), v => (v > 0 ? v.toFixed(2) + ' m' : 'no floor'), D.minH);
      range(Gf, 'cut grass: length', 0, 1, 0.01, () => fl.get().cutH, fs('cutH'), v => v.toFixed(2) + ' m', D.cutH);
      range(Gf, 'cut beside bush strips: length', 0, 1, 0.01, () => fl.get().tallH, fs('tallH'), v => v.toFixed(2) + ' m', D.tallH);
      range(Gf, 'cut beside bush strips: variety', 0, 1, 0.01, () => fl.get().tallSigma, fs('tallSigma'), v => v.toFixed(2), D.tallSigma);
      range(Gf, 'cut grass: spread', 0, 0.5, 0.01, () => fl.get().cutSigma, fs('cutSigma'), null, D.cutSigma);
      range(Gf, 'cut grass: density x', 0, 6, 0.05, () => fl.get().cutDens, fs('cutDens'), null, D.cutDens);
      range(Gf, 'grass runway: length', 0, 1, 0.01, () => fl.get().stripH, fs('stripH'), v => v.toFixed(2) + ' m', D.stripH);
      range(Gf, 'grass runway: density x', 0, 6, 0.05, () => fl.get().stripDens, fs('stripDens'), null, D.stripDens);
      // GRASS-ON-GREEN (15-16 Nov; the user: "everything green should get some grass", "grass covers more of the transition"): each
      // replants the field (cover_ring PLANT)
      toggle(Gf, 'grass on green ground', () => fl.get().green, v => fl.set({ green: v ? 1 : 0 }));
      range(Gf, 'green ground: density floor', 0, 2, 0.05, () => fl.get().greenDens, fs('greenDens'), null, D.greenDens);
      range(Gf, 'green ground: from green/red', 0.6, 2, 0.01, () => fl.get().greenLo, fs('greenLo'), v => v.toFixed(2), D.greenLo);
      range(Gf, 'green ground: full over', 0.02, 1, 0.01, () => fl.get().greenSpan, fs('greenSpan'), v => '+' + v.toFixed(2), D.greenSpan);
      range(Gf, 'feather across class edges', 0, 1, 0.05, () => fl.get().feather, fs('feather'), v => Math.round(v * 100) + ' %', D.feather);
      range(Gf, 'by the texture drawn (rocks+grass ...)', 0, 2, 0.05, () => fl.get().texGrass, fs('texGrass'), null, D.texGrass);
      range(Gf, 'mown grass: density floor', 0, 2, 0.05, () => fl.get().cutFloor, fs('cutFloor'), null, D.cutFloor);
      // FOREST-EDGE (16 Nov, with MOUNTAIN-VEG): the weeds band 6-3 m outside a forest's edge (BIOMES knobs edgeWeedOut / edgeShrubOut)
      range(Gf, 'forest edge weeds', 0, 1, 0.05, () => fl.get().weeds, fs('weeds'), v => Math.round(v * 100) + ' %', D.weeds);
      range(Gf, 'forest edge weeds: height x', 1, 3, 0.05, () => fl.get().weedsH, fs('weedsH'), v => 'x' + v.toFixed(2), D.weedsH);
      range(Gf, 'forest edge weeds: density x', 1, 3, 0.05, () => fl.get().weedsD, fs('weedsD'), v => 'x' + v.toFixed(2), D.weedsD);
      // GRASS-CARDS (16 Nov; the user: "all mown grass needs to be addressed through grass cards"): the mown ground's own ring
      const lw = LWN();
      if (lw) {
        const Lw = sec(Gf, 'mown grass: the cards', true, 'the bench’s grass cards (grass_plates) on every mown band, apron, verge and grass runway'), ls = k => v => lw.set({ [k]: v }), DL = DEF.lawn || {};
        toggle(Lw, 'mown grass as cards (off: the field’s short tufts)', () => lw.get().on, v => { const t = TF(); if (t && t.lawnOn) t.lawnOn(!!v); });
        range(Lw, 'cards / m² (fully mown)', 0, 600, 5, () => lw.get().dens, ls('dens'), v => v + ' cards', DL.dens);
        range(Lw, 'mown length', 0.02, 0.4, 0.005, () => lw.get().cutH, ls('cutH'), v => Math.round(v * 100) + ' cm', DL.cutH);
        range(Lw, 'mown length: spread', 0, 0.6, 0.01, () => lw.get().cutSigma, ls('cutSigma'), null, DL.cutSigma);
        range(Lw, 'beside bush strips: length', 0.02, 0.6, 0.005, () => lw.get().tallH, ls('tallH'), v => Math.round(v * 100) + ' cm', DL.tallH);
        range(Lw, 'beside bush strips: spread', 0, 0.6, 0.01, () => lw.get().tallSigma, ls('tallSigma'), null, DL.tallSigma);
        range(Lw, 'grass runway: length', 0.02, 0.3, 0.005, () => lw.get().stripH, ls('stripH'), v => Math.round(v * 100) + ' cm', DL.stripH);
        range(Lw, 'grass runway: spread', 0, 0.6, 0.01, () => lw.get().stripSigma, ls('stripSigma'), null, DL.stripSigma);
        toggle(Lw, 'leaning cards too', () => lw.get().lean, v => lw.set({ lean: v ? 1 : 0 }));
        // (17 Nov: 40 cm cards read as dark blocks in the tall band beside bush strips - off, that band is the field's validated tufts)
        toggle(Lw, 'cards in the tall band beside bush strips', () => lw.get().tallCards, v => { lw.set({ tallCards: v ? 1 : 0 }); replantGrass(); });
        range(Lw, 'full to', 1, 40, 1, () => lw.get().near, ls('near'), v => v + ' m', DL.near);
        range(Lw, 'gone at', 5, 120, 1, () => lw.get().reach, ls('reach'), v => v + ' m', DL.reach);
        range(Lw, 'taper', 0, 2, 0.05, () => lw.get().taper, ls('taper'), null, DL.taper);
        range(Lw, 'size fade: reference', 0.02, 0.4, 0.005, () => lw.get().hRef, ls('hRef'), v => Math.round(v * 100) + ' cm', DL.hRef);
        range(Lw, 'AGL full', 5, 200, 1, () => lw.get().aglFull, ls('aglFull'), v => v + ' m', DL.aglFull);
        range(Lw, 'AGL off', 10, 300, 5, () => lw.get().aglOff, ls('aglOff'), v => v + ' m', DL.aglOff);
        range(Lw, 'by water: ground over the water', 0, 1, 0.05, () => lw.get().lawnWet, ls('lawnWet'), v => v.toFixed(2) + ' m', DL.lawnWet);
        range(Lw, 'colour: level to the ground', 0, 4, 0.01, () => lw.get().match, ls('match'), v => 'x' + v.toFixed(2), DL.match);
        range(Lw, 'colour: card to card', 0, 1, 0.01, () => lw.get().vary, ls('vary'), v => '±' + Math.round(v * 100) + ' %', DL.vary);
        liveNote(Lw, () => { const st = lw.stat(); return st ? st.live + ' cells, ' + st.instances + ' cards held, ' + (st.submitted || 0) + ' drawn in ' + (st.draws || 0) + ' draws · ' + st.lastMs.toFixed(1) + ' ms last cell' : ''; });
      }
      liveNote(Gf, () => { const st = fl.stat(); return st ? 'under the eye: ' + (st.mixAt || 'no biome') + ' · ' + st.live + ' cells, ' + st.instances + ' tufts held, ' + (st.submitted || 0) + ' drawn · ' + st.lastMs.toFixed(1) + ' ms last cell' : ''; });
      const P = GSD();
      if (P) {
        const S2 = sec(body, 'the grass by the runways', false, 'what grows on and beside a strip, a taxiway, an apron'), gs = k => v => { gsSet({ [k]: v }); replantGrass(); }, D2 = DEF.gsides || {};
        pills(row(S2, 'the law'), [{ label: 'today', v: 'today', title: 'bare over the pavement and its whole band, a 6 m fade' }, { label: 'by what is drawn', v: 'sides', title: 'bare on the pavement and its drawn side, cut over the band and the mow band, wild past it' }],
          o => P.grassSides().law === o.v, o => { gsSet({ law: o.v }); replantGrass(); });
        range(S2, 'bare past a paved edge', 0, 10, 0.1, () => P.grassSides().sideClear, gs('sideClear'), v => v.toFixed(1) + ' m', D2.sideClear);
        range(S2, 'bare past a soft edge', 0, 10, 0.1, () => P.grassSides().softClear, gs('softClear'), v => v.toFixed(1) + ' m', D2.softClear);
        range(S2, 'bush strips: their own cut band', 0, 1, 0.05, () => P.grassSides().softBandK, gs('softBandK'), v => (v > 0 ? 'x ' + v.toFixed(2) : 'none: wild to the edge'), D2.softBandK);
        range(S2, 'the slight cut band past it', 0, 60, 0.5, () => P.grassSides().mowBand, gs('mowBand'), v => v + ' m', D2.mowBand);
        toggle(S2, 'town lawns (houses, shops, parks)', () => P.grassSides().townLawn > 0, v => gs('townLawn')(v ? 1 : 0));
        range(S2, 'cut to wild over', 0, 20, 0.5, () => P.grassSides().mowBlend, gs('mowBlend'), v => v + ' m', D2.mowBlend);
        range(S2, 'a road’s mown verge', 0, 10, 0.5, () => P.grassSides().roadMow, gs('roadMow'), v => v + ' m', D2.roadMow);
        toggle(S2, 'grass on a grass runway', () => P.grassSides().stripGrass, v => { gsSet({ stripGrass: v ? 1 : 0 }); replantGrass(); });
        // (16 Nov) `hard` is the look AND the wheels' ground: the airfield's undrawn gravel margin and shoulders roll as the island's own
        // natural ground (grass, forest floor, scree, rock) and grow its grass
        toggle(S2, 'undrawn gravel margin = the ground (look + wheels)', () => P.grassSides().hard, v => { gsSet({ hard: v ? 1 : 0 }); replantGrass(); });
        // (16 Nov) a trail strip's cut grass on its drawn track only: wild past this many metres from the centreline (0 = the whole strip)
        range(S2, 'trail strip: cut track half-width', 0, 15, 0.1, () => P.grassSides().trackW, gs('trackW'), v => (v > 0 ? v.toFixed(1) + ' m' : 'off'), D2.trackW);
        note(S2, 'the band is the premises entry’s (PREMISES > runway > band); the lengths of the cut grass are the grass field’s (above)');
      }
    }
    const L = W.TREE_LEAF;
    if (L && L.master) {
      const C = sec(body, 'the trees’ colour', false, 'every species');
      range(C, 'hue', -0.5, 0.5, 0.005, () => L.master().hue, v => L.tint({ hue: v }), v => v.toFixed(3), 0);
      range(C, 'saturation', 0, 3, 0.02, () => L.master().sat, v => L.tint({ sat: v }), null, 1);
      range(C, 'lightness', 0, 4, 0.02, () => L.master().light, v => L.tint({ light: v }), null, 1);   // the tint reaches the impostors too (IMPA.tbl); G1975: this also scaled their lit term - twice for them
      if (W.TREE_MIX) { range(C, 'furnished', 0, 1, 0.05, () => W.TREE_MIX.furnished, v => { W.TREE_MIX.furnished = v; if (W.TREE_MIX.apply) W.TREE_MIX.apply(); });
        range(C, 'size spread', 0, 0.6, 0.02, () => W.TREE_MIX.spread, v => { W.TREE_MIX.spread = v; if (W.TREE_MIX.apply) W.TREE_MIX.apply(); }); }
      note(C, 'each species’ own colour and size are on its card (TYPES > biome); the LOD ladder and the leaf shading stay on F8 - they are the renderer’s, not the art’s');
    }
    // G1385 (EDITOR-VEG, the user: "We are missing coloration options for the grass and the bushes"): each kind's
    // master over all its species (trees.js KIND_MASTER), on top of the trees' hue and, for the bushes, their master
    if (L && L.kindTint) for (const [kind, title, sub] of [['cover', 'the grass’ colour', 'every grass species (not the flowers)'], ['flower', 'the flowers’ colour', 'every flower species (their pictures)'], ['shrub', 'the bushes’ colour', 'every bush species']]) {
      const K = () => L.kindMaster(kind) || {}, D = (DEF.kindTint && DEF.kindTint[kind]) || { hue: 0, sat: 1, light: 1 };
      const C = sec(body, title, false, sub);
      range(C, 'hue', -0.5, 0.5, 0.005, () => K().hue, v => L.kindTint(kind, { hue: v }), v => v.toFixed(3), D.hue);
      range(C, 'saturation', 0, 3, 0.02, () => K().sat, v => L.kindTint(kind, { sat: v }), null, D.sat);
      range(C, 'lightness', 0, 4, 0.02, () => K().light, v => L.kindTint(kind, { light: v }), null, D.light);
      note(C, kind === 'cover' ? 'over the bench’s grass master (sat 1.58, light 1.12) and each species’ own (its card); the tuft’s colour still comes from the ground at its foot - these move what the leaf does with it'
                               : 'over the trees’ master above and each species’ own (its card); exported with the look as kindTint.shrub');
    }
  }

  // ---- THE ISLAND'S OWN ROCK (ROCK-STUDY R1) ----
  // the splat's rock* knobs (28b RECIPE.knobs: every one a uniform, no program re-keys) and the two trondhjemite tiles' grade
  // and recolour (the materials' editor). Kept as the other ground rows are: the splat's own store (flydiy.ground.splat.v1),
  // the export's `splat` block and its changes against the recipe; 'reset the rock' puts the recipe's numbers back.
  const ROCK_KEYS = ['rocks', 'rockHLo', 'rockHHi', 'rockBias', 'rockOff', 'rockK', 'rockJoint', 'rockJointSoil', 'rockJointDirt', 'rockHollow',
    'rockGreen', 'rockGreenRough', 'rockWet', 'rockRough', 'rockMicro', 'rockMicroK', 'rockMicroN', 'rockMicroFrom', 'rockMicroTo', 'rockFarFrom', 'rockFarTo', 'rockNdvi', 'rockNdviMid', 'rockSlabM', 'rockFaceM', 'rockFaceTile', 'rockFaceLo', 'rockFaceHi', 'rockGreenSat', 'rockJointFar', 'rockSlabTone', 'rockSlabTilt', 'rockRing', 'rockRingReach', 'rockLift', 'rockAmp', 'rockProud', 'rockBoulders', 'rockScatter', 'rockMacro', 'rockBoulderTone', 'rockBoulderCon', 'rockGrassMatch', 'rockWeather', 'rockGreenTint', 'rockGreenK'];
  function buildRock(body) {
    const sp = SP();
    if (!sp || sp.knobs().rocks === undefined) { note(body, 'the island’s own rock is not in this build'); return; }
    const RK = (typeof GROUND_FIELDS !== 'undefined' ? GROUND_FIELDS.RECIPE.knobs : {}), kn = k => () => sp.knobs()[k], ss = k => v => { sp.set({ [k]: v }); changed(); };
    const E = sec(body, 'the island’s rock', true, 'trondhjemite on the rock and cliff types');
    toggle(E, 'the island’s rock', () => sp.rocks(), v => { sp.rocks(!!v); sp.set({ rocks: v ? 1 : 0 }); changed(); });
    note(E, 'off: the recipe’s rock and cliff sets as before (?rocks=0 at the load does the same, without the terrain bias).');
    range(E, 'brightness', 0.3, 2, 0.02, kn('rockK'), ss('rockK'), null, RK.rockK);
    range(E, 'rock shows from', 0, 1200, 10, kn('rockHLo'), ss('rockHLo'), v => v + ' m', RK.rockHLo);
    range(E, '... fully by', 0, 1600, 10, kn('rockHHi'), ss('rockHHi'), v => v + ' m', RK.rockHHi);
    range(E, 'the map’s rock weight', 0, 1, 0.01, kn('rockBias'), ss('rockBias'), null, RK.rockBias);
    range(E, 'exposure threshold', -0.3, 0.5, 0.01, kn('rockOff'), ss('rockOff'), null, RK.rockOff);
    range(E, 'the imagery\u2019s green', 0, 1.5, 0.02, kn('rockNdvi'), ss('rockNdvi'), null, RK.rockNdvi);
    range(E, '... green from NDVI', 0.3, 0.95, 0.01, kn('rockNdviMid'), ss('rockNdviMid'), v => v.toFixed(2), RK.rockNdviMid);
    range(E, 'slab tile', 2, 80, 0.5, kn('rockSlabM'), ss('rockSlabM'), v => v + ' m', RK.rockSlabM);
    range(E, 'steep tile', 2, 80, 0.5, kn('rockFaceM'), ss('rockFaceM'), v => v + ' m', RK.rockFaceM);
    pills(row(E, 'on the steep faces'), [{ label: 'slab', v: 0 }, { label: 'face tile', v: 1 }], o => (sp.knobs().rockFaceTile | 0) === o.v, o => { sp.set({ rockFaceTile: o.v }); changed(); });
    range(E, 'steep from', 10, 80, 1, kn('rockFaceLo'), ss('rockFaceLo'), v => v + '\u00b0', RK.rockFaceLo);
    range(E, '... fully by', 11, 89, 1, kn('rockFaceHi'), ss('rockFaceHi'), v => v + '\u00b0', RK.rockFaceHi);
    note(E, 'the exposure: how much of the map’s rock shows bare - high, steep, convex ground and the map’s own rock share, less the hollows and the valleys (the terrain bias). A higher threshold shows less bare rock.');
    const J = sec(body, 'joints, green and wet', false, 'the crack network and what grows in it');
    range(J, 'joint density', 0.25, 4, 0.05, kn('rockJoint'), ss('rockJoint'), v => 'x' + v.toFixed(2), RK.rockJoint);
    range(J, 'slab tone swing', 0, 0.8, 0.01, kn('rockSlabTone'), ss('rockSlabTone'), null, RK.rockSlabTone);
    range(J, 'slab tilt', 0, 0.3, 0.005, kn('rockSlabTilt'), ss('rockSlabTilt'), null, RK.rockSlabTilt);
    range(J, 'soil in the joints', 0, 1, 0.02, kn('rockJointSoil'), ss('rockJointSoil'), null, RK.rockJointSoil);
    range(J, 'joint dirt', 0, 1, 0.02, kn('rockJointDirt'), ss('rockJointDirt'), null, RK.rockJointDirt);
    range(J, 'hollow dirt', 0, 1, 0.02, kn('rockHollow'), ss('rockHollow'), null, RK.rockHollow);
    range(J, 'green in the cracks', 0, 2.5, 0.05, kn('rockGreen'), ss('rockGreen'), v => 'x' + v.toFixed(2), RK.rockGreen);
    range(J, 'wet streaks', 0, 1, 0.02, kn('rockWet'), ss('rockWet'), null, RK.rockWet);
    range(J, 'green\u2019s saturation', 0, 1.5, 0.02, kn('rockGreenSat'), ss('rockGreenSat'), null, RK.rockGreenSat);
    range(J, 'joints gone by', 0, 5000, 25, kn('rockJointFar'), ss('rockJointFar'), v => v ? v + ' m' : 'off', RK.rockJointFar);
    note(J, 'joint density x2 halves the spacing of the two joint sets; the soil they hold cuts the bare rock along them, their dirt darkens them. The green fills the joints, the hollows, the benches and the tile’s own cracks.');
    const Rg = sec(body, 'roughness', false, 'bare stone glossier than the green');
    range(Rg, 'bare stone', 0.3, 1.6, 0.02, kn('rockRough'), ss('rockRough'), v => 'x' + v.toFixed(2), RK.rockRough);
    range(Rg, 'the green', 0.5, 1, 0.01, kn('rockGreenRough'), ss('rockGreenRough'), null, RK.rockGreenRough);
    note(Rg, 'bare stone: x the tiles’ own roughness maps (under 1 glossier); the green and the moss stay matte. The filtering’s sheen still scales the lot.');
    const Bl = sec(body, 'the blend with the grass', true, 'the rock\u2019s value and hue against the grass around it');
    range(Bl, 'value to the grass', 0, 1.5, 0.05, kn('rockGrassMatch'), ss('rockGrassMatch'), null, RK.rockGrassMatch);
    range(Bl, 'weathering film', 0, 1, 0.02, kn('rockWeather'), ss('rockWeather'), null, RK.rockWeather);
    range(Bl, 'grass tint', 0, 2, 0.05, kn('rockGreenTint'), ss('rockGreenTint'), v => 'x' + v.toFixed(2), RK.rockGreenTint);
    range(Bl, 'green brightness', 0.2, 1.5, 0.02, kn('rockGreenK'), ss('rockGreenK'), v => 'x' + v.toFixed(2), RK.rockGreenK);
    liveNote(Bl, () => { const b = sp.rockBlend ? sp.rockBlend() : null; return b ? 'the rock x' + b[0].toFixed(2) + ' (its value), the film ' + Math.round(b[4] * 100) + ' % of the grass\u2019s hue' : ''; });
    note(Bl, 'the bench v1 drew its green lighter and warmer than the game\u2019s graded grass; \u2018value to the grass\u2019 scales the rock (the ground\u2019s, the outcrops\u2019 and the boulders\u2019) by the ratio of the two grasses\u2019 values to this power - 0 v1\u2019s rock as it was, 1 v1\u2019s proportion to its grass exactly. The film lays the land\u2019s own colour on the stone - the imagery\u2019s tint, as the open grass wears it (algae, lichen, dirt); the grass growing in the rock always wears it. The grass itself: its own grade under TYPES.');
    const Mi = sec(body, 'micro detail and fades', false, 'close up and far away');
    toggle(Mi, 'micro detail', () => sp.knobs().rockMicro, v => { sp.set({ rockMicro: v ? 1 : 0 }); changed(); });
    range(Mi, 'micro brightness', 0, 1, 0.02, kn('rockMicroK'), ss('rockMicroK'), null, RK.rockMicroK);
    range(Mi, 'micro relief', 0, 1.5, 0.02, kn('rockMicroN'), ss('rockMicroN'), null, RK.rockMicroN);
    range(Mi, 'micro fades', 0, 600, 5, kn('rockMicroFrom'), ss('rockMicroFrom'), v => v + ' m', RK.rockMicroFrom);
    range(Mi, 'micro gone by', 10, 1000, 5, kn('rockMicroTo'), ss('rockMicroTo'), v => v + ' m', RK.rockMicroTo);
    range(Mi, 'far fade from', 0, 3000, 25, kn('rockFarFrom'), ss('rockFarFrom'), v => v + ' m', RK.rockFarFrom);
    range(Mi, 'far fade full by', 50, 6000, 25, kn('rockFarTo'), ss('rockFarTo'), v => v + ' m', RK.rockFarTo);
    note(Mi, 'micro: the cliff photograph’s grain over the tiles (one read, the dominant plane) near the eye. Far fade: the tiles give way to their mean colour, so their large patterns never repeat across a far ridge.');
    toggle(Mi, 'macro texture', () => sp.knobs().rockMacro, v => { sp.set({ rockMacro: v ? 1 : 0 }); changed(); });
    liveNote(Mi, () => { const R = W.ROCK_RING_LIVE; if (!R) return 'no ring in this world'; const m = R.stat().macro; if (!m) return 'no macro texture';
      const lv = m.rects.map((r, L) => r[2] > r[0] ? ['1 m', '2 m', '4 m', '8 m'][L] + ' +-' + Math.round((r[2] - r[0]) / 2) + ' m' : null).filter(Boolean);
      return 'macro: ' + m.tiles + ' tiles, ' + (lv.length ? lv.join(', ') : 'filling') + (m.queued ? ', ' + m.queued + ' queued' : '') + ', worker ' + m.workerMs + ' ms'; });
    note(Mi, 'macro texture: the bench v1’s macro (the joints’ lines, the formations, the colour zones, the exposure, the green’s chance) as a texture round the eye - 1 m to 500 m, 2 m to 1 km, 4 m to 2 km, 8 m to 4 km - read a pixel at a time: the far rock’s mosaic and its big lines. Off: the procedural stand-in beyond the outcrops.');
    // the outcrops as geometry round the eye and the boulders seated on them (rock_ring.js) - splat knobs, the ring reads them
    const Rg2 = sec(body, 'outcrops and boulders', true, 'the rock as geometry round the eye');
    toggle(Rg2, 'outcrops', () => sp.knobs().rockRing, v => { sp.set({ rockRing: v ? 1 : 0 }); changed(); });
    range(Rg2, 'reach', 100, 1200, 10, kn('rockRingReach'), ss('rockRingReach'), v => v + ' m', RK.rockRingReach);
    range(Rg2, 'outcrop lift', 0, 3, 0.05, kn('rockLift'), ss('rockLift'), v => v.toFixed(2) + ' m', RK.rockLift);
    range(Rg2, 'masses', 0, 4, 0.05, kn('rockAmp'), ss('rockAmp'), v => v.toFixed(2) + ' m', RK.rockAmp);
    range(Rg2, 'stand-off', 0, 1, 0.01, kn('rockProud'), ss('rockProud'), v => v.toFixed(2) + ' m', RK.rockProud);
    toggle(Rg2, 'boulders', () => sp.knobs().rockBoulders, v => { sp.set({ rockBoulders: v ? 1 : 0 }); changed(); });
    range(Rg2, 'boulder density', 0, 4, 0.05, kn('rockScatter'), ss('rockScatter'), v => 'x' + v.toFixed(2), RK.rockScatter);
    range(Rg2, 'boulder tone', 0.2, 2, 0.02, kn('rockBoulderTone'), ss('rockBoulderTone'), v => 'x' + v.toFixed(2), RK.rockBoulderTone);
    range(Rg2, 'boulder contrast', 0, 4, 0.05, kn('rockBoulderCon'), ss('rockBoulderCon'), v => 'x' + v.toFixed(2), RK.rockBoulderCon);
    liveNote(Rg2, () => { const R = W.ROCK_RING_LIVE; if (!R) return 'no ring in this world'; const t = R.stat();
      return t.chunks + ' chunks, ' + (t.tris / 1e6).toFixed(2) + ' M tris (boulders ' + (t.boulderTris / 1e6).toFixed(2) + ' M), worker ' + t.workerMs + ' ms, main ' + t.mainMs + ' ms'; });
    note(Rg2, 'the outcrops rise out of the 5 m ground by the macro\u2019s relief and the Blender masses, within reach of the eye; the boulders sit on them (v1\u2019s placement). Every change rebuilds the ring in its worker.');
    const acts = $('div', 'wr-acts'); E.appendChild(acts);
    button(acts, 'reset the rock', () => { const o = {}; for (const k of ROCK_KEYS) if (RK[k] !== undefined) o[k] = RK[k]; sp.set(o); sp.rocks(!!o.rocks); sp.setCode(6, { trond: ['trondSlab', 'trondFace', 'cliff', 'grassRock'] }); changed(); open('cliffs', true); });
    // THE ROCK'S TEXTURES (16 Nov, the user: "integrated with the existing system ... so I can tune or change these textures myself"):
    // the four sets R1 wears - code 6's row (persisted and exported with the codes) - each picked from the library and graded /
    // recoloured with the materials' own editor (the same grade the codes' sets take)
    const T4 = () => (sp.trond ? sp.trond() : ['trondSlab', 'trondFace', 'cliff', 'grassRock']);
    const Tx = sec(body, 'the rock\u2019s textures', true, 'the sets the rock wears: pick, grade, recolour');
    const libOpts = () => sp.library().map(x => [x.key, x.key + (x.metres ? '  (' + x.metres + ' m)' : '')]);
    const ROLES = [['slab', 'gentle rock (the slab)'], ['face', 'steep faces'], ['micro', 'micro detail + boulders'], ['green', 'the green in the rock']];
    ROLES.forEach(([, label], i) => select(Tx, label, libOpts(), () => T4()[i], v => { const t = T4(); t[i] = v; sp.setCode(6, { trond: t }); open('cliffs', true); }));
    note(Tx, 'the slab and the face are the rock\u2019s own tiles (the trondhjemite); the micro set\u2019s photograph is the close-up grain and the boulders\u2019 stone; the green is the grass the rock grows. Each is a library set: its grade and recolour below are the materials\u2019 own (they show wherever that set is worn).');
    T4().forEach((k, i) => { if (!(sp.layers().includes(k) || sp.library().some(x => x.key === k))) return;
      const f = sec(body, ROLES[i][1] + ': ' + k + ' - grade and recolour', false, ((sp.library().find(x => x.key === k) || {}).metres || '?') + ' m repeat');
      setEditor(f, k); });
  }

  // ---- CLIFFS ----
  function buildCliffs(body) {
    buildRock(body);
    const A = sec(body, 'where the coastal scans belong', true);
    note(A, 'the photoscanned SMALL coastal rocks (coast_land_rocks, coast_rocks, sand_rocks) are stones: they are species of the biomes (TYPES > biome > stones; the shingle biome plants them by the sea, "shore" keeps them there) and the rock map carries them into the distance. The CLIFF faces are not: they are placed by the ground’s own geometry - the steepest slopes, turned to the contour, sunk into the hill - not by a biome’s density, so they keep this section.');
    const P = PACK();
    if (P) {
      const scans = P.collections.filter(c => c.kind === 'cliff' || /coast|sand_rocks/.test(c.name));
      const grid = $('div', 'wr-species wr-mini'); A.appendChild(grid);
      const B = BIO();
      for (const c of scans) { const card = $('div', 'wr-spc'); const top = $('div', 'wr-spt'); card.appendChild(top);
        const cv = $('canvas', 'wr-spimg'); cv.width = cv.height = 72; top.appendChild(cv); thumbOf(c.name, cv);
        const nm = $('div', 'wr-spn'); nm.appendChild($('b', null, pretty(c.name))); nm.appendChild($('span', 'wr-kind', c.kind));
        const inMix = B ? Object.keys(B.mixes).filter(m => (B.mixes[m].species || {})[c.name]) : [];
        nm.appendChild($('div', 'wr-cred', c.kind === 'cliff' ? 'placed by slope (below)' : (inMix.length ? 'in ' + inMix.join(', ') : 'in no biome')));
        top.appendChild(nm); grid.appendChild(card); }
    }
    const c = CLF();
    if (c) {
      const S = sec(body, 'the cliff faces', true), cs = k => v => c.set({ [k]: v }), D = DEF.cliffs || {};
      toggle(S, 'cliffs', () => c.get().on, v => c.set({ on: !!v }));
      range(S, 'how many', 0, 2000, 5, () => c.get().n, cs('n'), v => v.toFixed(0), D.n);
      range(S, 'min slope', 15, 60, 1, () => c.get().minSlope, cs('minSlope'), v => v + '°', D.minSlope);
      range(S, 'spacing', 20, 400, 5, () => c.get().spacing, cs('spacing'), v => v + ' m', D.spacing);
      range(S, 'by the sea', 0, 1, 0.05, () => c.get().coast, cs('coast'), null, D.coast);
      range(S, 'bury', 0, 1, 0.02, () => c.get().bury, cs('bury'), null, D.bury);
      range(S, 'fit', 0, 6, 0.05, () => c.get().fit, cs('fit'), null, D.fit);
      range(S, 'size min', 0, 4, 0.05, () => c.get().minK, cs('minK'), null, D.minK);
      range(S, 'size max', 0, 10, 0.05, () => c.get().maxK, cs('maxK'), null, D.maxK);
      range(S, 'tilt', 0, 1, 0.05, () => c.get().tilt, cs('tilt'), null, D.tilt);
      range(S, 'reach', 500, 10000, 100, () => c.get().reach, cs('reach'), v => v + ' m', D.reach);
      liveNote(S, () => { const s = c.stat(); return s.sites + ' sites, ' + s.placed + ' placed, ' + (s.tris / 1000).toFixed(0) + 'k tris, ' + s.ms.toFixed(0) + ' ms'; });
      note(S, 'every change re-places them (a short hitch). Off by default (the trial’s verdict); ?cliffs=1 or the switch here.');
    } else note(body, 'no cliffs module on this map');
    const RM = RMAP();
    if (RM) {
      const R = sec(body, 'stones at distance', false, 'the rock map');
      toggle(R, 'rock map', () => RM.get().on, v => RM.set({ on: !!v }));
      range(R, 'half width', 300, 2000, 50, () => RM.get().half, v => { RM.set({ half: v }); RM.replan(); }, v => v + ' m');
      range(R, 're-centre at', 100, 900, 25, () => RM.get().recentre, v => RM.set({ recentre: v }), v => v + ' m');
      note(R, 'the ring’s stones drawn top-down into a map the ground reads where the meshes have faded');
    }
  }

  // ---- GROUND FX (GROUND-FX, the user 16 Nov via A0) ----
  // every knob of the dust and the mud, live: groundfx_look.js's table over the objects that hold them (dust.js reads its
  // LOOK and its laws every frame and every emission; the coat every step) - saved with the look, in the export, reset here
  function buildGroundFx(body) {
    const X = GFXL();
    if (!X) { note(body, 'no ground FX on this page (groundfx_look.js is not loaded)'); return; }
    note(body, 'the dust clouds, the grit, the mud’s clods and splats, and the mud on the aeroplane - live, saved with the look and in the export. Double-click a name: back to its shipped value. The surface cards scale the rates per ground; a surface’s colour is used where the drawn ground hands none in (or with “colour from the ground” off).');
    liveNote(body, () => { const f = W.DUST_FX && W.DUST_FX.fx, s = f && f.sys; return s ? s.P.live + ' puffs, ' + s.G.live + ' grit, clods and drops (' + s.tierName + ' pools: ' + s.P.n + ' / ' + s.G.n + '), ' + (f.ms || 0).toFixed(2) + ' ms a frame' : 'no dust system yet (it is made the first time the aeroplane rolls on a dusty or muddy surface)'; });
    const D = X.defaults();
    const dg = st => (st < 0.001 ? 4 : st < 0.01 ? 3 : st < 1 ? 2 : 0);
    for (const g of X.groups()) {
      const S = sec(body, g.cls ? 'on ' + g.title : g.title, !!g.open, g.sub);
      for (const r of g.rows) {
        const id = r[0], kind = X.kindOf(id);
        if (kind === 'switch') toggle(S, r[1], () => X.get(id), v => X.set(id, !!v));
        else if (kind === 'colour') colour(S, r[1], () => X.hexOf(X.get(id)), h => X.set(id, X.linOf(h)));
        else range(S, r[1], r[2], r[3], r[4], () => X.get(id), v => X.set(id, v), v => fmt(+v, dg(r[4])) + (r[5] || ''), D[id]);
      }
      if (g.k === 'deposit') note(S, 'the computed coat (the throw marched against the aeroplane’s own shape) - drawn in the page from GROUND-FX’s Thursday ready; the reach and the strengths apply to the next grid made');
    }
    const acts = $('div', 'wr-acts'); body.appendChild(acts);
    button(acts, 'back to the shipped ground FX', () => { X.reset(); saveLook(); open('groundfx', true); });
  }

  // ---- SCENERY ----
  // G760 (the rails regrouped, the user: "The world editor does not belong there"): the scenery editor (the
  // premises editor, what was called the world editor) and the scenery mode (the test mode without physics)
  // moved to the LEFT rail's DEV item, which shows itself in the scenery mode; this card points there
  function buildScenery(body) {
    const S = sec(body, 'the scenery editor and the test mode', true, 'moved to the left rail: DEV');
    note(S, 'the scenery editor (roads, zones, strips, sites and their objects) and the test mode without physics (the scenery mode, ?scenery=1) live on the left rail\u2019s DEV item now, with the flight log and the overlays; DEV shows itself in the test mode.');
    const FR = W.FLYDIY_RAIL;
    if (FR) button(S, 'open DEV on the left rail', () => FR.open('dev'));
    airCard(body);
    rainCard(body);
    if (Array.isArray(W.FLYDIY_WORLDS) && W.FLYDIY_WORLDS.length) {
      const Mp = sec(body, 'the map', false);
      const cur = W.FLYDIY_WORLD || 'none';
      pills(Mp, W.FLYDIY_WORLDS.map(w => ({ label: w.name, v: w.id })), o => o.v === cur, o => { if (o.v === cur) return; try { localStorage.setItem('flydiy.world', o.v); } catch (e) {} location.reload(); });
      note(Mp, 'picking a map reloads the page; each map keeps its own saved scenery');
    }
  }

  // THE RAIN (RAIN step 1, LOOK-1, 16 Nov; the user: every new world setting in the world editor): the streaks round the eye
  // (src/viewer/rain.js LOOK) - numbers only, live (the next frame reads them), kept in THE LOOK, exported, reset with it.
  // Where it rains is the day's (the left rail's WEATHER: the rain and the clouds); the readout says what the eye has now.
  const RAIN_KEYS = ['opacity', 'exposure', 'maxLen', 'maxNdc', 'width', 'minPx', 'ambient', 'back', 'backPow', 'vFall', 'nearFade', 'cockpitK', 'cockpitV'];
  const SHAFT_KEYS = { shaftExt: 'rainExt', shaftLight: 'rainLight', shaftKm: 'rainKm', shaftSteps: 'rainSteps', overcast: 'overcast', ovcRho: 'ovcRho' };   // the shafts' dials: CLOUDS.S (the march)
  function rainNow() { const L = W.RAIN_FX && W.RAIN_FX.LOOK, C = W.CLOUDS && W.CLOUDS.S, o = {}; if (L) for (const k of RAIN_KEYS) o[k] = L[k];
    if (C) for (const k in SHAFT_KEYS) if (typeof C[SHAFT_KEYS[k]] === 'number') o[k] = C[SHAFT_KEYS[k]]; return o; }
  function rainSet(o) { const L = W.RAIN_FX && W.RAIN_FX.LOOK, C = W.CLOUDS && W.CLOUDS.S; if (!o) return;
    if (L) for (const k of RAIN_KEYS) if (typeof o[k] === 'number' && isFinite(o[k])) L[k] = o[k];
    if (C) for (const k in SHAFT_KEYS) if (typeof o[k] === 'number' && isFinite(o[k])) C[SHAFT_KEYS[k]] = o[k]; }
  function rainCard(body) {
    const R = sec(body, 'the rain', false, 'the streaks round you');
    if (!W.RAIN_FX) { note(R, 'no rain module on this page'); return; }
    const L = W.RAIN_FX.LOOK, D = DEF.rain || {}, rs = k => v => { L[k] = v; };
    range(R, 'opacity', 0, 1, 0.01, () => L.opacity, rs('opacity'), null, D.opacity);
    range(R, 'streak: exposure', 0.005, 0.2, 0.005, () => L.exposure, rs('exposure'), v => (v * 1000).toFixed(0) + ' ms', D.exposure);
    range(R, 'streak: longest', 0.1, 6, 0.1, () => L.maxLen, rs('maxLen'), v => v.toFixed(1) + ' m', D.maxLen);
    range(R, 'streak: longest on screen', 0.01, 0.5, 0.01, () => L.maxNdc, rs('maxNdc'), null, D.maxNdc);
    range(R, 'drop width', 0.0005, 0.01, 0.0005, () => L.width, rs('width'), v => (v * 1000).toFixed(1) + ' mm', D.width);
    range(R, 'thinnest on screen', 0.5, 3, 0.1, () => L.minPx, rs('minPx'), v => v.toFixed(1) + ' px', D.minPx);
    range(R, 'sky light', 0, 2, 0.05, () => L.ambient, rs('ambient'), null, D.ambient);
    range(R, 'backlit glow', 0, 10, 0.1, () => L.back, rs('back'), null, D.back);
    range(R, 'backlit tightness', 1, 40, 1, () => L.backPow, rs('backPow'), v => v.toFixed(0), D.backPow);
    range(R, 'fall speed', 2, 10, 0.1, () => L.vFall, rs('vFall'), v => v.toFixed(1) + ' m/s', D.vFall);
    range(R, 'none closer than', 0.2, 4, 0.1, () => L.nearFade, rs('nearFade'), v => v.toFixed(1) + ' m', D.nearFade);
    range(R, 'cockpit at speed: density', 0, 1, 0.05, () => L.cockpitK, rs('cockpitK'), null, D.cockpitK);
    range(R, 'cockpit: full speed at', 5, 100, 1, () => L.cockpitV, rs('cockpitV'), v => v.toFixed(0) + ' m/s', D.cockpitV);
    const CS = W.CLOUDS && W.CLOUDS.S;
    if (CS) {
      const cs = k => v => { CS[k] = v; };
      range(R, 'shafts: density', 0, 4, 0.05, () => CS.rainExt, cs('rainExt'), v => 'x ' + v.toFixed(2), D.shaftExt);
      range(R, 'shafts: sky light', 0, 2, 0.05, () => CS.rainLight, cs('rainLight'), null, D.shaftLight);
      range(R, 'shafts: reach', 2, 60, 1, () => CS.rainKm, cs('rainKm'), v => v.toFixed(0) + ' km', D.shaftKm);
      range(R, 'shafts: steps', 2, 8, 1, () => CS.rainSteps, cs('rainSteps'), v => v.toFixed(0), D.shaftSteps);
      range(R, 'overcast: solid, dark base', 0, 1, 0.05, () => CS.overcast, cs('overcast'), null, D.overcast);
      range(R, 'overcast: how dark (deck density)', 0, 0.5, 0.01, () => CS.ovcRho, cs('ovcRho'), v => v.toFixed(2) + (v <= 0.12 ? ' light grey' : v >= 0.3 ? ' dark storm' : ''), D.ovcRho);   // (THE USER 23 Nov: lighter grey, 0.1)
    }
    liveNote(R, () => { const Q = W.RAIN_LIVE, C = W.CLOUDS; const fx = Q && Q.fx; return 'here: rain ' + (C && C.ready ? C.rain.toFixed(2) : '-') + ', ' + (Q ? Q.st.why : '-') + (fx ? ', ' + fx.drawn + ' drops (' + fx.tier + ')' : ''); });
    note(R, 'where and how hard it rains is the day\u2019s: the left rail\u2019s WEATHER. The tier is GRAPHICS > sky > rain; ?rain=0 switches the streaks off.');
  }

  // THE AIR WHILE YOU WORK (the user, 2026-09-25: "check the fog/cloud settings too"): the mist and the clouds are
  // the day's (the left rail's WEATHER and CLOUDS own them for the flight), but a ground judged through a bank of
  // mist or from inside a deck is not judged at all. These are the same handles F8 moves (ATMO.MIST, CLOUDS.S,
  // DAY_CLOCK); "clear view" remembers what it changed and "the day's air" puts it back. Not part of the look.
  let AIR_SAVED = null;
  function airCard(body) {
    const A = sec(body, 'the air while you work', true, 'mist, clouds, haze, the hour');
    const M = () => (W.ATMO ? W.ATMO.MIST : null), CS = () => (W.CLOUDS ? W.CLOUDS.S : null), ck = () => W.DAY_CLOCK || null, dy = () => (ck() ? ck().day() : null);
    liveNote(A, () => { const m = M(), c = CS(), d = dy(), cam = camNow();
      const inMist = m && cam && m.rho0 > 0 && cam.position.y < m.top + m.H;
      const L = (W.CLOUDS && W.CLOUDS.layers) || [], deck = cam && L.find(q => cam.position.y > q.base && cam.position.y < q.top);
      return (m ? 'mist ' + (m.rho0 > 0 ? 'vis ' + (3 / m.rho0 / 1000).toFixed(1) + ' km to ' + m.top.toFixed(0) + ' m' : 'none (dry air)') : 'no mist module')
        + ' · clouds ' + (c ? c.mode : '-') + (d ? ' ' + Math.round(d.cloudCover * 100) + '% base ' + d.cloudBase.toFixed(0) + ' m' : '')
        + (d ? ' · haze ' + d.turbidity.toFixed(1) + ' (' + d.visibilityKm.toFixed(0) + ' km)' : '')
        + (inMist ? ' · THE EYE IS IN THE MIST' : '') + (deck ? ' · THE EYE IS IN A CLOUD DECK' : ''); });
    const acts = $('div', 'wr-acts'); A.appendChild(acts);
    button(acts, 'clear view', () => {
      const m = M(), c = CS(), d = dy();
      if (!AIR_SAVED) AIR_SAVED = { k: m ? m.k : null, inCloud: c ? c.inCloud : null, mode: c ? c.mode : null, turb: d ? d.turbidity : null };
      if (m) m.k = 0; if (c) { c.inCloud = 0; }
      if (ck() && d && d.turbidity > 2.2) ck().set({ turbidity: 2.2 });
      refresh();
    }).title = 'no mist, no cloud around the eye, clear air - what it changed is kept for "the day\'s air"';
    button(acts, 'the day\u2019s air', () => {
      const m = M(), c = CS(), S0 = AIR_SAVED; if (!S0) return;
      if (m && S0.k !== null) m.k = S0.k; if (c && S0.inCloud !== null) c.inCloud = S0.inCloud;
      if (ck() && S0.turb !== null) ck().set({ turbidity: S0.turb });
      AIR_SAVED = null; refresh();
    });
    range(A, 'mist density', 0, 6, 0.1, () => (M() ? M().k : NaN), v => { if (M()) M().k = v; }, v => v.toFixed(1) + 'x');
    range(A, 'mist top', -20, 600, 5, () => (M() ? M().top : NaN), v => { if (M()) M().top = v; }, v => v + ' m');
    range(A, 'haze', 1.5, 10, 0.1, () => (dy() ? dy().turbidity : NaN), v => { if (ck()) ck().set({ turbidity: v }); }, v => v.toFixed(1));
    range(A, 'cloud cover', 0, 1, 0.02, () => (dy() ? dy().cloudCover : NaN), v => { if (ck()) ck().set({ cloudCover: v }); }, v => Math.round(v * 100) + '%');
    if (CS()) {
      pills(row(A, 'clouds'), [['off', 'off'], ['half', 'half'], ['full', 'full']].map(q => ({ label: q[1], v: q[0] })), o => CS().mode === o.v,
        o => { CS().mode = o.v; if (W.FLYDIY_AA && W.FLYDIY_AA.needRT) W.FLYDIY_AA.needRT(o.v !== 'off'); });
      toggle(A, 'in-cloud mist', () => CS().inCloud, v => { CS().inCloud = v ? 1 : 0; });
    }
    if (ck()) pills(row(A, 'the hour'), ['morning', 'noon', 'afternoon', 'golden', 'sunset'].map(q => ({ label: q, v: q })), o => ck().nearestPreset() === o.v, o => ck().preset(o.v));
    note(A, 'the day\u2019s own weather (left rail: WEATHER, CLOUDS, NIGHT) is what the flight sees; this card is for looking at the ground. None of it goes into the export.');
  }

  // ---- EXPORT ----
  function buildFile(body) {
    const E = sec(body, 'export', true, 'every world setting in one file');
    note(E, 'the whole look - the ground sets and their recolours, the filtering, the layers, the global colour, the biomes and their species, the vegetation’s rule, the ring, the cliffs - with the list of what differs from the shipped defaults. Send it (or just its "changes") to make it the game’s new defaults.');
    const acts = $('div', 'wr-acts'); E.appendChild(acts);
    button(acts, 'copy to the clipboard', b => { const j = JSON.stringify(exportAll(), null, 1); try { navigator.clipboard.writeText(j).then(() => { b.textContent = 'copied'; setTimeout(() => { b.textContent = 'copy to the clipboard'; }, 1500); }); } catch (e) {} console.log('WORLD LOOK ' + j); });
    button(acts, 'download .json', () => { const j = JSON.stringify(exportAll(), null, 1); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([j], { type: 'application/json' })); a.download = 'flydiy-world-look-' + new Date().toISOString().slice(0, 16).replace(/[:T]/g, '') + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); });
    button(acts, 'copy the changes only', b => { const x = exportAll(); const j = JSON.stringify({ flydiy_world_look: 1, date: x.date, world: x.world, changes: x.changes }, null, 1); try { navigator.clipboard.writeText(j).then(() => { b.textContent = 'copied'; setTimeout(() => { b.textContent = 'copy the changes only'; }, 1500); }); } catch (e) {} });
    const C = sec(body, 'what changed', true);
    const ch = exportAll().changes;
    if (!ch.length) note(C, 'nothing: this is the shipped look');
    else { const tb = $('div', 'wr-diff'); C.appendChild(tb);
      for (const c of ch.slice(0, 400)) { const r = $('div', 'wr-dr'); r.appendChild($('span', 'wr-dp', c.path)); r.appendChild($('span', 'wr-dw', String(c.was))); r.appendChild($('span', 'wr-dn', String(c.now))); tb.appendChild(r); }
      if (ch.length > 400) note(C, '… and ' + (ch.length - 400) + ' more'); }
    const I = sec(body, 'import', false, 'a file or a paste');
    const ta = $('textarea', 'wr-ta'); ta.placeholder = 'paste an exported world look here'; I.appendChild(ta);
    const ia = $('div', 'wr-acts'); I.appendChild(ia);
    button(ia, 'apply the paste', () => { try { applyLook(JSON.parse(ta.value), true); saveLook(); ta.value = ''; open('file', true); } catch (e) { alert('not a world look: ' + e.message); } });
    const fi = $('input'); fi.type = 'file'; fi.accept = '.json,application/json'; fi.style.display = 'none'; I.appendChild(fi);
    fi.onchange = () => { const f = fi.files[0]; if (!f) return; f.text().then(s => { try { applyLook(JSON.parse(s), true); saveLook(); open('file', true); } catch (e) { alert('not a world look: ' + e.message); } }); };
    button(ia, 'open a file…', () => fi.click());
    const R = sec(body, 'reset', false, 'back to the shipped look');
    const ra = $('div', 'wr-acts'); R.appendChild(ra);
    button(ra, 'the ground sets', () => { if (confirm('Reset the ground sets, their recolours and the filtering?')) { SP() && SP().reset(); dropGraded(); open('file', true); } });
    if (GWX()) button(ra, 'the weather ladder', () => { ladderSet(null); saveLook(); open('file', true); });   // (SNOW-MUD LADDER)
    if (GFXL()) button(ra, 'the ground fx', () => { if (confirm('Reset the dust and the mud (ground fx) to the shipped values?')) { GFXL().reset(); saveLook(); open('file', true); } });
    button(ra, 'everything (reloads)', () => { if (!confirm('Reset the whole world look and reload?')) return;
      try { for (const k of [LOOK_KEY, 'flydiy.ground.splat.v1', 'flydiy.ground.stack']) localStorage.removeItem(k); } catch (e) {} location.reload(); });
    note(R, 'the biomes, the vegetation and the layers come back from the payload at the next boot; "everything" clears this browser’s look and reloads');
  }

  // ---- THE CHROME: the rail, the flyout ---------------------------------------------------------
  let rail = null, fly = null, flyHead = null, flyBody = null, tick = 0;
  function build() {
    const host = document.getElementById('ui') || document.body;
    const st = $('style'); st.textContent = CSS; document.head.appendChild(st);
    rail = $('div', 'flPlate'); rail.id = 'wrRail';
    const hd = $('div', 'wr-rhead', 'world'); hd.title = 'the world editor: the ground\u2019s art (the scenery editor - roads, strips, polygons - is the left rail\u2019s DEV)'; rail.appendChild(hd);   // G2890: its name
    for (const S of SECS) {
      const b = $('button', 'flRailBtn wrBtn'); b.type = 'button'; b.dataset.k = S.k; b.title = S.title;
      b.innerHTML = '<svg viewBox="0 0 18 18">' + ICON[S.k].split('|').map(d => '<path d="' + d + '"/>').join('') + '</svg>';
      b.appendChild($('span', null, S.label));
      b.onclick = () => { if (fly && !fly.hidden && UI.sec === S.k) close(); else open(S.k); };
      rail.appendChild(b);
    }
    fly = $('div'); fly.id = 'wrFly'; fly.hidden = true;
    flyHead = $('div', 'wr-head'); flyBody = $('div', 'wr-body');
    fly.appendChild(flyHead); fly.appendChild(flyBody);
    host.appendChild(rail); host.appendChild(fly);
    // alt+click on the ground: the terrain type under the mouse
    const c = document.getElementById('c');
    if (c) c.addEventListener('pointerdown', e => { if (!e.altKey || !UI.shown || e.button !== 0) return; const p = pickGround(e); if (!p) return; const t = TF(); const a = t && t.at && t.at(p[0], p[2]);
      if (a && a.code >= 2) { UI.code = a.code; open('types'); } e.preventDefault(); e.stopImmediatePropagation(); }, true);
  }
  function pickGround(e) {
    const cam = camNow(), I = ISL(), THREE = W.THREE; if (!cam || !I || !THREE) return null;
    const r = e.target.getBoundingClientRect(); const v = new THREE.Vector3((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1, 0.5).unproject(cam).sub(cam.position).normalize();
    const p = cam.position.clone(); let prev = p.clone(), step = 2;
    for (let d = 0; d < 30000; d += step) { p.copy(cam.position).addScaledVector(v, d); if (p.y < hAt(p.x, p.z)) { for (let k = 0; k < 12; k++) { const m = prev.clone().lerp(p, 0.5); if (m.y < hAt(m.x, m.z)) p.copy(m); else prev.copy(m); } return [p.x, p.y, p.z]; } prev.copy(p); step = Math.max(2, d * 0.01); }
    return null;
  }
  function open(k, keepScroll) {
    if (!rail) build();
    if (!WF()) { setTimeout(() => open(k, keepScroll), 500); return; }   // the world first; each section says what this map lacks
    takeDefaults();
    UI.sec = k; UI.shown = true; saveUI();
    rail.style.display = '';
    const S = SECS.find(s => s.k === k) || SECS[0];
    const top = keepScroll ? flyBody.scrollTop : 0;
    binds = []; live = [];
    flyHead.textContent = '';
    const t = $('div', 'wr-ht'); t.appendChild($('b', null, S.label)); t.appendChild($('span', null, S.title)); flyHead.appendChild(t);
    const wb = $('button', 'wr-hb', UI.wide ? '→←' : '←→'); wb.type = 'button'; wb.title = 'wider / narrower'; wb.onclick = () => { UI.wide = !UI.wide; saveUI(); open(UI.sec, true); }; flyHead.appendChild(wb);
    const cb = $('button', 'wr-hb', '×'); cb.type = 'button'; cb.title = 'close (F9 hides the rail)'; cb.onclick = close; flyHead.appendChild(cb);
    flyBody.textContent = '';
    try { S.build(flyBody); } catch (err) { note(flyBody, 'this section failed to build: ' + (err && err.message), 'wr-warn'); console.error(err); }
    fly.hidden = false; fly.classList.toggle('wide', !!UI.wide);
    flyBody.scrollTop = top;
    for (const b of rail.querySelectorAll('.wrBtn')) b.classList.toggle('on', b.dataset.k === k);
    if (!tick) tick = setInterval(() => { if (fly && !fly.hidden) for (const f of live) { try { f(); } catch (e) {} } }, 500);
  }
  function close() { if (tick) { clearInterval(tick); tick = 0; } if (fly) fly.hidden = true; if (rail) for (const b of rail.querySelectorAll('.wrBtn')) b.classList.remove('on'); }
  function show(on) {
    if (!rail) build();
    UI.shown = on; saveUI();
    rail.style.display = on ? '' : 'none';
    if (!on) close(); else if (!fly || fly.hidden) open(UI.sec || 'cover');
  }
  window.addEventListener('keydown', e => {
    if (e.code !== 'F9') return;
    e.preventDefault(); e.stopImmediatePropagation();
    show(!(rail && rail.style.display !== 'none' && UI.shown));
  }, true);

  // THE LOOK AT BOOT: once the world is up, the defaults are taken, then this browser's look put back
  let bootTries = 0;
  const boot = () => {
    if ((!ready() || !BIO()) && ++bootTries < 400) { setTimeout(boot, 700); return; }   // ~5 min, then whatever there is (the analytic world has no island)
    if (!WF()) return;
    takeDefaults();
    const L = lsGet(LOOK_KEY, null);
    if (L) { try { applyLook(L, false); } catch (e) { console.warn('world rail: the saved look did not apply: ' + (e && e.message)); } }
    if (UI.shown) { build(); rail.style.display = ''; }
  };
  setTimeout(boot, 1500);

  const CSS = `
#ui #wrRail { position:absolute; right:22px; top:50%; transform:translateY(-50%); display:flex; flex-direction:column; gap:4px; padding:6px;
  max-height:calc(100% - 44px); overflow-y:auto; scrollbar-width:none; z-index:6; }
#ui #wrRail .wr-rhead { font:600 8px/1 'IBM Plex Sans'; letter-spacing:.14em; text-transform:uppercase; color:var(--ed-faint); text-align:center; padding:4px 0 6px; border-bottom:1px solid var(--ed-hair); margin-bottom:2px; }
body.premOpen #ui #wrRail, body.premOpen #ui #wrFly { display:none !important; }
#ui #wrFly { position:absolute; right:92px; top:18px; bottom:18px; width:400px; display:flex; flex-direction:column; z-index:20;
  background:var(--ed-plate); border:1px solid var(--ed-border); border-radius:9px; backdrop-filter:blur(16px) saturate(1.15); -webkit-backdrop-filter:blur(16px) saturate(1.15); }
#ui #wrFly.wide { width:600px; }
#ui #wrFly[hidden] { display:none; }
#ui #wrFly .wr-head { display:flex; align-items:center; gap:6px; padding:10px 12px 8px; border-bottom:1px solid var(--ed-hair); }
#ui #wrFly .wr-ht { flex:1; min-width:0; display:flex; flex-direction:column; gap:2px; }
#ui #wrFly .wr-ht b { font:600 11px/1.2 'IBM Plex Sans'; letter-spacing:.14em; text-transform:uppercase; }
#ui #wrFly .wr-ht span { font-size:10.5px; color:var(--ed-faint); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
#ui #wrFly .wr-hb { background:var(--ed-btn-bg); border:1px solid var(--ed-btn-bd); color:var(--ed-dim); border-radius:5px; font:500 11px/1 'IBM Plex Sans'; padding:5px 7px; cursor:pointer; }
#ui #wrFly .wr-hb:hover { color:var(--ed-ink); }
#ui #wrFly .wr-body { flex:1; overflow-y:auto; padding:10px 12px 16px; scrollbar-width:thin; scrollbar-color:var(--ed-off) transparent; scrollbar-gutter:stable; font-size:11.5px; }
#ui #wrFly .wr-card { border:1px solid var(--ed-hair); border-radius:7px; margin:0 0 8px; background:rgba(0,0,0,.08); }
#ui #wrFly .wr-card .wr-card { background:rgba(255,255,255,.02); margin:6px 0; }
#ui #wrFly .wr-ch { display:flex; align-items:baseline; gap:8px; padding:7px 9px; cursor:pointer; user-select:none; }
#ui #wrFly .wr-ch::before { content:'\\25BE'; color:var(--ed-faint); font-size:9px; width:8px; }
#ui #wrFly .wr-card.shut > .wr-ch::before { content:'\\25B8'; }
#ui #wrFly .wr-ct { font:600 10px/1.2 'IBM Plex Sans'; letter-spacing:.1em; text-transform:uppercase; color:var(--ed-acc); }
#ui #wrFly .wr-cs { font-size:10px; color:var(--ed-faint); margin-left:auto; text-align:right; }
#ui #wrFly .wr-cb { padding:2px 9px 9px; }
#ui #wrFly .wr-card.shut > .wr-cb { display:none; }
#ui #wrFly .wr-r { display:grid; grid-template-columns:96px 1fr auto; align-items:center; gap:8px; min-height:22px; }
#ui #wrFly .wr-r > label { color:var(--ed-dim); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
#ui #wrFly .wr-r > label.wr-def { cursor:default; }
#ui #wrFly .wr-r > label.wr-def:hover { color:var(--ed-ink); }
#ui #wrFly .wr-r > .fpills { grid-column:2 / 4; }
#ui #wrFly .wr-r > .wr-sel { grid-column:2 / 4; }
#ui #wrFly .wr-o { min-width:52px; width:72px; text-align:right; color:var(--ed-ink); font:inherit; font-size:10.5px; cursor:text; background:transparent; border:1px solid transparent; border-radius:3px; padding:0 2px; }
#ui #wrFly .wr-o:hover { border-color:var(--ed-line, rgba(127,127,127,.35)); }
#ui #wrFly .wr-o:focus { outline:none; border-color:var(--ed-acc, #6aa0ff); background:var(--ed-bg2, rgba(127,127,127,.12)); }
#ui #wrFly .wr-sel { width:100%; background:rgba(0,0,0,.25); color:var(--ed-ink); border:1px solid var(--ed-btn-bd); border-radius:5px; font:inherit; padding:3px 4px; }
#ui #wrFly .wr-sel option { background:#201d1a; }
#ui #wrFly .wr-col { width:40px; height:20px; border:1px solid var(--ed-btn-bd); background:none; padding:0; border-radius:4px; }
#ui #wrFly .wr-note { color:var(--ed-faint); font-size:10.5px; line-height:1.4; margin:5px 0 3px; }
#ui #wrFly .wr-note.wr-warn { color:var(--ed-warn); }
#ui #wrFly .wr-pills { display:flex; flex-wrap:wrap; gap:4px; margin:3px 0; }
#ui #wrFly .wr-small .pill, #ui #wrFly .pill.wr-small { font-size:9px; padding:4px 6px; }
#ui #wrFly .wr-acts { display:flex; flex-wrap:wrap; gap:5px; margin:6px 0 2px; }
/* the layers */
#ui #wrFly .wr-layers { display:flex; flex-direction:column; gap:3px; }
#ui #wrFly .wr-layer { display:grid; grid-template-columns:24px 40px 1fr auto; gap:7px; align-items:center; padding:5px; border-radius:6px; background:rgba(255,255,255,.035); border:1px solid transparent; }
#ui #wrFly .wr-layer.off { opacity:.5; }
#ui #wrFly .wr-layer.off .wr-eye svg { opacity:.3; }
#ui #wrFly .wr-eye { background:none; border:0; color:var(--ed-ink); cursor:pointer; padding:0; }
#ui #wrFly .wr-eye svg { width:17px; height:17px; fill:none; stroke:currentColor; stroke-width:1.3; }
#ui #wrFly .wr-lthumb { width:38px; height:38px; border-radius:4px; overflow:hidden; border:1px solid var(--ed-border); background:#111; }
#ui #wrFly .wr-lthumb canvas { width:100%; height:100%; display:block; object-fit:cover; image-rendering:pixelated; }
#ui #wrFly .wr-lname { font-weight:600; font-size:11px; }
#ui #wrFly .wr-lsub { color:var(--ed-faint); font-size:9.5px; line-height:1.3; }
#ui #wrFly .wr-lctl { display:flex; gap:6px; align-items:center; margin-top:3px; }
#ui #wrFly .wr-lctl .wr-sel { width:92px; flex:none; padding:1px 2px; font-size:10px; }
#ui #wrFly .wr-lctl .frng { flex:1; }
#ui #wrFly .wr-solo { font-size:9px; padding:4px 6px; }
/* the map */
#ui #wrFly .wr-map { position:relative; margin:4px 0; cursor:crosshair; border-radius:6px; overflow:hidden; border:1px solid var(--ed-border); background:#0b0f18; }
#ui #wrFly .wr-mapc, #ui #wrFly .wr-mapo { display:block; width:100%; height:auto; image-rendering:pixelated; }
#ui #wrFly .wr-mapo { position:absolute; left:0; top:0; }
#ui #wrFly .wr-maptip { position:absolute; left:6px; bottom:5px; font-size:10px; color:#fff; pointer-events:none; }
#ui #wrFly .wr-legend { display:grid; grid-template-columns:repeat(auto-fill, minmax(112px, 1fr)); gap:3px; margin:4px 0 6px; }
#ui #wrFly .wr-leg, #ui #wrFly .wr-chip { display:flex; align-items:center; gap:6px; background:rgba(255,255,255,.04); border:1px solid var(--ed-hair); border-radius:5px; color:var(--ed-ink); font:inherit; font-size:10.5px; padding:4px 6px; cursor:pointer; text-align:left; }
#ui #wrFly .wr-leg:hover, #ui #wrFly .wr-chip:hover { border-color:var(--ed-btn-bd); }
#ui #wrFly .wr-leg em { margin-left:auto; font-style:normal; color:var(--ed-faint); font-size:9.5px; }
#ui #wrFly .wr-sw { width:11px; height:11px; border-radius:3px; flex:none; box-shadow:inset 0 0 0 1px rgba(255,255,255,.25); }
#ui #wrFly .wr-swbig { width:30px; height:30px; border-radius:6px; }
#ui #wrFly .wr-chips { display:flex; flex-wrap:wrap; gap:4px; margin-bottom:8px; }
#ui #wrFly .wr-chip.on { background:var(--ed-acc); color:var(--ed-acc-ink); text-shadow:none; }
#ui #wrFly .wr-thead { display:flex; align-items:center; gap:10px; margin:2px 0 8px; }
#ui #wrFly .wr-thead > div { flex:1; }
#ui #wrFly .wr-tname { font:600 15px/1.2 'IBM Plex Sans'; text-transform:capitalize; }
#ui #wrFly .wr-tsub { color:var(--ed-faint); font-size:10.5px; }
#ui #wrFly .wr-tabs { display:flex; gap:0; margin:4px 0 8px; border-bottom:1px solid var(--ed-hair); }
#ui #wrFly .wr-tab { flex:1; background:none; border:0; border-bottom:2px solid transparent; color:var(--ed-dim); font:600 10px/1 'IBM Plex Sans'; letter-spacing:.12em; text-transform:uppercase; padding:8px 0; cursor:pointer; }
#ui #wrFly .wr-tab.on { color:var(--ed-ink); border-bottom-color:var(--ed-acc); }
/* the species */
#ui #wrFly .wr-species { display:grid; grid-template-columns:1fr; gap:6px; }
#ui #wrFly.wide .wr-species { grid-template-columns:1fr 1fr; }
#ui #wrFly .wr-species.wr-mini { grid-template-columns:1fr 1fr; }
#ui #wrFly .wr-spc { border:1px solid var(--ed-hair); border-radius:6px; background:rgba(255,255,255,.03); padding:6px; }
#ui #wrFly .wr-spt { display:flex; gap:8px; align-items:flex-start; }
#ui #wrFly .wr-spimg { width:56px; height:56px; border-radius:5px; background:radial-gradient(circle at 50% 35%, #4a5361, #1c2027); flex:none; }
#ui #wrFly .wr-mini .wr-spimg { width:44px; height:44px; }
#ui #wrFly .wr-spn { flex:1; min-width:0; }
#ui #wrFly .wr-spn b { display:block; font-size:11px; text-transform:capitalize; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
#ui #wrFly .wr-kind { display:inline-block; margin-top:2px; font-size:8.5px; letter-spacing:.1em; text-transform:uppercase; color:var(--ed-acc-ink); background:var(--ed-acc); border-radius:3px; padding:1px 4px; text-shadow:none; }
#ui #wrFly .wr-cred { color:var(--ed-faint); font-size:9.5px; margin-top:2px; }
#ui #wrFly .wr-x { background:none; border:0; color:var(--ed-faint); font-size:16px; line-height:1; cursor:pointer; padding:0 2px; }
#ui #wrFly .wr-x:hover { color:var(--ed-bad); }
#ui #wrFly .wr-spb { margin-top:4px; }
#ui #wrFly .wr-spb .wr-r { grid-template-columns:76px 1fr auto; }
#ui #wrFly .wr-add { margin-top:6px; }
/* the ground slots */
#ui #wrFly .wr-slots { display:grid; grid-template-columns:repeat(3, 1fr); gap:6px; }
#ui #wrFly .wr-slot { display:flex; flex-direction:column; gap:4px; min-width:0; }
#ui #wrFly .wr-slotimg { width:100%; aspect-ratio:1; height:auto; border-radius:5px; border:1px solid var(--ed-border); }
#ui #wrFly .wr-slot.wr-inh .wr-slotimg { opacity:.45; border-style:dashed; }
#ui #wrFly .wr-slotl { font-size:9.5px; color:var(--ed-faint); letter-spacing:.08em; text-transform:uppercase; }
#ui #wrFly .wr-slotr { display:flex; align-items:center; gap:4px; }
#ui #wrFly .wr-slotr .wr-o { min-width:36px; }
/* the library */
#ui #wrFly .wr-lib { display:grid; grid-template-columns:repeat(3, 1fr); gap:6px; }
#ui #wrFly .wr-lib.wide { grid-template-columns:repeat(5, 1fr); }
#ui #wrFly .wr-libc { cursor:pointer; border:1px solid var(--ed-hair); border-radius:6px; padding:4px; background:rgba(255,255,255,.03); min-width:0; }
#ui #wrFly .wr-libc.on { border-color:var(--ed-acc); box-shadow:0 0 0 1px var(--ed-acc); }
#ui #wrFly .wr-libc canvas { width:100%; aspect-ratio:1; height:auto; display:block; border-radius:4px; }
#ui #wrFly .wr-libn { font-weight:600; font-size:10.5px; margin-top:3px; }
#ui #wrFly .wr-libm { color:var(--ed-faint); font-size:9px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
/* the set editor */
#ui #wrFly .wr-sedit { display:flex; flex-direction:column; gap:8px; }
#ui #wrFly.wide .wr-sedit { flex-direction:row; align-items:flex-start; }
#ui #wrFly .wr-prev { display:flex; flex-direction:column; gap:4px; flex:none; }
#ui #wrFly .wr-pimg { width:220px; height:220px; border-radius:6px; border:1px solid var(--ed-border); cursor:crosshair; align-self:center; }
#ui #wrFly .wr-hbar { width:220px; height:14px; border-radius:3px; align-self:center; }
#ui #wrFly .wr-sctl { flex:1; min-width:0; }
#ui #wrFly .wr-sub { margin-top:6px; }
#ui #wrFly .wr-subh { font:600 9.5px/1 'IBM Plex Sans'; letter-spacing:.12em; text-transform:uppercase; color:var(--ed-faint); margin:4px 0; }
/* the export */
#ui #wrFly .wr-diff { max-height:300px; overflow:auto; font:10px/1.4 ui-monospace, Consolas, monospace; }
#ui #wrFly .wr-dr { display:grid; grid-template-columns:1fr 70px 70px; gap:6px; border-bottom:1px solid var(--ed-hair); padding:2px 0; }
#ui #wrFly .wr-dp { word-break:break-all; color:var(--ed-dim); }
#ui #wrFly .wr-dw { color:var(--ed-faint); text-decoration:line-through; overflow:hidden; text-overflow:ellipsis; }
#ui #wrFly .wr-dn { color:var(--ed-acc); overflow:hidden; text-overflow:ellipsis; }
#ui #wrFly .wr-ta { width:100%; min-height:80px; box-sizing:border-box; background:rgba(0,0,0,.25); color:var(--ed-ink); border:1px solid var(--ed-btn-bd); border-radius:5px; font:10px ui-monospace, monospace; }
@media (max-width: 900px) { #ui #wrFly, #ui #wrFly.wide { width:auto; left:12px; right:84px; } #ui #wrRail { right:8px; } }
`;
  // importLook (DROP-JSON, 18 Oct): a world look dropped on the scenery editor - applied whole and kept, as the file row's own import
  W.WORLD_RAIL = { open: k => { show(true); open(k || UI.sec || 'cover'); }, close, show, export: exportAll, apply: applyLook, importLook: o => { applyLook(o, true); saveLook(); }, look: lookNow };
})();
