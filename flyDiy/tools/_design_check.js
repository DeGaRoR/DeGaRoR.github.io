#!/usr/bin/env node
// GATE DESIGN — the macro-row declaration (tools/_cage_design.js, the birth
// certificate of futureDesigns/NEW-AIRCRAFT.md) against the panel it writes
// into and the spec it patches.
//
//   node tools/_design_check.js            -> "GATE DESIGN: PASS|FAIL"
//   node tools/_design_check.js --selftest -> negative verification
//
// The failure this gate exists to catch is the same one GATE PARTS names,
// wearing tiles instead of sliders: an option is added to the table with a
// typo'd key, and clicking its tile writes nothing — the tile lights, the
// aeroplane does not change, and there is no screen on which that is visible.
// GATE PARTS cannot see any of this: its RENDERED set comes from the panel's
// own groupsOverride, and the tiles are a second rendering of the SAME state,
// which is exactly why they need their own coverage rule.
//
// WHAT IT GUARDS:
//
//   SHAPE      row keys unique, groups real, kinds and statuses legal, every
//              row's options reachable (a lazy options() that returns [] is a
//              row with no tiles and no error anywhere else).
//   OPTIONS    every option WRITES something, or CARRIES A REASON, or is the
//              declared sole-live state (`def`). An option that exists in the
//              design but not the code renders greyed with its reason — it is
//              never simply absent (§4: absence hides the backlog).
//   KEYS       every cage key an option writes is a key the panel renders or
//              the parameter set carries — both homes checked, because a
//              starter may write an expert row the tree hides. Function
//              values must survive being called against the page's own base.
//   PATHS      every spec path an option patches exists in GEN_DEFAULT.
//              KEYS and PATHS walk the BIRTH ROWS too (G292: class and role
//              are seeds the archetypes compose, not tiles — a seed key that
//              exists nowhere is exactly as dead as a live one).
//   TARGETS    a role's targets use genShakedown's OWN key names (§5.1: the
//              units the plaque will some day judge in), measured off a real
//              shakedown run, never a copied list.
//   ENVELOPE   a live class's wing writes sit INSIDE clampSpec's own bounds —
//              "a class that promises a 16 m span and gets 14 is a FAILURE,
//              not a clamp doing its job" (§7, gated here because it is
//              static; GATE ARCHETYPES proves it dynamically).
//   TWINS      (G2760) a tile standing in a row's slot names a real row and
//              can set it; a SLOT tile writes its row alone and offers every
//              value the drop-down did.
//   ARCHETYPES every archetype selects real rows and real options, a LIVE
//              archetype touches no inactive option, and designApply resolves
//              its whole selection with nothing missing. (The table is the
//              TEST PLANES since the archetypes retired - tools/_test_planes.js.)
//   PRODUCT    (the archetypes retired, the user 24 Dec 2026: "only new plane, or
//              pick a plane from the default list. Nothing in between."): no
//              file under src/ and nothing in index.html names ARCHETYPES,
//              TEST_PLANES, archInactive or an 'arch:' key in its CODE (comments
//              are prose) - the legacy alias table, ARCH_TO_LIST, excepted by
//              name (an old save's 'arch:<k>' is read, never written).
//
// NEGATIVE-VERIFIED: --selftest breaks each rule in turn and requires the
// matching check to go red. A check on an observable that cannot change is
// indistinguishable from a check that works.
'use strict';
const path = require('path'), fs = require('fs');
const TPL = require('./_test_planes.js');   // the test planes (archetypes retired, tools only)

const T = __dirname;

// ---------------------------------------------------------------------------
// the panel, headless — the _parts_check.js loader plus _cage_design.js
// itself (lazy by design, so it can load last)
// ---------------------------------------------------------------------------
function loadPanel() {
  const CORE = require(path.join(T, 'flight_core.js'));
  for (const k of Object.keys(CORE)) global[k] = CORE[k];
  const noop = function () { return this; };
  class Obj {
    constructor() {
      this.children = []; this.position = { set: noop };
      this.rotation = {}; this.scale = { set: noop, setScalar: noop };
    }
    add() { return this; } remove() {} traverse() {}
  }
  global.THREE = new Proxy({}, { get: (t, k) => {
    if (k === 'Vector3')
      return function () { return { set: noop, x: 0, y: 0, z: 0 }; };
    return class extends Obj {};
  } });
  global.window = { THREE: global.THREE };
  for (const f of ['_cage_parts.js', '_cage_page5.js', '_cage_gen.js',
    '_cage_crew.js', '_gear_kit.js', '_gear_gen.js', '_gear_page.js',
    '_cage_gear.js', '_float_gen.js', '_cage_float.js', '_fit_site.js', '_fit_gen.js',
    '_eng_gen.js', '_eng_mesh.js', '_eng_page.js',
    '_cowl_gen.js', '_cowl_rows.js', '_cage_cowl.js', '_cage_eng.js',
    '_strut_gen.js', '_boom_gen.js', '_cage_wing.js', '_cage_brace.js', '_fin_gen.js', '_cage_fin.js',
    '_cage_stab.js', '_cage_access.js', '_cage_light.js'])
    require(path.join(T, f));
  return global.window;
}

const W = loadPanel();
const D = require(path.join(T, '_cage_design.js'));
const G = require(path.join(T, '_cage_gen.js'));
const CORE = require(path.join(T, 'flight_core.js'));

// the spec fields the birth flow introduces ahead of their core declaration;
// see PATHS above. EMPTY — meta.role and meta.class, the two it once
// carried, are retired (G292); the mechanism stays for the next field born
// while 60_gen_spec.js is another session's hot file.
// (WATER TANKS, 15 Nov: spec.water is absent by design - a build without a water tank carries no key, genWaterClamp
//  takes an empty list off - so GEN_DEFAULT names no water section; the Archaeopteryx's card carries one)
const NEW_SPEC_FIELDS = ['water.vessels'];

const fail = [];
const check = (ok, label, extra) => {
  if (!ok) fail.push(label + (extra ? ' — ' + extra : ''));
  return ok;
};

// the panel's rendered keys (the _parts_check.js walk) plus the parameter
// set's own — a starter is allowed to write an expert key the tree hides,
// but never one that exists nowhere
function panelKeys(groups) {
  const keys = [];
  const walk = items => {
    for (const it of items) {
      if (Array.isArray(it[1])) { walk(it[1]); continue; }
      keys.push(it[0]);
    }
  };
  for (const g of groups) walk(g[1]);
  return keys;
}
const RENDERED = new Set(panelKeys(W.CAGE_PAGE.groupsOverride));
// G2760: each rendered row's own declaration, by key (the TWINS check reads
// a drop-down's value range off it)
const ROW_DEF = new Map();
{
  const walk = items => {
    for (const it of items) {
      if (Array.isArray(it[1])) { walk(it[1]); continue; }
      if (!ROW_DEF.has(it[0])) ROW_DEF.set(it[0], it);
    }
  };
  for (const g of W.CAGE_PAGE.groupsOverride) walk(g[1]);
}
const PAGE_BASE = Object.assign({}, G.CAGE_PARAMS,
                                (W.CAGE_PAGE && W.CAGE_PAGE.defaults) || {});
// T2.1: a retired row (the ring editor's offsets, the lean, taperW) is a
// legal seed/override input — cageLiftLegacy converts it at every door
const LEGACY = new Set((G.CAGE_LEGACY_FRAME && Object.keys(G.CAGE_LEGACY_FRAME)) || []);
// (15 Nov, the LS4-alike: THE HINGE LAYER'S OWN ROWS - hgHorn, hgFamily - are page rows the layer adds to the defaults
//  when it loads (_cage_hinge.js hgDef); this panel does not load it, so its table is read off the file)
const HINGE_KEYS = (() => { try { const src = require('fs').readFileSync(require('path').join(__dirname, '_cage_hinge.js'), 'utf8');
  const m = /const hgDef = \{([\s\S]*?)\n\};/.exec(src); return new Set(m ? (m[1].match(/\b(hg[A-Za-z]+|doorStop)\s*:/g) || []).map(x => x.replace(/\s*:$/, '')) : []); } catch (e) { return new Set(); } })();
const KNOWN_KEY = k => RENDERED.has(k) || (k in PAGE_BASE) || LEGACY.has(k) || HINGE_KEYS.has(k);

// one real shakedown, for the target key names (ledger on, so the split's
// two keys are present the way §5.1 declares targets against them)
let SHAKE_KEYS = new Set();
try {
  const sh = CORE.genShakedown(CORE.buildGen(), { ledger: true });
  SHAKE_KEYS = new Set(Object.keys(sh));
} catch (e) {
  check(false, 'genShakedown did not run', e.message);
}

// does a dotted path exist in GEN_DEFAULT (arrays step into their template
// element, the genDefaults convention)?
// the skin's sections (aeroskin.js AERO_SEC) and its role names (the body's own: 'body', 'taper' ...)
const SKIN_SECTIONS = (() => {
  const src = fs.readFileSync(path.join(T, '..', 'src', 'viewer', 'aeroskin.js'), 'utf8');
  const out = new Set(), a = src.indexOf('const AERO_SEC = {');
  const body = src.slice(a, src.indexOf('\n};', a));
  for (const m of body.matchAll(/^  ([A-Za-z0-9]+): *\{/gm)) out.add(m[1]);
  const r = src.indexOf('const AERO_ROLE = {'), rb = src.slice(r, src.indexOf('\n};', r));
  for (const m of rb.matchAll(/\b([A-Za-z0-9]+): '[a-z]+'/g)) out.add(m[1]);
  return out;
})();
function specPathOk(pathStr) {
  if (NEW_SPEC_FIELDS.includes(pathStr)) return true;
  // THE MARKING KIT (2026-09-04): finish is null in GEN_DEFAULT by design (the
  // factory finish), and its decals are AERO_DEC_DEF's fields — the kit's
  // three layers are m1..m3 + a field name. An archetype may carry a recipe.
  // (CAR-1: the kit has five layers since LIVERY-5 and six text pieces since LIVERY-TEXT - aeroskin.js AERO_KIT_LAYERS /
  // AERO_TXT_N; this yardstick still said three and none)
  if (/^finish.decals.m[1-5][A-Z][A-Za-z]*$/.test(pathStr)) return true;
  if (/^finish.decals.t[1-6][A-Z][A-Za-z]*$/.test(pathStr)) return true;
  // the registration's own fields (its text is meta.reg), and a section's paint (finish.sections.<section>.tint / .fin:
  // the liveries, 27 Oct) on a section the skin knows
  if (/^finish.decals.reg[A-Z][A-Za-z]*$/.test(pathStr)) return true;
  const sm = /^finish.sections.([A-Za-z0-9]+).(tint|fin|metal|rough)$/.exec(pathStr);   // (CAR-1: + the metal / rough dials, the metal Cessna's)
  if (sm) return SKIN_SECTIONS.has(sm[1]);
  if (pathStr === 'meta.reg') return true;
  let node = CORE.GEN_DEFAULT;
  for (const part of pathStr.split('.')) {
    if (Array.isArray(node)) node = node[0];
    if (!node || typeof node !== 'object' || !(part in node)) return false;
    node = node[part];
  }
  return true;
}
// flatten a spec patch into dotted paths
function patchPaths(patch, prefix) {
  const out = [];
  for (const k in patch) {
    const p = prefix ? prefix + '.' + k : k;
    if (patch[k] && typeof patch[k] === 'object' && !Array.isArray(patch[k]))
      out.push(...patchPaths(patch[k], p));
    else out.push(p);
  }
  return out;
}

const KINDS = ['discriminator', 'starter', 'field'];
const STATUSES = ['live', 'declared'];

// ---------------------------------------------------------------------------
// 1 SHAPE
// ---------------------------------------------------------------------------
function checkShape(A) {
  let ok = true;
  const seen = new Set();
  const groups = new Set(A.DESIGN_GROUPS);
  for (const r of A.DESIGN_ROWS) {
    if (seen.has(r.key)) ok = check(false, 'duplicate row key', r.key);
    seen.add(r.key);
    ok = check(groups.has(r.group), 'row in a group the grid does not draw',
      `${r.key}: ${r.group}`) && ok;
    ok = check(KINDS.includes(r.kind), 'row with an unknown kind',
      `${r.key}: ${r.kind}`) && ok;
    ok = check(STATUSES.includes(r.status), 'row with an unknown status',
      `${r.key}: ${r.status}`) && ok;
    if (r.kind === 'field') {
      ok = check(Array.isArray(r.specPath) && r.specPath.length > 0,
        'field row with no spec path', r.key) && ok;
      continue;
    }
    const opts = A.rowOptions(r);
    ok = check(Array.isArray(opts) && opts.length >= 2,
      'row with fewer than two options (a lazy options() returning [] ' +
      'renders no tiles and no error)', `${r.key}: ${opts.length}`) && ok;
    if (typeof r.read === 'function') {
      try { r.read(PAGE_BASE, CORE.GEN_DEFAULT); }
      catch (e) { ok = check(false, 'row `read` threw', `${r.key}: ${e.message}`); }
    }
  }
  return ok;
}

// ---------------------------------------------------------------------------
// 2 OPTIONS — write, or carry a reason, or be the declared sole-live state
// ---------------------------------------------------------------------------
function checkOptions(A) {
  let ok = true;
  for (const r of A.DESIGN_ROWS) {
    if (r.kind === 'field') continue;
    const opts = A.rowOptions(r);
    const vals = new Set();
    for (const o of opts) {
      if (vals.has(o.value))
        ok = check(false, 'two options with one value', `${r.key}: ${o.value}`);
      vals.add(o.value);
      const wr = o.writes || {};
      const nCage = Object.keys(wr.cage || {}).length;
      const nSpec = wr.spec ? patchPaths(wr.spec).length : 0;
      const hasReason = typeof o.inactive === 'string' && o.inactive.length > 0;
      ok = check(nCage + nSpec > 0 || hasReason || o.def === true,
        'option that writes nothing, carries no reason, and is not the ' +
        'declared sole-live state', `${r.key}: ${o.label}`) && ok;
      // an inactive option must never ALSO write — a greyed tile that writes
      // is a live tile wearing grey
      ok = check(!(hasReason && nCage + nSpec > 0),
        'inactive option carrying writes', `${r.key}: ${o.label}`) && ok;
      // icons: {vb, paths:[{d}]} with at least one non-empty path. A `plain`
      // row renders as a list and carries none — the engine models, where
      // eighteen near-identical silhouettes would be noise.
      if (!r.plain) {
        const ic = o.icon;
        ok = check(!!ic && typeof ic.vb === 'string' &&
          Array.isArray(ic.paths) && ic.paths.length > 0 &&
          ic.paths.every(p => typeof p.d === 'string' && p.d.length > 3),
          'option with no drawable icon', `${r.key}: ${o.label}`) && ok;
      }
    }
  }
  return ok;
}

// ---------------------------------------------------------------------------
// 3 KEYS + PATHS — every write lands somewhere real
// ---------------------------------------------------------------------------
function checkWrites(A) {
  let ok = true;
  for (const r of A.DESIGN_ROWS.concat(A.BIRTH_ROWS || [])) {
    if (r.kind === 'field') {
      ok = check(specPathOk(r.specPath.join('.')),
        'field row on a spec path GEN_DEFAULT does not carry',
        `${r.key}: ${r.specPath.join('.')}`) && ok;
      continue;
    }
    for (const o of A.rowOptions(r)) {
      // G132: the seed channel is walked with the same yardsticks as the
      // live writes — a one-shot key that exists nowhere is exactly as
      // dead as a live one
      for (const wr of [o.writes || {}, o.seed || {}]) {
      for (const k in (wr.cage || {})) {
        let v = wr.cage[k];
        if (typeof v === 'function') {
          try { v = v(PAGE_BASE); }
          catch (e) {
            ok = check(false, 'function write threw against the page base',
              `${r.key}/${o.label}.${k}: ${e.message}`);
            continue;
          }
          ok = check(Number.isFinite(+v), 'function write returned a non-number',
            `${r.key}/${o.label}.${k}: ${v}`) && ok;
        }
        if (k === 'engPreset' && typeof v === 'string') {
          ok = check(A.designPresetIndex(v) !== null,
            'engine preset name the panel does not carry',
            `${r.key}/${o.label}: ${v}`) && ok;
          continue;
        }
        ok = check(KNOWN_KEY(k),
          'cage write on a key neither the panel renders nor the parameter ' +
          'set carries', `${r.key}/${o.label}.${k}`) && ok;
      }
      if (wr.spec)
        for (const p of patchPaths(wr.spec))
          ok = check(specPathOk(p), 'spec write on a path GEN_DEFAULT does ' +
            'not carry', `${r.key}/${o.label}: ${p}`) && ok;
      }
      // targets: genShakedown's own key names, nothing else (§5.1)
      if (o.targets)
        for (const k of Object.keys(o.targets))
          ok = check(SHAKE_KEYS.has(k),
            'role target keyed off genShakedown\'s sheet',
            `${r.key}/${o.label}: ${k}`) && ok;
    }
  }
  return ok;
}

// ---------------------------------------------------------------------------
// 4 ENVELOPE — a live class's wing must fit the clamp it will meet
// ---------------------------------------------------------------------------
function checkEnvelope(A) {
  let ok = true;
  const row = A.rowByKey['class'];
  if (!check(!!row, 'no class row')) return false;
  for (const o of A.rowOptions(row)) {
    if (o.inactive) continue;
    // G132: a class's wing lives in its SEED now (the live write is the
    // label alone)
    const c = (o.seed && o.seed.cage) || (o.writes && o.writes.cage) || {};
    const chord = +c.wgChord, span = +c.wgSpan;
    if (!Number.isFinite(chord) || !Number.isFinite(span)) continue;
    // G1283: the envelope's one home, not a copy of its numbers
    const E = CORE.GEN_WING_ENVELOPE;
    const okChord = chord >= E.chord[0] && chord <= E.chord[1];
    const okSpan = span >= Math.max(E.span[0], E.spanPerChord[0] * chord) &&
                   span <= Math.min(E.span[1], E.spanPerChord[1] * chord);
    ok = check(okChord && okSpan,
      'live class declares a wing outside clampSpec\'s envelope (the clamp ' +
      'would bite a declared value)', `${o.value}: ${span} x ${chord}`) && ok;
  }
  return ok;
}

// ---------------------------------------------------------------------------
// 4b WING ROWS (G1283, CONFIGURATIONS §9, RULING 3) — a slider moves a number
// or says it does not. The span and chord rows reach GEN_WING_ENVELOPE's own
// bounds (the sailplane opening reached the clamp and the seed, not the rows:
// the sail card's 15 x 1.00 sat outside a 6.5-14 / 1.15-2.10 panel); every
// live class seed sits inside the row that will show it; and the rows whose
// clamp rides the chord (span, tip chord) carry a note that reads back the
// resolved wing — said exactly when the resolver moved the row, on either
// plane. `R` is the rows by key (the selftest hands in broken copies).
// ---------------------------------------------------------------------------
const WING_ROWS = (() => {
  const out = new Map();
  const walk = items => { for (const it of items) {
    if (Array.isArray(it[1])) { walk(it[1]); continue; }
    if (!out.has(it[0])) out.set(it[0], it);
  } };
  for (const g of W.CAGE_PAGE.groupsOverride || []) walk(g[1]);
  return out;
})();
const rowOpts = row => row.slice(5).find(x => x && typeof x === 'object' && !Array.isArray(x)) || {};
const JOIN = require(path.join(T, '_cage_join.js'));
const JT = { TIP_KEYS: Object.keys(CORE.GEN_TIPS), FLAP_KEYS: Object.keys(CORE.GEN_FLAPS), PRESET_NAMES: [] };
// the note against a REAL resolve of these rows (the join's spec -> resolveSpec),
// published the way the wing layer publishes CAGE_WING.flown
function noteAt(R, key, over) {
  const P = Object.assign({}, PAGE_BASE, { wingOn: 1 }, over);
  const S = CORE.resolveSpec(JOIN.cageJoinSpec(P, {}, JT)).spec;
  const was = W.CAGE_WING;
  W.CAGE_WING = { flown: S.wings.map((w, k) => ({ span: w.span, chord: w.chord, taper: w.taper,
    of: k === 0 ? { span: +P.wgSpan, chord: +P.wgChord, tip: +P.wgChordTip }
                : { span: +P.w2Span, chord: +P.w2Chord, tip: +P.w2ChordTip } })) };
  try { const n = rowOpts(R.get(key)).note; return typeof n === 'function' ? n(P) || '' : null; }
  finally { W.CAGE_WING = was; }
}
function checkWingRows(A, R) {
  let ok = true;
  // G3503 (DC3-BUILD): the rows reach the BIG envelope (a wing drawn past 18 m is clamped by GEN_WING_ENVELOPE.big)
  const E = Object.assign({}, CORE.GEN_WING_ENVELOPE, CORE.GEN_WING_ENVELOPE.big || {});
  for (const [k, env] of [['wgSpan', E.span], ['wgChord', E.chord]]) {
    const r = R.get(k);
    ok = check(!!r && r[2] === env[0] && r[3] === env[1],
      'a wing row does not reach the flown envelope (or reaches past it)',
      `${k}: row ${r && r[2]}-${r && r[3]}, envelope ${env[0]}-${env[1]}`) && ok;
  }
  for (const o of A.rowOptions(A.rowByKey['class'])) {
    if (o.inactive) continue;
    const c = (o.seed && o.seed.cage) || {};
    for (const k of ['wgSpan', 'wgChord', 'wgChordTip']) {
      const r = R.get(k);
      if (c[k] == null || !r) continue;
      ok = check(c[k] >= r[2] && c[k] <= r[3],
        'a live class seeds a wing value its own row cannot show',
        `${o.value}: ${k} ${c[k]} outside ${r[2]}-${r[3]}`) && ok;
    }
  }
  // the notes: said where the resolver moved the row, silent where it did not
  const cases = [
    ['wgChordTip', { wgChord: 2.10, wgChordTip: 0.55 }, /^flies 0\.9[45] m/],   // §9's own case: 0.945 m (a slender wing's 0.35 floor is a sailplane's: genTaperLo)
    ['wgChordTip', { wgChord: 1.70, wgChordTip: 1.75 }, /^flies 1\.70 m/],      // the ceiling: tip over root
    ['wgChordTip', { wgChord: 1.60, wgChordTip: 1.10 }, /^$/],
    ['wgSpan', { wgChord: 2.10, wgSpan: 6.5 }, /^flies 8\.40 m/],               // 4 x chord
    ['wgSpan', { wgChord: 0.80, wgSpan: 18 }, /^flies 16\.00 m/],               // 20 x chord
    ['wgSpan', { wgChord: 1.00, wgSpan: 15 }, /^$/],                             // the sail seed
    // the second plane's copy reads its own rows and plane 1's resolve
    ['w2ChordTip', { w2On: 1, wgChord: 1.60, wgChordTip: 1.10, w2Chord: 2.10, w2ChordTip: 0.55 }, /^flies 0\.9[45] m/],
    ['w2ChordTip', { w2On: 1, wgChord: 2.10, wgChordTip: 0.55, w2Chord: 1.60, w2ChordTip: 1.10 }, /^$/],
  ];
  for (const [k, over, re] of cases) {
    let n;
    try { n = noteAt(R, k, over); } catch (e) { n = 'threw: ' + e.message; }
    ok = check(typeof n === 'string' && re.test(n),
      'a wing row the resolver moves does not say so (or speaks when it did not move)',
      `${k} ${JSON.stringify(over)}: note ${JSON.stringify(n)}`) && ok;
  }
  return ok;
}

// ---------------------------------------------------------------------------
// 5 ARCHETYPES
// ---------------------------------------------------------------------------
function checkArchetypes(A) {
  let ok = true;
  const seen = new Set();
  for (const a of TPL.of(A).TEST_PLANES) {
    if (seen.has(a.key)) ok = check(false, 'duplicate archetype key', a.key);
    seen.add(a.key);
    for (const rowKey in a.sel) {
      const r = A.rowByKey[rowKey];          // a tile, or a birth row (G292)
      if (!check(!!r, 'archetype selects a row that does not exist',
        `${a.key}: ${rowKey}`)) { ok = false; continue; }
      ok = check(!!A.optionOf(rowKey, a.sel[rowKey]),
        'archetype selects an option that does not exist',
        `${a.key}: ${rowKey}=${a.sel[rowKey]}`) && ok;
    }
    const { missing } = A.designApply(PAGE_BASE, a.sel);
    ok = check(missing.length === 0, 'archetype selection does not resolve',
      `${a.key}: ${missing.join(', ')}`) && ok;
    // G140: the over channel gets the same yardsticks as everything else —
    // its cage keys real, its function values resolving, its spec paths in
    // GEN_DEFAULT (the planform patches live here now)
    if (a.over && a.over.cage)
      for (const k in a.over.cage) {
        let v = a.over.cage[k];
        if (typeof v === 'function') {
          try { v = v(PAGE_BASE); }
          catch (e) { ok = check(false, 'archetype over.cage function threw',
            `${a.key}.${k}: ${e.message}`); continue; }
          ok = check(Number.isFinite(+v),
            'archetype over.cage function returned a non-number',
            `${a.key}.${k}: ${v}`) && ok;
        }
        ok = check(KNOWN_KEY(k), 'archetype over.cage key exists nowhere',
          `${a.key}.${k}`) && ok;
      }
    if (a.over && a.over.spec)
      for (const p of patchPaths(a.over.spec))
        ok = check(specPathOk(p), 'archetype over.spec path GEN_DEFAULT ' +
          'does not carry', `${a.key}: ${p}`) && ok;
    // 2026-09-06: THE ENGINE IT NAMES IS THE ENGINE IT BAKES. G195.1 sorted
    // the model tiles by power and designBake read the sorted list with the
    // saved index — every card flew some other card's engine (the Cub-alike
    // an RC outrunner, the ultralight the A-65) and only the full-tier
    // flight gate could have said so. This is the static half: the baked
    // spec's engine type must be the join map's row for the model the card
    // selects, for every live card that names one.
    if (a.sel.engModel && !TPL.of(A).testInactive(a) && typeof A.designBake === 'function') {
      const JE = W.CAGE_JOIN_ENGINES ||
        (W.CAGE_JOIN_ENGINES = require(path.join(T, '_cage_join.js')).CAGE_JOIN_ENGINES);
      let baked = null;
      try { baked = A.designBake(a.sel, a.over); }
      catch (e) { ok = check(false, 'archetype designBake threw', `${a.key}: ${e.message}`); }
      if (baked) {
        const got = baked.engines && baked.engines[0] && baked.engines[0].type;
        // G445.3: a card that names THE CUSTOM ENGINE (the picker's last
        // option — the 172-alike's dialled IO-360 at 2450 rpm, 160 hp) bakes
        // custom facts, not a registry row; the row under them is the
        // fallback key the join writes and says nothing about the engine
        const EP = W.ENG_PAGE || require(path.join(T, '_eng_page.js'));
        const customName = (EP && EP.CUSTOM_ENGINE) || 'custom engine';
        if (a.sel.engModel === customName) {
          const cu = baked.engines && baked.engines[0] && baked.engines[0].custom;
          ok = check(!!(cu && cu.powerW > 0 && cu.mass > 0),
            'archetype names the custom engine and bakes custom facts',
            `${a.key}: custom ${cu ? JSON.stringify({ powerW: cu.powerW, mass: cu.mass }) : 'absent'}`) && ok;
        } else
        ok = check(!!JE[a.sel.engModel] && got === JE[a.sel.engModel],
          'archetype bakes the engine it names',
          `${a.key}: ${a.sel.engModel} -> ${got} (the join map says ${JE[a.sel.engModel]})`) && ok;
      }
    }
  }
  // at least one archetype flies today — a list that is all backlog would
  // make GATE ARCHETYPES a no-op wearing green
  const live = TPL.of(A).TEST_PLANES.filter(a => !TPL.of(A).testInactive(a));
  check(live.length >= 5, 'fewer than five live archetypes',
    `${live.length}`);
  return ok;
}

// ---------------------------------------------------------------------------
// 6 READ FIDELITY (G132) — a lit tile must be recoverable from its own
// write. For every row that is not `once` (whose declaration admits its
// read is lossy) and not a field: apply each live option onto the page
// base, hand the row's read the resulting P and the option's own spec
// patch, and require the option back. This is the check that would have
// caught a role tile lit over a geometry the sliders had walked away from
// — after the label/seed split, every remaining lit tile passes it.
// ---------------------------------------------------------------------------
function checkFidelity(A) {
  let ok = true;
  // resolve THE ITERATED OPTION's live writes, locally — the panel's own
  // seeds:false pick, and on the table under test (routing through
  // designApply would resolve against the real table and blind the
  // selftest to a doctored clone)
  const deep = (a, b) => {
    for (const k in b) {
      if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]))
        deep(a[k] || (a[k] = {}), b[k]);
      else a[k] = b[k];
    }
    return a;
  };
  for (const r of A.DESIGN_ROWS) {
    if (r.kind === 'field' || r.once || typeof r.read !== 'function') continue;
    for (const o of A.rowOptions(r)) {
      if (o.inactive) continue;
      let got;
      try {
        const wr = o.writes || {};
        const P2 = Object.assign({}, PAGE_BASE);
        for (const k in (wr.cage || {})) {
          let v = wr.cage[k];
          if (typeof v === 'function') v = v(P2);
          if (k === 'engPreset' && typeof v === 'string')
            v = A.designPresetIndex(v);
          P2[k] = v;
        }
        got = r.read(P2, deep({}, wr.spec || {}));
      } catch (e) {
        ok = check(false, 'fidelity: apply-then-read threw',
          `${r.key}/${o.label}: ${e.message}`);
        continue;
      }
      ok = check(got === o.value,
        'read does not recover the option its own write applied (a tile ' +
        'that lights the wrong state, or none)',
        `${r.key}: applied ${o.value}, read ${got}`) && ok;
    }
  }
  return ok;
}

// ---------------------------------------------------------------------------
// 7 CHANNEL COHERENCE (G132) — one fact, two parameter homes, one keeper.
// Any row with a live option writing BOTH a cage key and a spec path must
// declare `pair` rows naming what keeps the two homes one ('join': the
// join measures the cage side back — _join_check proves it behaviorally;
// 'tile': the tile is the only writer of both). Seeds are exempt: a seed
// is one-shot intent, both channels land in the same click and neither is
// claimed as state afterward.
// ---------------------------------------------------------------------------
function checkCoherence(A) {
  let ok = true;
  const VIAS = ['join', 'tile'];
  for (const r of A.DESIGN_ROWS) {
    if (r.kind === 'field') continue;
    const dual = A.rowOptions(r).some(o => !o.inactive && o.writes &&
      Object.keys(o.writes.cage || {}).length > 0 &&
      o.writes.spec && patchPaths(o.writes.spec).length > 0);
    if (dual)
      ok = check(Array.isArray(r.pair) && r.pair.length > 0,
        'dual-channel row with no declared pair (two homes for one fact, ' +
        'no keeper named)', r.key) && ok;
    for (const p of (r.pair || [])) {
      ok = check(!!p && typeof p.cage === 'string' && KNOWN_KEY(p.cage),
        'pair on a cage key that exists nowhere',
        `${r.key}: ${p && p.cage}`) && ok;
      ok = check(!!p && typeof p.spec === 'string' && specPathOk(p.spec),
        'pair on a spec path GEN_DEFAULT does not carry',
        `${r.key}: ${p && p.spec}`) && ok;
      ok = check(!!p && VIAS.includes(p.via),
        'pair kept by nothing anyone defends (via must be join or tile)',
        `${r.key}: ${p && p.via}`) && ok;
    }
  }
  return ok;
}

// ---------------------------------------------------------------------------
// 8 TWINS (G2760) — a tile that stands in a row's slot IS that row. The
// editor draws the tile where the row was and stops drawing the row (the
// user: "we should remove the drop-down equivalent options"), so a twin
// that names no rendered row is a tile in no slot, a twin no option writes
// is a choice the panel lost, and a SLOT tile (its row, drawn bigger) must
// write its row alone and offer every value the drop-down offered.
// ---------------------------------------------------------------------------
function checkTwins(A) {
  let ok = true;
  for (const r of A.DESIGN_ROWS) {
    if (r.slot)
      ok = check(Array.isArray(r.twin) && r.twin.length > 0,
        'a slot tile with no row to stand in for', r.key) && ok;
    if (!r.twin) continue;
    const live = A.rowOptions(r).filter(o => !o.inactive);
    const wrote = (o, k) => !!(o.writes && o.writes.cage && k in o.writes.cage);
    for (const k of r.twin) {
      ok = check(RENDERED.has(k),
        'a tile standing in for a row the panel does not render',
        `${r.key}: ${k}`) && ok;
      ok = check(live.some(o => wrote(o, k)),
        'a tile that cannot set the row it replaces', `${r.key}: ${k}`) && ok;
    }
    if (!r.slot || !r.twin.length) continue;
    const k = r.twin[0];
    for (const o of live) {
      const ks = Object.keys((o.writes && o.writes.cage) || {});
      const nSpec = o.writes && o.writes.spec ? patchPaths(o.writes.spec).length : 0;
      ok = check(ks.length === 1 && ks[0] === k && nSpec === 0,
        'a slot tile writing beyond its row', `${r.key}/${o.label}`) && ok;
    }
    const def = ROW_DEF.get(k);
    if (def && Array.isArray(def[5]) && typeof def[2] === 'number') {
      const got = new Set(live.filter(o => wrote(o, k)).map(o => +o.writes.cage[k]));
      for (let v = def[2]; v <= def[3] + 1e-9; v += (def[4] || 1))
        ok = check(got.has(v), 'a drop-down value no tile can set',
          `${r.key}: ${k}=${v}`) && ok;
    }
  }
  return ok;
}

checkShape(D);
checkOptions(D);
checkWrites(D);
checkEnvelope(D);
checkWingRows(D, WING_ROWS);
checkArchetypes(D);
checkFidelity(D);
checkCoherence(D);
checkTwins(D);

// ---------------------------------------------------------------------------
// NEGATIVE VERIFICATION
// ---------------------------------------------------------------------------
if (process.argv.includes('--selftest')) {
  // a working shallow clone: rows copied, options materialised so a case can
  // break one without touching the real table
  const clone = () => {
    const cloneRow = r => {
      const c = Object.assign({}, r);
      if (r.kind !== 'field')
        c.options = D.rowOptions(r).map(o => {
          const oc = Object.assign({}, o);
          if (o.writes) oc.writes = {
            cage: Object.assign({}, o.writes.cage || {}),
            spec: JSON.parse(JSON.stringify(o.writes.spec || {})),
          };
          // G132: seeds and pairs deep-copied for the same reason writes
          // are — a case that mutates one must never touch the real table
          if (o.seed) oc.seed = {
            cage: Object.assign({}, o.seed.cage || {}),
            spec: JSON.parse(JSON.stringify(o.seed.spec || {})),
          };
          return oc;
        });
      if (Array.isArray(r.pair))
        c.pair = r.pair.map(p => Object.assign({}, p));
      return c;
    };
    const rows = D.DESIGN_ROWS.map(cloneRow);
    const birth = (D.BIRTH_ROWS || []).map(cloneRow);
    const byKey = {};
    for (const r of rows.concat(birth)) byKey[r.key] = r;
    return {
      DESIGN_ROWS: rows, BIRTH_ROWS: birth, DESIGN_GROUPS: D.DESIGN_GROUPS,
      TEST_PLANES: JSON.parse(JSON.stringify(
        TPL.of(D).TEST_PLANES.map(a => ({ key: a.key, sel: a.sel })))),
      rowByKey: byKey,
      rowOptions: r => (typeof r.options === 'function' ? r.options()
                                                        : r.options || []),
      optionOf: (k, v) => {
        const r = byKey[k];
        if (!r || r.kind === 'field') return null;
        return (r.options || []).find(o => o.value === v) || null;
      },
      designApply: D.designApply, testInactive: TPL.of(D).testInactive,
      designBake: D.designBake,
      designPresetIndex: D.designPresetIndex,
    };
  };
  const cases = [
    ['duplicate row key', A => { A.DESIGN_ROWS[1].key = A.DESIGN_ROWS[2].key;
      return checkShape(A); }],
    ['a row whose options come back empty', A => {
      A.rowByKey.canopy.options = []; return checkShape(A); }],
    ['an option that writes nothing and says nothing', A => {
      delete A.rowByKey.mirror.options[0].writes; return checkOptions(A); }],
    ['an inactive option that writes anyway', A => {
      // any row's inactive option (the engine families are all live since
      // G195 — this case crashed on `undefined` from then to 2026-09-06)
      const o = A.DESIGN_ROWS.flatMap(r => Array.isArray(r.options) ? r.options : [])
        .find(x => x.inactive);
      o.writes = { cage: { engPower: 0 } }; return checkOptions(A); }],
    ['an option with no drawable icon', A => {
      A.rowByKey.wgPos.options[0].icon = { vb: '0 0 1 1', paths: [] };
      return checkOptions(A); }],
    ['a cage write on a key that exists nowhere', A => {
      A.rowByKey.wgPos.options[0].writes.cage.noSuchParam = 1;
      return checkWrites(A); }],
    ['a spec write on a path GEN_DEFAULT does not carry', A => {
      A.rowByKey.scheme.options[0].writes.spec = { paint: { noSuchField: 1 } };
      return checkWrites(A); }],
    ['a role target off the shakedown sheet', A => {
      A.rowByKey.role.options[0].targets =
        Object.assign({}, A.rowByKey.role.options[0].targets,
                      { warpFactor: 9 });
      return checkWrites(A); }],
    ['an engine preset name the panel does not carry', A => {
      A.rowByKey.engModel.options =
        [{ value: 'x', label: 'x', icon: { vb: '0 0 1 1', paths: [{ d: 'M0 0 L1 1' }] },
           writes: { cage: { engPreset: 'merlin XX' } } },
         { value: 'y', label: 'y', icon: { vb: '0 0 1 1', paths: [{ d: 'M0 0 L1 1' }] },
           def: true }];
      return checkWrites(A); }],
    ['a live class promising a wing the clamp would bite', A => {
      // G132: the class's wing lives in its SEED now
      const o = A.rowByKey['class'].options.find(x => !x.inactive && x.seed);
      o.seed.cage.wgSpan = 30.0; return checkEnvelope(A); }],  // 16 m stopped biting when the sail class opened the envelope to 18 (G175)
    ['an archetype selecting a row that does not exist', A => {
      TPL.of(A).TEST_PLANES[0].sel = Object.assign({}, TPL.of(A).TEST_PLANES[0].sel,
                                          { warpDrive: 1 });
      return checkArchetypes(A); }],
    ['an archetype selecting an option that does not exist', A => {
      TPL.of(A).TEST_PLANES[0].sel = Object.assign({}, TPL.of(A).TEST_PLANES[0].sel,
                                          { canopy: 'dome' });
      return checkArchetypes(A); }],
    ["an archetype baked with another card's engine", A => {
      const real = A.designBake;
      A.designBake = (sel, over) => {
        const s = real(sel, over);
        s.engines[0].type = 'outrunner2212_9x47'; return s; };
      return checkArchetypes(A); }],
    // G132: the two new families must themselves be breakable
    ['a tile lighting the wrong state', A => {
      A.rowByKey.wgFlapType.options[1].writes.cage.wgFlapType = 2;
      return checkFidelity(A); }],
    ['a dual-channel row with no declared pair', A => {
      delete A.rowByKey.suspension.pair; return checkCoherence(A); }],
    ['a pair kept by nothing anyone defends', A => {
      A.rowByKey.prop.pair[0].via = 'hope'; return checkCoherence(A); }],
    // G1283: the wing rows must themselves be breakable
    ['the span row stopping short of the envelope (the §9 14 m)', A => {
      const R = new Map(WING_ROWS); const r = R.get('wgSpan').slice(); r[3] = 14;
      R.set('wgSpan', r); return checkWingRows(A, R); }],
    ['the chord row stopping short of the sail seed', A => {
      const R = new Map(WING_ROWS); const r = R.get('wgChord').slice(); r[2] = 1.15;
      R.set('wgChord', r); return checkWingRows(A, R); }],
    ['the tip chord row silent when the taper floor moves it', A => {
      const R = new Map(WING_ROWS); const r = R.get('wgChordTip').slice();
      const i = r.findIndex(x => x && typeof x === 'object' && !Array.isArray(x));
      r[i] = Object.assign({}, r[i]); delete r[i].note;
      R.set('wgChordTip', r); return checkWingRows(A, R); }],
    ['a note that speaks all the time', A => {
      const R = new Map(WING_ROWS); const r = R.get('wgSpan').slice();
      const i = r.findIndex(x => x && typeof x === 'object' && !Array.isArray(x));
      r[i] = Object.assign({}, r[i], { note: () => 'flies 8.40 m' });
      R.set('wgSpan', r); return checkWingRows(A, R); }],
    ['the second plane\'s note reading the first plane', A => {
      const R = new Map(WING_ROWS); const r = R.get('w2ChordTip').slice();
      const i = r.findIndex(x => x && typeof x === 'object' && !Array.isArray(x));
      r[i] = Object.assign({}, r[i], { note: rowOpts(WING_ROWS.get('wgChordTip')).note });
      R.set('w2ChordTip', r); return checkWingRows(A, R); }],
    // G2760: the twins must themselves be breakable
    ['a tile standing in for a row the panel does not render', A => {
      A.rowByKey.wgTip.twin = ['noSuchRow']; return checkTwins(A); }],
    ['a slot tile that lost a value its drop-down offered', A => {
      A.rowByKey.finCutT.options.pop(); return checkTwins(A); }],
    ['a slot tile writing beyond its row', A => {
      A.rowByKey.exhaustT.options[1].writes.cage.eng_exDrop = 1;
      return checkTwins(A); }],
    ['a seed on a key that exists nowhere', A => {
      const o = A.rowByKey.role.options.find(x => x.seed);
      o.seed.cage.noSuchParam = 1; return checkWrites(A); }],
  ];
  let bad = 0;
  for (const [name, run] of cases) {
    const before = fail.length;
    const ok = run(clone());
    const caught = fail.length > before || ok === false;
    fail.length = before;
    console.log(`  selftest ${caught ? 'caught  ' : 'MISSED  '}${name}`);
    if (!caught) bad++;
  }
  check(bad === 0, `${bad} rule(s) cannot be broken — those checks are inert`);
}

// ---------------------------------------------------------------------------
const nRows = D.DESIGN_ROWS.length;
// RETRACT-LAB (SEAPLANES-LAND, A0 8 Nov: "one gate must still prove the flag is off by default in a real page"):
// _cage_gear.js RETRACT_LAB - SEA-ON 10 Nov: a page with no flag is now ON (?retract=off is the old garage: the retract switch, its tile and the
// amphibious floats' row hidden from the player; ?retract=lab, the dev toggle (flydiy.flDev) or FLYDIY_RETRACT_LAB
// turn it on; node (no `location`: the gates) is on. A saved amphibious float keeps its row (to switch it off).
{
  const lab = W.CAGE_RETRACT_LAB;
  const rowOf = key => {
    let hit = null;
    const walk = a => { if (hit || !Array.isArray(a)) return;
      if (a[0] === key && typeof a[1] === 'string' && typeof a[2] === 'number') { hit = a; return; }
      for (const x of a) walk(x); };
    walk(W.CAGE_PAGE.groupsOverride);
    return hit;
  };
  const whenOf = key => { const r = rowOf(key); const o = r && r.find(x => x && typeof x === 'object' && !Array.isArray(x) && typeof x.when === 'function'); return o ? o.when : null; };
  const tile = D.DESIGN_ROWS.find(r => r.key === 'retract');
  const trike = Object.assign({}, G.CAGE_PARAMS, W.CAGE_PAGE.defaults, { s2On: 1, s2Leg: 2, gearRetract: 0 });
  const floats = Object.assign({}, G.CAGE_PARAMS, W.CAGE_PAGE.defaults, { gearFloats: 1, fltAmph: 0 });
  const wR = whenOf('gearRetract'), wA = whenOf('fltAmph');
  const had = { flag: W.FLYDIY_RETRACT_LAB, ls: W.localStorage, loc: global.location };
  const state = (loc, flDev, flag) => {
    delete W.FLYDIY_RETRACT_LAB; if (flag !== undefined) W.FLYDIY_RETRACT_LAB = flag;
    if (loc === null) delete global.location; else global.location = { search: loc };
    W.localStorage = { getItem: k => (k === 'flydiy.flDev' && flDev ? '1' : null) };
    return { lab: lab(), row: wR(trike), tile: tile.when(), amph: wA(floats), amphSaved: wA(Object.assign({}, floats, { fltAmph: 1 })) };
  };
  let S = null;
  if (check(typeof lab === 'function' && !!wR && !!wA && !!tile && typeof tile.when === 'function',
            'RETRACT-LAB: the switch, the gearRetract and fltAmph rows\' `when`, the retract tile\'s `when`')) {
    S = { node: state(null, false), page: state('', false), q: state('?retract=lab', false), dev: state('?x=1', true),
          forced: state('?retract=lab', true, false), off: state('?retract=off', false) };
    check(S.node.lab && S.node.row && S.node.tile && S.node.amph, 'RETRACT-LAB: no page (node) is lab-on: every retract row and the tile shown', JSON.stringify(S.node));
    // SEA-ON (10 Nov, the user: the hulls and the retract ON by default - "I need to see these things and play with it")
    check(S.page.lab && S.page.row && S.page.tile && S.page.amph,
          'SEA-ON: a page with no flag is ON: the retract switch on a tricycle, the Retraction tile, the amphibious floats row', JSON.stringify(S.page));
    check(!S.off.lab && !S.off.row && !S.off.tile && !S.off.amph && S.off.amphSaved,
          'SEA-ON: ?retract=off is the old garage: no retract switch, no tile, no amphibious floats row (a saved one keeps it)', JSON.stringify(S.off));
    check(S.q.lab && S.q.row && S.q.tile && S.dev.lab && S.dev.row && S.dev.tile, 'RETRACT-LAB: ?retract=lab or the dev toggle (flydiy.flDev) turn it on', JSON.stringify([S.q, S.dev]));
    check(!S.forced.lab, 'RETRACT-LAB: window.FLYDIY_RETRACT_LAB = false wins over the query and the dev toggle');
  }
  delete W.FLYDIY_RETRACT_LAB; if (had.flag !== undefined) W.FLYDIY_RETRACT_LAB = had.flag;
  if (had.ls === undefined) delete W.localStorage; else W.localStorage = had.ls;
  if (had.loc === undefined) delete global.location; else global.location = had.loc;
  console.log('  RETRACT-LAB: node ' + (S && S.node.lab) + ', a page ' + (S && S.page.lab) + ', ?retract=lab ' + (S && S.q.lab) + ', dev ' + (S && S.dev.lab));
}

// PRODUCT: the archetypes left the game (T2). Code only: a line comment (// not after ':' - a URL), a block comment and an
// html comment are prose and dropped first; the legacy alias table (ARCH_TO_LIST = { ... }) is dropped by its name
const PRODUCT_RE = /\bARCHETYPES\b|\bTEST_PLANES\b|\barchInactive\b|['"`]arch:/;
function productNames(files) {
  const bad = [];
  for (const [name, text] of files) {
    const code = String(text).replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/(^|[^:\\'"`])\/\/[^\n]*/g, '$1').replace(/\bARCH_TO_LIST\s*=\s*\{[\s\S]*?\}/g, 'ARCH_TO_LIST = {}');
    const lines = code.split('\n');
    for (let i = 0; i < lines.length; i++) if (PRODUCT_RE.test(lines[i])) { bad.push(name + ': ' + lines[i].trim().slice(0, 100)); if (bad.length > 40) return bad; }
  }
  return bad;
}
{
  const ROOT = path.join(__dirname, '..'), files = [];
  const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p); else if (/\.(js|json|html|css)$/.test(e.name)) files.push([path.relative(ROOT, p).replace(/\\/g, '/'), fs.readFileSync(p, 'utf8')]);
  } };
  walk(path.join(ROOT, 'src'));
  const idx = path.join(ROOT, 'index.html');
  if (check(fs.existsSync(idx), 'PRODUCT: index.html is built (node tools/build.js)')) files.push(['index.html', fs.readFileSync(idx, 'utf8')]);
  const bad = productNames(files);
  check(!bad.length, 'PRODUCT: the game names no archetype (ARCHETYPES / TEST_PLANES / archInactive / \'arch:\') in its code - ' + files.length + ' files', bad.join(' | '));
  // NEGATIVE-VERIFIED, always (cheap): each name in code goes red; the same in a comment, a URL or the alias table does not
  const red = [['a.js', 'const t = D.ARCHETYPES;'], ['b.js', "k = 'arch:' + a.key;"], ['c.js', 'if (D.archInactive(a)) x();'], ['d.json', '{"arch:cub": 1}'], ['e.html', '<script>window.TEST_PLANES = [];</script>']];
  const quiet = [['f.js', '// the ARCHETYPES retired; archInactive is gone'], ['g.js', "/* 'arch:cub' */ const u = 'https://x//ARCHETYPES';"], ['h.js', "const ARCH_TO_LIST = { 'arch:cub': 'list:1', 'arch:c172': 'list:50' };"], ['i.html', '<!-- ARCHETYPES -->']];
  check(red.every(f => productNames([f]).length === 1), 'PRODUCT selftest: a name in code goes red', red.filter(f => productNames([f]).length !== 1).map(f => f[0]).join(','));
  check(quiet.every(f => productNames([f]).length === 0), 'PRODUCT selftest: a comment, a URL and the alias table stay quiet', quiet.filter(f => productNames([f]).length).map(f => f[0]).join(','));
  console.log('  PRODUCT: ' + files.length + ' files of the game read, ' + bad.length + ' naming an archetype');
}

const nOpts = D.DESIGN_ROWS.reduce((n, r) =>
  n + (r.kind === 'field' ? 0 : D.rowOptions(r).length), 0);
const nInactive = D.DESIGN_ROWS.reduce((n, r) =>
  n + (r.kind === 'field' ? 0
       : D.rowOptions(r).filter(o => o.inactive).length), 0);
const nArch = TPL.of(D).TEST_PLANES.length;
const nLive = TPL.of(D).TEST_PLANES.filter(a => !TPL.of(D).testInactive(a)).length;
console.log(`  ${nRows} rows, ${nOpts} options (${nInactive} declared with ` +
            `reasons), ${nArch} archetypes (${nLive} live)`);
if (fail.length) {
  for (const f of fail) console.log('  FAIL ' + f);
  console.log('GATE DESIGN: FAIL');
  process.exit(1);
}
console.log('GATE DESIGN: PASS');
