#!/usr/bin/env node
// GATE PARTS — the declared assembly (G76) against what the editor and the
// generator actually do.
//
//   node tools/_parts_check.js            -> "GATE PARTS: PASS|FAIL"
//   node tools/_parts_check.js --selftest -> negative verification
//
// tools/_cage_parts.js says which parameter belongs to which part of the
// aeroplane and which mesh sections that part is made of. Nothing derives it,
// so nothing keeps it true except this gate. The failure it exists to catch is
// mundane and total: a slider is added to a layer, nobody adds it to the table,
// and it silently disappears from the editor — the panel would show every row
// it was told about and no row it was not, and there is no screen on which the
// absence is visible.
//
// WHAT IT GUARDS, and why each one is here rather than left to the eye:
//
//   PARAMS     every key the panel renders is claimed by EXACTLY ONE part, and
//              every key the table claims is really rendered. Both directions:
//              an orphan is a lost slider, a phantom is a typo that will never
//              show up as anything at all.
//   SECTIONS   every material name a REAL BUILD emits is claimed by exactly one
//              part. The list is read off builds across the shape set (the
//              GATE SKINMAT discipline), not copied from SEC, because the
//              sections that exist depend on what you built.
//   PLACEMENT  P8 §5's strip — the COMMON TRUNK since 2026-09-03 (fitted /
//              type + count / position / size) — re-presents rows the part
//              already owns. A `place` key that is not in the part's own
//              groups would render a row twice, or render one that belongs to
//              a different part; a slot the editor does not know would render
//              nothing at all.
//   SHAPE      parents resolve, no cycles, one root, keys unique, every `when`
//              is callable against the real parameter set.
//   EXISTENCE  every `when` actually discriminates on some buildable
//              aeroplane. A `when` that is true for every shape in the set is
//              not an existence rule, it is a mistake that hides nothing.
//   NO DEAD END the whole panel, asked as one question: can a builder always
//              get back? Every discriminator is flipped through its range from
//              the default aeroplane and its own reachability re-tested,
//              through BOTH gates a row passes — the row's `when` (its own and
//              every group above it, expert on and off) AND the part table.
//              Two traps, and the second was the one nobody had noticed:
//                A  a door closed behind you — reachable, flipped, gone
//                B  a switch out of reach from the DEFAULT aeroplane that
//                   nothing reachable brings back. `taperOn` was this: the
//                   taper part held its own switch and did not exist, so the
//                   taper could never be turned on AT ALL. Worse than a
//                   one-way door, and invisible for as long as nobody tried.
//              A row merely out of sight is NOT a trap: `s2LegFair` is hidden
//              because the third leg is a castor, and flipping `s2Leg` — which
//              is reachable — brings it straight back.
//   REACHABLE  ...and every switch that can hide a part is still on the panel
//              once it has. This is the 2026-09-03 complaint as a rule: the
//              fin was gated on `finOn`, `finOn` was one of the fin's own
//              rows, and turning it off took the switch off the panel with the
//              part — a one-way door that rode into the saved build. The gate
//              DERIVES which parts are self-gated (probe each `when`, drop one
//              key at a time) and requires each to declare that key as `gate`,
//              claim it, and render it in a row that is still visible with the
//              switch off. A `when` on somebody else's row is fine and needs
//              nothing: `wingOn` is Design & construction's, and Design &
//              construction never leaves the tree.
//
// NEGATIVE-VERIFIED (G3.2): --selftest breaks each rule in turn and requires
// the corresponding check to fail. A check on an observable that cannot change
// is indistinguishable from a check that works.
'use strict';
const path = require('path');

const ROOT = path.join(__dirname, '..');
const T = __dirname;

// ---------------------------------------------------------------------------
// THE PANEL, HEADLESS. The row tables are plain data hanging off
// window.CAGE_PAGE, and every layer pushes its own group into them at load —
// so the whole editor's row list is reachable in node behind a `window` shim
// and a THREE stand-in, with no DOM at all. That matters: the alternative is
// parsing the sources, and a parser would go stale the first time a layer
// composed its rows instead of writing them out.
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
  // the game bundle's editor list, in order (tools/build.js MANIFEST.editor),
  // minus _cage_ui.js which is the only one that needs a document
  for (const f of ['_cage_parts.js', '_cage_page5.js', '_cage_gen.js',
    '_cage_crew.js', '_panel_gen.js', '_cage_panel.js', '_cage_furnish.js', '_gear_kit.js', '_gear_gen.js', '_gear_page.js',
    '_cage_gear.js', '_float_gen.js', '_cage_float.js', '_fit_site.js', '_fit_gen.js', '_hinge_gen.js', '_rod_fit.js',
    '_eng_gen.js', '_eng_mesh.js', '_eng_page.js',
    '_cowl_gen.js', '_cowl_rows.js', '_cage_cowl.js', '_cage_eng.js',
    '_strut_gen.js', '_boom_gen.js', '_cage_wing.js', '_cage_brace.js', '_fin_gen.js', '_cage_fin.js',
    '_cage_stab.js', '_cage_access.js', '_cage_light.js',
    '_bay_site.js', '_vessel_gen.js', '_cage_energy.js', '_cage_hinge.js'])
    require(path.join(T, f));
  return global.window;
}

const W = loadPanel();
const PARTS = require(path.join(T, '_cage_parts.js'));
const G = require(path.join(T, '_cage_gen.js'));

const fail = [];
const check = (ok, label, extra) => {
  if (!ok) fail.push(label + (extra ? ' — ' + extra : ''));
  return ok;
};

// ---------------------------------------------------------------------------
// the panel's own key list, walked exactly the way _cage_ui.js's renderItems
// walks it (a nested [name, [items]] is a subgroup, anything else is a row)
// ---------------------------------------------------------------------------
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
const RENDERED = panelKeys(W.CAGE_PAGE.groupsOverride);
// the panel renders some keys TWICE on purpose — the engine page shows
// `eng_rpm` under both `electric` and `engine geometry`, because it means the
// same thing to both and a builder should not have to know which powertrain
// folder to look in. The table claims a KEY, so both rows follow one part.
const RENDERED_SET = new Set(RENDERED);
check(RENDERED_SET.size > 300, 'too few rows to be a real coverage test',
  `${RENDERED_SET.size}`);

// ---------------------------------------------------------------------------
// 1 SHAPE
// ---------------------------------------------------------------------------
function checkShape(P) {
  const seen = new Set(), roots = [];
  let ok = true;
  for (const p of P.CAGE_PARTS) {
    if (seen.has(p.key)) ok = check(false, 'duplicate part key', p.key);
    seen.add(p.key);
    if (p.root) roots.push(p.key);
  }
  ok = check(roots.length === 1, 'there must be exactly one root part',
    roots.join(',')) && ok;
  for (const p of P.CAGE_PARTS) {
    if (p.parent === null || p.parent === undefined) continue;
    ok = check(seen.has(p.parent), 'part points at a parent that does not exist',
      `${p.key} -> ${p.parent}`) && ok;
  }
  // no cycles: every part reaches a null parent in fewer steps than there are
  // parts
  for (const p of P.CAGE_PARTS) {
    let cur = p, n = 0;
    while (cur && cur.parent != null && n <= P.CAGE_PARTS.length) {
      cur = P.partByKey[cur.parent]; n++;
    }
    ok = check(n <= P.CAGE_PARTS.length, 'cycle in the part tree', p.key) && ok;
  }
  // AN ASSEMBLY WITH NEITHER CHILDREN NOR ROWS is a part that forgot to say
  // so. The rule used to require CHILDREN, and it was too strong by exactly
  // one case: `Design & construction` (G108) is a top-level row that carries
  // its own rows and heads nothing, which is what makes it a PEER of Fuselage
  // instead of a heading over it. The invariant this protects is unchanged —
  // no empty headings — and it is stated more precisely now. An assembly that
  // has neither is still the mistake it always was.
  for (const p of P.CAGE_PARTS) {
    if (p.parent !== null || p.root) continue;
    const kids = P.CAGE_PARTS.filter(c => c.parent === p.key).length;
    const rows = (p.groups || []).reduce((n, g) => n + g[1].length, 0);
    ok = check(kids > 0 || rows > 0,
               'assembly with neither parts under it nor rows of its own',
               p.key) && ok;
  }
  // every `when` survives being called on the real parameter set
  for (const p of P.CAGE_PARTS) {
    if (!p.when) continue;
    try { p.when(G.CAGE_PARAMS); }
    catch (e) { ok = check(false, 'part `when` threw', `${p.key}: ${e.message}`); }
  }
  return ok;
}
checkShape(PARTS);

// ---------------------------------------------------------------------------
// 2 PARAMS — both directions
// ---------------------------------------------------------------------------
function checkParams(P) {
  const claimedBy = new Map();
  let ok = true;
  for (const p of P.CAGE_PARTS)
    for (const k of P.cagePartParams(p)) {
      if (claimedBy.has(k))
        ok = check(false, 'parameter claimed by two parts',
          `${k}: ${claimedBy.get(k)} and ${p.key}`) && ok;
      else claimedBy.set(k, p.key);
    }
  const orphans = [...RENDERED_SET].filter(k => !claimedBy.has(k));
  ok = check(orphans.length === 0,
    'rows the editor renders that no part claims (they would vanish from the ' +
    'part tree)', orphans.join(' ')) && ok;
  const phantoms = [...claimedBy.keys()].filter(k => !RENDERED_SET.has(k));
  ok = check(phantoms.length === 0,
    'parts claiming rows the editor does not render', phantoms.join(' ')) && ok;
  return ok;
}
checkParams(PARTS);

// ---------------------------------------------------------------------------
// 3 SECTIONS — read off real builds, never copied
// ---------------------------------------------------------------------------
// The shapes are chosen so that every branch of the generator that INVENTS a
// section is exercised: the boom's two styles, the taper with and without its
// panels, the mirrored pod, the four interior constructions, the skylight and
// the passenger bays. A section that only exists on a rod boom would otherwise
// never be tested, and those are exactly the ones a table forgets.
const SHAPES = [
  ['stock', {}],
  ['rod', { boomStyle: 1 }],
  ['taper', { taperOn: 1 }],
  ['rod + taper panels', { boomStyle: 1, taperOn: 1, taperPanels: 1 }],
  ['pod', { mirror: 1, canopy: 3 }],
  ['no skin', { skinOn: 0 }],
  // G214: the door's own seal section exists only with the gap drawn
  ['door gap', { rimDoor: 1 }],
  ['passengers', { paxCount: 3, doorPax: 1 }],
  ['skylight', { skylight: 1, skyExt: 3 }],
  ['composite', { intOn: 1, intCons: 0, intDash: 1, intFire: 1, intBulk: 1 }],
  ['steel tube', { intOn: 1, intCons: 1, intDash: 1, intFire: 1, intBulk: 1 }],
  ['plywood', { intOn: 1, intCons: 2, intDash: 1, intFire: 1, intBulk: 1 }],
  ['aluminium', { intOn: 1, intCons: 3, intDash: 1, intFire: 1, intBulk: 1 }],
  // G3xx: the door inner panel is off by default — its section exists only here
  ['door panel', { intOn: 1, cutParts: 1, doorPanelOn: 1 }],
  // AFT-BULKHEAD: the aft wall's light upper panel and its net exist only with their rows on
  ['aft wall', { intOn: 1, intCons: 3, intBulk: 1, bhStep: 1, bhBevel: 0.05, bhTwoTone: 1, bhRelief: 1, bhFast: 1, bhNet: 1 }],
  // CABIN-INTERIOR T1/T2: the headliner and the upper wall trim are off by default (absent rows)
  ['headliner', { intOn: 1, hdlOn: 1, wallTrimOn: 1 }],
  // T2.2: the drawn windows' panes exist only when a row draws (the knife
  // runs in cageSheet, so this shape goes through the sheet itself below)
  ['drawn windows', { paxWinN: 2, win2N: 1, win2Z: -0.9, win2Y: 0.3 }, 'sheet'],
  // WS-006: the round body (G3510) with an open pilot pit (G3511) - its front section is a zone of its own ('front'),
  // and the open pit's coaming / decking sections exist only here
  ['round body, open pit', { aeroNose: 1, cpOpen: 1 }],
];
// THE BUILD IS THE EDITOR'S BUILD, subdivision included. _cage_ui.js
// SUBDIVIDES FIRST and runs the crease passes on the refined mesh, and that
// ordering decides what exists: the dashboard traces the DISPLAYED windscreen
// seam, so at level 0 there is no dash in the mesh at all. A gate that built at
// level 0 would report a section the editor shows on every screen as one no
// build emits. Level 1 is enough — the section list does not change again at 2,
// which is the editor's default — and it is four times cheaper.
//
// The base is the PAGE'S OWN AEROPLANE (the jodel of _cage_page5.js), not the
// bare template: it is what the editor opens on, and several sections (the
// taper panels among them) exist on it and not on the template.
const PAGE_BASE = Object.assign({}, G.CAGE_PARAMS,
                                (W.CAGE_PAGE && W.CAGE_PAGE.defaults) || {});
function emittedSections() {
  const all = new Set();
  for (const [, over, via] of SHAPES) {
    const P = Object.assign({}, PAGE_BASE, over);
    if (via === 'sheet') {                        // the editor's whole sheet (the knife included)
      for (const f of G.cageSheet(P, { step: 'crease', level: 1 }).mesh.F) all.add(f.m);
      continue;
    }
    const spec = G.cageSpec(P);
    let s = G.cageSubdivide(G.buildCage2(spec, 'crease'));
    if (G.cageGlassSill) s = G.cageGlassSill(s, spec);
    if (G.cageCut) s = G.cageCut(s, spec);
    if (G.cageCanopy) s = G.cageCanopy(s, spec);
    s = G.cageRims(s, spec);
    if (G.cageInterior) s = G.cageInterior(s, spec);
    if (G.cageShoulder) s = G.cageShoulder(s, spec);          // G325
    for (const f of s.F) all.add(f.m);
  }
  return all;
}
const EMITTED = emittedSections();
check(EMITTED.size > 20, 'too few sections to be a real coverage test',
  `${EMITTED.size}`);
// THE LAYER SECTIONS join the emitted set from their declaration, not from a
// build: they live on LAYER meshes (wing, fin, stab, …), which the cage
// sweep above cannot see — and must not learn to, because CAGE_MATS and the
// placement contracts filter by exactly the set it walks. AEROSKIN's
// AERO_SEC is the one description of the layer-side names (the same
// two-view rule the cage's own sections live under), so the ghost check
// below still catches a part claiming a section NOBODY declares, and the
// unowned check catches a declared section no part claims.
const AS = require(path.join(ROOT, 'src', 'viewer', 'aeroskin.js'));
for (const s of Object.keys(AS.AERO_SEC || {})) EMITTED.add(s);

function checkSections(P) {
  let ok = true;
  const claimedBy = new Map();
  for (const p of P.CAGE_PARTS)
    for (const s of (p.sections || [])) {
      if (claimedBy.has(s))
        ok = check(false, 'section claimed by two parts',
          `${s}: ${claimedBy.get(s)} and ${p.key}`) && ok;
      else claimedBy.set(s, p.key);
    }
  const unowned = [...EMITTED].filter(s => !claimedBy.has(s));
  ok = check(unowned.length === 0,
    'sections real builds emit that no part owns (clicking them in the view ' +
    'would select nothing)', unowned.join(' ')) && ok;
  // ...and NOTHING is claimed that no build emits. The shape set is chosen so
  // every section in SEC is reachable, so a ghost is a name that has gone
  // stale rather than a combination the sweep happens to miss.
  const ghosts = [...claimedBy.keys()].filter(s => !EMITTED.has(s));
  ok = check(ghosts.length === 0, 'parts owning sections no build emits',
    ghosts.join(' ')) && ok;
  return ok;
}
checkSections(PARTS);

// ---------------------------------------------------------------------------
// 3b ZONES — the covering divides by STATION, and the division is claimed
// ---------------------------------------------------------------------------
// The user, on clicking the aeroplane: "the fuselage divides into nose (from
// the firewall to the windshield pillar), the pilot cabin, ... the passenger
// bays, ... the boom until the flat part at the tail, which would be the tail.
// These parts would need to highlight accordingly."
//
// `body` is ONE material from the firewall to the tail, so it is claimed once
// by the Fuselage assembly and the sections under it claim STATIONS instead
// (`zone`, resolved against cageBodyZones). That leaves exactly the failure
// this section exists to catch, and it is the same one GATE ACCESS learned:
// A GATE THAT CLASSIFIES ONE AEROPLANE HAS NOT MET ITS OWN TABLE. So the
// zones are measured on every shape in the sweep — the real covering's real
// faces, sorted by the real table — and a zone that never receives a face
// while claiming to be a section of the aeroplane is a part that would
// highlight nothing.
function zoneCensus() {
  const per = new Map();          // zone key -> faces, over every shape
  const perSec = new Map();       // 'section/zone' -> faces
  const seen = new Set();         // zone keys the generator ever produces
  const bad = [];
  for (const [name, over] of SHAPES) {
    const P = Object.assign({}, PAGE_BASE, over);
    const spec = G.cageSpec(P);
    const Z = G.cageBodyZones(spec);
    for (const q of Z) seen.add(q.key);
    // ordered fwd -> aft, touching, and reaching both extremities: a gap
    // between two zones is skin that belongs to nothing, and an overlap is
    // skin that belongs to two things
    for (let i = 0; i < Z.length; i++) {
      if (Z[i].z1 !== (i ? Z[i - 1].z0 : Infinity))
        bad.push(`${name}: ${Z[i].key} does not meet the zone forward of it`);
      if (i && !(Z[i].z0 < Z[i - 1].z0))
        bad.push(`${name}: ${Z[i].key} is not aft of ${Z[i - 1].key}`);
    }
    if (Z.length && Z[Z.length - 1].z0 !== -Infinity)
      bad.push(`${name}: the aft-most zone stops short of the tail`);
    // AS FAR AS THE RIMS, because `joint` is zoned and the rim pass is what
    // makes a seal: a census that stopped at the cut would report the seals
    // as a zoned section no aeroplane emits.
    let s = G.cageSubdivide(G.buildCage2(spec, 'crease'));
    if (G.cageGlassSill) s = G.cageGlassSill(s, spec);
    if (G.cageCut) s = G.cageCut(s, spec);
    if (G.cageCanopy) s = G.cageCanopy(s, spec);
    s = G.cageRims(s, spec);
    for (const f of s.F) {
      if (!PARTS.CAGE_ZONED.has(f.m)) continue;
      let z = 0;
      for (const vi of f.v) z += s.V[vi][2] / f.v.length;
      const k = G.cageZoneAt(Z, z);
      per.set(k, (per.get(k) || 0) + 1);
      perSec.set(f.m + '/' + k, (perSec.get(f.m + '/' + k) || 0) + 1);
    }
  }
  return { per, perSec, seen, bad };
}

function checkZones(P) {
  let ok = true;
  const { per, perSec, seen, bad } = ZC;
  for (const b of bad) ok = check(false, 'the zone table is not a partition', b) && ok;
  // one part per zone, and one zone per part
  const claimedBy = new Map();
  for (const p of P.CAGE_PARTS) {
    if (!p.zone) continue;
    if (claimedBy.has(p.zone))
      ok = check(false, 'body zone claimed by two parts',
        `${p.zone}: ${claimedBy.get(p.zone)} and ${p.key}`) && ok;
    else claimedBy.set(p.zone, p.key);
  }
  // EVERY ZONE THE GENERATOR PRODUCES IS SOMEBODY'S. An unclaimed zone is skin
  // that falls back to the assembly — which is not a crash and is exactly why
  // it needs a gate: clicking the tail would quietly select the whole fuselage.
  const unowned = [...seen].filter(k => !claimedBy.has(k));
  ok = check(unowned.length === 0,
    'body zones the generator produces that no part claims (clicking that ' +
    'part of the covering would select the whole fuselage)',
    unowned.join(' ')) && ok;
  // ...and no part claims a zone no aeroplane has
  const ghosts = [...claimedBy.keys()].filter(k => !seen.has(k));
  ok = check(ghosts.length === 0, 'parts claiming body zones no build produces',
    ghosts.join(' ')) && ok;
  // THE ZONE HAS TO CATCH SOMETHING. A zone with no covering in it is only
  // honest where the part owns a section of its OWN (the taper's skin reads
  // `taper`, not `body`) — otherwise selecting that part lights nothing at
  // all, which is the bug G79's wheels already paid for once.
  for (const [k, key] of claimedBy) {
    const p = P.partByKey[key];
    if (per.get(k) || (p && (p.sections || []).length)) continue;
    ok = check(false, 'a body zone that never owns any covering, on any shape',
      `${k} (${key}) — the part would highlight nothing`) && ok;
  }
  // ---- the zoned sections themselves --------------------------------------
  // Each is real, each lands somewhere, and NONE of them is owned by a bay:
  // the material answer has to be the answer for the WHOLE section, or a
  // click on one bay's covering would fall back to another bay's part.
  for (const s of PARTS.CAGE_ZONED) {
    ok = check(EMITTED.has(s), 'a zoned section no build emits', s) && ok;
    const owner = P.CAGE_PARTS.find(p2 => (p2.sections || []).indexOf(s) >= 0);
    ok = check(!!owner && !owner.zone,
      'a zoned section owned by one of the bays it divides into',
      s + ' -> ' + (owner ? owner.key : 'nobody')) && ok;
    const landed = [...perSec.keys()].filter(k => k.slice(0, s.length + 1) === s + '/');
    ok = check(landed.length > 1,
      'a zoned section that never divides — every face of it lands in one ' +
      'zone, so cutting it to a bay can only ever light all or nothing',
      s + ' -> ' + (landed.join(' ') || 'nowhere')) && ok;
  }
  // ...and the PICK table is the subset whose material cannot answer alone:
  // `body` is the Fuselage assembly's, so a click has nothing but the station
  // to go on. A section whose owner is a real part is NOT in here — that part
  // is the answer (the user: "it is still OK to get straight to the windows").
  for (const s of PARTS.CAGE_ZONE_PICK) {
    ok = check(PARTS.CAGE_ZONED.has(s),
      'a section the pick divides by station but no selection cuts', s) && ok;
    const owner = P.CAGE_PARTS.find(p2 => (p2.sections || []).indexOf(s) >= 0);
    ok = check(!!owner && owner.parent === null,
      'the pick divides a section whose material already names a part — ' +
      'clicking it should get you to that part',
      s + ' -> ' + (owner ? owner.key : 'nobody')) && ok;
  }
  return ok;
}
const ZC = zoneCensus();
checkZones(PARTS);

// ---------------------------------------------------------------------------
// 4 PLACEMENT — the strip re-presents, it never introduces
// ---------------------------------------------------------------------------
function checkPlacement(P) {
  let ok = true;
  for (const p of P.CAGE_PARTS) {
    if (!p.place) continue;
    const own = new Set(P.cagePartParams(p));
    // THE TRUNK'S SLOTS (2026-09-03): fitted / type + count / position /
    // size. `type` and `count` may list several keys; every one must be the
    // part's own, exactly as before.
    const SLOTS = ['on', 'type', 'count', 'fore', 'out', 'up', 'len', 'wide',
                   'high'];
    for (const slot of SLOTS) {
      const v = p.place[slot];
      if (v == null) continue;
      for (const k of (Array.isArray(v) ? v : [v]))
        ok = check(own.has(k),
          'placement names a row the part does not own',
          `${p.key}.${slot} = ${k}`) && ok;
    }
    // ...and nothing else: a slot the editor does not render is a row that
    // quietly stays where it was
    for (const slot of Object.keys(p.place))
      ok = check(SLOTS.includes(slot) || slot === 'at',
        'placement uses a slot the trunk does not render',
        `${p.key}.${slot}`) && ok;
    ok = check(typeof p.place.at === 'string' && p.place.at.length > 0,
      'placement with no anchor named', p.key) && ok;
  }
  return ok;
}
checkPlacement(PARTS);

// ---------------------------------------------------------------------------
// 5 EXISTENCE — a `when` that never changes is not a `when`
// ---------------------------------------------------------------------------
// G185: each panel row's maximum, for the existence probe's third state
const ROWMAX = (() => {
  const out = new Map();
  const walk = items => { for (const it of items) {
    if (Array.isArray(it[1])) { walk(it[1]); continue; }
    if (typeof it[3] === 'number') out.set(it[0], it[3]);
  } };
  for (const g of (W.CAGE_PAGE.groupsOverride || [])) walk(g[1]);
  return out;
})();
function checkExistence(P) {
  let ok = true;
  // the discriminator sweep: every parameter any `when` reads, at both ends of
  // its range. Built by asking each `when` which keys it touches, through a
  // Proxy — no list to keep in step with the table.
  // G185: the spy answers with the DEFAULT AEROPLANE (template + every
  // layer's defaults), not the bare template — a `when` that reads a layer
  // switch first (`+P.wingOn && ...`) short-circuited on the template's
  // undefined and never revealed the keys behind it
  const probe = when => {
    const touched = new Set();
    const spy = new Proxy(Object.assign({}, G.CAGE_PARAMS, W.CAGE_PAGE.defaults), {
      get: (t, k) => { if (typeof k === 'string') touched.add(k); return t[k]; },
    });
    try { when(spy); } catch (e) {}
    return [...touched];
  };
  for (const p of P.CAGE_PARTS) {
    if (!p.when) continue;
    const keys = probe(p.when);
    ok = check(keys.length > 0, 'part `when` reads no parameter', p.key) && ok;
    let sawTrue = false, sawFalse = false;
    // off = every key it reads at 0; on = every key at its default (or 1)
    // — OR at its panel row's MAXIMUM (G185): a part that exists only at one
    // end of an enum (the cabane, on wing position 3 = parasol) is a real
    // part that 0-and-1 could never switch on
    const off = Object.assign({}, G.CAGE_PARAMS);
    const on = Object.assign({}, G.CAGE_PARAMS);
    const hi = Object.assign({}, G.CAGE_PARAMS);
    for (const k of keys) {
      off[k] = 0; on[k] = (+G.CAGE_PARAMS[k] || 1) || 1;
      hi[k] = ROWMAX.has(k) ? ROWMAX.get(k) : on[k];
    }
    // S1 (G451.1): a part that exists only WITHOUT another switch (the wheel
    // stations under a float build) names it in `unless`: the on-probe
    // holds those at 0
    for (const k of (p.unless || [])) { on[k] = 0; hi[k] = 0; }
    try { sawFalse = !p.when(off); } catch (e) {}
    try { sawTrue = !!p.when(on); } catch (e) {}
    try { sawTrue = sawTrue || !!p.when(hi); } catch (e) {}
    // G2770: ...or the other way round - a part that exists EXCEPT at an
    // enum's top end (the pilot door, gone under a bubble canopy = canopy 3)
    // is true at 0 and false at the row's maximum. Still a `when` that
    // changes; a constant one is caught exactly as before.
    try { sawTrue = sawTrue || !!p.when(off); } catch (e) {}
    try { sawFalse = sawFalse || !p.when(hi); } catch (e) {}
    ok = check(sawTrue && sawFalse,
      'part `when` does not discriminate (always on, or always off)',
      `${p.key} on=${sawTrue} off=${sawFalse}`) && ok;
  }
  return ok;
}
checkExistence(PARTS);

// ---------------------------------------------------------------------------
// 6 REACHABLE — the switch that hides a part must survive hiding it
// ---------------------------------------------------------------------------
// The user, 2026-09-03: "when unselecting fitted, in this case on the fin, all
// references to it disappear, and there's no way to get it back... they can
// simply collapse to the checkbox, but they should remain available."
//
// Eight parts were gated on a switch THEY THEMSELVES OWNED, so `when` going
// false took the switch off the panel along with everything else — and the
// value rode out through cageToSpec into the build and the WIP autosave, which
// is what turned an annoyance into a permanent loss. The editor now keeps such
// a part in the tree collapsed to that one row; `gate` in the table is what it
// reads to know which row that is.
//
// This derives the list rather than trusting it: probe each `when` for the
// keys it reads, drop them one at a time, and any key that both HIDES the part
// and is CLAIMED BY IT is a self-gate that must be declared. The declaration
// is then checked the whole way through to a row the panel will actually show.
// ---------------------------------------------------------------------------

// the panel's rows with the group rules they sit under, walked exactly as
// `panelKeys` walks (a nested [name, [items]] is a subgroup) but keeping the
// options object each level carries — a row is hidden by its OWN `when` and by
// every `when` on a group containing it, which is what _cage_ui's applyRowVis
// and the editor's `inherited` map between them do.
function panelRows(groups) {
  const out = new Map();
  const optsOf = it => {
    const last = it[it.length - 1];
    return (last && typeof last === 'object' && !Array.isArray(last))
      ? last : null;
  };
  const walk = (items, whens) => {
    for (const it of items) {
      if (Array.isArray(it[1])) {
        const o = optsOf(it);
        walk(it[1], (o && o.when) ? whens.concat(o.when) : whens);
        continue;
      }
      if (!out.has(it[0])) out.set(it[0], []);
      out.get(it[0]).push({ opts: optsOf(it) || {}, whens });
    }
  };
  for (const g of groups) {
    const o = optsOf(g);
    walk(g[1], (o && o.when) ? [o.when] : []);
  }
  return out;
}
const PANELROWS = panelRows(W.CAGE_PAGE.groupsOverride);
// THE DEFAULT AEROPLANE, which is what a row's `when` is really asked against:
// the template plus every layer's own declared defaults (_cage_page5.js is
// "one default aeroplane, each page showing the parts it has loaded").
const PLANE = Object.assign({}, G.CAGE_PARAMS, W.CAGE_PAGE.defaults);

function checkReachable(P) {
  let ok = true;
  const probe = when => {
    const touched = new Set();
    const spy = new Proxy(Object.assign({}, G.CAGE_PARAMS), {
      get: (t, k) => { if (typeof k === 'string') touched.add(k); return t[k]; },
    });
    try { when(spy); } catch (e) {}
    return [...touched];
  };
  const ownerOf = k => {
    for (const q of P.CAGE_PARTS)
      if (P.cagePartParams(q).indexOf(k) >= 0) return q;
    return null;
  };
  const alive = (q, S) => { if (!q.when) return true;
                            try { return !!q.when(S); } catch (e) { return true; } };
  for (const p of P.CAGE_PARTS) {
    const keys = p.when ? probe(p.when) : [];
    const on = Object.assign({}, G.CAGE_PARAMS);
    for (const k of keys) on[k] = (+G.CAGE_PARAMS[k] || 1) || 1;
    let onOk = false;
    try { onOk = !!(p.when && p.when(on)); } catch (e) {}
    // the self-gates: every key that hides this part AND belongs to it
    const selfGates = [];
    if (onOk) for (const k of keys) {
      const off = Object.assign({}, on); off[k] = 0;
      let hides = false;
      try { hides = !p.when(off); } catch (e) {}
      if (!hides) continue;
      const owner = ownerOf(k);
      ok = check(!!owner, 'a switch that hides a part is claimed by no part ' +
        'at all, so nothing in the tree can undo it', `${p.key} <- ${k}`) && ok;
      if (!owner) continue;
      if (owner.key === p.key) { selfGates.push(k); continue; }
      // somebody else's switch: that part has to still be there holding it
      ok = check(alive(owner, off),
        'the switch that hides a part is on a part the same switch hides — ' +
        'turn it off and neither row is reachable',
        `${p.key} <- ${k} on ${owner.key}`) && ok;
    }
    ok = check(selfGates.length === 0 || !!p.gate,
      'a part gated on a row it owns, with no `gate` declared — switching it ' +
      'off would take the switch off the panel with it',
      `${p.key} <- ${selfGates.join(' ')}`) && ok;
    if (!p.gate) continue;
    // ...and the declaration checked the whole way to a visible row
    ok = check(P.cagePartParams(p).indexOf(p.gate) >= 0,
      'a part declares a `gate` it does not claim', `${p.key} -> ${p.gate}`) && ok;
    ok = check(selfGates.indexOf(p.gate) >= 0,
      'a `gate` that does not switch its own part off', `${p.key} -> ${p.gate}`)
      && ok;
    const rows = PANELROWS.get(p.gate) || [];
    ok = check(rows.length > 0, 'a `gate` the panel renders no row for',
      `${p.key} -> ${p.gate}`) && ok;
    // the row must still be shown with the switch itself off — the state the
    // player is actually in when they want it back
    const S = Object.assign({}, PLANE, { [p.gate]: 0 });
    const shown = rows.some(r => {
      const w = (r.opts.when ? [r.opts.when] : []).concat(r.whens);
      return w.every(f => { try { return !!f(S); } catch (e) { return true; } });
    });
    ok = check(shown,
      'a `gate` whose own row is hidden once the switch is off — the way back ' +
      'is not on the panel', `${p.key} -> ${p.gate}`) && ok;
  }
  return ok;
}
checkReachable(PARTS);

// ---------------------------------------------------------------------------
// 6b NO DEAD END — the panel as a whole, from the builder's chair
// ---------------------------------------------------------------------------
// The rule above is about the PART table alone. This one asks the question the
// user actually asked ("did we fix everything regarding the fitment that got
// stuff to fully disappear?") of the two gates together, because a row reaches
// the builder only if BOTH let it through: its own `when` and every group
// `when` above it, and the part that claims it being in the tree. Either alone
// can be innocent while the pair is a trap.
// ---------------------------------------------------------------------------
function checkNoDeadEnds(P) {
  let ok = true;
  const ownerOf = k => {
    for (const q of P.CAGE_PARTS)
      if (P.cagePartParams(q).indexOf(k) >= 0) return q;
    return null;
  };
  const inFlagged = (k, flag) => {
    const o = ownerOf(k);
    if (!o) return false;
    for (const g of (o.groups || []))
      if (g[2] === flag && g[1].indexOf(k) >= 0) return true;
    return false;
  };
  const isExpertRow = k => inFlagged(k, PARTS.EXPERT);
  // G2760: a HIDDEN row is never drawn (a choice the user RULED — the fin's
  // volume and root loops), so it is never reachable either
  const isHiddenRow = k => inFlagged(k, PARTS.HIDDEN);
  const rowShown = (r, S, expert) => {
    if (r.opts && r.opts.level === 'expert' && !expert) return false;
    return (r.opts.when ? [r.opts.when] : []).concat(r.whens)
      .every(f => { try { return !!f(S); } catch (e) { return true; } });
  };
  // CAN A BUILDER TOUCH THIS KEY, in this state, with expert rows on or off?
  const reach = (k, S, expert) => {
    const rows = PANELROWS.get(k) || [];
    if (!rows.length || isHiddenRow(k)) return false;
    if (isExpertRow(k) && !expert) return false;
    const part = ownerOf(k);
    let partOk = true;
    if (part && part.when) { try { partOk = !!part.when(S); } catch (e) {} }
    // a part that is gone shows exactly one row: the switch that brings it back
    if (!partOk && !(part && part.gate === k)) return false;
    return rows.some(r => rowShown(r, S, expert));
  };
  // every key any `when` reads — the rows' and the parts' alike
  const DISC = new Set();
  const touch = fn => {
    const t = new Set();
    const spy = new Proxy(Object.assign({}, PLANE), {
      get: (o, kk) => { if (typeof kk === 'string') t.add(kk); return o[kk]; } });
    try { fn(spy); } catch (e) {}
    return [...t];
  };
  for (const [, rows] of PANELROWS)
    for (const r of rows)
      for (const f of (r.opts && r.opts.when ? [r.opts.when] : []).concat(r.whens))
        for (const k of touch(f)) DISC.add(k);
  for (const q of P.CAGE_PARTS) if (q.when) for (const k of touch(q.when)) DISC.add(k);
  ok = check(DISC.size > 20, 'too few discriminators to be a real sweep',
             String(DISC.size)) && ok;

  // ENGUNITS E2: A SWITCH A BUTTON TURNS. The engine list is opened by "Add an engine" (_cage_parts.js unitAdd), not by a row,
  // and left by an engine tile (unitsClear): both are done here, on this plane, and only a key they really move is excused.
  // unitKind / unitCount are no switches but what a unit's panel is told of its unit (unitP): no row, never saved
  const byButton = (() => {
    const on = new Set(), A = Object.assign({}, PLANE);
    if (!P.unitAdd || !P.unitsClear || !P.unitP) return on;
    // ...and only while the panel has the button (REDS, 20 Dec; P.editorSrc: the selftest's planted panel without it)
    const ed = P.editorSrc != null ? P.editorSrc : require('fs').readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'editor.js'), 'utf8');
    if (!/^\s*btn\('edUnitAdd', [^\n]*PT\.unitAdd\(P,/m.test(ed)) return on;
    const n = P.engUnitsOf(A).length;
    P.unitAdd(A, { semi: 5, R: 0.9, half: 0.5 });
    if (+A.engFree === 2 && P.engUnitsOf(A).length === n + 1) {
      const V = P.unitP(A, P.engUnitsOf(A)[n].n), B = P.unitsClear(Object.assign({}, A));
      if (!+B.engFree) on.add('engFree');
      for (const k of ['unitKind', 'unitCount']) if (V[k] != null && A[k] === undefined && !PANELROWS.has(k)) on.add(k);
    }
    return on;
  })();
  const doors = [], dead = [], BRAKE_CTL_PENDING = new Set(['brkCtl', 'brkLine']);
  for (const expert of [false, true]) {
    for (const S of DISC) {
      // G2760: a ruled (HIDDEN) row is no switch at all; and with expert rows
      // off, an EXPERT switch (the passenger run's profile, the firewall lip)
      // is reached by the expert pill, which is always on the panel — the
      // expert pass below holds it to both traps like any other switch
      if (isHiddenRow(S) || (!expert && isExpertRow(S))) continue;
      // WS-240 option b (A0 7 Dec: "no brake control on master doing nothing"): the brake CONTROL and LINE rows wait for
      // the core (GEAR_PAGE.brakeModel(): GEN_BRAKES.sailplane.ctl) - withheld on purpose, not a dead end. They became
      // discriminators when the cockpit's hand brake / park rows (WS-494/497, 22 Dec) read GEAR_GEN.brakeModel(P), which
      // reads both keys. Only while the gear page withholds them: once the core lands, both traps hold them again
      if (BRAKE_CTL_PENDING.has(S) && W.GEAR_PAGE && W.GEAR_PAGE.brakeModel && !W.GEAR_PAGE.brakeModel()) continue;
      if (reach(S, PLANE, expert)) {
        for (let v = 0; v <= 3; v++) {
          const St = Object.assign({}, PLANE); St[S] = v;
          if (!reach(S, St, expert)) { doors.push(S + '=' + v); break; }
        }
      } else {
        // TRAP B: can anything a builder CAN reach bring it back?
        let rescued = false;
        for (const J of DISC) {
          if (J === S || rescued || !reach(J, PLANE, expert)) continue;
          for (let v = 0; v <= 3 && !rescued; v++) {
            const St = Object.assign({}, PLANE); St[J] = v;
            if (reach(S, St, expert)) rescued = true;
          }
        }
        if (!rescued && !byButton.has(S)) dead.push(S);
      }
    }
  }
  ok = check(doors.length === 0,
    'a switch you can flip and then cannot reach again — the fin trap, in ' +
    'whatever row it has moved to', [...new Set(doors)].join(' ')) && ok;
  ok = check(dead.length === 0,
    'a switch out of reach from the default aeroplane that nothing reachable ' +
    'brings back — the feature cannot be turned on at all',
    [...new Set(dead)].join(' ')) && ok;
  return ok;
}
checkNoDeadEnds(PARTS);

// ---------------------------------------------------------------------------
// 7 THE WALK — what the inspector shows for the root is what the table holds
// ---------------------------------------------------------------------------
{
  const all = PARTS.cagePartsUnder('craft');
  const reachable = new Set(all.map(p => p.key));
  const missing = PARTS.CAGE_PARTS
    .filter(p => !p.root && !reachable.has(p.key)).map(p => p.key);
  check(missing.length === 0,
    'parts unreachable from the root (they would never appear in the tree)',
    missing.join(' '));
  const rootKeys = new Set();
  for (const p of all) for (const k of PARTS.cagePartParams(p)) rootKeys.add(k);
  check(rootKeys.size === new Set([...RENDERED_SET]).size,
    'selecting the root does not show every row the editor renders',
    `${rootKeys.size} vs ${RENDERED_SET.size}`);
}

// ---------------------------------------------------------------------------
// 8 A PART THAT IS NOT A SET OF SLIDERS (2026-09-05)
// ---------------------------------------------------------------------------
// `panel` names a global whose `panel()` hands the inspector its whole column
// (editor.js's render). The failure it is worth gating is the quiet one: the
// global gets renamed, or the export is dropped in a refactor, and the tree
// row is still there and shows NOTHING — which is exactly the state the fuel
// panel was in for the whole of its life before this part existed, mounted in
// a column the game hides. Every other rule in this file is about parameters,
// and a `panel` part claims none, so it is checked here instead:
//   - it claims no parameter, no section and no body zone (or two rules above
//     would be silently answering about a part that has neither)
//   - the layer file that publishes the global really does export a `panel`
{
  const fs2 = require('fs');
  const files = fs2.readdirSync(__dirname)
    .filter(f => /^_(cage|gear|eng|cowl|fin|fit|strut|bay|vessel)_.*\.js$/.test(f))
    .map(f => [f, fs2.readFileSync(path.join(__dirname, f), 'utf8')]);
  for (const p of PARTS.CAGE_PARTS) {
    if (!p.panel) continue;
    check(PARTS.cagePartParams(p).length === 0,
      'a `panel` part also claims parameters — the column would show both',
      p.key);
    // G2677 (BELLY-POD-2): ...EXCEPT THE PAINT OF ITS OWN MESH. The belly pod is a panel part (its rows write the game's
    // spec, not the cage's) that its own layer DRAWS: its section is worn through the livery like any other, so the
    // finish column and the click find it. A panel part may claim a section only when that section's AERO_SEC row
    // names the part's own layer - never the cage's sections, never a zone.
    const ownSecs = (p.sections || []).every(sn => { const row = AS && AS.AERO_SEC && AS.AERO_SEC[sn]; return !!(row && p.layer && row.layer === p.layer && p.layer !== 'cage'); });
    check(ownSecs && !p.zone,
      'a `panel` part claims a mesh section (not its own layer\'s) or a body zone', p.key);
    let where = null;
    for (const [f, src] of files) {
      const i = src.indexOf('window.' + p.panel + ' = {');
      if (i < 0) continue;
      const end = src.indexOf('};', i);
      if (/(^|[\s,{])panel\s*:/.test(src.slice(i, end < 0 ? src.length : end)))
        where = f;
    }
    check(!!where,
      'a `panel` part names a global that exports no panel() — the tree row ' +
      'would be there and the column empty', p.key + ' -> window.' + p.panel);
  }
}

// ---------------------------------------------------------------------------
// 6. WHAT THE NAKED VIEW KEEPS, AND WHAT OUTLIVES THE SCREEN (G187)
// ---------------------------------------------------------------------------
// skinOn 0 culls the DISPLAYED mesh by _cage_ui.js's INTSTRUCT set (the
// x-ray reads the same set): a name outside it vanishes with the covering.
// The taper panels are the rod truss's own cladding, switched on by their
// own row, and the user's rod ultralight lost them at skinOn 0 — so the set
// is asserted here, by name, the way the section table is. And the colour
// picker: it mounts under #edWrap (hidden with the editor) and app.js tells
// it to hide on the flight switch — the strip it replaced hung off <body>
// and was found standing over the runway.
{
  const fs2 = require('fs');
  const ui = fs2.readFileSync(path.join(__dirname, '_cage_ui.js'), 'utf8');
  const m = ui.match(/const INTSTRUCT = new Set\(\[([\s\S]*?)\]\);/);
  const names = m ? [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]) : [];
  check(names.includes('taperPanel') && names.includes('boomTube'),
    'the naked view (skinOn 0) keeps the rod AND its truss cladding',
    'INTSTRUCT = ' + names.join(' '));
  check(/getElementById\('edWrap'\) \|\| document\.body/.test(ui) &&
        /hide: pkHide/.test(ui),
    'the colour picker mounts under #edWrap and exports hide()');
  const app = fs2.readFileSync(
    path.join(__dirname, '..', 'src', 'viewer', 'app.js'), 'utf8');
  check(/function setMode\(ws\) \{[\s\S]{0,900}CAGE_RECENT\.hide\(\)/.test(app),
    'the flight switch (setMode) hides the colour picker');
  // G189: the v7 -> v8 migrator (a rod's taper carved out of boomLen) needs
  // two cage defaults the core cannot read; they are pinned there and must
  // be the cage's own
  const MD = global.GEN_MIGRATE_CAGE_DEFAULTS, CD = G.cageDefaults();
  check(!!MD && Math.abs(MD.boomLen - CD.boomLen) < 1e-9 &&
        Math.abs(MD.taperLen - CD.taperLen) < 1e-9,
    'GEN_MIGRATE_CAGE_DEFAULTS is the cage’s own boomLen / taperLen',
    JSON.stringify(MD) + ' vs ' + CD.boomLen + ' / ' + CD.taperLen);
  // G190 -> LIVERY-5 (4 Nov): THE IMAGE PAGES ARE GONE (the user: "everything procedural and nothing rasterized"). The
  // envelope writes no `images`, unwrap drops an old save's, and neither the editor nor aeroskin has an image door
  const gar = fs2.readFileSync(
    path.join(__dirname, '..', 'src', 'viewer', 'garage.js'), 'utf8');
  const sk = fs2.readFileSync(
    path.join(__dirname, '..', 'src', 'viewer', 'aeroskin.js'), 'utf8');
  check(!/imagesNow/.test(gar) && /images: null \};/.test(gar),
    'the save envelope carries no image pages, and unwrap drops an old one\'s');
  check(!/decalImages/.test(ui) && !/function aeroDecalImage/.test(sk),
    'the editor and aeroskin have no image page doors');
}

// ---------------------------------------------------------------------------
// NEGATIVE VERIFICATION
// ---------------------------------------------------------------------------
if (process.argv.includes('--selftest')) {
  const clone = () => {
    const c = JSON.parse(JSON.stringify(
      PARTS.CAGE_PARTS.map(p => Object.assign({}, p, { when: undefined }))));
    // JSON drops the functions; put the real ones back
    c.forEach((p, i) => {
      if (PARTS.CAGE_PARTS[i].when) p.when = PARTS.CAGE_PARTS[i].when;
      if (PARTS.CAGE_PARTS[i].count) p.count = PARTS.CAGE_PARTS[i].count;
    });
    const byKey = {};
    for (const p of c) byKey[p.key] = p;
    return { CAGE_PARTS: c, partByKey: byKey,
             cagePartParams: PARTS.cagePartParams,
             cagePartsUnder: PARTS.cagePartsUnder };
  };
  const cases = [
    ['orphan row', fn => { const P = clone();
      P.partByKey.nose.groups[0][1] =
        P.partByKey.nose.groups[0][1].filter(k => k !== 'noseLen');
      return fn(P, checkParams); }],
    ['duplicate claim', fn => { const P = clone();
      P.partByKey.cabin.groups[0][1].push('noseLen');
      return fn(P, checkParams); }],
    ['phantom row', fn => { const P = clone();
      P.partByKey.nose.groups[0][1].push('noSuchParam');
      return fn(P, checkParams); }],
    ['unowned section', fn => { const P = clone();
      P.partByKey.windscreen.sections = [];
      return fn(P, checkSections); }],
    ['section claimed twice', fn => { const P = clone();
      P.partByKey.cabin.sections = ['windshield'];
      return fn(P, checkSections); }],
    ['placement off the part', fn => { const P = clone();
      P.partByKey.nose.place.len = 'boomLen';
      return fn(P, checkPlacement); }],
    ['placement with no anchor', fn => { const P = clone();
      delete P.partByKey.nose.place.at;
      return fn(P, checkPlacement); }],
    ['dangling parent', fn => { const P = clone();
      P.partByKey.nose.parent = 'nowhere';
      return fn(P, checkShape); }],
    ['a `when` that never discriminates', fn => { const P = clone();
      P.partByKey.taper.when = Q => +Q.taperOn >= 0;
      return fn(P, checkExistence); }],
    // REACHABLE, broken three ways. This is the 2026-09-03 bug's own rule and
    // the one most likely to be quietly re-introduced — a new layer arrives
    // with an `xxOn` row filed under the part it switches, and nothing but
    // this notices that the row goes down with the ship.
    ['a self-gated part with no way back', fn => { const P = clone();
      delete P.partByKey.fin.gate;
      return fn(P, checkReachable); }],
    ['a `gate` that is not the switch', fn => { const P = clone();
      P.partByKey.fin.gate = 'finCutGap';
      return fn(P, checkReachable); }],
    ['a switch parked on a part it hides', fn => { const P = clone();
      P.partByKey.design.groups[3][1] =
        P.partByKey.design.groups[3][1].filter(k => k !== 'wingOn');
      P.partByKey.struts.groups[0][1].push('wingOn');
      return fn(P, checkReachable); }],
    // THE WHOLE PANEL, both traps. Taking the gates away is the editor exactly
    // as it was on 2026-09-03: seven switches you could flip and never reach
    // again, and one (`taperOn`) that could not be reached in the first place.
    ['the panel with every part gate removed', fn => { const P = clone();
      for (const p of P.CAGE_PARTS) delete p.gate;
      return fn(P, checkNoDeadEnds); }],
    // G108 WIDENED THE ASSEMBLY RULE from "must have children" to "must have
    // children OR rows of its own", because `Design & construction` is a
    // top-level row that heads nothing. A widened rule needs its own probe or
    // the widening is indistinguishable from deleting it: an assembly with
    // NEITHER still has to go red.
    ['an assembly heading nothing, with no rows either', fn => { const P = clone();
      P.partByKey.design.groups = [];
      return fn(P, checkShape); }],
    // THE ZONES (the covering divides by station). Each rule broken in turn,
    // for the reason the header gives: a zone check that cannot go red is a
    // fuselage that quietly selects itself whatever you click on it.
    ['a body zone no part claims', fn => { const P = clone();
      delete P.partByKey.tailcone.zone;
      return fn(P, checkZones); }],
    ['a body zone claimed by two parts', fn => { const P = clone();
      P.partByKey.boom.zone = 'tail';
      return fn(P, checkZones); }],
    ['a part claiming a zone no build produces', fn => { const P = clone();
      P.partByKey.nose.zone = 'nowhere';
      return fn(P, checkZones); }],
    ['a zoned section owned by one of the bays it divides into',
     fn => { const P = clone();
      P.partByKey.fuselage.sections = [];
      P.partByKey.nose.sections = ['pillarFront', 'body'];
      return fn(P, checkZones); }],
    ['the pick dividing a section whose material already names a part',
     fn => { const P = clone();
      P.partByKey.fuselage.sections =
        P.partByKey.fuselage.sections.filter(x => x !== 'body');
      P.partByKey.joints.sections = P.partByKey.joints.sections.concat('body');
      return fn(P, checkZones); }],
    ['the "Add engine" button gone from the panel',
     fn => fn(Object.assign({}, PARTS, { editorSrc: require('fs').readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'editor.js'), 'utf8')
       .replace(/^\s*btn\('edUnitAdd'.*$/m, '') }), checkNoDeadEnds)],
  ];
  let bad = 0;
  for (const [name, run] of cases) {
    const before = fail.length;
    const ok = run((P, f) => f(P));
    const caught = fail.length > before || ok === false;
    // the broken copy's complaints are not the real table's
    fail.length = before;
    console.log(`  selftest ${caught ? 'caught  ' : 'MISSED  '}${name}`);
    if (!caught) bad++;
  }
  check(bad === 0, `${bad} rule(s) cannot be broken — those checks are inert`);
}

// G268.1: THE TWIN-BOOM LOFT IS CLOSED AND FACES OUT, every cap x cap x section
// x collar. It was closed and inside out — normals into the tube — so the
// silhouette highlight's shell grew INWARD and no outline ever showed on a
// boom, and the paint was lit on the back of every face (the user, three
// times: "I still can't select the booms, no outline appears ... they still
// have a different color"). Closure alone cannot see a global flip.
{
  const BG = require(path.join(__dirname, '_boom_gen.js'));
  let bad = [], n = 0;
  for (const nc of BG.BOOM_CAPS) for (const tc of BG.BOOM_CAPS)
    for (const sq of [0, 1]) for (const col of [0, 0.5]) {
      const m = BG.boomMesh({ len: 3.98, wF: 0.16, hF: 0.24, wA: 0.112, hA: 0.168, square: sq,
        collar: col, nose: { len: 0.3, k: 0.7, cap: nc }, tail: { len: 0.4, k: 0.7, cap: tc } });
      n++;
      if (!BG.boomClosed(m)) bad.push('open ' + nc + '/' + tc + '/' + sq + '/' + col);
      else if (!BG.boomOutward(m)) bad.push('inward ' + nc + '/' + tc + '/' + sq + '/' + col);
    }
  check(bad.length === 0, 'the twin-boom loft is a closed, OUTWARD manifold (' + n + ' combos)',
    bad.slice(0, 4).join(', '));
}

// TAPER-DIAG (the user 23 Nov, the Chinook's dark trapezoid low aft): THE TAPER SHELL SHOWS ITS OUTSIDE TO THE EYE. Its
// panels' corners are lifted along mean normals, so a panel is not flat; drawn as triangles, the outer and the inner
// skin must split on the SAME diagonal, or over half of each warped panel the inner skin stands outside the outer and
// its back face (the cabin darkening) is what the eye meets. Rays from 20 cm outside, straight in along each skin
// triangle's normal: the first taperPanel triangle met must face the ray. Selftest: the inner skin pushed outside.
{
  const sub = (a, b) => a.map((x, k) => x - b[k]), cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], un = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };
  const trisOf = (M, V) => { const out = []; V = V || M.V;
    for (const f of M.F) if (f.m === 'taperPanel') for (let i = 1; i + 1 < f.v.length; i++) {
      const t = [V[f.v[0]], V[f.v[i]], V[f.v[i + 1]]];
      const nn = cr(sub(t[1], t[0]), sub(t[2], t[0])); if (Math.hypot(...nn) > 1e-9) out.push({ t, n: un(nn), a: Math.hypot(...nn) / 2, f, i }); }
    return out; };
  // the selftest's sabotage, the very failure: the inner skin (the big triangles facing the shell's middle) pushed 1.5 cm
  // OUTWARD, so it stands outside the outer skin
  const innerOut = M => { const tris = trisOf(M), c = [0, 1, 2].map(k => tris.reduce((s, q) => s + q.t[0][k], 0) / tris.length);
    const inner = new Set(), outer = new Set();
    for (const q of tris) { if (q.a <= 2e-3) continue; const tc = [0, 1, 2].map(k => (q.t[0][k] + q.t[1][k] + q.t[2][k]) / 3), w = un(sub(c, tc)), d = dt(q.n, w);
      const ids = [q.f.v[0], q.f.v[q.i], q.f.v[q.i + 1]]; if (d > 0.5) ids.forEach(x => inner.add(x)); else if (d < -0.5) ids.forEach(x => outer.add(x)); }
    const V = M.V.slice(); for (const x of inner) if (!outer.has(x)) { const w = un(sub(V[x], c)); V[x] = V[x].map((y, k) => y + w[k] * 0.015); }
    return trisOf(M, V); };
  const hit = (o, d, t) => { const e1 = sub(t[1], t[0]), e2 = sub(t[2], t[0]), p = cr(d, e2), det = dt(e1, p); if (Math.abs(det) < 1e-12) return -1;
    const s = sub(o, t[0]), u = dt(s, p) / det; if (u < 0 || u > 1) return -1; const q = cr(s, e1), v = dt(d, q) / det;
    if (v < 0 || u + v > 1) return -1; return dt(e2, q) / det; };
  const eyeTest = tris => { let n = 0, bad = 0;
    for (const T0 of tris.filter(x => x.a > 2e-3)) for (const [a, b] of [[0.2, 0.2], [0.6, 0.2], [0.2, 0.6], [0.33, 0.33], [0.45, 0.45], [0.1, 0.8], [0.8, 0.1]]) {
      const P = [0, 1, 2].map(k => T0.t[0][k] + a * (T0.t[1][k] - T0.t[0][k]) + b * (T0.t[2][k] - T0.t[0][k]));
      const o = P.map((x, k) => x + T0.n[k] * 0.2), d = T0.n.map(x => -x);
      let best = null; for (const U of tris) { const s = hit(o, d, U.t); if (s > 1e-6 && (!best || s < best.s)) best = { s, U }; }
      if (!best) continue; n++; if (dt(best.U.n, d) > 0) bad++; }
    return { n, bad }; };
  const fs3 = require('fs'), chin = path.join(__dirname, '..', 'builds', 'chinook_2026-09-21_corrected.json');
  const cases = [['rod + taper panels', Object.assign({}, PAGE_BASE, { boomStyle: 1, taperOn: 1, taperPanels: 1 })]];
  if (fs3.existsSync(chin)) cases.push(['the Chinook', Object.assign({}, PAGE_BASE, JSON.parse(fs3.readFileSync(chin, 'utf8')).spec.cage)]);
  for (const [name, P] of cases) {
    const M = G.cageSheet(P, { step: 'crease', level: 2 }).sheet, tris = trisOf(M), r = eyeTest(tris);
    check(tris.length > 0 && r.n > 20 && r.bad === 0, 'the taper shell shows its OUTSIDE to the eye: ' + name,
      tris.length + ' triangles, ' + r.n + ' rays, ' + r.bad + ' met a back face first');
    const s = eyeTest(innerOut(M));
    console.log('  selftest ' + (s.bad > 0 ? 'caught  ' : 'MISSED  ') + 'taper eye test, the inner skin pushed outside the outer (' + name + ')');
    check(s.bad > 0, 'the taper eye test is not inert (' + name + ')');
  }
  // WS-103 (EDITOR-WINS 6, the user 29 Nov): the rod truss's cabin-side top height. Following (absent or null) is the
  // bulkhead's own ceiling corners, bit for bit; a set height brings the truss's top down the wall with ONE cross tube
  // joining its two nodes at that height, and the cover shell over it still shows its outside to the eye
  if (fs3.existsSync(chin)) {
    const P0 = Object.assign({}, PAGE_BASE, JSON.parse(fs3.readFileSync(chin, 'utf8')).spec.cage);
    delete P0.taperRootTopY; delete P0.taperRootBotY;
    const sig = r => JSON.stringify([r.sheet.V, r.sheet.F.map(f => [f.v, f.m])]);
    const b0 = G.cageSheet(P0, { step: 'crease', level: 2 }), r0 = b0.mesh && b0.mesh.taperRoot;
    const bN = G.cageSheet(Object.assign({}, P0, { taperRootTopY: null, taperRootBotY: null }), { step: 'crease', level: 2 });
    const okF = check(!!r0 && sig(bN) === sig(b0), 'WS-103: a following truss top / bottom is the bulkhead\'s corners, bit for bit',
      r0 ? 'derived top ' + r0.topY.toFixed(3) : 'no taperRoot published');
    console.log('  WS-103 ' + (okF ? 'ok   ' : 'FAIL ') + 'follow = the corners, bit for bit (the Chinook, derived top ' + (r0 ? r0.topY.toFixed(3) : '-') + ')');
    if (r0) {
      const yT = r0.topY - 0.25;
      const b1 = G.cageSheet(Object.assign({}, P0, { taperRootTopY: yT }), { step: 'crease', level: 2 });
      const m0 = b0.mesh.members || [], m1 = b1.mesh.members || [];
      const cross = m1.filter(q => q.a && q.b && Math.abs(q.a[1] - yT) < 0.01 && Math.abs(q.b[1] - yT) < 0.01 && q.a[0] * q.b[0] < 0);
      const okX = check(m1.length === m0.length + 1 && cross.length === 1,
        'WS-103: a set truss top (' + yT.toFixed(3) + ') adds one cross tube on the bulkhead at that height',
        m0.length + ' -> ' + m1.length + ' members, ' + cross.length + ' across at the height');
      console.log('  WS-103 ' + (okX ? 'ok   ' : 'FAIL ') + 'top set to ' + yT.toFixed(3) + ': ' + m0.length + ' -> ' + m1.length + ' members, ' + cross.length + ' across at that height');
      const r = eyeTest(trisOf(b1.sheet));
      const okE = check(r.n > 20 && r.bad === 0, 'WS-103: the cover shell over a lowered truss top still shows its outside',
        r.n + ' rays, ' + r.bad + ' met a back face first');
      console.log('  WS-103 ' + (okE ? 'ok   ' : 'FAIL ') + 'the lowered cover faces out: ' + r.n + ' rays, ' + r.bad + ' met a back face');
    }
  }
}

// ---------------------------------------------------------------------------
const nParts = PARTS.CAGE_PARTS.filter(p => !p.root && p.parent !== null).length;
const nAsm = PARTS.CAGE_PARTS.filter(p => p.parent === null && !p.root).length;
console.log(`  ${nAsm} assemblies, ${nParts} parts, ${RENDERED_SET.size} rows, ` +
            `${EMITTED.size} sections over ${SHAPES.length} shapes`);
for (const sec of PARTS.CAGE_ZONED)
  console.log('  ' + sec + ' by zone: ' +
    [...ZC.perSec].filter(([k]) => k.slice(0, sec.length + 1) === sec + '/')
      .map(([k, n]) => k.slice(sec.length + 1) + ' ' + n).join(', '));
if (fail.length) {
  for (const f of fail) console.log('  FAIL ' + f);
  console.log('GATE PARTS: FAIL');
  process.exit(1);
}
console.log('GATE PARTS: PASS');
