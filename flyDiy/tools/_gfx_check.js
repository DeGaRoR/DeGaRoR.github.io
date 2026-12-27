#!/usr/bin/env node
// _gfx_check.js — GATE GFX: the graphics settings menu (G286) owns a saved
// choice and applies it to the world's handles - so the menu is tested as a
// contract over those handles, in a vm with stubs for every one of them.
//
//   node tools/_gfx_check.js   -> "GATE GFX: PASS|FAIL", exit 1 on FAIL
//
// 1. every preset resolves every option to one of its named steps
// 2. the pref round-trips: a saved choice is the choice at the next boot
// 3. applying a preset puts the preset's values on every handle
// 4. one option changed under a preset makes it `custom`; picking a
//    preset again rewrites every option
// 5. no pref = medium; a corrupt pref = medium
// 6. a density that does not change never re-grids the fill
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');

let fails = 0;
const ok = (c, msg) => { console.log((c ? '  ok   ' : '  FAIL ') + msg); if (!c) fails++; };

// ---- the stubs: every handle the menu drives, recording what it is told ----
function makeWindow(store) {
  const log = [];
  const rig = { shadowMap: 1024, farShadow: true, floor: 0.30, row: 'sunset' };
  const w = {
    localStorage: {
      getItem: k => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: k => { delete store[k]; },
    },
    requestAnimationFrame: () => 1,
    FLYDIY_AA: { _tier: 'full', setTier(t) { this._tier = t; log.push(['aa', t]); }, tier() { return this._tier; } },
    TREE_FILL: { _ng: 160,   /* gamer's density (THE LADDER 0-5, the user 9 Dec: dense on gamer) */ get() { return this._ng; }, set(ng) { this._ng = ng; log.push(['fill', ng]); return ng; } },
    TREE_LOD: { _b: [10, 30, 30], _c: [0, 0, 0], get() { return this._b.slice(); }, set(b) { this._b = b.slice(); log.push(['bands', b.join('/')]); },
                cap(a) { if (a) { this._c = a.slice(); log.push(['cap', a.join('/')]); } return this._c.slice(); } },   // TREE-CAP (15 Dec): the rung budgets a bands row gives
    WORLD_RIG: { get: () => Object.assign({}, rig),
                 set(o) { Object.assign(rig, o); log.push(['rig', JSON.stringify(o)]); },
                 row(n) { rig.row = n; rig.shadowMap = 2048; rig.floor = 0.30; log.push(['row', n]); } },
    WORLD: { sun: { castShadow: true } },
    log, rig,
  };
  w.window = w;
  return w;
}
function boot(store) {
  const w = makeWindow(store);
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'gfx_settings.js'), 'utf8');
  vm.runInNewContext(src, Object.assign({ window: w, setInterval: () => 0, clearInterval: () => {} }, w));
  return w;
}

// THE ONE TABLE OF DEFAULTS (DEFAULTS-2, A0 16 Dec, the user: "Ensure that Dylan ships with updated defaults for our preset configs"): what
// every preset sets, row by row, as decided. A default that moves in gfx_settings.js without moving here fails by name, so no default
// drifts from a decision again; a decision that moves one changes BOTH, with who decided it and when in the last column
const TABLE = [
  //  row           0 phone     1 laptop    2 retro     3 current   4 gamer     5 ultra     decided
  ['ground',      'plain',    'plain',    'v2b',      'v2c',     'v2c',     'full',     'the user 4 Dec (plain) / via A0 16 Dec (retro quick+; current textured with the bog ponds (WS-364)) / the user 19 Dec: gamer goes to high / the user 23 Dec: "yes switch gamer to medium"'],
  ['scale',       0.5,        1,          1,          1,          1,          1,          'the user 10 Dec: 50 % on the phone only'],
  ['cover',       'off',      'off',      'off',      'lean',     'full',     'full',     'the ladder, the user 9 Dec'],
  ['scenery',     'low',      'low',      'lean',     'full',     'full',     'full',     'the ladder, the user 9 Dec'],
  ['drawDist',    'vis',      'vis',      'vis',      'vis',      'vis',      'full',     'the ladder, the user 9 Dec'],
  ['terrain',     6,          6,          2,          2,          1,          1,          'the ladder, the user 9 Dec'],
  ['aa',          'off',      'msaa4',    'msaa2',    'msaa',     'auto',     'full',     'the ladder; gamer auto, the user 15 Dec; retro light (2x), the user 25 Dec'],
  ['density',     100,        100,        100,        128,        160,        200,        'the user 9 Dec: dense on gamer'],
  ['bands',       'near',     'near',     'mid',      'mid',      'mid80',    'far',      'the ladder, the user 9 Dec; gamer 50 / 80 / 120 m (was 50 / 120 / 120), the user 20 Dec, live (VEG-FAR)'],
  ['shadows',     'off',      'off',      'off',      'near',    'full',    'ultra',    'the ladder, the user 9 Dec; retro off, the user 19 Dec (on for gamer and ultra, if possible current)'],
  ['canopy',      'off',      'off',      'off',      'on',       'on',       'on',       'the ladder, the user 9 Dec'],
  ['rails',       'off',      'off',      'on',       'on',       'on',       'on',       'the ladder, the user 9 Dec'],
  ['poles',       'off',      'off',      'off',      'on',       'on',       'on',       'the ladder, the user 9 Dec'],
  ['glare',       'off',      'off',      'on',       'on',       'on',       'on',       'the ladder, the user 9 Dec'],
  ['sway',        'off',      'off',      'off',      'on',       'on',       'on',       'the ladder, the user 9 Dec'],
  ['mist',        'on',       'on',       'land',     'land',     'banks',    'banks',    'the ladder, the user 9 Dec'],
  ['clouds',      'off',      'half',     'half',     'half',     'half',     'full',     'the user 4 Dec'],
  ['water',       'simple',   'simple',   'simple',   'simple',   'simple',   'full',     'the ladder, the user 9 Dec'],
  ['mirror',      'off',      'off',      'off',      'auto',     'auto',     'auto',     'the user 13 Oct and 9 Dec'],
  ['lighting',    'sunset',   'sunset',   'sunset',   'sunset',   'sunset',   'sunset',   ''],
  ['tone',        'cineon',   'cineon',   'cineon',   'cineon',   'cineon',   'cineon',   'the user 13 Sep'],
  ['exposure',    1,          1,          1,          1,          1,          1,          ''],
  ['colour',      'managed',  'managed',  'managed',  'managed',  'managed',  'managed',  'the user 13 Sep'],
  ['bloom',       'off',      'soft',     'soft',     'soft',     'soft',     'soft',     'the ladder, the user 9 Dec'],
  ['look',        'off',      'off',      'off',      'off',      'off',      'off',      'the user 9 Dec'],
  ['lens',        'off',      'off',      'off',      'off',      'off',      'off',      'the user 9 Dec'],
  ['rays',        'off',      'off',      'on',       'on',       'on',       'on',       'the user 9 Dec'],
  ['eye',         'off',      'off',      'off',      'off',      'off',      'off',      'the user 9 Dec'],
  ['compositing', 'linear',   'linear',   'linear',   'linear',   'linear',   'linear',   ''],
  // ...and what an 'auto' row resolves to on each (the rows below are in no preset's own list)
  ['(frame rate)', 30,        30,         30,         30,         30,         'auto',     'G1295'],
  ['(road and runway detail)', 'min', 'min', 'min',   'min',      'min',      'full',     'the user 16 Dec: minimal up to gamer, full on ultra'],
  ['(lighter pictures)', false, true,     true,       false,      false,      false,      'the user 20 Dec: yes for Laptop and Retro, the others after a look at them (MEM-PRESETS)'],
  ['(strip bump detail)', 'x4', 'x4',     'x4',       'x2',       'x1',       'x1',       'WS-298'],
  ['(far rocks and mud)', 'plain', 'plain', 'lean',   'lean',     'full',     'full',     'current and gamer as before 16 Dec; retro: A0 16 Dec, the user still to confirm it on the pictures'],
], TIERS = ['laptop', 'potato', 'retro', 'current', 'gamer', 'ultra'];
// the rows no preset sets: one default for everyone
const FREE = { fmist: 'on', rain: 'auto', lawn: 'auto', pavlod: 'auto', pavdetail: 'auto', bumps: 'auto', treecap: 'auto', fieldSparse: 0.1, fieldClumps: 3, fieldWide: 0.35,
  rockLook: 'new', rockTex: 'cliff', planeMat: 'auto', farTrees: 'auto', litePics: 'auto', debrisLook: 'classic', lakeReach: 'near', mirPlants: 'off', covReach: 1, town: 'all', ctlstrip: 'on', lessons: 'on', evenwait: 'off',
  cabinOut: 'simple', stripStones: 'normal' };   // (stripStones: WS-873, the user 1 Jan 2027) WS-299, the user 15 Dec: "it gets a graphics option"; their yes: 16 Dec 20:39, "totally OK, can't see the difference"
const FROZEN = {}; TIERS.forEach((p, i) => { const r = FROZEN[p] = {}; for (const row of TABLE) if (row[0][0] !== '(') r[row[0]] = row[i + 1]; });

console.log('GATE GFX');
// 1. the presets are complete
{
  const w = boot({});
  const G = w.GFX;
  let complete = true;
  for (const p in G.PRESETS) for (const o of G.OPTIONS) if (!o.free)
    if (!o.steps.some(s => s.v === G.PRESETS[p][o.k])) { complete = false; console.log('    ' + p + '.' + o.k + ' = ' + G.PRESETS[p][o.k] + ' is not a step'); }
  ok(complete, 'every preset resolves every option to a named step (' + Object.keys(G.PRESETS).length + ' presets, ' + G.OPTIONS.filter(o => !o.free).length + ' options; the free ones apart)');
}
// 1a. THE FRAME RATE (G586) is a FREE option: no preset's options carry it, and picking a cap leaves the preset what it
// was. G1295 (EVEN-30): its DEFAULT follows the preset - a hard 30 on every preset but ultra (auto) - until the player picks
// one; an old pref's 'auto' (the old default) takes the preset's, an old 60 / 30 / uncapped stays the player's
{
  const w = boot({});
  const G = w.GFX, o = G.OPTIONS.find(x => x.k === 'fps');
  ok(!!o && o.free && o.steps.map(x => x.v).join(',') === 'auto,60,30,off' && Object.keys(G.PRESETS).every(p => !('fps' in G.PRESETS[p])),
     'the frame rate: auto / 60 / 30 / uncapped, set by no preset');
  ok(G.get().fps === 30, "the frame rate's default is 30 on gamer (" + G.get().fps + ')');
  ok(G.set('preset', 'ultra').fps === 'auto' && G.set('preset', 'potato').fps === 30 && G.set('preset', 'current').fps === 30,
     'picking a preset brings its frame rate: ultra auto, the others 30');
  G.set('preset', 'gamer');
  const before = G.get().preset;
  const after = G.set('fps', 60);
  ok(after.fps === 60 && after.preset === before && after.fpsOwn === true, 'a 60 cap leaves the preset ' + before + ' (' + after.preset + ') and is the player’s');
  ok(G.set('preset', 'ultra').fps === 60 && G.set('preset', 'retro').fps === 60, "the player's frame rate survives a preset pick");
  const w2 = boot({ 'flydiy.gfx': JSON.stringify({ preset: 'gamer', pv: 3, fps: 'bogus' }) });
  ok(w2.GFX.get().fps === 30, 'a stored frame rate that is not a step reads the preset’s (30 on gamer: ' + w2.GFX.get().fps + ')');
  const m = (st, want, what) => { const g = boot({ 'flydiy.gfx': JSON.stringify(st) }).GFX.get(); ok(g.fps === want, what + ' (' + g.fps + ')'); };
  m({ preset: 'gamer', pv: 6, fps: 'auto' }, 30, "pv 6: gamer's stored 'auto' (the old default) becomes 30");
  m(Object.assign({}, G.PRESETS.ultra, { preset: 'ultra', pv: 6, fps: 'auto' }), 'auto', "pv 6: ultra's stored 'auto' stays auto");
  m({ preset: 'custom', pv: 6, fps: 'auto', aa: 'full', density: 200 }, 30, "pv 6: a custom mix's 'auto' becomes 30 (the user's near-ultra)");
  m({ preset: 'gamer', pv: 6, fps: 60 }, 60, 'pv 6: a stored 60 stays (the player’s)');
  m({ preset: 'gamer', pv: 6, fps: 'off' }, 'off', 'pv 6: a stored uncapped stays');
  m({ preset: 'gamer', pv: 7, fps: 'auto', fpsOwn: true }, 'auto', 'pv 7: a picked auto stays');
  m({ preset: 'ultra', pv: 2 }, 'auto', 'an old pref on ultra (no frame rate stored) reads auto');
}
// 1b. the five tiers (PERF 2026-09-23): named, labelled, gamer the default, and gamer IS the medium of before
{
  const w = boot({});
  const G = w.GFX;
  // (G1524, POTATO-DEEP: the laptop rung under potato - six tiers)
  ok(Object.keys(G.PRESETS).join(',') === 'laptop,potato,retro,current,gamer,ultra' && G.DEFAULT === 'gamer',
     'six tiers, laptop .. ultra, gamer the default (' + Object.keys(G.PRESETS).join(',') + ')');
  const OLD_MEDIUM = { ground: FROZEN.gamer.ground, terrain: 1, scale: 1, drawDist: 'vis', aa: 'msaa', density: 128, bands: 'near', shadows: 'full', canopy: 'on', rails: 'on', poles: 'on', lighting: 'sunset', tone: 'cineon', exposure: 1, colour: 'managed', glare: 'on', sway: 'on', mist: 'land', clouds: 'half', bloom: 'off', look: 'off', lens: 'off', rays: 'off', ao: 'off', eye: 'off', compositing: 'linear', water: 'simple', mirror: 'off' };
  OLD_MEDIUM.aa = 'msaa'; // USER 4 Dec: the new base of the ladder; LADDER-1 (the user 9 Dec): gamer back to smooth (8x, no supersample)
  OLD_MEDIUM.aa = 'auto'; // AA-AUTO (the user 15 Dec ~11:50 via A0: "yes, 4x auto on gamer at 5K, keep 8x selectable"): gamer's 'auto' = 8x up to 2560 x 1440, 4x above
  OLD_MEDIUM.shadows = FROZEN.gamer.shadows;   // DEFAULTS-2 (the user via A0, 16 Dec): gamer's ground and shadows are the one table's
  OLD_MEDIUM.mirror = 'auto';   // G2830 (WATER-STEADY, the user 13 Oct: AUTO the default on gamer and ultra - master's behaviour)
  OLD_MEDIUM.cover = 'full'; OLD_MEDIUM.scenery = 'full';   // G570's rows: gamer keeps the whole of both
  OLD_MEDIUM.bloom = 'soft';   // the default look (2026-09-23): the soft bloom from 'current' up
  OLD_MEDIUM.density = 160; OLD_MEDIUM.mist = 'banks'; OLD_MEDIUM.rays = 'on';   // THE LADDER 0-5 (the user 9 Dec: "we could do dense on gamer"; the mist more generous; sun rays "if we can have them, we should")
  OLD_MEDIUM.bands = 'mid80';   // (VEG-FAR, the user 20 Dec, live: the half-foliage rung back from 80 m; was 'mid')   // G1113 'minimum', G1114.2 'mid': gamer's trees whole to 50 m, the light rung to 120 m (TREES-NEAR, the user's call)
  ok(G.OPTIONS.every(o => G.PRESETS.gamer[o.k] === OLD_MEDIUM[o.k]), 'USER 4 Dec + LADDER-1: gamer retains its full option pin; AA-AUTO (the user 15 Dec): its AA is auto (8x, 4x above 2560 x 1440)');
  const w2 = boot({ 'flydiy.gfx': JSON.stringify(Object.assign({ preset: 'medium' }, OLD_MEDIUM)) });
  ok(w2.GFX.get().preset === 'gamer', 'a choice saved as medium reads as gamer');
  ok(Object.keys(G.PRESETS).every(p => G.PRESET_LABEL[p]), 'every tier has its label');
  // the pv migration (G528, G551): an old pref ON a preset is that preset as it is now; an old custom mix keeps its options
  const w3 = boot({ 'flydiy.gfx': JSON.stringify({ preset: 'medium', scale: 1, bloom: 'off', aa: 'msaa', density: 128 }) });
  ok(w3.GFX.get().preset === 'gamer' && w3.GFX.get().scale === 1 && w3.GFX.get().bloom === 'soft', 'an old pref saved on medium reads as today\'s gamer (100 %, soft bloom)');
  const w4 = boot({ 'flydiy.gfx': JSON.stringify({ preset: 'custom', scale: 1, lighting: 'alps', density: 200 }) });
  ok(w4.GFX.get().scale === 1 && w4.GFX.get().lighting === 'alps' && w4.GFX.get().density === 200, 'an old custom mix keeps its options');
  const w5 = boot({ 'flydiy.gfx': JSON.stringify(Object.assign({}, OLD_MEDIUM, { preset: 'gamer', pv: 2, scale: 'auto' })) });
  ok(w5.GFX.get().preset === 'gamer' && w5.GFX.get().scale === 1, 'a pref saved on G528\'s gamer (auto by default) reads as today\'s gamer at 100 %');
  const w6 = boot({ 'flydiy.gfx': JSON.stringify({ preset: 'custom', pv: 3, scale: 'auto' }) });
  ok(w6.GFX.get().scale === 'auto', 'a current pref\'s auto is the player\'s choice and stays');
  ok(Object.keys(G.PRESETS).every(p => G.PRESETS[p].scale !== 'auto'), 'no tier turns the auto render scale on: it is the player\'s option (G551)');
  ok(G.OPTIONS.find(o => o.k === 'scale').steps.some(st => st.v === 'auto'), 'the auto render scale is in the menu');
  ok(typeof G.autoTier === 'undefined', 'no first-launch tier probe (G551: start in standard, no wait)');
}
// 5. no pref, corrupt pref
{
  const w = boot({});
  ok(w.GFX.get().preset === 'gamer', 'no pref boots on gamer (the default tier)');
  const w2 = boot({ 'flydiy.gfx': '{not json' });
  ok(w2.GFX.get().preset === 'gamer', 'a corrupt pref boots on gamer');
  const w3 = boot({ 'flydiy.gfx': JSON.stringify({ preset: 'custom', pv: 11, aa: 'nope', density: 5 }) });   // a current pref (pv 2) with values no step has
  ok(w3.GFX.get().aa === 'auto' && w3.GFX.get().density === 160, 'unknown steps in the pref fall back to gamer’s (THE LADDER 0-5, the user 9 Dec: dense forest; AA-AUTO, the user 15 Dec: gamer auto AA)');
}
// 3 + 4. applying, and custom
{
  const store = {};
  const w = boot(store);
  const G = w.GFX;
  G.onWorld();
  // DEFAULTS-2: the far cascade and the world's own shadows by the one table's shadows row for gamer (full: both on, as it was; near: both off)
  const farOn = { near: false, full: true }[FROZEN.gamer.shadows];
  ok(w.FLYDIY_AA.tier() === 'msaa' && w.rig.shadowMap === 2048 && w.rig.farShadow === farOn && w.rig.worldShadow === farOn && w.rig.floor === 0.30,
     'USER 4 Dec + LADDER-1 (the user 9 Dec): gamer at boot: smooth (8x, no supersample), 2048 map, far cascade and world shadows ' + (farOn ? 'on' : 'off') + ', floor on');
  const nBefore = w.log.filter(e => e[0] === 'fill').length;
  ok(nBefore === 0, 'the boot did not re-grid a fill already at gamer’s density (' + nBefore + ' re-grids)');
  G.set('preset', 'retro');
  ok(w.FLYDIY_AA.tier() === 'msaa2' && w.TREE_FILL.get() === 100 && w.TREE_LOD.get().join('/') === '50/120/120' &&
     w.rig.farShadow === false && w.rig.floor === 1.0 && w.WORLD.sun.castShadow === false,
     'USER 4 Dec + THE LADDER 0-5 + 19 Dec (retro without shadows) + 25 Dec (retro 2x): retro uses light AA (2x), 100 fill, near trees, no shadows, no cascade and floor off; the sun casts none');
  ok(w.TREE_LOD.cap().join('/') === '2000000/3000000/2000000', 'TREE-CAP (A0 15 Dec): the mid bands row gives its rung budgets 2 / 3 / 2 M (' + w.TREE_LOD.cap().join('/') + ')');
  G.set('shadows', 'near');
  ok(G.get().preset === 'custom' && w.WORLD.sun.castShadow === true && w.rig.shadowMap === 2048, 'one option changed under a preset makes it custom (near shadows on retro: the sun casts again)');
  G.set('shadows', 'off');
  ok(w.WORLD.sun.castShadow === false && w.rig.farShadow === false, 'shadows off: the sun stops casting and the cascade is off');
  G.set('preset', 'ultra');
  const s = G.get();
  ok(s.preset === 'ultra' && s.shadows === 'ultra' && s.aa === 'full' && s.density === 200,
     'picking a preset again rewrites every option');
  ok(w.WORLD.sun.castShadow === true && w.rig.shadowMap === 4096 && w.TREE_FILL.get() === 200 && w.FLYDIY_AA.tier() === 'full',
     'ultra: the sun casts again, 4096 map, 200, smoothest');
  ok(w.TREE_LOD.get().join('/') === '60/270/270' && w.TREE_LOD.cap().join('/') === '1000000/3000000/2000000',
     'TREE-CAP (A0 15 Dec, the user\'s 5K log): the far row keeps its edges 60/270/270 and caps its rungs at 1 / 3 / 2 M triangles (' + w.TREE_LOD.cap().join('/') + ')');
  G.set('treecap', 'off');
  ok(w.TREE_LOD.cap().join('/') === '0/0/0' && G.get().preset === 'ultra' && w.TREE_LOD.get().join('/') === '60/270/270',
     'TREE-CAP (A0 15 Dec): the tree budget row off draws the bands row as set (no budget), a free row: the preset stays ultra');
  G.set('treecap', 'auto');
  ok(w.TREE_LOD.cap().join('/') === '1000000/3000000/2000000', 'TREE-CAP: the tree budget row back on auto gives the far row its budget again');
  // RE-PINNED 12 Dec (NO-SKY, the user 12 Dec: the alps lighting "very old sandbox, to be properly retired"): the 'lighting'
  // row left the menu; a stored or set 'alps' is IGNORED - off an island the rig stays on the world's golden hour, the
  // shadow choice untouched (was: the row change re-asserted the shadows over the alps row's own)
  G.set('lighting', 'alps');
  ok(w.rig.row === 'sunset' && w.rig.shadowMap === 4096, 'a retired lighting value changes nothing: the rig stays sunset, the shadow choice stands');
  // 2. the pref round-trips
  const w2 = boot(store);
  const t = w2.GFX.get();
  ok(t.shadows === 'ultra' && t.density === 200,   // (NO-SKY 12 Dec: the lighting no longer part of the saved choice)
     'the saved choice is the choice at the next boot (' + JSON.stringify(t) + ')');
  w2.GFX.onWorld();
  ok(w2.rig.row === 'sunset' && w2.TREE_FILL.get() === 200 && w2.FLYDIY_AA.tier() === 'full', 'and it is applied to the handles at that boot');
}
// 6. the restart contract is stated
{
  const w = boot({});
  const r = w.GFX.restart();
  ok(r.anything === 'no restart' && Object.keys(r).length >= 7, 'every option states what changing it costs; nothing needs a restart');
}

// 7. G760: THE GROUPS - the rails' folds (the user: "The graphics option is too long and lacks structure"). Every
//    option in exactly one of the seven groups PLAYTEST-2026-09-26 §3 names, and NO ROW LOST: the rows (and every
//    pill under them) the menu mounts as the one flat list it was, counted, against the rows the grouped menu mounts
//    with every fold open plus the three rows the hosts now place themselves (the map, the fps meter, the flight log)
{
  // the 32 options of the menu the day it was regrouped (base 5d55dbf) - a row that leaves OPTIONS fails here
  // RE-PINNED 7 Dec (PERF-LEAD, WS-249, the user 7 Dec: "remove the ambient occlusion option from the graphic options, it fails"): 'ao' left OPTIONS by the user's ruling - 31 now; no other row moved
  const BASE = ['fps', 'aa', 'scale', 'density', 'bands', 'shadows', 'canopy', 'glare', 'sway', 'drawDist', 'ground', 'terrain',
                'mist', 'clouds', 'bloom', 'look', 'lens', 'rays', 'eye', 'cover', 'scenery', 'town', 'rails', 'poles',
                'water', 'mirror', 'compositing', 'tone', 'exposure', 'colour'];
  // RE-PINNED 12 Dec (NO-SKY, the user 12 Dec): 'lighting' (sunset / afternoon, the alps bench's sky) left OPTIONS by the user's ruling - 30 now
  const w = boot({});
  w.FLYDIY_WORLDS = [{ id: 'none', name: 'the analytic world' }, { id: 'jolene', name: 'Jolene' }]; w.FLYDIY_WORLD = 'jolene';
  w.STORAGE = { line: () => 'build x', checkServer: () => Promise.resolve(), measure: () => Promise.resolve(), refresh() {} };
  w.FLIGHT_REC = { mount(b, H) { this.mountMeter(b, H); this.mountLog(b, H); },
                   mountMeter(b, H) { H.row(b, 'fps meter'); H.pills(b, [{ label: 'off' }, { label: 'on' }], () => false, () => {}); },
                   mountLog(b, H) { H.row(b, 'flight log'); H.note(b, ''); H.pills(b, [{ label: 'save log' }, { label: 'previous session' }], () => false, () => {}); } };
  const G = w.GFX;
  const keys = G.OPTIONS.map(o => o.k);
  { // WS-249 (7 Dec): a choice saved with the old row ('ao' on) reads as no row at all - nothing can hand it to the post passes
    const wA = boot({ 'flydiy.gfx': JSON.stringify(Object.assign({}, w.GFX.PRESETS.gamer, { preset: 'custom', pv: 11, ao: 'on' })) });
    ok(!('ao' in wA.GFX.get()) && !keys.includes('ao'), 'WS-249: the ambient occlusion row is gone, and a saved ao: on is dropped on load (the user 7 Dec: it fails)'); }
  ok(BASE.every(k => keys.includes(k)), 'every option of the menu as it was regrouped is still an option (' + BASE.length + ' of ' + keys.length + ')' +
     (BASE.some(k => !keys.includes(k)) ? ' - lost: ' + BASE.filter(k => !keys.includes(k)).join(', ') : ''));
  const inG = [].concat(...G.GROUPS.map(g => g.rows));
  const twice = inG.filter((k, i) => inG.indexOf(k) !== i), none = keys.filter(k => !inG.includes(k)), alien = inG.filter(k => !keys.includes(k));
  ok(!twice.length && !none.length && !alien.length, 'every option in exactly one group' +
     (twice.length ? ' - twice: ' + twice.join(', ') : '') + (none.length ? ' - in none: ' + none.join(', ') : '') + (alien.length ? ' - not an option: ' + alien.join(', ') : ''));
  // THE GRAPHICS SCREEN (the user 9 Dec: "the whole thing well categorised, the water options unified (simple, auto and full, no need
  // for 2 rows)"): every option on exactly one of its pages - 'water' stands for the water and its mirror - and the three water
  // choices are the three named pairs; a restart row is badged
  { const S = w.GFX.screen, inS = [].concat(...S.pages().map(c => c.rows)).filter(k => k !== 'water').map(k => k === 'waterDetail' ? 'water' : k);
    const twice = inS.filter((k, i) => inS.indexOf(k) !== i), none = keys.filter(k => !inS.includes(k)), alien = inS.filter(k => !keys.includes(k));
    ok(!twice.length && !none.length && !alien.length, 'the screen: every option on exactly one page' + (twice.length ? ' - twice: ' + twice.join(', ') : '') +
       (none.length ? ' - on none: ' + none.join(', ') : '') + (alien.length ? ' - not an option: ' + alien.join(', ') : ''));
    // MENU-SPLIT (the user, 19 Dec: "possibly split menus having too many options"): a page is read at a glance. A new row past nine
    // goes to a page of its own kind, never to the end of a long one
    const big = S.pages().filter(c => c.rows.length > 9);
    ok(!big.length, 'the screen: no page over nine rows (' + S.pages().map(c => c.label + ' ' + c.rows.length).join(', ') + ')');
    ok(S.WATER.map(x => x.v + '=' + x.set.water + '/' + x.set.mirror).join() === 'simple=simple/off,auto=simple/auto,full=full/auto' &&
       S.waterOf({ water: 'full', mirror: 'auto' }) === 'full' && S.waterOf({ water: 'simple', mirror: 'live' }) === 'custom',
       'the screen: one water row, simple / auto / full (a saved live mirror reads custom)');
    ok(S.restartOf('town') === 'always' && S.restartOf('colour') === 'always' && S.restartOf('fmist') === 'on' && S.restartOf('shadows') === null,
       'the screen: towns and colour management badged restart, the forest mist restart to turn on');
    // Apply: several rows in one go - one save, the preset named again when the rows are a rung's
    const wS = boot({}); wS.GFX.onWorld(); const P = Object.assign({}, wS.GFX.PRESETS.ultra);
    const out = wS.GFX.setMany(P);
    ok(out.preset === 'ultra' && out.build === 'ultra' && out.fps === 'auto' && out.fpsOwn === false && JSON.parse(wS.localStorage.getItem('flydiy.gfx')).preset === 'ultra',
       'the screen: Apply of a whole rung is that rung (' + out.preset + ', its own frame rate ' + out.fps + '), saved'); }
  // CONTROLS-STRIP (the user 16 Nov, "a switch in Graphics > Interface"): the seven, then the eighth fold, `interface`
  ok(G.GROUPS.map(g => g.label).join('|') === 'performance|light & shadows|terrain & vegetation|water|sky|post-fx|town|interface',
     'the seven groups of PLAYTEST-2026-09-26 §3, in its order, then interface (CONTROLS-STRIP): ' + G.GROUPS.map(g => g.label).join(' · '));
  ok(keys.includes('ctlstrip') && G.OPTIONS.find(o => o.k === 'ctlstrip').free && G.get().ctlstrip === 'on' &&
     Object.keys(G.PRESETS).every(p => !('ctlstrip' in G.PRESETS[p])),
     'the controls strip: a free row, on by default, set by no preset (CONTROLS-STRIP)');
  // PAV-FAR-LOD (A0 9 Dec): the far strips' row - free, set by no preset, in the terrain fold. RE-STATED 10 Dec 2026 (AFB39, A0's
  // ruling on map rev 39's 5 M strip triangles): 'auto' by default - coarse only past the distance where it cannot be seen
  ok(keys.includes('pavlod') && G.OPTIONS.find(o => o.k === 'pavlod').free && G.get().pavlod === 'auto' &&
     G.OPTIONS.find(o => o.k === 'pavlod').steps.map(x => x.v).join(',') === 'auto,full,coarse' &&
     Object.keys(G.PRESETS).every(p => !('pavlod' in G.PRESETS[p])),
     'the far strips: a free row, auto by default, full and coarse still there, set by no preset (PAV-FAR-LOD, AFB39)');
  { const far = (pv, p) => boot({ 'flydiy.gfx': JSON.stringify(Object.assign({}, G.PRESETS.gamer, { preset: 'gamer', pv, pavlod: p })) }).GFX.get();
    const a = far(13, 'full'), b = far(13, 'coarse'), c = far(14, 'full');
    ok(a.pavlod === 'auto' && a.pv >= 14 && a.preset === 'gamer' && b.pavlod === 'coarse' && c.pavlod === 'full',
       `...a 'full' saved at pv 13 was the old default and takes auto (${a.pavlod}), a saved coarse stays (${b.pavlod}), a 'full' picked from pv 14 on stays (${c.pavlod})`); }
  // BUMP-DETAIL (WS-298; THE USER 14 Dec via A0): the bump detail ladder - a free row, auto by default, every rung selectable, set by no
  // preset, in the terrain fold, a reload row; 'auto' = x1 on gamer and ultra, x2 on current, x4 on retro, laptop and the phone (potato)
  { const O = G.OPTIONS.find(o => o.k === 'bumps');
    ok(O && O.free && O.reload && G.get().bumps === 'auto' && O.steps.map(x => x.v).join(',') === 'auto,x1,x2,x4' &&
       Object.keys(G.PRESETS).every(p => !('bumps' in G.PRESETS[p])) && G.GROUPS.find(g => g.k === 'terrain').rows.includes('bumps'),
       'the strip bump detail: a free reload row, auto by default, fine / medium / light all selectable, set by no preset, in the terrain fold (WS-298)');
    const rungOf = (preset, bumps, search) => { const st = { 'flydiy.gfx': JSON.stringify(Object.assign({}, G.PRESETS[preset], { preset, pv: 99 }, bumps ? { bumps } : {})) };
      const w = makeWindow(st); if (search) w.location = { search, reload() {} };
      vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'gfx_settings.js'), 'utf8'), Object.assign({ window: w, setInterval: () => 0, clearInterval: () => {} }, w));
      return w.GFX.bumps(); };
    const want = { gamer: 'x1', ultra: 'x1', current: 'x2', retro: 'x4', laptop: 'x4', potato: 'x4' }, got = {};
    for (const p of Object.keys(want)) got[p] = G.PRESETS[p] ? rungOf(p).rung : 'no preset';
    const own = rungOf('gamer', 'x4'), rig = rungOf('ultra', 'x1', '?bumps=x2');
    ok(Object.keys(want).every(p => got[p] === want[p]) && own.rung === 'x4' && own.k === 4 && rig.rung === 'x2' && rig.k === 2,
       'auto picks the rung by the preset (' + Object.keys(got).map(p => p + ' ' + got[p]).join(', ') + '); a player\'s pick stays (gamer + light: ' + own.rung + '); ?bumps= rigs over the row (' + rig.rung + ')'); }
  // PAVE-MIN + DEFAULTS-1 (THE USER via A0, 16 Dec, after the full / min pictures: min on every preset but ultra, full on ultra, all three
  // stay in the menu): road and runway detail - a free reload row, 'auto' by the preset (a custom mix: its build preset's); a pick stays;
  // ?pavdetail= rigs over it; a change reloads the page only when the rung this load compiled differs
  { const O = G.OPTIONS.find(o => o.k === 'pavdetail'), WANT = { laptop: 'min', potato: 'min', retro: 'min', current: 'min', gamer: 'min', ultra: 'full' };
    ok(O && O.free && O.reload && G.get().pavdetail === 'auto' && O.def === 'auto' && O.steps.map(x => x.v).join(',') === 'auto,full,low,min' && O.steps.filter(x => /^(low|min)$/.test(x.v)).every(x => /still feel/.test(x.why)) &&
       Object.keys(G.PRESETS).every(p => !('pavdetail' in G.PRESETS[p])) && G.GROUPS.find(g => g.k === 'terrain').rows.includes('pavdetail'),
       'the road and runway detail: a free reload row, auto by default, full / low / min selectable, set by no preset, its text says the wheels still feel what is not drawn (PAVE-MIN)');
    const at = (preset, pick, search, build) => { const n = { reloads: 0 }, st = { 'flydiy.gfx': JSON.stringify(Object.assign({}, G.PRESETS[build || preset], build ? { scale: 0.85, build } : {}, { preset, pv: 99 }, pick ? { pavdetail: pick } : {})) };
      const w = makeWindow(st); w.location = { search: search || '', reload() { n.reloads++; } };
      vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'gfx_settings.js'), 'utf8'), Object.assign({ window: w, setInterval: () => 0, clearInterval: () => {} }, w));
      return { rung: () => w.GFX.pavdetail().rung, preset: () => w.GFX.get().preset, set: v => w.GFX.set('pavdetail', v), n }; };
    const got = {}; for (const p in G.PRESETS) got[p] = at(p).rung();
    ok(JSON.stringify(got) === JSON.stringify(WANT), 'the road and runway detail by preset: min on every preset but ultra, full on ultra (the user, 16 Dec): ' + JSON.stringify(got));
    const cu = at('custom', null, '', 'ultra'), cg = at('custom', null, '', 'gamer');
    ok(cu.preset() === 'custom' && cu.rung() === 'full' && cg.preset() === 'custom' && cg.rung() === 'min', '...a custom mix takes its build preset\'s (' + cu.rung() + ' from ultra, ' + cg.rung() + ' from gamer)');
    const own = at('gamer', 'full'), rig = at('gamer', 'full', '?pavdetail=low'), live = at('gamer');
    live.set('min'); const same = live.n.reloads; live.set('full');
    ok(own.rung() === 'full' && rig.rung() === 'low' && same === 0 && live.n.reloads === 1 && live.rung() === 'min',
       '...a pick stays (' + own.rung() + '); ?pavdetail= rigs over it (' + rig.rung() + '); a new rung reloads once (' + live.n.reloads + '), the same one never (' + same + ')'); }
  ok(G.GROUPS[0].rows.slice(0, 3).join() === 'fps,scale,aa', 'performance carries the frame rate, the scale and the smoothing (the preset heads it)');
  const collect = grouped => {
    const got = { rows: [], pills: [], secs: [] };
    const el = () => ({ appendChild() {}, classList: { add() {} }, set textContent(v) {}, get isConnected() { return false; } });
    const H = { row: (h, l) => { got.rows.push(l); return el(); }, pills: (h, list) => { for (const o of list) got.pills.push(o.label); return el(); },
                note: () => el() };
    if (grouped) H.section = (h, k) => { got.secs.push(k); return el(); };
    return { got, H };
  };
  w.document = {};
  const A = collect(false); G.mount({}, A.H);
  const B = collect(true); G.mount({}, B.H);
  ok(A.got.pills.includes('Open graphics settings') && B.got.pills.includes('Open graphics settings') &&
    !A.got.rows.includes('preset') && !B.got.rows.includes('preset') && typeof G.screen.open === 'function',
    'the editor and flight rails launch the full-size graphics panel without duplicating its settings');
}

// 8. G1210 (WELCOME, FRIENDLY-WELCOME-BUDGETS.md §3 layer 1): src/viewer/welcome.js's pure half in a vm - the GPU table on
//    sample names, the memory class, the rule (the lower of the two), the device gate's detection on stubbed navigators,
//    the rigs never seeing either screen - and its pick reaching the menu the way ?gfx= does
{
  const wsrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'welcome.js'), 'utf8');
  const ww = { navigator: {} }; ww.window = ww;
  vm.runInNewContext(wsrc, Object.assign({ window: ww }, ww));
  const WL = ww.WELCOME, G0 = boot({}).GFX;
  ok(!!WL && WL.ORDER.join() === Object.keys(G0.PRESETS).join(), "welcome.js's preset order is the menu's (" + (WL && WL.ORDER.join()) + ')');
  ok(!ww.FLYDIY_WELCOME, 'with no document it shows nothing and holds nothing');
  const GPUS = [
    ['ANGLE (Intel, Intel(R) UHD Graphics 620 (0x00005917) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'laptop', 'Intel(R) UHD Graphics 620'],
    ['ANGLE (Intel, Intel(R) HD Graphics 4000 Direct3D11 vs_5_0 ps_5_0, D3D11)', 'laptop'],
    ['Intel(R) Iris(R) Xe Graphics', 'potato'],
    ['Mesa Intel(R) UHD Graphics 630 (CFL GT2)', 'laptop'],
    ['ANGLE (NVIDIA, NVIDIA GeForce GTX 660 (0x000011C0) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'potato', 'NVIDIA GeForce GTX 660'],
    ['NVIDIA GeForce GTX 970/PCIe/SSE2', 'potato'],
    ['ANGLE (NVIDIA, NVIDIA GeForce GTX 980 Ti Direct3D11 vs_5_0 ps_5_0, D3D11)', 'potato'],
    ['Adreno (TM) 650', 'laptop'], ['Mali-G57 MC2', 'laptop'], ['ANGLE (Qualcomm, Adreno (TM) 618, OpenGL ES 3.2)', 'laptop'],
    ['ANGLE (NVIDIA, NVIDIA GeForce GTX 1060 3GB (0x00001C02) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'retro'],
    ['NVIDIA GeForce GTX 1080 Ti', 'retro'], ['GeForce GTX 1660 SUPER', 'retro'],
    ['ANGLE (AMD, Radeon RX 580 Series (0x000067DF) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'retro'], ['AMD Radeon RX 470', 'retro'],
    ['NVIDIA GeForce RTX 2060', 'current'], ['NVIDIA GeForce RTX 2080 Ti', 'current'],
    ['ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 (0x00002504) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'current'], ['NVIDIA GeForce RTX 3060 Ti', 'current'],
    ['NVIDIA GeForce RTX 3070', 'gamer'],
    ['ANGLE (NVIDIA, NVIDIA GeForce RTX 3080 (0x00002206) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'gamer', 'NVIDIA GeForce RTX 3080'],
    ['NVIDIA GeForce RTX 4090', 'gamer'], ['NVIDIA GeForce RTX 4060', 'current'],
    ['AMD Radeon RX 6700 XT', 'current'], ['AMD Radeon RX 6800 XT', 'gamer'], ['AMD Radeon RX 7900 XTX', 'gamer'],
    ['AMD Radeon(TM) Graphics', 'laptop'],
    ['Google SwiftShader', 'potato'], ['ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)', 'potato'],
    ['Apple M2 Pro', 'retro'], ['', 'current'], ['Some Future Card 9000', 'current'],   // (M2 Pro: 'current' as an unknown name until WS-574 read it)
    // FIREFOX-NAME (WS-382): Firefox names a family by one old model, ", or similar" - an RTX 5060 Ti read as a GTX 600-900
    ['ANGLE (NVIDIA, NVIDIA GeForce GTX 980 Direct3D11 vs_5_0 ps_5_0), or similar', 'current', 'NVIDIA GeForce GTX 980, or similar'],
    ['GeForce GTX 980, or similar', 'current'], ['ANGLE (AMD, Radeon R9 200 Series Direct3D11 vs_5_0 ps_5_0), or similar', 'current', 'Radeon R9 200 Series, or similar'],
    ['ANGLE (Intel, Intel(R) HD Graphics 400 Direct3D11 vs_5_0 ps_5_0), or similar', 'laptop'], ['GeForce GTX 480, or similar', 'potato'],
    // LADDER-1 (the user 9 Dec via A0): a laptop part one rung lower than its desktop name; the bench machines (BENCH-MACHINES.md)
    ['ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Laptop GPU (0x00002860) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'current', 'NVIDIA GeForce RTX 4070 Laptop GPU'],
    ['NVIDIA GeForce RTX 3060 Laptop GPU', 'retro'], ['NVIDIA GeForce RTX 4080', 'gamer'],
    ['ANGLE (Intel, Intel(R) HD Graphics 620 (0x00005916) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'laptop'],
    // WS-574 (MAC-GPU, A0 23 Dec): the Macs. Chrome / Edge's Metal label, Chrome's older OpenGL one, Safari's "Apple GPU",
    // Firefox's "Apple M1, or similar"; the base M1-M3, Safari and Firefox the HP's rung (laptop), the M4 / M5 base the 1
    // Laptop rung, the Pro / Max / Ultra by their scores; the Intel Macs' Iris / UHD laptop, their Radeon Pro parts by class
    ['ANGLE (Apple, ANGLE Metal Renderer: Apple M1, Unspecified Version)', 'laptop', 'Apple M1'],
    ['ANGLE (Apple, ANGLE Metal Renderer: Apple M1 Pro, Unspecified Version)', 'retro', 'Apple M1 Pro'],
    ['ANGLE (Apple, ANGLE Metal Renderer: Apple M1 Max, Unspecified Version)', 'current', 'Apple M1 Max'],
    ['ANGLE (Apple, ANGLE Metal Renderer: Apple M1 Ultra, Unspecified Version)', 'current', 'Apple M1 Ultra'],
    ['ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)', 'laptop', 'Apple M2'],
    ['ANGLE (Apple, ANGLE Metal Renderer: Apple M2 Pro, Unspecified Version)', 'retro'],
    ['ANGLE (Apple, ANGLE Metal Renderer: Apple M2 Max, Unspecified Version)', 'current'],
    ['ANGLE (Apple, ANGLE Metal Renderer: Apple M2 Ultra, Unspecified Version)', 'gamer'],
    ['ANGLE (Apple, ANGLE Metal Renderer: Apple M3, Unspecified Version)', 'laptop'],
    ['ANGLE (Apple, ANGLE Metal Renderer: Apple M3 Pro, Unspecified Version)', 'retro'],
    ['ANGLE (Apple, ANGLE Metal Renderer: Apple M3 Max, Unspecified Version)', 'current'],
    ['ANGLE (Apple, ANGLE Metal Renderer: Apple M3 Ultra, Unspecified Version)', 'gamer'],
    ['ANGLE (Apple, ANGLE Metal Renderer: Apple M4, Unspecified Version)', 'potato', 'Apple M4'],
    ['ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)', 'current'],
    ['ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Max, Unspecified Version)', 'current'],
    ['ANGLE (Apple, ANGLE Metal Renderer: Apple M5, Unspecified Version)', 'potato'],
    ['ANGLE (Apple, Apple M1, OpenGL 4.1)', 'laptop', 'Apple M1'], ['ANGLE (Apple, Apple M1 Pro, OpenGL 4.1)', 'retro', 'Apple M1 Pro'],
    ['Apple M1', 'laptop'], ['Apple M2 Max', 'current'],
    ['Apple GPU', 'laptop', 'Apple GPU'], ['Apple M1, or similar', 'laptop', 'Apple M1, or similar'],
    ['ANGLE (Intel, ANGLE Metal Renderer: Intel(R) Iris(TM) Plus Graphics, Unspecified Version)', 'laptop', 'Intel(R) Iris(TM) Plus Graphics'],
    ['ANGLE (Intel, ANGLE Metal Renderer: Intel(R) UHD Graphics 630, Unspecified Version)', 'laptop', 'Intel(R) UHD Graphics 630'],
    ['ANGLE (Intel Inc., Intel(R) Iris(TM) Plus Graphics 655, OpenGL 4.1)', 'laptop'], ['Intel(R) UHD Graphics 617', 'laptop'],
    ['ANGLE (AMD, ANGLE Metal Renderer: AMD Radeon Pro 5300M, Unspecified Version)', 'retro', 'AMD Radeon Pro 5300M'],
    ['ANGLE (AMD, ANGLE Metal Renderer: AMD Radeon Pro 5500M, Unspecified Version)', 'retro'],
    ['ANGLE (AMD, ANGLE Metal Renderer: AMD Radeon Pro 5600M, Unspecified Version)', 'retro'],
    ['ANGLE (ATI Technologies Inc., AMD Radeon Pro 5500M OpenGL Engine, OpenGL 4.1)', 'retro', 'AMD Radeon Pro 5500M'],
    ['AMD Radeon Pro 560X', 'potato'], ['AMD Radeon Pro 555X', 'potato'], ['AMD Radeon Pro 580X', 'retro'],
    ['AMD Radeon Pro Vega 20', 'potato'], ['AMD Radeon Pro Vega 56', 'retro'], ['AMD Radeon Pro 5700 XT', 'current'],
    ['AMD Radeon Pro W5700X', 'current'], ['AMD Radeon Pro W6800X Duo', 'gamer'],
    // WS-574b (phones, 23 Dec): the phone parts, Samsung's Xclipse and ARM's Immortalis among them
    ['Adreno (TM) 740', 'laptop'], ['Mali-G78', 'laptop'], ['Mali-G710 MC10', 'laptop'], ['PowerVR Rogue GE8320', 'laptop'],
    ['Samsung Xclipse 920', 'laptop'], ['Xclipse 940', 'laptop'], ['Immortalis-G715', 'laptop'], ['Mali-G720-Immortalis MC12', 'laptop'],
  ];
  const bad = GPUS.filter(([n, c, clean]) => WL.gpuClass(n).cls !== c || (clean && WL.cleanGpu(n) !== clean));
  for (const [n, c] of bad) console.log('    ' + JSON.stringify(n) + ' -> ' + WL.gpuClass(n).cls + ' (' + WL.cleanGpu(n) + '), want ' + c);
  ok(!bad.length, 'the GPU table on ' + GPUS.length + ' sample names: Intel HD/UHD, AMD integrated, Mali/Adreno laptop; Iris Xe, GTX 6xx-9xx potato; GTX 10xx, RX 4xx/5xx retro; RTX 20xx / below a 3070 current; 3070+ / RX 6800+ gamer; unknown current');
  ok(WL.memClass({ mobile: true, mem: 8 }).cls === 'potato' && WL.memClass({ mem: 4 }).cls === 'potato' && WL.memClass({ mem: 2 }).cls === 'potato' &&
     WL.memClass({ mem: 8 }).cls === 'gamer' && WL.memClass({ mem: 0 }).cls === 'gamer', 'the memory class: a phone or 4 GB or less caps at potato; 8 GB, or nothing said, caps nothing');
  // LADDER-1 (A0 9 Dec, the GTX 1060 3 GB bench): the card's own memory where its name says it - 2 GB or less potato, 3 GB retro
  ok(WL.memClass({ mem: 8, gpu: 'ANGLE (NVIDIA, NVIDIA GeForce GTX 1060 3GB (0x00001C02) Direct3D11 vs_5_0 ps_5_0, D3D11)' }).cls === 'retro' &&
     WL.memClass({ mem: 8, gpu: 'NVIDIA GeForce GTX 1050 2GB' }).cls === 'potato' && WL.memClass({ mem: 8, gpu: 'NVIDIA GeForce RTX 3080' }).cls === 'gamer' &&
     WL.memClass({ mem: 8, gpu: 'ANGLE (AMD, Radeon RX 580 Series (0x000067DF) Direct3D11 vs_5_0 ps_5_0, D3D11)' }).cls === 'gamer',
     "the card's memory from its name: a 1060 3GB caps at retro, a 2 GB card at potato; no size in the name caps nothing");
  // the decision: (env, store, query, navigator)
  const store = o => ({ getItem: k => (o && k in o ? o[k] : null) });
  const desk = (gpu, x) => Object.assign({ gpu, webgl2: true, mem: 8, threads: 16, mobile: false, uaMobile: false, ua: 'Mozilla/5.0 (Windows NT 10.0) Chrome/140', coarse: false, fine: true, minSide: 1440 }, x || {});
  const D = (env, st, q, nav) => WL.decide(env, store(st), q || '', nav || { userAgent: 'Mozilla/5.0 Chrome/140' });
  ok(D(desk('NVIDIA GeForce RTX 3080')).screen === 'welcome' && D(desk('NVIDIA GeForce RTX 3080')).suggest === 'gamer', 'a first visit on a 3080 with 8 GB: the welcome, gamer suggested');
  ok(D(desk('NVIDIA GeForce RTX 3080', { mem: 4 })).suggest === 'potato', 'the lower wins: a 3080 with 4 GB of memory is potato');
  ok(D(desk('NVIDIA GeForce GTX 1060 3GB', { mem: 8 })).suggest === 'retro', '...and a GTX 1060 with 8 GB is retro (the card the lower)');
  ok(D(desk('Intel(R) UHD Graphics 620', { mem: 0 })).suggest === 'laptop', '...and an Intel UHD with no memory said is laptop (G1524)');
  // LADDER-1 (A0 9 Dec): the bench machines' suggestions, as the welcome makes them (BENCH-MACHINES.md T1-T4, U-1060)
  ok(D(desk('ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Laptop GPU (0x00002860) Direct3D11 vs_5_0 ps_5_0, D3D11)', { mem: 8 })).suggest === 'current' &&
     D(desk('ANGLE (NVIDIA, NVIDIA GeForce GTX 1060 3GB (0x00001C02) Direct3D11 vs_5_0 ps_5_0, D3D11)', { mem: 8 })).suggest === 'retro' &&
     D(desk('ANGLE (AMD, Radeon RX 580 Series (0x000067DF) Direct3D11 vs_5_0 ps_5_0, D3D11)', { mem: 8 })).suggest === 'retro' &&
     D(desk('ANGLE (Intel, Intel(R) HD Graphics 620 (0x00005916) Direct3D11 vs_5_0 ps_5_0, D3D11)', { mem: 8 })).suggest === 'laptop',
     '...the bench machines: a 4070 Laptop current, a 1060 3GB and an RX 580 retro, an HD 620 laptop');
  // WS-574 (MAC-GPU, A0 23 Dec: "steer him directly, like it does my HP laptop"): a base M1-M3, Safari's hidden name and an
  // Intel Mac's Iris / UHD take the HP's own path - decide's below (belowMin on the 'laptop' class), the Lab first; a Pro does not
  { const HP = D(desk('ANGLE (Intel, Intel(R) HD Graphics 620 (0x00005916) Direct3D11 vs_5_0 ps_5_0, D3D11)', { mem: 8 }));
    const MAC = { ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15', mem: 0, threads: 8 };
    const low = ['ANGLE (Apple, ANGLE Metal Renderer: Apple M1, Unspecified Version)', 'ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)',
      'ANGLE (Apple, ANGLE Metal Renderer: Apple M3, Unspecified Version)', 'Apple GPU', 'Apple M1, or similar',
      'ANGLE (Intel, ANGLE Metal Renderer: Intel(R) Iris(TM) Plus Graphics, Unspecified Version)', 'ANGLE (Intel, ANGLE Metal Renderer: Intel(R) UHD Graphics 630, Unspecified Version)'];
    const up = ['ANGLE (Apple, ANGLE Metal Renderer: Apple M1 Pro, Unspecified Version)', 'ANGLE (Apple, ANGLE Metal Renderer: Apple M4, Unspecified Version)',
      'ANGLE (AMD, ANGLE Metal Renderer: AMD Radeon Pro 5500M, Unspecified Version)'];
    const badLow = low.filter(g => { const d = D(desk(g, MAC)); return !HP.below || !d.below || d.suggest !== 'laptop' || d.screen !== 'welcome'; });
    const badUp = up.filter(g => !!D(desk(g, MAC)).below);
    ok(!badLow.length && !badUp.length, "WS-574: the Macs below the minimum take the HP's path (decide's below, laptop suggested): base M1-M3, Safari's \"Apple GPU\", Firefox's \"Apple M1, or similar\", Intel Iris / UHD; an M1 Pro, an M4 and a Radeon Pro 5500M do not",
      JSON.stringify({ hp: HP.below, low: badLow, up: badUp }));
    // selftest: the Metal label strip touches no name without it - every sample with no "ANGLE <api> Renderer:" cleans as the
    // old rule did (the old cleanGpu, inlined), and the test itself can fail (a Metal name under the old rule is 'ANGLE')
    const oldClean = s => { s = String(s || '').trim(); if (/,\s*or similar\s*$/i.test(s)) return oldClean(s.replace(/,\s*or similar\s*$/i, '')) + ', or similar';
      const m = /^ANGLE \((.*)\)$/.exec(s); if (m) { const p = m[1].split(', '); s = p.length >= 2 ? p[1] : p[0]; }
      return s.replace(/\s*\(0x[0-9a-f]+\)/ig, '').replace(/\s+(Direct3D|D3D1|OpenGL|Vulkan|Metal)\S*.*$/i, '').replace(/\s+/g, ' ').trim(); };
    const plain = GPUS.map(r => r[0]).filter(n => !/ANGLE \w+ Renderer:/i.test(n)), moved = plain.filter(n => oldClean(n) !== WL.cleanGpu(n));
    ok(!moved.length && oldClean('ANGLE (Apple, ANGLE Metal Renderer: Apple M1 Pro, Unspecified Version)') === 'ANGLE' && plain.length > 40,
      "WS-574 selftest: cleanGpu cleans the " + plain.length + " other sample names exactly as before; the old rule turned a Metal name into 'ANGLE'", moved.join(' | ')); }
  // WS-574b (the user testing on an iPhone, 23 Dec): every phone and tablet ends on the Lab's path - the phone profile (mobile)
  // or the HP's below - with the real user agents, pointers and screens; and the beta's menu keeps the Lab (hides Story alone)
  { const IPH = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1';
    const CRI = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1';
    const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15';
    const AND = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
    const TAB = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
    const ph = (gpu, x) => desk(gpu, Object.assign({ ua: AND, uaMobile: true, coarse: true, fine: false, minSide: 412 }, x || {}));
    const DEV = [['iPhone Safari', ph('Apple GPU', { ua: IPH, uaMobile: undefined, minSide: 393, mem: 0 })], ['iPhone Chrome', ph('Apple GPU', { ua: CRI, uaMobile: undefined, minSide: 393, mem: 0 })],
      ['iPad (a Mac name), touch', ph('Apple GPU', { ua: IPAD, uaMobile: undefined, minSide: 1024, mem: 0 })], ['iPad + trackpad', ph('Apple GPU', { ua: IPAD, uaMobile: undefined, minSide: 1024, mem: 0, fine: true })],
      ['Adreno 740', ph('Adreno (TM) 740')], ['ANGLE Adreno 650', ph('ANGLE (Qualcomm, Adreno (TM) 650, OpenGL ES 3.2)')], ['Mali-G78', ph('Mali-G78')], ['Mali-G710', ph('Mali-G710 MC10')],
      ['PowerVR', ph('PowerVR Rogue GE8320')], ['Xclipse 920', ph('Samsung Xclipse 920')], ['Immortalis-G715', ph('Immortalis-G715')],
      ['big Android tablet, Xclipse 540', ph('Xclipse 540', { ua: TAB, uaMobile: false, minSide: 1232 })], ['big Android tablet, Immortalis-G720', ph('Immortalis-G720', { ua: TAB, uaMobile: false, minSide: 1232 })],
      ['big Android tablet, Adreno', ph('Adreno (TM) 740', { ua: TAB, uaMobile: false, minSide: 1232 })]];
    const offLab = DEV.filter(([, e]) => { e.mobile = !!WL.mobileWhy(e); const d = D(e); return !(d.mobile || d.below); }).map(r => r[0]);
    const betaRow = /if \(BETA && k === 'story'\) return el\('button', 'wmode'\);/.test(wsrc) && !/BETA && k !== 'sandbox'/.test(wsrc) && /if \(fit\.level\) card\.appendChild\(el\('div', 'wwarn'/.test(wsrc);
    ok(!offLab.length && betaRow, 'WS-574b: every phone and tablet (' + DEV.length + ': iPhone Safari / Chrome, iPad as a Mac, Adreno, Mali, PowerVR, Xclipse, Immortalis, big Android tablets) ends on the Lab\'s path (mobile or below); the beta menu hides Story alone and warns', offLab.join(', ') || (betaRow ? '' : 'the beta rows in welcome.js moved')); }
  const seen = { 'flydiy.welcome': JSON.stringify({ gpu: 'NVIDIA GeForce RTX 3080', preset: 'ultra' }) };
  ok(D(desk('ANGLE (NVIDIA, NVIDIA GeForce RTX 3080 (0x00002206) Direct3D11 vs_5_0 ps_5_0, D3D11)'), seen).screen === 'none', 'remembered per card: the same card (its ANGLE name) is not asked again');
  ok(D(desk('NVIDIA GeForce RTX 4090'), seen).screen === 'welcome', '...a new card is');
  { const FX = 'ANGLE (NVIDIA, NVIDIA GeForce GTX 980 Direct3D11 vs_5_0 ps_5_0), or similar', was = g => ({ 'flydiy.welcome': JSON.stringify({ gpu: g, preset: 'potato' }) });
    const a = D(desk(FX, { mem: 0 })), b = D(desk(FX, { mem: 0 }), was('ANGLE (NVIDIA, NVIDIA GeForce GTX 980')), c = D(desk(FX, { mem: 0 }), was(WL.cleanGpu(FX)));
    ok(a.screen === 'welcome' && a.suggest === 'current' && a.gpu.hidden === true && b.screen === 'welcome' && c.screen === 'none' && !D(desk('NVIDIA GeForce GTX 980')).gpu.hidden,
       "FIREFOX-NAME: a card hidden behind 'or similar' is the middle and says so; who was given the old answer is asked once more, then never; a real GTX 980 is read as before"); }
  ok(D(desk('NVIDIA GeForce RTX 3080'), { 'flydiy.gfx': '{"preset":"retro"}' }).screen === 'none' && D(desk('NVIDIA GeForce RTX 3080'), { 'flydiy.gfx': '{"preset":"retro"}' }).adopt,
     "the player's choice wins: a preset already saved in the menu is kept, no welcome (the card adopted)");
  ok(D(desk('NVIDIA GeForce RTX 3080'), {}, '?gfx=potato').screen === 'none', '?gfx= skips it');
  ok(D(desk('NVIDIA GeForce RTX 3080'), seen, '?welcome=1').screen === 'welcome', '?welcome=1 forces it');
  // A0 2026-10-03: the box's rigs (headed, webdriver off) load from localhost - the welcome held train 27's whole gate
  const DH = (env, q, host) => WL.decide(env, store({}), q || '', { userAgent: 'Mozilla/5.0 Chrome/140' }, host);
  ok(DH(desk('NVIDIA GeForce RTX 3080'), '', 'localhost').screen === 'none' && DH(desk('NVIDIA GeForce RTX 3080'), '', '127.0.0.1').screen === 'none', 'localhost skips it (the rigs, a dev server)');
  ok(DH(desk('NVIDIA GeForce RTX 3080'), '?welcome=1', 'localhost').screen === 'welcome', '...?welcome=1 still forces it there');
  ok(DH(desk('NVIDIA GeForce RTX 3080'), '', 'degaror.github.io').screen === 'welcome', '...and Pages still shows it');
  // the device gate on stubbed navigators
  const phone = desk('Adreno (TM) 650', { uaMobile: true, coarse: true, fine: false, minSide: 412, mem: 8 });
  const ipad = desk('Apple GPU', { uaMobile: undefined, ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605', coarse: true, fine: false, minSide: 820, mem: 0 });
  const touchLaptop = desk('Intel(R) Iris(R) Xe Graphics', { coarse: true, fine: true, minSide: 900 });
  const firefoxAndroid = desk('Mali-G78', { uaMobile: undefined, ua: 'Mozilla/5.0 (Android 14; Mobile; rv:130.0) Gecko/130.0 Firefox/130.0', minSide: 0 });
  ok(!!WL.mobileWhy(phone) && !!WL.mobileWhy(ipad) && !!WL.mobileWhy(firefoxAndroid) && !WL.mobileWhy(touchLaptop) && !WL.mobileWhy(desk('x')),
     'the phone / tablet test: userAgentData.mobile, an iPad (a coarse pointer on 820 px, no mouse), Firefox on Android by its UA - and not a touch laptop nor a desktop');
  // PHONE-NO-GATE (the user 3 Nov, via A0: "we support phone properly, so just load"): a phone or a tablet with WebGL2 is the
  // phone profile at once - no card, whatever an older visit chose ("try anyway" or "Build on this phone"); ?profile=desktop
  // keeps the trunk; ?devgate=1 still shows the (no-WebGL2) card. ON PURPOSE: this replaces the G2100 / G3905 gate checks
  { const tryRec = { 'flydiy.welcome': JSON.stringify({ gpu: 'Adreno (TM) 650', preset: 'potato', tried: true }) };
    const phoneRec = { 'flydiy.welcome': JSON.stringify({ gpu: 'Adreno (TM) 650', preset: 'laptop', tried: true, profile: 'phone' }) };
    ok(D(phone).screen === 'none' && D(phone).profile === 'phone' && D(ipad).screen === 'none' && D(ipad).profile === 'phone',
       'a phone and a tablet: the phone profile at once, no card (' + D(phone).why + ')');
  ok(D(desk('', { webgl2: false })).screen === 'gate' && /WebGL2/.test(D(desk('', { webgl2: false })).why), 'a browser without WebGL2 gets the device gate');
    ok(D(phone, tryRec).profile === 'phone' && D(phone, phoneRec).profile === 'phone' && D(phone, tryRec).screen === 'none',
       'an older "try anyway" or "Build on this phone" on a phone: the phone profile too, no card');
    ok(!D(desk('NVIDIA GeForce RTX 3080'), phoneRec).profile && D(desk('NVIDIA GeForce RTX 3080')).profile === undefined && D(phone, {}, '?profile=desktop').profile === undefined && D(phone, {}, '?profile=desktop').screen === 'none',
       'a desktop never gets the phone profile (a phone record included); ?profile=desktop on a phone keeps the trunk, no card');
    ok(D(phone, {}, '?devgate=1').screen === 'gate', '?devgate=1 still shows the device card (for a rig that looks at it)'); }
  // THE RIGS NEVER SEE EITHER SCREEN
  const rigs = [{ webdriver: true, userAgent: 'Mozilla/5.0 Chrome/140' }, { userAgent: 'Mozilla/5.0 (X11; Linux x86_64) HeadlessChrome/140.0' }];
  ok(rigs.every(n => D(desk('NVIDIA GeForce RTX 3080'), {}, '', n).screen === 'none' && D(phone, {}, '', n).screen === 'none' && D(desk('', { webgl2: false }), {}, '', n).screen === 'none'),
     'the rigs (navigator.webdriver, HeadlessChrome) never see the welcome nor the gate - a phone or no WebGL2 included');
  ok(WL.isRig(rigs[0]) && WL.isRig(rigs[1]) && !WL.isRig({ userAgent: 'Mozilla/5.0 Chrome/140' }), "the rig test is gfx_settings.js's (G528): webdriver or HeadlessChrome");
  // GRASS-TRIO (the user, 15 Dec: "3 clumps"): a save from before the rows takes the new grass, on a preset or a custom mix, its other rows
  // kept; a player's own pick of either row stays, and neither makes the preset 'custom'
  { const g = o => { const w = boot(o ? { 'flydiy.gfx': JSON.stringify(o) } : {}), G = w.GFX.get(); return [G.preset, G.fieldSparse, G.fieldClumps, G.covReach].join(' '); };
    const r0 = boot({}).GFX, R = r0.OPTIONS.find(o => o.k === 'covReach').steps.map(q => q.v).find(v => v !== r0.get().covReach), old = p => Object.assign({ pv: 14, preset: p }, r0.PRESETS[p]);
    const mix = Object.assign(old('gamer'), { preset: 'custom', scale: r0.OPTIONS.find(o => o.k === 'scale').steps.map(q => q.v).find(v => v !== r0.PRESETS.gamer.scale && v !== 'auto') }), d = r0.get().covReach;
    const got = [g(null).split(' ').slice(1).join(' '), g(old('current')), g(Object.assign(old('gamer'), { covReach: R })), g(mix), g(Object.assign(old('gamer'), { fieldSparse: 1 })), g(Object.assign(old('ultra'), { fieldClumps: 7 }))];
    ok(got.join('|') === ['0.1 3 ' + d, 'current 0.1 3 ' + d, 'gamer 0.1 3 ' + R, 'custom 0.1 3 ' + d, 'gamer 1 3 ' + d, 'ultra 0.1 7 ' + d].join('|'),
      "GRASS-TRIO: a tenth of the tufts, three clumps a card for a new player and an old save (its other rows kept); a player's own full carpet or seven clumps stays", got.join(' | ')); }
  // the pick reaches the menu the way ?gfx= does, and ?gfx= wins over it
  const wp = makeWindow({}); wp.WELCOME = { pick: 'potato', RIG: false, recheck: () => Promise.resolve('retro') };
  const gsrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'gfx_settings.js'), 'utf8');
  vm.runInNewContext(gsrc, Object.assign({ window: wp, setInterval: () => 0, clearInterval: () => {} }, wp));
  ok(wp.GFX.get().preset === 'potato' && JSON.parse(wp.localStorage.getItem('flydiy.gfx')).preset === 'potato', "the welcome's pick is the menu's preset, saved");
  const wq = makeWindow({}); wq.WELCOME = { pick: 'potato', RIG: false }; wq.location = { search: '?gfx=retro' };
  vm.runInNewContext(gsrc, Object.assign({ window: wq, setInterval: () => 0, clearInterval: () => {} }, wq));
  ok(wq.GFX.get().preset === 'retro', '?gfx= wins over a pick (' + wq.GFX.get().preset + ')');
  // PRESET-PICK (Perf Lead 24 Dec, A0's go for the user's rule of 9 Dec: "the preset auto-picked to match the card"). THE CARD -> PRESET
  // TABLE (the welcome's suggestion on a first visit, 8 GB of memory): GTX 1060 3GB / 1660 Ti -> retro, HD 620 -> laptop (taken as
  // 1 Laptop = potato by the full game, WS-455), Iris Xe / GTX 600-900 -> potato, RTX 3060 -> current, RTX 3080 -> gamer
  { const T = [['ANGLE (NVIDIA, NVIDIA GeForce GTX 1060 3GB (0x00001C02) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'retro'],
      ['ANGLE (NVIDIA, NVIDIA GeForce GTX 1660 Ti (0x00002191) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'retro'],
      ['ANGLE (Intel, Intel(R) HD Graphics 620 (0x00005916) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'laptop'], ['Intel(R) Iris(R) Xe Graphics', 'potato'],
      ['NVIDIA GeForce GTX 970/PCIe/SSE2', 'potato'], ['ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 (0x00002504) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'current'],
      ['ANGLE (NVIDIA, NVIDIA GeForce RTX 3080 (0x00002216) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'gamer']];
    const got = T.map(([g]) => D(desk(g)).suggest), want = T.map(r => r[1]);
    ok(got.join() === want.join(), 'PRESET-PICK: the card -> preset table, as the welcome suggests it (1060 3GB, 1660 Ti, HD 620, Iris Xe, GTX 970, RTX 3060, RTX 3080)', got.join(' '));
    // an OLD SAVE (before the welcome: no record of this card) above the card's suggestion shows the welcome once, the saved
    // preset a button away; at or below it, or a custom mix, is adopted as before
    const g1060 = T[0][0], sv = p => ({ 'flydiy.gfx': JSON.stringify({ preset: p, pv: 21 }) });
    const up = D(desk(g1060), sv('gamer')), eq = D(desk(g1060), sv('retro')), lo = D(desk(g1060), sv('potato')), mix = D(desk(g1060), sv('custom')), big = D(desk(T[6][0]), sv('gamer'));
    const seen = D(desk(g1060), Object.assign(sv('gamer'), { 'flydiy.welcome': JSON.stringify({ gpu: WL.cleanGpu(g1060), preset: 'gamer' }) }));
    ok(up.screen === 'welcome' && up.saved === 'gamer' && up.suggest === 'retro' && !up.adopt && eq.adopt && eq.screen === 'none' && lo.adopt && mix.adopt && big.adopt && big.screen === 'none' && seen.screen === 'none',
      'PRESET-PICK: a pre-welcome save of gamer on a 1060 shows the welcome once (retro suggested, gamer kept a click away); retro, potato, a custom mix, a 3080 on gamer and a card already seen are adopted / kept as before',
      [up.screen, up.saved, eq.screen, lo.screen, mix.screen, big.screen, seen.screen].join(' '));
    // ...and NOTHING chosen at all (no save, no pick, no ?gfx=) on a player's browser starts on the suggestion, not DEFAULT's gamer;
    // a rig and localhost keep DEFAULT (the benches and gates); the full game's laptop suggestion is 1 Laptop (potato)
    const run = (wel, search) => { const w = makeWindow({}); w.WELCOME = wel; if (search) w.location = { search };
      vm.runInNewContext(gsrc, Object.assign({ window: w, setInterval: () => 0, clearInterval: () => {} }, w)); return w.GFX.get().preset; };
    const seenWhy = 'this card was seen (retro)';
    const r = [run({ pick: null, RIG: false, decision: { suggest: 'retro', why: seenWhy } }), run({ pick: null, RIG: true, decision: { suggest: 'retro', why: 'a rig' } }),
      run({ pick: null, RIG: false, decision: { suggest: 'retro', why: 'localhost (a rig or a dev server)' } }), run({ pick: null, RIG: false, decision: { suggest: 'laptop', why: seenWhy } }),
      run({ pick: null, RIG: false, decision: { suggest: 'retro', why: '?gfx= chose the preset' } }, '?gfx=current'), run({ pick: 'current', RIG: false, decision: { suggest: 'retro', why: seenWhy } })];
    ok(r.join() === ['retro', G0.get().preset, G0.get().preset, 'potato', 'current', 'current'].join(),
      "PRESET-PICK: no choice anywhere starts on the card's suggestion (retro; laptop -> 1 Laptop); a rig and localhost keep the default (" + G0.get().preset + '); ?gfx= and a pick win', r.join(' ')); }
  ok(typeof wp.WELCOME.recheck === 'function' && typeof wp.GFX.screen.open === 'function',
    'hardware detection and the full graphics panel share the welcome settings path');
  // the page: the welcome's block right after boot.js's, ahead of the vendor; the island loader waits on it
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const iB = html.indexOf('window.BOOT = B'), iW = html.indexOf('W.WELCOME = {'), iV = html.indexOf('function makePilot('), iL = html.indexOf('return window.FLYDIY_WELCOME;');
  ok(iB > 0 && iW > iB && iW < iV && iL > iW && iL < html.indexOf("fetch('src/core/world_packs.json')"),
     'index.html: welcome.js after boot.js and before the core; the island loader holds on FLYDIY_WELCOME before its first fetch');
}

// 9. G1460 (SOFT-GPU) THE SOFTWARE RUNG IS INERT ON A GRAPHICS CARD. welcome.js's isSoftware on the GPU table (only the
//    software renderers), gfx_settings.js's GFX.soft() null on every card - and then the resolved options, the saved
//    choice and the presets table are, key for key, a boot without the rung's code; on SwiftShader it starts on potato,
//    and a player's saved choice, ?gfx= and ?soft=0 win over it. Every place the game changes for the rung asks
//    GFX.soft() in a conditional (listed and counted below) - so a null answer is the old path, by construction.
{
  const wsrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'welcome.js'), 'utf8');
  const ww = { navigator: {} }; ww.window = ww;
  vm.runInNewContext(wsrc, Object.assign({ window: ww }, ww));
  const WL = ww.WELCOME;
  const SW = ['Google SwiftShader', 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)',
    'llvmpipe (LLVM 15.0.7, 256 bits)', 'Mesa softpipe', 'ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11 vs_5_0 ps_5_0, D3D11)'];
  const HW = ['ANGLE (NVIDIA, NVIDIA GeForce RTX 3080 (0x00002206) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'NVIDIA GeForce GTX 660/PCIe/SSE2',
    'ANGLE (Intel, Intel(R) UHD Graphics 620 (0x00005917) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'AMD Radeon RX 6800 XT', 'Apple M2', 'Adreno (TM) 650', 'Mali-G57 MC2', ''];
  ok(SW.every(n => WL.isSoftware(n)) && HW.every(n => !WL.isSoftware(n)), 'isSoftware: the ' + SW.length + ' software renderers yes, the ' + HW.length + ' cards (an empty name included) no');
  ok(SW.every(n => WL.gpuClass(n).cls === 'potato'), "...and gpuClass still classes them potato (G1210's table, through isSoftware)");
  const gsrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'gfx_settings.js'), 'utf8');
  const bootG = (store, welcome, search) => { const w = makeWindow(store); if (welcome) w.WELCOME = welcome; if (search) w.location = { search };
    vm.runInNewContext(gsrc, Object.assign({ window: w, setInterval: () => 0, clearInterval: () => {} }, w)); return w; };
  const card = gpu => ({ RIG: true, SOFT: WL.isSoftware(gpu), env: { gpu }, pick: null });
  const CASES = [[{}, ''], [{}, '?gfx=potato'], [{}, '?gfx=ultra'], [{ 'flydiy.gfx': JSON.stringify({ preset: 'retro', pv: 6 }) }, ''],
    [{ 'flydiy.gfx': JSON.stringify({ preset: 'custom', pv: 6, shadows: 'off', aa: 'msaa4' }) }, ''], [{ 'flydiy.gfx': '{corrupt' }, '']];
  let same = true, nulls = true;
  for (const gpu of HW) for (const [st, q] of CASES) {
    const A = bootG(Object.assign({}, st), null, q), B = bootG(Object.assign({}, st), card(gpu), q);
    if (B.GFX.soft() !== null) nulls = false;
    if (JSON.stringify(A.GFX.get()) !== JSON.stringify(B.GFX.get()) || A.localStorage.getItem('flydiy.gfx') !== B.localStorage.getItem('flydiy.gfx')
        || JSON.stringify(A.GFX.PRESETS) !== JSON.stringify(B.GFX.PRESETS)) { same = false; console.log('    differs: ' + gpu + ' ' + JSON.stringify(st) + ' ' + q); }
  }
  ok(nulls, 'GFX.soft() is null on every card (' + HW.length + ' names x ' + CASES.length + ' starts)');
  ok(same, 'on a card the resolved options, the saved choice and the presets table are those of a boot without the rung (' + HW.length * CASES.length + ' boots compared)');
  const S0 = bootG({}, card(SW[1]), '');
  const PICK = o => Object.fromEntries(S0.GFX.OPTIONS.filter(x => !x.free).map(x => [x.k, o[x.k]]));
  ok(S0.GFX.soft() && S0.GFX.soft().tier === 'software' && S0.GFX.get().preset === 'potato' && JSON.stringify(PICK(S0.GFX.get())) === JSON.stringify(PICK(S0.GFX.PRESETS.potato)),
     'on SwiftShader with nothing chosen: the software rung, on potato\'s options (' + (S0.GFX.soft() && S0.GFX.soft().tier) + ', ' + S0.GFX.get().preset + ')');
  ok(S0.localStorage.getItem('flydiy.gfx') === null, '...and nothing saved for it (the rung is not a player\'s choice)');
  ok(bootG({ 'flydiy.gfx': JSON.stringify({ preset: 'gamer', pv: 6 }) }, card(SW[1]), '').GFX.get().preset === 'gamer', 'a saved choice wins over the rung (gamer stays gamer)');
  ok(bootG({}, card(SW[1]), '?gfx=retro').GFX.get().preset === 'retro', '?gfx= wins over the rung');
  ok(bootG({}, card(SW[1]), '?soft=0').GFX.soft() === null && bootG({}, card(SW[1]), '?soft=0').GFX.get().preset === 'gamer', '?soft=0 turns the rung off (the default preset, as before G1460)');
  ok(!!bootG({}, card(HW[0]), '?soft=1').GFX.soft(), '?soft=1 turns it on over a card (A0\'s A/B on the box)');
  ok(bootG({}, null, '').GFX.soft() === null, 'no welcome.js (a harness, an old page): no rung');
  // every site the rung changes asks GFX.soft() in a conditional, nowhere else
  const SITES = { 'boot.js': 1, 'render_world.js': 1, 'hangar.js': 1, 'app.js': 1, 'aa_resolve.js': 1 };   // train 31: the cover ring's re-apply runs on every machine now (the user: fix for all)
  const sites = [];
  for (const f of Object.keys(SITES)) {
    const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', f), 'utf8');
    src.split('\n').forEach((l, i) => { if (/GFX\.soft\(\)/.test(l) && !/^\s*\/\//.test(l)) sites.push([f, i + 1, /GFX\.soft && [\w.]*GFX\.soft\(\)\s*(\)|&&|\?|;)/.test(l)]); });
  }
  const per = f => sites.filter(s => s[0] === f).length;
  ok(sites.every(s => s[2]) && Object.keys(SITES).every(f => per(f) >= SITES[f]),
     'every rung site is a conditional on GFX.soft() (' + sites.map(s => s[0] + ':' + s[1]).join(', ') + ')');
}

// 10. POTATO-DEEP (G1520-G1529): THE DESKTOP PRESETS AND THE TWO LOWER TIERS
{
  // USER 4 Dec: the new base of the ladder. Preserve the desktop build budgets.
  // RE-PINNED 7 Dec (PERF-LEAD, WS-249, the user 7 Dec: "remove the ambient occlusion option from the graphic options, it fails"): the 'ao' key left every preset with its row; no other value moved
  // RE-PINNED 9 Dec (PERF-LEAD, LADDER-1, the user 9 Dec ~02:00 via A0: "Ok with the default suggestions" on the ladder page): gamer 'aa' full -> msaa (smooth; A0: gamer only, current asked separately); no other value moved
  // RE-PINNED 9 Dec (PERF-LEAD, THE LADDER 0-5, the user 9 Dec on the ladder page: "I agree with your suggestion there, so I think that this
  // should be implemented right now", with the user's own changes - forest dense on gamer, real trees and everything to the max on ultra,
  // shadows near on current, the mist more generous, bloom and sun rays wherever affordable, the lawn on ultra): AA off / soft / soft /
  // smooth / smooth / smoothest, current's cover lean, the rows above; the budgets did not move
  // RE-PINNED 16 Dec (DEFAULTS-1, the user via A0: "Retro = quick+"): retro's ground row moved from plain to v2b, nothing else
  // (G1529, A0's call 2026-10-05: retro's BUILD budget moved - no flown bake - after the user's i5-9300H / GTX 1660 Ti laptop loaded
  // the garage in 120.5 s on retro (the bake 38.5 s + 31.3 s at the roll-out); townBoot stays 4000 (1500 streamed houses into the
  // taxi: 217-250 ms hitches); retro's drawn ROWS are untouched, current / gamer / ultra's budgets too)
  // RE-PINNED 15 Dec (EDITOR-WINS, SHED-GLASS, the user 14 Dec via A0: "new hangar windows look ok"): retro and current gain
  // shedGlass false (the plain panes, no transmission pass - the potato/laptop lever of G1522); no other value moved, gamer and ultra untouched
  // impTile 256 from current up: the user's pick of 20 Dec 2026 ("double looks best ... make it default from current onwards", FAR-TREES-2K)
  const FROZEN_B = {"retro":{"heapMB":1500,"mipSkip":0,"townBoot":4000,"townReach":6000,"parked":true,"forestK":1,"flownBake":false,"shedGlass":false},"current":{"heapMB":1500,"mipSkip":0,"townBoot":4000,"townReach":6000,"parked":true,"forestK":1,"impTile":256,"shedGlass":false},"gamer":{"heapMB":2000,"mipSkip":0,"townBoot":4000,"townReach":6000,"parked":true,"forestK":1,"impTile":256},"ultra":{"heapMB":2000,"mipSkip":0,"townBoot":4000,"townReach":6000,"parked":true,"forestK":1,"impTile":256}};
  const G = boot({}).GFX;
  { const off = [], say = v => JSON.stringify(v);
    for (const p of TIERS) { const R = G.PRESETS[p] || {}; for (const k of new Set(Object.keys(R).concat(Object.keys(FROZEN[p])))) if (R[k] !== FROZEN[p][k]) off.push(p + ' ' + k + ' is ' + say(R[k]) + ', the table says ' + say(FROZEN[p][k])); }
    const wR = boot({}), real = { '(frame rate)': p => wR.GFX.set('preset', p).fps, '(road and runway detail)': p => G.pavdetail().of[p], '(strip bump detail)': p => G.bumps().of[p], '(lighter pictures)': p => !!G.memOf()[p],
      '(far rocks and mud)': p => { wR.GFX.set('preset', p); return wR.GFX.groundTier ? wR.GFX.groundTier() : 'none'; } };
    for (const row of TABLE) if (row[0][0] === '(') TIERS.forEach((p, i) => { const v = real[row[0]](p); if (v !== row[i + 1]) off.push(p + ' ' + row[0] + ' is ' + say(v) + ', the table says ' + say(row[i + 1])); });
    const free = G.OPTIONS.filter(o => o.free && !/^cov[A-Z]/.test(o.k) && o.k !== 'fps' && o.k !== 'steady'), dft = o => o.def !== undefined ? o.def : o.steps[0].v;
    for (const o of free) if (dft(o) !== FREE[o.k]) off.push(o.k + ' defaults to ' + say(dft(o)) + ', the table says ' + say(FREE[o.k]));
    for (const k in FREE) if (!G.OPTIONS.some(o => o.k === k && o.free)) off.push(k + ' is in the table, not in the menu');
    for (const o of G.OPTIONS) if (o.free && /^cov[A-Z]/.test(o.k) && dft(o) !== 1) off.push(o.k + ' defaults to ' + say(dft(o)) + ', not 1');
    ok(!off.length, 'DEFAULTS-2: every preset sets what the one table says, row by row (' + TIERS.length + ' presets x ' + TABLE.length + ' rows, ' + free.length + ' rows of the player’s own)' + (off.length ? ' BUT ' + off.join(' | ') : '')); }
  ok(['retro', 'current', 'gamer', 'ultra'].every(k => JSON.stringify(G.BUDGETS[k]) === JSON.stringify(FROZEN_B[k])), '...and their build budgets (none of the new levers; retro: G1529 no flown bake - the user’s laptop load)');
  ok(G.PRESETS.potato.ground === 'plain' && G.PRESETS.laptop.ground === 'plain' && G.PRESETS.retro.ground === 'v2b', 'USER 4 Dec: laptop and potato draw plain ground; USER 16 Dec: retro draws quick+ (v2b)');
  // DEFAULTS-1 (the user via A0, 16 Dec): the presets select what the user decided, for a new player and, once, for a saved one
  { const full = p => Object.assign({}, G.PRESETS[p], { preset: p, build: p }), say = o => { const g = boot(o ? { 'flydiy.gfx': JSON.stringify(o) } : {}).GFX.get(); return [g.preset, g.ground, g.rockLook, g.debrisLook, g.pavdetail].join(' '); };
    const OPTS = Object.keys(FROZEN.gamer), want = {}, NG = FROZEN.gamer.ground; for (const p of TIERS) want[p] = FROZEN[p].ground;
    const bad = [];
    const is = (what, got, exp) => { if (got !== exp) bad.push(what + ': ' + got + ', not ' + exp); };
    is('a new player', say(null), 'gamer ' + NG + ' new classic auto');
    for (const p in want) { is('a new pick of ' + p, say(full(p)).split(' ').slice(0, 2).join(' '), p + ' ' + want[p]);
      for (const pv of [12, 14, 15]) is(p + ' saved at pv ' + pv, say(Object.assign(full(p), p === 'retro' ? { ground: 'plain' } : {}, { rockLook: 'classic', debrisLook: 'classic', pv })), [p, want[p], 'new', 'classic', 'auto'].join(' ')); }
    is('a custom mix on retro', say(Object.assign(full('retro'), { ground: 'plain', scale: 0.85, preset: 'custom', rockLook: 'classic', pv: 14 })), 'custom plain new classic auto');
    is('classic rocks picked since', say(Object.assign(full('retro'), { rockLook: 'classic', pv: 16 })), 'retro v2b classic classic auto');
    is('new fallen wood and full roads picked', say(Object.assign(full('gamer'), { rockLook: 'classic', debrisLook: 'new', pavdetail: 'full', pv: 14 })), 'gamer ' + NG + ' new new full');
    // DEFAULTS-2 (pv 17): a player ON current or gamer had the old rows as the default - the new ones once; a custom mix, another preset and a later pick stay
    const WAS = { current: 'lean', gamer: 'far1' };
    // THE FIVE GROUNDS (pv 18, the user 19 Dec): 'lean' left the menu, so a saved one takes 'v2c' (medium) on any mix; 'far1' (high) stays
    const NOW = g => ({ lean: 'v2c', v2: 'v2b' })[g] || g;
    for (const p in WAS) { const old = Object.assign(full(p), { ground: WAS[p], rockLook: 'new', pv: 16 });
      is(p + ' saved at pv 16', say(old), p + ' ' + want[p] + ' new classic auto');
      if (want[p] === WAS[p]) continue;   // (the ground stayed: its old value is the preset's own)
      is('a custom mix on ' + p + ' at pv 16', say(Object.assign({}, old, { density: 200, preset: 'custom' })), 'custom ' + NOW(WAS[p]) + ' new classic auto');
      is(p + "'s old ground picked since", say(Object.assign({}, old, { preset: 'custom', pv: 17 })), (NOW(WAS[p]) === want[p] ? p : 'custom') + ' ' + NOW(WAS[p]) + ' new classic auto'); }
    { const g = G.OPTIONS.find(o => o.k === 'ground').steps.map(t => t.label + ':' + t.v).join(' '); is('the five grounds, the user’s ladder', g, 'highest:full high:far1 medium:v2c low:v2b lowest:plain'); }
    is('quick saved at pv 17', say(Object.assign(full('gamer'), { ground: 'v2', preset: 'custom', pv: 17 })), 'custom v2b new classic auto');
    { const r0 = boot({ 'flydiy.gfx': JSON.stringify(Object.assign(full('retro'), { shadows: 'near', pv: 17 })) }).GFX.get(); is('a retro saved with near shadows at pv 17', r0.preset + ' ' + r0.shadows, 'retro off'); }
    { const s16 = boot({ 'flydiy.gfx': JSON.stringify(Object.assign(full('gamer'), { ground: 'far1', shadows: 'full', pv: 16 })) }).GFX.get(); is('every row of a gamer saved at pv 16', OPTS.filter(k => s16[k] !== FROZEN.gamer[k]).join() + s16.preset, 'gamer'); }
    { const W = G.PRESET_WHY || {}, words = { v2c: /near you/, lean: /with its relief/, far1: /one a terrain type past 400 m/ }, sh = { near: /near shadows/, full: /full shadows/ };
      for (const p of ['current', 'gamer']) is(p + "'s words match its rows", words[want[p]].test(W[p]) && sh[FROZEN[p].shadows].test(W[p]), true); }
    is('quick+ on gamer at pv 16', say(Object.assign(full('gamer'), { ground: 'v2b', preset: 'custom', pv: 16 })), 'custom v2b new classic auto');
    { const st2 = {}, w2 = boot(st2); w2.GFX.set('ground', 'far1'); const g2 = boot(st2).GFX.get(); is('high picked in the menu, next load', g2.preset + ' ' + g2.ground + ' ' + g2.pv, 'custom far1 22'); }   // pv 22: RETRO-2X (the user 25 Dec)
    // VEG-FAR (pv 20, the user 20 Dec): a player ON gamer takes the trees' lighter edge once; the old step on a custom mix, or on another preset, stays
    { const b = o => { const g = boot({ 'flydiy.gfx': JSON.stringify(o) }).GFX.get(); return g.preset + ' ' + g.bands; };
      is('a gamer saved on near trees at pv 19', b(Object.assign(full('gamer'), { bands: 'mid', pv: 19 })), 'gamer mid80');
      is('near trees on a custom mix at pv 19', b(Object.assign(full('gamer'), { bands: 'mid', shadows: 'off', preset: 'custom', pv: 19 })), 'custom mid');
      is('near trees picked since', b(Object.assign(full('gamer'), { bands: 'mid', preset: 'custom', pv: 20 })), 'custom mid');
      is('a current saved at pv 19', b(Object.assign(full('current'), { pv: 19 })), 'current mid'); is('an ultra saved at pv 19', b(Object.assign(full('ultra'), { pv: 19 })), 'ultra far'); }
    // GAMER HIGH (pv 19, the user 19 Dec: "gamer goes to high"), then GAMER MEDIUM (pv 21, below): a gamer saved on medium at pv 18 went to high and comes back
    is('a gamer saved on medium at pv 18', say(Object.assign(full('gamer'), { ground: 'v2c', pv: 18 })), 'gamer v2c new classic auto');
    is('medium on a custom mix at pv 18', say(Object.assign(full('gamer'), { ground: 'v2c', shadows: 'off', preset: 'custom', pv: 18 })), 'custom v2c new classic auto');
    { const st3 = {}, w3 = boot(st3); w3.GFX.set('ground', 'v2c'); const g3 = boot(st3).GFX.get(); is('medium picked in the menu, next load', g3.preset + ' ' + g3.ground, 'gamer v2c'); }
    // GAMER MEDIUM (pv 21, the user 23 Dec: "yes switch gamer to medium"): Gamer on a fresh profile resolves to medium; a player ON gamer had high as the
    // default and takes medium once; high on a custom mix, or picked since, stays; the other presets' grounds don't move
    is('Gamer on a fresh profile (the user 23 Dec)', say(null).split(' ').slice(0, 2).join(' '), 'gamer v2c');
    is('a gamer saved on high at pv 20', say(Object.assign(full('gamer'), { ground: 'far1', pv: 20 })), 'gamer v2c new classic auto');
    is('high on a custom mix at pv 20', say(Object.assign(full('gamer'), { ground: 'far1', shadows: 'off', preset: 'custom', pv: 20 })), 'custom far1 new classic auto');
    is('high picked since (pv 21)', say(Object.assign(full('gamer'), { ground: 'far1', preset: 'custom', pv: 21 })), 'custom far1 new classic auto');
    // RETRO-2X (pv 22, the user 25 Dec: "Ok for cheaper clouds and 2 times smoothing"): a player ON retro had soft (4x) as the default and takes
    // light (2x) once, still ON retro; soft on a custom mix, or picked since, stays; potato keeps soft; the menu shows the true tier
    { const aa = o => { const g = boot({ 'flydiy.gfx': JSON.stringify(o) }).GFX.get(); return g.preset + ' ' + g.aa; };
      is('a retro saved with soft at pv 21', aa(Object.assign(full('retro'), { aa: 'msaa4', pv: 21 })), 'retro msaa2');
      is('soft on a custom mix at pv 21', aa(Object.assign(full('retro'), { aa: 'msaa4', shadows: 'near', preset: 'custom', pv: 21 })), 'custom msaa4');
      is('soft picked since (pv 22)', aa(Object.assign(full('retro'), { aa: 'msaa4', preset: 'custom', pv: 22 })), 'custom msaa4');
      is('a potato saved at pv 21', aa(Object.assign(full('potato'), { pv: 21 })), 'potato msaa4');
      is('Retro on a fresh pick', (() => { const w0 = boot({}); w0.GFX.set('preset', 'retro'); return w0.GFX.get().aa + ' ' + w0.FLYDIY_AA.tier(); })(), 'msaa2 msaa2');
      { const st4 = {}, w4 = boot(st4); w4.GFX.set('preset', 'retro'); w4.GFX.set('aa', 'msaa4'); const g4 = boot(st4).GFX.get(); is('soft picked on retro in the menu, next load', g4.preset + ' ' + g4.aa, 'custom msaa4'); } }
    for (const p of ['retro', 'current', 'ultra']) is('a ' + p + ' saved at pv 20', say(Object.assign(full(p), { pv: 20 })).split(' ').slice(0, 2).join(' '), p + ' ' + want[p]);
    const st = {}, w = boot(st); w.GFX.set('rockLook', 'classic'); const again = boot(st).GFX.get();
    is('classic picked in the menu, next load', again.rockLook + ' ' + again.pv, 'classic ' + w.GFX.get().pv);
    ok(!bad.length, 'DEFAULTS-1 (the user, 16 Dec): retro on quick+, the new rocks on every preset, the roads on auto; a saved preset takes them once, a custom mix keeps its ground, a later pick stays; Gamer on medium (the user 23 Dec)' + (bad.length ? ' BUT ' + bad.join(' | ') : '')); }
  for (const [tier, row] of Object.entries(G.PRESETS)) {
    // RESTATED 10 Dec (the user: "keep 50% resolution on the phone setting, and only for this one please"): laptop = 0 Phone at 0.5, every other preset still 1
    ok(row.scale === (tier === 'laptop' ? 0.5 : 1) && row.clouds === (tier === 'laptop' ? 'off' : tier === 'ultra' ? 'full' : 'half') &&
       row.aa === ({ laptop: 'off', potato: 'msaa4', retro: 'msaa2', current: 'msaa', gamer: 'auto', ultra: 'full' })[tier], 'USER 4 Dec + THE LADDER 0-5 (the user 9 Dec: AA off / soft / soft / smooth / smooth / smoothest; RETRO-2X 25 Dec: retro light; AA-AUTO 15 Dec: gamer auto): resolution, clouds and AA on ' + tier);
    const stored = { preset: tier, build: tier, pv: 10, clouds: 'off', scale: 0.67, town: 'nearby', fps: 60, fpsOwn: true };
    const migrated = boot({ 'flydiy.gfx': JSON.stringify(stored) }).GFX.get();
    ok(migrated.preset === tier && migrated.clouds === row.clouds && migrated.aa === row.aa && migrated.scale === row.scale &&
       migrated.town === 'nearby' && migrated.fps === 60, 'USER 4 Dec: migrate ' + tier + ' while preserving free choices');
  }
  const BP = G.BUDGETS.potato, BL = G.BUDGETS.laptop;
  ok(G.BUDGETS.retro.shedGlass === false && G.BUDGETS.current.shedGlass === false && G.BUDGETS.gamer.shedGlass !== false && G.BUDGETS.ultra.shedGlass !== false,
     'USER 14 Dec ("new hangar windows look ok"): retro and current build the plain shed glass (no transmission); gamer and ultra keep it');
  ok(BP.impTile === 64 && BP.aeroAtlas === 2048 && BP.flownBake === false && BP.shedLamps === false && BP.shedGlass === false && BP.msaa === undefined,
     "potato builds: impostor tile 64, aero atlas 2048, no flown bake, no lamp maps, no shed glass, the tier's own MSAA");
  ok(BL.msaa === undefined && BL.townReach < BP.townReach && BL.forestK < BP.forestK && G.PRESETS.laptop.scale === 0.5 && G.PRESETS.laptop.terrain >= G.PRESETS.potato.terrain && G.PRESETS.potato.terrain === 6,
     'USER 4 Dec + 10 Dec: laptop (0 Phone) flies at 50 % with the tier MSAA; smaller town and forest budgets, both on rough terrain');
  // the pref's pv 8: a player ON potato (saved before this session: the lean ground) reads potato as it is now, not custom
  const old = { preset: 'potato', pv: 7, fps: 30, ground: 'lean', scale: 0.67, cover: 'off', scenery: 'low', terrain: 3 };
  const wp = boot({ 'flydiy.gfx': JSON.stringify(old) });
  ok(wp.GFX.get().preset === 'potato' && wp.GFX.get().ground === 'plain' && wp.GFX.get().pv >= 8, 'a potato saved at pv 7 reads potato, the plain ground (pv 8)');
  // pv 12 (THE LADDER 0-5, the user 9 Dec): a player ON a named preset saved at pv 11 takes the new rows; a custom mix keeps its own
  { const g11 = boot({ 'flydiy.gfx': JSON.stringify({ preset: 'gamer', pv: 11, fps: 30, density: 128, aa: 'full', shadows: 'full' }) }).GFX.get();
    const c11 = boot({ 'flydiy.gfx': JSON.stringify(Object.assign({}, FROZEN.gamer, { preset: 'custom', pv: 11, fps: 30, density: 128 })) }).GFX.get();
    ok(g11.preset === 'gamer' && g11.density === 160 && g11.aa === 'auto' && g11.pv >= 12 && c11.density === 128,
      `...a gamer saved at pv 11 takes the ladder's gamer (${g11.preset}, density ${g11.density}, aa ${g11.aa}); a custom mix keeps its density (${c11.density})`); }
  // pv 13 (the user 10 Dec: "get rid of the dense mown grass, we said none of it apart from ultra"): a mown grass pick saved before goes
  // back to auto once, nothing else in the pref moves; auto is dense ON the ultra preset alone - a mix built on ultra has none
  { const lawnW = pref => { const w = makeWindow({ 'flydiy.gfx': JSON.stringify(pref) }), L = { on: true, off: null }, st = { o: L };
      w.TREE_FILL.lawn = () => ({ get: () => L, set(o) { Object.assign(L, o); st.last = o; } });
      vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'gfx_settings.js'), 'utf8'), Object.assign({ window: w, setInterval: () => 0, clearInterval: () => {} }, w));
      const S0 = JSON.parse(JSON.stringify(w.GFX.get())); w.GFX.apply(); return { S: S0, w, L, drawn: () => (L.off === false ? L.dens + '@' + L.reach : 'none') }; };
    const P = (base, o) => Object.assign({}, FROZEN[base], { preset: base, build: base, fps: 30 }, o);
    const sg = lawnW(P('gamer', { pv: 12, lawn: 'D' })), su = lawnW(P('ultra', { pv: 12, lawn: 'D' }));
    const mix = { preset: 'custom', density: 128, town: 'nearby', covRocks: 0.5 }, sc = lawnW(P('gamer', Object.assign({ pv: 12, lawn: 'D' }, mix))), ref = lawnW(P('gamer', Object.assign({ pv: 12, lawn: 'auto' }, mix)));
    const uc = lawnW(P('ultra', { pv: 12, lawn: 'D', preset: 'custom', density: 128 }));
    ok(sg.S.lawn === 'auto' && sg.S.preset === 'gamer' && sg.drawn() === 'none' && su.S.lawn === 'auto' && su.S.preset === 'ultra' && su.drawn() === '300@20' && sc.S.lawn === 'auto' && sc.S.preset === 'custom' && sc.drawn() === 'none' && sg.S.pv >= 13,
      `pv 13: a dense lawn saved before is auto again - gamer ${sg.drawn()}, ultra ${su.drawn()}, a custom mix ${sc.drawn()}`);
    ok(JSON.stringify(sc.S) === JSON.stringify(ref.S) && sc.S.density === 128 && sc.S.town === 'nearby' && sc.S.covRocks === 0.5, '...and nothing else in the saved mix moves');
    ok(uc.S.preset === 'custom' && uc.S.build === 'ultra' && uc.drawn() === 'none', `...a custom mix built on ultra has no lawn (${uc.S.preset} on ${uc.S.build}: ${uc.drawn()})`);
    // the same pv (the user 10 Dec: "keep 50% resolution on the phone setting, and only for this one please"): a player ON 0 Phone takes its
    // 50 %, a mix of that preset's keeps its own scale, 1 to 5 stay at 100 %; and the phone profile (profile.js scale null) reads the preset's
    const at = (tier, o) => boot({ 'flydiy.gfx': JSON.stringify(Object.assign({}, G.PRESETS[tier], { preset: tier, build: tier, pv: 12, fps: 30, scale: 1 }, o)) }).GFX.get();
    const p0 = at('laptop'), pm = at('laptop', { preset: 'custom', density: 128 }), up = ['potato', 'retro', 'current', 'gamer', 'ultra'].map(t => at(t));
    ok(p0.preset === 'laptop' && p0.scale === 0.5 && pm.preset === 'custom' && pm.scale === 1 && up.every(g => g.scale === 1 && g.preset !== 'custom'),
      `pv 13: a player on 0 Phone at 100 % takes its ${p0.scale} (${p0.preset}); a custom mix keeps ${pm.scale}; 1 to 5 stay at ${up.map(g => g.scale).join(' ')}`);
    const phone = (scale, store) => { const w = makeWindow(store); w.PROFILE = { get: k => (k === 'preset' ? 'laptop' : k === 'scale' ? scale : null) };
      vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'gfx_settings.js'), 'utf8'), Object.assign({ window: w, setInterval: () => 0, clearInterval: () => {} }, w)); return w.GFX.get(); };
    const ph = phone(null, {}), ph2 = phone(0.67, {}), ph3 = phone(null, { 'flydiy.gfx': JSON.stringify(P('gamer', { pv: 13 })) });
    ok(ph.preset === 'laptop' && ph.scale === 0.5 && ph3.preset === 'laptop' && ph3.scale === 0.5 && ph2.scale === 0.67 && /phone: \{[\s\S]{0,600}?scale: null/.test(fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'profile.js'), 'utf8')),
      `the phone profile flies at its preset's ${ph.scale} (its own scale is null); a scale of the profile's own still wins (${ph2.scale})`);
    const own = lawnW(P('gamer', { pv: 13, lawn: 'D' }));
    ok(own.S.lawn === 'D' && own.drawn() === '300@20', `...one picked from now on is the player's own and stays (${own.drawn()})`); }
  const wg = boot({ 'flydiy.gfx': JSON.stringify(Object.assign({}, FROZEN.gamer, { preset: 'gamer', pv: 7, fps: 30 })) });
  ok(wg.GFX.get().preset === 'gamer' && Object.keys(FROZEN.gamer).every(k => wg.GFX.get()[k] === FROZEN.gamer[k]), '...a gamer saved at pv 7 reads gamer, every row the same');
  const wc = boot({ 'flydiy.gfx': JSON.stringify(Object.assign({}, FROZEN.gamer, { preset: 'custom', pv: 7, fps: 30, shadows: 'off' })) });
  ok(wc.GFX.get().preset === 'custom' && wc.GFX.get().shadows === 'off', '...a custom mix keeps its rows');
  // pv 9 (G2830, WATER-STEADY): a player ON gamer / ultra saved before the auto mirror takes it; a custom mix keeps its row (a saved ON stays on)
  { const pre = k => Object.assign({}, FROZEN[k], { preset: k, pv: 8, fps: 30, mirror: 'off' });
    const g9 = boot({ 'flydiy.gfx': JSON.stringify(pre('gamer')) }).GFX.get(), u9 = boot({ 'flydiy.gfx': JSON.stringify(pre('ultra')) }).GFX.get();
    const c9 = boot({ 'flydiy.gfx': JSON.stringify(Object.assign(pre('gamer'), { preset: 'custom' })) }).GFX.get();
    const r9 = boot({ 'flydiy.gfx': JSON.stringify(Object.assign({}, FROZEN.retro, { preset: 'retro', pv: 8, fps: 30 })) }).GFX.get();
    const on9 = boot({ 'flydiy.gfx': JSON.stringify(Object.assign(pre('gamer'), { preset: 'custom', mirror: 'live' })) }).GFX.get();
    ok(g9.preset === 'gamer' && g9.mirror === 'auto' && u9.preset === 'ultra' && u9.mirror === 'auto' && c9.mirror === 'off' && on9.mirror === 'live' && on9.preset === 'custom' && r9.preset === 'retro' && r9.mirror === 'off' && g9.pv >= 9,
      `...a gamer / ultra saved at pv 8 takes the auto mirror (${g9.preset}/${g9.mirror}, ${u9.preset}/${u9.mirror}); a custom mix keeps its 'off' (${c9.mirror}) and a saved ON stays on (${on9.mirror}); retro stays off (${r9.mirror})`); }
  // the live hooks: the plain ground (the splat's plain()), the shed glass (FLYDIY_SHED), the MSAA cap (FLYDIY_AA.setMsaaCap)
  const hook = q => { const w = makeWindow({}); const calls = { plain: [], msaa: [] };
    let pl = false; calls.reload = 0;   // the splat's plain state (a real page builds it as the budget's row says)
    w.WORLD.ground = { splat: () => ({ blend() {}, plain: v => { if (v === undefined) return pl; calls.plain.push(v); pl = !!v; return pl; } }) };
    w.location = Object.assign({ search: '', reload: () => { calls.reload++; } }, w.location || {});
    const glass = { isMeshPhysicalMaterial: true, transmission: 0.9 }; w.FLYDIY_SHED = () => ({ mats: { glass } }); calls.glass = glass;
    w.FLYDIY_AA.setMsaaCap = n => { calls.msaa.push(n); return n; };
    if (q) w.location.search = q;
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'gfx_settings.js'), 'utf8'), Object.assign({ window: w, setInterval: () => 0, clearInterval: () => {} }, w));
    w.GFX.onWorld(); return { w, calls }; };
  const hp = hook('?gfx=potato'), hg = hook(''), hl = hook('?gfx=laptop');
  ok(hp.calls.plain[0] === true && hg.calls.plain[0] === false && hl.calls.plain[0] === true, 'the plain ground reaches the splat: potato and laptop plain, gamer not');
  ok(hp.calls.glass.transmission === 0 && hg.calls.glass.transmission === 0.9, "the shed's glass: no transmission on potato, gamer's as it was");
  hp.w.GFX.set('preset', 'gamer');
  // G1531: both ways LIVE, no reload (the root fix: render_world's ground hook, the same uniforms in every state - GATE SPLAT)
  ok(hp.calls.reload === 0 && hp.calls.plain[hp.calls.plain.length - 1] === false && hp.calls.glass.transmission === 0.9, '...potato -> gamer: the textured ground and the glass back LIVE (no reload, G1531)');
  { const h2 = hook('?gfx=gamer'); h2.w.GFX.set('ground', 'plain'); h2.w.GFX.set('ground', 'lean'); ok(h2.calls.reload === 0 && h2.calls.plain.slice(-2).join() === 'true,false', '...textured -> plain -> textured, live both ways'); }
  // PLAIN-TUFTS (10 Dec): the grass and the lawn wear the ground as drawn - planted again when the plain ground comes or goes, and only then
  { const h3 = hook('?gfx=gamer'), N = { grass: 0, lawn: 0 }, T = h3.w.TREE_FILL = Object.assign({}, h3.w.TREE_FILL), seen = [];
    for (const k of ['grass', 'lawn']) { const r = Object.assign({}, T[k] && T[k](), { replant: () => { N[k]++; } }); T[k] = () => r; }
    for (const g of ['plain', 'plain', 'lean', 'v2', 'full', 'plain']) { h3.w.GFX.set('ground', g); seen.push(N.grass + '/' + N.lawn); }
    ok(seen.join(' ') === '1/1 1/1 2/2 2/2 2/2 3/3', 'PLAIN-TUFTS: the grass and the lawn are planted again as the plain ground comes or goes, on no other ground step (plain, plain, lean, quick, full, plain: ' + seen.join(' ') + ')'); }
  ok(hl.calls.msaa.length === 0 && hg.calls.msaa.length === 0 && hp.calls.msaa.length === 0, 'USER 4 Dec: the budget does not cap laptop, potato or gamer MSAA');
  hl.w.GFX.set('preset', 'gamer');
  ok(hl.calls.msaa.length === 0 && hl.w.FLYDIY_AA.tier() === 'msaa', 'USER 4 Dec + LADDER-1: laptop to gamer applies smooth AA (8x) without a sample cap');
  // PLANE-MAT + ROCK-CLIFF (the user 12 Dec: "have option in the graphics menu for those"): the aircraft detail and the rock
  // texture rows - free, defaults auto / cliff, a change RELOADS (the materials are made once a load), never under their rigs
  { const hm = hook(''); const d = hm.w.GFX.get();
    hm.w.GFX.set('planeMat', 'balanced'); const r1 = hm.calls.reload;
    const hr = hook(''); hr.w.GFX.set('rockTex', 'scans'); const r2 = hr.calls.reload;
    const hq = hook('?planemat=lite&rockcliff=1'); hq.w.GFX.set('planeMat', 'simple'); hq.w.GFX.set('rockTex', 'scans'); const r3 = hq.calls.reload;
    const ho = hook(''); ho.w.GFX.set('fps', 60); const r4 = ho.calls.reload;
    const pg = hm.w.GFX.screen && hm.w.GFX.screen.pages ? hm.w.GFX.screen.pages() : null;
    const opt = k => hm.w.GFX.OPTIONS.find(o => o.k === k) || {};
    ok(d.planeMat === 'auto' && d.rockTex === 'cliff' && opt('planeMat').free && opt('planeMat').reload && opt('rockTex').free && opt('rockTex').reload
      && opt('planeMat').steps.map(x => x.v).join() === 'auto,full,balanced,simple' && opt('rockTex').steps.map(x => x.v).join() === 'cliff,scans'
      && r1 === 1 && r2 === 1 && r3 === 0 && r4 === 0 && hm.w.GFX.get().preset === d.preset,
      'PLANE-MAT + ROCK-CLIFF: aircraft detail (auto / full / balanced / simple) and rock texture (cliff / scans) rows, free, a change reloads (' + [r1, r2] + '), not under ?planemat= / ?rockcliff= (' + r3 + '), not for another row (' + r4 + ')');
  }
  // G1526 (A0, train 32: the 'town' row's default becomes 'all'): potato, laptop and the software rung never build Metlakatla
  // (the row is set live: a saved 'town' does not reload into the menu on train 31 - S has no 'town' key when the pref is read;
  // reported to A0 for G1408)
  const town = (pref, q) => { const w = makeWindow(pref ? { 'flydiy.gfx': JSON.stringify(pref) } : {}); if (q) w.location = { search: q };
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'gfx_settings.js'), 'utf8'), Object.assign({ window: w, setInterval: () => 0, clearInterval: () => {} }, w));
    if (pref && pref.town) w.GFX.set('town', pref.town);
    return w.GFX.townAll(); };
  ok(G.BUDGETS.potato.town === 'nearby' && G.BUDGETS.laptop.town === 'nearby', "potato's and laptop's budgets cap the town at 'nearby'");
  ok(G.BUDGETS.potato.patchTolPx === 6 && G.BUDGETS.laptop.patchTolPx === 6, "G1528: potato's and laptop's premises patch at 6 px (the taxi's largest owner: 780 k -> 205 k triangles; the sink and the pavement tolerance in render_premises)");
  ok(town(Object.assign({}, G.PRESETS.potato, { preset: 'potato', pv: 8, town: 'all' })) === false && town(Object.assign({}, G.PRESETS.laptop, { preset: 'laptop', pv: 8, town: 'all' })) === false
     && town({ town: 'all', pv: 8 }, '?gfx=potato') === false && town({ town: 'all', pv: 8 }, '?gfx=laptop') === false,
     "...the row at 'all' builds no Metlakatla on potato or laptop (saved or ?gfx=)");
  ok(town(Object.assign({}, FROZEN.gamer, { preset: 'gamer', pv: 8, town: 'all' })) === true && town(Object.assign({}, FROZEN.gamer, { preset: 'gamer', pv: 8, town: 'nearby' })) === false,
     "...gamer builds what its row says ('all' on, 'nearby' off)");
  // METLA-ON (the user, 23 Oct: "Metlakatla ON."): the row's default is 'all' - a fresh player builds Metlakatla; a 'nearby' saved
  // before pv 10 was the old default (every save wrote the free row) and takes 'all', one saved at pv 10 is the player's own
  { const fresh = (pref, q) => { const w = makeWindow(pref ? { 'flydiy.gfx': JSON.stringify(pref) } : {}); if (q) w.location = { search: q };
      vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'gfx_settings.js'), 'utf8'), Object.assign({ window: w, setInterval: () => 0, clearInterval: () => {} }, w));
      return w.GFX; };
    const f0 = fresh(null), old = fresh(Object.assign({}, FROZEN.gamer, { preset: 'gamer', pv: 9, fps: 30, town: 'nearby' })), own = fresh(Object.assign({}, FROZEN.gamer, { preset: 'gamer', pv: 10, fps: 30, town: 'nearby' }));
    const fp = fresh(null, '?gfx=potato');
    ok(f0.get().town === 'all' && f0.townAll() === true && old.get().town === 'all' && old.townAll() === true && old.get().pv >= 11 && own.get().town === 'nearby' && own.townAll() === false && fp.townAll() === false,
       `METLA-ON: a fresh player builds Metlakatla (${f0.get().town}); a 'nearby' saved at pv 9 takes 'all' (${old.get().town}), one saved at pv 10 stays off (${own.get().town}); potato still none`);
    const bj2 = fs.readFileSync(path.join(__dirname, 'build.js'), 'utf8');
    ok(/townOn = !\(gp && gp\.town === 'nearby' && gp\.pv >= 10\)/.test(bj2), "METLA-ON: the loader's raster variant reads a 'nearby' saved before pv 10 as the old default (town on)"); }
  { const w = makeWindow({ 'flydiy.gfx': JSON.stringify(Object.assign({}, FROZEN.gamer, { preset: 'gamer', pv: 8, town: 'all' })) }); w.WELCOME = { SOFT: true, RIG: false };
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'gfx_settings.js'), 'utf8'), Object.assign({ window: w, setInterval: () => 0, clearInterval: () => {} }, w));
    w.GFX.set('town', 'all');
    ok(w.GFX.townAll() === false, '...the software rung builds none either (a saved gamer + all on SwiftShader)'); }
  const wb = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'world_boot.js'), 'utf8'), bj = fs.readFileSync(path.join(__dirname, 'build.js'), 'utf8');
  ok(/window\.GFX\.townAll \? window\.GFX\.townAll\(\)/.test(wb) && /if \(gb === 'potato' \|\| gb === 'laptop'\) townOn = false;/.test(bj),
     "the world's TOWN and the loader's raster variant both read the cap (world_boot.js GFX.townAll, build.js potato / laptop -> 'default')");
  // VRAM-3b (the user 14 Dec): the far trees' row reloads when it differs from what this load's forest was built with (budget()'s first call, at boot)
  // MEM-PRESETS (20 Dec): a load takes the savings by its preset, a pick wins, a custom mix follows its build; the row reloads once, ?mem= never
  // RE-PINNED (MEM-COPY, WS-695, A0 27 Dec): 'off' on Gamer was the same choice as auto (no saving either way) and so never reloaded;
  // since the no-pixel savings are on for every preset, 'off' takes them away - a NEW choice, one reload. The same choice is now
  // 'auto' again (0 reloads), the new one 'on' (1), 'off' on Gamer its own load (1), ?mem= never (0): the same law, nothing loosened
  { const at = (preset, pick, search, build) => { const n = { reloads: 0 }, w = makeWindow({ 'flydiy.gfx': JSON.stringify(Object.assign({}, G.PRESETS[build || preset], build ? { scale: 0.85, build } : {}, { preset, pv: 99 }, pick ? { litePics: pick } : {})) });
      w.location = { search: search || '', reload: () => { n.reloads++; } }; vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'gfx_settings.js'), 'utf8'), Object.assign({ window: w, setInterval: () => 0, clearInterval: () => {} }, w)); return { on: () => w.GFX.mem(), copy: () => w.GFX.memCopy(), set: v => w.GFX.set('litePics', v), n }; };
    const by = TIERS.map(p => at(p).on()).join(), own = [at('retro', 'off').on(), at('gamer', 'on').on()].join(), mix = [at('custom', null, '', 'retro').on(), at('custom', null, '', 'gamer').on()].join(), a = at('gamer'), r = at('gamer', null, '?mem=0'), o = at('gamer');
    a.set('auto'); const same = a.n.reloads; a.set('on'); r.set('on'); r.set('off'); o.set('off');
    const copy = [at('gamer').copy(), at('ultra').copy(), at('retro').copy(), at('gamer', 'off').copy(), at('retro', 'off').copy()].join();
    ok(by === 'false,true,true,false,false,false' && own === 'false,true' && mix === 'true,false' && same === 0 && a.n.reloads === 1 && r.n.reloads === 0 && o.n.reloads === 1 && copy === 'true,true,true,false,false', 'MEM-PRESETS: lighter pictures by the preset (' + by + '), a pick wins (' + own + '), a custom mix follows its build (' + mix + '); the same choice never reloads (' + same + '), a new one once (' + a.n.reloads + '), under ?mem= never (' + r.n.reloads + '); MEM-COPY: the no-pixel savings on every preset unless off (' + copy + '), off on Gamer reloads once (' + o.n.reloads + ')'); }
  { const hf = hook(''); hf.w.GFX.budget(); hf.w.GFX.set('farTrees', '512'); const hn = hook(''); hn.w.GFX.set('farTrees', 'auto'); const ho = hook(''); ho.w.GFX.set('farTrees', '1024');
    ok(hf.calls.reload === 1 && hn.calls.reload === 0 && ho.calls.reload === 1, `VRAM-3b: picking 'far trees' reloads when it differs from what the forest was built with (512: ${hf.calls.reload}, 1024: ${ho.calls.reload}), not the same (auto: ${hn.calls.reload})`); }
}

// 10b. VRAM-3 (Perf Lead 14 Dec, the user's GTX 1060 3GB log: 4.3 GB live in the shed, 4.7 GB on the ground at retro, the two
//    impostor arrays 2 x 651 MB): THE CARD'S OWN MEMORY caps the build levers whatever the preset (gfx_settings budget(), welcome.js
//    vramGB), and the impostor arrays are sized to the layers the forest takes (render_world: the distinct parts, not one a series)
{
  const wsrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'welcome.js'), 'utf8');
  const ww = { navigator: {} }; ww.window = ww;
  vm.runInNewContext(wsrc, Object.assign({ window: ww }, ww));
  const WL = ww.WELCOME;
  const G1060 = 'ANGLE (NVIDIA, NVIDIA GeForce GTX 1060 3GB (0x00001C02) Direct3D11 vs_5_0 ps_5_0, D3D11)';
  const bud = (gpu, q, ft) => { const w = makeWindow({}); if (ft) w.localStorage.setItem('flydiy.gfx', JSON.stringify({ pv: 14, preset: (/gfx=(\w+)/.exec(q || '') || [])[1] || 'current', farTrees: ft })); w.WELCOME = { RIG: false, env: { gpu }, vramGB: WL.vramGB }; w.location = { search: q || '' };
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'gfx_settings.js'), 'utf8'), Object.assign({ window: w, setInterval: () => 0, clearInterval: () => {} }, w));
    return w.GFX.budget(); };
  const P4 = ['retro', 'current', 'gamer', 'ultra'];
  const small = P4.map(p => bud(G1060, '?gfx=' + p));
  ok(typeof WL.vramGB === 'function' && WL.vramGB(G1060) === 3, 'VRAM-3: welcome.js hands out vramGB (the GTX 1060 3GB reads 3)');
  ok(small.every(b => b.impTile === 64 && b.aeroAtlas === 2048 && b.card === 3),
     `VRAM-3: on a 3 GB card every preset builds the 512 impostor sheet and the 2048 decal atlas (${small.map(b => b.preset + ' ' + b.impTile + '/' + b.aeroAtlas).join(', ')})`);
  const big = P4.map(p => bud('ANGLE (NVIDIA, NVIDIA GeForce RTX 3080 (0x00002206) Direct3D11 vs_5_0 ps_5_0, D3D11)', '?gfx=' + p)),
        four = bud('NVIDIA GeForce GTX 1050 Ti 4GB', '?gfx=retro'), forced = bud('NVIDIA GeForce RTX 3080', '?gfx=gamer&vram=3');
  ok(big.every(b => b.impTile === (b.preset === 'retro' ? undefined : 256) && b.aeroAtlas === undefined && b.card === undefined) && four.impTile === undefined && forced.impTile === 64 && forced.card === 3,
     'VRAM-3: a card whose name says no memory, or 4 GB, keeps its preset\'s levers; ?vram=3 forces the small card (a test)');
  ok(['potato', 'laptop'].every(p => { const b = bud(G1060, '?gfx=' + p); return b.impTile === 64 && b.aeroAtlas === 2048; }), 'VRAM-3: potato / laptop on a 3 GB card are unchanged (already the small levers)');
  // VRAM-3b (the user 14 Dec: the 512 cards an OPTION, not forced): the 'far trees' row - auto (above), 1024 and 512 the player's on any card
  const g1024 = bud(G1060, '?gfx=retro', '1024'), b512 = bud('ANGLE (NVIDIA, NVIDIA GeForce RTX 3080 (0x00002206) Direct3D11 vs_5_0 ps_5_0, D3D11)', '?gfx=gamer', '512'), pot1024 = bud(G1060, '?gfx=potato', '1024');
  ok(g1024.impTile === 128 && g1024.aeroAtlas === undefined && g1024.farTrees === '1024' && b512.impTile === 64 && b512.farTrees === '512' && pot1024.impTile === 128,
     `VRAM-3b: the 'far trees' row - 1024 picked on a 3 GB card builds the 1024 sheet (${g1024.impTile}), 512 picked on a 3080 the 512 (${b512.impTile}), 1024 on potato the 1024`);
  // FAR-TREES-2K (the user 20 Dec: "double looks best ... default from current onwards"): the default above (big), and the picks on any preset
  const R80 = 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3080 (0x00002206) Direct3D11 vs_5_0 ps_5_0, D3D11)', pk = ['1024', '1536', '2048'].map(v => [bud(R80, '?gfx=gamer', v).impTile, bud(R80, '?gfx=retro', v).impTile]);
  ok(JSON.stringify(pk) === '[[128,128],[192,192],[256,256]]', `FAR-TREES-2K: 1024 / 1536 / 2048 picked build their own sheet on gamer and on retro (${JSON.stringify(pk)}); auto is 2048 from current up, 1024 on retro`);
  const gsrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'gfx_settings.js'), 'utf8'), frsrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'flight_recorder.js'), 'utf8');
  ok(/\{ k: 'farTrees', label: 'far trees', free: true, reload: true, def: 'auto'/.test(gsrc) && /BOOT_FT !== \(S\.farTrees \|\| 'auto'\)\) \{ W\.location\.reload\(\)/.test(gsrc) && /H\.farTrees = \{ px: 8 \* /.test(frsrc),
     "VRAM-3b: the row is free, reloads (the sheets are sized when the forest is built) and the flight log's header says the cards' px, the row and the card's GB");
  // the arrays' bytes on a 3 GB card: 2 arrays (colour, normals) x the layers x the sheet (8 x impTile)^2 x 4 bytes x 4/3 (the mips);
  // the forest takes 61 layers at Jolene (the user's log and the box's, 14 Dec) - held: 74 (IMPA.grow's 1.25 steps from 8; the 3080 proof run, 14 Dec 21:05)
  const arr = (layers, tile) => 2 * layers * Math.pow(8 * tile, 2) * 4 * 4 / 3 / 1048576;
  ok(arr(74, small[0].impTile) <= 200, `VRAM-3: the impostor arrays on a 3 GB card at 74 layers hold ${arr(74, small[0].impTile).toFixed(0)} MB (<= 200; were ${arr(122, 128).toFixed(0)} MB at 122 layers of a 1024 sheet)`);
  const rw = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'render_world.js'), 'utf8');
  // WHY IT IS RUN AND NOT READ (A0 16 Dec): until IMP-SHARE this row matched the planter's source text. The count moved into IMPA.room and
  // the text went with it, the count right; a text match would also have passed a count made wrong a line further on. So the line is taken
  // out of render_world.js as it stands and run on a pool of its own, the share off and on. Its own controls below: each of three wrong
  // counts (nothing counted: 10 held and 10 asked; one a series, the 14 Dec fault; a baked one counted again) must give another answer
  { const at = rw.indexOf('    IMPA.room = pool => {'), end = rw.indexOf('\n', rw.indexOf('IMPA.grow(want, true); };', at)), src = at < 0 || end < at ? '' : rw.slice(at, end);
    const a1 = [1], a2 = [2], a3 = [3], b1 = [4], done = [5]; a1.rung = a2.rung = 'dead'; b1.rung = 'spruce';   // a1, a2: one geometry record in two lists; done: baked already
    const pool = [{ series: [{ parts: a1 }, { parts: a1 }, { parts: a2 }] }, { series: [{ parts: a3 }, { parts: b1 }] }, { series: [{ parts: b1 }, { parts: done }] }, { series: [{ parts: a1 }] }];
    const run = (share, src) => { const got = [], IMPA = { used: 10, sheets: 10, grow: (n, x) => got.push([n, !!x]) }; if (!src) return got; new Function('IMPA', 'canBake', 'IMP_SHARE', 'ATLAS', 'SHEET_BY_RUNG', src + '\nreturn IMPA;')(IMPA, true, share, new Map([[done, {}]]), new Map()).room(pool); return got; };
    const off = run(false, src), on = run(true, src), J = JSON.stringify;
    const bad = [['nothing counted', 'want++', 'want'], ['one a series', 'if (seen.has(k) ||', 'if (false && seen.has(k) ||'], ['a baked one again', 'if (ATLAS.get(S.parts)) continue;', '']].map(([n, a, b]) => {
      const bent = src.replace(a, () => b), o = bent === src ? null : run(false, bent); return [n, o, !!o && J(o) !== '[[14,true]]']; });
    ok(bad.every(b => b[2]), 'VRAM-3: the count\'s own controls - each wrong count is seen (14 is right): ' + bad.map(b => b[0] + ' ' + (b[1] ? b[1].map(g => g[0]).join() : 'NOT PLANTED')).join(', '));
    ok(JSON.stringify(off) === '[[14,true]]' && JSON.stringify(on) === '[[13,true]]' && /IMPA\.room\(real\);/.test(rw) && /IMPA\.room\(PROTO\);/.test(rw) && !/want \+= H\.series\.length/.test(rw),
      'VRAM-3: the forest grows the impostor arrays once by its DISTINCT parts not baked yet (a series sharing the rungs\' parts, or a subject listed twice, takes no layer): 10 held, 8 series of 4 lists, 14 wanted, 13 with the sheets shared (' + JSON.stringify([off, on]) + ')'); }
  ok(/layers \(of ' \+ IMPA\.cap \+ ' held, '/.test(rw), "VRAM-3: the 'impostor atlas settled' event says the layers held next to the layers taken");
}

// 11. G2213 (WELCOME-MODES, GAME-2026-10-06 §14): THE MODE MENU. welcome.js's decideMode (pure), then the whole script in a
//     vm over a small DOM (the screens it builds, pressed like a player): the menu on a real host at every load, after the
//     graphics card on a first run; ?mode=sandbox on a forced welcome = today's path (the card alone, the pick, no menu);
//     the localhost skip and the rigs unchanged (nothing shown, nothing held); FLYDIY_MODE written by welcome.js alone;
//     no new device test anywhere else.
//     LAB-MENU (A0 22 Dec; the user: "All devices launch the menu, we can select lab, sandbox or story. Remove the rest. Story would
//     then show a list of saves or a new carreer"; the Mission editor "under the dev tab in the menu options"): RE-PINNED, not
//     weakened - the menu's rows are now Lab / Sandbox / Story / Settings (Garage only and the Mission editor left it by ruling),
//     and every career check below runs one press further, inside Story's own screen (the same rows, the same data-mode keys,
//     the same assertions). New: the Lab row, the greying below the minimum (still a button, a warning card first, back = the
//     menu), the warning line on the Laptop rung, Settings' developer line (the Mission editor).
const modes = async () => {
  const wsrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'welcome.js'), 'utf8');
  const ww = { navigator: {} }; ww.window = ww;
  vm.runInNewContext(wsrc, Object.assign({ window: ww }, ww));
  const WL = ww.WELCOME, nav = { userAgent: 'Mozilla/5.0 Chrome/141' }, rig = { userAgent: 'Mozilla/5.0 HeadlessChrome/141' };
  const M = (q, host, n) => WL.decideMode(q, n || nav, host);
  ok(WL.MODES.join() === 'sandbox,career,garage' && WL.READY.sandbox && WL.READY.career && !WL.READY.garage,
     'three modes; the sandbox and the career ready (G2740 CAREER-ON), garage-only not yet (MOBILE-GARAGE M1)');
  ok(M('', 'degaror.github.io').mode === null && M('?gfx=potato', 'degaror.github.io').mode === null, 'a real host: the menu at every load (?gfx= picks the preset, not the mode)');
  ok(M('?mode=sandbox', 'degaror.github.io').mode === 'sandbox' && M('?a=1&mode=sandbox', 'degaror.github.io').mode === 'sandbox', '?mode=sandbox skips it');
  ok(M('?mode=career', 'degaror.github.io').mode === 'career', '?mode=career skips the menu into the career (G2740)');
  ok((r => r.mode === 'sandbox' && r.asked === 'garage')(M('?mode=garage', 'degaror.github.io')),
     '?mode=garage, not built yet: the sandbox, the ask kept for the console');
  ok(M('?mode=bogus', 'degaror.github.io').mode === null && M('?mode=bogus', 'localhost').mode === 'sandbox', 'an unknown ?mode= is no mode');
  ok(M('', 'localhost').mode === 'sandbox' && M('', '127.0.0.1').mode === 'sandbox' && M('', '[::1]').mode === 'sandbox', 'localhost skips it: implicitly the sandbox');
  ok(M('', 'degaror.github.io', rig).mode === 'sandbox' && M('', 'degaror.github.io', { webdriver: true }).mode === 'sandbox', 'the rigs skip it anywhere: implicitly the sandbox');
  ok(M('?welcome=1', 'localhost').mode === null && M('?devgate=1', 'localhost', rig).mode === null && M('?welcome=1&mode=sandbox', 'localhost').mode === 'sandbox',
     '?welcome=1 / ?devgate=1 force the menu there; with ?mode=sandbox the mode wins');

  // ---- the whole script over a small DOM -------------------------------------------------------------------------
  const page = (q, host, store, n, gpu) => {
    const byId = {};
    const node = tag => {
      const e = { tagName: tag, children: [], parentNode: null, style: {}, dataset: {}, attrs: {}, className: '', _t: '', onclick: null, disabled: false, type: '',
        classList: { add: c => { if (!e.className.split(' ').includes(c)) e.className = (e.className + ' ' + c).trim(); }, toggle() {}, contains: c => e.className.split(' ').includes(c) },
        appendChild(c) { c.parentNode = e; e.children.push(c); if (c.id) byId[c.id] = c; return c; },
        remove() { if (e.parentNode) e.parentNode.children.splice(e.parentNode.children.indexOf(e), 1); e.parentNode = null; if (e.id && byId[e.id] === e) delete byId[e.id]; },
        setAttribute(k, v) { e.attrs[k] = String(v); }, getAttribute(k) { return k in e.attrs ? e.attrs[k] : null; },
        getElementsByTagName: () => [], focus() {},
        getContext: () => ({ getExtension: x => (x === 'WEBGL_debug_renderer_info' ? { UNMASKED_RENDERER_WEBGL: 1 } : x === 'WEBGL_lose_context' ? { loseContext() {} } : null),
                             getParameter: () => gpu || 'NVIDIA GeForce RTX 3080' }),
        get textContent() { return e._t + e.children.map(c => c.textContent).join(''); }, set textContent(v) { e._t = String(v); e.children = []; } };
      return e;
    };
    const head = node('head'), body = node('body');
    const all = () => { const out = [], walk = x => { out.push(x); x.children.forEach(walk); }; walk(body); return out; };
    const st = store || {};
    const w = { navigator: n || nav, location: { search: q, hostname: host }, screen: { width: 1920, height: 1080 }, devicePixelRatio: 1,
      localStorage: { getItem: k => (k in st ? st[k] : null), setItem: (k, v) => { st[k] = String(v); }, removeItem: k => { delete st[k]; } },
      document: { createElement: node, createTextNode: t => ({ textContent: String(t), children: [], className: '', dataset: {}, getAttribute: () => null }), getElementById: id => byId[id] || null, head, body },
      addEventListener() {}, console: { warn: m => (w.warned = w.warned || []).push(m), log() {} } };
    w.window = w;
    vm.runInNewContext(wsrc, Object.assign({ window: w, Promise, Date, JSON, URL }, w));
    w.$ = sel => all().filter(sel);
    w.mode = k => all().find(x => x.className.split(' ').includes('wmode') && x.dataset.mode === k);
    w.screen = () => (byId.welcome ? (all().some(x => x.className.split(' ').includes('wmenu')) ? 'menu' : 'card') : 'none');
    w.press = cls => { const b = all().find(x => x.className.split(' ').includes(cls) && x.onclick); b.onclick(); };
    w.store = st;
    return w;
  };
  const tick = () => new Promise(r => setImmediate(r));
  const pg = async (...a) => { const w = page(...a); await tick(); return w; };   // the menu opens a microtask after the card's promise
  const PAGES = 'degaror.github.io', seen = { 'flydiy.welcome': JSON.stringify({ gpu: 'NVIDIA GeForce RTX 3080', preset: 'gamer' }) };

  // localhost and the rigs: today's skip, byte for byte - nothing built, nothing held, the sandbox
  for (const [q, host, n, what] of [['', 'localhost', nav, 'localhost'], ['', '127.0.0.1', nav, '127.0.0.1'], ['', PAGES, rig, 'a rig on Pages'], ['?mode=sandbox', PAGES, nav, '?mode=sandbox on Pages (card seen)']]) {
    const w = await pg(q, host, Object.assign({}, seen), n);
    ok(w.FLYDIY_MODE === 'sandbox' && !w.FLYDIY_WELCOME && w.screen() === 'none', what + ': no screen, FLYDIY_WELCOME unset (the loader does not wait), FLYDIY_MODE sandbox');
  }
  // a real host, a returning player: the menu, held
  { const w = await pg('', PAGES, Object.assign({}, seen));
    ok(w.screen() === 'menu' && w.FLYDIY_MODE === null && !!w.FLYDIY_WELCOME, 'Pages, a returning player: the menu first, the load held, the mode not chosen');
    const rows = w.$(x => x.className.split(' ').includes('wmode'));
    ok(rows.map(b => b.dataset.mode).join() === 'lab,sandbox,story,settings' && !w.mode('story').disabled && !/coming/.test(w.mode('story').textContent) && !w.mode('sandbox').disabled &&
       !w.mode('lab').disabled && !w.mode('garage') && !w.mode('missions') && !w.mode('continue') && !w.mode('career') && /graphics: 4 gamer/.test(w.mode('settings').textContent) &&
       !rows.some(b => b.className.split(' ').includes('wdim')) && !w.$(x => x.className === 'wwarn').length,
       'LAB-MENU: the rows are Lab, Sandbox, Story (LIVE, G2740), Settings naming the preset - no Garage only, no Mission editor, the careers inside Story; a 3080: nothing greyed, no warning');
    ok(rows.every(b => b.getAttribute('title') === null), 'no row says anything in title= (R17: nothing hover-only)');
    let got = 'unresolved'; w.FLYDIY_WELCOME.then(p => { got = p; });
    w.mode('sandbox').onclick(); await tick(); await tick();
    ok(w.FLYDIY_MODE === 'sandbox' && w.screen() === 'none' && got === null && !w.WELCOME.pick, 'Sandbox: the menu gone, FLYDIY_MODE sandbox, no preset forced (the saved one stands)');
  }
  // G3360 (CAREERS): every career its own document flydiy.career.<id>, the index flydiy.careers = { ids, last }; 'main'
  // migrated in place; Continue = the last played; New career = a NEW id (never over one); the list: Continue / Rename /
  // Delete (asked inside the menu); a broken document skipped; 'dev' never listed
  const doc = (name, extra) => JSON.stringify(Object.assign({ mode: 'career', v: 3, sheds: {}, career: Object.assign({ id: 'x', name, started: '2026-10-13' }, extra || {}) }));
  const IX = st => { try { return JSON.parse(st['flydiy.careers']); } catch (e) { return null; } };
  { const w = await pg('', PAGES, Object.assign({}, seen)); w.mode('story').onclick(); await tick();   // (LAB-MENU: the careers are inside Story)
    ok(!w.mode('continue') && !w.mode('careers'), 'no career saved: no Continue, no Careers... row');
    w.mode('career').onclick(); await tick(); await tick();
    const X = IX(w.store), id = w.FLYDIY_CAREER_ID;
    ok(w.FLYDIY_MODE === 'career' && w.screen() === 'none' && /^c[0-9a-z]+$/.test(id) && w.FLYDIY_CAREER_NAME === 'your career' && X && X.ids.join() === id && X.last === id && !('flydiy.career.fresh' in w.store),
       'New career (none saved): FLYDIY_MODE career, a new id ' + id + ' named "your career", listed and the last; no fresh flag');
  }
  { const main = doc('your career'), saved = { 'flydiy.career.main': main, 'flydiy.career.fresh': '1' };
    const w = await pg('', PAGES, Object.assign({}, seen, saved)); w.mode('story').onclick(); await tick();   // (LAB-MENU: the careers are inside Story)
    const X = IX(w.store);
    ok(!!w.mode('continue') && /“your career” · started 2026-10-13/.test(w.mode('continue').textContent) && !!w.mode('careers') && X && X.ids.join() === 'main' && X.last === 'main' && w.store['flydiy.career.main'] === main,
       "G2740's career migrated in place: the index's first entry 'main', its key and bytes kept; Continue names it with a line");
    ok(!('flydiy.career.fresh' in w.store) && !Object.keys(w.store).some(k => /\.prev$/.test(k)), 'the fresh flag retired (cleared), no .prev backup made');
    w.mode('continue').onclick(); await tick(); await tick();
    ok(w.FLYDIY_MODE === 'career' && w.FLYDIY_CAREER_ID === 'main' && w.store['flydiy.career.main'] === main, "Continue: the career 'main', its document untouched");
    const w2 = await pg('', PAGES, Object.assign({}, seen, { 'flydiy.career.main': main })); w2.mode('story').onclick(); await tick();   // (LAB-MENU: the careers are inside Story)
    ok(/beside your other one/.test(w2.mode('career').textContent), 'New career says it starts beside the others (no backup, nothing replaced)');
    w2.mode('career').onclick(); await tick(); await tick();
    const X2 = IX(w2.store), id = w2.FLYDIY_CAREER_ID;
    ok(id !== 'main' && /^c[0-9a-z]+$/.test(id) && w2.FLYDIY_CAREER_NAME === 'your career 2' && X2.ids.join() === 'main,' + id && X2.last === id && w2.store['flydiy.career.main'] === main && !(('flydiy.career.' + id) in w2.store),
       'New career over a saved one: a NEW id (' + id + '), "your career 2", the old document byte for byte (app.js writes the new one)');
  }
  // the last played, the list, a broken document, the dev career, the story's step
  const many = () => Object.assign({}, seen, {
    'flydiy.career.main': doc('your career'),
    'flydiy.career.c1': doc('the floats one', { story: { beat: 'T2', open: false } }),
    'flydiy.career.c2': '{broken',
    'flydiy.career.c3': doc('your career 3', { story: { beat: 'open', open: true } }),
    'flydiy.career.dev': doc('the dev career'),
    'flydiy.careers': JSON.stringify({ ids: ['main', 'c1', 'c2', 'dev', 'c3', 'c9'], last: 'c1' }) });
  { const w = await pg('', PAGES, many()); w.mode('story').onclick(); await tick();   // (LAB-MENU: the careers are inside Story)
    ok(/“the floats one” · the story · 3 of 8/.test(w.mode('continue').textContent), 'Continue = the last played (c1), its name and its story step (T2: 3 of 8)');
    const X = IX(w.store);
    ok(X.ids.join() === 'main,c1,c2,c3' && X.last === 'c1' && w.store['flydiy.career.c2'] === '{broken', "the index: 'dev' never listed, an id with no document (c9) gone, the broken c2 kept on its key");
    const said = w.mode('careers').textContent;
    w.mode('careers').onclick();
    const ids = w.$(x => x.className === 'wcar').map(x => x.dataset.id);
    ok(ids.join() === 'main,c1,c3' && /3 careers: continue, rename or delete/.test(said), 'Careers...: one row per career (main, c1, c3): the broken c2 skipped, never a crash; dev not shown', ids.join());
    const row = id => w.$(x => x.className === 'wcar' && x.dataset.id === id)[0];
    const act = (id, a) => { const r = row(id); const f = []; const walk = x => { f.push(x); (x.children || []).forEach(walk); }; walk(r); return f.find(x => x.dataset && x.dataset.act === a); };
    ok(['continue', 'rename', 'delete'].every(a => !!act('c1', a)) && w.$(x => x.className === 'wcar').every(r => r.getAttribute('title') === null), "each row: Continue, Rename and Delete written on it (nothing hover-only)");
    // rename, inline
    const before = JSON.parse(w.store['flydiy.career.c3']);
    act('c3', 'rename').onclick();
    const inp = w.$(x => x.className === 'wname')[0];
    ok(inp && inp.value === 'your career 3' && !act('c3', 'delete'), 'Rename: an inline field holding the name');
    inp.value = '   '; act('c3', 'save').onclick();
    ok(JSON.parse(w.store['flydiy.career.c3']).career.name === 'your career 3', 'an empty name is refused (the name kept)');
    act('c3', 'rename').onclick(); w.$(x => x.className === 'wname')[0].value = 'Jolene Air'; w.$(x => x.className === 'wname')[0].onkeydown({ key: 'Escape' });
    ok(JSON.parse(w.store['flydiy.career.c3']).career.name === 'your career 3' && !w.$(x => x.className === 'wname').length, 'Escape leaves it as it was');
    act('c3', 'rename').onclick(); w.$(x => x.className === 'wname')[0].value = '  Jolene   Air '; w.$(x => x.className === 'wname')[0].onkeydown({ key: 'Enter' });
    const after = JSON.parse(w.store['flydiy.career.c3']);
    ok(after.career.name === 'Jolene Air' && JSON.stringify(Object.assign({}, after, { career: Object.assign({}, after.career, { name: before.career.name }) })) === JSON.stringify(before) && /Jolene Air/.test(row('c3').textContent),
       'Enter keeps the name (the document\'s career.name, the rest untouched), the row says it');
    // delete, asked inside the menu
    act('c1', 'delete').onclick();
    ok(/Delete “the floats one”\?/.test(row('c1').textContent) && !!act('c1', 'confirm') && 'flydiy.career.c1' in w.store, 'Delete asks inside the row (no confirm()): nothing gone yet');
    act('c1', 'keep').onclick();
    ok('flydiy.career.c1' in w.store && !!act('c1', 'delete'), '"Keep it": nothing deleted');
    act('c1', 'delete').onclick(); act('c1', 'confirm').onclick();
    const X2 = IX(w.store);
    ok(!('flydiy.career.c1' in w.store) && X2.ids.join() === 'main,c2,c3' && X2.last === 'c3' && !row('c1') && w.store['flydiy.career.main'] && w.store['flydiy.career.dev'],
       'confirmed: the document and its index entry gone, the last moved to the newest left (c3); the others and the dev career untouched');
    act('main', 'continue').onclick(); await tick(); await tick();
    ok(w.FLYDIY_MODE === 'career' && w.FLYDIY_CAREER_ID === 'main' && IX(w.store).last === 'main' && w.screen() === 'none', "the list's Continue: that career, made the last played");
  }
  { const w = await pg('', PAGES, many()); w.mode('story').onclick(); await tick();   // (LAB-MENU: the careers are inside Story)
    w.mode('careers').onclick();
    w.$(x => x.className === 'wlink' && x.textContent === 'back')[0].onclick(); await tick(); await tick();
    ok(w.screen() === 'menu' && !!w.mode('continue') && w.FLYDIY_CAREER_ID === undefined, 'the list\'s back: Story\'s screen again (LAB-MENU), nothing chosen');
  }
  { const w = await pg('', PAGES, Object.assign({}, seen, { 'flydiy.career.main': '{broken' })); w.mode('story').onclick(); await tick();   // (LAB-MENU: the careers are inside Story)
    ok(!w.mode('continue') && !w.mode('careers') && !w.mode('career').disabled && w.store['flydiy.career.main'] === '{broken', 'a broken career save: no Continue, the menu still opens, the document kept on its key');
  }
  // ?mode=career (no menu): the last played; none -> a new one
  { const w = await pg('?mode=career', PAGES, many());
    ok(w.FLYDIY_MODE === 'career' && w.FLYDIY_CAREER_ID === 'c1' && w.screen() === 'none', '?mode=career: the last played career (c1), no menu');
    const w2 = await pg('?mode=career', PAGES, Object.assign({}, seen));
    ok(/^c[0-9a-z]+$/.test(w2.FLYDIY_CAREER_ID || '') && IX(w2.store).last === w2.FLYDIY_CAREER_ID, '?mode=career with none saved: a new career');
    const w3 = await pg('?career=1', PAGES, many());
    ok(w3.FLYDIY_MODE === 'career' && w3.FLYDIY_CAREER_ID === undefined, '?career=1 (the dev career): nothing chosen here (app.js: flydiy.career.dev)');
  }
  // the pure half: two New careers in the same millisecond never share an id
  { const st = {}, S = { getItem: k => (k in st ? st[k] : null), setItem: (k, v) => { st[k] = String(v); }, removeItem: k => { delete st[k]; } };
    const a = WL.careers.create(S, 1000), b = WL.careers.create(S, 1000);
    ok(a.id !== b.id && WL.careers.idOk(a.id) && WL.careers.idOk(b.id) && !WL.careers.idOk('dev') && !WL.careers.idOk('main.prev'), 'two New careers at the same instant: two ids (' + a.id + ', ' + b.id + '); dev and main.prev are no ids');
  }
  // a first visit: the card, then the menu; the card's pick is today's
  { const w = await pg('', PAGES, {});
    ok(w.screen() === 'card' && /^Use /.test(w.$(x => x.className === 'wplay')[0].textContent), 'a first visit: the graphics card first ("Use <preset>": the menu follows)');
    w.press('wplay'); await tick(); await tick();
    ok(w.screen() === 'menu' && w.WELCOME.pick === 'gamer' && JSON.parse(w.store['flydiy.welcome']).preset === 'gamer', '...then the menu, the pick taken and remembered');
    w.mode('sandbox').onclick(); await tick(); await tick();
    ok(w.FLYDIY_MODE === 'sandbox' && w.WELCOME.pick === 'gamer', '...Sandbox: the pick reaches the graphics menu as on the first run today');
  }
  // the menu's Settings: the card in place, back, or a new preset taken
  { const w = await pg('', PAGES, Object.assign({ 'flydiy.gfx': JSON.stringify({ preset: 'retro' }) }, seen));
    w.mode('settings').onclick();
    ok(w.screen() === 'card' && w.$(x => x.className === 'wplay')[0].textContent === 'Use ' + WL.LABEL.retro, "Settings: the card, opened on the saved preset");
    w.$(x => x.className === 'wlink' && x.textContent === 'back')[0].onclick(); await tick(); await tick();
    ok(w.screen() === 'menu' && !w.WELCOME.pick, '...back: the menu, nothing chosen (a custom mix in GRAPHICS is kept)');
    w.mode('settings').onclick(); w.$(x => x.className === 'pill' && x.dataset.p === 'potato')[0].onclick(); w.press('wplay'); await tick(); await tick();
    ok(w.screen() === 'menu' && w.WELCOME.pick === 'potato' && /graphics: 1 laptop/.test(w.mode('settings').textContent), '...a preset chosen there is the pick, the row says it');
  }
  // ?mode=sandbox on a FORCED welcome (localhost ?welcome=1): today's path - the card alone, "Play on", the pick, no menu
  { const w = await pg('?welcome=1&mode=sandbox', 'localhost', Object.assign({}, seen));
    ok(w.FLYDIY_MODE === 'sandbox' && w.screen() === 'card' && /^Play on /.test(w.$(x => x.className === 'wplay')[0].textContent), '?welcome=1&mode=sandbox: the card as today ("Play on <preset>"), the mode known');
    let got = null; w.FLYDIY_WELCOME.then(p => { got = p; });
    w.press('wplay'); await tick(); await tick();
    ok(w.screen() === 'none' && got === 'gamer' && w.WELCOME.pick === 'gamer' && w.FLYDIY_MODE === 'sandbox', '...Play: no menu, FLYDIY_WELCOME resolves with the pick (today\'s boot path)');
  }
  { const w = await pg('?welcome=1', 'localhost', Object.assign({}, seen));
    w.press('wplay'); await tick(); await tick();
    ok(w.screen() === 'menu', '?welcome=1 alone on localhost: the card, then the menu (the forced screen, whole)'); }
  { const w = await pg('?mode=garage', PAGES, Object.assign({}, seen));
    ok(w.FLYDIY_MODE === 'sandbox' && !w.FLYDIY_WELCOME && (w.warned || []).some(m => /mode=garage/.test(m)), '?mode=garage: the sandbox at once, said in the console'); }
  // a phone: no device card (PHONE-NO-GATE, the user 3 Nov) - the profile switch is the pure half's (this stub has no PROFILE,
  // so the menu follows here; the page boots the phone garage)
  { const w = await pg('', PAGES, {}, { userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) Mobile', userAgentData: { mobile: true } }, 'Adreno (TM) 740');
    ok(w.screen() !== 'card' && !w.$(x => x.className === 'wlink' && /try anyway/.test(x.textContent)).length, 'a phone: no device card, no "try anyway" (screen: ' + w.screen() + ')'); }
  // LAB-MENU: the Lab row - the garage mode (the phone profile where there is one: this stub has none, profile.js's half is GATE EXPERIENCE's)
  { const w = await pg('', PAGES, Object.assign({}, seen));
    let got = 'unresolved'; w.FLYDIY_WELCOME.then(p => { got = p; });
    w.mode('lab').onclick(); await tick(); await tick();
    ok(w.FLYDIY_MODE === 'garage' && w.screen() === 'none' && got === null, 'LAB-MENU: the Lab row - the menu gone, FLYDIY_MODE garage (the phone garage)'); }
  // Story's back: the menu again
  { const w = await pg('', PAGES, Object.assign({}, seen)); w.mode('story').onclick(); await tick();
    w.$(x => x.className === 'wlink' && x.textContent === 'back')[0].onclick(); await tick(); await tick();
    ok(w.screen() === 'menu' && !!w.mode('lab') && !!w.mode('story') && w.FLYDIY_MODE === null, 'LAB-MENU: Story\'s back - the main menu again, nothing chosen'); }
  // below the minimum (the user's EliteBook, an HD 620): Story and Sandbox greyed, still buttons; a warning card first; back = the menu
  { const HD = 'ANGLE (Intel, Intel(R) HD Graphics 620 (0x00005916) Direct3D11 vs_5_0 ps_5_0, D3D11)';
    const w = await pg('', PAGES, { 'flydiy.welcome': JSON.stringify({ gpu: WL.cleanGpu(HD), preset: 'potato' }) }, nav, HD);
    const dim = k => !!w.mode(k) && w.mode(k).className.split(' ').includes('wdim');
    ok(w.screen() === 'menu' && dim('sandbox') && dim('story') && !dim('lab') && !dim('settings') && !w.mode('sandbox').disabled && !w.mode('story').disabled &&
       w.$(x => x.className === 'wwarn').length === 1 && /minimum/.test(w.$(x => x.className === 'wwarn')[0].textContent),
       'LAB-MENU: an HD 620 - Story and Sandbox greyed but still buttons, the Lab and Settings not; one warning line naming the minimum');
    w.mode('sandbox').onclick(); await tick();
    const warn = w.$(x => x.className === 'wplay' && x.dataset.act === 'proceed')[0];
    ok(w.screen() === 'menu' && !!warn && /anyway/.test(warn.textContent) && w.FLYDIY_MODE === null && !w.mode('sandbox'), 'LAB-MENU: the greyed Sandbox pressed - a warning card first (proceed / back), nothing chosen yet');
    w.$(x => x.className === 'wlink' && x.dataset.act === 'back')[0].onclick(); await tick(); await tick();
    ok(w.screen() === 'menu' && !!w.mode('sandbox') && w.FLYDIY_MODE === null, 'LAB-MENU: ...back - the menu again');
    w.mode('sandbox').onclick(); await tick();
    w.$(x => x.className === 'wplay' && x.dataset.act === 'proceed')[0].onclick(); await tick(); await tick();
    ok(w.FLYDIY_MODE === 'sandbox' && w.screen() === 'none', 'LAB-MENU: ...proceed - the sandbox, as asked');
    const w2 = await pg('', PAGES, { 'flydiy.welcome': JSON.stringify({ gpu: WL.cleanGpu(HD), preset: 'potato' }) }, nav, HD);
    w2.mode('story').onclick(); await tick(); w2.$(x => x.className === 'wplay' && x.dataset.act === 'proceed')[0].onclick(); await tick(); await tick();
    ok(!!w2.mode('career') && !!w2.mode('careerSkip') && w2.FLYDIY_MODE === null, 'LAB-MENU: the greyed Story, proceeded - Story\'s own screen (New career, no tutorial ...)'); }
  // the 0 rung chosen on a strong card: greyed too (the user: "If minimal settings have been selected"); the 1 Laptop rung: a warning line, nothing greyed
  { const w = await pg('', PAGES, Object.assign({ 'flydiy.gfx': JSON.stringify({ preset: 'laptop' }) }, seen));
    ok(w.mode('sandbox').className.split(' ').includes('wdim') && w.mode('story').className.split(' ').includes('wdim'), 'LAB-MENU: the 0 rung chosen (a 3080) - Story and Sandbox greyed');
    const w2 = await pg('', PAGES, Object.assign({ 'flydiy.gfx': JSON.stringify({ preset: 'potato' }) }, seen));
    ok(!w2.mode('sandbox').className.split(' ').includes('wdim') && !w2.mode('story').className.split(' ').includes('wdim') && w2.$(x => x.className === 'wwarn').length === 1,
       'LAB-MENU: the 1 Laptop rung - a warning line, nothing greyed'); }
  // Settings' developer line: the Mission editor (the user: "under the dev tab in the menu options")
  { const w = await pg('', PAGES, Object.assign({}, seen)); w.mode('settings').onclick();
    const me = w.$(x => x.className === 'wlink' && x.dataset.act === 'missions')[0];
    ok(!!me && /Mission editor/.test(me.textContent) && /location\.href = 'tools\/mission_editor\.html'/.test(String(me.onclick)), 'LAB-MENU: Settings carries the developer line - the Mission editor, opening tools/mission_editor.html'); }
  // the CSS: every row a 48 px target or more, three greys and one accent, IBM Plex Sans
  const css = (/const CSS = `([\s\S]*?)`;/.exec(wsrc) || [])[1] || '';
  const mh = /#welcome \.wmode \{[^}]*min-height:(\d+)px/.exec(css);
  ok(mh && +mh[1] >= 48 && /#welcome \.wmodes \{[^}]*gap:(\d+)px/.exec(css)[1] >= 8, 'the rows: min-height ' + (mh && mh[1]) + ' px, 8 px apart (MOBILE-GARAGE R1/R3)');
  // G3360 (CAREERS): the garage's look - the menu reads the --ed-* tokens (editor.css's one token root names #welcome), IBM
  // Plex Sans upright, no serif, no italics; the careers list's rows 56 px
  const edcss = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'editor.css'), 'utf8');
  const menuCss = css.slice(css.indexOf('G2210 THE MODE MENU'));
  ok(/:is\([^)]*#welcome[^)]*\) \{\s*--ed-panel/.test(edcss) && /\.wmode \{[^}]*var\(--ed-ink\)/.test(css) && /\.wcar \{[^}]*var\(--ed-btn-bg\)/.test(css) && !/--w-[a-z]+/.test(css) &&
     /\.wmode \{[^}]*'IBM Plex Sans'/.test(css) && !/italic|serif['";,\s]*[;}]|Georgia|Times/.test(menuCss.replace(/sans-serif/g, '')),
     "the menu: the garage's --ed-* tokens (editor.css's token root names #welcome), IBM Plex Sans upright, no serif, no italics");
  const ch = /#welcome \.wcar \{[^}]*min-height:(\d+)px/.exec(css);
  ok(ch && +ch[1] >= 56 && +mh[1] >= 56, 'the menu and the careers list: rows min-height 56 px (' + (mh && mh[1]) + ', ' + (ch && ch[1]) + ')');
  // ONE GLOBAL, ONE WRITER; NO NEW DEVICE TESTS (MOBILE-GARAGE §6: code asks the mode or the profile, never the device)
  const SRC = path.join(__dirname, '..', 'src');
  const files = []; const walk = d => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (/\.js$/.test(f)) files.push(p); } };
  walk(SRC); files.push(path.join(__dirname, 'build.js'));
  const writes = files.filter(f => /FLYDIY_MODE\s*=[^=]/.test(fs.readFileSync(f, 'utf8'))).map(f => path.relative(path.join(__dirname, '..'), f).split(path.sep).join('/'));   // G2203: posix separators (Windows printed srciewer\...)
  ok(writes.join() === 'src/viewer/welcome.js', 'FLYDIY_MODE is written by welcome.js alone (' + writes.join(', ') + ')');
  const cw = files.filter(f => /FLYDIY_CAREER_(ID|NAME)\s*=[^=]/.test(fs.readFileSync(f, 'utf8'))).map(f => path.relative(path.join(__dirname, '..'), f).split(path.sep).join('/'));
  ok(cw.join() === 'src/viewer/welcome.js', 'G3360: FLYDIY_CAREER_ID / _NAME are written by welcome.js alone (' + cw.join(', ') + ')');
  // the device tests outside welcome.js, as they stood on 6 Oct: the three rig tests (app.js PACE, update_now.js, gfx_settings.js:
  // the same G528 test) and the two records that only report the browser (flight_recorder.js, diag.js). A new one fails here
  // G2203 (game integration over train 38): gfx_settings.js 2 = the G528 rig test + HW-COVERAGE's localhost skip of the runtime
  // step-down (G1995, train 38: offWhy's host test, landed after WELCOME-MODES' base)
  // PERF-BENCH (17 Nov, L40h): perf_bench.js 1 = the benchmark's device RECORD (navigator.userAgent in its trace, like the flight
  // recorder's) - it reports the machine, it never branches on it; not a widening for anything else
  const KNOWN = { 'src/viewer/app.js': 1, 'src/viewer/update_now.js': 1, 'src/viewer/gfx_settings.js': 2, 'src/viewer/flight_recorder.js': 1, 'src/viewer/diag.js': 2, 'src/viewer/perf_bench.js': 1 };
  const DEV = /navigator\.userAgent|userAgentData|location\.hostname|location\.host\b|pointer:\s*coarse|innerWidth\s*</g;
  const extra = [];
  for (const f of files) { const r = path.relative(path.join(__dirname, '..'), f).split(path.sep).join('/'); if (r === 'src/viewer/welcome.js' || r === 'tools/build.js') continue;
    const n = (fs.readFileSync(f, 'utf8').replace(/\.uX \{[^}]*\}/g, '').match(DEV) || []).length;
    // update_now.js: its rig test + its pill's coarse-pointer CSS; storage_ui.js (HANGAR-STORAGE G2690): its phone layout's
    // coarse-pointer CSS (the study's "phone: tap a card, then a column") - CSS, not a device test in code
    const allow = r === 'src/viewer/update_now.js' ? 2 : r === 'src/viewer/storage_ui.js' ? 1 : (KNOWN[r] || 0);
    if (n > allow) extra.push(r + ' ' + n + ' > ' + allow); }
  ok(!extra.length, 'no device test outside welcome.js beyond the six of 6 Oct (rigs, records, the pill\'s CSS)' + (extra.length ? ': ' + extra.join('; ') : ''));
};

// AA-AUTO (G4181; the user 15 Dec ~11:50 via A0: "yes, 4x auto on gamer at 5K, keep 8x selectable"): gamer's aa row is 'auto' - 8x up to
// 2560 x 1440 drawing-buffer pixels, 4x above; 'smooth' picked stays 8x on any screen; a custom mix's saved 8x is never overridden
{ const W5 = (px, store) => { const w = makeWindow(store || {}); w.FLYDIY_AA.canvasPx = () => px;
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'gfx_settings.js'), 'utf8'), Object.assign({ window: w, setInterval: () => 0, clearInterval: () => {} }, w)); w.GFX.onWorld(); return w; };
  const k5 = W5(5120 * 1440), k4 = W5(3840 * 2160), kq = W5(2560 * 1440), kh = W5(1920 * 1080);
  ok(k5.GFX.get().preset === 'gamer' && k5.GFX.get().aa === 'auto' && k5.FLYDIY_AA.tier() === 'msaa4' && k4.FLYDIY_AA.tier() === 'msaa4' && k5.GFX.aaTier() === 'msaa4',
    `AA-AUTO: gamer at 5120 x 1440 (and 4K) draws 4x (${k5.FLYDIY_AA.tier()}, ${k4.FLYDIY_AA.tier()})`);
  ok(kq.FLYDIY_AA.tier() === 'msaa' && kh.FLYDIY_AA.tier() === 'msaa' && kh.GFX.aaTier() === 'msaa', `AA-AUTO: gamer at 2560 x 1440 and 1920 x 1080 keeps 8x (${kq.FLYDIY_AA.tier()}, ${kh.FLYDIY_AA.tier()})`);
  const st = {}; const kp = W5(5120 * 1440, st); kp.GFX.set('aa', 'msaa'); const kp2 = W5(5120 * 1440, st);
  ok(kp.FLYDIY_AA.tier() === 'msaa' && kp.GFX.get().preset === 'custom' && kp2.GFX.get().aa === 'msaa' && kp2.FLYDIY_AA.tier() === 'msaa',
    `AA-AUTO: 'smooth' picked at 5K is 8x, a custom mix, and kept at the next load (${kp.FLYDIY_AA.tier()}, ${kp.GFX.get().preset}, reload ${kp2.FLYDIY_AA.tier()})`);
  const og = W5(5120 * 1440, { 'flydiy.gfx': JSON.stringify(Object.assign({}, kh.GFX.PRESETS.gamer, { aa: 'msaa', preset: 'gamer', pv: 14 })) });
  const oc = W5(5120 * 1440, { 'flydiy.gfx': JSON.stringify(Object.assign({}, kh.GFX.PRESETS.gamer, { aa: 'msaa', density: 128, preset: 'custom', pv: 14 })) });
  ok(og.GFX.get().aa === 'auto' && og.GFX.get().preset === 'gamer' && og.FLYDIY_AA.tier() === 'msaa4' && oc.GFX.get().aa === 'msaa' && oc.GFX.get().preset === 'custom' && oc.FLYDIY_AA.tier() === 'msaa',
    `AA-AUTO (pv 15): a gamer saved with gamer's old smooth takes auto (${og.GFX.get().aa}, 4x at 5K: ${og.FLYDIY_AA.tier()}); a custom mix's smooth stays 8x (${oc.GFX.get().aa}, ${oc.FLYDIY_AA.tier()})`);
  const gs = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'gfx_settings.js'), 'utf8'), ar = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'aa_resolve.js'), 'utf8');
  ok(/const AA_AUTO_PX = 2560 \* 1440;/.test(gs) && /\{ v: 'auto', label: 'auto', why: '8x MSAA on a screen up to 2560 x 1440 pixels, 4x above it/.test(gs) && /canvasPx: \(\) => S\.w \* S\.h,/.test(ar)
    && ['laptop', 'potato', 'retro', 'current', 'ultra'].every(p => kh.GFX.PRESETS[p].aa !== 'auto'),
    "AA-AUTO: the line is 2560 x 1440 drawing-buffer pixels (aa_resolve's canvasPx), the menu's help says it, and only gamer is auto"); }

modes().catch(e => { console.log('  FAIL the mode menu threw: ' + (e && e.stack || e)); fails++; }).then(() => {
  console.log(fails ? 'GATE GFX: FAIL' : 'GATE GFX: PASS');
  process.exit(fails ? 1 : 0);
});
