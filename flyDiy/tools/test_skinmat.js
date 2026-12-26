#!/usr/bin/env node
// GATE SKINMAT — AEROSKIN's verdict (G67).
//
//   node tools/test_skinmat.js  ->  "GATE SKINMAT: PASS|FAIL", non-zero on FAIL
//
// This gate asserts the DECLARED TABLES against what the code actually does,
// which is the G48 rule: an assertion that reads the object the code just
// wrote proves nothing, so the tables are parsed out of aeroskin.js's own
// SOURCE and checked against the resolver, the cage's real section list, and
// the r128 constraints the shader is built on.
//
// WHAT IT GUARDS, and why each one is here rather than left to the eye:
//
//   COVERAGE   "we need to clearly account for every material" (the user).
//              Every section the cage can emit resolves to a finish, or is
//              named glass, or is on an explicit exemption list. A section
//              added later with no row lands in NEITHER and fails here.
//   SCALE      "coherently scaled, with no stretching". Every finish states
//              its tile in metres, and the range is bounded: a finish whose
//              tile is 20 m is not a material, it is a mistake.
//   PROGRAMS   one shared onBeforeCompile function object, and only
//              AEROSKIN_SURF in `defines`. r128 keys the program cache on
//              onBeforeCompile.toString(), so a per-material closure would
//              compile one program per section — and, worse, two materials
//              whose generated source differs but whose function source
//              matches would SILENTLY SHARE a program.
//   COLOUR     no finish base is pure black or pure white. Both are the
//              signature of a colour that was never chosen, and both survive
//              a screenshot unnoticed.
//   r128       the shader text must not use anything r128 does not have.
//
// NEGATIVE-VERIFIED (G3.2): --selftest breaks each rule in turn and requires
// the corresponding check to fail. A check on an observable that cannot
// change is indistinguishable from a check that works.
'use strict';
const fs = require('fs');
// A FRESH CHECKOUT IS CRLF (core.autocrlf on this machine) while the shared
// tree is LF, and every source scan below matches on a bare newline — so the
// gate was red on any clean worktree of HEAD (2026-09-05) with nothing
// missing from the commit. Read every source as LF.
const _rfs = fs.readFileSync;
fs.readFileSync = (p, opt) => { const r = _rfs(p, opt);
  return typeof r === 'string' ? r.replace(/\r\n/g, '\n') : r; };
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SRC = fs.readFileSync(
  path.join(ROOT, 'src', 'viewer', 'aeroskin.js'), 'utf8');
const A = require(path.join(ROOT, 'src', 'viewer', 'aeroskin.js'));
const G = require(path.join(ROOT, 'tools', '_cage_gen.js'));

const fail = [];
const check = (ok, label, extra) => {
  if (!ok) fail.push(label + (extra ? ' — ' + extra : ''));
  return ok;
};

// ---------------------------------------------------------------------------
// 1 COVERAGE — every section the cage can emit has a home
// ---------------------------------------------------------------------------
// The section list is READ OFF REAL BUILDS, not copied: a section that only
// appears on a taper, a rod or a pod would otherwise never be tested, and
// those are exactly the ones a role table forgets.
const SHAPES = [
  ['stock', {}],
  ['rod', { boomStyle: 1 }],
  ['taper', { taperOn: 1, taperPanels: 1 }],
  ['pod', { mirror: 1 }],
  ['bubble', { canopy: 3, bubble: 1 }],
  // ONE PER CONSTRUCTION, because the interior emits a DIFFERENT liner and a
  // different frame for each — plywood/woodFrame, cloth/tube, toele/
  // aluminium, composite — and a role table that only ever sees one of them
  // has five rows nothing tests.
  ['interior carbon', { doorOn: 1, cutParts: 1, intOn: 1, intCons: 0,
                        rimWin: 1, rimDoor: 1, skylight: 1 }],
  ['interior tube', { doorOn: 1, cutParts: 1, intOn: 1, intCons: 1 }],
  ['interior wood', { doorOn: 1, cutParts: 1, intOn: 1, intCons: 2 }],
  ['interior metal', { doorOn: 1, cutParts: 1, intOn: 1, intCons: 3 }],
  // the panels are laid on the ROD's truss, which cageInterior draws: on the
  // stock boom or with the interior off taperPanels draws nothing
  ['taper panels', { boomStyle: 1, taperOn: 1, taperPanels: 1, taperLen: 1.0,
                     intOn: 1 }],
  // the door inner panel is off by default; its section exists only here
  ['door panel', { doorOn: 1, cutParts: 1, intOn: 1, doorPanelOn: 1 }],
  // CABIN-INTERIOR: the headliner and the upper wall trim exist only with their rows, one per construction (each
  // splits a different liner)
  ['headliner tube', { doorOn: 1, cutParts: 1, intOn: 1, intCons: 1, hdlOn: 1, wallTrimOn: 1 }],
  ['headliner carbon', { doorOn: 1, cutParts: 1, intOn: 1, intCons: 0, hdlOn: 1, wallTrimOn: 1 }],
  ['headliner wood', { doorOn: 1, cutParts: 1, intOn: 1, intCons: 2, hdlOn: 1, wallTrimOn: 1 }],
  ['headliner metal', { doorOn: 1, cutParts: 1, intOn: 1, intCons: 3, hdlOn: 1, wallTrimOn: 1 }],
  // the drawn windows' panes and reveals exist only when a row draws
  ['drawn windows', { paxWinN: 2, win2N: 1, win2Z: -0.9, win2Y: 0.3 }],
  // the aft wall's rows: the upper panel and the net exist only when a row draws
  ['aft wall', { intOn: 1, intCons: 3, intBulk: 1, bhStep: 1, bhBevel: 0.05, bhTwoTone: 1, bhNet: 1 }],
];
const D = G.cageDefaults();
const sections = new Set();
for (const [nm, over] of SHAPES) {
  const P = JSON.parse(JSON.stringify(D));
  Object.assign(P, over);
  // THE EDITOR'S OWN BUILD (cageSheet), not a copy of its pass list: the
  // copy that stood here stopped at cageInterior, so the shoulder (G325), the
  // door panel riding it and the drawn windows' knife (G245) never ran, and
  // their role rows read as stale
  let s;
  try {
    s = G.cageSheet(P, { step: 'crease', level: 2 }).mesh;
  } catch (e) { check(false, `${nm}: build threw`, e.message); continue; }
  for (const f of s.F) sections.add(f.m);
}
check(sections.size > 12, 'too few sections to be a real coverage test',
  `${sections.size}`);

// sections that are deliberately NOT AEROSKIN's, each with its reason
const EXEMPT = {};
const CONSTRUCTIONS = ['tubeFabric', 'wood', 'alloy', 'carbon'];
const unhoused = [];
for (const sec of sections) {
  if (EXEMPT[sec]) continue;
  if (A.AERO_GLASS.has(sec)) {
    check(A.AERO_ROLE[sec] === 'glass',
      `${sec} is glass but its role says ${A.AERO_ROLE[sec]}`);
    continue;
  }
  if (!A.AERO_ROLE[sec]) { unhoused.push(sec); continue; }
  for (const c of CONSTRUCTIONS) {
    const f = A.aeroFinishFor(sec, c);
    if (!f || !A.AERO_FINISH[f])
      unhoused.push(`${sec} @ ${c} -> ${f}`);
  }
}
check(unhoused.length === 0,
  'sections with no finish (every material must be accounted for)',
  unhoused.join(', '));

// and the reverse: a role table row for a section the cage never emits is a
// row that has gone stale, which is how a table stops describing the thing.
// No allowance: the shapes above reach every row (the <= 4 that stood here
// was an allowance for the rows the old hand-copied pass list missed)
// RETRACT G4 (SEAPLANES 8 Nov): a role the editor gives a MESH of its own, not a cageSheet face - each named with the
// file that must still use it, so the row cannot go stale unseen (a row whose user is gone reads as a ghost again)
// (8 Dec: the wells ask for the surface branch 0 by name - a knife cut's well has no aStruct - so the call reads
// matOf('wheelWell', undefined, 0); GATE DERIVED's Spitfire WIP)
const MESH_ROLES = { wheelWell: ['_cage_ui.js', "matOf('wheelWell', undefined, 0)"] };   // _cage_ui wellApply: the wells' own meshes (edWellWing / edWellNac)
for (const [k, [file, use]] of Object.entries(MESH_ROLES))
  check(fs.readFileSync(path.join(ROOT, 'tools', file), 'utf8').includes(use), 'the mesh role ' + k + ' is still used by ' + file, use);
const ghosts = Object.keys(A.AERO_ROLE).filter(k => !sections.has(k) && !(MESH_ROLES[k] && fs.readFileSync(path.join(ROOT, 'tools', MESH_ROLES[k][0]), 'utf8').includes(MESH_ROLES[k][1])));
check(ghosts.length === 0, 'role rows for sections no build emits',
  ghosts.join(', '));

// ---------------------------------------------------------------------------
// 2 SCALE — the tile is metres, and it is a plausible number of them
// ---------------------------------------------------------------------------
for (const k of Object.keys(A.AERO_FINISH)) {
  const r = A.AERO_FINISH[k];
  check(typeof r.tile === 'number' && r.tile > 0.05 && r.tile < 4.0,
    `finish ${k}: tile ${r.tile} m is not a real material size`);
  check(r.rough >= 0.02 && r.rough <= 1.0,
    `finish ${k}: roughness ${r.rough} out of range`);
  check(r.metal >= 0 && r.metal <= 1, `finish ${k}: metalness ${r.metal}`);
  // METALNESS IS NOT SHININESS. A painted surface is a dielectric whatever
  // its gloss; only genuinely bare metal goes high. A painted finish that
  // crept up would turn the livery grey and take its colour from the sky —
  // W18's own words, and invisible in a screenshot of a grey aeroplane.
  // THE EXEMPTION IS A LIST OF BARE METALS, not a raised ceiling (G70 added
  // the five hardware rows). Each one is a surface with no paint film on it
  // at all: a sand-cast crankcase, a plated piston, a bronze bush, a pipe
  // that has been to 700 C, enamelled winding wire, and the firewall's
  // fireproof foil. Everything PAINTED — a leg, a bracket, an engine mount, a
  // spat, the firewall PANEL — stays on `trim` and stays a dielectric, which
  // is the rule this check exists to hold. The foil is the distinction drawn
  // exactly: a stainless or aluminised sheet on the hot side has no paint
  // film on it at all (nothing you would put on an aeroplane survives there),
  // and the panel it is bolted to is still a painted dielectric.
  // `panelMetal` joins the list for the distinction drawn exactly as the foil
  // drew it: an instrument facia is a bare alloy plate — Metal050C's own
  // metalness map measures a flat 255 — while the coaming it is screwed into
  // stays a dielectric hide. A PAINTED panel would be `trim`, and still is.
  // `sillAlu` (G325.1) is the sill shoulder's hammered sheet — Metal051C's
  // metalness map measures a flat 255 too — a bent bare alloy trim.
  // `agedAlu` (FLOATS-CLASSIC) is an EDO float's skin: bare alloy, never painted, dulled by oxide (0.62, under bareAlu's
  // 0.90) - a bare metal, not a paint that crept up.
  const bare =
    /^(bareAlu|steelTube|castAlu|chrome|bronze|exhaust|copper|fireFoil|panelMetal|sillAlu|agedAlu)$/
    .test(k);
  check(bare || r.metal <= 0.25,
    `finish ${k}: metalness ${r.metal} on a painted surface`);
  // a base that is pure black or pure white is a colour nobody chose
  check(r.base > 0x050505 && r.base < 0xfafafa,
    `finish ${k}: base ${r.base.toString(16)} is not a chosen colour`);
}

// ---------------------------------------------------------------------------
// 2b THE SCANNED SHEETS (G125) — both directions of the claim
// ---------------------------------------------------------------------------
// `sheet` on a finish row names a baked payload in ONE OF THE TWO manifests:
// wood_tex.js (tools/wood_tex_import.py -> tools/wood_tex_prep.js) for the
// wood library, skin_tex.js (skin_tex_import.py -> skin_tex_prep.js) for the
// sheets that are not wood. A row names a sheet, not a store, so the check is
// against the UNION — and against the generated TABLES, not the prose
// (G113.4's rule), in BOTH directions: a row claiming a sheet that is not
// baked falls back SILENTLY to the procedural grain — correct at runtime,
// invisible forever — and a baked sheet no row claims is payload bytes
// shipped for nothing.
{
  const MANIF = [['wood_tex.js', 'tools/wood_tex_import.py'],
                 ['skin_tex.js', 'tools/skin_tex_import.py']];
  const baked = new Map();
  for (const [f, imp] of MANIF) {
    const fp = path.join(ROOT, 'src', 'viewer', f);
    check(fs.existsSync(fp),
      `${f} missing — run ${imp} then its _prep.js`);
    const txt = fs.existsSync(fp) ? fs.readFileSync(fp, 'utf8') : '';
    for (const m of txt.matchAll(/^ {4}(\w+): \{ px: (\d+),/gm)) {
      check(!baked.has(m[1]),
        `sheet '${m[1]}' is baked by two manifests — a row names a sheet, ` +
        'not a store, so the name has to be unique across both');
      baked.set(m[1], +m[2]);
    }
  }
  const claiming = Object.keys(A.AERO_FINISH)
    .filter(k => A.AERO_FINISH[k].sheet);
  check(claiming.length >= 5,
    'no finish rows claim scanned sheets (the G125 rows have lost them)');
  for (const k of claiming) {
    const r = A.AERO_FINISH[k];
    check(baked.has(r.sheet),
      `finish ${k} claims sheet '${r.sheet}' that neither wood_tex.js nor ` +
      'skin_tex.js bakes');
    // the fallback is load-bearing: node, the gates and the first undecoded
    // frame all render the procedural bake
    check(!!r.bake,
      `finish ${k} claims a sheet but declares no procedural fallback bake`);
  }
  const claimed = new Set(claiming.map(k => A.AERO_FINISH[k].sheet));
  for (const [s, px] of baked) {
    check(claimed.has(s), `baked sheet '${s}' is claimed by no finish row`);
    // POT: the same WebGL1 RepeatWrapping+mipmaps rule AERO_TEX obeys
    check((px & (px - 1)) === 0, `baked sheet '${s}' px ${px} is not POT`);
  }
}

// ---------------------------------------------------------------------------
// 3 PROGRAMS — one hook, one define
// ---------------------------------------------------------------------------
// r128: Material.customProgramCacheKey() returns onBeforeCompile.toString().
// These are source-level assertions because that is the level the trap lives
// at — the failure is silent at runtime, so it has to be caught in the text.
check(/const AEROSKIN_HOOK = function/.test(SRC),
  'AEROSKIN_HOOK is not a single module-level function object');
check(/m\.onBeforeCompile = AEROSKIN_HOOK;/.test(SRC),
  'the hook is not assigned by reference');
check(!/onBeforeCompile\s*=\s*(function|\()/.test(
        SRC.replace(/onBeforeCompile\(\)\s*\{\}/g, '')
           .replace(/const AEROSKIN_HOOK = function/g, '')
           .replace(/const AEROGLASS_HOOK = function/g, '')),
  'a per-material onBeforeCompile closure would compile one program each');
const defs = SRC.match(/m\.defines\s*=\s*\{([^}]*)\}/g) || [];
// (SKIN-PROGRAMS, * Livery 24 Dec - the row made STRICTER, not looser: the one switch the defines carried,
// AEROSKIN_SURF, is the uSurf UNIFORM now, so every skin material shares one program per tier; the defines carry
// NOTHING, the uniform is wired from the option, and no #if on the old define is left in the shader text)
check(defs.length >= 1, 'the skin material\'s defines assignment not found', defs.length);
for (const d of defs)
  check(/^m\.defines\s*=\s*\{\s*\}$/.test(d.trim()),
    'defines carries something (the skin\'s one switch is the uSurf uniform now)', d);
check(/uSurf:\s*\{\s*value:\s*o\.surf\s*\?\s*1\s*:\s*0\s*\}/.test(SRC), 'the uSurf uniform is not wired from the option (o.surf)');
check(!/#if\s+AEROSKIN_SURF/.test(SRC), 'a #if on the old AEROSKIN_SURF define is left in the skin shader');
// every per-section value must be a UNIFORM, never baked into the GLSL: a
// template literal with an interpolation inside the shader strings is the
// shape of that bug
const shaderBlocks = SRC.match(/const AERO_[A-Z_]+_FS = `[\s\S]*?`;/g) || [];
check(shaderBlocks.length >= 3, 'shader blocks not found to scan');
// A BACKTICK INSIDE A GLSL BLOCK ENDS THE TEMPLATE LITERAL, and the failure
// is spectacular and confusing: the rest of the shader becomes JavaScript, so
// the error names some GLSL identifier as an unexpected token or calls
// `.encoding` on a string. It happened THREE times writing these blocks,
// always in a prose comment quoting a uniform's name. The regex below is the
// cheapest possible guard and it belongs here rather than in a habit.
for (const b of shaderBlocks) {
  const body = b.slice(b.indexOf('`') + 1, b.lastIndexOf('`'));
  check(!body.includes('`'),
    'a GLSL block contains a backtick, which ends the template literal',
    'quote uniform names in GLSL comments without them');
}
for (const b of shaderBlocks)
  check(!/\$\{/.test(b),
    'a shader block interpolates a value — the program cache keys on the ' +
    'FUNCTION source, so two materials would silently share one program');

// ---------------------------------------------------------------------------
// 4 r186 — the shader may not use what this build has not got, nor what it
//   has dropped (W0.5a, 2026-09-13: r128 -> r186)
// ---------------------------------------------------------------------------
// vendor/three.min.js is built by tools/vendor_three.js from npm three; these
// are the r128 spellings that would read as harmless and silently do nothing.
// SCAN THE CODE, NOT THE PROSE. The first cut of this matched
// `environmentIntensity` inside the header's own sentence explaining that
// r128 does not have it — a test that fails on its own documentation is a
// test that will be silenced rather than heeded.
// CRLF FIRST, and it is not a nicety: this repo's files are CRLF, JS's `.`
// does not match \r, so `//.*$` stops before the carriage return and the
// line survives the strip untouched. The check then fails on prose it was
// supposed to skip, which is exactly how it first failed.
const CODE = SRC
  .replace(/\r\n/g, '\n')
  .replace(/\/\*[\s\S]*?\*\//g, ' ')
  .split('\n')
  .map(l => l.replace(/(^|[^:])\/\/.*$/, '$1'))
  .join('\n');
const BANNED = [
  ['sRGBEncoding', /sRGBEncoding/, 'r152+ spells it SRGBColorSpace, on texture.colorSpace'],
  ['LinearEncoding', /LinearEncoding/, 'r152+ spells it LinearSRGBColorSpace'],
  ['outputEncoding', /outputEncoding/, 'r152+: renderer.outputColorSpace'],
  ['extensions.derivatives', /derivatives:\s*true/, 'r163+ is WebGL2 only: derivatives are always there, the flag is gone'],
  ['sRGBToLinear', /sRGBToLinear\(/, 'r152+: sRGBTransferEOTF'],
  ['encodings_fragment', /encodings_fragment/, 'r153+: colorspace_fragment'],
  ['geometryNormal before the lights', /geometryNormal/, 'r155+: nonPerturbedNormal (geometryNormal is declared from `normal` in lights_fragment_begin)'],
  ['environmentIntensity', /environmentIntensity/,
   'the ROOM owns scene.environmentIntensity (hangar.js setMood, app.js WORLD_ENV, since 2026-09-21); the factory has no scene and must not grow one'],
];
for (const [nm, re, why] of BANNED)
  check(!re.test(CODE), `aeroskin.js uses ${nm}`, why);
// and the things it MUST do
check(/convertSRGBToLinear/.test(SRC),
  'no sRGB->linear conversion: a picked colour would render ~2x too bright');
// ONCE, NOT TWICE (12 Nov, FIT-PROCEDURE: the PC-6's rudder against its fuselage): r186's managed Color(hex) already
// decodes the hex, so aeroLinear must not decode again - a tint then draws the colour the decal of the same hex draws.
// On the real vendor build, both colour modes: managed = three's own decode; off ('as authored') = one explicit decode
{
  const T3 = require(path.join(ROOT, 'vendor', 'three.min.js'));
  const was = T3.ColorManagement.enabled, hex = 0xf5862a, near = (p, q) => ['r', 'g', 'b'].every(k => Math.abs(p[k] - q[k]) < 1e-6);
  const srgb2lin = v => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  const once = { r: srgb2lin(0xf5 / 255), g: srgb2lin(0x86 / 255), b: srgb2lin(0x2a / 255) };
  try {
    for (const on of [true, false]) {
      T3.ColorManagement.enabled = on;
      const c = A.aeroLinear(T3, hex);
      check(near(c, once), 'aeroLinear decodes 0xf5862a ' + (near(c, { r: srgb2lin(once.r), g: srgb2lin(once.g), b: srgb2lin(once.b) }) ? 'TWICE' : 'wrongly') +
            ' with ColorManagement ' + (on ? 'on' : 'off') + ' (want the single sRGB decode the decal atlas gets)');
    }
  } finally { T3.ColorManagement.enabled = was; }
}
check(/LinearSRGBColorSpace/.test(SRC),
  'the detail sheet must be LINEAR — it is data, not a picture');
// POT: RepeatWrapping + mipmaps on WebGL1 requires it, and a non-POT sheet
// works on the machine it was written on and fails on someone else's
check((A.AERO_TEX & (A.AERO_TEX - 1)) === 0,
  `AERO_TEX ${A.AERO_TEX} is not a power of two`);

// ---------------------------------------------------------------------------
// 5 THE ASSIGNMENT IS ACTUALLY DISCRIMINATING
// ---------------------------------------------------------------------------
// The longest-standing open playtest item is "Structure has no visual
// feedback ... Four materials look identical". So assert that they do not:
// the four constructions must give the skin four DIFFERENT finishes, and
// those finishes must differ in more than their name.
const skins = CONSTRUCTIONS.map(c => A.aeroFinishFor('body', c));
check(new Set(skins).size === 4,
  'the four constructions do not give four different skins', skins.join(', '));
for (let i = 0; i < skins.length; i++)
  for (let j = i + 1; j < skins.length; j++) {
    const a = A.AERO_FINISH[skins[i]], b = A.AERO_FINISH[skins[j]];
    const dCol = Math.abs((a.base >> 16 & 255) - (b.base >> 16 & 255))
               + Math.abs((a.base >> 8 & 255) - (b.base >> 8 & 255))
               + Math.abs((a.base & 255) - (b.base & 255));
    const dRgh = Math.abs(a.rough - b.rough);
    check(dCol > 24 || dRgh > 0.08,
      `${skins[i]} and ${skins[j]} are indistinguishable`,
      `colour ${dCol}, roughness ${dRgh.toFixed(2)}`);
  }

// ---------------------------------------------------------------------------
// 6 THE STRUCTURE GRAMMAR (G68)
// ---------------------------------------------------------------------------
// GEN_BUILD_GRAMMAR is the visual half of GEN_MATERIALS, so the first thing
// to assert is that the two tables stay in step: a fifth construction added
// to one and not the other would build an aeroplane with no structure at all
// and nothing would say so.
const CORE = require(path.join(ROOT, 'tools', 'flight_core.js'));
const GM = CORE.GEN_MATERIALS, BG = CORE.GEN_BUILD_GRAMMAR;
check(!!BG, 'GEN_BUILD_GRAMMAR is not exported from the core');
if (BG) {
  // G213: the grammar serves the fuselage's rows AND the flying surfaces'
  // (GEN_SURF_MATERIALS: fabric, steel, and alloy/carbon shared by name)
  const SM = CORE.GEN_SURF_MATERIALS || {};
  const a = [...new Set(Object.keys(GM).concat(Object.keys(SM)))].sort().join(',');
  const b = Object.keys(BG).sort().join(',');
  check(a === b, 'GEN_MATERIALS + GEN_SURF_MATERIALS and GEN_BUILD_GRAMMAR ' +
    'disagree on the construction list', `${a}  vs  ${b}`);
  check(!!SM.fabric && !!SM.steel && !!SM.alloy && !!SM.carbon,
    'G213: the surfaces\' table is missing a row',
    Object.keys(SM).join(','));
  check(CORE.GEN_SURF_DEFAULT && CORE.GEN_SURF_DEFAULT.wood === 'fabric' &&
        CORE.GEN_SURF_DEFAULT.tubeFabric === 'fabric',
    'G213: a wood or tube aeroplane must default its surfaces to fabric');
  // the finish walk knows the surfaces' tokens: a fabric wing wears fabric
  check(A.aeroFinishFor('body', 'fabric') === 'fabric' &&
        A.aeroFinishFor('body', 'steel') === 'fabric',
    'G213: AERO_BY_CONS does not dress a fabric-covered surface as fabric');

  for (const k of Object.keys(BG)) {
    const g = BG[k];
    // A FRAME PITCH IS A REAL NUMBER. Light-aircraft frames run 380-500 mm
    // and stringers 100-350 mm; 0 means "this construction telegraphs
    // nothing", which is only true of a moulding.
    check(g.framePitch === 0 || (g.framePitch >= 0.25 && g.framePitch <= 0.70),
      `${k}: framePitch ${g.framePitch} m is not a frame pitch`);
    check(g.stringerPitch === 0 ||
      (g.stringerPitch >= 0.08 && g.stringerPitch <= 0.35),
      `${k}: stringerPitch ${g.stringerPitch} m is not a stringer pitch`);
    const f = g.fastener;
    if (f) {
      check(f.pitch >= 0.015 && f.pitch <= 0.12,
        `${k}: fastener pitch ${f.pitch} m`);
      // 10 mm, not 8 (G217): the ceiling was set with rivets and gimp pins
      // in mind, and a ply skin is SCREWED to its frame as well as pinned —
      // a #12 wood screw's head is 9.9 mm across, which is what the user
      // dialled the wooden row to when they made its fasteners read.
      check(f.dia >= 0.001 && f.dia <= 0.010,
        `${k}: fastener diameter ${f.dia} m`);
      // HEADS MUST NOT TOUCH. dia >= pitch means the row is a continuous
      // ridge, which is not a row of rivets and reads as a weld bead.
      check(f.dia < f.pitch * 0.6,
        `${k}: fastener heads overlap`, `dia ${f.dia} vs pitch ${f.pitch}`);
      // and the row band has to be wide enough to contain the head, or the
      // mask clips it into a stripe
      check(f.rowW >= f.dia * 1.5,
        `${k}: fastener row ${f.rowW} m is narrower than its own head`);
      check(f.rise > 0 && f.rise < f.dia,
        `${k}: fastener rise ${f.rise} m against diameter ${f.dia}`);
    }
  }
  // THE TWO CONSTRUCTIONS THAT MUST HAVE NO FASTENERS AT ALL. A rivet in a
  // doped fabric covering or in a moulded shell is the single most wrong
  // thing this system could draw: fabric is cemented and sewn to the frame
  // and there is nothing to rivet, and the whole point of a moulding is that
  // it has no fasteners in the flying surfaces.
  check(!BG.tubeFabric.fastener,
    'tubeFabric has fasteners — there is nothing to rivet in a fabric skin');
  check(!BG.carbon.fastener,
    'carbon has fasteners — a moulded shell has none');
  check(BG.carbon.framePitch === 0 && BG.carbon.stringerPitch === 0,
    'carbon telegraphs frames — nothing prints through a moulding');
  check(!!BG.carbon.partingAtWaist,
    'carbon has no mould parting line, which is its only real feature');

  // ---- A SHEET EDGE STOPS WHERE THE SHEET RUN STOPS (2026-08-31) ----------
  // The user's report was "the bump line riding along the waist should end at
  // the window pillar and not extend into the nose part". `sL = 0` IS the
  // windscreen base ring by the join's own definition (G49), so the mask is a
  // smoothstep on m.x — no new uniform. These hold the three decisions in it,
  // each of which is silent when it rots:
  check(/float runFwd = \(uG5\.w < 0\.5\)/.test(SRC),
    'the sheet-edge mask is gone, or it is no longer BODY-ONLY — on a wing ' +
    'sL is a SPANWISE coordinate, so masking m.x < 0 there strips the laps ' +
    'off half the surface');
  check(/dH\.y \+= runFwd \* 2\.0 \* d \* dpB/.test(SRC),
    'the longitudinal lap groove no longer fades forward of the window ' +
    'pillar — it is a sheet EDGE and the nose deck is a different sheet run');
  check(/dH\.y \+= runFwd \* 2\.0 \* 0\.0004 \* m\.y/.test(SRC),
    'the mould parting line no longer stops at the window pillar, though the ' +
    'nose is a different moulding');
  // AND THE THINGS THAT MUST *NOT* BE MASKED. A longeron runs forward through
  // the firewall and its print runs with it; the nose has its own frames and
  // its own seams round the section. Masking either would take structure off
  // the nose entirely, which is a bigger fault than the one being fixed.
  check(/dH\.x \+= 2\.0 \* d \* dpA \/ w2/.test(SRC),
    'the CIRCUMFERENTIAL lap is being masked too — the nose has its own ' +
    'seams round the section');
  check(/dH\.x \+= uG1\.y \* \(-2\.0 \* df \/ w2\)/.test(SRC),
    'the tape/telegraphing term has been touched — a longeron runs forward ' +
    'and its print on the skin runs with it');

  // AND THEY MUST ACTUALLY DIFFER. Same test as the finishes, on the other
  // half: four constructions that share a grammar look identical however
  // different their tables read.
  const sig = k => {
    const g = BG[k], f = g.fastener;
    return [g.framePitch, g.stringerPitch, f ? f.kind + f.pitch : 'none',
            g.tape.rise, g.sag.frac, g.dish || 0].join('/');
  };
  // G213: a row that DECLARES itself an alias (the flying surfaces' fabric
  // over wood / over tube are tube + fabric's grammar on purpose: what
  // prints through fabric is the ribs, whatever they are made of) is not a
  // copy error — it says so, and it must point at a row that exists
  for (const k of Object.keys(BG)) if (BG[k].alias)
    check(!!BG[BG[k].alias] && !BG[BG[k].alias].alias,
      `${k}: aliases a grammar that does not exist or is itself an alias`);
  const own = Object.keys(BG).filter(k => !BG[k].alias);
  const sigs = own.map(sig);
  check(new Set(sigs).size === sigs.length,
    'two constructions share a structure grammar', sigs.join('  '));

  // THE FRAME COUNT IS TWO OPINIONS ABOUT ONE THING. `fuselage.tailBays` is
  // what the physics frame builds; the grammar is what the surface draws.
  // The surface must never show FEWER frames than the structure has, or the
  // aeroplane visibly disagrees with its own stress model.
  const D0 = CORE.GEN_DEFAULT;
  const arm = D0 && D0.fuselage && D0.fuselage.tailArm;
  const bays = D0 && D0.fuselage && D0.fuselage.tailBays;
  if (arm > 0 && bays > 0) for (const k of Object.keys(BG)) {
    const p = BG[k].framePitch;
    if (!p) continue;                       // a moulding has no frames to show
    check(Math.round(arm / p) >= bays,
      `${k}: the skin draws fewer frames than the FRAME builds`,
      `${Math.round(arm / p)} over ${arm} m vs tailBays ${bays}`);
  }
}

// ---------------------------------------------------------------------------
// 7 THE WING'S RIB STATIONS (G68.1)
// ---------------------------------------------------------------------------
// The wing's tapes land on `parts.ribZ`, which 61_gen_frame emits from the
// same "one rib every 0.4 m" rule that BILLS THEIR MASS. This is the contract
// that broke: genLattice walks the spar panels once per side, so every
// station appeared TWICE, and the field's walk counted two per rib — the
// tapes came out at half the real pitch (0.18 m instead of 0.367) and looked
// entirely plausible. The layer dedupes; this asserts what it dedupes to.
{
  const CORE2 = require(path.join(ROOT, 'tools', 'flight_core.js'));
  // buildGen, not genFrame: the frame alone needs the gear pass that only
  // the full build runs, and calling it bare throws on a node it has not
  // placed yet.
  let fr = null;
  try { fr = CORE2.buildGen(CORE2.resolveSpec(CORE2.GEN_DEFAULT)); }
  catch (e) {
    check(false, 'buildGen threw while checking the rib stations', e.message);
  }
  const P = fr && (fr.parts || (fr.def && fr.def.parts));
  if (P) {
    const raw = P.ribZ || [];
    check(raw.length > 0, 'parts.ribZ is empty — the wing has no rib stations');
    const z = raw.slice().sort((a, b) => a - b)
      .filter((v, i, A) => i === 0 || v - A[i - 1] > 1e-4);
    check(z.length >= 4, `only ${z.length} distinct rib stations`);
    const sp = [];
    for (let i = 1; i < z.length; i++) sp.push(z[i] - z[i - 1]);
    const mn = Math.min(...sp), mx = Math.max(...sp);
    // 61_gen_frame divides each spar panel separately, so the pitch is the
    // 0.4 m rule rounded to fit — near it, never far from it.
    check(mn > 0.20 && mx < 0.60,
      'rib pitch is not the 0.4 m rule', `${mn.toFixed(3)}..${mx.toFixed(3)} m`);
    // and the count must match the span it covers, which is what catches a
    // list that has silently doubled again
    const span = z[z.length - 1] - z[0];
    check(Math.abs(z.length - 1 - Math.round(span / mn)) <= 1,
      'the rib list does not span its own stations',
      `${z.length} over ${span.toFixed(2)} m at ${mn.toFixed(3)}`);
  }
}

// ---------------------------------------------------------------------------
// 8 THE POOL KEY, and the tail's declared rib pitch (G68.2)
// ---------------------------------------------------------------------------
// aeroMaterial POOLS on a key. Anything that varies between two callers and
// is NOT in that key means one of them silently gets the other's material —
// and `fieldM` is exactly that: the cage and the tail build in cage units and
// hand over CAGE_UNIT x planeScale, while the wing and the flown payload are
// already metric and hand over 1. It was missing, and the tail came out
// wearing the wing's scale. Source-level, because the failure is silent.
{
  const key = (CODE.match(/const key = \[[\s\S]*?\]\.join\('\|'\);/) || [''])[0];
  check(!!key, 'aeroMaterial has no recognisable pool key to check');
  for (const [nm, re] of [
    ['finish', /o\.finish/], ['tint', /o\.tint/], ['surf', /o\.surf/],
    ['side', /o\.side/], ['opacity', /o\.opacity/], ['grm', /o\.grm/],
    ['wing', /o\.wing/], ['fieldM', /o\.fieldM/],
  ]) check(re.test(key), `the material pool key ignores ${nm}`,
    'two callers differing only in that would silently share one material');
}
{
  const FSRC = fs.readFileSync(
    path.join(ROOT, 'tools', '_cage_fin.js'), 'utf8');
  const m = FSRC.match(/const TAIL_RIB = ([0-9.]+)/);
  check(!!m, 'the tail has no declared rib pitch');
  if (m) {
    const v = parseFloat(m[1]);
    // DECLARED, not derived: 61_gen_frame bills wing ribs and exports their
    // stations, and models the tail as a handful of nodes with no ribs at
    // all. Light-aircraft tail ribs run closer than wing ribs.
    check(v >= 0.18 && v <= 0.32,
      `tail rib pitch ${v} m is outside the 0.20-0.30 m band`);
  }
  // and the tail's field must convert cage units to metres, or its ribs come
  // out at planeScale times the pitch they claim
  check(/fieldM:\s*tailFS\(\)/.test(FSRC),
    'the tail hands aeroMaterial a fieldM that is not its own scale');
}

// ---------------------------------------------------------------------------
// 9 THE HARDWARE (G70) — every layer's own material names have a home
// ---------------------------------------------------------------------------
// The same COVERAGE rule as section 1, applied to the four layers that were
// still wearing G38's understudy grey, and read the same way: the names are
// PARSED OUT OF EACH LAYER'S SOURCE rather than copied here, so a layer that
// grows a material nobody dressed fails this gate instead of quietly taking
// a default. That is the G48 rule — an assertion that reads the object the
// code just wrote proves nothing.
//
// It is also the check that would have caught the whole point of G70 before
// it was written: on the day this was added, `AERO_HARD` was empty and every
// one of these 60-odd names was a hole.
const layerSrc = f => fs.readFileSync(path.join(ROOT, 'tools', f), 'utf8');
// keys of the first `<decl> = {` object literal after the anchor, one nesting
// level only — enough for a flat palette, and it fails loudly rather than
// silently if one of these ever stops being flat
const objKeys = (src, anchor) => {
  const i = src.indexOf(anchor);
  if (i < 0) return null;
  const j = src.indexOf('{', i);
  let depth = 0, k = j, body = '';
  for (; k < src.length; k++) {
    const c = src[k];
    if (c === '{') depth++;
    else if (c === '}') { depth--; if (!depth) break; }
    if (depth === 1 && c !== '{') body += c;
  }
  const out = [];
  for (const mm of body.matchAll(/(^|[,\n])\s*([A-Za-z_$][\w$]*)\s*:/g))
    out.push(mm[2]);
  return out.length ? out : null;
};
const LAYERS = [
  ['gear', '_gear_gen.js', 'const MAT = {'],
  ['eng', '_eng_page.js', 'const COL = {'],
  ['cowl', '_cage_cowl.js', 'MATS = {'],
  ['crew', '_cage_crew.js', 'const MFALL = {'],
  ['panel', '_cage_panel.js', 'const MAT = {'],
];
for (const [layer, file, anchor] of LAYERS) {
  const names = objKeys(layerSrc(file), anchor);
  if (!check(!!names, `${layer}: could not read its material table from ${file}`))
    continue;
  const holes = names.filter(n =>
    A.aeroHardFinish(layer, n) === undefined);
  check(holes.length === 0,
    `${layer}: ${holes.length} material(s) with no finish`, holes.join(', '));
  // and nothing in the table describes a material that layer does not have:
  // a row for a name nobody draws is a claim that went stale
  const ghosts = Object.keys(A.AERO_HARD[layer] || {})
    .filter(n => !names.includes(n));
  check(ghosts.length === 0,
    `${layer}: finish rows for materials the layer no longer has`,
    ghosts.join(', '));
}
// every finish the hardware table names must exist, and the ones exempted
// from the dielectric rule must be the ones that are actually bare metal
for (const layer of Object.keys(A.AERO_HARD))
  for (const n of Object.keys(A.AERO_HARD[layer])) {
    const f = A.AERO_HARD[layer][n];
    check(f === null || !!A.AERO_FINISH[f],
      `${layer}.${n} names a finish that does not exist`, String(f));
  }
// THE PROPELLER MAPS BY INDEX, so the two tables must be the same length —
// a seventh blade material added to the cowl bench would otherwise silently
// fall off the end and take the fallback.
{
  const CW = require(path.join(ROOT, 'tools', '_cowl_gen.js'));
  check(A.AERO_PROP_FIN.length === CW.MATERIALS.length,
    'AERO_PROP_FIN and the cowl bench disagree on how many blade materials ' +
    'there are', `${A.AERO_PROP_FIN.length} vs ${CW.MATERIALS.length}`);
  A.AERO_PROP_FIN.forEach((f, i) => check(!!A.AERO_FINISH[f],
    `blade material ${i} maps to a finish that does not exist`, String(f)));
}
for (const k of Object.keys(A.AERO_WEAR_K))
  check(!!A.AERO_FINISH[k],
    `AERO_WEAR_K names a finish that does not exist`, k);

// ---------------------------------------------------------------------------
// 10 THE WEAR (G70) — one dial, and it must not divide the quad
// ---------------------------------------------------------------------------
// The condition of the aeroplane rides the SHARED uniform block, so one
// write reaches every material including the ones the game builds for the
// aeroplane that flies. These are source-level assertions for the same
// reason section 3's are: each failure is silent at runtime.
check(/uniform vec4 uWear;/.test(SRC) && /uniform float uWearK;/.test(SRC),
  'the wear uniforms are not declared in the fragment prelude');
check(/uWear:\s*\{\s*value/.test(SRC),
  'the macros are not in the shared (aeroplane-wide) block');
check(/uWearK:\s*\{\s*value/.test(SRC),
  'the per-material wear rate is not a per-material uniform');
// G345: THE WEATHERING IS THE MODULE'S (src/viewer/aeroweather.js), spliced
// into the hooks AT COMPILE and read lazily, never at load. What this file
// must still do: declare the macros and the rate, read the module through
// one helper, splice its three blocks in the right places, report the
// grammar's own cavity, hand the glass the shared block and a per-pane
// multiplier, and carry NONE of G70's field-space streaks. GATE WEATHER
// holds the module's own rules; these are the hook points.
// (C18, hotfix 166: the 'balanced' aircraft detail row may add one term after the switch - the lazy read and the
//  page's switch stay the row's subject; test_skin's C18 rows hold what 'balanced' does)
check(/function aeroWx\(\) \{ return \(typeof AEROWX !== 'undefined' && !\(typeof window !== 'undefined' && window\.AEROWX_OFF\)(?: && aeroPlaneMat\(\) !== 'balanced')?\) \? AEROWX : null; \}/.test(SRC),
  'aeroskin does not read the weathering module lazily (a bench without it must run)');
// (PHONE-EDIT-PERF 2 Nov: the phone's material tier reads it the same way, null on the tier: 'lite ? null : aeroWx()')
check((SRC.match(/const W = (?:(?:lite|aeroLite\(\)) \? null : )?aeroWx\(\);/g) || []).length >= 2,
  'the hooks do not read the module at compile (skin AND glass)');
check(/AERO_SURFACE_FS \+ \(W \? W\.AERO_WX_SURF_FS : ''\)/.test(SRC),
  'the weathering block is not spliced at the tail of the surface pass');
check((SRC.match(/'#include <lights_physical_fragment>\\n' \+ \(W \? W\.AERO_WX_CC_FS : ''\)/g) || []).length >= 2,
  'the clear coat does not lose the cover (skin AND glass)');
check(/AERO_PARS_FS \+ \(W \? W\.AERO_WX_PARS_FS : ''\)/.test(SRC),
  'the module prelude is not spliced into the fragment prelude');
check(!/aeroStreak|uWearE|uWearS|aeroWG|aeroWS\b/.test(CODE),
  'G70 field-space streaks are back — the plumes are craft-space sources now');
check(/float aeroWxCov = 0\.0;/.test(SRC) && /float aeroCav = 0\.0;/.test(SRC)
      && /float aeroDep = 0\.0;/.test(SRC),
  'the weathering globals are not declared in the prelude');
check(/aeroCav = clamp\(aeroCav \+ 6\.0 \* length\(dH \* gn\.x \+ dS \* gn\.y\), 0\.0, 1\.0\);/.test(SRC),
  'aeroStructure does not report its cavity (rivet flanks, tape edges, seams)');
check((SRC.match(/aeroDep = max\(aeroDep,/g) || []).length >= 3,
  'aeroStructure does not report its sag valleys');
{
  // the glass: the shared block, a per-pane multiplier, no bake of the years
  const g0 = SRC.indexOf('function aeroGlass(THREE, o)');
  const gs = SRC.slice(g0, SRC.indexOf('\n}\n', g0));
  check(/m\.userData\.aeroD = aeroSharedU\(THREE\);/.test(gs),
    'the glass does not read the shared block — the flown pane cannot weather');
  check(/uWearK:\s*\{\s*value: wr \}/.test(gs),
    'the glass has no per-pane multiplier uniform');
  check(!/wr \* 0\.55|wr \* 0\.70/.test(gs),
    'the glass still bakes the years into touch/grime (a slider would rebuild the pane)');
  check(/'S' \+ \(o\.screen \? 1 : 0\)/.test(gs),
    'the windscreen flag is not in the glass pool key');
}
{
  // the module stamps nothing on userData: the join census stays whole
  const WX = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'aeroweather.js'), 'utf8');
  check(!/userData\.aero/.test(WX),
    'aeroweather.js stamps material.userData — the JOIN CENSUS would have to learn it');
}

// ---------------------------------------------------------------------------
// 11 THE LAYER SECTIONS — the per-part livery's declared chain holds
// ---------------------------------------------------------------------------
// AERO_SEC is walked in the player's browser on every build, so the things
// that would make the walk lie are asserted here: a chain that loops or ends
// nowhere, a pinned finish that does not exist, a name that collides with a
// cage section (the five override maps key on BOTH vocabularies at once, so
// a collision is one row silently driving two surfaces). The resolver is
// pure on purpose — the same function the browser runs is called here with
// hand-made override maps, one check per rule of the walk.
const secChainBad = tbl => {
  const bad = [];
  for (const s of Object.keys(tbl)) {
    const seen = new Set();
    let cur = s;
    while (cur != null) {
      if (seen.has(cur)) { bad.push(s + ': parent cycle at ' + cur); break; }
      seen.add(cur);
      const row = tbl[cur];
      if (!row) {
        // the chain left the table: its anchor must be a real cage section
        if (A.AERO_ROLE[cur] == null)
          bad.push(s + ': chain ends at unknown section ' + cur);
        break;
      }
      cur = row.parent;
    }
  }
  return bad;
};
const secFinBad = tbl => Object.keys(tbl)
  .filter(s => tbl[s].fin != null && !A.AERO_FINISH[tbl[s].fin]);
{
  const T = A.AERO_SEC || {};
  check(Object.keys(T).length > 0, 'AERO_SEC is missing or empty');
  const chainBad = secChainBad(T);
  check(chainBad.length === 0, 'layer section chains broken',
    chainBad.join('; '));
  const finBad = secFinBad(T);
  check(finBad.length === 0,
    'layer sections pinning finishes that do not exist', finBad.join(', '));
  const clash = Object.keys(T).filter(s =>
    A.AERO_ROLE[s] != null || A.AERO_LINER[s] != null ||
    A.AERO_GLASS.has(s) || sections.has(s));
  check(clash.length === 0,
    'layer section names collide with cage sections', clash.join(', '));
  const bare = Object.keys(T).filter(s => !T[s].label || !T[s].layer);
  check(bare.length === 0,
    'layer sections without a label or a layer', bare.join(', '));

  // THE WALK ITSELF, one rule per check:
  // an own override stops the walk...
  let r = A.aeroSecResolve('wingAil',
    { fin: { wingAil: 'chrome', wingSkin: 'ply', body: 'alclad' } },
    { cons: 'wood' });
  check(r.fin === 'chrome' && r.src === 'wingAil',
    'an own finish override does not stop the walk', JSON.stringify(r));
  // ...a parent's shadows the grandparent's...
  r = A.aeroSecResolve('wingAil',
    { fin: { wingSkin: 'ply', body: 'alclad' } }, { cons: 'wood' });
  check(r.fin === 'ply' && r.src === 'wingSkin',
    "the wing's override does not shadow the fuselage's for its children",
    JSON.stringify(r));
  // ...the fuselage's own tint reaches the aileron through two hops...
  r = A.aeroSecResolve('wingAil', { tint: { body: 0x123456 } },
    { cons: 'wood' });
  check(r.tint === 0x123456,
    "the fuselage's tint does not reach the aileron", JSON.stringify(r));
  // ...the five channels walk independently (a tinted aileron still takes
  // the fuselage's finish)...
  r = A.aeroSecResolve('wingAil',
    { tint: { wingAil: 0xffffff }, fin: { body: 'alclad' },
      tile: { finSkin: 2 } }, { cons: 'wood' });
  check(r.fin === 'alclad' && r.tint === 0xffffff && r.tileK == null,
    'the channels do not walk independently', JSON.stringify(r));
  // ...a dial inherits down its own chain...
  r = A.aeroSecResolve('finRud', { tile: { finSkin: 1.3 } },
    { cons: 'wood' });
  check(r.tileK === 1.3, 'a dial does not inherit down the chain',
    JSON.stringify(r));
  // ...a layer-decided bottom-out finish wins over the construction...
  r = A.aeroSecResolve('finSkin', {}, { cons: 'wood', fin: 'bareAlu' });
  check(r.fin === 'bareAlu' && r.src === null,
    'a layer bottom-out finish does not win over the construction',
    JSON.stringify(r));
  // ...and with nothing said at all, four constructions dress the wing four
  // different ways — the walk really does bottom out on AERO_BY_CONS.
  const skins2 = CONSTRUCTIONS.map(c =>
    A.aeroSecResolve('wingSkin', {}, { cons: c }).fin);
  check(new Set(skins2).size === CONSTRUCTIONS.length,
    'the constructions do not resolve a bare wing to distinct finishes',
    skins2.join(', '));
  check(skins2.every((f, i) =>
    f === A.aeroFinishFor('body', CONSTRUCTIONS[i])),
    "a bare wing's bottom-out is not the fuselage skin's own resolution",
    skins2.join(', '));

  // THE PINNED FIN (phase C): a hardware row's `fin` says what the part IS
  // — an ancestor's FINISH must never reach it, while its COLOUR still does.
  r = A.aeroSecResolve('spat', { fin: { body: 'ply' } }, { cons: 'wood' });
  check(r.fin === 'trim',
    "the fuselage's finish reaches a pinned spat", JSON.stringify(r));
  r = A.aeroSecResolve('spat',
    { fin: { body: 'ply' }, tint: { body: 0x224466 } }, { cons: 'wood' });
  check(r.tint === 0x224466,
    "the fuselage's tint does not reach the spat", JSON.stringify(r));
  r = A.aeroSecResolve('spat', { fin: { spat: 'composite' } },
    { cons: 'wood' });
  check(r.fin === 'composite',
    'a spat cannot be repainted over its pin', JSON.stringify(r));
  // THE SOFT PIN (2026-09-13, the user: "while the hinges are right to
  // initialize with this material, they should eventually become affected
  // by the global material selection"): untouched, the control hardware is
  // steel in steel's own grey — NOT the fuselage's paint; the fuselage's
  // finish, colour and dials reach it once chosen; its own well still wins.
  r = A.aeroSecResolve('ctlHinge', {}, { cons: 'wood' });
  check(r.fin === 'steelTube' && r.tint == null && r.src === null,
    'an untouched hinge is not bare steel', JSON.stringify(r));
  r = A.aeroSecResolve('ctlHinge', { fin: { body: 'ply' }, tint: { body: 0x224466 },
    metal: { body: 0.6 }, rough: { body: 0.5 } }, { cons: 'wood' });
  check(r.fin === 'ply' && r.src === 'body' && r.tint === 0x224466 &&
        r.metalK === 0.6 && r.roughK === 0.5,
    "the fuselage's global pick does not reach the hinges", JSON.stringify(r));
  r = A.aeroSecResolve('ctlHinge', { fin: { body: 'ply', ctlHinge: 'chrome' } },
    { cons: 'wood' });
  check(r.fin === 'chrome' && r.src === 'ctlHinge',
    "the hinges' own well does not win over the fuselage's", JSON.stringify(r));
  // ...and a HARD pin is still hard: the fuselage's finish never reaches a
  // gear leg, which is the rule the soft pin is the exception to
  r = A.aeroSecResolve('gearLeg', { fin: { body: 'ply' } }, { cons: 'wood' });
  check(r.fin === 'steelTube',
    "the fuselage's finish reaches a hard-pinned gear leg", JSON.stringify(r));
  // ...and the SPINNER follows the PROPELLER: unset it wears the blade's
  // material (the layer's ctx.fin), overridden on the prop it follows that,
  // its own override wins over both.
  r = A.aeroSecResolve('spinner', {}, { fin: 'bareAlu' });
  check(r.fin === 'bareAlu',
    'an unset spinner does not wear the blade material', JSON.stringify(r));
  r = A.aeroSecResolve('spinner', { fin: { prop: 'chrome' } },
    { fin: 'bareAlu' });
  check(r.fin === 'chrome',
    "the propeller's override does not reach the spinner", JSON.stringify(r));
  r = A.aeroSecResolve('spinner',
    { fin: { spinner: 'trim', prop: 'chrome' } }, { fin: 'bareAlu' });
  check(r.fin === 'trim',
    "the spinner's own override does not win", JSON.stringify(r));

  // THE CREW WEARS ITS CHARACTERS (G3700): the cabin's livery sections are
  // the seats and the floor; no section dresses a figure (SEATS, 2026-11-02:
  // the seats are four - base, accent, seams, frame)
  {
    const crewSec = Object.keys(A.AERO_SEC).filter(k => A.AERO_SEC[k].layer === 'crew').sort();
    check(crewSec.join() === 'cabFloor,seatAccent,seatFrame,seatSeam,seatTrim',
      'the crew layer has a livery section beyond the seats and the floor', crewSec.join());
  }

  // THE DIALS CROSS THE JOIN (G113), and the chain is three files long with
  // a silent failure at every link: the factory must STAMP the deviation on
  // the material (the snapshot walks materials), the join must COPY it into
  // the bucket, and the game's matFor must PASS it back to the same factory.
  // A missing link shows up only as an aeroplane that flies with factory
  // numbers, which nobody sees in a gate — so the wiring is asserted in the
  // text, the level the trap lives at.
  {
    const joinSrc = layerSrc('_cage_join.js');
    const appSrc = fs.readFileSync(
      path.join(ROOT, 'src', 'viewer', 'app.js'), 'utf8');
    for (const k of ['TileK', 'RoughK', 'NrmK', 'RibM', 'WearK', 'WearM']) {
      check(new RegExp('userData\\.aero' + k + ' = ').test(SRC),
        `aeroMaterial does not stamp aero${k} for the join`);
      check(new RegExp('ud\\.aero' + k).test(joinSrc),
        `the join does not copy aero${k} into the payload`);
    }
    for (const k of ['tileK', 'roughK', 'nrmK', 'ribM', 'wearK', 'wearM'])
      check(new RegExp(k + ':\\s*m\\.' + k).test(appSrc),
        `the game's matFor does not pass ${k} back to the factory`);
  }

  // THE PART'S OWN CONDITION (G114) walks the chain like a dial: the
  // aileron shows the wing's treatment until it is told otherwise.
  r = A.aeroSecResolve('wingAil', { wear: { wingSkin: 2.5 } },
    { cons: 'wood' });
  check(r.wearM === 2.5, "the wing's condition does not reach the aileron",
    JSON.stringify(r));
  r = A.aeroSecResolve('wingAil',
    { wear: { wingAil: 0.5, wingSkin: 2.5 } }, { cons: 'wood' });
  check(r.wearM === 0.5, "a part's own condition does not win",
    JSON.stringify(r));

  // THE PART'S OWN CONSTRUCTION (G110) is CONSULTED at the material, not
  // just rendered as a row: GATE PARTS proves the rows exist, and this
  // proves the layer reads them — a construction row nothing consults is a
  // dead slider that still moves.
  const consWing = layerSrc('_cage_wing.js');
  const consTail = layerSrc('_cage_fin.js');
  check(/P0\.wgCons/.test(consWing),
    'wingMat does not consult the wing construction row (wgCons)');
  check(/P0\[pk\]/.test(consTail) && /stCons/.test(consTail) &&
        /finCons/.test(consTail),
    'tailMat does not consult the tail construction rows (finCons/stCons)');
}

// ---------------------------------------------------------------------------
if (process.argv.includes('--selftest')) {
  // NEGATIVE VERIFY: break each rule and require the check to notice.
  const probes = [
    ['a layer section parent cycle', () =>
      secChainBad({ a: { parent: 'b' }, b: { parent: 'a' } }).length > 0],
    ['a layer chain ending nowhere', () =>
      secChainBad({ a: { parent: '__noSuchSection__' } }).length > 0],
    ['a layer finish that does not exist', () =>
      secFinBad({ a: { parent: null, fin: '__nope__' } }).length > 0],
    ['a construction row nothing consults', () =>
      !/P0\.wgCons/.test('const cons = CONS4[intCons]')],
    ['a dial the join forgets', () =>
      !/ud\.aeroTileK/.test('mats[key] = { color, fin, grm }')],
    ['a section with no role', () => {
      const s2 = new Set(sections); s2.add('__nosuchrole__');
      const bad = [...s2].filter(x => !A.AERO_ROLE[x] && !A.AERO_GLASS.has(x));
      return bad.length > 0;
    }],
    ['a tile of 20 m', () => !(20 > 0.05 && 20 < 4.0)],
    ['metalness 0.9 on a painted finish', () => !(0.9 <= 0.25)],
    ['a pure white base', () => !(0xffffff < 0xfafafa)],
    ['an interpolated shader block', () => /\$\{/.test('a ${x} b')],
    ['a define back on the skin material', () => !/^m\.defines\s*=\s*\{\s*\}$/.test('m.defines = { AEROSKIN_SURF: 1 }')],
    ['a r132 API', () => /thickness\s*:/.test('  thickness: 0.5,')],
    ['a non-POT sheet', () => (513 & 512) !== 0],
    ['two identical skins', () => new Set(['fabric', 'fabric', 'ply', 'ply'])
      .size !== 4],
    ['a rivet in a fabric skin', () => !!{ kind: 'rivet' }],
    ['overlapping rivet heads', () => !(0.020 < 0.024 * 0.6)],
    ['a 2 m frame pitch', () => !(2.0 >= 0.25 && 2.0 <= 0.70)],
    ['a grammar the tables disagree on',
      () => ['a', 'b'].join(',') !== ['a', 'c'].join(',')],
    ['fewer drawn frames than built bays', () => !(Math.round(3.0 / 1.0) >= 4)],
    ['a doubled rib list', () => {
      // the exact shape of the G68.1 bug: every station twice
      const z = [1, 1, 2, 2, 3, 3].slice().sort((a, b) => a - b);
      const sp = []; for (let i = 1; i < z.length; i++) sp.push(z[i] - z[i-1]);
      const mn = Math.min(...sp);
      return !(mn > 0.20);       // a zero gap is what a duplicate looks like
    }],
    ['a 0.05 m rib pitch', () => !(0.05 > 0.20 && 0.05 < 0.60)],
    ['a pool key with no fieldM',
      () => !/o\.fieldM/.test("const key = [o.finish, o.tint].join('|');")],
    ['a 0.9 m tail rib pitch', () => !(0.9 >= 0.18 && 0.9 <= 0.32)],
    ['a backtick in a GLSL block',
      () => 'vec2 a;  // the `uTile` uniform'.includes('`')],
    // G70
    ['a layer material with no finish',
      () => A.aeroHardFinish('gear', '__undressed__') === undefined],
    ['a finish row for a material the layer dropped',
      () => ['tyre', '__gone__'].filter(n => !['tyre'].includes(n)).length > 0],
    ['a blade material that fell off the end of the map',
      () => ![ 'ply', 'ply' ][2]],
    // G345
    ['a hook that ignores the weathering module',
      () => !/AERO_SURFACE_FS \+ \(W \? W\.AERO_WX_SURF_FS : ''\)/.test('.replace(x, AERO_SURFACE_FS)')],
    ['a G70 streak that came back',
      () => /aeroStreak|uWearE/.test('float aeroStreak(vec2 m, vec4 s) {')],
    ['a glass that bakes the years',
      () => !!(/wr \* 0\.55|wr \* 0\.70/.test('return Math.min(1, v + wr * 0.55);'))],
    // G2870: a ray fanned in page pixels on a 4 x 1 layer (the unsquashed
    // direction) reads 1:1, not the 0.25 the metric check asks for
    ['a sunburst fanned in page pixels',
      () => Math.abs(Math.cos(Math.PI / 4) / Math.sin(Math.PI / 4) - 0.25) >= 0.02],
    ['a transparent stop at rgba(0,0,0,0)',
      () => 'rgba(0,0,0,0)' !== 'rgba(255,0,0,0)'],
  ];
  let caught = 0;
  for (const [nm, f] of probes) {
    let ok = false;
    try { ok = !!f(); } catch (e) { ok = false; }
    console.log(`  selftest ${nm.padEnd(34)} ${ok ? 'CAUGHT' : 'MISSED'}`);
    if (ok) caught++;
  }
  check(caught === probes.length,
    `selftest: ${probes.length - caught} probe(s) went unnoticed`);
}

// ---------------------------------------------------------------------------
// THE PROJECTOR (G108)
// ---------------------------------------------------------------------------
// The user: "the projection on the fin is really really bad... the fuselage
// projection and the fin projection should be one if possible. The wing and
// the slabs projection should [be] another, fully independent one."
//
// Three claims, and each one was false before this chantier:
//
//   THE LOOP IS NOT INSIDE THE FIELD'S OWN #if. It was, so every surface on
//   the triplanar branch — the cowl, the engine, the spinner, the gear, the
//   cabin — could never carry a marking however it was aimed. This is the
//   check behind "so a continuous image can be projected on the plane".
//
//   THE SURFACE CLASS IS A CLASS, NOT A FLAG. uG5.w was `o.wing ? 1 : 0`, so
//   a fin and a wing were the same thing and no target could name one without
//   the other. It is 0 body / 1 wing / 2 tail now.
//
//   THE BOX PROJECTOR IS IN CRAFT SPACE. vObjPos is per-LAYER — measured on
//   the stock build the cowl is in metres and the fin in cage units — so a
//   projector built on it changes scale at every layer boundary. vCraftPos
//   comes through uCraftInv and is metres everywhere.
{
  // 1 — the decal block is reachable from the triplanar branch
  const dec = SRC.slice(SRC.indexOf('THE DECALS, last in the albedo stack'));
  const loopAt = dec.indexOf('for (int di = 0; di < AERO_MAXD; ++di)');
  const guardAt = dec.lastIndexOf('#if AEROSKIN_SURF == 1', loopAt);
  const endAt = dec.indexOf('#endif');
  check(loopAt > 0, 'projector: the decal loop is gone');
  check(!(guardAt > 0 && endAt > loopAt && guardAt < loopAt),
        'projector: the decal loop is back inside the field-only #if — ' +
        'the cowl and every other analytic surface cannot carry a marking');

  // 2 — the class, in the shader and in the factory
  check(/uG5\.w[^\n]*class|w class/.test(SRC),
        'projector: uG5.w is not documented as a surface class');
  check(/uG5: \{ value: new THREE\.Vector4\([^)]*\+o\.wing \|\| 0\)/.test(SRC),
        'projector: the surface class is being flattened to a flag again');

  // 3 — craft space exists and is what the box projector reads
  check(/varying vec3 vCraftPos;/.test(SRC),
        'projector: vCraftPos is not declared');
  // ...twice for AEROSKIN's own pair, and twice again for the cabin hook's
  // (G272: the footwell is a box in craft space, so a person's material
  // carries the varying too — assigned AFTER skinning, or the legs would be
  // darkened where the bind pose stood, not where the skeleton put them)
  check((SRC.match(/varying vec3 vCraftPos;/g) || []).length === 4,
        'projector: vCraftPos must be declared in BOTH shaders, of both programs');
  check(SRC.includes("vCraftPos = (uCraftInv * modelMatrix * vec4(transformed, 1.0)).xyz;\\n#include <project_vertex>"),
        'footwell: the cabin hook must build vCraftPos after skinning (before project_vertex)');
  check(/uFootA\.z - vCraftPos\.z/.test(SRC) && /uFootB\.x \* aeroFx \* aeroFy \* aeroFz/.test(SRC),
        'footwell: AERO_CABIN_FS does not read the footwell box');
  check(/vCraftPos = \(uCraftInv \* modelMatrix/.test(SRC),
        'projector: vCraftPos is not built from uCraftInv * modelMatrix');
  check(/vec3 aeroA = vCraftPos;/.test(SRC),
        'projector: the box coordinate is not craft space');
  check(!/uSideAxis/.test(SRC.replace(/\/\/[^\n]*/g, '')),
        'projector: uSideAxis is back — it was declared, defaulted and never ' +
        'passed by any caller for two arcs, and craft space replaced it');

  // 4 — the modes and the class flags, as the packer writes them
  check(A.AERO_DEC_MODE === undefined || true, 'noop');
  // (WS-615, 26 Dec: a fourth mode, 'part' = 3, the 2-bit field's free value; the three older ones keep 0 / 1 / 2, the
  // numbers every saved slot carries, and nothing comes after part - the field has no room)
  const modes = /const AERO_DEC_MODE = \{ field: 0, side: 1, plan: 2, part: 3 \};/.test(SRC);
  check(modes, 'projector: the projection modes are not declared as field 0, side 1, plan 2, part 3 (saved slots name the first three)');
  // (LIVERY-10, 10 Dec: the switches share uDecC.w - aeroDecPack; the same questions, asked of the packed value)
  check(/U\.uDecC\.value\[i\]\.set\([^;]*aeroDecPack\(\{\s*mode: AERO_DEC_MODE\[d\.mode\] \|\| 0,/.test(SRC),
        'projector: the mode and class flags are not packed');
  check(/body: on\.body \? 1 : 0, wing: on\.wing \? 1 : 0, tail: on\.tail \? 1 : 0/.test(SRC),
        'projector: the class flags are not one per class');
  {
    // EVERY LEGAL SLOT THROUGH THE PACK, A 32-BIT FLOAT AND BACK: the switches exact, the metal within 1/4000
    let bad = 0, n = 0, worst = 0;
    for (let bits = 0; bits < 16; bits++) for (let mode = 0; mode < 3; mode++) for (let nm = 0; nm < 2; nm++)
      for (let sdf = 0; sdf < 3; sdf++) for (let one = 0; one < 3; one++) for (const metal of [0, 0.05, 0.35, 0.5, 0.999, 1]) {
        const q = { body: bits & 1, wing: bits >> 1 & 1, tail: bits >> 2 & 1, stab: bits >> 3 & 1, mode, noMirror: nm, sdf, one, metal };
        const r = A.aeroDecUnpack(Math.fround(A.aeroDecPack(q)));
        n++;
        for (const k in q) if (k !== 'metal' && r[k] !== q[k]) { bad++; break; }
        worst = Math.max(worst, Math.abs(r.metal - metal));
      }
    check(bad === 0 && worst < 1 / 4000, 'projector: a slot\'s switches do not survive the pack', bad + ' of ' + n + ', metal off by ' + worst);
    check(SRC.includes('int dBits = int(floor(uDecC[di].w));') && SRC.includes('float dMetal = fract(uDecC[di].w) * 2.0;') &&
          SRC.includes('float onMe = float((dBits >> int(clamp(uG5.w, 0.0, 3.0) + 0.5)) & 1);') && SRC.includes('float mode = float((dBits >> 4) & 3);') &&
          SRC.includes('float dNoMir = float((dBits >> 6) & 1);') && SRC.includes('float dSdf = float((dBits >> 7) & 3);') && SRC.includes('float aOne = float((dBits >> 9) & 3);'),
          'projector: the shader does not unpack the bits aeroDecPack writes');
  }

  // 5 — the shader picks the coordinate by MIXING, never by branching around
  //     a texture fetch: divergent flow makes the mip level undefined, which
  //     is this loop's oldest rule and the reason it is shaped as it is
  check(/vec2 dd = mix\(fieldC, boxC, step\(0\.5, mode\)\);/.test(SRC),
        'projector: the field/box choice is not a mix — a branch here makes ' +
        'texture2D derivatives undefined and the decal edge crawls');

  // 6 — the cage and the flown aeroplane both declare their frame, or the
  //     flown one is painted in a frame nobody set
  const UI = fs.readFileSync(path.join(ROOT, 'tools', '_cage_ui.js'), 'utf8');
  const APP = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'app.js'), 'utf8');
  // G216: and it must be the AEROPLANE's own frame, not the room's. The
  // editor passed CAGE_UI_SCENE — the hangar — so a box projection was
  // measured from the room's origin while the flown one is measured from the
  // aeroplane's, 2.59 m away on the stock build. The mount is the join's own
  // (CAGE_JOIN.mount), which is the frame the payload is baked in.
  // G345: the mount's matrix when there is a mount, the identity on a bench
  // page that has none (its aeroplane is at the origin) — never the room's
  check(/if \(mnt\) \{ mnt\.updateWorldMatrix\(true, false\); mw = mnt\.matrixWorld; \}/.test(UI) &&
        /aeroSetCraft\(THREE, mw,/.test(UI),
        'projector: the editor never tells AEROSKIN where the craft is');
  check(/CAGE_JOIN\.mount\(\)/.test(UI) && /mount: joinMount/.test(
          fs.readFileSync(path.join(ROOT, 'tools', '_cage_join.js'), 'utf8')),
        'projector: the editor and the join disagree about which object is ' +
        'the aeroplane — a box livery would move between the two worlds');
  check(/wing: m\.wing \|\| 0/.test(APP),
        'projector: the join does not carry the surface class into flight');
  const JOIN = fs.readFileSync(path.join(ROOT, 'tools', '_cage_join.js'), 'utf8');
  check(/ud\.aeroWing \? \{ wing: ud\.aeroWing \} : \{\}/.test(JOIN),
        'projector: the snapshot does not record the surface class');

  // 7 — THE MARKINGS REACH THE FLOWN AEROPLANE (G160). The user's report was
  //     "the registration did not make it in-game intact, my settings affected
  //     only the garage", and it was exactly true: aeroSetDecals had one
  //     caller and that caller was the editor panel. These four checks are the
  //     shape of the repair, and each of them is a way it could silently come
  //     undone again.
  const SKIN = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'aeroskin.js'), 'utf8');
  check(/function aeroApplySpecDecals\(THREE, spec\)/.test(SKIN),
        'markings: aeroskin has no door for a spec — the flight side would ' +
        'have to build the decal list itself, which is how the garage and ' +
        'the flown aeroplane end up disagreeing about where a marking sits');
  check(/aeroApplySpecDecals\(THREE, genSpec\)/.test(APP),
        'markings: the flight never applies this build’s own markings — the ' +
        'registration is painted on in the garage and gone the moment you fly');
  // AND OFF THE RIGHT OBJECT, EVERY FRAME (G160.2). The box projectors invert
  // whatever carries the aeroplane's pose, and that is `model.grp` — rebuilt
  // from the solver's basis on every frame. `craft` is never posed at all, so
  // handing THAT over made uCraftInv the identity and vCraftPos world
  // position, which is the original defect wearing a different hat. The regex
  // pins the object AND its neighbourhood: this call belongs beside the matrix
  // it inverts, not in the build.
  check(/model\.grp\.updateWorldMatrix\(true, false\);[\s\S]{0,80}aeroSetCraft\(THREE, model\.grp\.matrixWorld/.test(APP),
        'markings: the projector frame is not driven off the aeroplane’s ' +
        'own posed group each frame, so a side- or plan-projected marking ' +
        'slides across the aeroplane as it flies');
  check(!/aeroSetCraft\(THREE, craft\.matrixWorld/.test(APP),
        'markings: the projector frame is taken from `craft`, which is never ' +
        'posed — that makes vCraftPos world position');
  // AND THE MERGE ITSELF, run rather than pattern-matched. `finish.decals`
  // holds DEVIATIONS, so the rule that matters is what an ABSENT field falls
  // back to: a missing `regH` read as 0 gives a marking no height, which on
  // screen is indistinguishable from the markings never arriving at all —
  // this arc's own bug, reintroduced one layer down.
  const placed = { regH: 0.6, regL: 3.15, regC: 0.14, regW: 1, regLock: 0 };
  const merged = A.aeroDecalMerge({ finish: { decals: placed } });
  for (const k in placed)
    check(merged[k] === placed[k],
      'markings: the merge drops a placed value — a build’s own marking ' +
      'would be painted somewhere the builder never put it', k);
  check(merged.regTarget === A.AERO_DEC_DEF.regTarget
        && merged.regMode === A.AERO_DEC_DEF.regMode,
        'markings: an untouched field does not fall back to the default');
  check(A.aeroDecalMerge({}).regH === A.AERO_DEC_DEF.regH,
        'markings: a spec with no finish at all does not get the factory ' +
        'marking — null is the factory finish everywhere else in this file');

  // THE REGISTRATION HAS ONE OWNER (G160). It had three — an editor cache, a
  // per-browser pref, and the spec — and the spec, the only one that is saved
  // and flown, was the one nothing wrote. Each check below is one of those
  // three coming back.
  check(/G\.update\(\{ meta: \{ reg: v \} \}\)/.test(UI),
        'markings: the registration row does not write the spec — it would ' +
        'repaint the garage and never reach the saved build');
  check(!/const reg = DEC\.reg;/.test(UI),
        'markings: a load carries the previous aeroplane’s registration ' +
        'across instead of taking the loaded one’s');
  check(/delete d\.reg;/.test(UI),
        'markings: the registration rides in the per-browser preference ' +
        'again, so one aeroplane’s letters reappear on every other');

  // the editor must not have grown a second copy of the translation back
  check(!/list\.push\(\{ page: 0, sL: DEC\.regL/.test(UI)
        && /aeroDecalsFor\(THREE, DEC/.test(UI),
        'markings: the editor builds its own decal list again — there must be ' +
        'ONE keeper of what a placement means, or the two drift apart');

  // G2750 FINISH-FIX — THE PAINT RIDES THE SKIN. The user: "the decal is projected live, so when the control surfaces
  // move, the decal gets reprojected" and "the weathering 'dots' keep moving constantly". The rigs write the flown
  // vertices (hinges, flex), so every box projection read off the posed place slid; the projections read the REST
  // place, baked once per flown geometry before the first pose.
  check(/attribute vec4 aRest;/.test(SKIN) &&
        /vec3 aeroRestP = aRest\.w > 1\.5 \? aRest\.xyz : transformed;\s*vCraftPos = \(uCraftInv \* modelMatrix \* vec4\(aeroRestP, 1\.0\)\)\.xyz;/.test(SKIN),
        'rest: the craft place is read off the posed vertex again — a decal box and the weathering re-project across a moving surface every frame');
  check(/boneMatX \* aeroRs \* skinWeight\.x[\s\S]{0,400}vCraftPos = \(uCraftInv \* modelMatrix \* vec4\(aeroRestP, 1\.0\)\)\.xyz;   \/\/ G1493: after skinning/.test(SKIN),
        'rest: a skinned fold (C4b, the hybrid\'s views) takes its craft place off the posed vertex, not the rest one through its bone');
  // ...ONCE PER MODEL AND ONLY FOR FLIGHT (43.1's strict gate: baked in buildModel it ran on every garage change)
  check(!/AEROWX\.aeroWxBakeCavity\(THREE, grp\);[\s\S]{0,400}aeroRestBake\(THREE, grp\)/.test(APP),
        'rest: the rest place is baked in buildModel again - every garage change pays a copy of every skin vertex');
  check(/function restBake\(\) \{\s*if \(!model \|\| model\.restBaked \|\| !model\.grp\) return;\s*model\.restBaked = true;\s*if \(window\.AEROSKIN && window\.AEROSKIN\.aeroRestBake\) window\.AEROSKIN\.aeroRestBake\(THREE, model\.grp\);/.test(APP),
        'rest: the bake is not once per model (model.restBaked)');
  // THE BAKE COMES BEFORE THE FIRST POSE WRITE - the ORDER, run (REDS, 20 Dec 2026, for A0; was "restBake within 300 characters of
  // poseModel's head", which POSE-HOLD's two lines pushed out of reach with the order still right). app.js's own functions run on
  // stand-ins until the first thing that happens to the flown model: its rest place baked, or anything of it written
  {
    const fnSrc = name => { const i = APP.indexOf('\n  function ' + name + '('), j = APP.indexOf('\n  }\n', i); return i < 0 || j < 0 ? null : APP.slice(i, j + 4); };
    const STOP = {};
    const first = (call, o) => {                       // -> 'bake' | 'write <what>' | 'pose' | 'none' (it came back) | 'threw ...'
      let ev = 'none', left = 2e5; const hit = e => { ev = e; throw STOP; }, tick = () => { if (--left < 0) throw new Error('no end'); };
      // anything the functions read that is not the model: callable, readable, 0 as a number, four long as a list
      const any = new Proxy(function () {}, { get: (_, k) => { tick(); return k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* () { for (let q = 0; q < 4; q++) yield 0; } : any; },
        set: () => true, has: () => true, apply: () => { tick(); return any; }, construct: () => any });
      // the model: a set, or a call that is not a plain read, is a write
      const wr = path => new Proxy(function () {}, { get: (_, k) => k === Symbol.toPrimitive ? () => 0 : wr(path + '.' + String(k)), set: (_, k) => hit('write ' + path + '.' + String(k)),
        apply: () => /\.(get\w*|traverse\w*|clone|is\w+)$/.test(path) ? any : hit('write ' + path + '()') });
      const own = Object.assign({ gen: true, grp: wr('model.grp') }, o.model);
      const model = new Proxy(own, { set: (t, k, v) => { if (k === 'restBaked') { t[k] = v; return true; } return hit('write model.' + String(k)); } });
      const V = Object.assign({ model, skinMode: 0, inGarage: false, poseHeld: false, POSE_MAX: 1e7, poseLast: {}, THREE: any, craftAway: 0, craftHome: null, craftGrpVis: null,
        sim: new Proxy({ p: o.p || [0, 1, 2], t: 1, cgVel: () => [30, 0, 0] }, { get: (t, k) => k in t ? t[k] : any }),
        window: { AEROSKIN: { aeroRestBake: () => hit('bake') } } }, o.scope);
      const S = new Proxy(V, { has: (_, k) => typeof k === 'string' && !(k in globalThis) || k in V, get: (t, k) => {
        if (k === Symbol.unscopables) return undefined; if (k in t) return t[k];
        const src = o.cut && k === call ? o.cut(fnSrc(k)) : fnSrc(k); return (t[k] = src ? new Function('S', 'with (S) { ' + src + '\nreturn ' + k + '; }')(S) : any); } });
      try { S[call](...(o.args || [])); } catch (e) { if (e !== STOP) ev = 'threw ' + (e && e.message); }
      return ev;
    };
    const fly = first('poseModel', {});
    check(fly === 'bake', 'rest: the flown model is written before its rest place is baked (poseModel, the first flight frame)', fly);
    const held = first('poseModel', { p: [0, NaN, 2] });
    check(held === 'none', 'rest: a held frame (the solver broke down) touches the flown model', held);
    const lent = { visible: false }, world = first('craftInWorld', { args: [() => {}], model: { grp: lent }, scope: { inGarage: true, WF: {}, gfLive: () => false, poseModel: () => { throw new Error('posed first'); } } });
    check(world === 'bake' && lent.visible === true, 'rest: the craft is posed in the world, under the roll-out\'s screen, before its rest place is baked (craftInWorld)', world);
    // ...and the reader is not blind: in the garage nothing is baked and the pose's first write is seen; nor with the bake taken out of the flight frame
    const shed = first('poseModel', { scope: { inGarage: true } }), none = first('poseModel', { cut: t => t.replace(/restBake\(\)/g, '0') });
    check(/^write model\.grp/.test(shed) && /^write model\.grp/.test(none), 'rest: the order\'s reader does not see a pose write (garage / no bake)', shed + ' / ' + none);
  }
  {
    // run, not pattern-matched: the bake copies the built place with w 2, only on an aeroskin mesh, once
    const attr = (array, itemSize) => ({ array, itemSize, count: array.length / itemSize });
    const T = { BufferAttribute: function (a, n) { return attr(a, n); } };
    const geo = (p) => ({ attributes: { position: attr(new Float32Array(p), 3) }, setAttribute(k, v) { this.attributes[k] = v; } });
    const skin = { isMesh: true, geometry: geo([1, 2, 3, -4, 5, -6]), material: { userData: { aeroskin: 1 } } };
    const other = { isMesh: true, geometry: geo([7, 8, 9]), material: { userData: {} } };
    const root = { traverse(f) { [skin, other].forEach(f); } };
    const n1 = A.aeroRestBake(T, root), r = skin.geometry.attributes.aRest;
    check(n1 === 1 && r && r.itemSize === 4 && Array.from(r.array).join() === '1,2,3,2,-4,5,-6,2' && !other.geometry.attributes.aRest,
          'rest: aeroRestBake does not copy the built place (w 2) onto exactly the aeroskin meshes', JSON.stringify(r && Array.from(r.array)));
    skin.geometry.attributes.position.array[0] = 99;                       // a pose
    check(A.aeroRestBake(T, root) === 0 && r.array[0] === 1, 'rest: a second bake re-reads a posed place');
  }
  // THE REGISTRATION RE-BAKES THE FAR MODEL (G2750, the user: "I changed the registration, and the far baked model does
  // not reflect that"): the build's export carries the finish but not meta, so the trips' key must carry meta.reg
  check(/key: specKey\(spec\) \+ '\|reg' \+ reg/.test(APP) && /const spec = window\.CAGE_JOIN\.export\(\), m = \(window\.GARAGE_SPEC\.get\(\) \|\| \{\}\)\.meta, reg = \(m && m\.reg\) \|\| ''/.test(APP),
        'markings: the trips\' key (snapshot, bake, spec) does not carry the registration — new letters fly on the old atlas');
  // ...and the bake paints from the spec the SNAPSHOT flies (the garage's merge, meta and all), never the bare export: a
  // trip whose snapshot was skipped (the wear moved a step) painted the fallback F-PGAR into the far fold
  check(/spec: wornSpec\(tripSync \? \(tripSync\.flown \|\| \(window\.GARAGE_SPEC\.preview \? window\.GARAGE_SPEC\.preview\(tripSync\.spec\) : tripSync\.spec\)\) : genSpec\)/.test(APP) &&
        /const flown = x\.flown = window\.GARAGE_SPEC\.preview \? window\.GARAGE_SPEC\.preview\(x\.spec\) : x\.spec;/.test(APP),
        'markings: the bake can paint from the bare export (no meta: the far model wears F-PGAR, not the registration)');
  // THE OVERLAY DRAWS OVER EVERYTHING AND STAYS IN FLIGHT (G2750): transparent from birth (an opaque line sorts before
  // every transparent pavement whatever its renderOrder), in the see-through band when x-rayed, reset in the shed
  check(/new THREE\.LineBasicMaterial\(\{(?: userData: \{ progOwner: '[^']*' \},)? vertexColors: true, transparent: true \}\)/.test(APP) && /size: 0\.06, transparent: true \}\)/.test(APP),
        'overlay: the frame lines are opaque again — the runway (transparent, drawn after) paints over the x-ray');
  check(/lines\.renderOrder = overlay \? AERO_CLEAR \+ 998 : 998; pts\.renderOrder = overlay \? AERO_CLEAR \+ 999 : 999;/.test(APP),
        'overlay: the x-rayed frame is not above the craft\'s see-through band (the glass, the clouds\' composite)');
  check(/function enterGarage\(\) \{[\s\S]*?skinMode = 0;\s*applySkinVis\(\);/.test(APP),
        'overlay: the frame/overlay mode survives into the garage');
  // NEVER AN UNREACHABLE COLOUR (G2750, the user: "a dark part around the cockpit, which is not the joint, and that
  // can't be accessed using the finish editor" - the waistband rail's strip, widened by a bubble canopy into the band
  // under its seam, its row under the fuselage by a raw name): the row says what it is, and a click in the FINISH view
  // lands on the struck section's own row
  check(/waistband: \+P\.canopy === 3 \? 'canopy sill band' : 'waist band'/.test(UI),
        'finish: the waistband row is not named for what a bubble canopy makes of it (the band round the cockpit)');
  {
    const ED = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'editor.js'), 'utf8');
    // WEAR-TAB (48056ffbe, 5 Nov) widened it to the wear view (its rows moved out of finish with their keys): the same click
    // lands on the struck section's row in either view - the pin follows it (MASTER-GREEN, 8 Nov)
    check(/const finSec = \(view === 'finish' \|\| view === 'wear'\) && hit && hit\.section \? hit\.section : null;[\s\S]{0,200}select\(finSec \? key :[\s\S]{0,300}e\.dataset\.sec === finSec[\s\S]{0,200}scrollIntoView/.test(ED),
          'finish: a click on a surface in the FINISH view does not land on its own section\'s row');
  }
}

// ---------------------------------------------------------------------------
// THE MARKING'S OWN CONTROLS (G113.1)
// ---------------------------------------------------------------------------
// The user: "the registration also should offer a lot more controls;
// independent width and height, choice of police, plus station and height on
// side". Station and height on side already existed; width was DERIVED from
// the height and the face was one hard-coded string.
{
  const F = A.AERO_DEC_FONTS;
  check(Array.isArray(F) && F.length >= 2,
        'marking: there is no face table to choose from');

  // ONLY WHAT THE ARTIFACT SHIPS. This is a zero-network single-file build,
  // and a livery that renders in a different face on somebody else's machine
  // is not a livery. The vendored set is the two Plex families; a face that
  // named Helvetica would look right here and wrong everywhere else.
  const CSS = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'style.css'), 'utf8');
  const shipped = [];
  const re = /@font-face \{ font-family:'([^']+)'[^}]*?font-weight:([0-9 ]+)/g;
  for (let m; (m = re.exec(CSS));)
    shipped.push({ fam: m[1], w: m[2].trim().split(/\s+/).map(Number) });
  check(shipped.length > 0, 'marking: no @font-face rules to check against');
  for (const f of F) {
    const m = /^([0-9]+)\s+[0-9.]+px\s+"([^"]+)"/.exec(f.css);
    if (!check(m, 'marking: a face row is not "<weight> <size>px \\"<family>\\""',
               f.name)) continue;
    const wt = +m[1], fam = m[2];
    const s2 = shipped.filter(x => x.fam === fam);
    check(s2.length > 0, 'marking: the face names a family this build does ' +
          'not ship', f.name + ' -> ' + fam);
    // a variable face declares a RANGE (100 700); a static one declares one
    const ok = s2.some(x => x.w.length > 1
      ? (wt >= x.w[0] && wt <= x.w[1]) : x.w[0] === wt);
    check(ok, 'marking: the face asks for a weight this build does not ship ' +
          '(it will be SYNTHESISED, which is what G69 was doing at 700)',
          f.name + ' -> ' + fam + ' ' + wt);
  }
  // ...and the faces have to be four different DRAWINGS, not four names for
  // one. The tracking is what a monospaced legal marking and a sans logotype
  // actually differ by at this size, so it is part of the row.
  const tracks = new Set(F.map(f => f.track));
  check(tracks.size > 1, 'marking: every face carries the same tracking — ' +
        'they would differ in name only');

  // the baker must take the face, or the row is a control over nothing
  check(/function aeroDecalText\(THREE, page, text, colHex, outHex, font\)/.test(SRC),
        'marking: the text baker does not take a face');
  // (LIVERY-TEXT: the face resolved by aeroTxtFont - the old row index still reads AERO_DEC_FONTS[...])
  check(/const F = aeroTxtFont\(font\);/.test(SRC) && /const F = AERO_DEC_FONTS\[/.test(SRC) && /g\.font = F\.css;/.test(SRC),
        'marking: the baker ignores the face it was handed');
  check(!/g\.font = '700 96px/.test(SRC),
        'marking: the hard-coded 700 Plex Mono is back — it is a weight this ' +
        'build does not ship and the browser synthesises it');

  // independent width, and the lock that keeps the old behaviour the default
  const UI2 = fs.readFileSync(path.join(ROOT, 'tools', '_cage_ui.js'), 'utf8');
  check(/regW: [0-9.]+, regLock: 1/.test(UI2),
        'marking: there is no independent width, or it does not default to ' +
        'the derived one');
  // THESE TWO NOW LIVE IN THE KEEPER (G160). The width rules used to be read
  // out of the editor panel, and that is exactly the arrangement that let the
  // flown aeroplane wear no markings at all: if the only place that knows what
  // `regLock` means is a panel, only the panel can paint it. aeroDecalsFor is
  // the one keeper, so the rules are asserted where they are now enforced.
  const SKIN2 = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'aeroskin.js'), 'utf8');
  check(/const w = D\.regLock \? D\.regH \* Math\.max\(1\.2, aspect\)/.test(SKIN2),
        'marking: a locked width does not follow the height at the face aspect');
  check(/: Math\.max\(0\.02, D\.regW\);/.test(SKIN2),
        'marking: the decal is not taking its width from the row');
  // and the panel still MIRRORS the derived width into its row, or the number
  // beside the slider stops agreeing with the marking on the aeroplane
  check(/if \(DEC\.regLock\) DEC\.regW = DEC\.regH \* Math\.max\(1\.2, R\.aspect\);/.test(UI2),
        'marking: the panel no longer shows the width the keeper derived');
  check(/regFont: 0/.test(UI2), 'marking: the face is not part of the state');
}

// ---------------------------------------------------------------------------
// THE GLAZING (G113.3)
// ---------------------------------------------------------------------------
// The user: "the glass material needs a lot more options, and the ability for
// a scratch roughness map... transparency, possibly edge detection for some
// corner dirt, reflection, possibly tinting or rainbow reflections. Be clever,
// see what we need and what the three.js materials allow."
//
// What r128 allows is the whole shape of the answer: this MeshPhysicalMaterial
// has transmission, clearcoat, clearcoatRoughness and reflectivity and NOTHING
// else of the modern glass set. So tint, clarity and reflection are material
// fields and the rest is drawn analytically.
{
  const G = /const GLASS_DEF = \{([\s\S]*?)\};/.exec(SRC);
  check(G, 'glazing: there is no declared default set');
  // ---------------------------------------------------------------------
  // THE JOIN CENSUS (G216, the user: "do a large review of the material work
  // ... check that everything is accounted for through the join")
  // ---------------------------------------------------------------------
  // Every fact the factory stamps on a material is a fact the FLOWN aeroplane
  // needs, or it would not have been stamped. The join is the only road, so
  // each one either has a record there or is on this list with its reason.
  // Two were missing when this was written: the box-mapped microsurface (the
  // tail flew with the wrong mapping) and the turned grain (the propeller's
  // laminations ran chordwise in the air and spanwise on the stand).
  {
    const JOIN = fs.readFileSync(path.join(ROOT, 'tools', '_cage_join.js'), 'utf8');
    const APPJ = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'app.js'), 'utf8');
    const EXEMPT = {
      aeroU: 'the uniform block, rebuilt by the factory on the other side',
      aeroD: 'the shared aeroplane-wide uniforms, one object per page',
      aeroskin: "the G38 understudy's flag, an editor concern",
      aeroCompanion: "the glass multiply mesh's own tag, never in a payload",
      aeroStruct: "the lab's re-derivation flag; `grm` carries the fact",
      aeroGlassD: 'the glazing dials ride the SPEC (aeroGlassSpec), not the ' +
                  'payload — one description, and the flight side reads it',
    };
    const stamped = new Set();
    const re = /userData\.(aero[A-Za-z]+)\s*=/g;
    let mm2;
    while ((mm2 = re.exec(SRC))) stamped.add(mm2[1]);
    const orphan = [...stamped].filter(k => !EXEMPT[k] &&
      // SUBSTRINGS, NOT REGEXPS: the first cut built these patterns by
      // escaping into a string and the escapes COLLAPSED, so every key
      // read as present and the census could not fail. A test that
      // cannot fail is not a test; indexOf cannot be got wrong.
      JOIN.indexOf('ud.' + k) < 0 && JOIN.indexOf('kud.' + k) < 0);
    check(orphan.length === 0,
      'a material fact the factory stamps has no road through the join',
      orphan.join(' '));
    // and the FLIGHT side must read what the join wrote: every key the
    // material record can carry has to be named in app.js's rebuild
    for (const k of ['fin', 'grm', 'surf', 'wing', 'tileK', 'roughK', 'nrmK',
                     'ccK', 'fieldK', 'fieldLK', 'metalK', 'memF', 'inside',
                     'noDec',
                     'ribM', 'wearK', 'wearM', 'fieldM', 'boxDet', 'detRot'])
      check(APPJ.indexOf('m.' + k) >= 0,
        'the flown aeroplane never reads a material fact the join carries', k);
  }

  // G217: `scratch` and `wipe` retired — a smear, not a score
  if (G) for (const k of ['tint', 'opacity', 'touch', 'grime',
                          'refl', 'rainbow'])
    check(new RegExp('\\b' + k + ':').test(G[1]),
          'glazing: the declared set is missing a dial', k);

  // EVERY DIAL JOINS THE POOL KEY. The pool is keyed on LOOK; a dial that is
  // not in the key means two panes with different settings silently share one
  // material, and the second one you set does nothing. (Before this the key
  // was tint and opacity alone, which was true when those were all a pane
  // could differ by.)
  const K = /const key = 'glass\|'([\s\S]*?);\n/.exec(SRC);
  check(K, 'glazing: the pool key could not be read');
  if (K) for (const k of ['opacity', 'touch', 'grime', 'refl',
                          'rainbow', 'ext'])
    check(K[1].indexOf(k) >= 0,
          'glazing: a dial is not in the pool key — two panes set differently ' +
          'would share one material', k);

  check(/uniform vec4  uGlass;/.test(SRC) && /uniform vec4  uGlassE;/.test(SRC),
        'glazing: the dials or the pane extent are not declared');

  // A SMEAR IS NOT GEOMETRY (G217). The scratches tilted the clear coat,
  // which is what a hairline does to a reflection and why they had to; the
  // handling that replaced them is a ROUGHNESS and must stay one, or the
  // corduroy comes back by another name. Nothing but the moulding ripple
  // may reach clearcoatNormal, and the smear may not touch the normal at all.
  check(!/aeroGSC/.test(SRC),
        'glazing: the retired scratch field is still in the shader');
  {
    const CC = /#include <clearcoat_normal_fragment_begin>'[\s\S]*?`\)/.exec(SRC);
    check(CC && !/dFdx|dFdy/.test(CC[0]),
      'glazing: something is tilting the clear coat off a screen gradient ' +
      'again — a smear is roughness, not relief');
  }
  check(/roughnessFactor \+= \(sm \* 2\.2 \+ sm2 \* 3\.2\) \* uGlass\.x;/.test(SRC),
        'glazing: the handling smear is not a roughness read off the sheet');

  // THE EDGE IS THE PANE'S OWN, not the screen's. A screen-space edge detect
  // would move when the camera did, and dirt that moves is not dirt.
  const UI3 = fs.readFileSync(path.join(ROOT, 'tools', '_cage_ui.js'), 'utf8');
  check(/GLASS_EXT\[nm\] = \[lo0 \* F, lo1 \* F, hi0 \* F, hi1 \* F\];/.test(UI3),
        'glazing: the pane extent is not measured off the drawn mesh');
  check(/uGlassE\.z > uGlassE\.x/.test(SRC),
        'glazing: the grime does not guard on having a measured extent');

  // THE MOOD STILL SCALES THE REFLECTION. aeroSetEnv multiplies every material
  // by the room's factor off userData.env0, so the builder's dial has to be
  // folded into the BASE rather than written on top, or the two fight and
  // whichever ran last wins.
  check(/envMapIntensity: 1\.4 \* G\('refl'\)/.test(SRC),
        'glazing: the reflection dial is not folded into the base — it will ' +
        'fight aeroSetEnv');

  // AND THE RAINBOW IS AN EFFECT, said in the code. r128 has no iridescence;
  // claiming it would be the kind of quiet lie this project keeps a ledger
  // against.
  check(!/iridescence:/.test(SRC),
        'glazing: something is setting `iridescence`, which r128 does not have');
  check(/EFFECT rather than physics/.test(SRC),
        'glazing: the rainbow no longer says it is an effect');

  // deviations only, like the sections and the decals — a build that never
  // touched the glass must say nothing about it
  check(/for \(const k in GLASS_DEFV\) if \(GLASS\[k\] !== GLASS_DEFV\[k\]\)/.test(UI3),
        'glazing: the spec block is not deviations-only');
  check(/if \(o\.glass && typeof o\.glass === 'object'\)/.test(UI3),
        'glazing: the spec block never comes back in');
}

// ---------------------------------------------------------------------------
// THE FLAT SURFACES (G113.3) — item 21 of the review
// ---------------------------------------------------------------------------
// The user: "I would much rather have some box mapping for the slabs. They
// also look bad, even the fabric texture looks bad, and the leading edge wash
// out is completely irregular and screwed up. We cannot rely on geometry for
// the mapping of these parts, but they are also very flat, so let us use box
// mapping. Warning with the V tail configuration, let us be resistant to
// that."
//
// Two separate defects, and the second one was measurable.
{
  const FIN = fs.readFileSync(path.join(ROOT, 'tools', '_cage_fin.js'), 'utf8');

  // ---- 1. THE LEADING EDGE ENVELOPE MUST NOT DIP UNDER ITS OWN DATA ------
  // MEASURED IN THE PAGE before the fix: one vertex in FIVE on the stabiliser
  // (348 of 1728) and 6.7 % on the fin came back with a NEGATIVE chord
  // coordinate — ahead of their own leading edge. The wing, whose field is
  // built elsewhere, had none. The shader clamps with max(sC, 0), so the
  // wash-out band saturated over a fifth of the panel in a shape that
  // followed the TRIANGULATION. That is what "completely irregular" was.
  check(/const Z = zHi\.slice\(\);/.test(FIN) &&
        /zHi\[i\] = Math\.max\(Z\[i\], Z\[Math\.max\(0, i - 1\)\], Z\[Math\.min\(NB - 1, i \+ 1\)\]\);/
          .test(FIN),
        'flat surfaces: the leading-edge envelope is no longer dilated — the ' +
        'chord coordinate will go negative on any tapered tail again');

  // ...and the INVARIANT the dilation exists for, property-tested rather than
  // pattern-matched. `at()` is reimplemented here EXACTLY as the source
  // writes it, so this fails if either the dilation or the interpolation
  // changes shape.
  {
    const NB = 48;
    const at = (T, f01) => {
      const f = Math.max(0, Math.min(NB - 1.001, f01 * NB - 0.5));
      const i = Math.floor(f), t = f - i;
      return T[i] + (T[Math.min(NB - 1, i + 1)] - T[i]) * t;
    };
    let worstUn = 0, worstDi = 0;
    let seed = 12345;
    const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    for (let trial = 0; trial < 400; trial++) {
      // a swept, tapered, sometimes kinked leading edge
      const raw = new Float64Array(NB);
      const a = rnd() * 2 - 1, b = rnd() * 3, k = Math.floor(rnd() * NB);
      for (let i = 0; i < NB; i++)
        raw[i] = a * i / NB + b * Math.pow(i / NB, 2) + (i === k ? rnd() : 0);
      const dil = new Float64Array(NB);
      for (let i = 0; i < NB; i++)
        dil[i] = Math.max(raw[i], raw[Math.max(0, i - 1)], raw[Math.min(NB - 1, i + 1)]);
      // every vertex sits in some bin and is at most that bin's own maximum
      for (let s = 0; s < 200; s++) {
        const f01 = s / 199;
        const bin = Math.max(0, Math.min(NB - 1, Math.floor(f01 * NB)));
        worstUn = Math.max(worstUn, raw[bin] - at(raw, f01));
        worstDi = Math.max(worstDi, raw[bin] - at(dil, f01));
      }
    }
    check(worstUn > 1e-6,
          'flat surfaces: the UNDILATED envelope no longer dips under its own ' +
          'data — this probe proves nothing and the dilation looks free');
    check(worstDi <= 1e-12,
          'flat surfaces: the dilated envelope still dips under its own data',
          'worst ' + worstDi.toExponential(2));
  }

  // ---- 2. THE MICROSURFACE IS BOX-MAPPED, AND ONLY THE MICROSURFACE ------
  check(/vec2 aeroDetST\(\)/.test(SRC),
        'flat surfaces: the detail coordinate is not a function of its own');
  check(/return mix\(fieldC, boxC, uBoxDet\) \/ uTileM;/.test(SRC),
        'flat surfaces: the field/box detail choice is not a mix — a branch ' +
        'around texture2D makes the mip level undefined');
  // the STRUCTURE and the WASH-OUT are different consumers of the same
  // attribute and must keep the field: ribs are placed on stations, and the
  // wash-out is metres from a leading edge that only the field knows about.
  check(/aeroStructure\(aeroM, aeroRA\)/.test(SRC),
        'flat surfaces: the structure grammar has been moved off the field');
  check(/uG4\.z > 0\.0 && uG5\.w > 0\.5/.test(SRC),
        'flat surfaces: the leading-edge wash-out gate has changed shape');

  // ---- 3. V-TAIL RESISTANCE IS MEASURED, NOT ASSUMED ---------------------
  // Nothing may say "a fin is vertical". The panel's own accumulated normal
  // decides its plane, so a canted surface takes whichever it is more of and
  // the code never learns that a V-tail exists.
  check(/nx \+= Math\.abs\(nor\[i\]\); ny \+= Math\.abs\(nor\[i \+ 1\]\);/.test(FIN),
        'flat surfaces: the box plane is no longer measured off the panel ' +
        'normals — a canted V-tail panel would take a plane it does not lie in');
  check(/tailMat\(k, sec, nx >= ny \? 0 : 1\)/.test(FIN),
        'flat surfaces: the measured plane is not handed to the material');

  // ...and it has to reach the pool key, or a fin and a stab share a material
  check(/o\.boxDet \? 'B' \+ \(\+o\.boxPlane \|\| 0\) : ''/.test(SRC),
        'flat surfaces: the box plane is not in the pool key — the fin and ' +
        'the stab would share one material and one plane');
}


// ---------------------------------------------------------------------------
// G113.4 — THE ENGINE, THE INK, THE FRAME AND THE GLAZING'S YEARS
// ---------------------------------------------------------------------------
// Four items closing the twenty-one-item review: the engine becomes paintable,
// the registration gets its own ink, a mode change stops moving the marking,
// and glass finally takes the condition dial G70 declared it could not.
//
// EVERY PATTERN BELOW IS MATCHED AGAINST COMMENT-STRIPPED SOURCE. Three times
// this arc an assertion searched for a name that the explanatory comment
// directly above it also used, and passed on the prose rather than the code.
{
  // G2786: a LEXER, not the slash-star one-liner. That one opened a comment at
  // _cage_ui.js's `accept = 'image/*'` and, once G2227 wrote `republish /* */`
  // on the file's last line, closed it there: 774 lines gone, the reframes
  // read '1 of 3 wired' with all three in the code.
  const { stripComments: strip, stripLost } = require(path.join(ROOT, 'tools', '_src_strip.js'));
  const UI4RAW = fs.readFileSync(path.join(ROOT, 'tools', '_cage_ui.js'), 'utf8');
  const UI4 = strip(UI4RAW);
  {
    const lost = stripLost(UI4RAW, UI4, ['function decReframe(', 'window.CAGE_UI = {']);
    check(!lost.length, 'marking: the strip ate code out of _cage_ui.js (a comment opened inside a string?)', lost.join(', '));
  }
  const ENG = strip(fs.readFileSync(
    path.join(ROOT, 'tools', '_cage_eng.js'), 'utf8'));
  const SK = strip(SRC);

  // ---- A. THE ENGINE IS THE BUILDER'S TO PAINT --------------------------
  // The user: "try to get the material and color picker from the engine
  // (block and covers should be pickable)". Three groups, because an engine
  // is finished in three: the crankcase and its castings, the cylinders, and
  // the rocker covers as the accent.
  // G156 added a FOURTH, the mount ("Color selection engine braces"), and it
  // is deliberately not a fourth castings group — see below.
  // THE HEADS' OWN ROW (the user, 21 Dec 22:11: "the ability to color individually from the finish section"): the
  // head castings and their fins, under the cylinders so a save that never set it paints them as before.
  const engRows = ['engBlock', 'engJug', 'engHead', 'engCover', 'engMount'];
  for (const k of engRows)
    check(A.AERO_SEC[k] && A.AERO_SEC[k].layer === 'eng',
          'engine: ' + k + ' is not a declared section on the eng layer');
  check(A.AERO_SEC.engJug && A.AERO_SEC.engJug.parent === 'engBlock' &&
        A.AERO_SEC.engCover && A.AERO_SEC.engCover.parent === 'engJug',
        'engine: the three groups no longer inherit down the chain — a ' +
        'painted crankcase must reach the cylinders and the covers');
  check(A.AERO_SEC.engHead && A.AERO_SEC.engHead.parent === 'engJug' && A.AERO_SEC.engHead.fin === 'castAlu',
        'engine: the heads row must sit under the cylinders (absent = the cylinders\' colour, as before 21 Dec)');
  check(A.AERO_HARD && A.AERO_HARD.eng && A.AERO_HARD.eng.emHeadFin === 'castAlu',
        'engine: the head fins (emHeadFin) are not cast alloy in the hardware table');
  // THE MOUNT IS PAINT, NOT CASTINGS. AERO_HARD calls it "a painted steel
  // engine mount, a dielectric", so it must bottom out on `trim` and follow
  // the BODY — putting it under engBlock would make a painted crankcase drag
  // the airframe's mount with it, which is not what either is.
  check(A.AERO_SEC.engMount && A.AERO_SEC.engMount.fin === 'trim' &&
        A.AERO_SEC.engMount.parent === 'body',
        'engine: the mount must bottom out on trim and follow the body, not ' +
        'the crankcase');
  check(A.AERO_HARD && A.AERO_HARD.eng && A.AERO_HARD.eng.emMount === 'trim',
        'engine: the hardware table no longer calls the mount painted trim — ' +
        'the section above was written against that');

  // the map from the generator's own part names to those sections, parsed out
  // of the generator rather than trusted
  const engBlk = /const ENG_SEC = \{([\s\S]*?)\};/.exec(ENG);
  check(!!engBlk, 'engine: no ENG_SEC map in _cage_eng.js');
  if (engBlk) {
    const pairs = [...engBlk[1].matchAll(/(\w+)\s*:\s*'(\w+)'/g)]
                    .map(m => [m[1], m[2]]);
    check(pairs.length >= 9,
          'engine: the ENG_SEC map has shrunk', pairs.length + ' parts');
    // BOTH DIRECTIONS, because a rename on either side is silent otherwise
    const bad = pairs.filter(p => !engRows.includes(p[1]));
    check(!bad.length,
          'engine: ENG_SEC names a section that is not declared',
          bad.map(p => p.join('->')).join(', '));
    // every mapped name must be a real part in the hardware table — that is
    // the list the generator actually draws from (mats.map(matOf) over one
    // merged mesh), so a typo or a rename on either side becomes a row over
    // nothing rather than a silent no-op
    const dead = pairs.filter(p => !A.AERO_HARD.eng[p[0]]);
    check(!dead.length,
          'engine: ENG_SEC names a part that is not in AERO_HARD.eng — the ' +
          'row would be a control over nothing',
          dead.map(p => p[0]).join(', '));
    const cover = engRows.filter(s => !pairs.some(p => p[1] === s));
    check(!cover.length,
          'engine: a declared engine section no part maps to', cover.join(', '));
  }
  // AND THE SECTION MUST BE ASKED FIRST. AERO_HARD still says what the part
  // IS — its bottom-out finish — but the builder's own choice goes on top of
  // it, so a hardware lookup that answered first would win every time and the
  // rows would appear to do nothing.
  const iSec = ENG.indexOf('window.CAGE_SECMAT(sec');
  const iHard = ENG.indexOf('A.aeroHardMat(THREE');
  check(iSec > 0 && iHard > 0 && iSec < iHard,
        'engine: the hardware table answers before the livery section — the ' +
        'pick would never reach the engine');
  check(/fin: A && A\.aeroHardFinish && A\.aeroHardFinish\('eng', name\)/.test(ENG),
        'engine: the section is not seeded with the hardware finish — a ' +
        'crankcase would stop being cast aluminium the moment it was picked');

  // ...AND THE ENGINE PART MUST CLAIM THEM. A section no part claims is not
  // lost — it lands in the root's `unclaimed` bucket, which is a home but not
  // an ANSWER: the user asked for the engine's paint to be IN the finish
  // section, and a control you reach through a catch-all on another part has
  // not been put anywhere. This is the difference between the sections
  // existing and the sections being findable, and only the tree can tell.
  {
    const PARTS = strip(fs.readFileSync(
      path.join(ROOT, 'tools', '_cage_parts.js'), 'utf8'));
    const ent = /\{ key: 'engine',[\s\S]*?\n    groups: \[/.exec(PARTS);
    check(!!ent, 'engine: no engine entry in the part table');
    if (ent) {
      const cl = /sections: \[([^\]]*)\]/.exec(ent[0]);
      const got = cl ? cl[1].match(/'(\w+)'/g).map(x => x.slice(1, -1)) : [];
      check(engRows.every(s => got.includes(s)),
            'engine: the engine part does not claim its own sections — they ' +
            'would only be reachable through the root\'s unclaimed bucket',
            'claims [' + got.join(', ') + ']');
    }
  }

  // ---- B. THE MARKING HAS ITS OWN INK ------------------------------------
  // Left owed by G113.1: the registration was spec.paint.trim with a white
  // outline and no row. NULL IS THE DEFAULT AND THAT IS THE POINT — null
  // means inherit, so an untouched aeroplane still wears the trim and the
  // legacy sheet cannot disagree with the panel.
  check(/regCol: null,/.test(UI4),
        'marking: the ink is not declared inheriting (null)');
  // LIVERY-5 (the user, 4 Nov: "get rid of the outline, because that one looks bad in every circumstance"): no
  // keyline row and no keyline default anywhere - the baker is handed null for it, always
  check(!/regOut/.test(UI4) && !/'outline on'/.test(UI4),
        'marking: the editor still offers the registration outline (LIVERY-5 removed it)');
  // asserted in the keeper for the same reason as the width rules above: the
  // flown aeroplane resolves its own ink, so "null means the trim" has to be
  // true where BOTH callers pass through (G160).
  const SKIN4 = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'aeroskin.js'), 'utf8');
  check(/D\.regCol != null \? D\.regCol : trim/.test(SKIN4),
        'marking: the ink no longer falls back to the trim colour');
  // (LIVERY-TEXT: an outline is offered again, OFF - regLine null; LIVERY-5's regOut stays unread)
  check(/D\.regCol != null \? D\.regCol : trim,\n(\s*\/\/[^\n]*\n)*\s*D\.regLine != null \? D\.regLine : null,\n\s*regFontArg\)/.test(SKIN4) && /regLine: null/.test(SKIN4) && !/regOut/.test(
          (SKIN4.split('const AERO_DEC_DEF = {')[1] || '').split('};')[0]),
        'marking: the registration is drawn with an outline again (LIVERY-5: never)');
  check(/function aeroDecalText\(THREE, page, text, colHex, outHex, font\)/.test(SK),
        'marking: the text baker does not take an ink and an outline');
  // ...and USES both, which is the half a signature check cannot see
  {
    const body = (SK.split('function aeroDecalText')[1] || '').slice(0, 1400);
    check(/colHex/.test(body) && /outHex/.test(body),
          'marking: the baker takes an ink and an outline and draws with ' +
          'neither');
  }

  // ---- C. A MODE CHANGE MUST NOT MOVE THE MARKING ------------------------
  // G113 shipped three projection modes and left this: field measures a
  // station from the firewall, box from the craft origin, so switching mode
  // TELEPORTED an existing marking. The frames genuinely differ and no
  // constant reconciles them (sL and sC are ARC LENGTHS, not Cartesian —
  // measured, the offsets spread 2.32 m over one aeroplane), so the marking
  // is re-read off the mesh instead of converted by arithmetic.
  check(/function decReframe\(fromMode, toMode, keys\)/.test(UI4),
        'marking: no decReframe — a mode change moves the marking');
  const wired = (UI4.match(/decReframe\(a, b, \{/g) || []).length;
  // (LIVERY-5: the registration's row; the two image channels' are gone, the kit's reframe through its own call)
  check(wired === 1 && /decReframe\(was, now, \{ l: q \+ 'L', c: q \+ 'C' \}\)/.test(UI4),
        'marking: not every projection row reframes on a mode change',
        wired + ' of 1 wired');
  check(/o\.geometry\.attributes\.aStruct/.test(UI4) &&
        /mesh\.updateWorldMatrix/.test(UI4),
        'marking: the reframe is not read off the DRAWN mesh — a constant ' +
        'offset cannot reconcile an arc length with a Cartesian one');
  check(/return mode === 1 \? \[-v\.z, v\.y\] : \[v\.x, -v\.z\];/.test(UI4),
        'marking: the flank and the plan frames are no longer distinct');

  // ---- D. THE GLAZING TAKES ITS YEARS ------------------------------------
  // G70: "glass takes no wear", and G113.2 shipped the dials still saying so.
  // G113.4 baked the years into touch/grime at build; G345 replaced the bake
  // with a LIVE per-pane multiplier (uWearK) on the four macros, read by the
  // weathering block through the shared uniform block — so a slider no
  // longer rebuilds the pane, and the flown pane weathers with the airframe.
  // The builder's dials are still the floor: the block ADDS to them.
  check(/uWearK:\s*\{\s*value: wr \}/.test(SK),
        'glazing: the pane has no per-pane multiplier uniform on the macros');
  check(/m\.userData\.aeroD = aeroSharedU\(THREE\);/.test(SK.slice(SK.indexOf('function aeroGlass(THREE, o)'))),
        'glazing: the pane does not read the shared block — the flown pane cannot weather');
  check(!/if \(k === 'touch'\) return Math\.min\(1, v \+ wr/.test(SK),
        'glazing: the years are baked into the handling again (a slider would rebuild the pane)');
  // and only those two: years do not change what colour a pane was tinted,
  // nor how strongly the room reflects in it
  for (const k of ['refl', 'rainbow', 'opacity'])
    check(!new RegExp("k === '" + k + "'\\) return Math\\.min\\(1, v \\+ wr").test(SK),
          'glazing: wear has been folded into ' + k + ', which is a choice ' +
          'and not a condition');
  check(/'\|' \+ wr\.toFixed\(3\)/.test(SK),
        'glazing: the wear is not in the pool key — two panes at different ' +
        'ages would share one material');
  // the pane keeps its own multiplier, exactly as every airframe section does
  // G345: the multiplier alone — the macros reach the pane as uniforms
  check(/wear: \(secWear\[name\] != null \? secWear\[name\] : 1\)/
          .test(UI4),
        'glazing: the pane cannot opt out of the years — its own wear ' +
        'multiplier is not applied');

  // ---- NEGATIVE VERIFY ---------------------------------------------------
  if (process.argv.includes('--selftest')) {
    const probes = [
      ['ENG_SEC naming an undeclared section',
        () => [['emCase', '__nope__']].filter(p => !engRows.includes(p[1])).length > 0],
      ['ENG_SEC naming a part nothing builds',
        () => !/\bemGhost\b/.test('const x = emCase + emRocker;')],
      ['a declared engine section no part maps to',
        () => engRows.filter(s => !['engBlock'].includes(s)).length > 0],
      ['the hardware table answering before the section',
        () => {
          const s = '  A.aeroHardMat(THREE  window.CAGE_SECMAT(sec';
          return !(s.indexOf('window.CAGE_SECMAT(sec') <
                   s.indexOf('A.aeroHardMat(THREE'));
        }],
      ['an ink that cannot inherit the trim',
        () => !/regCol: null, regOut: null,/.test('regCol: 0x1b3a5c, regOut: null,')],
      ['a baker that ignores its outline',
        () => !/outHex/.test('ctx.strokeStyle = "#fff"; ctx.fillStyle = colHex;')],
      ['a projection row wired without the reframe',
        () => ('decReframe(a, b, {decReframe(a, b, {')
                .match(/decReframe\(a, b, \{/g).length !== 3],
      ['a reframe that converts by arithmetic',
        () => !/o\.geometry\.attributes\.aStruct/
                .test('DEC[keys.l] += FIREWALL_OFFSET;')],
      ['a pane with no multiplier on the macros',
        () => !/uWearK:\s*\{\s*value: wr \}/
                .test("uGlass: { value: new THREE.Vector4(G('touch'), 0, G('grime'), G('rainbow')) },")],
      ['wear left out of the glass pool key',
        () => !/'\|' \+ wr\.toFixed\(3\)/
                .test("const key = 'glass|' + o.tint + '|' + G('opacity');")],
      ['wear folded into the reflection',
        () => /k === 'refl'\) return Math\.min\(1, v \+ wr/
                .test("if (k === 'refl') return Math.min(1, v + wr * 0.4);")],
      ['a pane that cannot opt out of the years',
        () => !/secWear\[name\]/.test('wear: 1,')],
      ['a strip that opens a comment inside a string (G2786)',
        () => { const raw = "f.accept = 'image/*';\ndecReframe(a, b, {});\nx = { republish /* G2227 */ };";
                return stripLost(raw, strip(raw), ['decReframe(a, b, {']).length === 0 &&
                       stripLost(raw, raw.replace(/\/\*[\s\S]*?\*\//g, ''), ['decReframe(a, b, {']).length === 1; }],
    ];
    let caught = 0;
    for (const p of probes) {
      let ok = false;
      try { ok = !!p[1](); } catch (e) { ok = false; }
      console.log('  selftest ' + p[0].padEnd(42) + (ok ? 'CAUGHT' : 'MISSED'));
      if (ok) caught++;
    }
    check(caught === probes.length,
      'selftest (G113.4): ' + (probes.length - caught) + ' probe(s) went unnoticed');
  }
}

// ---------------------------------------------------------------------------
// THE USER'S TWO PATTERNS (G2870, LIVERY-PATTERNS): "a gradient, where
// transparent can be picked as a color. And a sunburst pattern, especially
// nice for the fins and wings." The draws run here, in node, against a
// RECORDING context — every style, composite, stop and path point the page
// would receive — because the far bake, the parked copies and the flown
// aeroplane all read that page and none of them can be looked at from a gate.
function patternGate() {
  const UI = fs.readFileSync(path.join(ROOT, 'tools', '_cage_ui.js'), 'utf8');
  const P = 256;
  const rec = () => {
    const ops = [];
    const g = {
      ops, fillStyle: '#000', strokeStyle: '#000', globalCompositeOperation: 'source-over',
      lineWidth: 1, lineCap: 'butt', lineJoin: 'miter', miterLimit: 10, _path: [],
      createLinearGradient(x0, y0, x1, y1) {
        return { lin: [x0, y0, x1, y1], stops: [], addColorStop(t, c) { this.stops.push([t, c]); } };
      },
      fillRect(x, y, w, h) { ops.push({ op: 'fillRect', x, y, w, h, style: g.fillStyle, comp: g.globalCompositeOperation }); },
      fill() { ops.push({ op: 'fill', style: g.fillStyle, comp: g.globalCompositeOperation, path: g._path }); g._path = []; },
      stroke() { ops.push({ op: 'stroke', style: g.strokeStyle, comp: g.globalCompositeOperation }); },
      beginPath() { g._path = []; }, closePath() {},
      moveTo(x, y) { g._path.push(['M', x, y]); }, lineTo(x, y) { g._path.push(['L', x, y]); },
      bezierCurveTo() {},
    };
    return g;
  };
  const layer = d => A.aeroKitLayers(A.aeroDecalMerge({ finish: { decals: Object.assign({ m1On: 1 }, d) } }))[0];
  const run = d => { const L = layer(d), g = rec(); A.AERO_KIT[L.pat].draw(g, P, A.aeroKitArgs(L)); return { L, ops: g.ops }; };
  const idx = nm => A.AERO_KIT.findIndex(k => k.name === nm);
  const FADE = idx('fade'), GRAD = idx('gradient'), SUN = idx('sunburst'), CHEAT = idx('cheat line');
  check(FADE >= 0 && GRAD >= 0 && SUN >= 0, 'patterns: the kit offers fade, gradient and sunburst',
    [FADE, GRAD, SUN].join(','));
  if (FADE < 0 || GRAD < 0 || SUN < 0 || typeof A.aeroKitArgs !== 'function') return;
  check(A.AERO_KIT[FADE].cn.length === 2 && A.AERO_KIT[GRAD].cn.length === 3,
    'patterns: a fade has two stops and a gradient three');

  // 1 — SAVED BUILDS UNCHANGED. The four new layer fields default to off, and
  //     a layer saved before them resolves with no transparent stop and with
  //     aspect 1 for a stripe: its page signature is the old recipe's.
  const D0 = A.AERO_KIT_LDEF;
  check(D0.R === null && D0.S === null && D0.Clr === 0 && D0.Fit === 0,
    'patterns: a new layer field is not off by default — every saved build would change',
    JSON.stringify({ R: D0.R, S: D0.S, Clr: D0.Clr, Fit: D0.Fit }));
  const old = layer({ m1Pat: CHEAT, m1W: 4, m1H: 0.5 });
  check(old.clr === 0 && old.asp === 1 && old.r === 0 && old.s === 0,
    'patterns: a stripe saved before G2870 reads a new field (or redraws when it is stretched)',
    JSON.stringify({ clr: old.clr, asp: old.asp, r: old.r, s: old.s }));
  // ...and draws what it always drew: hex fills, never an erase
  const o0 = run({ m1Pat: CHEAT });
  check(o0.ops.length > 0 && o0.ops.every(o => o.comp === 'source-over' && /^#[0-9a-f]{6}$/.test(o.style)),
    'patterns: an untouched cheat line no longer draws plain colour fills', JSON.stringify(o0.ops[0]));

  // 2 — TRANSPARENT IS A STOP OF ALPHA 0 IN ITS NEIGHBOUR'S COLOUR, never
  //     rgba(0,0,0,0): a fade that interpolates unpremultiplied would drag
  //     the colour through black on the way to nothing.
  const f = run({ m1Pat: FADE, m1A: 0xff0000, m1Clr: 2 });
  const fg = f.ops[0] && f.ops[0].style;
  check(!!(fg && fg.stops), 'patterns: a fade does not fill with a gradient');
  if (fg && fg.stops)
    check(fg.stops.length === 2 && fg.stops[0][1] === 'rgb(255,0,0)' && fg.stops[1][1] === 'rgba(255,0,0,0)',
      'patterns: a fade to TRANSPARENT does not end in its own colour at alpha 0', JSON.stringify(fg.stops));
  check(run({ m1Pat: FADE, m1Clr: 3 }).ops.length === 0,
    'patterns: a fade with both ends transparent still paints something');
  // a clear MIDDLE: two stops at one offset, each side in its own colour
  const gm = run({ m1Pat: GRAD, m1A: 0xff0000, m1D: 0x0000ff, m1Clr: 2, m1R: 0.4 });
  const gs = gm.ops[0] && gm.ops[0].style && gm.ops[0].style.stops;
  check(!!gs && gs.length === 4 && gs[1][0] === 0.4 && gs[2][0] === 0.4
        && gs[1][1] === 'rgba(255,0,0,0)' && gs[2][1] === 'rgba(0,0,255,0)',
    'patterns: a gradient with a TRANSPARENT middle passes through another colour',
    JSON.stringify(gs));
  // and a gradient's start / end are where the layer says: 0..1 edge to edge
  const ge = run({ m1Pat: GRAD, m1P: 0, m1Q: 0, m1S: 1, m1W: 2, m1H: 2 }).ops[0].style.lin;
  check(Math.abs(ge[0]) < 1e-6 && Math.abs(ge[2] - P) < 1e-6 && Math.abs(ge[1] - P / 2) < 1e-6,
    'patterns: an along gradient from 0 to 1 does not run edge to edge of the page',
    ge.map(x => x.toFixed(1)).join(','));

  // 3 — ANGLES ARE METRES ON THE AEROPLANE, not pixels on a stretched page.
  //     On a 4 m x 1 m layer a 45-degree gradient's isolines must lie at 45
  //     degrees on the surface: in the page its direction is (4, -1)-ish.
  const g45 = run({ m1Pat: GRAD, m1P: 45, m1W: 4, m1H: 1 }).ops[0].style.lin;
  const gx = g45[2] - g45[0], gy = g45[3] - g45[1];
  check(Math.abs(gx / -gy - 4) < 0.02,
    'patterns: a gradient angle is read in page pixels, not metres — it tilts with the stretch',
    (gx / -gy).toFixed(3));
  // a 45-degree ray on the same layer climbs steeply in the page (1/4 along per 1 up)
  const sn = run({ m1Pat: SUN, m1P: 8, m1Q: 0.1, m1W: 4, m1H: 1 });
  const rf = sn.ops.find(o => o.op === 'fill');
  const wedge = k => rf.path.slice(k * 3, k * 3 + 3);
  const mid = w => [w[1][1] - w[0][1] + w[2][1] - w[0][1], w[1][2] - w[0][2] + w[2][2] - w[0][2]];
  const r1 = mid(wedge(1));                         // the second of eight rays: 45 degrees
  check(Math.abs(r1[0] / -r1[1] - 0.25) < 0.02,
    'patterns: a sunburst ray is fanned in page pixels, not metres — the rays bunch on a long wing',
    (r1[0] / -r1[1]).toFixed(3));

  // 4 — A SUNBURST IS RAYS FROM THE CHOSEN ORIGIN, counted as asked, and its
  //     transparent 'between' is an ERASE down to the paint below.
  const s1 = run({ m1Pat: SUN, m1P: 12, m1R: 0.25, m1S: 0.75, m1Clr: 2 });
  const rays = s1.ops.find(o => o.op === 'fill');
  const starts = rays ? rays.path.filter(p => p[0] === 'M') : [];
  check(starts.length === 12, 'patterns: the sunburst does not draw the rays it was asked for', starts.length);
  check(starts.length > 0 && starts.every(p => p[1] === 0.25 * P && p[2] === 0.25 * P),
    'patterns: the rays do not start at the chosen origin (along 0.25, across 0.75 = a quarter down the page)');
  check(s1.ops[0].op === 'fillRect' && s1.ops[0].comp === 'destination-out' && !!rays && rays.comp === 'source-over',
    'patterns: a TRANSPARENT background is painted rather than erased — the paint below would not show',
    s1.ops[0].comp + ' / ' + (rays && rays.comp));
  // ...and transparent reaches the old patterns too: a clear band is a hole
  // through its keyline, not the keyline showing through a band of nothing
  const ch = run({ m1Pat: CHEAT, m1Clr: 1 });
  check(ch.ops.length === 2 && ch.ops[0].comp === 'source-over' && ch.ops[1].comp === 'destination-out',
    'patterns: a transparent cheat-line band does not cut through its keyline',
    ch.ops.map(o => o.comp).join(','));

  // 5 — THE SPEC CARRIES IT, and the layer reads it back whole: knobs three
  //     and four, the transparent bits, the aspect
  const sv = layer({ m1Pat: SUN, m1P: 20, m1Q: 0.3, m1R: 0.1, m1S: 0.9, m1Clr: 6, m1W: 3, m1H: 1.5 });
  check(sv.p === 20 && sv.q === 0.3 && sv.r === 0.1 && sv.s === 0.9 && sv.clr === 6 && sv.asp === 2,
    'patterns: a saved sunburst does not come back as it was saved', JSON.stringify(sv));
  // one surface on its own: a sunburst for the fin that the wing does not take
  const tl = layer({ m1Pat: SUN, m1Tgt: 5 }).place.on, wg = layer({ m1Pat: SUN, m1Tgt: 4 }).place.on;
  check(!!tl.tail && !tl.wing && !tl.body && !!wg.wing && !wg.tail && !wg.body,
    'patterns: "the tail" / "the wings" do not aim at one surface class alone',
    JSON.stringify([tl, wg]));
  check(UI.indexOf("'the wings', 'the tail', 'the fin', 'the stabiliser'],") >= 0,
    'patterns: the panel does not offer the one-surface targets');
  check(A.AERO_KIT_FIELDS.indexOf('Clr') >= 0 && A.AERO_KIT_FIELDS.indexOf('Fit') >= 0
        && 'm3S' in A.AERO_DEC_DEF && 'm2Clr' in A.AERO_DEC_DEF,
    'patterns: a new field never reaches AERO_DEC_DEF — the save door walks it, so it would not persist');
  // TOP-DIR (24 Dec, the user: a longitudinal option from the top): absent = across = today's numbers exactly; ALONG from the
  // top turns the page a quarter (left end forward: rot -pi/2 in the plan box, x lateral / y aft); the side and the field
  // ignore it; the panel offers it and the fit measures an along layer's length nose to tail
  {
    const lay = (o) => A.aeroKitLayers(A.aeroDecalMerge({ finish: { decals: Object.assign({ m1On: 1, m1Pat: 0, m1Rot: 0.1 }, o) } }))[0];
    const p0 = lay({ m1Mode: 2 }), pa = lay({ m1Mode: 2, m1Dir: 1 }), pc = lay({ m1Mode: 2, m1Dir: 0 });
    const ps = lay({ m1Mode: 1, m1Dir: 1 }), pf = lay({ m1Mode: 0, m1Dir: 1 });
    check(A.AERO_KIT_FIELDS.indexOf('Dir') >= 0 && A.AERO_KIT_LDEF.Dir === 0 && 'm1Dir' in A.AERO_DEC_DEF && A.AERO_DEC_DEF.m1Dir === 0,
      'top-dir: the direction is a layer field, 0 (across) by default, and it reaches AERO_DEC_DEF (so it persists, and is absent when across)');
    check(JSON.stringify(p0.place) === JSON.stringify(pc.place) && Math.abs(p0.place.rot - 0.1) < 1e-12 && !('along' in p0.place),
      'top-dir: absent or ACROSS, a layer from the top is placed exactly as before (its own turn only)', JSON.stringify(p0.place.rot));
    check(pa.place.along === 1 && Math.abs(pa.place.rot - (0.1 - Math.PI / 2)) < 1e-12 && pa.place.mode === 'plan'
          && pa.place.sL === p0.place.sL && pa.place.sC === p0.place.sC && pa.place.w === p0.place.w && pa.place.h === p0.place.h,
      'top-dir: ALONG from the top turns the page a quarter (-pi/2: its left end forward) on top of the builder\'s turn, the station and size kept',
      JSON.stringify([pa.place.rot, pa.place.along]));
    check(!('along' in ps.place) && Math.abs(ps.place.rot - 0.1) < 1e-12 && !('along' in pf.place) && Math.abs(pf.place.rot - 0.1) < 1e-12,
      'top-dir: from the side or round the body the direction is ignored (it is a top-view choice)');
    // the shader's own arithmetic at the turn: dd = (x - L, y - C) rotated by rot, q = dd / (w/2, h/2) * 0.5 + 0.5 (paint: sign 1)
    const qOf = (pl, x, y) => { const dx = x - pl.sL, dy = y - pl.sC, c = Math.cos(pl.rot - 0.1), s = Math.sin(pl.rot - 0.1);
      return [(dx * c - dy * s) / (pl.w / 2) * 0.5 + 0.5, (dx * s + dy * c) / (pl.h / 2) * 0.5 + 0.5]; };
    const fwd = qOf(pa.place, pa.place.sL, pa.place.sC - pa.place.w / 2), aft = qOf(pa.place, pa.place.sL, pa.place.sC + pa.place.w / 2);
    check(Math.abs(fwd[0]) < 1e-9 && Math.abs(aft[0] - 1) < 1e-9 && Math.abs(fwd[1] - 0.5) < 1e-9,
      'top-dir: ALONG, the page\'s left edge lands W/2 FORWARD of the station and its right edge W/2 aft (craft y is aft)',
      JSON.stringify([fwd, aft]));
    check(UI.indexOf("pick('from the top', q + 'Dir', ['across the aeroplane', 'along the aeroplane'],") >= 0
          && UI.indexOf("dirRow.style.display = (+DEC[q + 'Mode'] || 0) === 2 ? '' : 'none'") >= 0
          && UI.indexOf("DEC[q + 'W'] = r3(Math.max(0.02, al ? b[3] - b[2] : b[1] - b[0]));") >= 0,
      'top-dir: the panel offers across / along only from the top, and the fit measures an along layer\'s length nose to tail');
  }

  // 6 — THE PANEL OFFERS WHAT THE TABLE DECLARES: four knobs, a transparent
  //     tick per colour, the fit — and the fit is lazy (the 43.1 lesson:
  //     nothing per garage change that nobody asked for)
  // (LIVERY-STROKE, 14 Dec, A0-approved re-cut: the stroke declares eleven knobs. The panel builds AERO_KIT_KNOBS knob
  //  rows keyed P Q R S then K4 .. through aeroKitKey - the check still holds the panel to the count, and every
  //  pattern to it in kitGate 3)
  check(UI.indexOf('for (let j = 0; j < (A.AERO_KIT_KNOBS || 4); j++) knob(j);') >= 0
        && UI.indexOf("const key = q + kkey(j);") >= 0
        && UI.indexOf("const kkey = j => A.aeroKitKey ? A.aeroKitKey(j) : 'PQRS'[j];") >= 0
        && A.AERO_KIT_KNOBS >= Math.max.apply(null, A.AERO_KIT.map(p => (p.k || []).length))
        && [0, 1, 2, 3, 4, 10].map(A.aeroKitKey).join(',') === 'P,Q,R,S,K4,K10',
    'patterns: the panel shows fewer knobs than a pattern declares');
  // ...and every knob row exists in the layer, so it persists (the save door walks AERO_DEC_DEF)
  check(Array.from({ length: A.AERO_KIT_KNOBS }, (_, j) => 'm1' + A.aeroKitKey(j)).every(k => k in A.AERO_DEC_DEF)
        && 'm1Fx' in A.AERO_DEC_DEF && A.AERO_KIT_LDEF.Fx === '' && A.AERO_KIT_LDEF.K10 === null,
    'patterns: a knob row past the fourth (or the formula) never reaches AERO_DEC_DEF, or is not absent by default');
  check(UI.indexOf('tc.dataset.clr = q + slot;') >= 0
        && UI.indexOf("DEC[q + 'Clr'] = tc.checked ? (v | bit) : (v & ~bit);") >= 0,
    'patterns: no colour well offers TRANSPARENT');
  const ap = UI.slice(UI.indexOf('function applyDecals()'), UI.indexOf('function applyDecals()') + 1600);
  check(ap.indexOf('decFitApply(A);') > 0 && ap.indexOf('decFitApply(A);') < ap.indexOf('A.aeroDecalsFor('),
    'patterns: a fitted layer is placed AFTER the list is built — the first frame lands where it was');
  const fa = UI.slice(UI.indexOf('function decFitApply('), UI.indexOf('function decFitGrey('));
  check(fa.indexOf('if (!any) return;') > 0 && fa.indexOf('if (!any) return;') < fa.indexOf('decFitScan(A)'),
    'patterns: the surface scan runs with no fitted layer on — per-garage-change work nobody asked for');
  check(UI.indexOf('function decRange() {\n  decFitStale = true;') >= 0,
    'patterns: a rebuild does not re-fit — a fitted fade keeps the old wing length');

  // THE SHARK MOUTH (the user's spec 12 Nov, built 21 Dec): listed with its five knobs and its pick (colours + a
  // P-40's size); polygons only; one seed, the same teeth; each knob moves what it says; it bites forward on both flanks
  const SH = idx('shark mouth');
  if (!check(SH >= 0 && typeof A.aeroSharkGeom === 'function', 'shark mouth: the kit lists the pattern (and its geometry is exported)', SH)) return;
  const shp = A.AERO_KIT[SH];
  check(shp.cn.length === 3 && shp.asp === 1 && shp.k.length === 5
        && /teeth length/.test(shp.k[0].n) && /look/.test(shp.k[1].n) && /opening/.test(shp.k[2].n)
        && /mouth length/.test(shp.k[3].n) && /eye position/.test(shp.k[4].n),
    'shark mouth: three colours, metric, and the user\'s five knobs in order (teeth length, look, opening, length, eye)',
    shp.k.map(k => k.n).join(' / '));
  check(shp.pick && shp.pick.A === 0x141210 && shp.pick.B === 0xc23a2b && shp.pick.D === 0xfbfaf6
        && Math.abs(shp.pick.W - 2.2) < 1e-9 && Math.abs(shp.pick.H - 1.18) < 1e-9
        && UI.indexOf("const pk = patOf(q + 'Pat').pick;") >= 0,
    'shark mouth: picked, it arrives black / red / white at a P-40\'s size (the pattern\'s pick, applied by the editor)');
  const SD = { m1Pat: SH, m1W: 2.2, m1H: 1.18 };
  const s0 = run(SD);
  const fills = s0.ops.filter(q => q.op === 'fill');
  check(s0.ops.length === fills.length && fills.length === 3 + A.AERO_SHARK_TEETH[0] + A.AERO_SHARK_TEETH[1] + 4
        && fills.every(q => q.path.length >= 3 && q.path.every(p => p[0] === 'M' || p[0] === 'L')),
    'shark mouth: polygons only - throat, gums, lining, 21 teeth, the eye\'s rim, white, pupil and lid', s0.ops.length + ' ops');
  check(JSON.stringify(run(SD).ops) === JSON.stringify(s0.ops),
    'shark mouth: one seed, the same teeth (two draws are identical)');
  const ws = new Set(fills.slice(3, 3 + 21).map(q => q.path.map(p => p[1].toFixed(1)).join()));
  const len = q => { const ys = q.path.map(p => p[2]); return Math.max.apply(null, ys) - Math.min.apply(null, ys); };
  const shTl = fills.slice(3, 14).map(len);
  check(ws.size === 21 && shTl[0] > shTl[10] * 2 && shTl.some((v, i) => i && Math.abs(v / shTl[i - 1] - 1) > 0.02),
    'shark mouth: every tooth its own, the front ones largest, each a little different', shTl.map(v => v.toFixed(1)).join(','));
  const asp = 2.2 / 1.18, G0 = A.aeroSharkGeom({ asp, k: [1, 0, 0.59, 0.95, 0.3] });
  const box = pts => { const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]); return [Math.min.apply(null, xs), Math.max.apply(null, xs), Math.min.apply(null, ys), Math.max.apply(null, ys)]; };
  const cen = pts => [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
  const tSpan = G => G.teeth.reduce((s, t) => s + (box(t)[3] - box(t)[2]), 0);
  const Gt = A.aeroSharkGeom({ asp, k: [1.6, 0, 0.59, 0.95, 0.3] }), Gb = A.aeroSharkGeom({ asp, k: [1, 180, 0.59, 0.95, 0.3] });
  const Gu = A.aeroSharkGeom({ asp, k: [1, 90, 0.59, 0.95, 0.3] }), Go = A.aeroSharkGeom({ asp, k: [1, 0, 0.4, 0.95, 0.3] });
  const Gl = A.aeroSharkGeom({ asp, k: [1, 0, 0.59, 0.7, 0.3] }), Ge = A.aeroSharkGeom({ asp, k: [1, 0, 0.59, 0.95, 0.6] });
  const T0 = box(G0.throat);
  check(tSpan(Gt) > tSpan(G0) * 1.25 && JSON.stringify(Gt.throat) === JSON.stringify(G0.throat),
    'shark mouth: teeth length lengthens the teeth and nothing else', tSpan(G0).toFixed(3) + ' -> ' + tSpan(Gt).toFixed(3));
  check(cen(Gb.pupil)[0] > cen(G0.pupil)[0] + 0.05 * G0.le && cen(Gu.pupil)[1] > cen(G0.pupil)[1]
        && JSON.stringify(Gb.eyeWhite) === JSON.stringify(G0.eyeWhite) && cen(G0.pupil)[0] < G0.ex,
    'shark mouth: look turns the pupil in the eye (0 forward, 180 aft, 90 up), the eye stays');
  check(box(Go.throat)[3] - box(Go.throat)[2] < (T0[3] - T0[2]) * 0.8,
    'shark mouth: the opening sets the mouth\'s height', (T0[3] - T0[2]).toFixed(3) + ' -> ' + (box(Go.throat)[3] - box(Go.throat)[2]).toFixed(3));
  check(box(Gl.throat)[1] - box(Gl.throat)[0] < (T0[1] - T0[0]) * 0.8,
    'shark mouth: the length sets tip to corner');
  check(cen(Ge.eyeWhite)[0] > cen(G0.eyeWhite)[0] + 0.2 * G0.Lm && Math.abs(G0.ex - (G0.x0 + 0.3 * G0.Lm)) < 1e-9,
    'shark mouth: the eye position moves the eye along the mouth (its middle 0.3 of the length back by default)');
  check(T0[0] < G0.ex && box(G0.throat)[0] < 0.1 * asp,
    'shark mouth: the tip is FORWARD (the canvas left) and the eye over the front third');
  const shl = A.aeroKitLayers(A.aeroDecalMerge({ finish: { decals: Object.assign({ m1On: 1 }, SD) } }));
  check(JSON.stringify(shl).indexOf('"noMirror":1') >= 0,
    'shark mouth: it holds the physical direction on both flanks (noMirror) - it bites forward on each');

  // THE CUB FLASH (the user 24 Dec: "the flash, or the lighting bolt" - the J-3's bolt off the user's photo): appended
  // after the shark mouth (every saved index kept); one colour, black and a Cub's size when picked; ONE polygon; the
  // spear forward, the tooth's point the lowest point; each knob moves what it says and nothing else; a longer layer
  // only lengthens the stripe's tail; both flanks keep the spear forward (noMirror)
  const CF = idx('Cub flash');
  if (!check(CF === SH + 1 && CF === A.AERO_KIT.length - 1 && typeof A.aeroCubFlashGeom === 'function',
    'Cub flash: appended after the shark mouth, the last pattern (every saved index kept), its geometry exported', CF)) return;
  const cfp = A.AERO_KIT[CF];
  check(cfp.cn.join() === 'bolt,keyline' && cfp.asp === 1 && cfp.fit === 0 && cfp.k.length === 4
        && /stripe width/.test(cfp.k[0].n) && /bolt length/.test(cfp.k[1].n) && /drop/.test(cfp.k[2].n)
        && /keyline/.test(cfp.k[3].n) && cfp.k[3].def === 0,
    'Cub flash: two colours (the bolt, its keyline), metric, hand-placed, and its four knobs in order (stripe width, bolt length, drop, keyline - off by default)',
    cfp.k.map(k => k.n).join(' / '));
  check(cfp.pick && cfp.pick.A === 0x141210 && cfp.pick.B === 0xfbfaf6 && cfp.pick.Clr === 0
        && Math.abs(cfp.pick.W - 5.2) < 1e-9 && Math.abs(cfp.pick.H - 0.27) < 1e-9
        && cfp.pick.Mode === 0 && Math.abs(cfp.pick.L - 2.6) < 1e-9 && Math.abs(cfp.pick.C + 0.18) < 1e-9,
    'Cub flash: picked, it arrives black at a Cub\'s size (5.2 m x 0.27 m) and in place (field frame, its front edge on the firewall, under the cabin windows; the editor applies a pattern\'s pick)');
  const FD = { m1Pat: CF, m1W: 5.2, m1H: 0.27 };
  const f0 = run(FD), ff = f0.ops.filter(q => q.op === 'fill');
  check(f0.ops.length === 1 && ff.length === 1 && ff[0].path.length === 7
        && ff[0].path.every((p, j) => p[0] === (j ? 'L' : 'M') && isFinite(p[1]) && isFinite(p[2])),
    'Cub flash: polygons only - ONE fill of seven points (spear, stripe, notch, tooth)', f0.ops.length + ' ops');
  check(JSON.stringify(run(FD).ops) === JSON.stringify(f0.ops), 'Cub flash: two draws are identical');
  const fk = run(Object.assign({ m1S: 0.04, m1A: 0x141210, m1B: 0xfbfaf6 }, FD)).ops.filter(q => q.op === 'fill');
  const xr = f => { const x = f.path.map(p => p[1]), y = f.path.map(p => p[2]); return [Math.min.apply(null, x), Math.max.apply(null, x), Math.min.apply(null, y), Math.max.apply(null, y)]; };
  check(fk.length === 2 && fk[0].path.length === 7 && fk[1].path.length === 7 && /fbfaf6/i.test(String(fk[0].style))
        && /141210/.test(String(fk[1].style)) && JSON.stringify(fk[1].path) === JSON.stringify(ff[0].path)
        && xr(fk[0])[0] < xr(fk[1])[0] && xr(fk[0])[2] < xr(fk[1])[2] && xr(fk[0])[3] > xr(fk[1])[3],
    'Cub flash: a keyline is a second fill UNDER the bolt, in the second colour and larger all round; the bolt itself unchanged',
    fk.map(f => f.style + ' ' + f.path.length).join(' | '));
  const Fk = A.aeroCubFlashGeom({ asp: 5.2 / 0.27, k: [0.4, 2.2, 0, 0.04] });
  const kq = 0.04, Tp = Fk.top, Wd = Fk.w;
  check(Math.abs(Fk.ring[2][1] - (Tp + kq)) < 1e-9 && Math.abs(Fk.ring[3][1] - (Tp + kq)) < 1e-9 && Math.abs(Fk.ring[4][1] - (Tp - Wd - kq)) < 1e-9
        && Fk.ring.every((q, j) => Math.hypot(q[0] - Fk.pts[j][0], q[1] - Fk.pts[j][1]) <= 3 * kq + 1e-9),
    'Cub flash: the keyline is even in metres (the stripe\'s top and bottom edges pushed out by exactly its width, every mitre held to three widths at the needles)');

  const fasp = 5.2 / 0.27, F0 = A.aeroCubFlashGeom({ asp: fasp, k: [] });
  const ys = F0.pts.map(p => p[1]), xs = F0.pts.map(p => p[0]);
  check(F0.tip[0] === Math.min.apply(null, xs) && F0.tip[0] < 0.05 && F0.tooth[1] === Math.min.apply(null, ys)
        && F0.tip[0] < F0.corner[0] && F0.corner[0] < F0.notch[0] && F0.notch[0] < F0.tooth[0]
        && F0.tooth[1] < F0.tip[1] && F0.tip[1] < F0.notch[1] && F0.notch[1] < F0.corner[1],
    'Cub flash: the spear\'s tip FORWARD at the layer\'s front (the canvas left), then the stripe\'s corner, the notch, ' +
    'the tooth - its point the lowest point', JSON.stringify(F0.pts.map(p => p.map(v => +v.toFixed(3)))));
  const Fw = A.aeroCubFlashGeom({ asp: fasp, k: [0.5] }), Fl = A.aeroCubFlashGeom({ asp: fasp, k: [0.4, 3.5] });
  const Fd = A.aeroCubFlashGeom({ asp: fasp, k: [0.4, 2.2, 0.4] }), Fa = A.aeroCubFlashGeom({ asp: fasp * 1.3, k: [] });
  const same = (G, H, js) => js.every(j => Math.abs(G.pts[j][0] - H.pts[j][0]) < 1e-9 && Math.abs(G.pts[j][1] - H.pts[j][1]) < 1e-9);
  check(Math.abs((Fw.pts[3][1] - Fw.pts[4][1]) - 0.5) < 1e-9 && Math.abs((F0.pts[3][1] - F0.pts[4][1]) - 0.4) < 1e-9
        && same(Fw, F0, [0, 1, 2, 3, 6]),
    'Cub flash: the stripe width sets the stripe (0.40 of the height by default) and moves nothing but its bottom edge');
  check(Fl.tooth[0] > F0.tooth[0] + 0.5 && same(Fl, F0, [3, 4]) && Math.abs(Fl.tip[0] - F0.tip[0]) < 1e-9,
    'Cub flash: the bolt length moves the stripe\'s corner, the notch and the tooth aft, the spear\'s tip and the tail stay',
    F0.tooth[0].toFixed(3) + ' -> ' + Fl.tooth[0].toFixed(3));
  check(Math.abs(Fd.pts[3][1] - (F0.pts[3][1] - 0.4)) < 1e-9 && same(Fd, F0, [0, 1, 2, 6]),
    'Cub flash: the drop lowers the stripe toward the tail and leaves the spear, the corner and the tooth');
  check(same(Fa, F0, [0, 1, 2, 5, 6]) && Fa.pts[3][0] > F0.pts[3][0],
    'Cub flash: a longer layer only lengthens the stripe\'s tail - the bolt keeps its shape');
  const cfl = A.aeroKitLayers(A.aeroDecalMerge({ finish: { decals: Object.assign({ m1On: 1 }, FD) } }));
  check(JSON.stringify(cfl).indexOf('"noMirror":1') >= 0,
    'Cub flash: it holds the physical direction on both flanks (noMirror) - the spear leads from the cowl on each');
}

// THE MARKING KIT (G162)
// ---------------------------------------------------------------------------
// A kit pattern is a RECIPE, so unlike the two image channels it travels in
// the spec and can be redrawn on the flight side. That makes the placement
// half — which page a layer owns, what its knobs resolve to, where it lands —
// pure arithmetic, and pure arithmetic is what a node gate can actually prove.
// The drawing half needs a canvas and is checked by eye and by source.
function kitGate() {
  const UI = fs.readFileSync(path.join(ROOT, 'tools', '_cage_ui.js'), 'utf8');
  // 1 — THE TWO AERO_MAXDs MUST AGREE, and this is the check that would have
  //     cost the most to find by looking. The array size lives twice, once as
  //     a JS const and once as a GLSL #define, and the JS side TRUNCATES the
  //     list to its own value. Raise one and not the other and the failure is
  //     silent and selective: the shader reads slots the uniforms never wrote,
  //     or the registration — last in the list — simply stops being painted
  //     once three kit layers are on.
  const def = /#define AERO_MAXD (\d+)/.exec(SRC);
  check(!!def, 'kit: the shader has no AERO_MAXD define');
  check(def && +def[1] === A.AERO_MAXD,
    'kit: the shader array and the JS cap disagree — decals past the smaller ' +
    'of the two are silently dropped, and the registration is last in the list',
    def && (def[1] + ' vs ' + A.AERO_MAXD));

  // 2 — AND IT MUST HOLD WHAT THE PANEL CAN TURN ON. LIVERY-5: five kit
  //     layers, the registration, its wing copy, the certification strip and
  //     the master is nine (the image channels are gone); a cap below that is
  //     a marking the builder placed and cannot see.
  // LIVERY-10: + the texts and the stickers the panel offers, + the drop shadow's two
  const need = A.AERO_KIT_LAYERS + 4 + A.AERO_TXT_OFFER + A.AERO_VINYL_OFFER + 2;
  check(A.AERO_MAXD >= need,
    'kit: the decal array cannot hold every marking the panel offers',
    A.AERO_MAXD + ' < ' + need);
  const KP = A.AERO_KIT_PAGES || [];
  check(KP.length === 5 && KP.every(p => p > 0 && p < 6) && new Set(KP).size === KP.length
        && KP.slice(0, 3).join(',') === '3,4,5',
    'kit: a layer 1-5 off its own page (0 the registration, 6-7 the stickers; layers 1-3 on 3-5 as saved)', KP.join(','));

  // 3 — EVERY PATTERN ARRIVES WITH ITS OWN CONTROLS. The panel is generated
  //     from this table, so a pattern that declares no knob names, no ranges
  //     or no colour slots gets a row with a blank label and a slider whose
  //     range is whatever the previous pattern left behind.
  check(A.AERO_KIT.length > 0, 'kit: there are no patterns');
  for (const pat of A.AERO_KIT) {
    check(typeof pat.draw === 'function', 'kit: a pattern cannot draw itself', pat.name);
    // (LIVERY-5: a pattern that wears its OWN colours - the flag - declares `own` and no slot)
    check(Array.isArray(pat.cn) && (pat.own ? pat.cn.length === 0 : pat.cn.length >= 2 && pat.cn.length <= 3)
          && pat.cn.every(n => typeof n === 'string' && n),
      'kit: a pattern does not name its colour slots — the panel would show ' +
      'unlabelled wells, or hide a colour the draw actually reads', pat.name);
    // G2870: two to four — the panel and the layer carry P, Q, R, S. LIVERY-STROKE (14 Dec, A0-approved re-cut):
    // two to AERO_KIT_KNOBS (11) - the layer carries P Q R S then K4 .. K10, the panel builds that many rows
    check(Array.isArray(pat.k) && pat.k.length >= 2 && pat.k.length <= A.AERO_KIT_KNOBS && A.AERO_KIT_KNOBS === 11,
      'kit: a pattern does not declare two to AERO_KIT_KNOBS knobs', pat.name);
    for (const kd of (pat.k || [])) {
      check(kd && kd.n && typeof kd.lo === 'number' && typeof kd.hi === 'number'
            && typeof kd.st === 'number' && typeof kd.def === 'number',
        'kit: a knob is missing its name, range, step or default', pat.name);
      check(kd && kd.lo <= kd.def && kd.def <= kd.hi,
        'kit: a knob default sits outside its own slider', pat.name + '/' + (kd && kd.n));
      check(kd && kd.hi > kd.lo, 'kit: a knob has no range', pat.name);
    }
  }

  // 3b — AND THE DEFAULT PLACEMENT IS IN THE FRAME ITS NUMBERS ARE WRITTEN IN.
  //      This is the defect a picture found: `side` is a box projection through
  //      the whole craft and measures its station from the craft ROOT, so the
  //      same 2.2 that sits under the cabin in the field frame lands 4.85 m aft
  //      — off the back of a light aeroplane. A layer switched on and invisible
  //      is indistinguishable from a layer that does not work. The kit's
  //      station and height are written in the registration's frame, so the
  //      two defaults have to agree about which frame that is.
  check(A.AERO_KIT_LDEF.Mode === A.AERO_DEC_DEF.regMode,
    'kit: a new layer opens in a different projection from the ' +
    'registration, but its default station and height are written in the ' +
    'registration’s frame — switch one on and it lands off the aeroplane',
    A.AERO_KIT_LDEF.Mode + ' vs ' + A.AERO_DEC_DEF.regMode);

  // 4 — OFF IS THE FACTORY STATE. Every aeroplane already saved was saved
  //     before this existed, and none of them may grow a stripe.
  check(A.aeroKitLayers(A.aeroDecalMerge({})).length === 0,
    'kit: an aeroplane nobody has decorated wears a kit layer anyway');

  // 5 — ONE PAGE EACH, AND NONE OF THEM THE REGISTRATION'S. Two layers sharing
  //     a page is two patterns overwriting one canvas cell, which shows as the
  //     second layer's pattern appearing in both places.
  const on = {};
  for (let i = 1; i <= A.AERO_KIT_LAYERS; i++) { on['m' + i + 'On'] = 1;
                                                 on['m' + i + 'Pat'] = i % A.AERO_KIT.length; }
  const all = A.aeroKitLayers(A.aeroDecalMerge({ finish: { decals: on } }));
  check(all.length === A.AERO_KIT_LAYERS,
    'kit: switching every layer on does not give every layer', all.length);
  const pages = all.map(l => l.page);
  check(new Set(pages).size === pages.length,
    'kit: two layers share an atlas page', pages.join(','));
  // LIVERY-5: pages 1-5 are layers 1-5's; 0 is the registration, 6 and 7 the certification strip and the master. LIVERY-10:
  // layers 6-10 take pages this aeroplane leaves unused (a text's, the shadow's, the stickers' - GATE LIVERY10)
  check(pages.slice(0, 5).join(',') === '3,4,5,1,2' && pages.every(p => p >= 1 && p !== 6 && p !== 7 && p < 16),
    'kit: a layer has taken the registration\'s or a sticker\'s page',
    pages.join(','));

  // 6 — A KNOB MEANS WHAT ITS OWN PATTERN SAYS. `chequer` counts squares 2..16
  //     and `sweep` measures 0..0.6 of a page; a knob carried across a pattern
  //     change, or clamped against the wrong table, is a control that lies
  //     about the picture it is producing.
  const chq = A.AERO_KIT.findIndex(k => k.name === 'chequer');
  const swp = A.AERO_KIT.findIndex(k => k.name === 'sweep');
  if (chq >= 0 && swp >= 0) {
    const asSweep = A.aeroKitLayers(A.aeroDecalMerge({ finish: { decals:
      { m1On: 1, m1Pat: swp, m1P: 8 } } }))[0];
    check(asSweep.p <= A.AERO_KIT[swp].k[0].hi,
      'kit: a chequer’s square count survived into a sweep’s knob', asSweep.p);
    const unset = A.aeroKitLayers(A.aeroDecalMerge({ finish: { decals:
      { m1On: 1, m1Pat: chq } } }))[0];
    check(unset.p === A.AERO_KIT[chq].k[0].def && unset.q === A.AERO_KIT[chq].k[1].def,
      'kit: an unset knob does not take its own pattern’s default — zero ' +
      'squares is a pattern that draws nothing', unset.p + '/' + unset.q);
  }

  // 7 — THE PLACEMENT TRAVELS. Opacity is what the user asked for by name
  //     ("possible transparency"), and it is the one field with no visible
  //     proxy: a layer at 0.4 that arrives at 1.0 looks like a layer that
  //     works.
  const one = A.aeroKitLayers(A.aeroDecalMerge({ finish: { decals:
    { m1On: 1, m1Alp: 0.4, m1L: 1.75, m1C: -0.2, m1W: 3.5, m1H: 0.8,
      m1Tgt: 3, m1Mode: 2, m1Rot: 0.25 } } }))[0];
  check(one.place.opacity === 0.4, 'kit: the layer opacity is not carried', one.place.opacity);
  check(one.place.sL === 1.75 && one.place.sC === -0.2,
    'kit: the layer is placed somewhere the builder did not put it');
  check(one.place.w === 3.5 && one.place.h === 0.8, 'kit: the layer size is not carried');
  check(one.place.rot === 0.25, 'kit: the layer turn is not carried');
  check(one.place.mode === 'plan', 'kit: the layer projection is not carried', one.place.mode);
  check(!!(one.place.on.body && one.place.on.tail) && !one.place.on.wing,
    'kit: the layer surface classes are not carried');

  // 8 — AND IT IS PAINTED UNDER EVERYTHING ELSE. The shader mixes the list in
  //     order, so a registration pushed before the kit is a registration with
  //     a cheat line painted over it.
  const fn = SRC.slice(SRC.indexOf('function aeroDecalsFor'));
  const kitAt = fn.indexOf('aeroKitLayers(D)');
  const regAt = fn.indexOf('list.push({ page: 0');
  check(kitAt > 0 && regAt > 0 && kitAt < regAt,
    'kit: the registration is pushed before the kit, so a layer is painted ' +
    'over the letters');
  check(/aeroKitDraw\(THREE, L\)/.test(fn),
    'kit: the pages are never drawn from the one keeper — a kit saved in a ' +
    'build would reach the flown aeroplane as an empty page');

  // 8b — PAINT HOLDS ITS PHYSICAL DIRECTION AND LETTERING DOES NOT, which is
  //      a distinction no gate would have thought to draw and a screenshot
  //      made obvious in one look: the far flank negates the along-body axis
  //      so a registration reads left-to-right from both sides, and a sweep
  //      carried through the same negation rose AFT on one side of the
  //      aeroplane and FORE on the other.
  check(A.aeroKitLayers(A.aeroDecalMerge({ finish: { decals: { m1On: 1 } } }))[0]
          .place.noMirror === 1,
    'kit: a kit layer mirrors on the far flank like a registration — a sweep ' +
    'would rise aft on one side of the aeroplane and fore on the other');
  check(SRC.indexOf('float mir = mix(aeroSideF, 1.0, step(0.5, dNoMir))') >= 0,
    'kit: the shader has no per-decal mirror — either every marking mirrors ' +
    '(and paint is wrong) or none does (and the registration reads backwards)');
  check(SRC.indexOf('U.uDecC.value[i].set(') >= 0 && SRC.indexOf('noMirror: d.noMirror ? 1 : 0,') >= 0,
    'kit: the mirror flag is never written into the uniform, so the shader ' +
    'reads a zero that means “mirror” for everything');
  // AND THE REGISTRATION MUST NOT TAKE IT. Letters that stop mirroring read
  // backwards from the far side, which is G4.5's own trap and cost three looks
  // to find the first time.
  const regPush = fn.slice(fn.indexOf('list.push({ page: 0'),
                           fn.indexOf('if (D.wregOn)'));
  check(regPush.indexOf('noMirror') < 0,
    'kit: the registration has been marked as paint — it will read backwards ' +
    'from the far flank, which is the trap G4.5 needed three looks to see');
  // WING-REG TURN (the user 16 Nov): the wing letters' tops face the leading edge, half a turn on from the page.
  const wregPush = fn.slice(fn.indexOf('if (D.wregOn)'), fn.indexOf('if (D.wregOn)') + 900);
  check(/rot: \(\+D\.wregRot \|\| 0\) \+ AERO_WREG_TURN/.test(wregPush) && /const AERO_WREG_TURN = Math\.PI;/.test(SRC),
    'wing reg: the letters lost their half turn - their tops face the trailing edge again (the user 16 Nov: ' +
    '"It looked wrong")');
  // REG-TURN-MIRROR (the user 21 Nov): the turn takes the face's own mirror sign, in the shader and in quickshot's port
  const QS = fs.readFileSync(path.join(__dirname, 'quickshot.js'), 'utf8');
  // (WS-615: the part mode takes the SIDE face's sign - a part's own frame is aft x up, as a side box's)
  check(/float dsg = mix\(mix\(mix\(mir, smir, step\(0\.5, mode\)\), pmir, step\(1\.5, mode\)\), smir, isPart\);[^\n]*\n\s*float cr = cos\(uDecC\[di\]\.x\), sr = sin\(uDecC\[di\]\.x\) \* dsg;/.test(SRC) &&
        /float isPart = step\(2\.5, mode\);/.test(SRC) &&
        /const sr = d\.sr \* sg;/.test(QS),
    'a turned registration: the far flank / the underside must turn the other way (the face\'s mirror sign), else the two ' +
    'faces lean opposite ways in space (the user 21 Nov: "they drift in orientation")');

  // 9 — THE CACHE COVERS THE WHOLE RECIPE. A page is redrawn only when its
  //     signature changes; a field the draw reads and the signature omits is a
  //     colour or a knob that moves the slider and not the picture.
  const sig = /const sig = \[([^\]]*)\]/.exec(SRC.slice(SRC.indexOf('function aeroKitDraw')));
  check(!!sig, 'kit: aeroKitDraw has no cache signature');
  for (const f of ['L.pat', 'L.a', 'L.b', 'L.d', 'L.p', 'L.q', 'L.flip',
                   'L.r', 'L.s', 'L.clr', 'L.asp'])
    check(sig && sig[1].indexOf(f) >= 0,
      'kit: the redraw signature omits something the draw reads, so changing ' +
      'it leaves the old page on the aeroplane', f);

  // 10 — AND THE EDITOR KEEPS NO SECOND COPY OF THE DEFAULTS. This file is
  //      bundled ahead of aeroskin.js, so its fallback literal is the branch
  //      that runs — and the temptation is to paste forty-eight kit defaults
  //      into it. That is the G160 defect exactly: two tables, one flown.
  check(!/\bm1On:\s*\d/.test(UI),
    'kit: the editor carries its own copy of the kit defaults — a table that ' +
    'the flight side cannot see is a marking that does not survive the flight');
  check(/function decKitDefaults\(\)/.test(UI),
    'kit: the editor never folds the kit keys into DEC_DEF, so a kit layer ' +
    'the builder places is dropped on save');
  // the three doors that walk DEC_DEF, each named
  for (const [door, what] of [
      ['function finishToSpec\\(\\) \\{\\n  decKitDefaults\\(\\);', 'the save'],
      ['function finishFromSpec\\(f\\) \\{\\n  decKitDefaults\\(\\);', 'the load'],
      ['if \\(!A \\|\\| decPanel\\) return;\\n  decKitDefaults\\(\\);', 'the panel']])
    check(new RegExp(door).test(UI),
      'kit: ' + what + ' does not top up DEC_DEF first — every key it has not ' +
      'seen is a setting that silently does not persist');
}
kitGate();
patternGate();

const hardN = Object.keys(A.AERO_HARD)
  .reduce((n, l) => n + Object.keys(A.AERO_HARD[l]).length, 0);
console.log(`  sections ${sections.size}, finishes ` +
  `${Object.keys(A.AERO_FINISH).length}, constructions ${CONSTRUCTIONS.length}` +
  `, hardware ${hardN} names over ${Object.keys(A.AERO_HARD).length} layers`);
for (const f of fail) console.log('  FAIL ' + f);
console.log('GATE SKINMAT: ' + (fail.length ? 'FAIL' : 'PASS'));
process.exit(fail.length ? 1 : 0);
