#!/usr/bin/env node
// GATE LIVERY (G775) — one aeroplane's finish never reaches the next one.
//
//   node tools/_livery_check.js [--verbose] [--selftest]
//      -> "GATE LIVERY: PASS|FAIL", non-zero on FAIL
//
// THE REPORT (the user): "at some point, tests were loading the cessna, then
// the default plane came back, but with the cessna livery, the metallic paint,
// but still the original plane's color." Reproduced in headless Chrome before
// anything was changed: load builds/cessna172r_2026-11-08.json, drop the
// working build, reload — the default aeroplane booted in its OWN colour
// (the colour is `spec.paint`, which the finish does not carry) under the
// Cessna's metal flake on twelve sections and its two metallic markings, and
// the join then exported that state into the spec, so the next save kept it.
//
// THE CAUSE WAS STATE, NOT THE POOL. Every load writes its finish to the
// `flydiy.aeroSections` pref (finishFromSpec -> aeroSavePrefs); the editor
// read that pref back at script eval; and the game's boot seed skips
// applySpec for a spec with no cage — the default plane — so nothing ever
// replaced what the pref said. The pool (aeroskin.js AERO_POOL) was measured
// clean: a direct A -> B load in the page leaves B byte-identical to a fresh
// boot. It is proven here anyway, because it is the other half of the claim.
//
// WHAT RUNS. No harness boots `_cage_ui.js` whole (it is the page), so this
// runs the editor's OWN finish code — the per-section maps, the prefs keeper,
// the boot read, finishFromSpec / finishToSpec, the marking's DEC and its kit,
// secMat, cut out of the source by declaration — and app.js's OWN seedEditor,
// over a localStorage shared between "page loads" (one vm context each) and
// the real AEROSKIN factory under the vendor three.js. Only the DOM is a stub.
// An applySpec stand-in carries the one thing applySpec does to the finish,
// and the source check below holds applySpec to it.
//
//   1  THE SEQUENCE, BOTH WAYS. A (the Cessna) then B (the default plane, no
//      cage), B' (the default plane with a finish of its own) after A, and A
//      after B': the second aeroplane's finish, every section's material
//      (colour, metalness, roughness, clear coat, the flake, the detail map
//      and its tile, the field, the wear rate) and the marking block equal a
//      clean load of that aeroplane in an empty browser — and A really does
//      wear its metal when loaded first, so the fingerprint can see it.
//   2  THE BOOT. A game page holds the FACTORY finish before any spec reaches
//      it, whatever the pref says (what an early join export would write); a
//      bench page still gets its memory back.
//   3  THE POOL. The factory's key covers every dial: two looks differing by
//      one dial are two materials, a look built after its neighbour equals
//      the same look built in a fresh pool, and building B leaves A's pooled
//      objects exactly as they were — in either order.
//   4  THE SOURCE. applySpec applies the finish unconditionally; the module
//      boots through aeroBootPrefs and never reads the pref bare; the decal
//      panel's read is guarded the same way.
//
//   5  THE STRUTS (G1912 STRUT-LIVERY). Every validated build (builds/*.json)
//      and every stock build, loaded through finishFromSpec: the lift, cabane
//      and interplane struts resolve to their painted pin in the colour their
//      parent wears, and secMat hands the layer exactly that paint (what the
//      flown bake and the parked cook capture); no stock build pins a strut to
//      bare metal.
// NEGATIVE-VERIFIED (--selftest): the guard removed, the seed's finish
// removed, both removed (the shipped bug), metalK out of the pool key, and
// (G1912) the strut pin's load read removed, the stock Cub's pin put back, the
// wears-parent walk on the parent's finish base — each must turn this gate red.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const rd = p => fs.readFileSync(path.join(ROOT, p), 'utf8').replace(/\r\n/g, '\n');
const THREE = require(path.join(ROOT, 'vendor', 'three.min.js'));
const CORE = require(path.join(__dirname, 'flight_core.js'));
const VERBOSE = process.argv.includes('--verbose');

// ---- the sources ------------------------------------------------------------
const SRC0 = {
  ui: rd('tools/_cage_ui.js'),
  app: rd('src/viewer/app.js'),
  skin: rd('src/viewer/aeroskin.js'),
  page5: rd('tools/_cage_page5.js'),   // G1912: the stock builds' finishes
  garage: rd('src/viewer/garage.js'),  // LIVERY-5: the save envelope
};

// One declaration, by name, balanced: a function to its closing brace, a
// const / let to its terminating semicolon. Strings, templates and comments
// are skipped, so a brace in a comment does not count.
function grab(src, re, what) {
  const m = re.exec(src);
  if (!m) throw new Error('the gate cannot find ' + what + ' in the source');
  const i = m.index;
  const isFn = /^\s*function\b/.test(src.slice(i, i + 64));
  let depth = 0, braced = false;
  for (let j = i; j < src.length; j++) {
    const c = src[j], d = src[j + 1];
    if (c === '/' && d === '/') { j = src.indexOf('\n', j); if (j < 0) break; continue; }
    if (c === '/' && d === '*') { j = src.indexOf('*/', j + 2) + 1; continue; }
    if (c === '"' || c === "'" || c === '`') {
      for (j++; j < src.length && src[j] !== c; j++) if (src[j] === '\\') j++;
      continue;
    }
    if (c === '{' || c === '(' || c === '[') { depth++; if (c === '{') braced = true; }
    else if (c === '}' || c === ')' || c === ']') {
      depth--;
      if (isFn && depth === 0 && c === '}' && braced) return { at: i, text: src.slice(i, j + 1) };
    } else if (c === ';' && depth === 0 && !isFn) return { at: i, text: src.slice(i, j + 1) };
  }
  throw new Error('unbalanced declaration: ' + what);
}

// the editor's finish code, in source order
const UI_DECLS = [
  ['AK', /^const AK = /m], ['CONS_MAP', /^const CONS_MAP = /m], ['consOf', /^const consOf = /m],
  ['secTint', /^const secTint = /m], ['secFin', /^const secFin = /m],
  ['secTile', /^const secTile = /m], ['secCc', /^const secCc = /m],
  ['secMetal', /^const secMetal = /m], ['secFieldL', /^const secFieldL = /m],
  ['secWear', /^const secWear = /m], ['WEAR', /^const WEAR = /m], ['WEAR_KEYS', /^const WEAR_KEYS = /m],
  ['AERO_PREF', /^const AERO_PREF = /m], ['aeroLoadPrefs', /^function aeroLoadPrefs\(/m],
  ['aeroLoadGlass', /^function aeroLoadGlass\(/m], ['aeroSavePrefs', /^function aeroSavePrefs\(/m],
  ['aeroPrefsOwn', /^const aeroPrefsOwn = /m], ['aeroBootPrefs', /^function aeroBootPrefs\(/m],
  ['SEC_LIVE', /^const SEC_LIVE = /m], ['SEC_CTX', /^const SEC_CTX = /m],
  ['SEC_EPOCH', /^let SEC_EPOCH = /m], ['SEC_OVER', /^const SEC_OVER = /m], ['secMat', /^function secMat\(/m],
  ['DEC', /^const DEC = /m], ['DEC_DEF', /^const DEC_DEF = /m], ['decKitIn', /^let decKitIn = /m],
  ['decKitDefaults', /^function decKitDefaults\(/m], ['decLoadPrefs', /^function decLoadPrefs\(/m],
  ['decSavePrefs', /^function decSavePrefs\(/m], ['finishToSpec', /^function finishToSpec\(/m],
  ['finishFromSpec', /^function finishFromSpec\(/m], ['matPanelSig', /^let matPanel = /m],
  ['GLASS', /^const GLASS = /m], ['GLASS_DEFV', /^const GLASS_DEFV = /m],
];

// ---- the DOM, stubbed: a canvas whose 2D context answers everything ---------
const ctx2d = () => new Proxy({}, {
  get: (t, k) => {
    if (k in t) return t[k];
    if (k === 'createImageData' || k === 'getImageData')
      return (a, b, c, d) => { const w = ((c != null ? c : a) | 0) || 1, h = ((d != null ? d : b) | 0) || 1;
                               return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }; };
    if (k === 'measureText') return () => ({ width: 10, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 });
    if (/^create(Linear|Radial)Gradient$|^createPattern$/.test(k)) return () => ({ addColorStop() {} });
    return () => {};
  },
  set: (t, k, v) => { t[k] = v; return true; },
});
const canvas = () => { const g = ctx2d(); return { width: 1, height: 1, style: {}, getContext: () => g }; };

// ONE BROWSER: the store every page load of it shares
const browser = () => {
  const m = new Map();
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)),
           removeItem: k => m.delete(k), keys: () => [...m.keys()] };
};

// THE FACTORY, ONCE PER SOURCE SET. Its texture bakes are procedural and cost
// seconds on the CPU, so every page load of a run shares one AEROSKIN module
// — which is STRICTER than a reload, not looser: the pool then persists from
// one "page" to the next, so a look pooled by the first aeroplane is there to
// be wrongly handed to the second. `aeroDispose` is the fresh pool.
const SKINS = new Map();
function skinOf(SRC) {
  if (SKINS.has(SRC.skin)) return SKINS.get(SRC.skin);
  const W = { THREE, console, Math, JSON, Object, Array, Map, Set, Number, String, Boolean,
              Float32Array, Uint8Array, Uint8ClampedArray, Uint16Array, Int8Array, Int16Array,
              Uint32Array, isFinite, Infinity, NaN, performance, setTimeout, clearTimeout,
              document: { createElement: k => (k === 'canvas' ? canvas() : { style: {} }) } };
  W.window = W; W.globalThis = W;
  vm.createContext(W);
  vm.runInContext(SRC.skin, W, { filename: 'aeroskin.js' });
  SKINS.set(SRC.skin, W.AEROSKIN);
  return W.AEROSKIN;
}

// ONE PAGE LOAD. `game` is the game's CAGE_IN_GAME flag. The editor bundle is
// ahead of aeroskin.js in the game (DEC takes its fallback literal), so the
// factory is handed over after the slice has run, and the order is kept.
function page(SRC, store, game, cons) {
  const W = { THREE, console, Math, JSON, Object, Array, Map, Set, Number, String, Boolean,
              isFinite, Infinity, NaN, localStorage: store };
  W.window = W; W.globalThis = W;
  if (game) W.CAGE_IN_GAME = 1;
  vm.createContext(W);
  const parts = UI_DECLS.map(([nm, re]) => grab(SRC.ui, re, '_cage_ui.js ' + nm)).sort((a, b) => a.at - b.at);
  // (LIVERY-5: SYNC / DEC_RELOAD are the panel's row refreshers finishFromSpec calls since G2829 - no panel here)
  const prelude = 'const P = { intCons: ' + JSON.stringify(cons) + ' };\nconst aeroOn = () => true;\n' +
                  'const SYNC = {}, DEC_RELOAD = [];\n';
  const tail = '\nwindow.__ED = { aeroBootPrefs, finishFromSpec, finishToSpec, secMat, SEC_OVER };';
  vm.runInContext(prelude + parts.map(p => p.text).join('\n') + tail, W, { filename: '_cage_ui.js (slice)' });
  W.AEROSKIN = skinOf(SRC);
  const ED = W.__ED, A = W.AEROSKIN;
  ED.aeroBootPrefs();                        // what the module does at eval
  // app.js's own seed, over an applySpec that does to the finish exactly what
  // the real one does (held to it by the source check)
  const seedSrc = grab(SRC.app, /^ {2}function seedEditor\(\)/m, 'app.js seedEditor').text;
  const seed = spec => {
    W.CAGE_UI = { applySpec: s => ED.finishFromSpec(s && s.finish), finishFromSpec: ED.finishFromSpec,
                  build: () => {} };
    W.GARAGE_SPEC = { images: () => null };
    W.__SPEC = JSON.parse(JSON.stringify(spec));
    // LIVERY-5: the seed arms the garage's flood around its first build (G3358: garageFloodArm(slotOnStand())) -
    // app.js names the rig does not own; stubbed as the no-op they are to the finish
    vm.runInContext('(() => { let edSeeded = false; const genSpec = window.__SPEC;\n' +
                    'const garageFloodArm = () => {}, slotOnStand = () => \'\';\n' + seedSrc +
                    '\nseedEditor(); })()', W, { filename: 'app.js seedEditor' });
  };
  return { W, ED, A, seed };
}

// ---- fingerprints -------------------------------------------------------------
const f4 = x => (x == null ? '-' : (+x).toFixed(4));
function matFp(m) {
  if (!m) return 'none';
  const U = (m.userData && m.userData.aeroU) || {};
  const v = k => (U[k] ? U[k].value : null);
  return [m.type, m.userData.aeroFinish, m.color ? m.color.getHexString() : '-',
    'met' + f4(m.metalness), 'r' + f4(m.roughness), 'cc' + f4(m.clearcoat), 'ccr' + f4(m.clearcoatRoughness),
    'op' + f4(m.opacity), 'fl' + f4(v('uFlake')), 'tile' + f4(v('uTileM') && v('uTileM').x),
    'nrm' + f4(v('uDetail') && v('uDetail').x), 'wk' + f4(v('uWearK')),
    'fld' + (v('uField') ? v('uField').toArray().map(f4).join(',') : '-'),
    'det' + (v('tDetail') ? m.userData.aeroFinish : '-'),
    'map' + (m.map ? 1 : 0), 'MK' + (m.userData.aeroMetalK || 0)].join('|');
}
function decFp(A) {
  const U = A.aeroSharedU(THREE);
  const n = U.uDecN.value, arr = k => U[k].value.slice(0, n).map(q => q.toArray().map(f4).join(',')).join(';');
  return 'n' + n + ' ' + ['uDecA', 'uDecB', 'uDecC'].map(arr).join(' / ');
}
// the aeroplane as the page holds it: every declared section's material, the
// marking block (the editor's live state, through the flight side's own door),
// and the finish it would export
function state(pg, spec) {
  const fin = pg.ED.finishToSpec();
  const mats = {};
  for (const nm of Object.keys(pg.A.AERO_SEC)) mats[nm] = matFp(pg.ED.secMat(nm, {}));
  pg.A.aeroApplySpecDecals(THREE, { finish: fin, paint: spec.paint, meta: spec.meta });
  return { fin: JSON.stringify(fin), mats, dec: decFp(pg.A) };
}

// ---- the builds ---------------------------------------------------------------
const A_ENV = JSON.parse(rd('builds/cessna172r_2026-11-08.json'));
const SPEC_A = CORE.genNormaliseSpec(A_ENV.spec);
const SPEC_B = CORE.genNormaliseSpec({});                          // the default plane: no cage
// ...with a finish of its own. Laid on the NORMALISED default: a bare
// `{ finish }` is sniffed as a pre-G3 flat spec by genNormaliseSpec, which
// keeps no finish — the working build a page holds is always sectioned.
const SPEC_B2 = Object.assign(CORE.genNormaliseSpec({}), { finish: {
  sections: { body: { tint: 0x2a6f97 }, spat: { rough: 1.4 } },
  decals: { regH: 0.34 } } });
// key-order-free JSON, for "the same finish"
const canon = v => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x)
  ? Object.keys(x).sort().reduce((o, q) => { o[q] = x[q]; return o; }, {}) : x));
// ONE-CESSNA (15 Nov): the finish a spec CARRIES as the page reads it - a pre-G345 build's legacy `finish.wear` at 0 means
// no wear (aeroweather.js aeroWxMacroFromSpec: age = flight = 0) and the page writes deviations only, nothing at zero, so
// it is not carried back; any other wear stays as written (a wear the page lost is still red). THE Cessna, list:50, carries
// wear: 0 in its file
const finishRead = f => { if (!f || f.wear !== 0 || f.weather) return f || null; const g = Object.assign({}, f); delete g.wear; return g; };
const consOfSpec = s => (s.cage && s.cage.intCons != null ? s.cage.intCons : 2);

// LIVERY-5, LIVERY-10: the slot arithmetic, off the module (22 slots, ten layers, the first five on the pages they always had;
// GATE LIVERY10 holds the rest)
function A_ok(SRC) {
  const A = skinOf(SRC);
  return A.AERO_KIT_LAYERS === 10 && (A.AERO_KIT_PAGES || []).join(',') === '3,4,5,1,2' && A.AERO_MAXD === 22 &&
         /#define AERO_MAXD 22\n/.test(SRC.skin) && typeof A.aeroDecalImage === 'undefined';
}
function run(SRC) {
  const fail = [];
  let checks = 0;
  const check = (ok, label, extra) => { checks++; if (!ok) fail.push(label + (extra ? ' — ' + extra : '')); return ok; };
  const log = (...a) => { if (VERBOSE) console.log(...a); };

  // a clean load of `spec` in an empty browser, as a game page
  const clean = spec => { const pg = page(SRC, browser(), 1, consOfSpec(spec)); pg.seed(spec); return state(pg, spec); };
  const cmp = (tag, got, want) => {
    check(got.fin === want.fin, tag + ': the finish it would export is its own', got.fin + ' vs ' + want.fin);
    const bad = Object.keys(want.mats).filter(k => got.mats[k] !== want.mats[k]);
    check(!bad.length, tag + ': every section wears its own material',
          bad.length + ' differ, e.g. ' + bad.slice(0, 2).map(k => k + ': ' + got.mats[k] + ' vs ' + want.mats[k]).join(' ; '));
    check(got.dec === want.dec, tag + ': the marking block is its own', got.dec.slice(0, 160) + ' vs ' + want.dec.slice(0, 160));
    log('  ' + tag + ': ' + Object.keys(want.mats).length + ' sections, ' + bad.length + ' differ from a clean load');
    return bad.length;
  };

  // G2870 THE PATTERNS: a build wearing the user's two (a sunburst on the
  // tail with transparent between the rays, a fade on the wings into the
  // paint) plus a three-stop gradient with a clear middle — every new layer
  // field set off its default, so a field the doors drop shows here
  const KIT = skinOf(SRC).AERO_KIT, kitIx = nm => KIT.findIndex(k => k.name === nm);
  const SPEC_P = Object.assign(CORE.genNormaliseSpec({}), { finish: { decals: {
    m1On: 1, m1Pat: kitIx('sunburst'), m1P: 20, m1Q: 0.42, m1R: 0.05, m1S: 0.9, m1Clr: 2,
    m1Fit: 1, m1Tgt: 1, m1L: 1.1, m1C: 0.6, m1W: 1.4, m1H: 1.2, m1A: 0xd22b2b,
    m2On: 1, m2Pat: kitIx('fade'), m2P: 90, m2Q: 0.1, m2R: 0.8, m2Clr: 2, m2A: 0x1b3a5c,
    m3On: 1, m3Pat: kitIx('gradient'), m3P: -45, m3R: 0.35, m3S: 0.95, m3Clr: 2 } } });
  check(Math.min(kitIx('sunburst'), kitIx('fade'), kitIx('gradient')) >= 0,
        'the kit offers the G2870 patterns (fade, gradient, sunburst)');

  // 1 THE SEQUENCE, BOTH WAYS -------------------------------------------------
  const pairs = [['A (cessnaMetal) then B (default, no cage)', SPEC_A, SPEC_B],
                 ["A then B' (default with its own finish)", SPEC_A, SPEC_B2],
                 ["B' then A", SPEC_B2, SPEC_A],
                 ['B then A', SPEC_B, SPEC_A],
                 // G2870: the patterns survive a load, and do not leak into the next aeroplane
                 ['A then P (the patterns)', SPEC_A, SPEC_P],
                 ['P then A', SPEC_P, SPEC_A]];
  for (const [tag, S1, S2] of pairs) {
    const store = browser();
    const p1 = page(SRC, store, 1, consOfSpec(S1)); p1.seed(S1);
    const st1 = state(p1, S1);
    // the first aeroplane really wears its finish, or the comparison sees nothing
    if (S1 === SPEC_A) {
      const metal = Object.values(st1.mats).filter(s => /MK1/.test(s)).length;
      check(metal >= 10, tag + ': the Cessna wears its metal flake when loaded (the fingerprint can see it)', metal + ' sections');
      // ONE-CESSNA (18 Nov): THE Cessna (list:50) wears six markings, the bug report's copy wore two - at least its two
      // metallic ones (a marking block that loaded nothing would read n0)
      check(+(st1.dec.match(/^n(\d+) /) || [0, 0])[1] >= 2, tag + ': ...and its markings (its two metallic ones among them)', st1.dec.slice(0, 40));
    }
    const p2 = page(SRC, store, 1, consOfSpec(S2)); p2.seed(S2);
    // ABSOLUTE, not only against a clean load (which runs the same seed and
    // would share its fault): the aeroplane's own finish arrived, whole
    check(canon(p2.ED.finishToSpec()) === canon(finishRead(S2.finish)),
          tag + ': the second aeroplane holds exactly the finish its spec carries',
          canon(p2.ED.finishToSpec()).slice(0, 140) + ' vs ' + canon(finishRead(S2.finish)).slice(0, 140));
    cmp(tag, state(p2, S2), clean(S2));
  }
  // 1b THE PATTERNS REACH THE BLOCK (G2870) ------------------------------------
  // the shared marking block is what the flown aeroplane, the far bake
  // (flown_bake blockFor) and the parked copies (their cloned block + atlas
  // pages) all read: three kit layers and the registration, each read back
  // whole from the export
  {
    const pg = page(SRC, browser(), 1, consOfSpec(SPEC_P)); pg.seed(SPEC_P);
    const st = state(pg, SPEC_P);
    check(/^n4 /.test(st.dec), 'the patterns reach the marking block (three layers + the registration)', st.dec.slice(0, 40));
    // the merge aeroDecalMerge does (node-only export; the page's AEROSKIN has the table, not the function)
    const dec = (JSON.parse(st.fin) || {}).decals || {}, D = Object.assign({}, pg.A.AERO_DEC_DEF);
    for (const k in dec) if (dec[k] != null) D[k] = dec[k];
    const L = pg.A.aeroKitLayers(D);
    check(L.length === 3 && L[0].name === 'sunburst' && L[0].clr === 2 && L[0].r === 0.05 && L[0].s === 0.9
          && L[0].asp === +(1.4 / 1.2).toFixed(3) && L[1].name === 'fade' && L[1].p === 90 && L[1].r === 0.8
          && L[2].name === 'gradient' && L[2].clr === 2 && L[2].r === 0.35 && L[2].s === 0.95,
          'the patterns come back from a save exactly as they were drawn', JSON.stringify(L.map(l => [l.name, l.clr, l.p, l.r, l.s, l.asp])));
    check(L.map(l => l.page).join(',') === '3,4,5', 'the patterns keep their own atlas pages', L.map(l => l.page).join(','));
  }

  // 1c LIVERY-5: FIVE LAYERS, THE IMAGES GONE, THE NEW RECIPES ------------------------
  // the user (4 Nov): "remove the images, use these two slots for two new livery slots ... implement the flags and
  // have also this option of having the rounded version", a pattern generator, "nothing rasterized"
  {
    const SPEC_Q = Object.assign(CORE.genNormaliseSpec({}), { finish: { decals: {
      m1On: 1, m1Pat: kitIx('pattern'), m1P: 0, m1Q: 2, m1R: 0.1, m1S: 2.2, m1Clr: 2, m1Fit: 1, m1A: 0xffffff,
      m2On: 1, m2Pat: kitIx('tartan'), m2P: 4, m2Tgt: 4,
      m3On: 1,                                         // (the cheat line: pattern 0, the default)
      m4On: 1, m4Pat: kitIx('flag'), m4P: 16, m4Q: 2, m4Tgt: 6, m4W: 0.6, m4H: 0.5,
      m5On: 1, m5Pat: kitIx('pattern'), m5P: 1, m5Q: 1, m5Tgt: 4, m5Mode: 2 } } });
    check(A_ok(SRC), 'the kit has five layers, on pages 3 4 5 1 2, and fifteen decal slots (the user\'s cap: LIVERY-TEXT\'s pieces and LIVERY-STICKERS\' share it)');
    for (const [tag, S1, S2] of [['A then Q (five layers)', SPEC_A, SPEC_Q], ['Q then A', SPEC_Q, SPEC_A]]) {
      const store = browser();
      const p1 = page(SRC, store, 1, consOfSpec(S1)); p1.seed(S1); state(p1, S1);
      const p2 = page(SRC, store, 1, consOfSpec(S2)); p2.seed(S2);
      check(canon(p2.ED.finishToSpec()) === canon(finishRead(S2.finish)), tag + ': the second aeroplane holds exactly its finish',
            canon(p2.ED.finishToSpec()) + ' vs ' + canon(finishRead(S2.finish)));
      cmp(tag, state(p2, S2), clean(S2));
    }
    const pg = page(SRC, browser(), 1, consOfSpec(SPEC_Q)); pg.seed(SPEC_Q);
    const st = state(pg, SPEC_Q);
    check(/^n6 /.test(st.dec), 'five layers + the registration reach the marking block', st.dec.slice(0, 40));
    const dec = (JSON.parse(st.fin) || {}).decals || {}, D = Object.assign({}, pg.A.AERO_DEC_DEF);
    for (const k in dec) if (dec[k] != null) D[k] = dec[k];
    const L = pg.A.aeroKitLayers(D);
    check(L.map(l => l.page).join(',') === '3,4,5,1,2' && L[3].name === 'flag' && L[3].p === 16 && L[3].q === 2,
          'the five layers keep their pages (4 and 5 on the images’ old 1 and 2) and their recipes',
          JSON.stringify(L.map(l => [l.page, l.name, l.p, l.q])));
    // AN OLD SAVE WITH IMAGES: its img / wim rows, its keyline and its envelope pages load and are ignored
    const OLD = JSON.parse(JSON.stringify(SPEC_Q));
    Object.assign(OLD.finish.decals, { imgOn: 1, imgL: 1, imgW: 2, imgH: 1, imgMetal: 0.5, wimOn: 1, wimW: 3, wimMode: 2,
                                       regOutOn: 1, regOut: 0x00ff00 });
    let threw = null;
    const po = page(SRC, browser(), 1, consOfSpec(OLD));
    try { po.seed(OLD); } catch (e) { threw = e; }
    check(!threw, 'an old save carrying image rows loads', threw && threw.message);
    const so = state(po, OLD);
    check(canon(po.ED.finishToSpec()) === canon(SPEC_Q.finish) && so.dec === st.dec,
          'an old save’s image rows and keyline are dropped: the same finish and block as without them',
          canon(po.ED.finishToSpec()).slice(0, 120));
    check(!/"(img|wim)[A-Z]|regOut|data:image/.test(so.fin), 'no image row or image data in the saved finish', so.fin.slice(0, 120));
    // the envelope: garage.js writes no `images` and reads an old one's as nothing
    check(!/images: im\b/.test(SRC.garage) && /images: null \};\s+\/\/ LIVERY-5/.test(SRC.garage) && !/decalImages/.test(SRC.ui),
          'the save envelope carries no image pages, and an old one’s are dropped');
    // EVERY NEW RECIPE DRAWS: each shape x layout, both small and large, each flag x shape, the tartan, against the
    // stub page (a draw that throws or reaches a NaN coordinate is a page error)
    const A = pg.A, rec = () => { let bad = 0, n = 0; const chk = v => { n++; if (!isFinite(v)) bad++; };
      const g = { fillStyle: '#000', strokeStyle: '#000', globalCompositeOperation: 'source-over',
        fillRect: (x, y, w, h) => [x, y, w, h].forEach(chk), moveTo: (x, y) => { chk(x); chk(y); },
        lineTo: (x, y) => { chk(x); chk(y); }, beginPath() {}, closePath() {}, fill() {}, stroke() {} };
      return { g, res: () => ({ bad, n }) }; };
    const draws = [];
    const PI = kitIx('pattern'), FI = kitIx('flag'), TI = kitIx('tartan');
    for (let sh = 0; sh <= 8; sh++) for (let lay = 0; lay <= 4; lay++) for (const [r, w] of [[0.02, 6], [0.3, 1]])
      draws.push({ m1Pat: PI, m1P: sh, m1Q: lay, m1R: r, m1S: 1.1, m1W: w, m1H: 1 });
    for (let f = 0; f < A.AERO_KIT[FI].k[0].hi + 1; f++) for (let q = 0; q <= 2; q++) draws.push({ m1Pat: FI, m1P: f, m1Q: q, m1W: 1.4, m1H: 1 });
    draws.push({ m1Pat: TI }, { m1Pat: TI, m1P: 12, m1W: 6, m1H: 0.5, m1Clr: 2 });
    let errs = [], pts = 0;
    for (const d of draws) {
      const Ly = A.aeroKitLayers(Object.assign({}, A.AERO_DEC_DEF, { m1On: 1 }, d))[0], r = rec();
      try { A.AERO_KIT[Ly.pat].draw(r.g, 1024, A.aeroKitArgs(Ly)); const q = r.res(); pts += q.n;
            if (q.bad || !q.n) errs.push(JSON.stringify(d) + ' ' + JSON.stringify(q)); }
      catch (e) { errs.push(JSON.stringify(d) + ' threw ' + e.message); }
    }
    check(!errs.length && A.AERO_KIT[FI].k[0].hi >= 18, draws.length + ' pattern / flag / tartan recipes draw with no page error',
          errs.slice(0, 2).join(' ; '));
    log('  1c: ' + draws.length + ' recipes drawn, ' + pts + ' coordinates');
  }

  // 2 THE BOOT -------------------------------------------------------------------
  // 2 THE BOOT -------------------------------------------------------------------
  {
    const store = browser();
    const p1 = page(SRC, store, 1, consOfSpec(SPEC_A)); p1.seed(SPEC_A);
    check(!!store.getItem('flydiy.aeroSections'), 'the load wrote its finish to the pref (the premise of the leak)');
    const game = page(SRC, store, 1, 2);
    check(game.ED.finishToSpec() === null, 'a GAME page holds the factory finish before any spec reaches it',
          JSON.stringify(game.ED.finishToSpec()).slice(0, 160));
    const bench = page(SRC, store, 0, 2);
    const bf = bench.ED.finishToSpec();
    // ONE-CESSNA (18 Nov): a section the Cessna really wears in metal - the bug report's copy had a metal body, THE
    // Cessna (list:50) a white one with metal wings and struts
    const metSec = Object.keys((SPEC_A.finish && SPEC_A.finish.sections) || {}).find(k => SPEC_A.finish.sections[k].metal === 1);
    check(!!(metSec && bf && bf.sections && bf.sections[metSec] && bf.sections[metSec].metal === 1),
          'a BENCH page still gets its memory back from the pref (' + metSec + ' in metal)', JSON.stringify(bf).slice(0, 120));
  }

  // 3 THE POOL ---------------------------------------------------------------------
  {
    const base = { finish: 'alclad', tint: 0x9aa4ad, surf: 1, fieldM: 1 };
    const dials = { tint: 0xf2c437, metalK: 1, roughK: 0.6, ccK: 0.3, tileK: 1.7, nrmK: 0.5,
                    fieldK: 1.8, fieldLK: 0.6, wearM: 0.4, wearK: 2.5, opacity: 0.6 };
    const A = skinOf(SRC);
    const fresh = o => { A.aeroDispose(); return matFp(A.aeroMaterial(THREE, o)); };
    for (const k in dials) {
      const oA = Object.assign({}, base), oB = Object.assign({}, base, { [k]: dials[k] });
      for (const [first, second, tag] of [[oA, oB, 'A then B'], [oB, oA, 'B then A']]) {
        const want = fresh(second);
        A.aeroDispose();
        const m1 = A.aeroMaterial(THREE, first), fp1 = matFp(m1);
        const m2 = A.aeroMaterial(THREE, second);
        check(m1 !== m2, 'the pool key covers `' + k + '` (' + tag + ': two looks, two materials)');
        check(matFp(m2) === want, 'the pool: `' + k + '` ' + tag + ' — the second look equals a fresh pool\'s',
              matFp(m2) + ' vs ' + want);
        check(matFp(m1) === fp1, 'the pool: `' + k + '` ' + tag + ' — building the second left the first untouched');
        check(A.aeroMaterial(THREE, first) === m1, 'the pool: `' + k + '` ' + tag + ' — the first look is still pooled');
      }
    }
    A.aeroDispose();
  }

  // 4 THE SOURCE -------------------------------------------------------------------
  {
    const ap = grab(SRC.ui, /^function applySpec\(/m, 'applySpec').text;
    check(/\n {2}finishFromSpec\(spec && spec\.finish\);/.test(ap),
          'applySpec applies the finish unconditionally (the stand-in above relies on it)');
    check(/^aeroBootPrefs\(\);$/m.test(SRC.ui) && !/^aeroLoadPrefs\(\);$/m.test(SRC.ui),
          'the module boots through aeroBootPrefs and never reads the pref bare');
    const bd = grab(SRC.ui, /^function buildDecPanel\(/m, 'buildDecPanel').text;
    check(/if \(aeroPrefsOwn\(\)\) decLoadPrefs\(\);/.test(bd) && !/\n {2}decLoadPrefs\(\);/.test(bd),
          'the decal panel reads the marking pref only where the pref owns it');
  }
  // 5 THE STRUTS WEAR THE LIVERY (G1912 STRUT-LIVERY) ------------------------------
  // the user: "the struts seem not to be colored like the rest of the airplane
  // anymore". Every validated build (builds/*.json, the user's Cub among them)
  // and every stock build is loaded through the editor's own finishFromSpec,
  // and each strut-class section — the lift struts, the cabane and interplane
  // struts that wear the strut's colour — must come back on its own PAINTED pin
  // (trim) in the colour its parent wears, never on a bare-metal finish: the
  // resolver's answer and the material secMat hands the layer (the one the
  // flown bake and the parked cook capture) alike. The carry-through (bare
  // alclad by the user's T2.3 ruling) and the bracing wires (steel) are not
  // struts and are not asked. A stock build may not carry a bare strut pin.
  {
    const STRUTS = ['strut', 'cabane', 'interplane'];
    const BARE = new Set(['castAlu', 'bareAlu', 'steelTube', 'chrome', 'alclad', 'bronze', 'copper', 'exhaust']);
    const IDX = { carbon: 0, tubeFabric: 1, wood: 2, alloy: 3, aluTube: 4 };
    const CONS = ['carbon', 'tubeFabric', 'wood', 'alloy', 'aluTube'];
    const W5 = { window: {} }; vm.createContext(W5);
    vm.runInContext(SRC.page5, W5, { filename: '_cage_page5.js' });
    const stock = (W5.window.CAGE_PAGE && W5.window.CAGE_PAGE.builds) || {};
    check(Object.keys(stock).length >= 3, 'the stock builds read (' + Object.keys(stock).join(', ') + ')');
    const cases = [];
    for (const [nm, b] of Object.entries(stock)) {
      const sec = (b.finish && b.finish.sections) || {};
      for (const s of STRUTS)
        check(!(sec[s] && sec[s].fin && BARE.has(sec[s].fin)),
              'stock "' + nm + '": no bare-metal pin on `' + s + '`', JSON.stringify(sec[s]));
      const m = b.fuselage && b.fuselage.material;
      cases.push(['stock ' + nm, { finish: b.finish || null, paint: b.paint, meta: b.meta }, IDX[m] != null ? IDX[m] : 1]);
    }
    for (const f of fs.readdirSync(path.join(ROOT, 'builds')).filter(f => /\.json$/.test(f) && !/\.edits\./.test(f)).sort()) {
      const j = JSON.parse(rd('builds/' + f));
      const sp = CORE.genNormaliseSpec(j.spec || j);
      cases.push(['builds/' + f, sp, consOfSpec(sp)]);
    }
    let n5 = 0;
    for (const [tag, spec, ci] of cases) {
      const pg = page(SRC, browser(), 1, ci); pg.seed(spec);
      const A = pg.A, O = pg.ED.SEC_OVER, cons = CONS[ci] || 'tubeFabric';
      // the colour a section WEARS: its own resolved tint, or for the cage's `body` its override or its finish's base
      const worn = s => { const q = A.aeroSecResolve(s, O, { cons });
                          return q.tint != null ? q.tint : (A.AERO_FINISH[q.fin] || {}).base; };
      // G3273 (RUFUS-CERT, L18d): a build that PAINTS a strut itself (finish.sections.<strut>.tint - the user's
      // Rufus wears red struts on a cream body, a deliberate livery) is held to ITS paint, not the parent's: the
      // resolver must honour it and the material must show it; an unpainted strut still wears its parent's colour.
      // 'Painted itself' is the editor's OWN override on that very section (SEC_OVER.tint, as finishFromSpec seeds it:
      // the stock Cub's and Jodel's stored #ffffff is the neutral no-paint and never reaches it)
      const own = (O && O.tint) || {};
      for (const s of STRUTS) {
        const row = A.AERO_SEC[s], q = A.aeroSecResolve(s, O, { cons });
        const mine = own[s] != null && own[s] !== '' ? own[s] : null, want = mine != null ? mine : worn(row.parent);
        const m = pg.ED.secMat(s, { surf: 0, fieldM: 1, tint0: 0xe6e2d8 });
        const ref = A.aeroMaterial(THREE, { finish: row.fin, tint: want, surf: 0, fieldM: 1 });
        const hx = v => v == null ? 'none' : '#' + (v >>> 0).toString(16).padStart(6, '0');
        check(q.fin === row.fin && !BARE.has(q.fin), tag + ': `' + s + '` resolves to its painted pin ' + row.fin, 'got ' + q.fin);
        check(q.tint != null && (q.tint >>> 0) === (want >>> 0), tag + ': `' + s + '` wears ' + (mine != null ? 'its own paint ' : 'what ' + row.parent + ' wears ') + hx(want), 'got ' + hx(q.tint));
        check(!!m && m.userData.aeroFinish === row.fin && m.color.getHexString() === ref.color.getHexString(),
              tag + ': `' + s + '`\'s material is that paint', m ? m.userData.aeroFinish + ' #' + m.color.getHexString() + ' vs #' + ref.color.getHexString() : 'none');
        n5++;
      }
      log('  ' + tag + ': strut ' + pg.A.aeroSecResolve('strut', O, { cons }).fin + ' ' +
          ((pg.A.aeroSecResolve('strut', O, { cons }).tint >>> 0).toString(16)));
    }
    log('  struts: ' + n5 + ' strut-class sections over ' + cases.length + ' builds');
  }
  return { fail, checks };
}

// ---- the verdict, and the proof it can fail ------------------------------------
if (process.argv.includes('--selftest')) {
  const probes = [
    ['the boot guard removed', S => Object.assign({}, S, { ui: S.ui.replace(
      'function aeroBootPrefs() { if (aeroPrefsOwn()) aeroLoadPrefs(); }',
      'function aeroBootPrefs() { aeroLoadPrefs(); }') })],
    ["the seed's finish removed", S => Object.assign({}, S, { app: S.app.replace(
      /if \(E\.finishFromSpec\)\n\s*try \{ E\.finishFromSpec\(genSpec\.finish \|\| null\); if \(E\.build\) E\.build\(\); \}\n\s*catch \(err\) \{ console\.error\('cage editor seed \(finish\):', err\); \}/,
      '') })],
    ['both removed (the shipped bug)', S => {
      const a = probes[0][1](S); return probes[1][1](a); }],
    ['metalK out of the pool key', S => Object.assign({}, S, { skin: S.skin.replace(
      "'Q' + (o.metalK != null ? o.metalK : 0),", '') })],
    // G1912: the user's Cub keeps its inherited bare-alloy strut pin, or the stock Cub gets it back
    ['the strut pin read on load (G1911)', S => Object.assign({}, S, { ui: S.ui.replace(
      'if (A && A.aeroFinishLegacy) S = A.aeroFinishLegacy(S).sections;', '') })],
    ['the wears-parent walk on the parent\'s finish base again (G1912)', S => Object.assign({}, S, { skin: S.skin.replace(
      '    if (pr.tint != null) tint = pr.tint;\n    else if (pf) tint = pf.base;', '    if (pf) tint = pf.base;') })],
    // G2870: the pattern fields out of the defaults, so the save/load doors never walk them
    ['the G2870 layer fields out of AERO_KIT_LDEF', S => Object.assign({}, S, { skin: S.skin.replace(
      '  R: null, S: null, Clr: 0, Fit: 0,\n', '') })],
    // LIVERY-5: layer 5 back on a page past the kit's own (the old PAGE0 + i), and the envelope writing images again
    ['the kit pages as PAGE0 + i (LIVERY-5)', S => Object.assign({}, S, { skin: S.skin.replace(
      'const AERO_KIT_PAGES = [3, 4, 5, 1, 2];', 'const AERO_KIT_PAGES = [3, 4, 5, 6, 7];') })],
    ['the flag preset knob reading past the table (LIVERY-5)', S => Object.assign({}, S, { skin: S.skin.replace(
      'const F = AERO_FLAGS[Math.max(0, Math.min(AERO_FLAGS.length - 1, Math.round(o.p)))];', 'const F = AERO_FLAGS[Math.round(o.p) + 1];') })],
    ['the stock Cub\'s strut pin back (d244cabf)', S => Object.assign({}, S, { page5: S.page5.replace(
      '          body: { tint: 16764160 },', '          strut: { fin: "castAlu", tint: 16777215 },\n          body: { tint: 16764160 },') })],
  ];
  let ok = true;
  for (const [nm, patch] of probes) {
    const S = patch(SRC0);
    const changed = S.ui !== SRC0.ui || S.app !== SRC0.app || S.skin !== SRC0.skin || S.page5 !== SRC0.page5 || S.garage !== SRC0.garage;
    let r;
    try { r = run(S); } catch (e) { r = { fail: ['threw: ' + e.message], checks: 0 }; }
    const red = changed && r.fail.length > 0;
    console.log('  selftest ' + (red ? 'RED  ' : 'GREEN') + ' ' + nm + (changed ? '' : ' (the patch did not apply)') +
                (r.fail.length ? ' — ' + r.fail[0].slice(0, 140) : ''));
    if (!red) ok = false;
  }
  console.log('GATE LIVERY selftest: ' + (ok ? 'PASS (every probe red)' : 'FAIL'));
  process.exit(ok ? 0 : 1);
}

const { fail, checks } = run(SRC0);
if (fail.length) {
  for (const f of fail) console.log('  FAIL ' + f);
  console.log('GATE LIVERY: FAIL (' + fail.length + ' of ' + checks + ')');
  process.exit(1);
}
console.log('  ' + checks + ' checks: A -> B and back, the boot, the pool key (11 dials both ways), the source, the struts on every build');
console.log('GATE LIVERY: PASS');
