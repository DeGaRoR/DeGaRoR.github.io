// CAGE UI — the shared demonstrator runtime for _cage2/_cage3 (and later
// pages). Throwaway, gitignored with the _cage* family, never in MANIFEST.
//
// Rendering is THREE.JS (the project's pinned vendor/three.min.js, r128)
// with a real z-buffer — the earlier hand-rolled canvas painter caused a
// stream of sort/culling artefacts that were pure renderer, not geometry
// (user verdict: "I'm fed up diagnosing renderer issues"). Pages must load
// ../vendor/three.min.js before this file.
//
// A page defines window.CAGE_PAGE = {
//   defaults:   param overrides applied on top of CAGE_PARAMS,
//   groups:     extra advanced slider groups (appended to the base set),
//   defaultStep:'crease' | '2' | ...,
//   presets:    { name: {param overrides} } shown in a preset menu,
// } then loads _cage_gen.js and this file. The page's HTML skeleton must
// carry the header controls and the #view/#ui layout (see _cage8.html, the
// one standalone bench left since 2026-09-05).
'use strict';
// THE BOOT IS A NAMED FUNCTION (G35): standalone bench pages boot at load
// exactly as before; the GAME bundle sets window.CAGE_UI_LAZY before this
// script and calls CAGE_UI_BOOT() on first garage entry instead — the
// editor pays its build cost when opened, not at game boot. Re-entry is
// a no-op (CAGE_UI already set).
function CAGE_UI_BOOT() {
if (window.CAGE_UI) return;
const G = window.CAGE2;
const PAGE = window.CAGE_PAGE || {};
const $ = id => document.getElementById(id);

const SEC = {
  body:            '#8b95a2',
  windshield:      '#cc2f47',
  pillarWindow:    '#cc8314',
  pilotWindow:     '#1b67cc',
  pillarCabin:     '#12cc10',
  pasengerWindow:  '#5ecc12',
  drawnPane:       '#6ad81e',       // T2.2: the knife's panes, their own section
  pillarPassenger: '#2b28cc',
  pillarTail:      '#cc2b80',
  pillarFront:     '#8a5ecc',
  taper:           '#2fa89c',
  pillarTaper:     '#12ccb9',
  taperPanel:      '#aab6c2',
  skyWindows:      '#cc5a12',
  ceilingLoop:     '#3a3a3a',
  floorLoop:       '#1c1c1c',
  waistband:       '#cc12a8',
  joint:           '#d8dde4',
  boomTube:        '#8fa3b8',
  bulkhead:        '#8a7a5f',
  bulkTrim:        '#d8d2c4',
  baggage:         '#d9cfb0',
  firewall:        '#8a4a2f',
  fireProof:       '#d9dee3',
  fireSeal:        '#4a4f55',
  dash:            '#333a45',
  dashFace:        '#7d8896',
  shoulder:        '#b9b6ae',
  doorPanel:       '#6b4a36',
  headliner:       '#d8cfbd',          // CABIN-INTERIOR T1/T2
  cabWall:         '#bfb4a0',
  tube:            '#93a0ad',
  plywood:         '#b5854e',
  woodFrame:       '#8a6134',
  cloth:           '#cfc6b2',
  composite:       '#3a3f46',
  aluminium:       '#c3c9d0',
  toele:           '#aab3bd',
};

// ---- parameters -----------------------------------------------------------
const DEFAULTS = Object.assign(
  JSON.parse(JSON.stringify(G.CAGE_PARAMS)), PAGE.defaults || {});
const P = JSON.parse(JSON.stringify(DEFAULTS));

// MACROS RETIRED (user ruling 2026-08-17): multipliers over base params
// were two ways to state one fact — save-format ambiguity. Everything
// goes through sections now.

const BASE_GROUPS = [
  ['layout', [
    ['paxCount',  'pax bays',      0, 12, 1],
    ['paxLen',    'pax len',       0.4, 3.0, 0.01],
    ['pilotLen',  'pilot len',     0.1, 2.0, 0.01],      // (11 Nov: from 0.10, as the page's row)
    ['boomLen',   'boom len',      1.0, 6.0, 0.01],
    ['tailLen',   'tail len',      0.05, 0.6, 0.005],
    ['pillarW',   'pillar width',  0.00, 0.30, 0.005],
    ['cabPillarW','cabin pillar',  0.02, 0.30, 0.005],
    ['paxPillarW','pax pillar',    0.02, 0.30, 0.005],
  ]],
  ['section', [
    ['halfW',     'half width',    0.20, 1.00, 0.005],
    ['roofHalfW', 'roof half-W',   0.15, 0.90, 0.005],
    ['roofY',     'roof y',        0.40, 1.60, 0.005],
    ['keelY',     'keel y',       -1.60, -0.30, 0.005],
    ['floorY',    'floor y',      -1.20, 0.00, 0.005],
    ['ceilInset', 'ceil inset x',  0.20, 3.00, 0.01],
    ['waistY',    'waist y',      -0.40, 0.50, 0.005],
    ['bandH',     'band height',   0.01, 0.30, 0.002],
    ['ringPullIn','sill pull-in',  0.00, 0.15, 0.002],
  ]],
  ['aft + tail', [
    ['aftRoofY',  'aft roof y',    0.20, 1.20, 0.005],
    ['aftKeelY',  'aft keel y',   -1.20, -0.10, 0.005],
    ['tailHalfW', 'tail half-W',   0.02, 0.40, 0.002],
    ['tailRoofY', 'tail roof y',   0.10, 1.00, 0.005],
    ['tailKeelY', 'tail keel y',  -0.50, 0.30, 0.005],
  ]],
  ['windscreen', [
    ['wsRun',     'windscreen run', 0.20, 2.00, 0.01],
    ['wsTopOff',  'windscreen top off', 0.00, 0.50, 0.005],
    ['wsBaseBow', 'base bow',      0.00, 1.20, 0.01],
    ['wsCeilBow', 'ceil bow',      0.00, 0.60, 0.005],
    ['apilW',     'A-pillar w ×',  0.20, 3.00, 0.01],
    ['apilPerp',  'A-pillar perp', 0, 1, 0.05],
  ]],
  ['nose', [
    ['noseLen',   'nose len',      0.20, 2.50, 0.01],
    ['noseW',     'nose w ×',      0.50, 1.50, 0.01],
    ['pfW',       'front pillar ×',0.30, 3.00, 0.01],
    // WHAT THE FRONT OF THE NOSE IS (2026-09-11): firewall (the twin ring and
    // the flat-ish cap the cowl assembly bolts to) or aerodynamic (no
    // aperture band, a small drooped ring and a domed cap). It was written by
    // a derived select filed under the ENGINE and nowhere else; the page's
    // own list carries it now, with the loft that closes it.
    ['noseFinish', 'nose front',  0, 1, 1, ['firewall', 'aerodynamic']],
    ['cowlLoops', 'front rings',  0, 5, 1],
    ['cowlEase',  'ring ease',    0.00, 1.00, 0.01],
    ['cowlBulge', 'ring bulge',   0.85, 1.30, 0.005],
  ]],
  ['creases', [
    ['crPillar',  'pillars',       0, 3, 0.05],
    ['crSill',    'sill',          0, 3, 0.05],
    ['crKeel',    'keel',          0, 3, 0.05],
    ['crBand',    'waistband',     0, 3, 0.05],
    ['crCeil',    'ceil rail',     0, 3, 0.05],
    ['crFrame',   'windscreen frame', 0, 3, 0.05],
    ['crCap',     'caps',          0, 3, 0.05],
  ]],
  ['glazing', [
    ['skylight',  'skylight',      0, 1, 1],
    ['skyExt',    'sky extent',    0, 5, 1, { when: P => +P.skylight }],
    ['winSillPilot', 'pilot win sill', 0, 0.9, 0.01],
    ['winSillPax',   'pax win sill',   0, 0.9, 0.01],
  ]],
  ['interior', [
    ['intOn',     'interior on',   0, 1, 1],
    ['intCons',   'construction',  0, 6, 1, ['composite', 'steel tube',
                                             'plywood', 'aluminium', 'aluminium tube', 'glassfibre', 'soft shell']],   // G2047: the sixth stop
    ['intBulk',   'aft bulkhead',  0, 1, 1],
    ['intFire',   'firewall',      0, 1, 1],
    ['intPillars','pillar bodies', 0, 1, 1],
    ['shellT',    'shell thickness', 0.01, 0.10, 0.002],
    ['intDash',   'dashboard',     0, 1, 1],
    ['instPod',   'instrument pod (no dash)', 0, 1, 1, ['off', 'on']],
    ['dashBack',  'dash setback',  0.01, 0.30, 0.005,
     { when: P => +P.intOn && +P.intDash }],
    ['dashLip',   'dash lip height', 0.01, 0.10, 0.002,
     { when: P => +P.intOn && +P.intDash }],
    ['dashDepth', 'dash depth',    0.05, 0.80, 0.01,
     { when: P => +P.intOn && +P.intDash }],
    ['dashCrease','dash crease',   0, 3, 0.05,
     { when: P => +P.intOn && +P.intDash }],
    // G3340: the arch (new builds) or the box (every build saved before it)
    ['dashStyle', 'dash style',    0, 1, 1, ['box', 'arch'],
     { when: P => +P.intOn && +P.intDash }],
    ['dashLegs',  'arch legs',     0, 2, 1, ['to the panel', 'to a rail', 'to the floor'],
     { when: P => +P.intOn && +P.intDash && +P.dashStyle === 1 }],
  ]],
  ['window joints', [
    ['rimW',      'rim size',     0.00, 0.04, 0.001],
    // G206: the strip's rise (a fraction of rimW) and the pane's step down
    ['rimRise',   'rim rise',     0.05, 1, 0.01],
    ['paneInset', 'pane inset',   -0.01, 0.01, 0.0005],
    ['paneThick', 'pane edge',    0, 0.01, 0.0005],
    ['rimRivet',  'frame rivets', 0, 0.10, 0.005],
    ['rimSides',  'rim sides',    4, 10, 1],
    ['rimArc',    'corner sections', 1, 6, 1],
    ['rimWin',    'window rims',  0, 1, 1],
    ['rimWs',     'windscreen rim', 0, 1, 1],
    ['rimDoor',   'door rim',     0, 1, 1],
    ['doorOn',    'pilot door',   0, 1, 1],
    ['doorPax',   'pax doors',    0, 1, 1],
    ['doorDeep',  'door to belly',0, 1, 1],
    ['doorSill',  'door sill',    0, 0.25, 0.002,
     { when: P => +P.doorOn }],
    ['doorSillPax','pax door sill',0, 0.25, 0.002,
     { when: P => +P.doorPax }],
  ]],
];
// a page may REPLACE the whole panel (the curated tree preview) or just
// append extra groups to the base set
const GROUPS = PAGE.groupsOverride
  ? PAGE.groupsOverride
  : BASE_GROUPS.concat(PAGE.groups || []);
// items may nest one level: ['sub name', [items...], 'open'?, {when}?]

// ---- three.js scene -------------------------------------------------------
// EXTERNAL SCENE (G36): when the GAME mounts the editor it hands a Group
// via window.CAGE_UI_SCENE before boot. The cage build then lives inside
// the game's own garage scene and is rendered by the game's own renderer
// — its hangar, its moods, its sRGB/ACES/shadow pipeline — and this file
// creates NO renderer, camera rig, canvas wiring or lights of its own.
// One renderer, one look: the cure for the G35.2-4 pipeline chase (user:
// "why wouldn't you just use the previous environment as it is and put
// the mesh in it?"). Standalone bench pages keep the whole local rig.
let yaw = -0.85, pitch = 0.30, drag = null, ZOOM = 1;
let M0 = null, MS = null;
const EXT = window.CAGE_UI_SCENE || null;
// namespaced ids first (the GAME's editor mount — its shell already owns
// #c and #ui), the bench pages' own ids as the fallback
const cv = EXT ? null : ($('cgC') || $('c'));
const renderer = EXT ? null : new THREE.WebGLRenderer({
  canvas: cv, antialias: true, preserveDrawingBuffer: true });
const scene = EXT || new THREE.Scene();
// a handle for measuring the bench from the console — every placement bug in
// the light arc was found by reading boxes, not by squinting at a screenshot
window.CAGE_SCENE = scene;
const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 200);
// W0.5a (r186): this bench drew under r128's LEGACY light model; three has only the physical one
// now, where a directional/hemisphere intensity means PI x what it did (render_world.js LIGHT_UNIT)
const LU = Math.PI;
const hemi = new THREE.HemisphereLight(0xdfe8f2, 0x33383f, 0.95 * LU);
const sun = new THREE.DirectionalLight(0xffffff, 0.75 * LU);
sun.position.set(-3, 4, -5);
const sun2 = new THREE.DirectionalLight(0xcfd8ff, 0.25 * LU);
sun2.position.set(4, -1, 3);
if (!EXT) {
  scene.background = new THREE.Color(0x12151a);
  scene.add(hemi); scene.add(sun); scene.add(sun2);
  // THE STANDALONE BENCH NEEDS AN ENVIRONMENT FOR AEROSKIN, and G35.3 is why:
  // Lambert's diffuse term has no 1/pi and Standard's BRDF does, so a rig
  // whose intensities were picked against Lambert renders Standard about pi
  // darker. This rig was picked against Lambert. The G35 arc already proved
  // that CHASING the game's pipeline here is a dead end — G36 replaced it
  // with "the editor renders in the game's own scene" — so this is
  // deliberately NOT that: one neutral gradient probe, enough that a
  // Standard material has something to reflect and the bench stays a usable
  // working surface.
  //
  // THE BENCH IS NOT WHERE THE LOOK IS JUDGED. The room is. Anything read
  // off this rig is a shape, not a colour.
  try {
    const g = document.createElement('canvas');
    g.width = 4; g.height = 64;
    const gx = g.getContext('2d');
    const gr = gx.createLinearGradient(0, 0, 0, 64);
    gr.addColorStop(0.00, '#c8d8ec');            // sky
    gr.addColorStop(0.52, '#8b939c');            // horizon
    gr.addColorStop(1.00, '#2a2722');            // ground
    gx.fillStyle = gr; gx.fillRect(0, 0, 4, 64);
    const et = new THREE.CanvasTexture(g);
    et.mapping = THREE.EquirectangularReflectionMapping;
    et.colorSpace = THREE.SRGBColorSpace;
    const pm = new THREE.PMREMGenerator(renderer);
    pm.compileEquirectangularShader();
    scene.environment = pm.fromEquirectangular(et).texture;
    pm.dispose(); et.dispose();
    // AND NOTHING ELSE. Setting renderer.outputEncoding here would be the
    // obvious next step and it is the wrong one: it moves EVERY existing
    // bench page's authored colours, and G38's ruling is that the layers'
    // own tables and the bench's own look stay untouched. Adding an
    // environment is surgical by comparison — r128 routes scene.environment
    // to Standard/Physical materials ONLY, so the Lambert families that make
    // up the rest of the bench cannot see it and do not move.
  } catch (e) {}
}
let meshObj = null, cageObj = null, refObj = null, loopsObj = null;
let quadObj = null, quadDrag = null;     // WINDOWS-FREE: the free quads' corner handles, and the one in the hand
let centre = new THREE.Vector3(), fitR = 3, centreOv = null;

const matCache = {};
// view transparency: THREE CONCEPTUAL FAMILIES (user 2026-08-19), each
// with its own alpha — fuselage (the exterior cage skin), interior SKIN
// (the sheet linings: plywood/toele/cloth/composite shell) and interior
// STRUCTURE (frames, posts, tubes, dash, bulkhead, firewall). Glass
// keeps its own alpha on top.
// glassA STARTS AT 1 (2026-08-31). It was 0.35 — a see-into-the-cabin
// default from before the glazing had a clarity dial of its own — and
// since matOf takes min(view, clarity), that default silently CAPPED every
// pane's material at 0.35 on every machine: clarity above it did nothing,
// and the flown snapshot baked the capped pane in. The view alpha is a way
// of LOOKING and still wins when it asks for less; a default that always
// asks for less was a cap wearing a preference's clothes.
const VIEW = { glassA: 1, bodyA: 1, skinA: 1, structA: 1, cowlA: 1,
               loops: 0, xray: 0 };   // G439: the canopy loops hidden by default
// layers read viewer state (the cowl layer's alpha) through this — G29
window.CAGE_VIEW = VIEW;
// SEE INSIDE (the user: "maybe we should have a view where the interior is
// visible, and not the fuselage, to be able to get to the engine and the
// cockpit through clicking"). One switch, and it is not a sixth alpha: the
// five dials each answer "how much of THIS family do I want to see through",
// and this answers a different question — "get the covering out of my way so
// I can work on what is under it". It therefore TAKES WHICHEVER ASKS FOR
// LESS — the rule the glazing already follows, so a builder who has dragged
// the fuselage below it keeps their own value — and it does the one thing no
// alpha does: what you can see through, you can also CLICK THROUGH. See `viewThru` below and the pick in
// src/viewer/app.js — a covering you can see the seats through and cannot
// click past is the same disappointment `cowl α` had before G113.4.
const XRAY_A = 0.12;
// ...and the layers take the same number from here rather than each picking
// their own: a cowl at 0.15 over a fuselage at 0.12 is two x-rays, and the
// eye reads the difference as the cowl still being there.
VIEW.xrayA = XRAY_A;
const COWL_GHOST = 0.15;   // WS-147: the ghost cowl's dial, "transparent, or almost" (G113.4's value; the builder's toggle now)
// (G1985: the one list, _cage_gen.js's - cageGlazedM2 measures the same set)
const GLASSM = G.CAGE_GLASS_MATS;
const INTSKIN = new Set(['plywood', 'cloth', 'composite', 'toele', 'headliner', 'cabWall']);   // + CABIN-INTERIOR's split
// boomTube = the G26 rod: it IS structure — fading the fuselage skin
// must leave the rod standing (the naked Ruckus test)
// taperPanel = the sheets bolted over the rod's tightening truss (G26). They
// are the TRUSS's own cladding, switched on by their own row, so a "no skin"
// build keeps them the way it keeps the tubes they are riveted to — the
// user's rod ultralight lost them at skinOn 0 and read as bare pipe (G187).
const INTSTRUCT = new Set(['bulkhead', 'bulkTrim', 'baggage', 'firewall', 'fireProof', 'fireSeal',
                           'dash', 'dashFace', 'tube',
                           'woodFrame', 'aluminium', 'boomTube', 'taperPanel']);
// WHAT THE X-RAY TAKES AWAY, and what it must leave standing. It takes the
// COVERING — the outer skin, its glazing, and the interior linings that are
// the same covering seen from inside — because those are what stand between
// you and the cockpit. It leaves the STRUCTURE (frames, posts, tubes, the
// firewall, the bulkhead, the dash, the rod boom): an aeroplane with its skin
// off is a frame with an engine in it, not an empty outline, and the frame is
// half of what you came in to look at.
const xrayThru = name => !!VIEW.xray && !INTSTRUCT.has(name);
const xrayA = name => xrayThru(name) ? XRAY_A : 1;
const alphaOf = name =>
  Math.min(xrayA(name),
    GLASSM.has(name) ? Math.min(VIEW.glassA, VIEW.bodyA)
      : INTSKIN.has(name) ? VIEW.skinA
      : INTSTRUCT.has(name) ? VIEW.structA
      : VIEW.bodyA);
// the pick asks the same question the material did (src/viewer/app.js): one
// answer, so a section can never be see-through and still block a click
VIEW.thru = xrayThru;
const colOf = name => new THREE.Color(
  !$('color').checked ? '#b9c6d4' : (SEC[name] || '#5a6470'));

// AEROSKIN (G67). The bench's flat Lambert palette is still what a SECTION
// view wants — the section colours ARE the diagnostic, and G38's whole point
// was that colour should be the only variable while the loop was being
// validated ugly. So the material mode is a switch, and AEROSKIN is the other
// position of it:
//
//   sections   flat colour per SEC name (the palette, unchanged)
//   material   the finish for this section under the current construction,
//              with the section's colour tinting its albedo
//
// One factory for both worlds: the GAME's matFor calls the same
// aeroMaterial(), so the garage and the flown aeroplane are the same code and
// cannot drift. That is the answer to "the shaders used for the planes should
// be as consistent as possible".
const AK = () => (typeof window !== 'undefined' && window.AEROSKIN) || null;
const aeroOn = () => !!(AK() && $('mat') && $('mat').value === 'material');
// metres per unit of the field and of object space: the cage builds in its
// own units and the mesh is scaled by FS, so this is the one number that puts
// a 0.30 m weave at 0.30 m on screen (see uFieldM in aeroskin.js)
const fieldM = () => (G.CAGE_UNIT || 1) * (P.planeScale || 1);
// the construction the SKIN is made of. The cage's own interior model already
// carries this per section (cageInterior's consMap: 'carbon' | 'tube' |
// 'wood' | 'metal'), and its tokens are the ones GEN_MATERIALS uses under
// different names — the mapping is stated once, here.
// (cageSpec builds the same list from intCons; the internal token stays
// 'metal' and is NOT renamed casually — G14's ruling — while the material the
// player reads is 'aluminium')
const CONS_MAP = { tube: 'tubeFabric', wood: 'wood', metal: 'alloy',
                   carbon: 'carbon', alu: 'aluTube',     // G466: the ultralight's bolted 6061 + Dacron
                   glass: 'glass',                       // G2047 (DMG-COMPOSITE): E-glass / epoxy
                   soft: 'softShell' };                  // WEIGHT STUDY L4: poles + ripstop
// THE MEMBER SCREWS' NUMBERS (G214), metres, or null when hidden or when the
// construction has none to show (fabric is stitched, not screwed)
const memFOf = () => {
  if (!+P.memFast) return null;
  const c = consOf();
  if (c === 'tubeFabric' || c === 'aluTube' || c === 'softShell') return null;   // a sail is sewn, not screwed
  return [+P.memPitch || 0.03, +P.memDia || 0.0025, +P.memRise || 0.0004];
};
const consOf = () => CONS_MAP[['carbon', 'tube', 'wood', 'metal', 'alu', 'glass', 'soft'][
  Math.max(0, Math.min(6, Math.round(P.intCons || 0)))]] || 'tubeFabric';
// which section is on which shader branch — filled by meshFrom from the
// mesh's own groups, so there is ONE description of the split (G66)
const matSurf = {};
// THE PLAYER'S OWN CHOICES, per section: a colour (tinting the albedo) and a
// finish override. Both persist as one JSON pref, the shape G41's hangar
// parts already proved — one key, restores with the build.
const secTint = {};
const secFin = {};
// THE PER-SECTION DIALS (the user: "I'd want to be able to control scaling,
// roughness and normal/bump size for every material"). Multipliers on the
// finish's own numbers, so 1 is the material as designed and the finish table
// stays the authority on what a material IS. Absent means 1 and costs no
// storage: only the sections somebody has actually dialled are written.
const secTile = {}, secRough = {}, secNrm = {};
// G206: the sheen (clear coat) and the large-scale field, same shape
const secCc = {}, secField = {};
// G215: the metal flake in the paint, 0..1
const secMetal = {};
// G217: the field's wavelength, x the finish row's own (the cowl's dial)
const secFieldL = {};
// THE PART'S OWN CONDITION (G114, answering G70's "no per-part condition"):
// a multiplier on the material's ageing rate, walked down the chains like
// the dials — the one dial still sets the aeroplane, this says how much of
// it each part shows. Absent means 1 and costs no storage.
const secWear = {};
// THE WEATHERING'S FOUR MACROS (G345, replacing G70's one condition dial):
// age (the years), flight (the hours), bush (grass and dirt strips), rain
// (parked outside). Everything they do and everywhere it lands is derived
// (aeroweather.js's tables; applyWeather measures the sources) — these four
// are the only things anybody sets. They are UNIFORMS: a row moves the
// aeroplane live and rebuilds nothing.
const WEAR = { age: 0, flight: 0, bush: 0, rain: 0 };
const WEAR_KEYS = ['age', 'flight', 'bush', 'rain'];
const WEAR_LABEL = { age: 'age', flight: 'flying', bush: 'bush strips', rain: 'rain' };
const WEAR_TIP = {
  age: 'the years: chalked and faded paint, chips and peel at every edge, rust on steel, everything rougher, the cabin worn bare where hands and feet go',
  flight: 'the hours: exhaust soot, dust on the tops, belly dirt, insects on every forward face, streaks swept aft',
  bush: 'grass and dirt strips: mud thrown by every wheel, thick dirt in the depressions and the cabin corners — none of it on a paved aeroplane',
  rain: 'parked outside: drips down every flank, rust bleeding from the chips, the dust WASHED off the tops',
};
const AERO_PREF = 'flydiy.aeroSections';
function aeroLoadPrefs() {
  try {
    const j = JSON.parse(localStorage.getItem(AERO_PREF) || '{}');
    Object.assign(secTint, j.tint || {});
    Object.assign(secFin, j.finish || {});
    Object.assign(secTile, j.tile || {});
    Object.assign(secRough, j.rough || {});
    Object.assign(secNrm, j.nrm || {});
    Object.assign(secWear, j.wearM || {});
    Object.assign(secCc, j.cc || {});
    Object.assign(secField, j.field || {});
    Object.assign(secMetal, j.metal || {});
    Object.assign(secFieldL, j.fieldL || {});
    // G345: the four macros; a pre-G345 pref carried one {amount}
    if (j.wear && j.wear.amount != null) {
      WEAR.age = WEAR.flight = Math.max(0, Math.min(1, +j.wear.amount || 0));
    } else if (j.wear) for (const k of WEAR_KEYS) if (j.wear[k] != null) WEAR[k] = +j.wear[k];
    aeroLoadGlass(j);
  } catch (e) {}
}
// READ, MODIFY, WRITE — never write the whole key. This used to store
// `{tint, finish}` flat, which SILENTLY DELETED the decal block (G69 keeps
// its placement under `dec` in the same pref): changing one section's finish
// wiped where the registration sat, and you only found out after a reload.
// The wear block below would have been the second casualty.
// the glazing's dials come back with everything else — READ, MODIFY, WRITE,
// for the same reason the comment above gives
function aeroLoadGlass(j) {
  if (j && j.glass) for (const k in GLASS_DEFV)
    if (j.glass[k] !== undefined) GLASS[k] = j.glass[k];
}
function aeroSavePrefs() {
  try {
    const j = JSON.parse(localStorage.getItem(AERO_PREF) || '{}');
    j.tint = secTint; j.finish = secFin; j.wear = WEAR;
    j.tile = secTile; j.rough = secRough; j.nrm = secNrm;
    j.wearM = secWear; j.glass = GLASS;
    j.cc = secCc; j.field = secField; j.metal = secMetal;
    j.fieldL = secFieldL;
    localStorage.setItem(AERO_PREF, JSON.stringify(j));
  } catch (e) {}
}
// THE PREF IS A BENCH'S, NEVER THE GAME'S (G775, the user: "tests were
// loading the cessna, then the default plane came back, but with the cessna
// livery, the metallic paint, but still the original plane's color"). Every
// load writes its finish here (finishFromSpec -> aeroSavePrefs), and reading
// it back at script eval made the LAST aeroplane loaded in this browser the
// finish of the NEXT page's aeroplane — whenever that aeroplane's own finish
// never reached the editor, which is exactly the default plane: its spec has
// no cage, so the game's seed skips applySpec (app.js seedEditor). Measured
// in headless Chrome: the default plane booted with its own paint (the
// colour is `spec.paint`, not the finish) under the Cessna's metal flake on
// twelve sections and its two metallic markings — and the join then exported
// that state INTO the spec, so the next save kept it. In the game the spec is
// the finish's only owner (G105); the pref stays the bench pages' memory.
const aeroPrefsOwn = () => !(typeof window !== 'undefined' && window.CAGE_IN_GAME);
function aeroBootPrefs() { if (aeroPrefsOwn()) aeroLoadPrefs(); }
aeroBootPrefs();

// ---------------------------------------------------------------------------
// RECENT COLOURS (G156)
// ---------------------------------------------------------------------------
// The user: "Remember recent picked colors in the livery editor." A livery is
// two or three colours used over and over — a fuselage, a trim, an accent —
// and every well opened the OS picker with no memory of them, so the same
// colour was hunted down again once per section.
//
// ONE STRIP, NOT ONE PER WELL. There are three kinds of colour well in this
// file (a section's tint, a marking's ink, a pane's glass) and thirty-odd
// instances of them; a swatch row under every one would be noise on every row
// and three implementations of one idea. This is a single element that MOVES
// to whichever well has the focus.
//
// IT IS THE PERSON'S, NOT THE AEROPLANE'S — its own key, the way `cageExpert`
// is, and deliberately not in the spec: which colours you reached for last is
// not a property of the aeroplane and must never ride a saved build.
//
// Positioned and sized INLINE rather than from editor.css, because the wells
// are borrowed into `#edRows` in the game and stand in `#cgUi` on the benches,
// and the picker itself hangs off #edWrap in one and <body> in the other.
// Keying its looks off a stylesheet only one of those loads is the G112
// mistake exactly.
const RECENT_PREF = 'flydiy.recentColours';
const RECENT_N = 12;
let RECENT = [];
const isHex = h => typeof h === 'string' && /^#[0-9a-f]{6}$/i.test(h);
try {
  const j = JSON.parse(localStorage.getItem(RECENT_PREF) || '[]');
  if (Array.isArray(j)) RECENT = j.filter(isHex).slice(0, RECENT_N);
} catch (e) {}
function recentPush(hex) {
  if (!isHex(hex)) return;
  hex = hex.toLowerCase();
  RECENT = [hex].concat(RECENT.filter(h => h !== hex)).slice(0, RECENT_N);
  try { localStorage.setItem(RECENT_PREF, JSON.stringify(RECENT)); } catch (e) {}
}
// ---- THE PICKER (G187) --------------------------------------------------
// THE RECENT COLOURS LIVE INSIDE THE PICKER NOW (the user: "recent colours
// should be in the colour picker window"). An <input type=color> opens the OS
// dialog on its click, and that dialog has no DOM to put a swatch in — so the
// click is taken over (preventDefault stops the dialog) and a popup of our own
// opens instead: a saturation/value square, a hue bar, the hex, and the
// recent row. The hover strip that used to pre-empt the dialog is retired;
// its one job was to get the swatches in front of you before the dialog
// buried them, and now nothing buries them.
//
// IT IS HIDDEN WITH THE EDITOR. The old strip hung off <body> and closed on
// timers, so it OUTLIVED THE SCREEN: fly with a well hovered and the strip
// stayed up over the runway (the user: "it even survives the flight context,
// that's ridiculous"). The popup mounts under #edWrap when there is one, so
// `hidden` on the editor hides it too; app.js calls `CAGE_RECENT.hide()` on
// the switch as well; and a pointer down anywhere outside, Escape, a scroll
// of the column or the window losing focus all close it. On the benches
// (no #edWrap) it mounts on <body> as before.
//
// `input` fires live while dragging so the aeroplane follows; ONE `change`
// fires on commit (click outside, Enter, a swatch), which is what RECORDS a
// recent colour — the twenty shades passed on the way are never recorded.
// Escape puts the well back to the colour it opened with.
let pkEl = null, pkFor = null, pkHex0 = '', pkH = 0, pkS = 0, pkV = 0;
let pkSV = null, pkHue = null, pkHexIn = null, pkRow = null, pkDrag = null;
const PK_W = 180, PK_SVH = 118, PK_HH = 12;
const hexToRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const rgbToHex = (r, g, b) => '#' + [r, g, b].map(x =>
  Math.round(Math.max(0, Math.min(1, x)) * 255).toString(16).padStart(2, '0')).join('');
const rgbToHsv = ([r, g, b]) => {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d > 1e-9) {
    h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
  }
  return [h, mx > 1e-9 ? d / mx : 0, mx];
};
const hsvToRgb = (h, s, v) => {
  const c = v * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - c;
  const k = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x]
          : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [k[0] + m, k[1] + m, k[2] + m];
};
const pkHex = () => rgbToHex(...hsvToRgb(pkH, pkS, pkV));
function pkPaint() {
  if (!pkSV) return;
  const cs = pkSV.getContext('2d'), W = PK_W, H = PK_SVH;
  const [hr, hg, hb] = hsvToRgb(pkH, 1, 1);
  const gx = cs.createLinearGradient(0, 0, W, 0);
  gx.addColorStop(0, '#fff'); gx.addColorStop(1, rgbToHex(hr, hg, hb));
  cs.fillStyle = gx; cs.fillRect(0, 0, W, H);
  const gy = cs.createLinearGradient(0, 0, 0, H);
  gy.addColorStop(0, 'rgba(0,0,0,0)'); gy.addColorStop(1, '#000');
  cs.fillStyle = gy; cs.fillRect(0, 0, W, H);
  cs.beginPath(); cs.arc(pkS * W, (1 - pkV) * H, 5, 0, Math.PI * 2);
  cs.lineWidth = 2; cs.strokeStyle = pkV > 0.5 && pkS < 0.5 ? '#000' : '#fff';
  cs.stroke();
  const ch = pkHue.getContext('2d');
  const gh = ch.createLinearGradient(0, 0, W, 0);
  for (let i = 0; i <= 6; i++)
    gh.addColorStop(i / 6, rgbToHex(...hsvToRgb(i * 60 % 360, 1, 1)));
  ch.fillStyle = gh; ch.fillRect(0, 0, W, PK_HH);
  const hx = pkH / 360 * W;
  ch.fillStyle = '#fff'; ch.fillRect(hx - 1.5, 0, 3, PK_HH);
  ch.fillStyle = '#000'; ch.fillRect(hx - 0.5, 0, 1, PK_HH);
  if (pkHexIn && document.activeElement !== pkHexIn) pkHexIn.value = pkHex();
}
// the well takes the value; `input` only — `change` waits for the commit
function pkApply() {
  if (!pkFor) return;
  const h = pkHex();
  if (pkFor.value === h) return;
  pkFor.value = h;
  pkFor.dispatchEvent(new Event('input', { bubbles: true }));
}
function pkCommit() {
  const t = pkFor;
  pkHide();
  if (!t) return;
  if (t.value !== pkHex0)
    t.dispatchEvent(new Event('change', { bubbles: true }));
}
function pkRevert() {
  const t = pkFor;
  pkHide();
  if (!t || t.value === pkHex0) return;
  t.value = pkHex0;
  t.dispatchEvent(new Event('input', { bubbles: true }));
}
// `hidden` AND display: an inline `display:flex` outranks the attribute's UA
// rule, so the attribute alone left the popup on screen (measured: hidden
// true, computed display flex — it only vanished while #edWrap was gone)
function pkHide() {
  if (pkEl) { pkEl.hidden = true; pkEl.style.display = 'none'; }
  pkFor = null; pkDrag = null;
}
// SUGGESTED COLOURS PER SECTION (CABIN-INTERIOR I2, the user 3 Nov: the headliner, wall and trim "paintable by the
// builder ... with warm tan offered as one swatch"): a section's own suggestions ride ahead of the recent ones, ringed
// so they read as offered rather than used; the well's section is its row's `data-sec`. A suggestion is only a
// swatch: nothing is painted until it is clicked.
const PK_SUGGEST = { headliner: [['#c49a6c', 'warm tan']], cabWall: [['#c49a6c', 'warm tan']] };
function pkSwatches() {
  pkRow.textContent = '';
  const row = pkFor && pkFor.closest ? pkFor.closest('[data-sec]') : null;
  const sug = (row && PK_SUGGEST[row.dataset.sec]) || [];
  const list = sug.map(([h, nm]) => [h, nm + ' (suggested)', 1])
    .concat(RECENT.filter(h => !sug.some(q => q[0] === h)).map(h => [h, h, 0]));
  pkRow.style.display = list.length ? 'flex' : 'none';
  if (!list.length) return;
  for (const [h, title, offered] of list) {
    const b = document.createElement('button');
    b.type = 'button'; b.title = title;
    b.style.cssText = 'width:14px;height:14px;padding:0;border-radius:3px;' +
      'cursor:pointer;border:1px solid ' + (offered ? '#f0d9a8' : 'rgba(255,255,255,.28)') + ';background:' + h;
    b.onclick = () => {
      [pkH, pkS, pkV] = rgbToHsv(hexToRgb(h));
      pkApply(); pkCommit();
    };
    pkRow.appendChild(b);
  }
}
function pkBuild() {
  pkEl = document.createElement('div');
  pkEl.className = 'cgPicker';
  pkEl.style.cssText = 'position:fixed;z-index:60;display:none;flex-direction:' +
    'column;gap:6px;padding:6px;border-radius:6px;background:#1b1d21;' +
    'border:1px solid rgba(255,255,255,.16);box-shadow:0 4px 14px #0009;' +
    'width:' + (PK_W + 12) + 'px;user-select:none';
  pkEl.hidden = true;
  // a pointer down inside must not blur the well (the row's own listeners
  // key on it), and must not count as "outside"
  pkEl.addEventListener('mousedown', e => e.preventDefault());
  pkEl.addEventListener('pointerdown', e => e.stopPropagation());
  pkSV = document.createElement('canvas');
  pkSV.width = PK_W; pkSV.height = PK_SVH;
  pkSV.style.cssText = 'display:block;border-radius:4px;cursor:crosshair;' +
    'touch-action:none';
  pkHue = document.createElement('canvas');
  pkHue.width = PK_W; pkHue.height = PK_HH;
  pkHue.style.cssText = 'display:block;border-radius:3px;cursor:ew-resize;' +
    'touch-action:none';
  const drag = (cv, fn) => {
    const at = e => {
      const r = cv.getBoundingClientRect();
      fn(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)),
         Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)));
      pkPaint(); pkApply();
    };
    cv.addEventListener('pointerdown', e => {
      e.preventDefault(); pkDrag = cv;
      try { cv.setPointerCapture(e.pointerId); } catch (err) {}
      at(e);
    });
    cv.addEventListener('pointermove', e => { if (pkDrag === cv) at(e); });
    const up = () => { pkDrag = null; };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
  };
  drag(pkSV, (u, v) => { pkS = u; pkV = 1 - v; });
  drag(pkHue, (u) => { pkH = u * 360; });
  const line = document.createElement('div');
  line.style.cssText = 'display:flex;align-items:center;gap:6px';
  pkHexIn = document.createElement('input');
  pkHexIn.type = 'text'; pkHexIn.spellcheck = false; pkHexIn.maxLength = 7;
  pkHexIn.style.cssText = 'flex:1;min-width:0;font:11px/1.4 monospace;' +
    'padding:2px 5px;border-radius:3px;border:1px solid rgba(255,255,255,.2);' +
    'background:#111;color:#ddd';
  pkHexIn.addEventListener('input', () => {
    const t = pkHexIn.value.trim();
    if (!isHex(t)) return;
    [pkH, pkS, pkV] = rgbToHsv(hexToRgb(t));
    pkPaint(); pkApply();
  });
  pkHexIn.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); pkCommit(); }
    else if (e.key === 'Escape') { e.preventDefault(); pkRevert(); }
    e.stopPropagation();
  });
  const ok = document.createElement('button');
  ok.type = 'button'; ok.textContent = 'ok';
  ok.style.cssText = 'font:11px/1 sans-serif;padding:3px 8px;border-radius:3px;' +
    'border:1px solid rgba(255,255,255,.25);background:#2a2d33;color:#ddd;' +
    'cursor:pointer';
  ok.onclick = pkCommit;
  line.appendChild(pkHexIn); line.appendChild(ok);
  pkRow = document.createElement('div');
  pkRow.className = 'cgRecent';
  pkRow.style.cssText = 'display:none;flex-wrap:wrap;gap:3px';
  pkEl.appendChild(pkSV); pkEl.appendChild(pkHue);
  pkEl.appendChild(line); pkEl.appendChild(pkRow);
  const host = document.getElementById('edWrap') || document.body;
  host.appendChild(pkEl);
  // OUT OF CONTEXT = CLOSED: anything that is not the popup or its well
  document.addEventListener('pointerdown', e => {
    if (!pkFor || pkEl.hidden) return;
    if (e.target === pkFor || pkEl.contains(e.target)) return;
    pkCommit();
  }, true);
  document.addEventListener('keydown', e => {
    if (!pkFor || pkEl.hidden) return;
    if (e.key === 'Escape') { e.preventDefault(); pkRevert(); }
    else if (e.key === 'Enter') { e.preventDefault(); pkCommit(); }
  }, true);
  document.addEventListener('scroll', e => {
    if (pkFor && !pkEl.hidden && e.target !== pkSV && !pkEl.contains(e.target))
      pkCommit();
  }, true);
  window.addEventListener('blur', () => { if (pkFor) pkCommit(); });
}
function pkShow(input) {
  if (!pkEl) pkBuild();
  if (pkFor && pkFor !== input) pkCommit();
  pkFor = input;
  pkHex0 = isHex(input.value) ? input.value.toLowerCase() : '#000000';
  [pkH, pkS, pkV] = rgbToHsv(hexToRgb(pkHex0));
  pkSwatches();
  pkEl.hidden = false; pkEl.style.display = 'flex';
  pkPaint();
  // measured once it is laid out, then CLAMPED to the window: the wells live
  // in the right-hand column, and a popup hung from the left edge of one near
  // the bottom would hang off the screen. Flips above the well when needed.
  const r = input.getBoundingClientRect(), s = pkEl.getBoundingClientRect();
  const vw = window.innerWidth || s.width, vh = window.innerHeight || s.height;
  let x = r.left, y = r.bottom + 4;
  if (x + s.width > vw - 6) x = Math.max(6, vw - 6 - s.width);
  if (y + s.height > vh - 6) y = Math.max(6, r.top - 4 - s.height);
  pkEl.style.left = Math.round(x) + 'px';
  pkEl.style.top = Math.round(y) + 'px';
}
// EVERY well routes through this one call. The click that would open the OS
// dialog opens ours; Enter/Space on a focused well the same; `change` (ours,
// fired once on commit) is what RECORDS.
function wellRecent(c) {
  c.addEventListener('click', e => { e.preventDefault(); pkShow(c); });
  c.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pkShow(c); }
  });
  c.addEventListener('change', () => { recentPush(c.value); });
}
if (typeof window !== 'undefined')
  window.CAGE_RECENT = { push: recentPush, list: () => RECENT.slice(),
                         attach: wellRecent, hide: pkHide };
// THE LAYERS ASK AEROSKIN, AND AEROSKIN ASKS HERE (G70). The gear, engine,
// cowl and cabin layers must know whether the aeroplane is wearing its
// finishes or the diagnostic palette, and none of them owns this select —
// so the switch is published once instead of four modules reaching into a
// DOM element that belongs to this file.
if (typeof window !== 'undefined') window.CAGE_AERO_ON = aeroOn;

// G1301: noted for the repaint (a page slice without the note answers the same material)
let PAINT_KIND = 'c';
const paintNote = (m, name) => typeof paintRec === 'function' ? paintRec(m, PAINT_KIND, name, null) : m;
// LINER-BACK (9 Nov): sd is the group's side - 'f' a skin face a liner lines (its front only), 'b' the liner on it (its
// back only), none the two-sided default every other face keeps (_cage_gen.js linerBack)
const SIDE_OF = sd => sd === 'f' ? THREE.FrontSide : sd === 'b' ? THREE.BackSide : THREE.DoubleSide;
const matOf = (name, sd, surfAt) => {
  const a = alphaOf(name);
  // THE SURFACE BRANCH IS IN THE KEY (8 Dec, GATE DERIVED's Spitfire WIP): the branch was read from matSurf (meshFrom's
  // groups) when the material was MADE and the key ignored it, so the first asker won for good - the wheel well's material
  // made for the wing's own well mesh (edWellWing, a knife cut with no aStruct: branch 0) dressed the cage mesh's fielded
  // wheelWell slot too, or the other way round, by build order: the derived reads (a layer not re-run) flipped it. A
  // caller whose geometry has no field (the wells' own meshes) says so with surfAt = 0; every other caller follows matSurf
  const sf = surfAt != null ? (surfAt ? 1 : 0) : (matSurf[name] ? 1 : 0);
  const note = m => surfAt != null ? (typeof paintRec === 'function' ? paintRec(m, PAINT_KIND, name, { surf: sf }) : m) : paintNote(m, name);
  if (aeroOn()) {
    const A = AK();
    // THE SECTION WEARS ITS MATERIAL UNTIL YOU PICK A COLOUR. The SEC palette
    // is a DIAGNOSTIC — magenta waistband, green pillars, chosen so sections
    // can be told apart — and it is not a livery. Defaulting the tint to it
    // would mean AEROSKIN's first impression is a harlequin, and it would
    // also apply the sRGB conversion to hexes that were picked without it.
    // So the stack starts where the user said it should: "base material from
    // the configurator, per section -> color picker tinting the albedo". No
    // pick, no tint — the finish's own colour, which is what doped fabric,
    // birch ply and alclad actually look like.
    const tint = secTint[name] != null ? secTint[name] : null;
    const key = 'a:' + name + ':' + a + ':' + (tint == null ? '-' : tint) +
                ':' + (secFin[name] || '') + ':' + consOf() +
                ':' + (secTile[name] || 1) + ':' + (secRough[name] || 1) +
                ':' + (secNrm[name] || 1) + ':' + (secWear[name] || 1) +
                ':' + (secCc[name] || 1) + ':' + (secField[name] || 1) +
                ':' + (secMetal[name] || 0) + ':' + (secFieldL[name] || 1) +
                ':' + String(memFOf()) +
                // THE GLAZING DIALS JOIN THE KEY (2026-08-31, the user:
                // "none of the sliders do anything"). aeroGlass's own pool
                // states the rule — "EVERY DIAL JOINS THE KEY, or two panes
                // with different settings silently share one material" —
                // and this cache in FRONT of it never learned it: a moved
                // slider rebuilt into the same key and was handed the pane
                // it had already built. The dials never reached the stand.
                (A.AERO_GLASS.has(name)
                  ? ':G' + [GLASS.opacity, GLASS.scratch, GLASS.wipe,
                            GLASS.grime, GLASS.refl, GLASS.rainbow, P.glazeMat || 0].join(',')
                  : '') + (sd ? ':S' + sd : '') + ':F' + sf;
    if (matCache[key]) return note(matCache[key]);
    if (A.AERO_GLASS.has(name)) {
      // the VIEW alpha still wins when it is asking for less: `glass a` is a
      // way of LOOKING at the build and must be able to see through it
      // T2.2: the glazing material's base numbers (aeroskin GLASS_MATS),
      // the builder's dials and the pane's own tint well on top
      const GM = A.aeroGlassMat ? A.aeroGlassMat(['acrylic', 'polycarbonate', 'glass', 'film'][Math.round(+P.glazeMat || 0)]) : {};
      // the material under the dials the builder MOVED (a dial at its
      // default is the material's to set)
      const dial = {};
      for (const k in GLASS) if (GLASS[k] !== GLASS_DEFV[k]) dial[k] = GLASS[k];
      const eff = Object.assign({}, GLASS, GM, dial);
      matCache[key] = A.aeroGlass(THREE, Object.assign({}, eff, {
        tint: secTint[name] != null ? secTint[name] : (eff.tint != null ? eff.tint : GM.tint),
        opacity: Math.min(a, eff.opacity),
        ext: GLASS_EXT[name] || [0, 0, 0, 0],
        // the condition dial reaches the glazing now, scaled by the pane's
        // own wear multiplier exactly as every other section's is
        // G345: the pane's own multiplier on the four macros — the macros are
        // uniforms now, so the dial no longer rebuilds the pane
        wear: (secWear[name] != null ? secWear[name] : 1),
        fieldM: fieldM() }));
    } else {
      matCache[key] = A.aeroMaterial(THREE, {
        // the construction picks the finish; the player's override wins
        finish: secFin[name] || A.aeroFinishFor(name, consOf()),
        // G68: the same construction also says how the structure SHOWS, and
        // only exterior skin carries it
        grm: consOf(), struct: A.aeroIsSkin(name) ? 1 : 0,
        tint, opacity: a, fieldM: fieldM(),
        hole: name === 'dashFace' ? 1 : 0,            // G279: cut behind the AI
        // the three dials; absent is the finish's own number
        tileK: secTile[name], roughK: secRough[name], nrmK: secNrm[name],
        ccK: secCc[name], fieldK: secField[name],
        metalK: secMetal[name],                       // G215
        fieldLK: secFieldL[name],                     // G217
        wearM: secWear[name],
        // G206.1: liners, frames, the dash and the fireproof sheet are in the
        // cabin; the exterior skin's back face is, by the factory's own rule
        inside: A.aeroIsInside && A.aeroIsInside(name) ? 1 : 0,
        // G207: a marking lands on the exterior skin and nowhere else
        decals: A.aeroDecOk ? A.aeroDecOk(name) : 1,
        // G214: the skin's screws along the real rings and rails — never on
        // a tube + fabric fuselage, which is stitched to its stringers
        memF: memFOf(),
        // the field is per-SECTION and pure (see _surf_check): the mesh
        // publishes which groups carry it, and meshFrom passes it in
        surf: sf,
        side: SIDE_OF(sd), exactSide: sd ? 1 : 0,   // (LINER-BACK: FrontSide is 0 - aeroMaterial's || would make it DoubleSide)
      });
    }
    return note(matCache[key]);
  }
  const neutral = !$('color').checked;
  const key = (neutral ? 'n:' : 'c:') + name + ':' + a + (sd ? ':S' + sd : '');
  if (!matCache[key]) {
    matCache[key] = new THREE.MeshLambertMaterial({ userData: { progOwner: 'editor / build mesh / section colour' },
      color: colOf(name),
      // glass is FRONT-SIDE only: with DoubleSide transparency the FAR
      // side of a curved pane rendered through the near one — its limb
      // read as a phantom circle on the bubble (user report). Interiors
      // + cutaway keep backfaces on everything else.
      side: GLASSM.has(name) ? THREE.FrontSide : SIDE_OF(sd),
      transparent: a < 1,
      opacity: a,
      depthWrite: a >= 1,          // translucent surfaces never occlude
    });
  }
  return matCache[key];
};

// THE LAYER SECTIONS' ONE-LINER (the per-part livery). The cage's sections
// come off the mesh's own groups; a LAYER's are declared in AEROSKIN's
// AERO_SEC and claimed here, at draw time, by the layer that owns them —
// which is what lets a wing follow the fuselage's paint and an aileron
// follow the wing's without either module knowing the other exists. The
// contract is gearMat's: null back means "draw what you drew before" (no
// AEROSKIN, material view off, or an undeclared name), so a standalone
// bench page keeps its flat palette.
//
// `g` carries GEOMETRY facts only — surf/fieldM/wing/ribM/struct/side/
// opacity, plus `cons` (the part's construction, phase B's per-part
// override rides in here) and `fin` (a layer-decided bottom-out finish,
// the propeller's material choice). The LOOKS come from the five override
// maps above, walked up the declared parent chain by aeroSecResolve — the
// same maps the cage rows write, so `spec.finish` carries these sections
// with no new machinery at all.
const SEC_LIVE = {};                    // section -> epoch it last drew in
const SEC_CTX = {};                     // section -> the g it last drew with
let SEC_EPOCH = 0;
// G1451 (RELEASE-FAST): WHICH LAYER DREW EACH SECTION - a release that keeps a layer keeps its sections live. A stamp
// made while a chain layer's own body runs is that layer's (its set renewed on each of its runs); a stamp made while
// the late hooks drain (the crew's floor) is the late set's.
let SEC_SINK = null;
function secOwn(name) {
  const CH = typeof window !== 'undefined' && window.CAGE_CHAIN, ly = CH && CH.cur ? CH.cur() : null;
  if (ly) { if (ly.secSeq !== ly.seq) { ly.secSeq = ly.seq; ly.secs = new Set(); } ly.secs.add(name); }
  else if (SEC_SINK) SEC_SINK.add(name);
}
let LATE_SECS = new Set();
const SEC_OVER = { fin: secFin, tint: secTint, tile: secTile,
                   rough: secRough, nrm: secNrm, wear: secWear,
                   cc: secCc, field: secField, metal: secMetal,
                   fieldL: secFieldL };
function secMat(name, g) {
  if (!aeroOn()) return null;
  const A = AK();
  if (!A || !A.AERO_SEC || !A.AERO_SEC[name] || !A.aeroSecResolve)
    return null;
  SEC_LIVE[name] = SEC_EPOCH;
  SEC_CTX[name] = g || {};
  if (typeof secOwn === 'function') secOwn(name);      // G1451 (a page slice without it - GATE LIVERY's - stamps alone)
  const r = A.aeroSecResolve(name, SEC_OVER,
    { cons: (g && g.cons) || consOf(), fin: g && g.fin });
  const m = A.aeroMaterial(THREE, {
    // `tint0` is the LAYER'S legacy palette colour — the birch-vs-beech of a
    // blade, a spat's pale grey — used only when the whole walk says nothing:
    // an inherited colour beats a default, a default beats the finish base
    finish: r.fin,
    tint: r.tint != null ? r.tint
      : (g && g.tint0 != null) ? g.tint0 : null,
    wearK: g && g.wearK,
    grm: (g && g.cons) || consOf(),
    struct: g && g.struct ? 1 : 0,
    // THE CLASS PASSES THROUGH (G108). It was collapsed to a 0/1 flag here,
    // so the fin — which asks for class 2 — arrived as a wing and a marking
    // aimed at the fuselage-and-tail could not tell them apart.
    wing: (g && +g.wing) || 0,
    surf: g && g.surf ? 1 : 0,
    fieldM: (g && g.fieldM != null) ? g.fieldM : 1,
    ribM: g && g.ribM,
    // WHICH OBJECT AXIS IS LATERAL. In the cage's own frame it is x; the
    // flown model frame is z and app.js says so there. `uSideAxis` has
    // documented this since G69 and nothing ever passed it, so it was 0
    // everywhere by accident rather than by agreement — and the box
    // projector cannot be built on an accident.
    sideAxis: (g && g.sideAxis != null) ? g.sideAxis : 0,
    // the box-mapped microsurface passes straight through (G113.3)
    boxDet: g && g.boxDet ? 1 : 0,
    boxPlane: (g && +g.boxPlane) || 0,
    side: (g && g.side != null) ? g.side : THREE.DoubleSide,
    opacity: (g && g.opacity != null) ? g.opacity : 1,
    // `tileK0` is the LAYER'S own base scale (G125.1: a laminated blade wants
    // its glue lines at blade pitch, not fuselage pitch) — it COMPOSES with
    // the builder's dial, so the dial's 1.0 still means "as this part was
    // designed". `detRot` turns the triplanar grain a quarter: spanwise
    // laminations on a blade, from the same sheet the fuselage lays fore-aft.
    tileK: (r.tileK != null ? r.tileK : 1) * ((g && g.tileK0) || 1),
    roughK: r.roughK, nrmK: r.nrmK, wearM: r.wearM,
    ccK: r.ccK, fieldK: r.fieldK,                    // G206
    metalK: r.metalK,                                // G215
    fieldLK: r.fieldLK,                              // G217
    // G206.1: the crew layer's sections (the seats, the floor) sit inside
    inside: (A.AERO_SEC[name] && A.AERO_SEC[name].layer === 'crew') ? 1 : 0,
    // G207: the flying surfaces, the cowl and the spats take a marking; the
    // engine, the mount, the gear, the struts, the crew do not
    decals: A.aeroDecOk ? A.aeroDecOk(name) : 1,
    detRot: g && g.detRot ? 1 : 0,
    // G345.1: which TURNING part this section dresses — the weathering
    // reads a blade and the spinner in their own polar frame
    spin: name === 'spinner' ? 2 : (name === 'prop' ? 1 : 0),
  });
  // G1301: noted for the repaint (a page slice without the note - GATE LIVERY's - answers the same material)
  return typeof paintRec === 'function' ? paintRec(m, 's', name, g) : m;
}
// G1301 (GARAGE-LAG-2): THE PAINT ROWS REPAINT, THEY DO NOT REBUILD. A colour well, a metallic or a dial changes
// which material a section wears and nothing else - and each notch of the picker rebuilt the whole aeroplane (the
// sheet, every layer: 250-370 ms on the box for a colour). Every material the build hands out passes through matOf
// (the cage's sections) or secMat (the layers'), and both are pure functions of the section, the layer's `g` and the
// override maps; so each material handed out is noted with the requests that produced it (PAINT_REQ, cleared at the
// head of every build), and a repaint asks the SAME factories the same requests over the moved maps and puts the
// answers in place of the old materials on the editor's meshes - the materials the build would have produced, from
// the same pools. Then the build's own tail: the panel sync, the weathering (it reads the bases), the follow rows and
// draw() (the clip, the autosave, the bench's dirty flag). It falls back to build() whenever it cannot answer for
// itself: no requests on record, a factory that answers null, one material handed out for requests that now answer
// differently, or a glass companion it does not know how to re-tint. `CAGE_UI.repaintOn = false` builds every time.
const PAINT_REQ = new Map();            // material -> Map(request key -> [kind, section, g])
// THE CRAFT FRAME A BUILD MEASURED IN. A build sets it from the mount as the PREVIOUS build's draw placed it (the sit
// follows the gear), and the layers publish craft-space uniforms in it (the footwell, the weathering's sources): after
// a change that moved the sit, the next build is the one that brings them up to date. A repaint publishes none, so it
// repaints only while the mount still stands where the last build measured it; otherwise it is that next build.
let CRAFT_KEY = null;
const craftKey = () => {
  const mnt = (window.CAGE_JOIN && window.CAGE_JOIN.mount && window.CAGE_JOIN.mount()) ||
              ((typeof window !== 'undefined') && window.CAGE_UI_SCENE);
  if (!mnt) return 'none';
  mnt.updateWorldMatrix(true, false);
  return mnt.matrixWorld.elements.join(',');
};
let PAINT_REC = true;
let EXT_PASS = null;                    // the game's understudy pass (EXT), run after a repaint as after the post chain
function paintRec(m, kind, name, g) {
  if (!m || !PAINT_REC) return m;
  let q = PAINT_REQ.get(m);
  if (!q) PAINT_REQ.set(m, q = new Map());
  let gk = '';
  if (g) try { gk = JSON.stringify(g); } catch (e) { gk = '?' + Math.random(); }
  const k = kind + ':' + name + ':' + gk;
  if (!q.has(k)) q.set(k, [kind, name, g ? Object.assign({}, g) : g]);   // a copy: a layer may reuse its g
  return m;
}
function repaint() {
  const t0 = performance.now(), info = (why, n) => { if (window.CAGE_UI) window.CAGE_UI.repaintInfo = { why, swapped: n || 0, ms: +(performance.now() - t0).toFixed(1) }; };
  if ((window.CAGE_UI && window.CAGE_UI.repaintOn === false) || !PAINT_REQ.size || !meshObj) { build(); info('build: off or nothing on record'); return; }
  if (craftKey() !== CRAFT_KEY) { build(); info('build: the sit moved since the last build'); return; }
  // THE CAGE'S OWN MESH IS REPAINTED SLOT BY SLOT: meshFrom made it as matNames.map(matOf), so each group's section
  // is known and a material two sections shared (the body and a liner on one finish, untinted) splits cleanly when
  // the pick reaches one of them. Every other mesh is repainted through the record: a material whose requests now
  // answer differently is shared by meshes this path cannot tell apart, and the repaint is a build.
  const names = meshObj.userData && meshObj.userData.matNames;
  const mm0 = Array.isArray(meshObj.material) ? meshObj.material : null;
  const ownSlots = !!(names && mm0 && mm0.length === names.length &&
    mm0.every((m, k) => { const q = PAINT_REQ.get(m); return !!(q && q.has('m:' + names[k] + ':')); }));
  const live = Object.assign({}, SEC_LIVE), ctx0 = Object.assign({}, SEC_CTX);
  const swap = new Map();
  let ok = true, mm1 = null, clash = '';
  PAINT_REC = false;
  try {
    const sides0 = meshObj.userData.matSides || [];          // LINER-BACK: each slot keeps its side
    if (ownSlots) mm1 = names.map((nm, k) => matOf(nm, sides0[k]));
    for (const [m, q] of PAINT_REQ) {
      let nu = null;
      for (const [kind, name, g] of q.values()) {
        if (kind === 'm' && ownSlots) continue;          // the cage mesh's own slots: answered above
        const x = kind === 's' ? secMat(name, g) : matOf(name, undefined, g && g.surf != null ? g.surf : undefined);
        if (!x || (nu && x !== nu)) { ok = false; clash = [...q.values()].map(v => v[0] + ':' + v[1]).join(' '); break; }
        nu = x;
      }
      if (!ok) break;
      if (nu && nu !== m) swap.set(m, nu);
    }
    if (mm1 && mm1.some(x => !x)) ok = false;
  } catch (e) { ok = false; }
  PAINT_REC = true;
  // secMat stamps the section's epoch and ctx as it answers: the build's own stamps stand
  for (const k in SEC_LIVE) delete SEC_LIVE[k];
  for (const k in SEC_CTX) delete SEC_CTX[k];
  Object.assign(SEC_LIVE, live); Object.assign(SEC_CTX, ctx0);
  if (!ok) { build(); info('build: a request answers otherwise (' + clash + ')'); return; }
  const meshMoved = ownSlots ? mm1.some((x, k) => x !== mm0[k])
    : (Array.isArray(meshObj.material) ? meshObj.material : [meshObj.material]).some(x => swap.has(x));
  if (swap.size || meshMoved) {
    // the glass companions: the cage's own (meshFrom's) is made again by meshFrom's own call over the new
    // materials; a companion anywhere else over a moved material is a door this path does not know
    const A0 = AK();
    let foreign = false;
    scene.traverse(o => {
      if (!o.isMesh || !o.userData || !o.userData.aeroCompanion || !o.parent || o.parent === meshObj) return;
      const hm = Array.isArray(o.parent.material) ? o.parent.material : [o.parent.material];
      if (hm.some(x => swap.has(x))) foreign = true;
    });
    if (foreign || (meshMoved && !(A0 && A0.aeroGlassCompanion))) { build(); info('build: a glass companion it does not know'); return; }
    scene.traverse(o => {
      if (!o.material || (o.userData && o.userData.aeroCompanion) || (ownSlots && o === meshObj)) return;
      if (Array.isArray(o.material)) { if (o.material.some(x => swap.has(x))) o.material = o.material.map(x => swap.get(x) || x); }
      else if (swap.has(o.material)) o.material = swap.get(o.material);
    });
    if (ownSlots && meshMoved) meshObj.material = mm1;
    // a layer's colour DERIVED from a swapped material (the cowl's twins) is the layer's to derive again, then the
    // understudy pass, as after the post chain
    if (PAGE.repaint) for (const f of PAGE.repaint) try { f(swap, scene); } catch (e) { console.error('page repaint hook:', e); }
    if (EXT_PASS) EXT_PASS();
    if (meshMoved) {
      for (const c of meshObj.children.slice()) if (c.userData && c.userData.aeroCompanion) meshObj.remove(c);
      meshGlass(meshObj);
    }
    // the record follows the swap: the next repaint starts from what the meshes now wear
    const next = new Map();
    const put = (t, k, v) => { let n = next.get(t); if (!n) next.set(t, n = new Map()); if (!n.has(k)) n.set(k, v); };
    for (const [m, q] of PAINT_REQ)
      for (const [k, v] of q) if (!(ownSlots && v[0] === 'm')) put(swap.get(m) || m, k, v);
    if (ownSlots) mm1.forEach((x, k) => put(x, 'm:' + names[k] + ':', ['m', names[k], null]));
    PAINT_REQ.clear();
    for (const [m, q] of next) PAINT_REQ.set(m, q);
  }
  // the build's own tail, in its order: the panel (decals re-read the paint block, as a build does), the second
  // panel look, the weathering (it reads the bases), the rows, the draw
  try { buildMatPanel(); decRange(); decApplyRanges(); applyDecals(); }
  catch (e) { console.error('CAGE_UI: the finish panels did not build —', e); }
  try { applyWeather(); } catch (e) { console.error('weather:', e); }
  applyRowVis();
  syncFollow();
  draw();
  info('swap', swap.size + (meshMoved ? 1 : 0));
}
// the panel's view of the walk, for its own rows' labels and wells: the
// same resolver, over the same maps, with the ctx the layer last drew with
const secResolve = name => {
  const A = AK();
  const g = SEC_CTX[name] || {};
  return A.aeroSecResolve(name, SEC_OVER,
    { cons: g.cons || consOf(), fin: g.fin });
};
// ...and the AUTO label's view, which masks the section's OWN finish: the
// auto option describes what picking it would DO, and with an override set
// that is the reset — a row must never claim to be following itself
const secResolveAuto = name => {
  const A = AK();
  const g = SEC_CTX[name] || {};
  const fin2 = Object.assign({}, secFin);
  delete fin2[name];
  return A.aeroSecResolve(name,
    { fin: fin2, tint: secTint, tile: secTile, rough: secRough, nrm: secNrm,
      wear: secWear, cc: secCc, field: secField, metal: secMetal,
      fieldL: secFieldL },
    { cons: g.cons || consOf(), fin: g.fin });
};
if (typeof window !== 'undefined') window.CAGE_SECMAT = secMat;
// G381: the fuselage's own resolver, so a layer can wear EXACTLY a cage
// section's material (the wing lens's joint strip = the windows' joint)
if (typeof window !== 'undefined') window.CAGE_MAT_OF = matOf;

// THE SURFACE FIELD on the geometry (G66). aStruct = [sL, sC, st, lv] —
// metres along the body, metres around the section, station, rail. It is
// what replaces a UV unwrap: one metric coordinate, so a tiled material is
// the same real size on every surface, and the station/rail pair is where
// the fasteners and seams come from because the lattice IS the structure.
//
// Geometry with no lattice (the rim beads, the interior liners and frames —
// everything the post-passes ADD) reads (0,0,0,0) here and takes the
// shader's triplanar branch instead. That split is per-MATERIAL, never
// within one, and _surf_check.js asserts it: a material that mixed the two
// could not be drawn at all.
function surfAttr(m) {
  const n = m.V.length, a = new Float32Array(n * 4);
  const A = m.A;
  if (A) for (let i = 0; i < n; i++) {
    const q = A[i];
    if (!q) continue;
    a[i*4] = q[0]; a[i*4+1] = q[1]; a[i*4+2] = q[2]; a[i*4+3] = q[3];
  }
  return new THREE.BufferAttribute(a, 4);
}

// THE CLEAR ARCH (the LS4, 13 Nov - the user: "an option for hiding that center arch there, for having a full complete
// bubble ... we just want not to see it, but we don't want the absence of it to affect the geometry"): the cage's
// `canClear` draws the cabin frame band's faces that stand between glass - glazing ahead of them and behind them along
// the body, and over the sill there - in the glass's own material. A DRAWING only: the sheet, its materials, the
// measured glazing, the join and the physics never see it. Map face index -> the glass material it wears; null when off.
function archClear(m) {
  if (!+P.canClear || !m || !m.F || !m.V) return null;
  const glass = [];
  for (const f of m.F) {
    if (!GLASSM.has(f.m) || f.v.length < 3) continue;
    let y = 0, z = 0; for (const vi of f.v) { y += m.V[vi][1]; z += m.V[vi][2]; }
    glass.push([y / f.v.length, z / f.v.length, f.m]);
  }
  if (!glass.length) return null;
  const out = new Map();
  m.F.forEach((f, fi) => {
    if (f.m !== 'pillarCabin' || f.v.length < 3) return;
    let y = 0, z = 0; for (const vi of f.v) { y += m.V[vi][1]; z += m.V[vi][2]; }
    y /= f.v.length; z /= f.v.length;
    let fwd = null, aft = null, sill = Infinity;
    for (const g of glass) {
      const dz = g[1] - z;
      if (Math.abs(dz) > 0.6) continue;
      sill = Math.min(sill, g[0]);
      if (dz > 0 && (!fwd || dz < fwd[1] - z)) fwd = g;
      if (dz < 0 && (!aft || dz > aft[1] - z)) aft = g;
    }
    if (fwd && aft && y > sill) out.set(fi, (fwd[1] - z < z - aft[1] ? fwd : aft)[2]);
  });
  if (!out.size) return null;
  // ...and whatever else stands IN the arch: the panes' seals along it and the frame's inner body (the band's box,
  // a seal's width either side, over the sill) - so the bubble reads as one piece
  let z0 = Infinity, z1 = -Infinity, y0 = Infinity, gm = null;
  for (const [fi, g] of out) { gm = g; for (const vi of m.F[fi].v) { z0 = Math.min(z0, m.V[vi][2]); z1 = Math.max(z1, m.V[vi][2]); y0 = Math.min(y0, m.V[vi][1]); } }
  const pad = 0.03;
  m.F.forEach((f, fi) => {
    if (out.has(fi) || GLASSM.has(f.m) || f.v.length < 3) return;
    let y = 0, z = 0; for (const vi of f.v) { y += m.V[vi][1]; z += m.V[vi][2]; }
    y /= f.v.length; z /= f.v.length;
    if (z > z0 - pad && z < z1 + pad && y > y0 + 0.02) out.set(fi, gm);
  });
  return out;
}
function meshFrom(m) {
  // indexed geometry with per-material groups: welded verts give the same
  // smooth normals the game viewer computes
  const pos = new Float32Array(m.V.length * 3);
  m.V.forEach((v, i) => { pos[i*3] = v[0]; pos[i*3+1] = v[1]; pos[i*3+2] = v[2]; });
  // LINER-BACK: one group per section AND side - a section whose faces are all lined is still one group (one draw);
  // only a section that mixes lined and unlined faces splits (matOf's sd, _cage_gen.js linerBack)
  const byMat = new Map(), sdOf = new Map();
  const clear = archClear(m);
  m.F.forEach((f, fi) => {
    const sd = f.back ? 'b' : f.backed ? 'f' : '';
    const fm = clear && clear.has(fi) ? clear.get(fi) : f.m;
    const bk = sd ? fm + '' + sd : fm;
    if (!byMat.has(bk)) { byMat.set(bk, []); sdOf.set(bk, sd); }
    const t = byMat.get(bk);
    // a FAN: quads as before; the knife's triangles and n-gons (G245) are
    // convex pieces of one flat-ish face, so the fan is exact for them
    for (let i = 1; i + 1 < f.v.length; i++) t.push(f.v[0], f.v[i], f.v[i + 1]);
  });
  const idx = [], mats = [], sides = [], groups = [];
  for (const [bk, tris] of byMat) {
    groups.push([idx.length, tris.length, mats.length]);
    for (const i of tris) idx.push(i);
    mats.push(sdOf.get(bk) ? bk.slice(0, bk.indexOf('')) : bk);
    sides.push(sdOf.get(bk));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aStruct', surfAttr(m));
  g.setIndex(idx);
  for (const [start, count, mi] of groups) g.addGroup(start, count, mi);
  // THE NORMALS ARE THE MESH'S OWN when it carries them (G245): a cut skin
  // computed from its faces would seam along every hole — the vertices on
  // the hole's edge see only one side. The knife fixes the skin's normals on
  // the welded surface before it cuts and lerps the new points from them;
  // vertices that no pass described (the rims, the interior, everything
  // added after) get the face average, which is what computeVertexNormals
  // would have given them.
  if (m.N && m.N.length) {
    const nor = new Float32Array(m.V.length * 3);
    const acc = new Float32Array(m.V.length * 3);
    const known = new Uint8Array(m.V.length);
    for (let i = 0; i < m.N.length; i++) {
      const n = m.N[i];
      if (!n || (n[0] === 0 && n[1] === 0 && n[2] === 0)) continue;
      known[i] = 1; nor[i*3] = n[0]; nor[i*3+1] = n[1]; nor[i*3+2] = n[2];
    }
    for (const f of m.F) {
      if (!f.v.some(i => !known[i])) continue;
      const k = f.v.length, n = [0, 0, 0];
      for (let i = 0; i < k; i++) {
        const a = m.V[f.v[i]], b = m.V[f.v[(i + 1) % k]];
        n[0] += (a[1]-b[1]) * (a[2]+b[2]); n[1] += (a[2]-b[2]) * (a[0]+b[0]);
        n[2] += (a[0]-b[0]) * (a[1]+b[1]);
      }
      for (const vi of f.v) if (!known[vi]) {
        acc[vi*3] += n[0]; acc[vi*3+1] += n[1]; acc[vi*3+2] += n[2];
      }
    }
    for (let i = 0; i < m.V.length; i++) {
      if (known[i]) continue;
      const l = Math.hypot(acc[i*3], acc[i*3+1], acc[i*3+2]) || 1;
      nor[i*3] = acc[i*3] / l; nor[i*3+1] = acc[i*3+1] / l; nor[i*3+2] = acc[i*3+2] / l;
    }
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  } else g.computeVertexNormals();
  // which draw group is on which shader branch — the material factory reads
  // it instead of re-deriving it, so there is ONE description of the split.
  // ONE INDEX PER GROUP is enough, and deliberately so: _surf_check asserts
  // that every material is PURE (all its faces fielded, or none), which is
  // the invariant the shader needs anyway. Scanning the whole range instead
  // would be O(indices x groups) on every slider drag for an answer the
  // first vertex already gives.
  const surfMats = mats.map((nm, gi) => !!(m.A && m.A[idx[groups[gi][0]]]));
  mats.forEach((nm, gi) => { matSurf[nm] = surfMats[gi]; });
  // EACH PANE'S OWN EXTENT, in field units, measured off the drawn mesh
  // (G113.2). This is what makes "toward the edge" a real distance on a real
  // pane: the alternative is a screen-space edge detect, and dirt that moves
  // when the camera does is not dirt. Only the glass sections pay for it, and
  // only over their own indices — this runs on every rebuild.
  {
    const A0 = AK();
    for (const k in GLASS_EXT) delete GLASS_EXT[k];
    if (A0 && A0.AERO_GLASS && m.A) mats.forEach((nm, gi) => {
      if (!A0.AERO_GLASS.has(nm) || !surfMats[gi]) return;
      const [st, ct] = groups[gi];
      let lo0 = 1e9, lo1 = 1e9, hi0 = -1e9, hi1 = -1e9;
      for (let i = st; i < st + ct; i++) {
        const q = m.A[idx[i]];
        if (!q) continue;
        if (q[0] < lo0) lo0 = q[0];
        if (q[0] > hi0) hi0 = q[0];
        if (q[1] < lo1) lo1 = q[1];
        if (q[1] > hi1) hi1 = q[1];
      }
      const F = fieldM();
      if (hi0 > lo0) GLASS_EXT[nm] = [lo0 * F, lo1 * F, hi0 * F, hi1 * F];
    });
  }
  PAINT_KIND = 'm';                      // G1301: the cage mesh's slots, by section (repaint)
  let mats0;
  try { mats0 = mats.map((nm, gi) => matOf(nm, sides[gi])); } finally { PAINT_KIND = 'c'; }
  const mesh = new THREE.Mesh(g, mats0);
  mesh.userData.surfMats = surfMats;
  mesh.userData.matNames = mats;
  mesh.userData.matSides = sides;                  // LINER-BACK: the group's side ('f' / 'b' / '')
  // THE GLASS COMPANION (G206): every pane is two draws — the multiply pass
  // rides the same faces as a child mesh one renderOrder earlier. Inert when
  // the panes are not AEROSKIN glass (the flat view), tagged so the join and
  // the highlight walk past it. See aeroskin.js's glass family header.
  meshGlass(mesh);
  return mesh;
}
function meshGlass(mesh) {
  const A0 = AK();
  if (A0 && A0.aeroGlassCompanion)
    A0.aeroGlassCompanion(THREE, mesh, mesh.material, m0 =>
      A0.aeroGlassTint(THREE, { tintLin: m0.color.getHex(),
                                opacity: m0.opacity }));
}

// THE FIELD, SEEN (G66). A 0.25 m checkerboard straight off (sL, sC): if the
// field is metric and unstretched the squares are squares, everywhere, at
// every station — which is the whole claim, and the cheapest way to falsify
// it is to look. The station/rail mode draws the lattice instead: integer
// stations and rails solid, GUARDS IN RED, because a guard is a
// Catmull-Clark pinning loop and no aeroplane has a former there — a red
// line where a rivet row will go is the bug this mode exists to catch.
// Unlit on purpose: this is a diagnostic, not a material.
const SURF_TILE = 0.25;
function surfMesh(m, mode) {
  const mesh = meshFrom(m);
  // W0.5b: a raw ShaderMaterial diagnostic; the node renderer draws the
  // lattice as normals until it is ported
  if (typeof window !== 'undefined' && window.FLYDIY_TSL_ON) { mesh.material = new THREE.MeshNormalMaterial({ userData: { progOwner: 'editor / surface field view / normals stand-in' }, side: THREE.DoubleSide }); return mesh; }
  const mat = new THREE.ShaderMaterial({ userData: { progOwner: 'editor / surface field view / checker and lattice' },
    side: THREE.DoubleSide,
    uniforms: { uTile: { value: SURF_TILE }, uMode: { value: mode === 'grid' ? 1 : 0 } },
    vertexShader: `
      attribute vec4 aStruct;
      varying vec4 vS; varying vec3 vN;
      void main() {
        vS = aStruct;
        vN = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float uTile; uniform int uMode;
      varying vec4 vS; varying vec3 vN;
      // a line AT every integer of x, one pixel wide whatever the zoom
      float atInt(float x) {
        float d = abs(x - floor(x + 0.5));
        return 1.0 - smoothstep(0.0, fwidth(x) * 1.2, d);
      }
      void main() {
        float lit = 0.45 + 0.55 * abs(normalize(vN).z);
        vec3 c;
        if (uMode == 1) {
          // THE LATTICE. A line at every integer station (blue) and every
          // integer rail (orange) — and NOTHING on a guard, because a guard
          // is a Catmull-Clark pinning loop and no aeroplane has a former
          // there. So the diagnostic is a line that should not exist: a
          // guard wrongly given an integer shows up as a DOUBLED line
          // beside a pillar, which is exactly the bug that would put a
          // rivet row on a subdivision artefact.
          c = vec3(0.16, 0.18, 0.22);
          c = mix(c, vec3(0.35, 0.80, 1.00), atInt(vS.z));
          c = mix(c, vec3(1.00, 0.75, 0.25), atInt(vS.w));
        } else {
          // the metric checker
          vec2 t = vec2(vS.x, vS.y) / uTile;
          float ck = mod(floor(t.x) + floor(t.y), 2.0);
          c = mix(vec3(0.20, 0.23, 0.28), vec3(0.78, 0.80, 0.84), ck);
          // the datum lines: sL = 0 is the FIREWALL, sC = 0 is the WAIST rail
          c = mix(c, vec3(0.2, 1.0, 0.4),
                  1.0 - smoothstep(0.0, fwidth(vS.x) * 1.5, abs(vS.x)));
          c = mix(c, vec3(1.0, 0.3, 0.8),
                  1.0 - smoothstep(0.0, fwidth(vS.y) * 1.5, abs(vS.y)));
        }
        // no field at all (the rim beads, the liners): flat grey, and it
        // should look like a DIFFERENT thing, because it is
        if (vS == vec4(0.0)) c = vec3(0.30, 0.28, 0.26);
        gl_FragColor = vec4(c * lit, 1.0);
      }`,
  });
  mesh.material = mesh.material.map(() => mat);
  return mesh;
}

// QUAD WIREFRAME (user 2026-08-19: "not triangulated, only quad topo").
// material.wireframe draws the TRIANGULATION the renderer needs — this
// walks the real face cycles instead, one LineSegments per material so
// the section colours and the family alphas still apply.
function quadWire(m) {
  const g = new THREE.Group();
  const byMat = new Map();
  for (const f of m.F) {
    if (!byMat.has(f.m)) byMat.set(f.m, []);
    byMat.get(f.m).push(f);
  }
  for (const [name, faces] of byMat) {
    const seen = new Set(), pos = [];
    for (const f of faces) {
      const vs = f.v;
      for (let k = 0; k < vs.length; k++) {
        const a = vs[k], b = vs[(k + 1) % vs.length];
        if (a === b) continue;                  // self-edge convention
        const key = a < b ? a + '_' + b : b + '_' + a;
        if (seen.has(key)) continue;
        seen.add(key);
        const A = m.V[a], B = m.V[b];
        pos.push(A[0], A[1], A[2], B[0], B[1], B[2]);
      }
    }
    if (!pos.length) continue;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position',
      new THREE.BufferAttribute(new Float32Array(pos), 3));
    const a = alphaOf(name);
    g.add(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ userData: { progOwner: 'editor / quad wireframe view / section lines' },
      color: colOf(name), transparent: a < 1, opacity: a })));
  }
  return g;
}

function curvatureMesh(m) {
  // non-indexed, per-face heat colour by max dihedral to neighbours
  const N = m.F.map(f => {
    const p = f.v.map(i => m.V[i]);
    const u = [p[1][0]-p[0][0], p[1][1]-p[0][1], p[1][2]-p[0][2]];
    const w = [p[3][0]-p[0][0], p[3][1]-p[0][1], p[3][2]-p[0][2]];
    const n = [u[1]*w[2]-u[2]*w[1], u[2]*w[0]-u[0]*w[2], u[0]*w[1]-u[1]*w[0]];
    const l = Math.hypot(n[0], n[1], n[2]) || 1;
    return [n[0]/l, n[1]/l, n[2]/l];
  });
  const EF = new Map();
  m.F.forEach((f, fi) => {
    for (let k = 0; k < 4; k++) {
      const a = f.v[k], b = f.v[(k+1)%4], key = a < b ? a+'_'+b : b+'_'+a;
      if (!EF.has(key)) EF.set(key, []);
      EF.get(key).push(fi);
    }
  });
  const dih = new Float32Array(m.F.length);
  for (const l of EF.values()) if (l.length === 2) {
    const d = Math.max(-1, Math.min(1,
      N[l[0]][0]*N[l[1]][0] + N[l[0]][1]*N[l[1]][1] + N[l[0]][2]*N[l[1]][2]));
    const a = Math.acos(d) * 180 / Math.PI;
    if (a > dih[l[0]]) dih[l[0]] = a;
    if (a > dih[l[1]]) dih[l[1]] = a;
  }
  const pos = [], col = [];
  m.F.forEach((f, fi) => {
    const a = Math.min(1, dih[fi] / 16);
    const r = 0.16 + 0.84 * Math.min(1, a * 2);
    const gg = 0.47 + 0.4 * (1 - a) - 0.35 * Math.max(0, a * 2 - 1);
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const v = m.V[f.v[i]];
      pos.push(v[0], v[1], v[2]);
      col.push(r, Math.max(0.08, gg), 0.12);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3));
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ userData: { progOwner: 'editor / curvature view / heat colours' }, vertexColors: true }));
}

function edgeLines(m, color, opacity) {
  const seen = new Set(), pos = [];
  for (const f of m.F || []) {
    const vs = f.v || f;
    for (let k = 0; k < vs.length; k++) {
      const a = vs[k], b = vs[(k+1)%vs.length];
      const key = a < b ? a+'_'+b : b+'_'+a;
      if (seen.has(key)) continue;
      seen.add(key);
      const A = m.V[a], B = m.V[b];
      pos.push(A[0], A[1], A[2], B[0], B[1], B[2]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ userData: { progOwner: 'editor / wire overlays / cage and reference edges' },
    color, transparent: opacity < 1, opacity }));
}

function disposeObj(o) {
  if (!o) return;
  o.traverse ? o.traverse(c => { if (c.geometry) c.geometry.dispose(); }) : 0;
  scene.remove(o);
}

// ---- the measurement pane + box -------------------------------------------
// The plane's own size, read off the DISPLAYED geometry's bounding box
// (so canopies, cut parts and the nose cap all count) in the world units
// CAGE_UNIT defines. Metres and feet-inches, because an aeroplane is
// quoted in both. The box is a display option; the pane is always on.
let dimsEl = null, dimsBox = null;
// AS-BUILT measure: a cut part flying out on `explode` must not change
// the aeroplane's dimensions, so every vertex is measured back at its
// own part's place (the faces carry their translation as cutOff).
// EXTERIOR ONLY — seals and interior linings ride an exploded door
// without recording the move, and they are inside the skin anyway, so
// they can never be what sets a dimension.
function measureBox(m, FS) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  const seen = new Set();
  for (const f of m.F) {
    if (f.m === 'joint' || f.m === 'doorSeal' || f.m === 'paneEdge' ||
        INTSKIN.has(f.m) || INTSTRUCT.has(f.m)) continue;
    const o = f.cutOff || [0, 0, 0];
    for (const vi of f.v) {
      const key = vi + ':' + (f.cutOff ? 1 : 0);
      if (seen.has(key)) continue;
      seen.add(key);
      const v = m.V[vi];
      for (let c = 0; c < 3; c++) {
        const p = (v[c] - o[c]) * FS;
        if (p < lo[c]) lo[c] = p;
        if (p > hi[c]) hi[c] = p;
      }
    }
  }
  if (lo[0] > hi[0]) return null;
  return new THREE.Box3(new THREE.Vector3(lo[0], lo[1], lo[2]),
                        new THREE.Vector3(hi[0], hi[1], hi[2]));
}
function fmtLen(m) {
  const ti = Math.round(m / 0.0254);           // total inches
  const ft = Math.floor(ti / 12), inch = ti % 12;
  return { m: m.toFixed(2) + ' m', imp: ft + '′ ' + inch + '″',
           inch: ti + '″' };
}
function updateDims(box, FS) {
  if (!dimsEl || !box) return;
  const sz = box.getSize(new THREE.Vector3());
  const row = (label, v) => {
    const f = fmtLen(v);
    return '<div style="display:flex;gap:9px;align-items:baseline">' +
      '<span style="width:46px;color:#7d8996">' + label + '</span>' +
      '<b style="width:58px;font-weight:500">' + f.m + '</b>' +
      '<span style="width:56px;color:#5db3ff">' + f.imp + '</span>' +
      '<span style="color:#4a525c">' + f.inch + '</span></div>';
  };
  const sc = (P.planeScale != null ? P.planeScale : 1);
  dimsEl.innerHTML =
    '<div style="color:#7d8996;letter-spacing:.14em;font-size:9px;' +
    'margin-bottom:4px">DIMENSIONS</div>' +
    row('length', sz.z) + row('width', sz.x) + row('height', sz.y) +
    '<div style="color:#4a525c;margin-top:4px;font-size:10px">1 cage unit = ' +
    (G.CAGE_UNIT || 1).toFixed(3) + ' m  ·  scale ×' + sc.toFixed(3) +
    '</div>';
  disposeObj(dimsBox); dimsBox = null;
  if ($('dimsBox') && $('dimsBox').checked) {
    dimsBox = new THREE.Box3Helper(box.clone(), 0x5db3ff); dimsBox.material.userData.progOwner = 'editor / dimensions / bounds box';
    dimsBox.material.transparent = true;
    dimsBox.material.opacity = 0.55;
    scene.add(dimsBox);
  }
}

// ---- build ----------------------------------------------------------------
// G680 (A4-FREEZE): buildSteps is the build as a generator with ONE yield, between the sheet (the mesh, the decals)
// and the page's post chain (the layers): ~0.5 + ~0.45 s for a larger aeroplane, which as one task was the longest
// of parked.js's captures under the roll-out screen (applySpecSteps). build() runs it to the end - every slider,
// every door, exactly as before.
let cabinCover = () => {};   // QOL 5 / WS-040: the cabin's darkening set for this build and this view (set in the build)
function build() {
  // PERF-SLIDERS: a plain build may have changed the build itself (the rows' timed previews are forgotten); a drag tick
  // over the budget keeps the value only (HELD), or builds the row's own layers (LITE: BUDGET.lite)
  if (!DRAG_TICK && !RELEASE && !CG_ONLY) budgetForget();
  if (DRAG_TICK && !BUDGET.force && budgetHold()) return;
  const t0 = performance.now(), g = buildSteps();
  try { while (!g.next().done); } finally { geBuilt(performance.now() - t0); }
}
// PHONE-EDIT-PERF (D, 2 Nov - the user's S20 FE: "second long waits, impossible to operate", and the log could only say
// "TimerHandler:setTimeout 8550ms; DOMWindow.onpointerup up 1510ms"): THE GARAGE'S EDITS IN THE FLIGHT RECORDER. Every
// handler that builds (a row's input / change / typed value, the pointer up, the 350 ms pause) is timed as ONE edit and
// logged as a 'gedit' event: the row's key, how (drag / input / release / typed / pause, or a bare call: the CG
// handshake 'cg', a switch), the handler's whole ms, the builds in it and their ms, the sheet's ms, the build's path
// (deform / preview / detail / release plan / whole, and why a release went whole), the post chain's layers that ran
// (the last build's, the eight longest) and the game's CAGE_ON_BUILD. A drag's ticks are COUNTED, not logged (a tick a
// frame: the counters below are numbers in place, nothing allocated) and ride the release's event; a tick of 50 ms or
// more is logged on its own (a frame that long is the cost being looked for). Nothing here changes what is built.
// tools/analyze_log.js prints them (GARAGE EDITS).
const GE = { on: 0, t0: 0, build: 0, nb: 0, sheet: 0, path: '', why: '', onBuild: 0, key: '', ticks: 0, tickSum: 0, tickMax: 0, tickBuild: 0 };
const geNow = () => (window.__realNow ? window.__realNow() : performance.now());   // (a rig's real clock, as the chain's)
const geR = x => Math.round(x * 10) / 10;
function geBegin() {
  if (GE.on++ > 0) return;
  GE.t0 = geNow(); GE.build = 0; GE.nb = 0; GE.sheet = 0; GE.path = ''; GE.why = ''; GE.onBuild = 0;
}
function geEnd(how, key) {
  if (GE.on <= 0) return;
  if (--GE.on > 0) return;
  geDone(how, key || GE.key, geNow() - GE.t0);
}
function geDone(how, key, ms) {
  if (!GE.nb && ms < 4) return;              // nothing built, nothing to say
  if (how === 'drag' && ms < 50) { GE.ticks++; GE.tickSum += ms; GE.tickBuild += GE.build; if (ms > GE.tickMax) GE.tickMax = ms; return; }
  const R = typeof window !== 'undefined' ? window.FLIGHT_REC : null;
  if (!R || typeof R.event !== 'function') { if (how !== 'drag') GE.ticks = GE.tickSum = GE.tickMax = GE.tickBuild = 0; return; }
  const CH = window.CAGE_CHAIN, L = GE.nb && CH && Array.isArray(CH.last) ? CH.last : null;
  let layers = '';
  if (L) layers = L.filter(l => l.ran && l.ms >= 1).sort((a, b) => b.ms - a.ms).slice(0, 8).map(l => l.name + ' ' + Math.round(l.ms)).join(', ');
  const d = { k: key || null, how, build: geR(GE.build), builds: GE.nb, sheet: geR(GE.sheet), path: GE.path || null, why: GE.why || null,
              layers, onBuild: geR(GE.onBuild) };
  if (how !== 'drag' && GE.ticks) { d.ticks = GE.ticks; d.tickMean = geR(GE.tickSum / GE.ticks); d.tickMax = geR(GE.tickMax); d.tickBuild = geR(GE.tickBuild); }
  if (how !== 'drag') GE.ticks = GE.tickSum = GE.tickMax = GE.tickBuild = 0;
  try { R.event('gedit', ms, d); } catch (e) {}
}
// a build outside any handler (the CG handshake's, a switch's, a load's): an edit of its own; `CAGE_UI.buildWhy` names it
function geBuilt(ms) {
  GE.build += ms; GE.nb++;
  if (GE.on) return;
  const UI = typeof window !== 'undefined' ? window.CAGE_UI : null;
  const why = (UI && UI.buildWhy) || (DRAG_TICK ? 'drag' : 'call');
  if (UI && UI.buildWhy) UI.buildWhy = null;
  geDone(why, why === 'drag' ? GE.key : '', ms);
  GE.build = 0; GE.nb = 0; GE.sheet = 0; GE.path = ''; GE.why = ''; GE.onBuild = 0;
}
// G1303 (GARAGE-LAG-2): THE DETAIL LAYERS WAIT FOR THE PAUSE. A slider dragged under a held pointer rebuilt every
// layer on every tick; the ones that only DRESS the aeroplane - the lights, the control hinges, the access fittings,
// the tanks (the energy layer reads the crew and the wing; nothing that builds before it reads it) - ride the post
// chain with `ctx.defer` set while the pointer is down, keep their last group hidden and return. The sheet, the
// structure, the crew and every layer something else reads are built as before. The full build follows the drag:
// on the slider's release (`change`), on the pointer coming up anywhere, or 350 ms after the last tick - one build,
// with the sheet kept (G1300), so the aeroplane standing when the hand stops is the one a plain build makes (GATE-
// side: tools/perf/garage_lag_same.js). A click, a typed value, the keyboard, a select: a plain build, as before.
// `CAGE_UI.dragDefer = false` builds every tick in full; `CAGE_UI.dragSettleMs` moves the 350 ms pause.
let DRAG_ON = null, DRAG_TICK = false, DRAG_LATE = false, DRAG_T = null;
// PERF-SLIDERS (23 Nov 2026, PERF-OBJECTIVES row 1: "no frame > 50 ms while a slider moves"; the user, 22 Nov: "editing the
// dc3 is really laggy on the phone, while the chinook was really easy ... laggy even before it updates"): THE DRAG BUDGET.
// A drag tick builds its preview inside the `input` handler, and that preview's cost grows with the aeroplane (the layers
// a row moves and every layer they feed rebuild their meshes); the hand sends a tick a frame however long the last one
// took, so on a large aeroplane every frame of the drag is as long as its preview and the knob itself trails the finger.
// With a budget (?dragbudget=<ms> | auto, or CAGE_UI.dragBudgetMs; OFF by default: every tick builds, as before) a row's
// preview is TIMED each time it builds, and each tick takes the dearest of three ways that fits:
//   LIVE  the whole preview fits the budget: the tick builds it, as before (a light aeroplane never leaves this);
//   LITE  the whole does not fit but the layers the row itself moves do: the tick builds THOSE (the plan's layers less
//         the ones only FED by them - the struts, the gear, the tail behind a wing row); the fed layers are OWED and
//         run when the hand has rested ?dragrest=<ms> (120), and in the release's build;
//   HELD  not even that fits (or a cage row's deform does not): the tick BUILDS NOTHING - P holds the value (the number,
//         the knob, the bubble move with the hand), the corner spinner says the aeroplane is behind, and ONE preview is
//         built when the hand has rested - timed again, so a row that got cheap goes live again.
// THE FLOOR IS HELD, THE LOOK IS LIVE (PERF-LEAD, 23 Nov, from the user's own words on the phone's "live preview, with
// update a little afterwards"): the model following the knob is what is wanted; HELD only keeps a heavy aeroplane workable.
// A row never timed on this BUILD is GUESSED before its first tick: a layer row from the plan's layers' last run
// (CAGE_CHAIN.plan, each layer's msRan, the deferred detail layers left out), a cage row from the last cage tick, else
// from the dearest row seen; with nothing to guess from, the first tick builds. The times are the build's: any plain
// build (a select, a switch, a typed structure - an engine removed makes a heavy row light) and any load forget them.
// The settle build is the RELEASE's only: no 350 ms pause build under a resting hand while the pointer is down. The
// release builds what the drag reached, as before (a held tick left DRAG_LATE set; the owed layers are forced into its
// plan). CAGE_UI.budget: the counters and the times (the sweep rigs read them); CAGE_UI.dragBudgetForce = 'held' | 'lite'
// | 'live' puts every tick on one way whatever the clock says (a gate's, tools/_instant_check.js --budget).
// ?dragbudget=auto (PERF-LEAD, 23 Nov: "50 minus the measured idle work, per device, rather than a fixed 20"): at each
// press the budget is row 1's 50 ms less the work a frame took over the last 3 s (the flight recorder's own `work`: the
// user's S20 FE 14 ms with the Chinook, 19 with the DC-3) less 6 ms for what a frame costs outside the loop (the sheet's
// own repaint, the compositor), between 8 and 40 ms; 20 where no frame was recorded. THAT IS THE DESKTOP'S (row 1 as
// written). ON THE PHONE (the touch profile) auto is 100 ms: the user, 23 Nov, from the real-phone table - "I found the
// chinook performance to be acceptable, so you can benchmark this. Even before your fix. Nothing longer, but that felt
// acceptable. The DC3 should do the same." The reference row is the Chinook on their S20 FE before any fix: a LIVE
// preview at 99 ms a tick (141 ms a frame, worst 440) on a wing drag, 55 / 80 on cabin length, 124 / 247 on the gear
// station, the release 0.2-1.3 s. A row as quick as the Chinook's keeps following the finger; only a slower one goes
// lite or held. BUDGET_PHONE_MS is that tick WITH ITS OWN SPREAD: the Chinook's wing ticks on the S20 FE are 99.7 ms at the
// median and 203 at the worst (realphone_chinook_before.json), so at 100 the reference aeroplane itself was held on every
// other tick (and on every tick in Chrome's phone emulation, where the same tick is 147 ms: the window of 23 Nov,
// phone_after.json - 27 to 58 ticks held of 30 to 60 on every aeroplane, the Chinook among them). 150: the Chinook
// follows as it does today, an aeroplane whose ticks are half as long again still follows, a slower one goes lite or held.
const BUDGET = { url: 0, auto: 20, work: null, rest: 120, full: new Map(), lone: new Map(), cage: null, top: 0, t: null, force: false, spin: false,
  lite: false, afterLite: false, owed: new Set(), held: 0, lites: 0, rests: 0, live: 0, guesses: 0, last: '' };
try { const q = (typeof location !== 'undefined' && location.search) || '';
  const m = /(^|[?&])dragbudget=([0-9.]+|auto)/.exec(q); if (m) { const v = +m[2]; BUDGET.url = m[2] === 'auto' ? 'auto' : v > 0 && v < 5 ? 20 : (v || 0); }
  const r = /(^|[?&])dragrest=([0-9.]+)/.exec(q); if (r && +r[2] > 0) BUDGET.rest = +r[2]; } catch (e) {}
const budgetMs = () => { const U = typeof window !== 'undefined' ? window.CAGE_UI : null; let v = U && U.dragBudgetMs != null ? U.dragBudgetMs : BUDGET.url; if (v === 'auto') v = BUDGET.auto; v = +v; return v > 0 ? v : 0; };
const BUDGET_PHONE_MS = 150;
function budgetAuto() {
  try { const PF = window.PROFILE; if (PF && PF.is && PF.is('ui', 'touch')) { BUDGET.work = null; BUDGET.auto = BUDGET_PHONE_MS; return; } } catch (e) {}
  let w = null;
  try { const R = window.FLIGHT_REC, s = R && R.stats ? R.stats(3000) : null; if (s && s.n > 5 && s.work > 0) w = s.work; } catch (e) {}
  BUDGET.work = w; BUDGET.auto = w == null ? 20 : Math.max(8, Math.min(40, Math.round(50 - w - 6)));
}
function budgetForget() { BUDGET.full.clear(); BUDGET.lone.clear(); BUDGET.cage = null; BUDGET.top = 0; }
// a built tick's time, kept for its row: a lite tick's is the row's own layers', any other the whole preview's
function budgetNote(k, ms, path, lite) {
  if (lite && path === 'preview') BUDGET.lone.set(k, ms);
  else { BUDGET.full.set(k, ms); if (path === 'deform') BUDGET.cage = ms; }
  if (ms > BUDGET.top) BUDGET.top = ms;
}
// the first tick of a row on this build: what its preview would cost, whole and alone, without building it
function budgetGuess(k) {
  try {
    const stepSel = $('step') ? $('step').value : (PAGE.defaultStep || 'crease');
    const step = stepSel === 'crease' ? 'crease' : +stepSel, L = +$('lvl').value;
    BUDGET.guesses++;
    if (LAST_SHEET && sheetKeyOf(P, { step, level: L }) !== SHEET_KEY) {          // a cage row: no layer plan, the stand deforms
      const c = BUDGET.cage != null ? BUDGET.cage : (BUDGET.top > 0 ? BUDGET.top : null);
      if (c != null) BUDGET.full.set(k, c);
      return;
    }
    const CH = window.CAGE_CHAIN, plan = CH && CH.on ? CH.plan(P) : null;
    if (!plan) return;
    let full = 0, lone = 0;
    CH.layers.forEach((l, i) => { if (!plan.run[i] || (CH.DEFERS && CH.DEFERS.has(l.name))) return; const ms = +l.msRan || 0; full += ms; if (plan.why[i] !== 'fed') lone += ms; });
    BUDGET.full.set(k, full); BUDGET.lone.set(k, lone);
    if (full > BUDGET.top) BUDGET.top = full;
  } catch (e) {}
}
// a drag tick, before it builds: true = HELD (nothing is built); false with BUDGET.lite = LITE; false = LIVE
function budgetHold() {
  BUDGET.lite = false;
  const B = budgetMs(); if (!(B > 0)) return false;
  const k = GE.key, U = window.CAGE_UI, F = U && U.dragBudgetForce;
  if (!BUDGET.full.has(k)) budgetGuess(k);
  const full = BUDGET.full.get(k), lone = BUDGET.lone.get(k);
  const mode = F || (!(full > B) ? 'live' : (lone != null && lone <= B) ? 'lite' : 'held');
  if (mode !== 'held' && mode !== 'lite') { BUDGET.live++; BUDGET.last = 'live'; return false; }
  // behind from here: one preview of the whole when the hand rests
  if (BUDGET.t) clearTimeout(BUDGET.t);
  BUDGET.t = setTimeout(budgetRest, BUDGET.rest);
  if (mode === 'lite') { BUDGET.lite = true; BUDGET.afterLite = true; BUDGET.lites++; BUDGET.last = 'lite'; return false; }
  DRAG_LATE = true;                      // the release builds what the held ticks reached
  if (DRAG_T) { clearTimeout(DRAG_T); DRAG_T = null; }
  BUDGET.held++; BUDGET.last = 'held';
  if (!BUDGET.spin) { BUDGET.spin = true; busySpin(true); }   // (once a hold: busySpin reads the view's box)
  return true;
}
// LITE: the plan less the layers only fed by the row's own (owed); any other preview, and the release: the owed ones too
function budgetPlan(plan, lite) {
  const CH = window.CAGE_CHAIN;
  if (!plan || !CH) return plan;
  if (lite) CH.layers.forEach((l, i) => { if (plan.run[i] && plan.why[i] === 'fed') { plan.run[i] = false; plan.why[i] = ''; BUDGET.owed.add(l.name); } });
  else if (BUDGET.owed.size) { CH.layers.forEach((l, i) => { if (BUDGET.owed.has(l.name) && !plan.run[i]) { plan.run[i] = true; plan.why[i] = 'owed'; } }); BUDGET.owed.clear(); }
  return plan;
}
// the hand rested: one preview of where it stands (after lite ticks: the owed layers), timed
function budgetRest() {
  BUDGET.t = null;
  if (!DRAG_ON) return;                  // let go meanwhile: the release's build has it
  const k = GE.key, aft = BUDGET.afterLite;
  BUDGET.lite = false; BUDGET.afterLite = false;
  DRAG_TICK = true; BUDGET.force = true; geBegin();
  const t0 = geNow();
  try { build(); }
  finally { DRAG_TICK = false; BUDGET.force = false;
    const ms = geNow() - t0; budgetNote(k, aft ? (BUDGET.lone.get(k) || 0) + ms : ms, GE.path, false);
    geEnd('drag', k); if (BUDGET.spin) { BUDGET.spin = false; busySpin(false); } }
  BUDGET.rests++; BUDGET.last = 'rest';
}
function dragSettle() {
  if (BUDGET.t) { clearTimeout(BUDGET.t); BUDGET.t = null; }
  if (BUDGET.spin) { BUDGET.spin = false; busySpin(false); }
  BUDGET.lite = false; BUDGET.afterLite = false;
  if (DRAG_T) { clearTimeout(DRAG_T); DRAG_T = null; }
  relCancel();
  if (DRAG_LATE) { DRAG_LATE = false; RELEASE = true; try { build(); } finally { RELEASE = false; } }
}
// PHONE-EDIT-PERF (P-2, the brief: "on release: no synchronous work in pointerup beyond scheduling ... UI over 1 s shows a
// spinner"): THE RELEASE BUILDS AFTER A PAINT. The hand's release (the slider's change, the pointer up) schedules the
// settle build instead of running it in the handler: the knob lets go and a frame is drawn first, then the build runs in
// one task of its own - the aeroplane standing until then is the drag's last, never a half-built one. A build that
// takes long shows a small spinner in the view's corner (its CSS turns on the compositor, so it moves while the build
// holds the page; it fades in only after 250 ms, so a quick release never flashes it). Anything that needs the
// settled aeroplane first - a new press on a slider, CAGE_UI.releaseFlush() - runs the pending build at once; any
// other build in between settles it (it clears DRAG_LATE) and the pending one finds nothing to do.
// `CAGE_UI.releaseLater = false`: the release builds in the handler, as before.
let REL_PEND = null;                    // { t, how, key, done }
function relCancel() { if (REL_PEND) { clearTimeout(REL_PEND.t); REL_PEND.done = true; REL_PEND = null; } }
function relRun(R) {
  if (R.done) return;
  R.done = true; if (REL_PEND === R) REL_PEND = null;
  clearTimeout(R.t);
  geBegin();
  try { dragSettle(); } finally { geEnd(R.how, R.key); busySpin(false); }
}
function dragSettleLater(how, key) {
  if (DRAG_T) { clearTimeout(DRAG_T); DRAG_T = null; }
  if (!DRAG_LATE) return;
  if ((window.CAGE_UI && window.CAGE_UI.releaseLater === false) || typeof requestAnimationFrame !== 'function') {
    geBegin(); try { dragSettle(); } finally { geEnd(how, key); } return;
  }
  if (REL_PEND) { REL_PEND.how = how; REL_PEND.key = key; return; }
  const R = REL_PEND = { t: 0, how, key, done: false };
  busySpin(true);
  // a frame first (the release drawn), then the build; a page whose frames do not come (a hidden tab, a rig) builds
  // after 100 ms anyway
  R.t = setTimeout(() => relRun(R), 100);
  requestAnimationFrame(() => { if (R.done) return; clearTimeout(R.t); R.t = setTimeout(() => relRun(R), 0); });
}
function releaseFlush() { if (REL_PEND) relRun(REL_PEND); }
// R5 (2a, PERF-LEAD 7 Dec; the user: "Can't we just properly separate these tracks and keep absolute garage
// responsiveness?"): THE DETAIL LAYERS AFTER THE RELEASE, ONE A TASK. A release's plan ran the four detail layers
// (CAGE_CHAIN.DEFERS: the access fittings, the lights, the tanks, the hinges - nothing reads them, FEEDS) in the same task
// as the structure: a wing-span release ~150 ms on the user's 1060, access alone up to 135. Now the release builds the
// structure and leaves those layers standing as they were (drawn: hidden after a drag, as the drag left them) and STALE;
// each then runs alone in a fresh task (scheduler.postTask 'background' where it exists, else setTimeout 0), giving way to
// pending input (navigator.scheduling.isInputPending) before each: the layer and the chain's bookkeeping only; the LAST
// slice (a task of its own) runs the always-run layers and the release's tail once (releaseSteps 'last': the floor round every sliced layer,
// the panels, the paint record, the weathering, the rows, the draw). A held pointer or a waiting release pauses them; a
// release cancels them and makes its own list (the stale ones, and the tail of those already run: OWED); a whole build
// runs every layer and the tail. A layer still stale when its turn comes runs; one a build has run since is skipped. CAGE_UI.releaseFlush() runs the rest now (the gates' compare, the
// snapshot: CAGE_UI.sliceFlush). Off: ?relslice=0, or CAGE_UI.releaseSlice = false - the release as before.
// WS-554 D (the user, 23 Dec: "the rebuild should not freeze the interface, so I can keep scrolling through the slider
// list while it rebuilds"): EVERY LAYER OF A RELEASE, ONE A TASK. The HP census (DC-3, Lab) found the plan's releases
// 1.4-3.6 s in ONE task (skinT 2.1 s, paxWinN 3.6 s: crew and wing on another sheet, and everything they feed) - R5 sliced
// only the four detail layers. Now every layer the release's plan runs (not the always-run ones) leaves this task and
// runs alone, in the chain's order, each publishing to the layers after it as the chain does (a layer's slice comes after
// every layer it reads); the always-run layers and the tail run in the first task and again in the last. While slices
// are left the game holds its garage picture (CAGE_UI.slicing(): app.js draws no new frame), so the aeroplane on screen
// is the last whole one until the last slice - the interface stays live in between. Off: ?relsliceall=0, or
// CAGE_UI.releaseSliceAll = false - R5's four only. GATE INSTANT / INSTANTREL flush the slices before they compare.
const sliceAllOff = () => (window.CAGE_UI && window.CAGE_UI.releaseSliceAll === false) ||
  /(^|[?&])relsliceall=0(&|$)/.test((typeof location !== 'undefined' && location.search) || '');
let SLICE = null;                       // { built, left: [layer names still to run], all: [every sliced one], done, waits }
const sliceOff = () => (window.CAGE_UI && window.CAGE_UI.releaseSlice === false) ||
  /(^|[?&])relslice=0(&|$)/.test((typeof location !== 'undefined' && location.search) || '');
// OWED: the layers a 'mid' slice ran whose tail (the floor round them, the weathering ...) has not run yet - the next
// release's tail takes them (a release that comes before the last slice, sliceCancel)
const SLICE_OWED = new Set();
function sliceCancel() { if (SLICE) { SLICE.done = true; SLICE = null; } }
function sliceNext(S) {
  const go = () => sliceRun(S, false);
  const sch = typeof scheduler !== 'undefined' && scheduler && typeof scheduler.postTask === 'function' ? scheduler : null;
  if (sch) { try { sch.postTask(go, { priority: 'background' }).catch(() => {}); return; } catch (e) {} }
  setTimeout(go, 0);
}
function sliceRun(S, now) {
  if (S.done || SLICE !== S) return;
  const CH = window.CAGE_CHAIN;
  // a new sheet (a whole build: nothing is left stale) - stop
  if (!CH || S.built !== LAST_SHEET || !meshObj || S.built.mesh !== MS) { SLICE_OWED.clear(); sliceCancel(); return; }
  // a held pointer or a release waiting: later (a drag's release makes its own list, sliceCancel; a press that does not
  // drag lets these go on)
  if (!now && (REL_PEND || DRAG_ON)) { setTimeout(() => sliceRun(S, false), 50); return; }
  if (!now) {
    const sc = typeof navigator !== 'undefined' ? navigator.scheduling : null;
    if (sc && typeof sc.isInputPending === 'function' && sc.isInputPending() && ++S.waits < 30) { setTimeout(() => sliceRun(S, false), 16); return; }
  }
  const staleOf = n => { const l = CH.layers.find(x => x.name === n); return !!(l && l.stale); };
  let name = null;
  while (S.left.length && !name) { const n = S.left.shift(); if (staleOf(n)) name = n; }
  // every layer in a task of its own, then the LAST slice: the always-run layers and the release's tail (releaseSteps),
  // a task of its own too (the floor cut again round the sliced layers, the weathering: ~80 ms on the Cessna 172)
  const last = !name;
  let plan = null;
  if (last) { plan = CH.only ? CH.only(name ? [name] : []) : null; if (plan) plan.why = plan.why.map(w => w === 'only' ? 'slice' : w); }
  else plan = { run: CH.layers.map(l => l.name === name), why: CH.layers.map(l => l.name === name ? 'slice' : '') };
  if (!plan) { sliceCancel(); return; }
  const t0 = geNow();
  geBegin(); GE.path = 'release slice';
  try { for (const _ of releaseSteps(S.built, plan, last ? 'last' : 'mid', last ? S.all : null)) { /* this task */ } if (last) eyeAfterBuild(); }
  catch (e) { console.error('CAGE_UI: a release slice did not build —', e); S.left.length = 0; }
  finally { GE.nb = 1; GE.build = geNow() - t0; geEnd('slice', name || 'tail'); }
  if (last) SLICE_OWED.clear(); else if (name) SLICE_OWED.add(name);
  if (last) { S.done = true; if (SLICE === S) SLICE = null; return; }
  if (!now) sliceNext(S);
}
// (WS-554 D: every layer of a release may be a slice now - 14 and the tail; the cap is the chain's length twice)
function sliceFlush() { const S = SLICE; let k = 0; const cap = 2 * ((window.CAGE_CHAIN && window.CAGE_CHAIN.layers.length) || 16) + 2; while (S && SLICE === S && !S.done && k++ < cap) sliceRun(S, true); }
function releaseFlushAll() { releaseFlush(); sliceFlush(); }
// WS-554 D: the slices left, at once, when one of them is a layer others read (not one of R5's detail layers) - a drag
// starting now must not preview over a half-built aeroplane (buildSteps, the slider's press)
function sliceStructLeft() {
  const S = SLICE, CH = window.CAGE_CHAIN;
  return !!(S && !S.done && CH && CH.DEFERS && S.left.some(n => !CH.DEFERS.has(n)));
}
function sliceFlushHeld() {
  if (!sliceStructLeft()) return false;
  sliceFlush(); return true;
}
let BUSY_EL = null;
function busySpin(on) {
  if (typeof document === 'undefined' || !document.createElement) return;
  if (!on) { if (BUSY_EL) BUSY_EL.classList.remove('on'); return; }
  if (!BUSY_EL) {
    BUSY_EL = document.createElement('div');
    BUSY_EL.id = 'cageBusy'; BUSY_EL.setAttribute('aria-hidden', 'true');
    const st = document.createElement('style');
    st.textContent = '#cageBusy{position:fixed;width:22px;height:22px;border-radius:50%;border:3px solid rgba(232,224,208,.25);' +
      'border-top-color:rgba(232,224,208,.9);opacity:0;pointer-events:none;z-index:40;will-change:transform,opacity;' +
      'animation:cageBusySpin .8s linear infinite;transition:opacity .12s}' +
      '#cageBusy.on{opacity:1;transition:opacity .15s .25s}@keyframes cageBusySpin{to{transform:rotate(360deg)}}';
    document.head.appendChild(st); document.body.appendChild(BUSY_EL);
  }
  // the view's bottom-left corner (the game's canvas, else the editor's own)
  const c = document.getElementById('c') || (typeof cv !== 'undefined' ? cv : null);
  const r = c && c.getBoundingClientRect ? c.getBoundingClientRect() : { left: 0, bottom: (window.innerHeight || 600) };
  BUSY_EL.style.left = Math.round(r.left + 14) + 'px'; BUSY_EL.style.top = Math.round(r.bottom - 40) + 'px';
  BUSY_EL.classList.add('on');
}
// G1451 (RELEASE-FAST): the build a drag's release runs (dragSettle) - it may run only what the drag reached
let RELEASE = false;
// PHONE-EDIT-PERF (2 Nov): THE CG HANDSHAKE'S BUILD IS A RELEASE TOO. The balance worker's answer moved the floatplane's
// CG 2 cm (G396) and rebuilt the WHOLE aeroplane for the float layer's step - 0.8-1.2 s on the user's S20 FE after every
// edit, and inside the next drag when it landed there. Only the float layer reads the CG (FLYDIY_CG_MODEL); the build runs
// as a release's (G1451: what moved, what a preview left stale) with the float layer always run. buildCg() is that build
// (_cage_energy's handshake calls it, after the hand is off the sliders)
let CG_ONLY = false;
function buildCg() { CG_ONLY = true; try { build(); } finally { CG_ONLY = false; } }
// DRAGPAUSE (A0 + Perf Lead 27 Dec, ASTRA-SLIDER run 1 on the 1660 at Gamer, the Cessna's roof y with a real mouse: 40 of 40
// ticks deformed the stand, none refused; but a hand that RESTED 450 ms with the button still down got the 350 ms pause's
// WHOLE build - 1155-1205 ms (1515 on the first sweep), "a deformed drag" - then a 163-180 ms tick re-measuring the stand
// that build replaced; the release built whole again 1.0 s later. A freeze in the middle of the gesture, for a picture the
// release redraws anyway. Now the pause is the free hand's only: while the button is down the drag's last shape stands (a
// deformed stand, a kept-sheet preview), and the exact build is the release's (dragSettleLater: the change, the window's
// pointerup / pointercancel, a lost window - below). Anything that needs the exact aeroplane before the hand lets go asks
// CAGE_UI.settle(): the save, a slot's load (garage.js), the flight's capture (_cage_join snapshotAt). The pause still
// settles a tick with no hand on the slider (a typed value's input, a rig's input event). ?dragpause=1 or
// CAGE_UI.dragPause = true: the pause under a held hand, as before. GATE DRAGPAUSE (tools/_dragpause_check.js)
function pauseUnderHand() {
  const U = typeof window !== 'undefined' ? window.CAGE_UI : null;
  if (U && U.dragPause != null) return !!U.dragPause;
  try { return /(^|[?&])dragpause=1(&|$)/.test(location.search || ''); } catch (e) { return false; }
}
// the exact aeroplane now: a held drag's owed build (the hand still down), a release waiting for its frame, the slices left
function settleNow() {
  if (DRAG_LATE && !REL_PEND) { geBegin(); try { dragSettle(); } finally { geEnd('settle', GE.key); } }
  releaseFlushAll();
}
function dragSettleSoon() {
  if (DRAG_T) clearTimeout(DRAG_T);
  DRAG_T = setTimeout(() => { DRAG_T = null; geBegin(); try { dragSettle(); } finally { geEnd('pause'); } }, (window.CAGE_UI && window.CAGE_UI.dragSettleMs) || 350);
}
if (typeof window !== 'undefined' && window.addEventListener) {
  const up = () => { if (DRAG_ON) { DRAG_ON = null; dragSettleLater('release', GE.key); } };
  window.addEventListener('pointerup', up, true);
  window.addEventListener('pointercancel', up, true);
  // (DRAGPAUSE: the pause no longer settles a held drag, so a press whose up never comes - the window left with the
  // button down - is let go here)
  window.addEventListener('blur', up);
}
// G1300 (GARAGE-LAG-2): THE SHEET IS KEPT WHILE ITS SPEC IS. cageSheet is cageSpec(P) and then a function of that spec
// alone (with the step, the level, and whether the view is exploded): a wing, tail, gear, engine or paint row moves
// nothing in the cage spec, and rebuilt the same fuselage sheet on every tick (~100-200 ms of the box's 250-370). The
// key is the spec itself (sorted keys; a non-finite number spelled out so NaN never meets null), so the same spec is
// the same sheet - the previous build's object, which every layer's mesh-keyed cache (FIT_SITE's WeakMaps, the energy
// layer's body signature) then answers from too. The one global the sheet's build publishes (CAGE_MEMBERS, read by the
// wing and the gear) is kept with it and put back on a hit: a headless caller in between may have built another
// aeroplane. `CAGE_UI.sheetKeep = false` builds every time.
let SHEET_KEY = null, SHEET_VAL = null, SHEET_MEMB;
// G1442: the sheet the stand's fuselage was last built from (a preview needs it on the stand), the previews counted
let LAST_SHEET = null;
const PREVIEW = { n: 0, last: null, deform: 0, deformWhy: '', pose: 0 };
// WS-554 A (the user, 23 Dec: "some sliders do not directly trigger a big recalculation, and those are the best. They
// simply size the part, everything recompiled afterwards"): A POSE ROW'S DRAG TICK. A cockpit control's place - the stick
// (and the yoke on it), the throttle, the parking brake, the fuel selector, the trim wheel - is a group whose position IS
// the row's value (_cage_crew.js ctlShift, the 3-axis offsets). The tick sets that group where the row now says and
// re-aims the occupants' grips with the build's own solver on the build's own jobs (CAGE_CREW.regrip); nothing is built.
// The census (tools/perf/slider_census.js, the DC-3 in the Lab on the HP) had these rows rebuilding the crew layer on
// every tick: 350-680 ms, ~1 fps. The release is the WHOLE build, as after a crew that moved in the drag (POSE_DRAG,
// releaseWhy's crew rule below): the aeroplane that stands after it is the plain build's
const POSE_KEY = /^((stick|thr|park|fsel|trim)[XYZ]|gearPos|gm[12]Ang|gn[12]Ang|gmTwist|gnTwist|gearRetFrac|gearShort|gearShortNose)$/;
// WS-554 B (the user, 23 Dec: "try playing with retractable wheels. I think these ones recompute all the time"): THE FOLD'S
// OWN ROWS HOLD. The fold's turns and twists, the share of it that retracts, the legs' shortening shape the gear only as it
// folds: with the gear shown DOWN (gearPos 1) no drawn part reads them but the wells and their doors, and the wells wait for
// the release already (RETRACT G4). Their drag tick holds the aeroplane as it stands; the release's plan builds the gear
// they moved, as after any drag (no whole build: these rows never moved the crew). With the gear part-way up they build
const HOLD_KEY = /^(gm[12]Ang|gn[12]Ang|gmTwist|gnTwist|gearRetFrac|gearShort|gearShortNose)$/;
let POSE_DRAG = false, POSE_CACHE = null, POSE_HOW = null;
function poseTick(k) {
  const CH = window.CAGE_CHAIN, seq = CH && CH.seqNow ? CH.seqNow() : -1;
  if (!POSE_CACHE || POSE_CACHE.seq !== seq || POSE_CACHE.scene !== scene) {
    const objs = [];
    const gears = [];
    scene.traverse(o => { if (o.userData && o.userData.poseKeys) objs.push(o); if (o.userData && o.userData.gearPose) gears.push(o); });
    POSE_CACHE = { seq, scene, objs, gears };
  }
  // the gear position (a retractable build's preview row): the units, the brace, the actuator and the doors posed by the one
  // kinematics the build and the flight pose them by (src/core/62c_gear_mech.js gearMechPose, _cage_gear.js GM3)
  if (HOLD_KEY.test(k)) {
    if (!(P.gearPos == null || +P.gearPos >= 1)) { PREVIEW.deformWhy = 'the gear is part-way up: ' + k + ' moves what is drawn'; return false; }
    return 'hold';
  }
  if (k === 'gearPos') {
    const gs = POSE_CACHE.gears.filter(o => o.parent);
    if (!gs.length) { PREVIEW.deformWhy = 'no posed gear'; return false; }
    const g = Math.max(0, Math.min(1, P.gearPos == null ? 1 : +P.gearPos));
    for (const grp of gs) {
      const GP = grp.userData.gearPose, T = GP.CM.gearMechPose(GP.R, g);
      grp.traverse(o => { const t = o.name && T[o.name]; if (!t) return;
        o.matrix.set(t[0], t[1], t[2], t[3], t[4], t[5], t[6], t[7], t[8], t[9], t[10], t[11], 0, 0, 0, 1);
        o.matrix.decompose(o.position, o.quaternion, o.scale); });
      grp.updateMatrixWorld(true);
    }
    return true;
  }
  const hit = POSE_CACHE.objs.filter(o => o.parent && o.userData.poseKeys.includes(k));
  if (!hit.length) { PREVIEW.deformWhy = 'no posed control for ' + k; return false; }
  for (const o of hit) { const q = o.userData.poseKeys; o.position.set(P[q[0]] || 0, P[q[1]] || 0, P[q[2]] || 0); o.updateMatrixWorld(true); }
  const CR = window.CAGE_CREW;
  if (CR && CR.regrip) for (const f of CR.regrip) { try { f(); } catch (e) { PREVIEW.deformWhy = 'regrip threw: ' + (e && e.message); } }
  return true;
}
let DEFORMED = false;                   // a deformed tick since the last whole build (its sit is the stand's)
const PREVIEW_OFF = () => /(^|[?&])garage=old(&|$)/.test((typeof location !== 'undefined' && location.search) || '');
// ?eye=off: G3713's eye sheet held off on this page (GARAGE-LAG's before, one tree; _cage_cowl reads it too)
const EYE_URL_OFF = () => /(^|[?&])eye=off(&|$)/.test((typeof location !== 'undefined' && location.search) || '');
if (typeof window !== 'undefined') window.CAGE_EYE_URL_OFF = EYE_URL_OFF;
let EYE_CACHE = null;                   // G3713: the last eye sheet { s: the level-2 sheet, v: the variant, out }
// THE EYE VARIANT (G3713): 0 off, 1 the cowl at detail 2, 2 + the nose section at level 3, 3 the whole fuselage at
// level 3, 4 the whole fuselage but aft of the aft bulkhead. ?eyelod=N or CAGE_EYE_VARIANT (a rig's); held at 0 by
// ?eye=off and in a parked aeroplane's capture (CAGE_EYE_OFF). G3719: THE DEFAULT IS 3 (the user, 27 Oct, from the
// 16:52 table: "let's go v3 on the fuselage")
const EYE_DEFAULT = 3;
const EYE_VARIANT = () => {
  if ((typeof window !== 'undefined' && window.CAGE_EYE_OFF) || EYE_URL_OFF()) return 0;
  const w = typeof window !== 'undefined' ? window.CAGE_EYE_VARIANT : null;
  if (w != null) return Math.max(0, Math.min(4, Math.round(+w) || 0));
  const q = /(^|[?&])eyelod=([0-4])(&|$)/.exec((typeof location !== 'undefined' && location.search) || '');
  return q ? +q[2] : EYE_DEFAULT;
};
if (typeof window !== 'undefined') window.CAGE_EYE_VARIANT_OF = EYE_VARIANT;
// G3715 (COWL-RES): THE EYE SHEET IS THE COCKPIT'S, SWAPPED IN (the user, 27 Oct: "No, no smoothing in outside garage
// view. Maybe in inside garage view though, cockpit garage view I mean ... better to have both interior views
// matching"). Every whole build draws the level-2 sheet, as before; the eye sheet (variant 2-4) is a SECOND mesh of
// the same build, made the first time it is wanted and kept for that build:
//   - the garage's interior view: swapped in on the entry, the level-2 mesh stashed, swapped back on the exit - the
//     exterior is the level-2 sheet, always. The view is SEEN, not told (eyeWatch: the camera at the crew layer's eye,
//     the stills rig's own test), so app.js is untouched; the watch runs only while a variant is on;
//   - the flight's capture (_cage_join snapshotSteps -> CAGE_UI.eyeHold): the flown visual is the eye sheet, the
//     chase view and the cockpit both (one visual, the user's "ok for smoother nose");
//   - a drag: the tick swaps back to level 2 (the deform preview moves the level-2 sheet's own vertices) and the
//     settle swaps the eye sheet in again (a new one when the sheet moved).
// The swap is the mesh object in the scene (its place among the children kept), the material slots by section from
// the mesh that stood (a repaint since the build is carried) and the glass companion made again for those slots.
// The first entry builds the sheet (Cessna 172 ~0.3 s): the cursor turns to `progress` and the build waits two
// frames, so the view has moved before the work (the USER's rule: never a freeze without a sign).
let EYE_OBJ = null, L2_OBJ = null;      // the eye mesh of this build; the level-2 mesh while the eye one stands
let EYE_SRC = null;                     // this build's inputs for it { s, P, step, L, v, skin, glaze, cull }
let EYE_VIEW = false, EYE_HOLD = 0;     // the interior view; the capture's hold
let EYE_PEND = 0;                       // a deferred entry's ticket (an exit before it lands cancels it)
const EYE_STATS = { builds: 0, buildMs: null, swaps: 0, swapMs: null, last: null };
// ---- RETRACT G4 (futureDesigns/RETRACT-STUDY-2026-11.md §8.10): THE WELLS, CUT INTO THE DRAWN FUSELAGE -------------
// The gear layer knows where each stowed unit goes through the skin only after the sheet is built (it stands its legs
// ON that sheet), so the cut is the DRAWN fuselage's, made after the chain: the knife cuts each well's plan outline
// (CAGE_GEAR.cuts: exact hull or rounded box, cage units) through the skin from below, exactly, and recesses it into a
// box - vertical walls up to a flat ceiling, the section `wheelWell`. The measured sheet (MS, the layers' ctx.mesh,
// the dims, the glazed area) is never cut: the legs, the wing deck and every contract read the whole skin. The level-2
// mesh and the eye sheet (the cockpit's and the flight capture's) both wear it; a diagnostic view draws the sheet as
// it is. The cut costs ~100 ms (node) to ~300 ms (a slow page), so a DRAG TICK never cuts: its fuselage stands uncut
// (a deform tick then finds its own vertices) and the release - the settle build - cuts it. A cut mesh has more vertices
// than its sheet, so the first tick after a release refuses the deform ('the stand is not this sheet') and builds whole.
const wellCutsNow = () => { const C = typeof window !== 'undefined' ? window.CAGE_GEAR : null;      // (GR: the side wells with them)
  const all = C ? (Array.isArray(C.cuts) ? C.cuts : []).concat(Array.isArray(C.cutsSide) ? C.cutsSide : []) : [];
  return all.length ? all : null; };
const wellSigOf = cuts => cuts ? cuts.map(c => c.ceil.toFixed(5) + ':' + (c.top ? 't:' : '') + (c.frame ? 's' + c.side + ':' : '') + (c.hf ? (c.hf.nx || c.hf.nu) + 'x' + (c.hf.nz || c.hf.nv) + ':' + (c.hf.y || c.hf.e).reduce((a, v, i) => a + v * (i % 7 + 1), 0).toFixed(5) + ':' : '') +
  c.outline.map(p => p[0].toFixed(5) + ',' + p[1].toFixed(5)).join(' ')).join('|') : '';
const WELL_MEMO = new WeakMap();        // sheet -> { sig, out }
const WELL_STATS = { cuts: 0, ms: null, swaps: 0, last: null };
function wellCutOf(sh, cuts) {
  const KG = typeof window !== 'undefined' ? window.KNIFE_GEN : null;
  if (!cuts || !sh || !KG || !KG.knifeWells) return sh;
  const sig = wellSigOf(cuts), hit = WELL_MEMO.get(sh);
  if (hit && hit.sig === sig) return hit.out;
  const t0 = performance.now();
  const m = KG.knifeWells(sh, cuts);
  m.wellSig = sig;
  WELL_MEMO.set(sh, { sig, out: m });
  WELL_STATS.cuts++; WELL_STATS.ms = +(performance.now() - t0).toFixed(1);
  return m;
}
// the drawn fuselage of this build (set where it is made): its sheet and how it was culled; null in a diagnostic view
let WELL_SRC = null;
const wellSd = (sh, src) => {
  const dk = !src.skin && src.deck ? src.deck(sh) : null;      // NOSE-DECK: the open frame's kept deck, of THIS sheet's faces
  const s0 = src.skin ? sh : { ...sh, F: sh.F.filter(f => !src.cull(f.m) || (dk && dk(f))) };
  return src.glaze ? s0 : { ...s0, F: s0.F.filter(f => !GLASSM.has(f.m) && f.m !== 'paneEdge') };
};
// after the chain: the standing fuselage cut as the gear layer now says (nothing to do when it already is)
function wellApply() {
  if (!meshObj || !WELL_SRC || WELL_SRC.s !== MS) return false;
  const cuts = wellCutsNow(), sig = wellSigOf(cuts);
  // the eye sheet may stand (a capture's hold, the cockpit view): it and its level-2 twin both must wear this cut
  const eyeWas = !!(EYE_OBJ && meshObj === EYE_OBJ), l2 = eyeWas ? L2_OBJ : meshObj;
  const l2ok = !!l2 && (l2.userData.wellSig || '') === sig, eyeOk = !eyeWas || (meshObj.userData.wellSig || '') === sig;
  if ((l2ok || !l2) && eyeOk) return false;
  if (eyeWas) eyeApply(false);
  if (l2ok || meshObj === EYE_OBJ) { if (eyeWas) eyeApply(true); return true; }
  const from = meshObj;
  const ext0 = Object.assign({}, GLASS_EXT);            // meshFrom writes the panes' extents: the stand's stay
  const o = meshFrom(wellSd(wellCutOf(MS, cuts), WELL_SRC));
  for (const k in GLASS_EXT) delete GLASS_EXT[k];
  Object.assign(GLASS_EXT, ext0);
  o.userData.eye = null; o.userData.wellSig = sig;
  eyePut(o); EYE_STATS.swaps--;                         // (eyePut's swap count is the eye's)
  disposeObj(from);
  WELL_STATS.swaps++; WELL_STATS.last = sig ? cuts.length + ' well(s)' : 'none';
  if (eyeWas) eyeApply(true);
  return true;
}
// RETRACT G5: THE WING'S SKIN, CUT THE SAME WAY - the wing layer's skin meshes (userData.wingSkin, the layer's metres)
// re-cut from their own first geometry whenever the gear's wing cuts (CAGE_GEAR.cutsM: the units' wing wells and the
// body's, merged) change; the walls and the ceiling a child mesh of section wheelWell. The flight binds the cut skin
// to the spar by its vertices' places, as it binds every wing skin (makeSkinBinding): the flex is kept
function wingWellApply() {
  const KG = typeof window !== 'undefined' ? window.KNIFE_GEN : null;
  if (!KG || !KG.knifeWellsGeo || !scene) return 0;
  const C = window.CAGE_GEAR, cuts = C && Array.isArray(C.cutsM) && C.cutsM.length ? C.cutsM : null;
  const tops = C && Array.isArray(C.pierceTopM) && C.pierceTopM.length ? C.pierceTopM : null;     // GR R4: the wheels' holes
  const sig = wellSigOf(cuts) + '#' + (tops ? tops.map(t => t.outline.map(p => p[0].toFixed(4) + ',' + p[1].toFixed(4)).join(' ')).join('|') : '');
  const list = [];
  scene.traverse(o => { if (o.isMesh && o.userData && o.userData.wingSkin) list.push(o); });
  let n = 0;
  for (const o of list) {
    const ud = o.userData;
    if ((ud.wellSig || '') === sig) continue;
    if (!ud.wellGeo0) ud.wellGeo0 = o.geometry;
    if (ud.wellMesh) { o.remove(ud.wellMesh); ud.wellMesh.geometry.dispose(); ud.wellMesh = null; }
    if (ud.wellCutGeo) { if (o.geometry === ud.wellCutGeo) o.geometry = ud.wellGeo0; ud.wellCutGeo.dispose(); ud.wellCutGeo = null; }
    ud.wellSig = sig;
    if (!cuts || o.position.lengthSq() > 1e-12) { o.geometry = ud.wellGeo0; continue; }   // (an exploded view: uncut)
    const g0 = ud.wellGeo0;
    if (!g0.boundingBox) g0.computeBoundingBox();
    const bb = g0.boundingBox;
    const near = cuts.some(c => { let z0 = Infinity, z1 = -Infinity, x0 = Infinity, x1 = -Infinity;
      for (const p of c.outline) { z0 = Math.min(z0, p[0]); z1 = Math.max(z1, p[0]); x0 = Math.min(x0, -p[1]); x1 = Math.max(x1, -p[1]); }
      return !(bb.max.z < z0 || bb.min.z > z1 || bb.max.x < x0 || bb.min.x > x1 || bb.min.y > c.ceil); });
    if (!near) { o.geometry = g0; continue; }
    const AFg = C && C.AF, inBody = AFg ? (x, z) => z > AFg.z0 && z < AFg.z1 && Math.abs(x) < AFg.halfWAt(z) - 0.005 : null;   // (P2: the body's box is seen there)
    // (P2: a mesh takes its own plane's cuts - the second plane's skin the rigid L's recess, the first's the rest)
    const mine = cuts.filter(c => (c.plane || 0) === (ud.wingPlane || 0));
    if (!mine.length) { o.geometry = g0; continue; }
    const r = KG.knifeWellsGeo(THREE, g0, mine, (ud.wingPlane || 0) ? null : tops, inBody);
    if (!r.skin) continue;
    o.geometry = r.skin; ud.wellCutGeo = r.skin;
    if (r.well) { const wm = new THREE.Mesh(r.well, matOf('wheelWell', undefined, 0)); wm.name = 'edWellWing'; o.add(wm); ud.wellMesh = wm; }
    n++;
  }
  WELL_STATS.wing = n;
  return n;
}
// GR: THE NACELLES' SKIN, CUT THE SAME WAY - the cowl units' meshes the gear layer tagged (userData.nacSkin: 'skin' or
// 'twin', the inner twin), each re-cut from its first geometry when CAGE_GEAR.cutsNacM changes; the cut made in the
// layer's frame (the mesh's matrix relative to the scene) and carried back
function nacWellApply() {
  const KG = typeof window !== 'undefined' ? window.KNIFE_GEN : null;
  if (!KG || !KG.knifeWellsMesh || !scene) return 0;
  const C = window.CAGE_GEAR, cuts = C && Array.isArray(C.cutsNacM) && C.cutsNacM.length ? C.cutsNacM : null, sig = wellSigOf(cuts);
  const list = []; scene.traverse(o => { if (o.isMesh && o.userData && o.userData.nacSkin) list.push(o); });
  scene.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(scene.matrixWorld).invert();
  let n = 0;
  for (const o of list) {
    const ud = o.userData;
    if ((ud.wellSig || '') === sig) continue;
    if (!ud.wellGeo0) ud.wellGeo0 = o.geometry;
    if (ud.wellMesh) { o.remove(ud.wellMesh); ud.wellMesh.geometry.dispose(); ud.wellMesh = null; }
    if (ud.wellCutGeo) { if (o.geometry === ud.wellCutGeo) o.geometry = ud.wellGeo0; ud.wellCutGeo.dispose(); ud.wellCutGeo = null; }
    ud.wellSig = sig;
    if (!cuts) { o.geometry = ud.wellGeo0; continue; }
    const rel = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
    const r = KG.knifeWellsMesh(THREE, ud.wellGeo0, rel, cuts, ud.nacSkin !== 'skin');   // (twins and shells: the hole only)
    if (!r.skin) continue;
    o.geometry = r.skin; ud.wellCutGeo = r.skin;
    if (r.well) { const wm = new THREE.Mesh(r.well, matOf('wheelWell', undefined, 0)); wm.name = 'edWellNac'; o.add(wm); ud.wellMesh = wm; }
    n++;
  }
  WELL_STATS.nac = n;
  return n;
}
function eyeObjOf(src) {
  const wSig = wellSigOf(wellCutsNow());
  if (EYE_OBJ && EYE_OBJ.userData.eyeSrc === src && (EYE_OBJ.userData.wellSig || '') === wSig) return EYE_OBJ;
  if (EYE_OBJ) { disposeObj(EYE_OBJ); EYE_OBJ = null; }
  const t0 = performance.now();
  let sEye = EYE_CACHE && EYE_CACHE.s === src.s && EYE_CACHE.v === src.v ? EYE_CACHE.out : null;
  if (!sEye) {
    sEye = G.cageSheet(src.P, { step: src.step, level: src.L, eye: { variant: src.v } }).mesh;
    if (G.cageEyeFacia) G.cageEyeFacia(sEye, src.s);   // G3714: the facia back where the instruments stand
    EYE_CACHE = { s: src.s, v: src.v, out: sEye };
  }
  const sd = wellSd(wellCutOf(sEye, wellCutsNow()), src);     // RETRACT G4: the eye sheet wears the wells too
  const ext0 = Object.assign({}, GLASS_EXT);            // meshFrom writes the panes' extents: the stand's stay
  const o = meshFrom(sd);
  for (const k in GLASS_EXT) delete GLASS_EXT[k];
  Object.assign(GLASS_EXT, ext0);
  o.userData.eyeSrc = src;
  o.userData.eye = null;
  o.userData.wellSig = wSig;
  EYE_OBJ = o;
  EYE_STATS.builds++; EYE_STATS.buildMs = performance.now() - t0;
  if (window.CAGE_UI) window.CAGE_UI.eyeMs = EYE_STATS.buildMs;
  return o;
}
// put `to` where meshObj stands: the scene slot, the transform, the fuselage's userData, the slots by section
function eyePut(to) {
  const from = meshObj;
  if (!from || !to || from === to) return;
  const par = from.parent;
  const t0 = performance.now();
  const names = from.userData.matNames || [], mm = Array.isArray(from.material) ? from.material : [from.material];
  // (LINER-BACK: a slot is its section AND its side - a section may have a lined and an unlined group)
  const sdF = from.userData.matSides || [], sdT = to.userData.matSides || [];
  const bySec = new Map(names.map((nm, i) => [nm + '|' + (sdF[i] || ''), mm[i]]));
  PAINT_KIND = 'm';
  try { to.material = (to.userData.matNames || []).map((nm, i) => bySec.get(nm + '|' + (sdT[i] || '')) || matOf(nm, sdT[i])); } finally { PAINT_KIND = 'c'; }
  for (const c of to.children.slice()) if (c.userData && c.userData.aeroCompanion) to.remove(c);
  meshGlass(to);
  for (const k of ['bodyZones', 'frameZones']) to.userData[k] = from.userData[k];
  to.position.copy(from.position); to.quaternion.copy(from.quaternion); to.scale.copy(from.scale);
  to.visible = from.visible;
  if (par) {
    const i = par.children.indexOf(from);
    par.remove(from);
    par.add(to);
    par.children.splice(par.children.indexOf(to), 1);
    par.children.splice(i < 0 ? par.children.length : i, 0, to);
  }
  meshObj = to;
  EYE_STATS.swaps++; EYE_STATS.swapMs = performance.now() - t0;
}
// the eye sheet on (the interior view, a capture) or the level-2 one; true when the eye sheet stands after it
function eyeApply(on) {
  if (!on) {
    if (L2_OBJ && meshObj === EYE_OBJ) { eyePut(L2_OBJ); L2_OBJ = null; EYE_STATS.last = 'level 2'; }
    return false;
  }
  if (!EYE_SRC || !meshObj || EYE_SRC.s !== MS) return false;
  if (EYE_OBJ && meshObj === EYE_OBJ) return true;
  const o = eyeObjOf(EYE_SRC);
  L2_OBJ = meshObj;
  eyePut(o);
  EYE_STATS.last = 'eye v' + EYE_SRC.v;
  return true;
}
const eyeWanted = () => EYE_VIEW || EYE_HOLD > 0;
// a whole build's end, a release's end: the eye sheet back when the view wants it. G3719: a capture's hold builds it
// now (the snapshot reads it next); the interior view's waits behind the progress cursor as an entry does - the
// level-2 sheet the build just drew stands meanwhile (the 16:52 table: a fuselage row's release in the cockpit view
// rebuilt it in the release's own task, +270-340 ms on the Cessna, the settle past 1 s)
function eyeAfterBuild() {
  if (EYE_HOLD > 0) eyeApply(true);
  else if (EYE_VIEW) eyeView(true);
}
// the interior view's switch: the entry defers a build that has to happen behind the progress cursor
function eyeView(on) {
  EYE_VIEW = !!on;
  const ticket = ++EYE_PEND;
  if (!on) { eyeApply(false); return; }
  if (!EYE_SRC || EYE_SRC.s !== MS) return;
  const ready = EYE_OBJ && EYE_OBJ.userData.eyeSrc === EYE_SRC;
  if (ready || typeof requestAnimationFrame !== 'function') { eyeApply(true); return; }
  const root = typeof document !== 'undefined' ? document.documentElement : null;
  const cur0 = root ? root.style.cursor : '';
  if (root) root.style.cursor = 'progress';
  requestAnimationFrame(() => requestAnimationFrame(() => {
    try { if (ticket === EYE_PEND && EYE_VIEW) eyeApply(true); }
    catch (e) { console.error('eye sheet:', e); }
    finally { if (root) root.style.cursor = cur0; }
  }));
}
// THE WATCH: one distance a frame while a variant is on - the editor's camera within 0.5 m of the crew layer's eye
// (app.js applyInterior puts it AT the eye; every other preset is metres away), the interior view entered or left
let EYE_WATCH = false;
function eyeWatch() {
  if (EYE_WATCH || typeof requestAnimationFrame !== 'function') return;
  EYE_WATCH = true;
  const tick = () => {
    if (!EYE_SRC) { EYE_WATCH = false; if (EYE_VIEW) eyeView(false); return; }
    try {
      const E = window.CAGE_CREW_EYE, F = window.FLIGHT_PROBE, c = F && F.camera && F.camera();
      const inside = !!(E && E.p && c && c.position &&
        Math.hypot(c.position.x - E.p[0], c.position.y - E.p[1], c.position.z - E.p[2]) < 0.5);
      if (inside !== EYE_VIEW) eyeView(inside);
    } catch (e) {}
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
// the flight's capture: the eye sheet for the snapshot (synchronous - under the roll-out screen), then as it was
function eyeHold(on) {
  if (on) { EYE_HOLD++; return eyeApply(true); }
  EYE_HOLD = Math.max(0, EYE_HOLD - 1);
  if (!eyeWanted()) eyeApply(false);
  return false;
}
// G1443 (GARAGE-INSTANT): THE STAND, DEFORMED. A drag tick on a row that moves the CAGE (the fuselage's length,
// widths, heights, the nose, the deck lines - the same cage topology) would rebuild the sheet (subdivision, glass,
// cuts, rims, interior, shoulder: 55-250 ms) and every layer on it. The preview moves what stands instead:
//   - the subdivided BASE surface of the new cage is exact and cheap (the cage, subdivided L times and the arcs
//     refitted, as cageSheet starts; ~2.6k of the Cub's 23k sheet vertices) and is the sheet's own vertex prefix
//     (checked once per stand: the stand's base computed from its cage must equal that prefix, or no deform);
//   - every vertex the passes added after it (rims, linings, the interior, the shoulder, the cut edges) moves with
//     its nearest base vertex (the stand's own geometry: positions written in place, normals kept);
//   - every layer's part rides rigidly with the base vertices nearest it (its translation the mean of their moves;
//     a part on the centreline keeps its lateral place).
// Nothing is built: the settle build (the release, the pointer up, the pause) is the whole build, sheet and layers.
// A row whose cage does not move (the sheet's detail rows), a topology change, an exploded view: not this path.
const DEFORM = new WeakMap();           // stand -> { ok, nBase, map, topo, followers }
const topoKey = c => { let h = c.V.length + '|'; for (const f of c.F) h += f.v.join(',') + ';'; return h; };
function standInfo(stand, L) {
  let I = DEFORM.get(stand);
  if (I) return I;
  I = { ok: false, why: '' };
  DEFORM.set(stand, I);
  const V = stand.mesh && stand.mesh.V, m0 = stand.cage;
  if (!V || !m0 || !G.cageSubdivide) { I.why = 'no generator'; return I; }
  let b = m0;
  for (let i = 0; i < L; i++) b = G.cageSubdivide(b);
  if (L > 0) { if (!G.cageRefitArc) { I.why = 'no refit'; return I; } b = G.cageRefitArc(b); }
  const nB = b.V.length;
  if (nB > V.length) { I.why = 'base larger than the sheet'; return I; }
  for (let i = 0; i < nB; i++) {
    const p = b.V[i], q = V[i];
    if (Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]) > 1e-7) { I.why = 'the sheet does not start with its base'; return I; }
  }
  // each added vertex -> its nearest base vertex (a uniform grid over the base)
  let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < nB; i++) for (let a = 0; a < 3; a++) { const x = V[i][a]; if (x < lo[a]) lo[a] = x; if (x > hi[a]) hi[a] = x; }
  const ext = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) || 1;
  const cs = ext / Math.max(4, Math.cbrt(nB) * 1.5);
  // PHONE-EDIT-PERF (2 Nov, the user's S20 FE): THE GRID IS AN ARRAY, AND A RING WALKS ITS SHELL ONLY. The cells were a Map
  // of 'x,y,z' strings and a ring visited every cell of its cube (skipping the inside): a part far from the fuselage - the
  // floats, a boom's tail, the fin - walked out to r 64, O(r^4) string lookups. On the user's twin-boom floatplane one
  // press's measure (standSoon -> standFollowers) was a 6-8 s task on the phone (`near` 18.6 s self in a profile). Same
  // cells, same visiting order (x, then y, then z ascending; a cell outside the grid is empty, as the Map had it), same
  // answers - only the empty cells and the cube's inside are no longer visited
  const nx = Math.floor((hi[0] - lo[0]) / cs) + 1, ny = Math.floor((hi[1] - lo[1]) / cs) + 1, nz = Math.floor((hi[2] - lo[2]) / cs) + 1;
  const cell = new Array(nx * ny * nz);
  for (let i = 0; i < nB; i++) {
    const k = (Math.floor((V[i][0] - lo[0]) / cs) * ny + Math.floor((V[i][1] - lo[1]) / cs)) * nz + Math.floor((V[i][2] - lo[2]) / cs);
    let a = cell[k]; if (!a) cell[k] = a = []; a.push(i);
  }
  const near = (p, k) => {             // the k nearest base vertices (k = 1: the nearest)
    const cx = Math.floor((p[0] - lo[0]) / cs), cy = Math.floor((p[1] - lo[1]) / cs), cz = Math.floor((p[2] - lo[2]) / cs);
    const best = [];                   // [d2, i] sorted
    const visit = a => {
      for (const i of a) {
        const d2 = (V[i][0] - p[0]) ** 2 + (V[i][1] - p[1]) ** 2 + (V[i][2] - p[2]) ** 2;
        if (best.length < k || d2 < best[best.length - 1][0]) {
          best.push([d2, i]); best.sort((u, w) => u[0] - w[0]); if (best.length > k) best.pop();
        }
      }
    };
    for (let r = 0; r < 64; r++) {
      const x0 = Math.max(0, cx - r), x1 = Math.min(nx - 1, cx + r), y0 = Math.max(0, cy - r), y1 = Math.min(ny - 1, cy + r);
      const z0 = Math.max(0, cz - r), z1 = Math.min(nz - 1, cz + r);
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
        const base = (x * ny + y) * nz;
        if (Math.abs(x - cx) === r || Math.abs(y - cy) === r) {      // on the shell's x / y faces: the whole z run
          for (let z = z0; z <= z1; z++) { const a = cell[base + z]; if (a) visit(a); }
        } else {                                                      // inside them: the two z faces alone
          const zA = cz - r, zB = cz + r;
          if (zA >= 0 && zA < nz) { const a = cell[base + zA]; if (a) visit(a); }
          if (r > 0 && zB >= 0 && zB < nz) { const a = cell[base + zB]; if (a) visit(a); }
        }
      }
      // every cell within r rings is seen: done once the k-th is closer than the ring's inner edge
      if (best.length >= k && Math.sqrt(best[best.length - 1][0]) <= r * cs) break;
    }
    return best;
  };
  const map = new Int32Array(V.length);
  for (let i = 0; i < V.length; i++) map[i] = i < nB ? i : (near(V[i], 1)[0] || [0, 0])[1];
  I.ok = true; I.nBase = nB; I.map = map; I.near = near; I.topo = topoKey(m0); I.followers = null;
  return I;
}
// the layers' parts, each with its anchor (base vertices and weights, in the sheet's own frame) and its pose
function standFollowers(I) {
  if (I.followers) return I.followers;
  const out = [];
  meshObj.updateWorldMatrix(true, false);
  const toSheet = new THREE.Matrix4().copy(meshObj.matrixWorld).invert();
  const sph = new THREE.Sphere(), c = new THREE.Vector3();
  for (const g of scene.children) {
    if (g === meshObj || !g.name || !/^cageLayer:/.test(g.name) || !g.visible) continue;
    for (const o of g.children) {
      // the part's centre: its meshes' bounding spheres, in the sheet's frame
      let n = 0; const acc = new THREE.Vector3();
      o.updateWorldMatrix(true, true);
      o.traverse(x => {
        if (!x.isMesh || !x.geometry || !x.geometry.attributes || !x.geometry.attributes.position) return;
        if (!x.geometry.boundingSphere) x.geometry.computeBoundingSphere();
        sph.copy(x.geometry.boundingSphere).applyMatrix4(x.matrixWorld);
        acc.add(c.copy(sph.center).applyMatrix4(toSheet)); n++;
      });
      if (!n) continue;
      acc.multiplyScalar(1 / n);
      const nb = I.near([acc.x, acc.y, acc.z], 8);
      if (!nb.length) continue;
      const w = nb.map(([d2]) => 1 / (Math.sqrt(d2) + 1e-3)), ws = w.reduce((a, x) => a + x, 0);
      out.push({ o, p0: o.position.clone(), idx: nb.map(x => x[1]), w: w.map(x => x / ws), centred: Math.abs(acc.x) < 0.05 });
    }
  }
  I.followers = out;
  return out;
}
// one drag tick: true when the stand was deformed to the new cage (nothing else to do), false: build as before
function deformTick(stand, step, L) {
  if (!stand || !meshObj || stand.mesh !== MS || (P.explodeD || 0) > 0 || !G.buildCage2 || !G.cageSpec) { PREVIEW.deformWhy = 'no stand'; return false; }
  const m1 = G.buildCage2(G.cageSpec({ ...P }), step), m0 = stand.cage;
  if (!m0 || m1.V.length !== m0.V.length || m1.F.length !== m0.F.length) { PREVIEW.deformWhy = 'the cage changed its topology'; return false; }
  let mv = 0;
  for (let i = 0; i < m1.V.length; i++)
    mv = Math.max(mv, Math.abs(m1.V[i][0] - m0.V[i][0]) + Math.abs(m1.V[i][1] - m0.V[i][1]) + Math.abs(m1.V[i][2] - m0.V[i][2]));
  if (!(mv > 1e-9)) { PREVIEW.deformWhy = 'the cage did not move'; return false; }
  const I = standInfo(stand, L);
  if (!I.ok) { PREVIEW.deformWhy = I.why; return false; }
  if (topoKey(m1) !== I.topo) { PREVIEW.deformWhy = 'the cage changed its topology'; return false; }
  let b = m1;
  for (let i = 0; i < L; i++) b = G.cageSubdivide(b);
  if (L > 0) b = G.cageRefitArc(b);
  const nB = I.nBase, V = stand.mesh.V;
  if (b.V.length !== nB) { PREVIEW.deformWhy = 'the base changed size'; return false; }
  const D = new Float32Array(nB * 3);
  for (let i = 0; i < nB; i++) { D[i * 3] = b.V[i][0] - V[i][0]; D[i * 3 + 1] = b.V[i][1] - V[i][1]; D[i * 3 + 2] = b.V[i][2] - V[i][2]; }
  const pa = meshObj.geometry.attributes.position, a = pa.array, map = I.map;
  const ey = meshObj.userData.eye;         // G3710: the deck's appended vertices, each riding its parent
  if (a.length !== (V.length + (ey ? ey.parent.length : 0)) * 3 || (ey && ey.nSheet !== V.length)) { PREVIEW.deformWhy = 'the stand is not this sheet'; return false; }
  const F = standFollowers(I);
  for (let i = 0; i < V.length; i++) {
    const j = map[i] * 3, p = V[i];
    a[i * 3] = p[0] + D[j]; a[i * 3 + 1] = p[1] + D[j + 1]; a[i * 3 + 2] = p[2] + D[j + 2];
  }
  if (ey) for (let e = 0, o = V.length * 3; e < ey.parent.length; e++, o += 3) {
    const j = map[ey.parent[e]] * 3;
    a[o] = ey.v0[e * 3] + D[j]; a[o + 1] = ey.v0[e * 3 + 1] + D[j + 1]; a[o + 2] = ey.v0[e * 3 + 2] + D[j + 2];
  }
  pa.needsUpdate = true;
  meshObj.geometry.boundingSphere = null; meshObj.geometry.boundingBox = null;
  // the parts ride: the anchor's move, sheet frame -> the part's parent frame (the sheet's own scale/pose)
  const t = new THREE.Vector3(), w0 = new THREE.Vector3(), w1 = new THREE.Vector3(), inv = new THREE.Matrix4();
  meshObj.updateWorldMatrix(true, false);
  for (const f of F) {
    if (!f.o.parent) continue;
    t.set(0, 0, 0);
    for (let k = 0; k < f.idx.length; k++) { const j = f.idx[k] * 3; t.x += f.w[k] * D[j]; t.y += f.w[k] * D[j + 1]; t.z += f.w[k] * D[j + 2]; }
    if (f.centred) t.x = 0;
    w0.set(0, 0, 0).applyMatrix4(meshObj.matrixWorld); w1.copy(t).applyMatrix4(meshObj.matrixWorld);
    inv.copy(f.o.parent.matrixWorld).invert();
    w0.applyMatrix4(inv); w1.applyMatrix4(inv);
    f.o.position.copy(f.p0).add(w1.sub(w0));
  }
  I.dirty = true; DEFORMED = true;
  PREVIEW.deform++; PREVIEW.deformWhy = 'deformed (' + F.length + ' parts ride)';
  return true;
}
// the layers ran: the parts that ride are the ones standing now (and a fresh mesh is undeformed)
function standParts(stand, freshMesh) {
  const I = stand && DEFORM.get(stand);
  if (!I) return;
  I.followers = null;
  if (freshMesh) I.dirty = false;
}
// THE HAND IS ON A SLIDER: the stand's base and map are measured in the gap before its first move (a tick that
// comes first measures them itself)
function standSoon() {
  setTimeout(() => {
    try { if (DRAG_ON && LAST_SHEET && meshObj && LAST_SHEET.mesh === MS && !((P.explodeD || 0) > 0)) {
      const I = standInfo(LAST_SHEET, +$('lvl').value); if (I.ok) standFollowers(I); } } catch (e) {}
  }, 0);
}
// PERF-SLIDERS (23 Nov 2026): ...ONLY WHEN THE PRESSED ROW CAN MOVE THE SHEET. The measure (the stand's base, its map, the parts
// that ride: ~300 ms on the Cub in the garage at 5120, 250-414 ms on the user's S20 FE) ran at EVERY press, and for a
// wing, tail or gear row - whose ticks keep the sheet and never deform the stand - it was the frame right after the press
// and nothing else (the Cub's wing span: one 383 ms frame, then 50-67 ms ones). The row is asked directly: the sheet's key
// with the row one step away against the key as it stands (CAGE2.cageSpec, under a ms). A row that says no and moves the
// sheet after all (a threshold further along its travel) is measured by its first deforming tick, as a tick that comes
// before the measure always was. CAGE_UI.standAlways = true: every press, as before.
function standWanted(rng) {
  try {
    if (window.CAGE_UI && window.CAGE_UI.standAlways) return true;
    const k = rng && typeof rng.id === 'string' && rng.id.slice(0, 2) === 'p_' ? rng.id.slice(2) : null;
    if (!k || !(k in P)) return true;
    const st = +rng.step || 0.001, x0 = +rng.value, v = x0 + st <= +rng.max ? x0 + st : x0 - st;
    if (!isFinite(v) || v === x0) return true;
    const o = { step: 0, level: 0 }, k0 = sheetKeyOf(P, o), k1 = sheetKeyOf(Object.assign({}, P, { [k]: v }), o);
    return k0 == null || k1 == null || k0 !== k1;
  } catch (e) { return true; }
}
// the stand as it was built (a drag that came back to the stand's own cage, before a preview of it)
function standRestore(stand) {
  const I = stand && DEFORM.get(stand);
  if (!I || !I.dirty || !meshObj || stand.mesh !== MS) return;
  const V = stand.mesh.V, a = meshObj.geometry.attributes.position.array, ey = meshObj.userData.eye;
  if (a.length === (V.length + (ey ? ey.parent.length : 0)) * 3) {
    for (let i = 0; i < V.length; i++) { a[i * 3] = V[i][0]; a[i * 3 + 1] = V[i][1]; a[i * 3 + 2] = V[i][2]; }
    if (ey) a.set(ey.v0, V.length * 3);
    meshObj.geometry.attributes.position.needsUpdate = true;
    meshObj.geometry.boundingSphere = null; meshObj.geometry.boundingBox = null;
  }
  for (const f of I.followers || []) f.o.position.copy(f.p0);
  I.dirty = false;
}
const specKey = o => JSON.stringify(o, (k, x) => (typeof x === 'number' && !isFinite(x)) ? 'num:' + x
  : (x && typeof x === 'object' && !Array.isArray(x)) ? Object.keys(x).sort().reduce((a, kk) => { a[kk] = x[kk]; return a; }, {}) : x);
function sheetKeyOf(P, opts) {
  let key = null;
  if (G.cageSpec && !(window.CAGE_UI && window.CAGE_UI.sheetKeep === false))
    try { key = specKey(G.cageSpec({ ...P })) + '|' + opts.step + '|' + opts.level + '|' + ((P.explodeD || 0) > 0 ? 1 : 0); }
    catch (e) { key = null; }
  return key;
}
function sheetKept(P, opts) {
  const key = sheetKeyOf(P, opts);
  if (key != null && key === SHEET_KEY) {
    if (typeof window !== 'undefined') window.CAGE_MEMBERS = SHEET_MEMB;
    return SHEET_VAL;
  }
  // G1452: the sheet's own stages kept while their inputs are (cageSheet passKeep) - the long way builds them all
  const keepOn = !(window.CAGE_UI && (window.CAGE_UI.sheetKeep === false || window.CAGE_UI.passKeep === false)) && !PREVIEW_OFF();
  const v = G.cageSheet(P, keepOn ? Object.assign({}, opts, { passKeep: true }) : opts);
  SHEET_KEY = key; SHEET_VAL = v;
  SHEET_MEMB = typeof window !== 'undefined' ? window.CAGE_MEMBERS : undefined;
  return v;
}
// G331's LATE hooks (the crew's floor), drained after the chain; the sections they stamp are the late set's (G1451)
function drainLate() {
  if (!(PAGE.late && PAGE.late.length)) return false;
  const sink = SEC_SINK = new Set();
  try { for (const f of PAGE.late.splice(0)) try { f(); } catch (e) { console.error('page late hook:', e); } }
  finally { SEC_SINK = null; }
  LATE_SECS = sink;
  return true;
}
// G1451 (RELEASE-FAST): THE RELEASE RUNS WHAT THE DRAG REACHED. A drag's release used to be the whole build: the sheet
// (kept, G1300), the fuselage's mesh made again from it, every layer, the floor, the panels, the weathering. When the
// sheet is the stand's (a wing, tail, gear, crew row ...) the release now runs the chain under a RELEASE plan
// (CAGE_CHAIN.plan(P, true): the layers whose recorded P reads moved since they last ran, the ones a preview left stale
// - the detail layers a drag defers - and every layer they feed, forward and along the release's own edges), and keeps
// the rest as their last run drew them; the fuselage's mesh stands (its inputs - the sheet, the pre-chain rows PRE_KEYS,
// the view's switches - are the last whole build's); the crew's floor is taken out for the chain and cut again when
// anything else ran (it is cut round the other layers' meshes). It is the whole build whenever any of that cannot be
// said: a sheet that moved, a deformed stand, a sit that moved since the last whole build (the craft frame the kept
// layers published in), a chain that threw or never recorded, `?garage=old`, CAGE_UI.releaseFast = false.
// GATE INSTANT drags and releases each row, then builds the same rows the long way: SAME.
// the P keys the build reads outside the layers (grep `P.` in this file) and the view's switches the mesh is made by
let VIEW_ONLY = 0;
function viewOnly(fn) { VIEW_ONLY++; try { return fn(); } finally { VIEW_ONLY--; } }
const PRE_KEYS = ['planeScale', 'hgFinish', 'explodeD', 'intOn', 'intDash', 'skinOn', 'noseDeck', 'glazeOn', 'glazeMat', 'whProfile',
  'skylight', 'mirror', 'memRise', 'memPitch', 'memFast', 'memDia', 'intCons', 'doorPax', 'doorOn'];
const preKey = () => {
  try {
    const v = id => { const e = $(id); return e ? (e.type === 'checkbox' ? e.checked : e.value) : null; };
    return JSON.stringify([PRE_KEYS.map(k => P[k] === undefined ? '(u)' : (typeof P[k] === 'number' && !isFinite(P[k])) ? 'num:' + P[k] : P[k]),
      v('surf'), v('curv'), v('wire'), v('cage'), v('color'), v('lvl'), v('step'), !!VIEW.loops, G.CAGE_UNIT || 1]);
  } catch (e) { return null; }
};
let PRE_KEY = null, STAT0 = '', WHOLE_SEQ = 0;      // WHOLE_SEQ: the chain's run counter after the last whole build
const RELEASE_INFO = { n: 0, whole: 0, last: null, slices: 0, lastSlice: null };   // (R5: slices - the detail layers' own tasks)
function releaseWhy(built) {
  const CH = window.CAGE_CHAIN;
  if (!RELEASE && !CG_ONLY) return 'not a release';
  if (PREVIEW_OFF() || (window.CAGE_UI && window.CAGE_UI.releaseFast === false)) return 'off';
  if (!CH || !CH.on || !CH.cur) return 'no chain';
  if (DEFORMED) return 'a deformed drag';
  // a floatplane: the float layer stands its step on the CG the balance worker answers (FLYDIY_CG_MODEL, G396 - not a
  // P key, so no record holds it) - PHONE-EDIT-PERF: its CG build (buildCg) is the plan with the float layer always run
  // (below; INSTANT --settled: the same aeroplane as the whole build's). A drag's release on a floatplane runs the plan too
  // (PHONE-1b): 1a kept it whole after the twin's wgSpan footwell came out 17 cm off - the flown frame's footwell left in
  // the shared block after the load, put back by releaseSteps (republishCrew); INSTANT --float-release proved it, 3 Nov
  if (built !== LAST_SHEET || !meshObj || built.mesh !== MS) return 'the sheet moved';
  if (PRE_KEY == null || preKey() !== PRE_KEY) return 'a pre-chain row moved';
  // (PHONE-EDIT-PERF: a moved sit - the floats' CG step, the gear - is measured again at the release's start, below, as
  // the whole build measures it at its own; it no longer sends the release whole)
  return '';
}
// R5 (2a): isSlice - a detail layer's own task after the release (SLICE, above): 'mid' runs its layer and the chain's own
// bookkeeping (the sections, the scene's order, the late hooks); 'last' adds the release's tail once, for every sliced layer
// (sliced: their names) - the floor, the panels, the paint record, the weathering, the rows, the draw. The finish panels
// are the release's own (applied before any layer ran, as a release applies them)
function* releaseSteps(built, rplan, isSlice, sliced) {
  const t0 = performance.now();
  const CH = window.CAGE_CHAIN, spec = built.spec, sFix = built.sheet;
  // the build's own order: the finish panels, then the chain in its own task when the caller slices
  if (!isSlice) {
    try { buildMatPanel(); decRange(); decApplyRanges(); }   // (applyDecals: the release's tail, after the layers - WS-404)
    catch (e) { console.error('CAGE_UI: the finish panels did not build —', e); }
  }
  SEC_EPOCH++;
  if (!isSlice) yield 'post';
  DRAG_LATE = false;
  if (DRAG_T) { clearTimeout(DRAG_T); DRAG_T = null; }
  const ci = CH.layers.findIndex(l => l.name === 'crew');
  const FL = window.CAGE_CREW_FLOOR;
  // (R5 (2a): a mid slice takes the floor out too - a whole build's chain never sees this build's floor, and the Cub's
  // tank laid out against it drew five meshes the plain build does not, GATE INSTANTREL wgSpan; it goes back uncut,
  // the last slice cuts it once round every sliced layer)
  const floorOut = ci >= 0 && !rplan.run[ci] && FL && FL.detach ? FL.detach() : false;
  const stat = { textContent: STAT0 };
  const ctx = { scene, spec, mesh: sFix, P, stat, defer: false };
  try { CH.run(ctx, P, rplan); } catch (e) { console.error('page post hook (release):', e); }
  if (isSlice !== 'mid') try { wellApply(); wingWellApply(); nacWellApply(); } catch (e) { console.error('wells:', e); }     // RETRACT G4/G5 (GR: the nacelles)
  if ($('stat')) $('stat').textContent = STAT0 + CH.layers.map(l => l.statApp || '').join('');
  // the scene's order as a whole build leaves it: everything else as it stands, the fuselage's own objects, then each
  // layer's groups in the chain's order (a layer that ran re-added its groups at the end)
  {
    const own = [meshObj, cageObj, loopsObj].filter(o => o && o.parent === scene);
    // (PERF-SLIDERS: `pre` - what a layer added before the layers under it ran: a hull's tub, sponsons and strakes. A whole
    // build adds them after the fuselage's objects, the outermost layer's first)
    const seen = new Set(own);
    const pre = []; for (let i = CH.layers.length - 1; i >= 0; i--) for (const o of CH.layers[i].pre || []) if (o.parent === scene && !seen.has(o)) { seen.add(o); pre.push(o); }
    const lay = []; for (const l of CH.layers) for (const o of l.objs || []) if (o.parent === scene && !seen.has(o)) { seen.add(o); lay.push(o); }
    const mine = new Set(own.concat(pre, lay));
    const order = scene.children.filter(o => !mine.has(o)).concat(own, pre, lay);
    if (order.length === scene.children.length && order.some((o, i) => o !== scene.children[i]))
      scene.children.splice(0, scene.children.length, ...order);
  }
  standParts(built, false);
  // the floor: cut again when any layer but the always-run ones ran (it is cut round their meshes), else put back
  const slicedOf = l => !!(sliced && sliced.includes(l.name));
  const ran = rplan.run.some((r, i) => r && rplan.why[i] !== 'always') || !!(sliced && sliced.length);
  let floor = 'kept';
  if (floorOut && isSlice === 'mid') { FL.reattach(); floor = 'put back (a slice)'; }
  else if (floorOut) {
    const tops = []; CH.layers.forEach((l, i) => { if (rplan.run[i] || slicedOf(l)) for (const o of l.objs || []) tops.push(o); });
    if (ran && (!FL.needs || FL.needs(tops))) { const sink = SEC_SINK = new Set(); try { FL.rebuild(); } finally { SEC_SINK = null; } LATE_SECS = sink; floor = 'cut again'; }
    else { FL.reattach(); floor = ran ? 'put back (nothing re-run reaches its band)' : 'put back'; }
  }
  const lateRan = drainLate();
  if (!lateRan && ci >= 0 && rplan.run[ci]) LATE_SECS = new Set();      // the crew ran without a floor
  // a kept layer's sections (and a kept floor's) are live as they were
  for (const l of CH.layers) if (!l.ran && l.secs) for (const k of l.secs) if (k in SEC_CTX) SEC_LIVE[k] = SEC_EPOCH;
  if (!lateRan && floor !== 'cut again') for (const k of LATE_SECS) if (k in SEC_CTX) SEC_LIVE[k] = SEC_EPOCH;
  for (const k in SEC_LIVE)
    if (SEC_LIVE[k] !== SEC_EPOCH) { delete SEC_LIVE[k]; delete SEC_CTX[k]; }
  if (isSlice === 'mid') {
    WHOLE_SEQ = CH.seqNow ? CH.seqNow() : WHOLE_SEQ;
    RELEASE_INFO.slices++; RELEASE_INFO.lastSlice = { ran: CH.layers.filter((l, i) => rplan.run[i]).map(l => l.name), floor: 'last slice', ms: +(performance.now() - t0).toFixed(1) };
    return;
  }
  try { buildMatPanel(); } catch (e) {}
  // the paint record keeps what the meshes wear: a material no mesh wears any more leaves it
  {
    const used = new Set();
    scene.traverse(o => { if (o.material) for (const m of (Array.isArray(o.material) ? o.material : [o.material])) used.add(m); });
    for (const m of [...PAINT_REQ.keys()]) if (!used.has(m)) PAINT_REQ.delete(m);
  }
  // a kept crew layer's footwell, published again (PHONE-1b): the shared block is not the editor's alone -
  // a load ends on the flown aeroplane's own (garage.js's sync rebuild -> app.js, through the join's map: on the user's
  // twin 16.9 cm lower), and a whole build puts the editor's back when its crew layer runs; a release that keeps the crew
  // layer kept the flown one (INSTANT twin wgSpan, the first row after the boot)
  if (ci >= 0 && !rplan.run[ci]) republishCrew(false);
  // WS-404 (25 Dec): THE MARKINGS ARE PLACED AFTER THE LAYERS, as the weathering is measured: the certification strip's
  // landmarks (stickers.js stickerLandmarks) walk CAGE_UI_SCENE, and before the chain had run they walked the PREVIOUS
  // run's layers in the order that run left - with CAGE_CHAIN.derived a drag that never re-ran the crew left the stand's
  // crew first, without it the last tick's crew last, and the Baron's strip stood 2 cm apart (GATE DERIVED list:126,
  // engNacAt: uDecA slot 10, 3.53063 / 1.54434 against 3.55063 / 1.53434). Here the scene is this build's, in its order
  try { applyDecals(); } catch (e) { console.error('CAGE_UI: the markings did not place -', e); }
  try { applyWeather(); } catch (e) { console.error('weather:', e); }
  applyRowVis();
  syncFollow();
  draw();
  WHOLE_SEQ = CH.seqNow ? CH.seqNow() : WHOLE_SEQ;      // what stands is a whole build's aeroplane
  if (isSlice) { RELEASE_INFO.slices++; RELEASE_INFO.lastSlice = { ran: CH.layers.filter((l, i) => rplan.run[i]).map(l => l.name), floor, ms: +(performance.now() - t0).toFixed(1) }; return; }
  RELEASE_INFO.n++;
  RELEASE_INFO.last = { ran: CH.layers.filter((l, i) => rplan.run[i]).map(l => l.name), why: rplan.why.map((y, i) => y ? CH.layers[i].name + '(' + y + ')' : null).filter(Boolean).join(' '),
    floor, ms: +(performance.now() - t0).toFixed(1) };
}
function* buildSteps() {
  // WS-554 D: A DRAG TICK NEVER STANDS ON A HALF-BUILT AEROPLANE. A drag (a pointer, the keys, the quadrant) that starts
  // while a release's structural layers still wait for their slices finishes them first, in this task (sliceFlushHeld):
  // the preview runs on the whole aeroplane of the last release, the picture's hold ends with it (CAGE_UI.slicing() false),
  // and nothing of the earlier release is left to swap in later. R5's detail layers alone keep R5's way (they pause for
  // the drag and the next release takes them: they feed nothing)
  if (DRAG_TICK || DRAG_ON) sliceFlushHeld();
  // (ENGUNITS E2: an engine tile was picked over a free list: the list gives way to it)
  if (+P.engFree && window.CAGE_PARTS) window.CAGE_PARTS.unitsReconcile(P);
  // T2.1: a retired row (a preset written against the ring editor, a class
  // seed's taperW) is lifted into the frames' rows the moment it lands in P
  if (G.cageHasLegacy && G.cageHasLegacy(P)) {
    const L = G.cageLiftLegacy(P);
    for (const k of G.CAGE_LEGACY_KEYS || Object.keys(G.CAGE_LEGACY_FRAME || {})) delete P[k];
    Object.assign(P, L);
  }
  // FOREVER-SPLIT (user ruling): with the pod on, any aft param still
  // at its sentinel takes a ONE-SHOT copy of the front's current value
  // — from then on the halves are independent, and moving a nose
  // slider never drags the aft deck again. Sliding an aft param back
  // below its threshold re-copies once: the "match the front now"
  // gesture.
  if (P.mirror && G.CAGE_AFT_SUB) {
    let ch = false;
    for (const [ak, fk, thr] of G.CAGE_AFT_SUB)
      if (P[ak] != null && P[ak] < thr && P[fk] != null) {
        P[ak] = P[fk]; ch = true;
      }
    if (ch) syncSliders();
  }
  // THE LAYERS' OWN COERCIONS (biplane audit, 2026-09-21): a layer whose
  // spec clamp would silently overrule a row (the second plane's band, by
  // the pair rule) writes the row itself before the build, and the widgets
  // follow — so what the row says is what is built. PAGE.coerce is a list of
  // P => changed; absent on the bench pages, a no-op.
  if (PAGE.coerce && PAGE.coerce.length) {
    let ch = false;
    for (const f of PAGE.coerce) try { if (f(P)) ch = true; } catch (e) {}
    if (ch) syncSliders();
  }
  // T2.3 (51): THE HINGE FINISH ROW AND THE FINISH TAB AGREE. The row is the
  // keeper: 0 drops the hinges' own override (the soft pin walks the
  // fuselage's chain), 1 pins bare steel, 2 leaves whatever the finish tab
  // chose (the tab's pick set 2; a tab reset sets 0). Bench pages without the
  // hinge layer have no row and nothing moves.
  const AH = P.hgFinish != null ? AK() : null;
  if (AH && AH.AERO_SEC && AH.AERO_SEC.ctlHinge) {
    let hf = Math.round(+P.hgFinish);
    // -1 (a build from before the row): the row takes what the finish tab
    // already holds for the hinges, so a past build's pick stays its own
    if (!(hf >= 0)) {
      hf = secFin.ctlHinge == null ? 0 : secFin.ctlHinge === 'steelTube' ? 1 : 2;
      P.hgFinish = hf; syncSliders();
    }
    const was = secFin.ctlHinge;
    if (hf === 0) delete secFin.ctlHinge;
    else if (hf === 1) secFin.ctlHinge = 'steelTube';
    else if (secFin.ctlHinge == null) { P.hgFinish = 0; syncSliders(); }
    if (secFin.ctlHinge !== was) aeroSavePrefs();
  }
  const stepSel = $('step') ? $('step').value : (PAGE.defaultStep || 'crease');
  const step = stepSel === 'crease' ? 'crease' : +stepSel;
  const L = +$('lvl').value;
  // G3715: a drag tick draws the level-2 sheet (the previews move its own vertices); the settle brings the eye one back
  if (DRAG_TICK) eyeApply(false);
  // ONE BUILD, SHARED (TAIL CHANTIER 2, P0): the sequence — spec, cage,
  // subdivide, glass sill, cut, canopy, rims, interior, the explode undo —
  // lives in CAGE2.cageSheet, so the headless tail (_tail_headless.js) and
  // the node gates hold the mesh the layers see; the page holds no copy
  // G1443: a drag tick that moves the cage deforms the stand (above) instead of building a sheet
  const previewOk = DRAG_TICK && !PREVIEW_OFF() && !(window.CAGE_UI && window.CAGE_UI.dragDefer === false) &&
    !(window.CAGE_UI && window.CAGE_UI.deformOn === false);
  let cageStill = false;                 // G1444: a drag tick on one of the sheet's detail rows (the cage stands)
  if (previewOk && LAST_SHEET && meshObj && sheetKeyOf(P, { step, level: L }) !== SHEET_KEY) {
    let ok = false;
    try { ok = deformTick(LAST_SHEET, step, L); } catch (e) { PREVIEW.deformWhy = 'threw: ' + (e && e.message); ok = false; }
    cageStill = !ok && PREVIEW.deformWhy === 'the cage did not move';
    if (ok) {
      GE.path = 'deform';
      yield 'post';
      DRAG_LATE = true;
      if (DRAG_T) { clearTimeout(DRAG_T); DRAG_T = null; }
      PREVIEW.n++; PREVIEW.last = null;
      previewDraw();
      return;
    }
  }
  // WS-554 A: a pose row's drag tick poses the control where it stands (poseTick, above)
  if (previewOk && LAST_SHEET && meshObj && GE.key && POSE_KEY.test(GE.key) && !(window.CAGE_UI && window.CAGE_UI.poseOn === false) &&
      sheetKeyOf(P, { step, level: L }) === SHEET_KEY && (POSE_HOW = poseTick(GE.key))) {
    GE.path = POSE_HOW === 'hold' ? 'hold' : 'pose';
    yield 'post';
    DRAG_LATE = true;
    if (DRAG_T) { clearTimeout(DRAG_T); DRAG_T = null; }
    PREVIEW.n++; PREVIEW.pose++; PREVIEW.last = null; if (POSE_HOW !== 'hold') POSE_DRAG = true;
    previewDraw();
    return;
  }
  const tSheet = geNow();
  const built = sheetKept(P, { step, level: L });
  GE.sheet += geNow() - tSheet;
  const spec = built.spec, m = built.cage;
  // G1442 (GARAGE-INSTANT): A DRAG TICK THAT KEEPS THE SHEET IS A PREVIEW. The fuselage on the stand is this
  // sheet's already (its mesh, its decals, its weathering, the panels), so only the layers whose inputs moved run
  // (CAGE_CHAIN.plan: the P keys each read on its last run, and the layers that feed it); the others stand as their
  // last run drew them, the detail layers that do run wait as G1303 has them wait. The settle build (the release,
  // the pointer up, the pause) is the whole build that follows every drag, as before.
  const CH = window.CAGE_CHAIN;
  const plan = (DRAG_TICK && CH && CH.on && built === LAST_SHEET && meshObj && !PREVIEW_OFF() &&
    !(window.CAGE_UI && window.CAGE_UI.dragDefer === false)) ? budgetPlan(CH.plan(P), BUDGET.lite) : null;   // (PERF-SLIDERS: LITE / the owed layers)
  if (plan) {
    GE.path = 'preview';
    standRestore(LAST_SHEET);
    yield 'post';
    DRAG_LATE = true;
    if (DRAG_T) { clearTimeout(DRAG_T); DRAG_T = null; }
    PREVIEW.n++; PREVIEW.last = plan;
    // a stat line nobody reads: the layers append to it
    const ctx = { scene, spec, mesh: built.sheet, P, stat: { textContent: '' }, defer: true, preview: true };
    try { CH.run(ctx, P, plan); } catch (e) { console.error('page post hook (preview):', e); }
    // (RETRACT G4: a drag tick keeps the wells as they stand - the cut is ~100-300 ms; the release cuts them again)
    standParts(built, false);
    drainLate();
    previewDraw();
    return;
  }
  // G1451: a drag's release that keeps the sheet runs what the drag reached
  if (RELEASE || CG_ONLY) {
    const why = releaseWhy(built);
    const rplan = !why ? budgetPlan(CH.plan(P, true, built.sheet), false) : null;   // (PERF-SLIDERS: the layers a lite drag owes)
    // PHONE-EDIT-PERF: a floatplane's float layer reads the CG, which no record holds - it runs on every release
    if (rplan && +P.gearFloats > 0) CH.layers.forEach((l, i) => { if (l.name === 'float' && !rplan.run[i]) { rplan.run[i] = true; rplan.why[i] = 'cg'; } });
    // a bisecting knob: CAGE_UI.releaseForce = [layer names] runs them too
    const RF = window.CAGE_UI && window.CAGE_UI.releaseForce;
    if (rplan && Array.isArray(RF)) CH.layers.forEach((l, i) => { if (RF.includes(l.name) && !rplan.run[i]) { rplan.run[i] = true; rplan.why[i] = 'forced'; } });
    // A CREW THAT MOVED IN THE DRAG, ON A SHEET THAT DID NOT: the whole build. GATE INSTANT (the Cessna 172's seat
    // height) found the tanks' wing fit 1 cm off the plain build when the crew had been rebuilt by the previews and the
    // layers between it and the tanks were kept (a dependency no record or edge names yet); with the sheet changed every
    // layer runs anyway and the rows pass (dash, rims, shoulder on all four builds)
    const crewL = CH.layers.find(l => l.name === 'crew');
    // PERF-SLIDERS (23 Nov): ...OR A ROW THE CREW READS THROUGH A DERIVED READ MOVED (CAGE_CHAIN.derivedMoved: the main gear's
    // station on a gear that retracts). With the raw read the crew ran in such a drag and this rule sent the release whole;
    // the derived read spares the ticks, not the release - GATE DERIVED found the plan's release on those aeroplanes not
    // the whole build's (the DC-3's nacelle wells cut 6 vertices apart, the Super Petrel's float group out of order)
    const derCrew = !!(rplan && CH.derivedMoved && CH.derivedMoved(P).includes('crew'));
    const crewMoved = !!(rplan && crewL && (crewL.seq > WHOLE_SEQ || derCrew || POSE_DRAG) && !rplan.why.includes('sheet') && !(Array.isArray(RF) && RF.length));
    // PERF-SLIDERS (23 Nov 2026): ...OR THE WING THAT MOVED IN THE DRAG CARRIES THE ENGINES. A preview runs the wing at the hand's
    // last value, so the release's plan finds the wing's reads as they stand and runs neither it nor its release edge to the
    // engine layer (CAGE_CHAIN REL_FEEDS wing > eng, cowl): the DC-3's wing span ended with its nacelle engines one build
    // behind (587 objects and the resolved spec off the plain build's, the weathering's engine sources 14.5 cm out; GATE
    // INSTANT's check on master's own files, 23 Nov). Running the engine and the cowl alone in the release is not the plain
    // build either (tried: the wing places a wing-mounted unit once more over the wing it publishes, CAGE_WING_EARLY, and
    // the nacelles' wells are cut from the gear's legs - 372 objects off). So: the whole build, as a moved sit sent every
    // such release until PHONE-EDIT-PERF (2 Nov). Only where the engine stands ON the wing (the mounts _cage_eng.js hands
    // to the wing's early readers); a nose or pusher engine keeps the plan (GATE INSTANT's rows on the Cub and the metal
    // Cessna). GATE INSTANTREL holds it (the DC-3-alike, the Super Petrel).
    const wingL = CH.layers.find(l => l.name === 'wing'), eM = Math.round(+P.engMount || 0);
    const wingMoved = !!(rplan && wingL && wingL.seq > WHOLE_SEQ && (window.CAGE_PARTS.unitsOnWing(P) || (eM === 1 && +P.hangOn)) &&
      !rplan.why.includes('sheet') && !(Array.isArray(RF) && RF.length));
    // PERF-SLIDERS (23 Nov 2026): ...OR THE SIT TURNED UNDER A CREW THAT IS KEPT. The crew is posed under the mount as the last
    // draw stood it (the sit follows the gear), and its limbs are aimed along the WORLD's axes (_cage_crew.js solveGripJob:
    // the elbows' and the knees' poles), so its pose - and what stands on it: the tank's clearance of the pilot's body -
    // belongs to the sit it was built under. A drag that turns the sit and keeps the crew (the main gear's station along
    // the fuselage, a leg's drop, a wheel's size) ended on another aeroplane than the plain build's: THE CUB after an s1Z
    // drag still showed its fuel tank (five meshes) where the plain build draws none, its limbs a hair off; the DC-3's
    // elbows 0.3 mm off (GATE INSTANT's check on master's own files, 23 Nov; the resolved spec the same both ways). Until
    // 2 Nov a moved sit sent every release whole; PHONE-EDIT-PERF kept the plan for it (the floats' CG step, the gear).
    // Kept here for a sit that only MOVED (a float's step: the poles do not care where the aeroplane stands) - a sit that
    // TURNED (the mount's rotation, to 1e-6) sends the release whole. GATE INSTANTREL's s1Z rows hold it.
    const rotOf = k => { const e = String(k).split(','); return e.length === 16 ? [0, 1, 2, 4, 5, 6, 8, 9, 10].map(i => (+e[i]).toFixed(6)).join(',') : String(k); };
    const sitTurned = !!(rplan && CRAFT_KEY != null && rotOf(craftKey()) !== rotOf(CRAFT_KEY) && !rplan.why.includes('sheet') && !(Array.isArray(RF) && RF.length));
    if (rplan && !crewMoved && !wingMoved && !sitTurned) {
      // PHONE-EDIT-PERF: THE CRAFT FRAME FROM WHERE THE LAST DRAW PUT THE MOUNT - what a whole build measures before its layers
      // (G1301; G1443's deformed drag measures it the same way after its draw). The layers that publish in it (the
      // weathering's sources: applyWeather, every release) then publish in this one
      if (craftKey() !== CRAFT_KEY) {
        const A0 = AK();
        if (A0 && A0.aeroSetCraft) {
          const mnt = (window.CAGE_JOIN && window.CAGE_JOIN.mount && window.CAGE_JOIN.mount()) || ((typeof window !== 'undefined') && window.CAGE_UI_SCENE);
          let mw = new THREE.Matrix4();
          if (mnt) { mnt.updateWorldMatrix(true, false); mw = mnt.matrixWorld; }
          A0.aeroSetCraft(THREE, mw, { lateral: 'x', along: 'z', up: 'y', aft: true });
          CRAFT_KEY = craftKey();
        }
      }
      // R5 (2a): the detail layers leave this task (SLICE, above) - not one the caller forced
      sliceCancel();
      let sliced = null;
      if (!sliceOff() && CH.DEFERS && CH.only && typeof setTimeout === 'function')
        CH.layers.forEach((l, i) => {
          if (!rplan.run[i] || !(CH.DEFERS.has(l.name) || !sliceAllOff()) || rplan.why[i] === 'always' || (Array.isArray(RF) && RF.includes(l.name))) return;
          rplan.run[i] = false; rplan.why[i] = ''; l.stale = true; (sliced || (sliced = [])).push(l.name);
        });
      const owed = [...SLICE_OWED].filter(n => !(sliced && sliced.includes(n)));
      GE.path = 'release plan'; yield* releaseSteps(built, rplan, undefined, sliced ? null : owed);
      eyeAfterBuild();
      if (!sliced) SLICE_OWED.clear();
      if (sliced) {
        if (RELEASE_INFO.last) RELEASE_INFO.last.sliced = sliced.join(' ');
        SLICE = { built, left: sliced.slice(), all: sliced.concat(owed), done: false, waits: 0 };
        sliceNext(SLICE);
      }
      return;
    }
    RELEASE_INFO.whole++; RELEASE_INFO.last = { whole: crewMoved ? 'the crew moved in the drag' : wingMoved ? 'the wing moved under its engines' : sitTurned ? 'the sit turned under the crew' : (why || 'no plan') };
    GE.why = RELEASE_INFO.last.whole;
  }
  LAST_SHEET = built;
  sliceCancel(); SLICE_OWED.clear();          // R5 (2a): a whole build runs every layer and the whole tail
  M0 = m;
  let s = built.mesh;
  MS = s;

  // G3715: the eye pair of the last build goes with it (the one standing is meshObj)
  if (L2_OBJ && L2_OBJ !== meshObj) disposeObj(L2_OBJ);
  if (EYE_OBJ && EYE_OBJ !== meshObj) disposeObj(EYE_OBJ);
  L2_OBJ = null; EYE_OBJ = null;
  disposeObj(meshObj);
  for (const k in matCache) delete matCache[k];
  PAINT_REQ.clear();
  // ZERO SKIN (G26.4, user): beyond the alpha slider — with skinOn 0
  // BOTH skin families (the fuselage: skin, pillar bands, taper
  // section, taper panels, cut doors — AND the interior linings:
  // cloth, toele, plywood sheets, the composite shell) are omitted
  // from the DISPLAYED mesh outright: what remains is glass, joints
  // and the bare structure (the closed-liner rework makes the
  // structural members stand on their own). The layers (fin/gear/
  // crew) and the measurements still see the full mesh.
  const skinCull = name => !GLASSM.has(name)
    && !INTSTRUCT.has(name) && name !== 'joint' && name !== 'doorSeal'
    && name !== 'paneEdge';
  // NOSE-DECK (the user 10 Nov): an open frame may keep the nose zone's top skin, bar to bar (cageNoseDeck) - a
  // builder per sheet, since the eye sheet and the wells' cut sheet carry their own faces
  const deckOf = (P.skinOn == null || P.skinOn) || !+P.noseDeck || !G.cageNoseDeck || !G.cageBodyZones ? null
    : (sh => G.cageNoseDeck(sh, spec));
  const deckS = deckOf ? deckOf(s) : null;
  const sd0 = (P.skinOn == null || P.skinOn) ? s
    : { ...s, F: s.F.filter(f => !skinCull(f.m) || (deckS && deckS(f))) };
  // GLAZING OFF (2026-09-04): the glass faces go the same way the skin does
  const sd = (P.glazeOn == null || +P.glazeOn) ? sd0
    : { ...sd0, F: sd0.F.filter(f => !GLASSM.has(f.m) && f.m !== 'paneEdge') };
  const surfSel = $('surf') ? $('surf').value : 'off';
  // G3713 (COWL-RES): THE EYE SHEET - the same aeroplane built with a THIRD subdivision level where the variant puts
  // it (cageEyeLevel in _cage_gen.js: 2 the nose section, 3 the whole fuselage, 4 all but aft of the aft bulkhead; 1 is
  // the cowl alone, _cage_cowl.js). G3715: it is the interior view's and the flight capture's, swapped in over this
  // build's level-2 mesh (eyeApply, above); this build draws the level-2 sheet and records what the eye sheet needs.
  // Everything measured - MS, the fit, the join, the glazed area, the layers - keeps `s`: the eye sheet is never read
  // for a number. A parked aeroplane's capture holds it off (CAGE_EYE_OFF), and so does ?eye=off; the diagnostic
  // views draw the sheet as it is.
  const zones = G.cageBodyZones ? G.cageBodyZones(spec) : null;
  const diag = surfSel !== 'off' || ($('curv') && $('curv').checked) || ($('wire') && $('wire').checked);
  const eyeV = EYE_VARIANT();
  EYE_SRC = (eyeV >= 2 && !diag && G.cageEyeLevel) ? { s, P: Object.assign({}, P), step, L, v: eyeV, cull: skinCull, deck: deckOf,
    skin: P.skinOn == null || !!P.skinOn, glaze: P.glazeOn == null || !!+P.glazeOn } : null;
  if (window.CAGE_UI) window.CAGE_UI.eyeVariant = eyeV;
  if (EYE_SRC) eyeWatch();
  meshObj = (surfSel !== 'off') ? surfMesh(sd, surfSel)
    : ($('curv') && $('curv').checked) ? curvatureMesh(sd)
    : ($('wire') && $('wire').checked) ? quadWire(sd) : meshFrom(sd);
  meshObj.userData.eye = null;
  // RETRACT G4: what the wells' cut is made from (wellApply after the chain); none in a diagnostic view
  WELL_SRC = diag ? null : { s, cull: skinCull, deck: deckOf, skin: P.skinOn == null || !!P.skinOn, glaze: P.glazeOn == null || !!+P.glazeOn };
  meshObj.userData.wellSig = '';
  // THE UNIT (see CAGE_UNIT in _cage_gen.js): metres = cage x CAGE_UNIT
  // x planeScale. The cage scales; crew scenery is already metric and
  // never does. Pages without the param build at the unit exactly.
  const FS = (G.CAGE_UNIT || 1) * (P.planeScale || 1);
  // THE BODY ZONES RIDE WITH THE MESH (see cageBodyZones in _cage_gen.js).
  // The covering is ONE material, so which SECTION of the aeroplane a piece
  // of skin belongs to is a question about stations, not about draw groups —
  // and the answer travels on the object that carries the skin, in the same
  // coordinates its positions are in (cage units, before FS), so a reader
  // needs the mesh and nothing else.
  meshObj.userData.bodyZones = zones;
  // THE FRAMES (T2.1): the resolved table for the rows' readout, and each
  // frame's station range (cage units) for the row-hover highlight
  meshObj.userData.frameZones = G.cageFrameZones ? G.cageFrameZones(spec) : null;
  if (window.CAGE_UI) window.CAGE_UI.frames = spec.frames || null;
  // WS-103: the rod truss's derived cabin-side heights (cageInterior), the follow readout of its two rows
  if (window.CAGE_UI) window.CAGE_UI.taperRoot = (s && s.taperRoot) || null;
  // T2.2: the windows the spec REFUSED (overlaps), for the rows' notes
  if (window.CAGE_UI) window.CAGE_UI.windowsRefused = (spec.windows || []).filter(w => w.refused);
  // T2.2: THE GLAZED AREA, measured on the sheet the skin is drawn from —
  // every glass section (windscreen, side bands, skylight, drawn panes) by
  // triangle area, as built (a cut part's offset moves it, not its area),
  // in metres after the scale; the join carries it to spec.cabin.glazedM2
  // (G1985: CAGE2.cageGlazedM2, the pure function the headless page chain calls too)
  if (window.CAGE_UI) window.CAGE_UI.glazedM2 = G.cageGlazedM2(s, FS);
  meshObj.scale.setScalar(FS);
  scene.add(meshObj);
  eyeAfterBuild();                       // G3715: the interior view's (or a capture's) eye sheet over it
  quadHandles(s, spec, FS);              // WINDOWS-FREE

  disposeObj(cageObj); cageObj = null;
  if ($('cage').checked && L > 0) {
    cageObj = new THREE.Group();
    cageObj.add(edgeLines(m, 0xffbe5a, 0.85));
    cageObj.scale.setScalar(FS);
    scene.add(cageObj);
  }

  // canopy CONTROL LOOPS overlay (user ask: the loops must be visible,
  // hideable in the view panel) — drawn always-on-top in loop colours
  disposeObj(loopsObj); loopsObj = null;
  if (VIEW.loops && s.canArcs && s.canArcs.length) {
    loopsObj = new THREE.Group();
    // G317: named, so the screenshot mode can hide the overlay (the user:
    // "screenshot mode keeps the bubble canopy arc visible")
    loopsObj.name = 'edCanopyLoops';
    if (window.SHOT_MODE && window.SHOT_MODE.on) loopsObj.visible = false;
    const cols = [0xffd24a, 0x4af0ff, 0xff7ad9];
    s.canArcs.forEach((arc, i) => {
      const pos = [];
      for (const p of arc) pos.push(p[0], p[1], p[2]);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position',
        new THREE.BufferAttribute(new Float32Array(pos), 3));
      const l = new THREE.Line(g, new THREE.LineBasicMaterial({ userData: { progOwner: 'editor / canopy control loops / lines' },
        color: cols[i % cols.length], depthTest: false,
        transparent: true, opacity: 0.9 }));
      l.renderOrder = 5;
      loopsObj.add(l);
    });
    loopsObj.scale.setScalar(FS);
    scene.add(loopsObj);
  }

  // fit
  const box = new THREE.Box3().setFromObject(meshObj);
  box.getCenter(centre);
  fitR = box.getSize(new THREE.Vector3()).length() * 0.62;
  updateDims(measureBox(s, FS), FS);

  $('stat').textContent =
    `cage ${m.V.length} v / ${m.F.length} q  →  L${L}: ` +
    `${s.V.length} v / ${s.F.length} q`;
  STAT0 = $('stat').textContent; PRE_KEY = preKey();      // G1451: what a release keeps the fuselage's mesh by
  // The materials panel lists the sections THIS build actually has. Guarded
  // because build() runs during boot, BEFORE the panel's own host elements
  // exist — and they are const/let, so reaching them early is a temporal
  // dead zone throw, not an undefined. (`node --check does not catch
  // scoping; the probe run does` — this file's own lesson, twice over.)
  // decRange BEFORE applyDecals: the sliders' bounds are the build's own
  // extent, and the build has just changed
  // A SWALLOWED BUILD ERROR IS WORSE THAN A LOUD ONE. This catch is here so
  // one panel failing cannot take the whole rebuild with it — which is right
  // — but it said nothing, and a decal panel that came up EMPTY looked like a
  // layout bug for ten minutes before anyone thought to ask whether it had
  // thrown. It still swallows; it just says so first.
  // THE CRAFT FRAME, before anything is placed in it. The cage's own axes are
  // x lateral, z forward, y up; `aft` flips the along axis so a station means
  // the same thing here as it does in the surface field.
  // G1443: AFTER A DEFORMED DRAG THE SIT IS PUT FIRST. A build measures the craft frame from where the previous draw
  // put the mount, and the layers (the crew's limbs) are posed in it; a drag's last tick used to be a whole build at
  // the final rows, so this build met the final sit. A deformed tick moves no gear: the gear is built once on this
  // sheet and the stand placed by it (the draw) before the frame is measured - the sit this build then meets is the
  // final rows', as it was.
  // WS-129: the lift struts on the main axles - the wing layer stands each foot on the axle the gear layer DREW, so the
  // gear is built first on this sheet (else the wing read the last build's axles: one build behind a gear row)
  // WS-610a: the foot along the cabin snaps to the main gear's station the gear layer drew (CAGE_GEAR) - the same pre-pass
  const AXLE_PRE = !DEFORMED && (!!(window.CAGE_STRUT_AXLE_OF && window.CAGE_STRUT_AXLE_OF(P))
    || (+P.wingOn && !Math.round(+P.wgBrace || 0) && Math.round(+P.pilSnap) === 1 && Math.round(+P.wgStrutPil || 0) === 5));
  if ((DEFORMED || AXLE_PRE) && CH && CH.only && PAGE.post) {
    const pre = CH.only(['gear', 'float']);   // the floats stand a floatplane (CAGE_GEAR.gy)
    if (pre) try {
      CH.run({ scene, spec, mesh: built.sheet, P, stat: { textContent: '' }, defer: false }, P, pre);
      draw();
    } catch (e) { console.error('page post hook (sit pre-pass):', e); }
  }
  try {
    const A0 = AK(), root = (typeof window !== 'undefined') && window.CAGE_UI_SCENE;
    // THE CRAFT FRAME IS THE AEROPLANE'S, NOT THE ROOM'S (G216, the user:
    // "the decal/livery ... is not located in the same place [in flight]").
    // This passed CAGE_UI_SCENE — the room the editor mounts into — so a box
    // projection was measured from the HANGAR's origin, while the flown one
    // is measured from the aeroplane's own (the payload is baked in the
    // mount's frame). Measured on the stock build: 2.59 m along and 1.08 m
    // up between them, which is exactly how far a side-projected livery
    // moved on the way to the runway. The mount is the join's own — one
    // description of "which object is the aeroplane" — and the room is the
    // fallback for a bench page that has no mount.
    const mnt = (window.CAGE_JOIN && window.CAGE_JOIN.mount &&
                 window.CAGE_JOIN.mount()) || root;
    // G345: a BENCH page has no join and no room — its aeroplane sits at
    // the scene's origin, so the craft frame is the axis convention alone.
    // Without this the frame stayed identity and every craft-space source
    // (the plumes, the wheels) was measured in scene coordinates.
    if (A0 && A0.aeroSetCraft) {
      let mw = new THREE.Matrix4();
      if (mnt) { mnt.updateWorldMatrix(true, false); mw = mnt.matrixWorld; }
      A0.aeroSetCraft(THREE, mw,
                      { lateral: 'x', along: 'z', up: 'y', aft: true });
      CRAFT_KEY = craftKey();                       // G1301: the frame this build's layers publish in
    }
    // THE CABIN'S DARKNESS FOLLOWS THE GLAZING (G206.1): a glazed cabin
    // keeps the lab's whole darkness, an open one (no pane drawn) keeps
    // less — there is still a combing and a floor over it
    // (QOL 5 / WS-040: and the CUT-AWAY view opens it - its inside is looked at from outside: 0 while the cut is on; the
    // flown model never has the cut. cabinCover() is called again by the cutaway's own switch)
    cabinCover = () => {
      if (!(A0 && A0.aeroSetCabin)) return;
      const cutOn = !!($('cutaway') && $('cutaway').checked);
      A0.aeroSetCabin(THREE, { coverage: cutOn ? 0 : A0.aeroCabinCoverage ? A0.aeroCabinCoverage(Object.keys(GLASS_EXT).length > 0, P)
                                                             : Object.keys(GLASS_EXT).length ? 1 : 0.4 });   // WS-039
    };
    cabinCover();
  } catch (e) {}
  try { buildMatPanel(); decRange(); decApplyRanges(); }   // (applyDecals: after the layers - WS-404, below)
  catch (e) { console.error('CAGE_UI: the finish panels did not build —', e); }
  // page post hook (cage5 crew layer): extra scene content rebuilt after
  // every cage build — additive, pages without it are unaffected.
  // LAYERS SEE THE AEROPLANE AS-BUILT (G29): exploded cut parts carry
  // their translation as cutOff — the DISPLAY keeps the offsets, but the
  // contracts (gear stance, fin/stab decks, the engine face) must never
  // move with a flying door (user: the undercarriage followed `explode`).
  // The undo is cageSheet's (P0); `sheet` is `mesh` itself when nothing is
  // exploded
  const sFix = built.sheet;
  // THE LAYER SECTIONS ARE CLAIMED INSIDE THE POST HOOK, which runs AFTER
  // the materials panel above was built — so the epoch turns over here, the
  // layers stamp SEC_LIVE as they draw, and the panel gets a SECOND look
  // below. Cheap by construction: buildMatPanel's signature check makes the
  // second call a no-op on every build where no layer appeared or vanished.
  // G1444 (GARAGE-INSTANT): A DETAIL ROW'S DRAG TICK - the cage stands, the sheet's details moved (a rim, a seal,
  // the dash, the shoulder): the sheet and its mesh are this build's (above), and the layers are planned as a kept
  // sheet's are (G1442) - the parts stand where the cage holds them; the settle build is whole.
  const plan2 = cageStill && CH && CH.on ? CH.plan(P) : null;
  if (plan2) {
    GE.path = 'detail';
    yield 'post';
    DRAG_LATE = true;
    if (DRAG_T) { clearTimeout(DRAG_T); DRAG_T = null; }
    PREVIEW.n++; PREVIEW.last = plan2;
    const ctx2 = { scene, spec, mesh: sFix, P, stat: { textContent: '' }, defer: true, preview: true };
    try { CH.run(ctx2, P, plan2); } catch (e) { console.error('page post hook (preview):', e); }
    standParts(built, true);
    drainLate();
    try { applyDecals(); } catch (e) { console.error('CAGE_UI: the markings did not place -', e); }   // (WS-404: after the preview's layers)
    previewDraw();
    return;
  }
  SEC_EPOCH++;
  GE.path = DRAG_TICK ? 'whole (deferred)' : 'whole';
  yield 'post';                          // G680: the layers in a task of their own when a caller slices the build
  // G1303: a drag tick defers the detail layers; any other build is whole, and settles a deferred one
  const defer = DRAG_TICK && !(window.CAGE_UI && window.CAGE_UI.dragDefer === false);
  DRAG_LATE = defer;
  if (!defer && DRAG_T) { clearTimeout(DRAG_T); DRAG_T = null; }
  if (PAGE.post) try {
    const ctx = { scene, spec, mesh: sFix, P, stat: $('stat'), defer };
    // G1441: the chain records what each layer reads (the preview's plan is made from it)
    if (CH && CH.run) CH.run(ctx, P, null); else PAGE.post(ctx);
    BUDGET.owed.clear();                 // (PERF-SLIDERS: every layer ran)
  }
  catch (e) { console.error('page post hook:', e); }
  if (!DRAG_TICK) try { wellApply(); wingWellApply(); nacWellApply(); } catch (e) { console.error('wells:', e); }   // RETRACT G4/G5: the wells, as the gear says
  standParts(built, true);               // G1443: new parts on a fresh mesh
  // G331: LATE — what a layer wants drawn once every layer has drawn (the
  // crew's floor, cut round the other layers' meshes), in this same task
  if (!drainLate()) LATE_SECS = new Set();
  if (CH && CH.seqNow) WHOLE_SEQ = CH.seqNow();
  POSE_DRAG = false;                     // WS-554 A: a whole build stands
  for (const k in SEC_LIVE)
    if (SEC_LIVE[k] !== SEC_EPOCH) { delete SEC_LIVE[k]; delete SEC_CTX[k]; }
  try { buildMatPanel(); } catch (e) {}
  // WS-404 (25 Dec): THE MARKINGS ARE PLACED AFTER THE LAYERS, as the weathering is measured: the certification strip's
  // landmarks (stickers.js stickerLandmarks) walk CAGE_UI_SCENE, and before the chain had run they walked the PREVIOUS
  // run's layers in the order that run left - with CAGE_CHAIN.derived a drag that never re-ran the crew left the stand's
  // crew first, without it the last tick's crew last, and the Baron's strip stood 2 cm apart (GATE DERIVED list:126,
  // engNacAt: uDecA slot 10, 3.53063 / 1.54434 against 3.55063 / 1.53434). Here the scene is this build's, in its order
  try { applyDecals(); } catch (e) { console.error('CAGE_UI: the markings did not place -', e); }
  // THE WEATHERING'S SOURCES ARE MEASURED AFTER THE LAYERS, and have to be:
  // the exhausts and the wheels do not exist until the engine and gear
  // layers have run (G345; craft space, so no field lookup any more)
  try { applyWeather(); } catch (e) { console.error('weather:', e); }
  // `when` rows follow their discriminators live (P just changed)
  applyRowVis();
  syncFollow();                          // T2.1: the follow rows read the new derivation
  draw();
  // G1443: AFTER A DEFORMED DRAG THE SIT CATCHES UP IN THIS BUILD. A build measures the craft frame from where the
  // previous draw put the mount (CRAFT_KEY), and a drag's last tick used to be a whole build with the final rows, so
  // the settle build met the final sit. A deformed tick moves no gear: the sit this build measured is the stand's,
  // and this draw has just put the mount where the final rows put it - so the frame is measured again from there
  // (one shared uniform, uCraftInv: the value the next plain build would set).
  if (DEFORMED) {
    DEFORMED = false;
    try {
      const A0 = AK();
      if (A0 && A0.aeroSetCraft && craftKey() !== CRAFT_KEY) {
        const mnt = (window.CAGE_JOIN && window.CAGE_JOIN.mount && window.CAGE_JOIN.mount()) ||
                    ((typeof window !== 'undefined') && window.CAGE_UI_SCENE);
        let mw = new THREE.Matrix4();
        if (mnt) { mnt.updateWorldMatrix(true, false); mw = mnt.matrixWorld; }
        A0.aeroSetCraft(THREE, mw, { lateral: 'x', along: 'z', up: 'y', aft: true });
        CRAFT_KEY = craftKey();
      }
    } catch (e) {}
  }
}

// G1442: a preview's draw - the room keeps the orbit's centre (app.js placeEditor reads CAGE_UI.previewTick)
function previewDraw() {
  const U = window.CAGE_UI;
  if (U) U.previewTick = true;
  try { draw(); } finally { if (U) U.previewTick = false; }
}
// ---- WINDOWS-FREE: THE FREE QUAD'S CORNER HANDLES (the bench's own view) -------------------------------------
// The user (27 Oct): "Editor: drag the 4 corner handles + one rounding slider per corner, mirrored both flanks as
// today". Every row drawn as a quad shows its first window's four corners as handles on the starboard flank (the
// port window is the mirror, as every drawn window is), with the outline through them; a left press within 14 px
// of one takes that corner instead of the orbit, and the hand moves it IN THE SIDE VIEW - the mouse's ray meets the
// flank's own side plane (x of the handle) - writing the corner's two rows (P[<row>Q<k>Z / Y], cage units), a drag
// tick at a time (the slider drag's own deferral: DRAG_ON / DRAG_TICK, the settle build on the release). The game's
// editor (EXT) has no viewport of its own: there the corner rows are the hand.
const QUAD_ROWS = ['paxWin', 'win2', 'win3', 'win4', 'win5', 'win6'];   // (11 Nov: six rows)
function quadHandles(sheet, spec, FS) {
  disposeObj(quadObj); quadObj = null;
  if (EXT || !G.cageQuadWindow || !sheet) return;
  const rows = QUAD_ROWS.filter(pre => +P[pre + 'N'] > 0 && Math.round(+P[pre + 'Shape']) === 2);
  if (!rows.length) return;
  quadObj = new THREE.Group(); quadObj.name = 'edQuadHandles';
  if (window.SHOT_MODE && window.SHOT_MODE.on) quadObj.visible = false;
  // the skin's x under a side-view point: the outermost sheet vertex near it (a handle sits just proud of it)
  const skinX = (z, y) => { let b = 0; for (const p of sheet.V) if (p[0] > b && Math.abs(p[2] - z) < 0.06 && Math.abs(p[1] - y) < 0.06) b = p[0]; return b || +P.halfW || 0.5; };
  const refused = new Set(((spec && spec.windows) || []).filter(w => w.refused && w.shape === 'quad').map(w => w.row));
  for (const pre of rows) {
    const q = G.cageQuadWindow(P, pre, 0);
    const row = QUAD_ROWS.indexOf(pre) + 1, col = refused.has(row) ? 0xff5a4a : 0xffd24a;
    const pts = [];
    q.corners.forEach((c, k) => {
      const x = skinX(c[0], c[1]) + 0.012;
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.02 / FS, 12, 8),
        new THREE.MeshBasicMaterial({ userData: { progOwner: 'editor / window quad handles / corner balls' }, color: col, depthTest: false, transparent: true, opacity: 0.95 }));
      m.position.set(x, c[1], c[0]); m.renderOrder = 7;
      m.userData = { quadPre: pre, quadC: k + 1, quadX: x };
      quadObj.add(m); pts.push(x, c[1], c[0]);
    });
    pts.push(pts[0], pts[1], pts[2]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts), 3));
    const l = new THREE.Line(g, new THREE.LineBasicMaterial({ userData: { progOwner: 'editor / window quad handles / outline' }, color: col, depthTest: false, transparent: true, opacity: 0.7 }));
    l.renderOrder = 6; quadObj.add(l);
  }
  quadObj.scale.setScalar(FS);
  scene.add(quadObj);
}
function quadPick(e) {
  if (!quadObj || !camera) return null;
  const r = cv.getBoundingClientRect(), v = new THREE.Vector3();
  let best = null, bd = 14;
  quadObj.updateMatrixWorld(true);
  for (const m of quadObj.children) {
    if (!m.userData || !m.userData.quadPre) continue;
    m.getWorldPosition(v); v.project(camera);
    const sx = r.left + (v.x + 1) / 2 * r.width, sy = r.top + (1 - v.y) / 2 * r.height;
    const d = Math.hypot(sx - e.clientX, sy - e.clientY);
    if (v.z < 1 && d < bd) { bd = d; best = m; }
  }
  return best;
}
let QUAD_RAF = 0;
function quadMove(e) {
  const m = quadDrag, u = m.userData, FS = (G.CAGE_UNIT || 1) * (P.planeScale || 1);
  const r = cv.getBoundingClientRect();
  const ndc = new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  const rc = new THREE.Raycaster(); rc.setFromCamera(ndc, camera);
  const o = rc.ray.origin, d = rc.ray.direction, X = u.quadX * FS;
  if (Math.abs(d.x) < 1e-6) return;
  const t = (X - o.x) / d.x;
  if (!(t > 0)) return;
  const z = (o.z + d.z * t) / FS, y = (o.y + d.y * t) / FS;
  P[u.quadPre + 'Q' + u.quadC + 'Z'] = +Math.max(-6, Math.min(3.5, z)).toFixed(4);
  P[u.quadPre + 'Q' + u.quadC + 'Y'] = +Math.max(-1, Math.min(1.2, y)).toFixed(4);
  m.position.set(u.quadX, y, z);
  if (QUAD_RAF) return;
  QUAD_RAF = requestAnimationFrame(() => {
    QUAD_RAF = 0;
    DRAG_TICK = true;
    try { build(); } finally { DRAG_TICK = false; }
    if (DRAG_LATE) dragSettleSoon();
    syncSliders();
    draw();
  });
}

function draw() {
  // EXT: the game's loop renders the shared scene; ping the mount so the
  // sit transform follows every rebuild (pitch/gy move with the gear)
  if (!renderer) {
    if (window.CAGE_ON_BUILD) { const t0 = geNow(); try { window.CAGE_ON_BUILD(); } finally { if (GE.on) GE.onBuild += geNow() - t0; } }
    return;
  }
  const r = cv.parentElement.getBoundingClientRect();
  const dp = devicePixelRatio || 1;
  renderer.setSize(r.width * dp, r.height * dp, false);
  cv.style.width = r.width + 'px'; cv.style.height = r.height + 'px';
  camera.aspect = r.width / r.height;
  camera.updateProjectionMatrix();
  const R = fitR / ZOOM;
  const C = centreOv || centre;
  camera.position.set(
    C.x + R * Math.sin(yaw) * Math.cos(pitch),
    C.y + R * Math.sin(pitch),
    C.z + R * Math.cos(yaw) * Math.cos(pitch));
  camera.lookAt(C);
  renderer.render(scene, camera);
}

// ---- ghost reference ------------------------------------------------------
let REF = null, REF_STEP = -1;
function loadRef() {
  if (!$('refOn')) return;               // page has no ghost-ref controls
  const sel = $('step') ? $('step').value : 'crease';
  const step = sel === 'crease' ? 1 : +sel;
  disposeObj(refObj); refObj = null;
  if (!$('refOn').checked) { draw(); return; }
  const attach = () => {
    disposeObj(refObj);
    refObj = edgeLines(REF, 0xff7850, 0.1 + 0.45 * +$('refA').value);
    scene.add(refObj);
    draw();
  };
  if (REF_STEP === step && REF) { attach(); return; }
  fetch('_cage_ref_' + step + '.obj')
    .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
    .then(txt => {
      const V = [], F = [];
      for (const line of txt.split('\n')) {
        if (line.startsWith('v ')) {
          const p = line.trim().split(/\s+/);
          V.push([+p[1], +p[2], +p[3]]);
        } else if (line.startsWith('f ')) {
          F.push({ v: line.trim().split(/\s+/).slice(1)
            .map(t => parseInt(t.split('/')[0], 10) - 1) });
        }
      }
      REF = { V, F }; REF_STEP = step;
      attach();
    })
    .catch(e => { $('stat').textContent = 'ref failed: ' + e.message; });
}

// ---- ui -------------------------------------------------------------------
const ui = $('cgUi') || $('ui');
// G28: panel chrome, injected AFTER the page's stylesheet so it wins —
// a wider label column (ellipsis keeps rows one-line; every label also
// carries its full text as a tooltip), and VISIBLE NESTING: top-level
// groups keep their box, nested groups trade the box for an indent and
// a guide line, so the level is readable at a glance.
{
  const st = document.createElement('style');
  st.textContent = `
    #ui .r span.k{width:118px}
    #ui details details{border:none;border-left:2px solid #2a3140;
      border-radius:0;padding:1px 0 1px 9px;margin:6px 0 6px 2px}
    #ui details[open]>summary{color:#aab6c2}
  `;
  document.head.appendChild(st);
}
// A REAL RESIZE HANDLE (user, asked twice — the aside's CSS corner
// resize was invisible and awkward): a full-height grip on the panel's
// left edge, width persisted across sessions and pages.
{
  ui.style.resize = 'none';
  try {
    const w = parseInt(localStorage.getItem('cagePanelW') || '', 10);
    if (w >= 240 && w <= innerWidth * 0.7) ui.style.width = w + 'px';
  } catch (e) {}
  const grip = document.createElement('div');
  grip.style.cssText = 'flex:none;width:7px;cursor:col-resize;' +
    'background:linear-gradient(90deg,transparent 2px,#242a33 2px,' +
    '#242a33 5px,transparent 5px)';
  if (ui.parentElement) ui.parentElement.insertBefore(grip, ui);
  let gd = null;
  grip.addEventListener('mousedown', e => {
    gd = [e.clientX, ui.getBoundingClientRect().width];
    e.preventDefault();
  });
  addEventListener('mousemove', e => {
    if (!gd) return;
    ui.style.width = Math.max(240, Math.min(innerWidth * 0.7,
      gd[1] + (gd[0] - e.clientX))) + 'px';
    draw();
  });
  addEventListener('mouseup', () => {
    if (!gd) return;
    gd = null;
    try { localStorage.setItem('cagePanelW',
      String(Math.round(ui.getBoundingClientRect().width))); }
    catch (e) {}
  });
}
// THE ROW GRAMMAR (P1, 2026-08-26): the widget is a PROPERTY OF THE
// PARAMETER, inferred here from the declared range — pages declare
// [key, label, lo, hi, step, names?, opts?] and never pick a widget:
//   0..1 step 1, or a two-name list      -> checkbox
//   a names list of 3+                   -> dropdown
//   integer step spanning <= 8 stops     -> stepper (− n +)
//   everything else                      -> slider + TYPED value field,
//                                           double-click label = reset to
//                                           the loaded design's value
// The interactive element keeps id `p_<key>` and stays a DIRECT child of
// the .r row — the cowl layer's lock/hide pass styles rows through exactly
// that contract (el.disabled + el.parentElement), and it must keep working.
// opts, all optional:
//   when:     P => bool — the row exists only when true (rec §2; re-run
//             after every build, so a discriminator reveals its rows live)
//   level:    'expert' — hidden unless the expert switch is on
//   dim:      'len' — value is cage units; show ≈ metres after planeScale
//   copyFrom: 'frontKey' — renders an "= front" button: the FOREVER-SPLIT
//             one-shot gesture made visible (the ruling itself unchanged —
//             the halves stay independent after the copy)
//   link:     {sentinel, from, test?} — live "follows" checkbox: checked
//             writes the sentinel (the layer keeps resolving it live),
//             unchecked writes the currently-effective value back
//   follow:   'cab.topY' (T2.1, THE FRAMES) — a "follows" checkbox like
//             link, but the sentinel is null and the widget STAYS VISIBLE,
//             disabled, at the value the generator derived (read off
//             CAGE_UI.frames after every build); unticking writes that
//             value as the row's own; double-click on the label = follow
const ROWMETA = [];
const GROUPMETA = [];
const EXPERT = { on: false };
try { EXPERT.on = localStorage.getItem('cageExpert') === '1'; } catch (e) {}
const fmtV = v => (+v).toFixed(3);
// THE FRAMES' RESOLVED VALUES (T2.1): cageSpec publishes S.frames = { def,
// val, d, own } per frame; the build copies it onto CAGE_UI.frames, and a
// follow row reads its number from there
const frameVal = path => {
  // FITTINGS-MANUAL: a layer that derives the value itself (the access layer's auto site) hands a function
  if (typeof path === 'function') { try { const v = path(); return v != null && isFinite(+v) ? +v : null; } catch (e) { return null; } }
  const F = window.CAGE_UI && window.CAGE_UI.frames;
  if (!F || !path) return null;
  const [fk, q] = path.split('.');
  return F[fk] && F[fk].val ? F[fk].val[q] : null;
};
// EDITOR-WINS 1b (the user 6 Dec): A TYPED VALUE OUTSIDE THE SLIDER'S RANGE IS ACCEPTED - the row turns amber, "outside the
// tested range", and the bench check lists it (CAGE_UI.outOfRange, bench.js benchRangeHtml). HARD LIMITS only where a value is
// impossible (the user: "negative mass, zero span"): a row whose range starts at 0 never goes below 0, one that starts above
// 0 (a span, a chord, a mass) stays above 0 (its step); the far ends are capped ten ranges out (a typo's 1e6 would build for
// minutes). Inside those, the typed value stands.
function hardClamp(meta, v) {
  const lo = +meta.lo, hi = +meta.hi, span = Math.max(1e-9, hi - lo), st = +meta.st || span / 1000;
  const a = lo > 0 ? Math.min(lo, st) : lo === 0 ? 0 : lo - 10 * span;
  return Math.max(a, Math.min(hi + 10 * span, v));
}
function markRange(meta, v) {
  if (!meta || !meta.row) return;
  // a LINKED row's sentinel (a window corner's -1 = the row's radius) is a state, never a value past the end
  const L = meta.opts && meta.opts.link;
  if (L && v != null) { const t = L.test || (x => x === L.sentinel); try { if (t(v)) v = null; } catch (e) {} }
  const out = v != null && Number.isFinite(+v) && (+v < +meta.lo - 1e-9 || +v > +meta.hi + 1e-9);
  if (!!meta.out === out) return;
  meta.out = out;
  meta.row.classList.toggle('outRange', out);
  const t = out ? 'outside the tested range (' + meta.lo + ' – ' + meta.hi + ')' : '';
  if (meta.vf) meta.vf.title = t;
  meta.row.dataset.out = t;
}
// ENGUNITS E1: THE ROWS' SCOPE. With an engine unit selected that has its own look (_cage_parts.js unitOwns), the look's
// rows - the cowl part's, the very same widgets - read and write THAT unit's values ('eu2_<row>'), and the rules that
// ask P (when, note, follow) are answered for it. UNIT 0 is Engine 1: every read and write is P's own, as before.
let UNIT = 0, UNIT_LOOK = null;
const unitScope = () => UNIT > 0 && !!window.CAGE_PARTS && window.CAGE_PARTS.unitOwns(P, UNIT);
// (ENGUNITS E2: in a free list the placement rows are the selected engine's own, Engine 1's included)
const unitFree = () => !!window.CAGE_PARTS && window.CAGE_PARTS.unitsFree(P);
const unitPlaced = k => (UNIT > 0 || unitFree()) && !!window.CAGE_PARTS && window.CAGE_PARTS.UNIT_PLACE_SET.has(k);
// (PROPELLER n: with its own propeller, the propeller's rows are that engine's too - _cage_parts.js propOwns)
let PROP_LOOK = null;
const propScope = k => UNIT > 0 && !!window.CAGE_PARTS && window.CAGE_PARTS.propOwns(P, UNIT) && (PROP_LOOK = PROP_LOOK || new Set(window.CAGE_PARTS.propLook())).has(k);
const rowKey = k => (unitPlaced(k) ? window.CAGE_PARTS.unitKey(window.CAGE_PARTS.leadOf(P, UNIT), k) : unitScope() && (UNIT_LOOK = UNIT_LOOK || new Set(window.CAGE_PARTS.unitLook())).has(k) ? window.CAGE_PARTS.unitKey(UNIT, k) : propScope(k) ? window.CAGE_PARTS.unitKey(UNIT, k) : k);
const rowVal = k => { const r = rowKey(k); return P[r !== k && P[r] === undefined ? k : r]; };
const rowP = () => (UNIT > 0 || unitFree() ? window.CAGE_PARTS.unitRowsP(P, UNIT) : P);
const mkRow = (parent, k, label, lo, hi, st, val, oninput, names, opts) => {
  opts = opts || {};
  const d = document.createElement('div'); d.className = 'r';
  const meta = { k, lo, hi, st, names, opts, row: d, label };   // (WS-047: the label says a half-width, read by the readout)
  ROWMETA.push(meta);
  const kSpan = document.createElement('span');
  kSpan.className = 'k'; kSpan.textContent = label;
  kSpan.title = label;               // ellipsized labels stay readable
  d.appendChild(kSpan);
  parent.appendChild(d);
  const rel = k === 'planeScale';
  // G3570: `absent` - the value a row shows while its key is absent from P (a row the defaults table does not
  // carry, so a build that never moved it saves no key: the cabin floor height)
  // (WS-006: `absent` may be a function of P - the value the build draws while the key is absent, read live: the round
  // body front's bottom roundness is the shell's own until it is set, and read NaN)
  if (val == null && opts.absent != null) val = absentOf(opts);
  // ENGINE ROWS (the user, 21 Dec: "gearbox should be under engine and variable pitch under the propeller items"):
  // `shown(P, val)` - what the row shows while its key holds no choice of its own (a catalogue engine's own gearbox
  // ratio, the engine's governor on a propeller); null = the key's value, as every other row
  if (typeof opts.shown === 'function') { try { const s = opts.shown(P, val); if (s != null) val = s; } catch (e) {} }
  if (opts.follow && val == null) {
    const fv = frameVal(opts.follow);
    val = fv != null ? fv : lo;
  }
  const isTwoNames = !!names && names.length === 2;
  const isCheck = isTwoNames ||
    (!names && lo === 0 && hi === 1 && st === 1);
  const isStep = !names && !isCheck && Number.isInteger(lo) &&
    Number.isInteger(hi) && Number.isInteger(st) && st >= 1 &&
    (hi - lo) / st <= 8;
  let widget = null;                     // the p_<k> element
  if (names && !isTwoNames) {            // ---- dropdown ----
    meta.kind = 'select';
    const sel = document.createElement('select');
    sel.id = 'p_' + k; sel.style.flex = '1';
    // optLabels (G187): what the option SAYS, when that is more than the
    // name — an array or a function returning one, read at build time so a
    // page can join in facts from files bundled after its own. `names` stays
    // the key list and the value stays its index.
    const shown = typeof opts.optLabels === 'function' ? opts.optLabels()
                : opts.optLabels;
    // optOrder (2026-09-06): the ORDER the options are shown in — a function
    // returning the indices in display order. The value is still the index
    // into `names`, so a saved number never changes meaning; only the list
    // reads differently (the engine row reads by power).
    let order = names.map((n, i) => i);
    if (typeof opts.optOrder === 'function') {
      // (G3575: a SUBSET shows only those - the third wheel's steering row hides 'fixed'; every index still means its name)
      try { const o = opts.optOrder(); if (Array.isArray(o) && o.length >= 1 && o.length <= names.length && o.every(i => Number.isInteger(i) && i >= 0 && i < names.length)) order = o; }
      catch (e) {}
    }
    // WS-060 (the user's register: "selecting a passenger seat type yields the N+1 type"): a select whose range starts
    // BELOW 0 (the passengers' seat type: -1 'as the pilots'', then the presets 0..14) holds lo + the name's index - the
    // option's value was the index alone, so every choice wrote the next preset. Every other select starts at 0: unchanged
    const off = Number.isInteger(lo) && lo < 0 ? lo : 0;
    sel.innerHTML = order.map(i =>
      `<option value="${i + off}"${+val === i + off ? ' selected' : ''}>` +
      `${(shown && shown[i]) || names[i]}</option>`)
      .join('');
    d.appendChild(sel);
    sel.onchange = e => oninput(+e.target.value);
    widget = meta.el = sel;
  } else if (isCheck) {                  // ---- checkbox ----
    meta.kind = 'check';
    const cb = document.createElement('input');
    cb.type = 'checkbox'; cb.id = 'p_' + k; cb.style.flex = 'none';
    cb.checked = +val >= 1;
    d.appendChild(cb);
    let vs = null;
    if (isTwoNames) {                    // show the active state's name
      vs = document.createElement('span');
      vs.className = 'v'; vs.id = 'v_' + k;
      vs.style.cssText = 'width:auto;flex:1;text-align:left';
      vs.textContent = names[cb.checked ? 1 : 0];
      d.appendChild(vs);
    }
    cb.onchange = () => {
      if (vs) vs.textContent = names[cb.checked ? 1 : 0];
      oninput(cb.checked ? 1 : 0);
    };
    widget = meta.el = cb; meta.vs = vs;
  } else if (isStep) {                   // ---- stepper ----
    meta.kind = 'step';
    const bm = document.createElement('button'); bm.textContent = '−';
    const inp = document.createElement('input');
    inp.id = 'p_' + k; inp.className = 'v';
    inp.type = 'text'; inp.inputMode = 'numeric';
    inp.style.cssText = 'background:#1a1f27;border:1px solid #242a33;' +
      'border-radius:4px;color:#5db3ff;padding:1px 3px;font:inherit;' +
      'text-align:right';
    inp.value = String(+val);
    const bp = document.createElement('button'); bp.textContent = '+';
    d.appendChild(bm); d.appendChild(inp); d.appendChild(bp);
    const put = v => {
      v = Math.max(lo, Math.min(hi, v));
      inp.value = String(v);
      oninput(v);
    };
    bm.onclick = () => { if (!inp.disabled) put(+inp.value - st); };
    bp.onclick = () => { if (!inp.disabled) put(+inp.value + st); };
    inp.onchange = () => {
      const v = parseFloat(inp.value);
      if (Number.isFinite(v)) put(lo + Math.round((v - lo) / st) * st);
      else inp.value = String(rowVal(k) != null ? rowVal(k) : val);
    };
    widget = meta.el = inp;
  } else {                               // ---- slider + typed value ----
    meta.kind = 'slider';
    const rng = document.createElement('input');
    rng.type = 'range'; rng.id = 'p_' + k;
    rng.min = lo; rng.max = hi; rng.step = st;
    rng.value = rel ? relSize() : val;
    const vf = document.createElement('input');
    vf.id = 'v_' + k; vf.className = 'v';
    vf.type = 'text'; vf.inputMode = 'decimal';
    vf.style.cssText = 'background:none;border:none;color:#5db3ff;' +
      'padding:0;font:inherit;text-align:right';
    vf.value = fmtV(rel ? relSize() : +val);
    d.appendChild(rng); d.appendChild(vf);
    // ≈ metres: 'len' = cage units (× CAGE_UNIT × planeScale), 'm' = the
    // value already is metres (game-side wing spans)
    if (opts.dim === 'len' || opts.dim === 'm') {
      const mu = document.createElement('span');
      mu.style.cssText = 'flex:none;color:#4a525c;font-size:10px;' +
        'width:' + (G.CAGE_HALF_ROW && G.CAGE_HALF_ROW.test(label || '') ? 78 : 52) + 'px;overflow:hidden;text-align:right';   // (WS-047: "≈ 0.52 m wide")
      d.appendChild(mu);
      meta.mu = mu;
    }
    rng.oninput = e => {
      vf.value = fmtV(+e.target.value);
      markRange(meta, null);             // (EDITOR-WINS 1b: a drag is inside the range)
      // G1303: a tick under a held pointer is a DRAG tick - the detail layers wait for the pause (dragBuild)
      DRAG_TICK = DRAG_ON === rng;
      GE.key = k; geBegin();
      const how = DRAG_TICK ? 'drag' : 'input';
      const bOn = DRAG_TICK && budgetMs() > 0, tB = bOn ? geNow() : 0;
      try { oninput(rel ? (sizeRef || 1) * +e.target.value : +e.target.value); }
      finally { if (bOn && GE.nb > 0) budgetNote(k, geNow() - tB, GE.path, BUDGET.lite);   // PERF-SLIDERS: a built tick, timed for its row
        BUDGET.lite = false;
        DRAG_TICK = false; geEnd(how, k); }
      // (PERF-SLIDERS: with a drag budget the settle is the release's - no pause build under a resting hand)
      // (DRAGPAUSE: no pause build under a held hand either - the release builds; ?dragpause=1 = the pause as before)
      if (DRAG_LATE && !(DRAG_ON && (bOn || !pauseUnderHand()))) dragSettleSoon();
    };
    // (PERF-SLIDERS: under a drag budget the press does not measure the stand - 250-414 ms on the user's S20 FE at the
    // first press after a build, whatever the row; the first deform tick measures it itself, as G1443 says it can -
    // and the budget is taken from the frames just drawn, ?dragbudget=auto)
    rng.addEventListener('pointerdown', () => { releaseFlush(); sliceFlushHeld(); DRAG_ON = rng; if (budgetMs() > 0) budgetAuto(); else if (standWanted(rng)) standSoon(); });
    rng.addEventListener('change', () => { if (DRAG_ON === rng) DRAG_ON = null; dragSettleLater('release', k); });
    // EDITOR-WINS 1b (the user 6 Dec: "precise controls"): SHIFT = A TENTH OF THE SPEED. A MOUSE drag of the slider is the
    // row's own: the value moves by the pointer's travel (the track's width = the range), x0.1 while Shift is held -
    // pressed or let go mid-drag - snapped to the row's step, through the same input ticks and the same release (change) as
    // the native drag. A press on the track away from the thumb jumps there first, as the native slider does. Touch keeps
    // the native path (phone.js draws its own knob over it).
    rng.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'mouse' || e.button !== 0 || rng.disabled) return;
      e.preventDefault();
      const r = rng.getBoundingClientRect(), TH = 14, w = Math.max(20, r.width - TH);
      const span = (+rng.max) - (+rng.min), mn = +rng.min, mx = +rng.max, sp = +rng.step || span / 1000;
      let val = +rng.value, lastX = e.clientX;
      const push = x => { const s = Math.max(mn, Math.min(mx, mn + Math.round((x - mn) / sp) * sp));
        if (+rng.value !== s) { rng.value = s; rng.dispatchEvent(new Event('input', { bubbles: true })); } };
      const thumbX = r.left + TH / 2 + (val - mn) / (span || 1) * w;
      if (!e.shiftKey && Math.abs(e.clientX - thumbX) > TH) { val = mn + (e.clientX - r.left - TH / 2) / w * span; val = Math.max(mn, Math.min(mx, val)); push(val); }
      try { rng.setPointerCapture(e.pointerId); } catch (er) {}
      try { rng.focus({ preventScroll: true }); } catch (er) {}   // (the arrow keys step it next)
      // WS-554 E (the user, 23 Dec: "the PC interface needs a precision mode like the lab, holding maj for example when
      // dragging sliders"): THE CUE - the knob amber while Shift holds it fine (the phone's R9 colour), Shift pressed or let
      // go with the mouse still as well as moving; the value integrates the travel, so the switch never jumps it
      const rowEl = rng.closest('.r'), cue = on => { if (rowEl) rowEl.classList.toggle('edFine', !!on); };
      const key = ev => { if (ev.key === 'Shift') cue(ev.type === 'keydown'); };
      cue(e.shiftKey); window.addEventListener('keydown', key, true); window.addEventListener('keyup', key, true);
      const mv = ev => { val += (ev.clientX - lastX) / w * span * (ev.shiftKey ? 0.1 : 1); lastX = ev.clientX;
        cue(ev.shiftKey); val = Math.max(mn, Math.min(mx, val)); push(val); };
      const up = () => { rng.removeEventListener('pointermove', mv); rng.removeEventListener('pointerup', up);
        rng.removeEventListener('lostpointercapture', up); window.removeEventListener('keydown', key, true); window.removeEventListener('keyup', key, true);
        cue(false); rng.dispatchEvent(new Event('change', { bubbles: true })); };
      rng.addEventListener('pointermove', mv); rng.addEventListener('pointerup', up); rng.addEventListener('lostpointercapture', up);
    });
    rng.addEventListener('mousedown', e => { if (e.button === 0) e.preventDefault(); });   // (the native drag never starts beside ours)
    vf.addEventListener('focus', () => { try { vf.select(); } catch (e) {} });   // (EDITOR-WINS 1b: a click on the value types a new one)
    // EDITOR-WINS 1b: THE ARROW KEYS in the typed value: one step (the slider itself steps natively when it has the focus)
    vf.addEventListener('keydown', e => {
      if ((e.key !== 'ArrowUp' && e.key !== 'ArrowDown') || rng.disabled) return;
      e.preventDefault();
      const cur = parseFloat(vf.value), base = Number.isFinite(cur) ? cur : +rng.value;
      vf.value = fmtV(base + (e.key === 'ArrowUp' ? 1 : -1) * st);
      vf.onchange();
    });
    vf.onchange = () => {                // EDITOR-WINS 1b: a typed value OUTSIDE the range is accepted (amber), within the hard limits
      if (rng.disabled) { vf.value = fmtV(rng.value); return; }
      let v = parseFloat(String(vf.value).replace(',', '.'));
      if (!Number.isFinite(v)) { vf.value = fmtV(rng.value); return; }
      v = hardClamp(meta, v);
      rng.value = v; vf.value = fmtV(v);
      markRange(meta, rel ? null : v);
      // PHONE-EDIT-PERF (the brief: "typed values take the same path"): a typed value is a release - one tick, no
      // preview before it - and builds as G1451's release does (what the value moved, the rest kept; the whole build
      // when the sheet moved, as a drag's release)
      GE.key = k; geBegin(); RELEASE = true;
      try { oninput(rel ? (sizeRef || 1) * v : v); } finally { RELEASE = false; geEnd('typed', k); }
    };
    widget = meta.el = rng; meta.vf = vf;
  }
  // double-click the label: reset to the loaded design's value (preset /
  // import / reset re-anchor the baseline — rec §6's per-row reset)
  if (meta.kind === 'slider' || meta.kind === 'step') {
    kSpan.title = label + ' — double-click: reset to the loaded design';
    kSpan.style.cursor = 'default';
    kSpan.ondblclick = () => {
      if (opts.follow) { oninput(null); syncSliders(); return; }   // back to follow
      if (widget.disabled) return;
      const rk = rowKey(k), bv = BASELINE[rk] != null ? BASELINE[rk] : BASELINE[k] != null ? BASELINE[k] : DEFAULTS[k];   // (E1: the unit's own loaded value, else Engine 1's)
      if (bv == null) return;
      oninput(rel ? bv : bv);
      syncSliders();
    };
    if (opts.follow) kSpan.title = label + ' — double-click: follow the derived value again';
  }
  if (opts.follow) {                     // THE FRAMES' "follows" checkbox
    const fc = document.createElement('input');
    fc.type = 'checkbox'; fc.id = 'f_' + k; fc.style.flex = 'none';
    fc.title = opts.followTitle || 'follows — the frame takes the derived value; untick to set your own';
    d.insertBefore(fc, kSpan.nextSibling);
    d.classList.add('tog');              // G1322: the editor sits it in the label's column
    meta.followEl = fc;
    fc.onchange = () => {
      if (fc.checked) oninput(null);
      else {
        const fv = frameVal(opts.follow);
        oninput(fv != null ? Math.max(lo, Math.min(hi, fv)) : +widget.value);
      }
      syncSliders();
    };
  }
  if (opts.link) {                       // live "follows" checkbox
    const lc = document.createElement('input');
    lc.type = 'checkbox'; lc.id = 'l_' + k; lc.style.flex = 'none';
    lc.title = 'linked — follows ' + (opts.link.from || 'the front');
    d.insertBefore(lc, kSpan.nextSibling);
    d.classList.add('tog');
    meta.linkEl = lc;
    lc.onchange = () => {
      if (lc.checked) oninput(opts.link.sentinel);
      else oninput(rowVal(opts.link.from) != null ? rowVal(opts.link.from)
                                             : Math.max(lo, 0));
      syncSliders();
    };
  }
  if (opts.copyFrom) {                   // the one-shot "match front" gesture
    const b = document.createElement('button');
    b.textContent = '=';
    b.title = 'copy the front value now (' + opts.copyFrom +
      ') — the halves stay independent';
    b.style.flex = 'none';
    d.appendChild(b);
    b.onclick = () => {
      if (rowVal(opts.copyFrom) == null) return;
      oninput(rowVal(opts.copyFrom));
      syncSliders();
    };
  }
  // STYLING AND SELECTION HOOKS (G77). The game's editor re-parents these
  // rows into its own two-column panel — one part at a time — so it needs to
  // find a row by its key and style it by its kind without knowing anything
  // about how the widget inside was built. Attributes only: no behaviour
  // hangs off either of them, and the bench pages ignore both.
  // note (T2.2): P => string|'' — a short line under the row, re-read after
  // every build (the drawn windows say how many of them were refused)
  if (opts.note) {
    const nt = document.createElement('span');
    nt.className = 'rn';
    nt.style.cssText = 'flex:none;width:100%;font-size:10px;color:#e0a23a;padding-left:6px;display:none';
    d.appendChild(nt);
    meta.noteEl = nt;
  }
  d.dataset.k = k;
  d.dataset.kind = meta.kind || '';
  d.classList.add('r-' + (meta.kind || 'x'));
};
// THE SIZE SLIDER READS ×1 FOR THE DESIGN YOU LOADED (user 2026-08-19:
// "the new plane scale should say 1"). `planeScale` stays the ONE stored
// size number — a config export carries it and nothing else — but the
// slider is shown RELATIVE to the size the current design was loaded at,
// so every preset opens at 1.000 and the slider means "bigger/smaller
// than this design". `sizeRef` re-anchors on every whole-set load
// (preset, saved config, JSON import, reset); dragging never moves it.
// Baking the factor into the length PARAMS instead was measured and
// rejected — see HANDOVER G19g.
let sizeRef = null;
const relSize = () => sizeRef ? (P.planeScale || 1) / sizeRef
                              : (P.planeScale || 1);
// BASELINE = the whole-set load the per-row double-click resets to; it
// re-anchors exactly where sizeRef does (preset, import, reset, boot)
let BASELINE = JSON.parse(JSON.stringify(DEFAULTS));
const anchorSize = () => {
  sizeRef = P.planeScale || 1;
  BASELINE = JSON.parse(JSON.stringify(P));
};

// LOADING A BUILD INTO THE EDITOR. This is the one operation that never
// existed (G63): `cageFromSpec` was reachable only from the paste-a-JSON
// prompt below, so a build loaded by the GAME rebuilt the game's aeroplane
// and left the editor showing the page template — and the next export
// overwrote the build with that template. Hoisted out of the bar's closure
// and published on window.CAGE_UI so the shelf, the game's own load path and
// the import all take the SAME route in.
//
// It starts from `cageFromSpec`, which starts from CAGE_PARAMS rather than
// from this page's defaults, so a build fully determines the aeroplane
// instead of inheriting the sliders it did not mention.
// A LOAD IS NOT A ROW CHANGE (2026-09-03). Two layers carry an "applies
// once" starter that fires when a value differs from the previous build's —
// the engine preset, and the cowl-for-architecture — and a load replaces P
// wholesale, so a file that named a different preset than the aeroplane you
// had open re-fired the starter and the preset overwrote the engine rows the
// file had saved. Every door that REPLACES P says so through `PAGE.load`
// before it builds; a layer's starter then records the loaded value instead
// of reacting to it. The design tiles (design_flow.js) deliberately do NOT go
// through here: a tile writing `engPreset` IS a row change and must fire.
const loaded = spec => { if (PAGE.load) try { PAGE.load(spec); } catch (e) {} };   // the file, when a file replaced P

// G680: `steps` - the load is done now and the build comes back as a generator (buildSteps: the sheet | the layers),
// for parked.js's capture a step a task (applySpecSteps); without it, as always, the build runs here
function applySpec(spec, what, steps) {
  // A LOAD REPLACES P (G1985, JOIN-PARITY). cageFromSpec answers every key the template and the page's defaults
  // declare; a row no table declares (a layer's own, read with its fallback when absent: the floats' bow and side,
  // the cowl's stub deck) was KEPT from the aeroplane open before - measured in the game, the twin floatplane opened
  // after the boot's stock design flew that design's float bows (fltBow 0.36, fltBowB 0.15, fltSide 0.22) and its
  // cowl stub. A build fully determines the aeroplane (G63): those rows go back to absent; the view keys stay.
  const F = G.cageFromSpec(spec), VK = G.CAGE_VIEW_KEYS || {};
  budgetForget();                        // PERF-SLIDERS: another aeroplane - its rows' previews are timed afresh
  for (const k of Object.keys(P)) if (!(k in F) && !(k in VK)) delete P[k];
  Object.assign(P, F);
  loaded(spec);
  // THE PAINT COMES WITH THE AEROPLANE (G105). Unconditional, INCLUDING when
  // the file has no `finish` at all: that is a build with no overrides, and
  // the aeroplane it describes is the factory one. Applying it only when
  // present is exactly how a load inherits the last aeroplane's colours.
  finishFromSpec(spec && spec.finish);
  // G334: THE REGISTRATION HAS ONE HOME AND TWO INPUTS — the finish panel's
  // (here) and the design flow's field. finishFromSpec has just cleared the
  // cache, so decReg() reads the spec the change came in on; the input
  // shows it, and the design flow is told to re-read its own
  if (regInputEl) try { regInputEl.value = decReg(); } catch (e) {}
  try { window.dispatchEvent(new CustomEvent('flydiy:specApplied')); } catch (e) {}
  // THE TANKS COME WITH THE AEROPLANE (G99). Same rule as the paint above,
  // and unconditional for the same reason: a file with no `energy` describes
  // the default tank, not "whatever the last aeroplane carried".
  if (window.CAGE_ENERGY && window.CAGE_ENERGY.fromSpec)
    try { window.CAGE_ENERGY.fromSpec(spec && spec.energy, undefined, spec ? (spec.water || null) : null); }   // (WATER TANKS: theirs too)
    catch (e) { console.error('energy from spec:', e); }
  // THE BELLY POD COMES WITH THE AEROPLANE (G2675): a spec with no pod has none
  if (window.CAGE_POD && window.CAGE_POD.fromSpec)
    try { window.CAGE_POD.fromSpec(spec); }
    catch (e) { console.error('pod from spec:', e); }
  // THE FIT COMES WITH THE AEROPLANE too (the panel arc, session 2)
  if (window.CAGE_PANEL && window.CAGE_PANEL.fromSpec)
    try { window.CAGE_PANEL.fromSpec(spec && spec.systems); }
    catch (e) { console.error('instruments from spec:', e); }
  // ...AND ITS FURNISHING (G2806): the seats' kind and the trim the build chose
  if (window.CAGE_FURNISH && window.CAGE_FURNISH.fromSpec)
    try { window.CAGE_FURNISH.fromSpec(spec && spec.outfit); }
    catch (e) { console.error('furnishing from spec:', e); }
  anchorSize();                            // the loaded design is now x1.000
  syncSliders();
  if (steps) return (function* () { yield* buildSteps(); if (what && $('stat')) $('stat').textContent = what; })();
  build();
  if (what && $('stat')) $('stat').textContent = what;
}

const LSKEY = 'cageCfg:' + location.pathname;
// A PARSE FAILURE MUST NOT BE A WIPE. `savedCfgs` returning {} on a corrupt
// key was fine for reading and fatal for writing: the next save wrote that
// empty map back over every config in it. `cfgsOrNull` tells the two apart.
const cfgsOrNull = () => {
  try { const o = JSON.parse(localStorage.getItem(LSKEY) || '{}');
        return (o && typeof o === 'object' && !Array.isArray(o)) ? o : null; }
  catch (e) { return null; }
};
const savedCfgs = () => cfgsOrNull() || {};
// THE BENCH BAR. The GAME has a shelf instead (garage.js): one store, one
// format, stock designs and your own aeroplanes in one list. Two save bars
// over one design is how the project ended up with three stores and two
// incompatible files both tagged `flydiy-build`, so in the game this block
// does not exist at all. The standalone bench pages keep it.
if (!window.CAGE_IN_GAME) {
  // 'wrap' so the buttons fold to a second line instead of overflowing
  // the pane (user bug: json/imp were clipped invisible)
  const d = document.createElement('div'); d.className = 'r wrap';
  d.innerHTML = `<span class="k">preset</span><select id="presetSel"
    style="flex:1"></select>
    <button id="saveCfg" title="save current sliders as a named config">save</button>
    <button id="logCfg" title="log non-default params to console + clipboard">log</button>
    <button id="expCfg" title="download config as JSON (also copied)">json</button>
    <button id="impCfg" title="paste a config JSON">imp</button>`;
  ui.appendChild(d);
  d.querySelector('select').onchange = e => applyPreset(e.target.value);
  d.querySelector('#saveCfg').onclick = () => {
    const name = prompt('config name');
    if (!name) return;
    const all = cfgsOrNull();
    if (!all) return void alert('The saved configs are unreadable — saving now '
      + 'would overwrite them all. Clear ' + LSKEY + ' by hand first.');
    all[name] = { P: { ...P } };
    localStorage.setItem(LSKEY, JSON.stringify(all));
    fillPresetSel();
  };
  // JSON export/import: THE GAME'S OWN BUILD FILE (garage.js `envelope`), whose
  // spec carries the fuselage in `spec.cage` — so what the bench writes is not a
  // bench format the garage would have to learn, it is a build. `v` is read off
  // the core spec IF the page has loaded it and is null otherwise, which is the
  // guarded form garage.js itself uses rather than a second copy of the number.
  //
  // The cage fragment is DEVIATIONS from the template (cageToSpec), so a file
  // means the same thing on every page: importing resolves through
  // cageFromSpec, which starts from the template rather than from whatever this
  // page's PAGE.defaults happen to be, and a build therefore fully determines
  // the aeroplane instead of inheriting the sliders it did not mention.
  const buildFile = () => JSON.stringify({
    what: 'flydiy-build',
    v: (typeof GEN_SPEC_V === 'number' ? GEN_SPEC_V : null),
    name: 'cage', spec: { cage: G.cageToSpec(P), finish: finishToSpec() },
  }, null, 1);
  // Accepts a build envelope, a bare spec, the legacy {P:{...}} config, or a
  // bare parameter object — a spec pasted out of a console is a good thing to
  // want to load, and the old files stay loadable.
  const readFile = txt => {
    const o = JSON.parse(txt);
    if (o && o.spec && typeof o.spec === 'object') return o.spec;
    if (o && o.cage !== undefined) return o;
    if (o && o.P && typeof o.P === 'object') return { cage: o.P };
    return { cage: o };
  };
  d.querySelector('#expCfg').onclick = () => {
    const txt = buildFile();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([txt],
      { type: 'application/json' }));
    a.download = 'cage_build.json';
    a.click();
    if (navigator.clipboard) navigator.clipboard.writeText(txt);
    $('stat').textContent = 'build downloaded + copied to clipboard';
  };
  d.querySelector('#impCfg').onclick = () => {
    const txt = prompt('paste a flyDiy build or cage config JSON');
    if (!txt) return;
    try { applySpec(readFile(txt), 'build imported'); }
    catch (e) { $('stat').textContent = 'import failed: ' + e.message; }
  };
  d.querySelector('#logCfg').onclick = () => {
    const txt = JSON.stringify(G.cageToSpec(P), null, 1);
    console.log('spec.cage (deviations from the template):', txt);
    if (navigator.clipboard) navigator.clipboard.writeText(txt);
    $('stat').textContent = 'spec.cage logged to console + clipboard';
  };
}
function fillPresetSel() {
  const sel = $('presetSel');
  if (!sel) return;
  const builtin = Object.keys(PAGE.presets || {});
  const saved = Object.keys(savedCfgs());
  sel.innerHTML = builtin.map(k => `<option>${k}</option>`).join('') +
    saved.map(k => `<option>* ${k}</option>`).join('');
}
fillPresetSel();
// ---- view panel (viewer state, never spec — user ruling) ------------------
// explode, transparency, cutaway and camera presets are MAIN options: how
// you look at the build, not what the build is. explodeD technically still
// lives in P until the game swap moves it out of the spec.
{
  const det = document.createElement('details');
  det.open = true; det.dataset.g = 'view';
  const sum = document.createElement('summary');
  sum.textContent = 'view';
  det.appendChild(sum);
  ui.appendChild(det);
  mkRow(det, 'explodeD', 'explode', 0, 1, 0.005, P.explodeD,
        v => { P.explodeD = v; build(); });
  const mkA = (label, key0) => {
    const dd = document.createElement('div'); dd.className = 'r';
    dd.innerHTML = `<span class="k">${label}</span>
      <input type="range" min="0.05" max="1" step="0.05"
        value="${VIEW[key0]}">
      <span class="v">${VIEW[key0].toFixed(2)}</span>`;
    det.appendChild(dd);
    dd.querySelector('input').oninput = e => {
      VIEW[key0] = +e.target.value;
      dd.querySelector('.v').textContent = (+e.target.value).toFixed(2);
      build();
    };
    return dd;
  };
  mkA('glass α', 'glassA');
  mkA('fuselage α', 'bodyA');
  mkA('int skin α', 'skinA');
  mkA('structure α', 'structA');
  const cowlRow = mkA('cowl α', 'cowlA');          // see the engine through the shell (G29)
  // GHOST COWL (WS-147, the user 1 Dec: "These views should not enable or disable auto, always manual and stay
  // there"): the engine's ghost (G113.4) was switched on BY SELECTING the engine in the livery view; it is the
  // builder's own toggle now, off by default, and nothing but this box turns it on or off. On: the cowl dial to
  // COWL_GHOST ("transparent, or almost"), unless the builder already sees further through it; off: the dial back to
  // what it was, unless the builder moved it meanwhile (then it is theirs). The dial's slider moves with it.
  {
    const dg = document.createElement('div'); dg.className = 'r';
    dg.title = 'See the engine through an almost transparent cowl - stays as set until you untick it';
    dg.innerHTML = `<span class="k">ghost cowl</span>
      <label style="flex:none"><input type="checkbox" id="cowlGhost"${VIEW.cowlGhost ? ' checked' : ''}></label>`;
    det.appendChild(dg);
    dg.querySelector('input').onchange = e => {
      VIEW.cowlGhost = e.target.checked ? 1 : 0;
      if (VIEW.cowlGhost) {
        if (VIEW.cowlA > COWL_GHOST) { VIEW.cowlGhostWas = VIEW.cowlA; VIEW.cowlA = COWL_GHOST; }
      } else {
        if (VIEW.cowlA === COWL_GHOST && VIEW.cowlGhostWas != null) VIEW.cowlA = VIEW.cowlGhostWas;
        VIEW.cowlGhostWas = null;
      }
      const ci = cowlRow.querySelector('input'), cv = cowlRow.querySelector('.v');
      if (ci) ci.value = VIEW.cowlA;
      if (cv) cv.textContent = (+VIEW.cowlA).toFixed(2);
      build();
    };
  }
  // SEE INSIDE — the five dials in one gesture, plus the click-through the
  // dials never had. It is a CHECKBOX and not a sixth slider on purpose: the
  // dials are for looking, this is for working on what is underneath.
  {
    const dx = document.createElement('div'); dx.className = 'r';
    dx.title = 'Fade the covering and click straight through it — ' +
               'the engine, the seats and the panel become reachable';
    dx.innerHTML = `<span class="k">see inside</span>
      <label style="flex:none"><input type="checkbox" id="xray"${VIEW.xray ? ' checked' : ''}></label>`;   // (WING-STRUCTURE: the panel is rebuilt with each build - the box shows the view's state, not unticked over a see-through aeroplane)
    det.appendChild(dx);
    dx.querySelector('input').onchange = e => {
      VIEW.xray = e.target.checked ? 1 : 0;
      viewOnly(build);   // (TANK-LOOP: a view, not a design: no bench pass, no commit)
    };
  }
  const d = document.createElement('div'); d.className = 'r';
  d.innerHTML = `<span class="k">cutaway</span>
    <label style="flex:none"><input type="checkbox" id="cutaway"></label>`;
  det.appendChild(d);
  d.querySelector('#cutaway').onchange = e => {
    // WING-STRUCTURE: the game's garage has no renderer here (it threw: 'setting clippingPlanes of null') - there the
    // build's own materials are clipped (wing_struct.js cut, REF_MOUNT.setBuildClip); and the cut side's wing shows
    // its inside
    if (renderer) renderer.clippingPlanes = e.target.checked
      ? [new THREE.Plane(new THREE.Vector3(1, 0, 0), 0)] : [];
    else if (window.CAGE_WINGSTRUCT) window.CAGE_WINGSTRUCT.cut(e.target.checked);
    if (window.CAGE_WINGSTRUCT) window.CAGE_WINGSTRUCT.sync();
    try { cabinCover(); } catch (e2) {}   // (QOL 5 / WS-040: the cut opens the cabin)
    draw();
  };
  const dl = document.createElement('div'); dl.className = 'r';
  dl.innerHTML = `<span class="k">canopy loops</span>
    <label style="flex:none"><input type="checkbox" id="canLoopsV"></label>`;
  det.appendChild(dl);
  dl.querySelector('#canLoopsV').onchange = e => {
    VIEW.loops = e.target.checked ? 1 : 0;
    syncSliders();   // G439: the section's own `show loops` row follows
    build();
  };
  // THE GAME'S ROOM LIGHTS THE BUILD (G36). The G35.2-4 arc tried to
  // reproduce the stand view's pipeline inside the bench renderer —
  // physical lights, understudies, PMREM, sRGB — and each pass only
  // half-converged (user: "still huge differences ... why wouldn't you
  // just use the previous environment as it is and put the mesh in
  // it?"). That is what happens now: in the game (EXT) the build lives
  // in the game's own garage scene and takes its renderer, room, moods
  // and #bEnv/#bMood buttons wholesale; the bench keeps its flat rig.
  //
  // ONE RECIPE FOR EVERY PART (G38, user: "get back to a super simple
  // material for all, just a color, and same settings for everything
  // else"). The G36 pass understudied only the Lambert families, which
  // left each layer's OWN roughness/metalness in play — the wing sat at
  // 0.55/0.05 while the understudied body sat at 0.85/0.00, and the
  // glossier surfaces drank more of the room's environment and read
  // washed (the user's eye was right). Now EVERY lit mesh material in
  // the build is understudied by the same matte Standard — colour,
  // sides and alpha are the part's own; roughness 0.85, metalness 0,
  // no maps, no emissive, for everything. Colour/alpha SYNC each pass,
  // because some layers mutate their material instances in place (the
  // wing's fuselage-alpha fade). Unlit markers and wire lines pass
  // through. Re-applied after every build; the gearSit grid keeps
  // yielding to the room's real floor.
  if (EXT) {
    const uniFor = new Map();
    const LIT = new Set(['MeshLambertMaterial', 'MeshPhongMaterial',
                         'MeshStandardMaterial', 'MeshPhysicalMaterial']);
    const uniOf = m => {
      let u = uniFor.get(m);
      if (!u) {
        u = new THREE.MeshStandardMaterial({ userData: { progOwner: 'editor / build mesh / matte understudy' },
          roughness: 0.85, metalness: 0.0,
          vertexColors: m.vertexColors });
        u.userData.cageUni = 1;        // never understudy an understudy
        u.userData.cageUniOf = m;      // G1301: whose understudy (a repaint hook reads through it)
        uniFor.set(m, u);
      }
      u.color.copy(m.color);
      u.side = m.side;
      u.transparent = m.transparent;
      u.opacity = m.opacity;
      u.depthWrite = m.depthWrite;
      return u;
    };
    const extPass = () => {
      scene.traverse(o => {
        if (o instanceof THREE.GridHelper) o.visible = false;
        if (!o.material) return;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        let touched = false;
        // AEROSKIN IS NOT UNDERSTUDIED (G67). This pass exists to give
        // every part one matte recipe while the loop was validated ugly, and
        // an AEROSKIN material is a MeshStandardMaterial, so without this it
        // would be replaced by flat grey the moment the editor opened in the
        // game — the whole chantier invisible, in the one place it matters.
        // It is skipped BY DESIGN, not as an exception: the uniform recipe
        // was declared at G38 as the baseline "until materials become a real
        // chantier (P9)", and this is that chantier.
        // A SKINNED MESH KEEPS ITS OWN MATERIAL (G204): the understudy has
        // no skinning and no map, so a rigged character under it would
        // collapse to its bind pose in flat grey — and the mesh IS the skin.
        const nm = mats.map(m => (LIT.has(m.type) && !m.userData.cageUni
          && !m.userData.aeroskin && !o.isSkinnedMesh)
          ? (touched = true, uniOf(m)) : m);
        if (touched)
          o.material = Array.isArray(o.material) ? nm : nm[0];
        // CONTACT SHADOW (G41, G42): the build CASTS onto the room —
        // now onto the centre lamps' spot maps, which actually cover
        // the stand — but does NOT self-receive: receiving put shadow
        // acne stripes on the thin double-sided fabric (the user's
        // "artifacts on the side of the aircraft"). Translucent parts
        // (canopy glass) cast nothing: an opaque pane shadow reads
        // wrong.
        if (o.isMesh) {
          const m0 = Array.isArray(o.material) ? o.material[0] : o.material;
          o.castShadow = !(m0 && m0.transparent);
          o.receiveShadow = false;
        }
      });
    };
    const prevPost = PAGE.post;
    PAGE.post = ctx => { if (prevPost) prevPost(ctx); extPass(); };
    EXT_PASS = extPass;                  // G1301: a repaint ends the way a build does
    extPass();

    // THE HANGAR SECTION (G40, rebuilt G41): lighting, then ONE
    // sub-group per hangar part — material from the library, tile size,
    // roughness and normal-influence multipliers — all through the
    // game's GARAGE_ENV handle. Boot happens on first garage entry, so
    // the room exists and the lists are live. Tile default = each set's
    // stated coverage (2 m; the floor slab 5 m); the sliders are the
    // manual override the user asked for.
    if (window.GARAGE_ENV) {
      const GE = window.GARAGE_ENV;
      const hd = document.createElement('details');
      hd.open = true; hd.dataset.g = 'hangar';
      const hs = document.createElement('summary');
      hs.textContent = 'hangar';
      hd.appendChild(hs);
      det.after(hd);
      const row = (host, html) => { const d = document.createElement('div');
        d.className = 'r'; d.innerHTML = html; host.appendChild(d); return d; };
      // DOUBLE-CLICK THE LABEL TO RESET. mkRow gives every parameter row this
      // for free off the DEFAULTS table; the rows in this section are not
      // parameter rows — they drive the ROOM, which has no P and no baseline —
      // so they reach the owning module for the resting value instead. `get`
      // returning null means the module is too old to publish one, and the
      // affordance simply is not offered rather than resetting to a guess.
      const resetOnLabel = (d, get, apply) => {
        const kSpan = d.querySelector('.k');
        if (!kSpan || typeof get !== 'function') return;
        if (get() == null) return;
        kSpan.title = kSpan.textContent + ' — double-click: reset';
        kSpan.style.cursor = 'default';
        kSpan.ondblclick = () => {
          const b = get();
          if (b == null) return;
          apply(b);
        };
      };
      // A MOOD IS A SKY NOW (G62), so the row says what it actually picks:
      // the HDRI standing outside the door, and the light rig measured off it.
      const mr = row(hd, `<span class="k">time of day</span><select></select>`);
      const msel = mr.querySelector('select');
      msel.dataset.mood = '1';                 // SKY chantier: app.js re-selects it when the clock moves the mood
      (GE.moods() || []).forEach((n, i) => {
        const o = document.createElement('option');
        o.value = i; o.textContent = String(n).toLowerCase();
        // 2026-09-20 (G436.12): OVERCAST is the lamp row the clock picks under nine tenths of
        // cloud (hangar.moodFor), not an hour a hand can set - the cover is the CLOUDS panel's.
        // Offered greyed rather than hidden: a menu that shrinks is a menu you cannot trust.
        if (/^OVERCAST$/i.test(String(n))) { o.disabled = true; o.textContent += ' — follows the clouds'; }
        msel.appendChild(o);
      });
      msel.selectedIndex = GE.mood() || 0;
      msel.onchange = () => GE.setMood(msel.selectedIndex);
      // THE SHELL (HANGARS S2/S3): what the building IS, before how big it
      // is. Shells still on the drawing board are offered greyed rather than
      // hidden — a menu that shrinks is a menu you cannot trust.
      if (GE.shells && GE.shells().length && GE.setShell) {
        const sr = row(hd, `<span class="k">shell</span><select></select>`);
        const ssel = sr.querySelector('select');
        for (const s of GE.shells()) {
          const o = document.createElement('option');
          o.value = s.key;
          o.textContent = s.name.toLowerCase() +
            (s.status !== 'live' ? ' — soon' : '');
          o.disabled = s.status !== 'live';
          ssel.appendChild(o);
        }
        ssel.value = GE.shell();
        ssel.onchange = () => {
          const got = GE.setShell(ssel.value);
          if (!got) ssel.value = GE.shell();
          refreshDims(); paintFit(); paintCaps();
        };
      }
      // THE SHED'S SIZE (G53). Three numbers rebuild the whole room, so the
      // sliders commit on RELEASE, not on every pixel of a drag — a rebuild
      // is a thousand lines of geometry and a fresh environment bake. The
      // envelope is the SHELL's now, so a shell change re-reads it.
      const dimRefreshers = [];
      function refreshDims() { dimRefreshers.forEach(f => f()); }
      if (GE.setDims && GE.dims()) {
        const dimRow = (key, label, mul, unit) => {
          const d = row(hd, `<span class="k">${label}</span>
            <input type="range" step="${mul > 1 ? 0.5 : 0.1}"><span class="v"></span>`);
          const inp = d.querySelector('input'), v = d.querySelector('.v');
          const show = n => { v.textContent = (+n).toFixed(1) + ' ' + unit; };
          const sync = () => {
            const L = GE.dimLimits(), d0 = GE.dims();
            if (!L || !d0) return;
            inp.min = L[key][0] * mul; inp.max = L[key][1] * mul;
            inp.value = d0[key] * mul; show(inp.value);
          };
          sync();
          dimRefreshers.push(sync);
          inp.oninput = () => show(inp.value);
          inp.onchange = () => {
            const got = GE.setDims({ [key]: +inp.value / mul });
            if (got) show(got[key] * mul);
          };
        };
        dimRow('HW', 'width', 2, 'm');       // the sliders speak in FULL sizes
        dimRow('HD', 'depth', 2, 'm');
        dimRow('EAVE', 'eaves', 1, 'm');
      }
      // THE FIT-OUT (HANGARS S2): a toggle per kit, in the lights strip's own
      // shape. Below it, the two lines the whole mechanism exists for: what
      // would NOT fit this shell — never silently — and the verbs the shed
      // has earned (derived from the kits, advisory, never enforced).
      let paintFit = () => {}, paintCaps = () => {};
      if (GE.kits && GE.kits().length && GE.setKit) {
        const kr = row(hd, `<span class="k">fit-out</span><span class="lt"></span>`);
        const khost = kr.querySelector('.lt');
        for (const k0 of GE.kits()) {
          const b = document.createElement('button');
          b.className = 'tg';
          b.textContent = k0.name.toLowerCase();
          const on = () => {
            const k = (GE.kits() || []).find(x => x.key === k0.key);
            return !!(k && k.on);
          };
          const paint = () => b.classList.toggle('off', !on());
          b.onclick = () => { GE.setKit(k0.key, !on()); paint();
                              paintFit(); paintCaps(); };
          paint();
          khost.appendChild(b);
        }
        const fr = row(hd, `<span class="k">won’t fit</span><span class="v"></span>`);
        const cr = row(hd, `<span class="k">can do</span><span class="v"></span>`);
        paintFit = () => {
          const r = GE.fitReport ? GE.fitReport() : null;
          const u = (r && r.unplaced) || [];
          fr.style.display = u.length ? '' : 'none';
          fr.querySelector('.v').textContent =
            u.map(x => x.key + ' (' + x.reason + ')').join(', ');
        };
        paintCaps = () => {
          // the advisory line (HANGARS S5): what the shed can do, and what
          // the build on the floor WANTS of it — flagged, never enforced
          const caps = (GE.caps && GE.caps()) || [];
          const wants = (GE.wants && GE.wants()) || [];
          let txt = caps.join(' · ');
          if (wants.length)
            txt += '  |  this build wants ' + wants.map(w =>
              caps.includes(w) ? w : w + ' (not on hand)').join(' · ');
          cr.querySelector('.v').textContent = txt;
        };
        paintFit(); paintCaps();
      }
      // THE LIGHT SWITCHES (G62.3, user: "I'll need turning off the hangar
      // lights from the garage, so I can run tests and see what light source
      // interacts correctly and not"). One toggle per source, plus the one
      // that is not a light: whether the AEROPLANE is in the room's own
      // reflection probe, which is where a saturated paint job leaks into
      // every surface in the shed.
      if (GE.lights && GE.lights().length) {
        const lr = row(hd, `<span class="k">lights</span><span class="lt"></span>`);
        const host = lr.querySelector('.lt');
        const mk = (key, label, get, set) => {
          const b = document.createElement('button');
          b.className = 'tg';
          b.textContent = label;
          const paint = () => b.classList.toggle('off', !get());
          b.__paint = paint;            // the ALL/NONE masters repaint the row
          b.onclick = () => { set(!get()); paint(); };
          paint();
          host.appendChild(b);
          return b;
        };
        // ALL / NONE FIRST (user: "we need to be able to add lights one by
        // one from nothingness (all look black)"). The point of the strip is
        // not to toggle a source, it is to ANSWER A QUESTION — which of these
        // is doing that? — and the only reliable way to ask it is to go to
        // black and add one back. Doing that seven clicks at a time is how a
        // source gets left on and a wrong answer gets believed.
        const master = (label, pick) => {
          const b = document.createElement('button');
          b.className = 'tg alt';
          b.textContent = label;
          b.onclick = () => { GE.setLights(pick); repaint(); };
          host.appendChild(b);
        };
        const paints = [];
        master('none', () => false);
        master('all', () => true);
        for (const L of GE.lights())
          paints.push(mk(L.key, L.key, () => GE.lightOn(L.key),
                         v => GE.setLight(L.key, v)));
        if (GE.setCraftInProbe)
          mk('probe', 'craft→probe', () => GE.craftInProbe(),
             v => GE.setCraftInProbe(v));
        function repaint() { paints.forEach(b => b.__paint && b.__paint()); }
      }
      // THE WORLD'S LIGHTS, in the same shape (this chantier). The world has
      // never had a panel, which is most of why its two independent uplights —
      // the hemisphere's ground half and the environment's ground cap — sat
      // there stacked on each other for so long: with no way to isolate
      // either, there was no way to notice there were two.
      if (GE.worldLights && GE.worldLights().length) {
        const wr = row(hd, `<span class="k">world lights</span><span class="lt"></span>`);
        const whost = wr.querySelector('.lt');
        const wPaints = [];
        const wmk = (key, label) => {
          const b = document.createElement('button');
          b.className = 'tg';
          b.textContent = label;
          b.__paint = () => b.classList.toggle('off', !GE.worldLightOn(key));
          b.onclick = () => { GE.setWorldLight(key, !GE.worldLightOn(key)); b.__paint(); };
          b.__paint(); whost.appendChild(b); wPaints.push(b); return b;
        };
        const wmaster = (label, pick) => {
          const b = document.createElement('button');
          b.className = 'tg alt'; b.textContent = label;
          b.onclick = () => { GE.setWorldLights(pick); wPaints.forEach(x => x.__paint()); };
          whost.appendChild(b);
        };
        wmaster('none', () => false);
        wmaster('all', () => true);
        for (const L of GE.worldLights()) wmk(L.key, L.key);
      }
      // THE GROUND BOUNCE. How much of the lit floor an aeroplane standing on
      // it can actually see — the term the reflection probe never had, and the
      // reason the belly of the wing used to glow. It is a judgement, not a
      // measurement, so it is a knob: 0 is a floor that returns nothing, 1 is
      // the unoccluded half-dome of concrete this room used to hand back.
      if (GE.groundBounce && GE.setGroundBounce) {
        const d = row(hd, `<span class="k">ground bounce</span>
          <input type="range" min="0" max="1" step="0.01">
          <span class="v"></span>`);
        const inp = d.querySelector('input'), v = d.querySelector('.v');
        const show = n => { v.textContent = (+n).toFixed(2); };
        inp.value = GE.groundBounce(); show(inp.value);
        inp.oninput = () => show(inp.value);          // the re-bake is not free
        inp.onchange = () => show(GE.setGroundBounce(+inp.value));
        // DOUBLE-CLICK THE LABEL TO RESET, the same affordance every _cage_ui
        // row has (mkRow, above). These hangar rows are hand-built and have no
        // DEFAULTS table behind them, so the resting value is read from the
        // module that owns it (user, 2026-08-31: "neutralize the controls").
        resetOnLabel(d, GE.groundBounceDefault, b => {
          inp.value = b; show(GE.setGroundBounce(b));
        });
      }
      // THE LAMP RIG (G64, user: "for the lamps, give me an intensity and
      // spread control please, as well as a light temperature control"). Here
      // rather than in a panel of its own, because the panel of its own was
      // the thing he asked to have removed. None of the three rebuilds
      // anything, so unlike the size sliders they commit live on drag.
      if (GE.lampRig && GE.lampRig()) {
        const R0 = GE.lampRig();
        const knob = (key, label, min, max, step, fmt, toUi, fromUi) => {
          const d = row(hd, `<span class="k">${label}</span>
            <input type="range" min="${min}" max="${max}" step="${step}">
            <span class="v"></span>`);
          const inp = d.querySelector('input'), v = d.querySelector('.v');
          const show = n => { v.textContent = fmt(+n); };
          inp.value = toUi(R0[key]); show(inp.value);
          inp.oninput = () => {
            show(inp.value);
            GE.setLampRig({ [key]: fromUi(+inp.value) });
          };
          // same reset affordance as every other row — see the note on the
          // ground-bounce row above
          resetOnLabel(d, () => {
            const D = GE.lampRigDefault && GE.lampRigDefault();
            return D ? D[key] : null;
          }, raw => {
            inp.value = toUi(raw); show(inp.value);
            GE.setLampRig({ [key]: raw });
          });
        };
        const I = v => v;
        knob('gain', 'lamp power', 0, 3, 0.05, n => '×' + n.toFixed(2), I, I);
        // the slider speaks in FULL cone degrees; three.js wants the half-angle
        knob('angle', 'lamp spread', 20, 140, 1, n => n.toFixed(0) + '°',
             r => Math.round(2 * r * 180 / Math.PI), d => d * Math.PI / 360);
        knob('kelvin', 'lamp colour', 1800, 6500, 50,
             n => n.toFixed(0) + ' K', I, I);
      }
      // HOW THE SKY IS MADE (G62.3): the GPU grade against the precomputed
      // pictures, switchable live. Only shows when the payload carries both.
      if (GE.skyModes && GE.skyModes().length > 1) {
        const sr = row(hd, `<span class="k">sky source</span><select></select>`);
        const ssel = sr.querySelector('select');
        for (const [k, n] of GE.skyModes()) {
          const o = document.createElement('option');
          o.value = k; o.textContent = n;
          ssel.appendChild(o);
        }
        ssel.value = GE.skyMode();
        ssel.onchange = () => GE.setSkyMode(ssel.value);
      }
      // REFLECTIONS (G52): where scene.environment is baked FROM. The room's
      // own cube pass is the default; the sky option PMREMs the HDRI that now
      // actually shows through the cut windows — whichever of the five the
      // time of day above has hung there. Absent when there is no sky.
      const srcs = GE.envSources ? GE.envSources() : [];
      if (srcs.length) {
        const er = row(hd, `<span class="k">reflections</span><select></select>`);
        const esel = er.querySelector('select');
        for (const [k, n] of srcs) {
          const o = document.createElement('option');
          o.value = k; o.textContent = n;
          esel.appendChild(o);
        }
        esel.value = GE.envSource();
        esel.onchange = () => GE.setEnvSource(esel.value);
      }
      // THE BAKED FLOOR SHADOW: the furniture's print on the slab.
      if (GE.groundShadow && GE.groundShadow() !== null) {
        const gr = row(hd, `<span class="k">floor shadow</span>
          <input type="range" min="0" max="1" step="0.05"><span class="v"></span>`);
        const gi = gr.querySelector('input'), gv = gr.querySelector('.v');
        gi.value = GE.groundShadow(); gv.textContent = (+gi.value).toFixed(2);
        gi.oninput = () => { const r = GE.groundShadow(+gi.value);
          gv.textContent = (+r).toFixed(2); };
      }
      // THE MOBILE KIT is the room's only clutter standing in the open floor,
      // and it follows the aeroplane — which is exactly what is in the way
      // when the question is about the shape.
      if (GE.setMobile) {
        const kr = row(hd, `<span class="k">mobile kit</span>
          <label style="flex:none"><input type="checkbox"></label>`);
        const kc = kr.querySelector('input');
        kc.checked = GE.mobileShown();
        kc.onchange = () => GE.setMobile(kc.checked);
      }
      const lib = GE.library();
      for (const part of GE.parts()) {
        const pd = document.createElement('details');
        const ps = document.createElement('summary');
        ps.textContent = part.name;
        pd.appendChild(ps);
        hd.appendChild(pd);
        const st = GE.part(part.key) || { set: 'baked', tile: 2, rough: 1, nrm: 1 };
        const sr = row(pd, `<span class="k">material</span><select></select>`);
        const sel2 = sr.querySelector('select');
        for (const L of lib) {
          const o = document.createElement('option');
          o.value = L.key; o.textContent = L.name;
          sel2.appendChild(o);
        }
        sel2.value = st.set;
        const mkSlide = (label, min, max, step, val, unit) => {
          const d = row(pd, `<span class="k">${label}</span>
            <input type="range" min="${min}" max="${max}" step="${step}">
            <span class="v"></span>`);
          const inp = d.querySelector('input'), v = d.querySelector('.v');
          inp.value = val;
          v.textContent = (+val).toFixed(unit === 'm' ? 1 : 2) +
            (unit === 'm' ? ' m' : '');
          return { inp, v, unit };
        };
        const tile = mkSlide('tile size', 0.5, 8, 0.1, st.tile, 'm');
        const rough = mkSlide('roughness ×', 0, 2, 0.05, st.rough, '');
        const nrm = mkSlide('normal ×', 0, 2, 0.05, st.nrm, '');
        const apply = () => {
          GE.setPart(part.key, { set: sel2.value, tile: +tile.inp.value,
            rough: +rough.inp.value, nrm: +nrm.inp.value });
          tile.v.textContent = (+tile.inp.value).toFixed(1) + ' m';
          rough.v.textContent = (+rough.inp.value).toFixed(2);
          nrm.v.textContent = (+nrm.inp.value).toFixed(2);
        };
        sel2.onchange = apply;
        tile.inp.oninput = apply;
        rough.inp.oninput = apply;
        nrm.inp.oninput = apply;
      }
    }
  }
  // the measuring box round the aeroplane (the pane below the view is
  // always on — the box is the display option)
  const db = document.createElement('div'); db.className = 'r';
  db.innerHTML = `<span class="k">dims box</span>
    <label style="flex:none"><input type="checkbox" id="dimsBox"></label>`;
  det.appendChild(db);
  db.querySelector('#dimsBox').onchange = build;
  dimsEl = document.createElement('div');
  dimsEl.id = 'dims';
  dimsEl.style.cssText = 'position:absolute;left:10px;bottom:10px;z-index:2;' +
    'background:rgba(18,21,26,.84);border:1px solid #242a33;border-radius:5px;' +
    'padding:7px 10px;color:#dfe6ee;pointer-events:none;' +
    'font:11px/1.55 ui-monospace,Menlo,Consolas,monospace';
  // EXT has no #view; the dims pane docks at the panel's foot instead
  ($('view') || ui).appendChild(dimsEl);
  // EXT: the game camera is the camera — the bench presets have nothing
  // to move, so the row stays off the panel
  const vb = document.createElement('div'); vb.className = 'r';
  vb.innerHTML = `<span class="k">camera</span>
    <button data-v="q">3/4</button><button data-v="s">side</button>
    <button data-v="f">front</button><button data-v="t">top</button>
    <button data-v="i">inside</button><button data-v="r">refit</button>`;
  if (!EXT) det.appendChild(vb);
  vb.querySelectorAll('button').forEach(b => b.onclick = () => {
    const v = b.dataset.v;
    if (v === 'i') {
      // eye roughly at the pilot seat, looking forward at the panel area
      yaw = Math.PI; pitch = 0.02;
      centreOv = new THREE.Vector3(0, 0.15, 3.0);
      ZOOM = fitR / 1.1;
    } else if (v === 'r') { centreOv = null; ZOOM = 1; }
    else {
      centreOv = null;
      if (v === 'q') { yaw = -0.85; pitch = 0.30; }
      if (v === 's') { yaw = Math.PI / 2; pitch = 0; }
      if (v === 'f') { yaw = 0; pitch = 0.02; }
      if (v === 't') { yaw = -0.85; pitch = 1.30; }
    }
    draw();
  });
}

// ---- parameter groups (one nesting level supported) -----------------------
// after [k,label,lo,hi,st] a row may carry a names ARRAY and/or an opts
// OBJECT, in either order; a (sub)group may carry 'open' and/or an opts
// object after its item list
const rowTail = it => {
  let names, opts;
  for (const x of it.slice(5)) {
    if (Array.isArray(x)) names = x;
    else if (x && typeof x === 'object') opts = x;
  }
  return { names, opts };
};
const groupTail = (el, def, from) => {
  let gopts = {};
  for (const x of def.slice(from)) {
    if (x === 'open') el.open = true;
    else if (x && typeof x === 'object') gopts = x;
  }
  GROUPMETA.push({ el, opts: gopts });
  return gopts;
};
const renderItems = (parent, items, path) => {
  for (const it of items) {
    if (Array.isArray(it[1])) {
      const sub = document.createElement('details');
      sub.dataset.g = path + '/' + it[0];
      const ss = document.createElement('summary');
      ss.textContent = it[0];
      sub.appendChild(ss);
      groupTail(sub, it, 2);
      parent.appendChild(sub);
      renderItems(sub, it[1], path + '/' + it[0]);
      continue;
    }
    const [k, label, lo, hi, st] = it;
    const { names, opts } = rowTail(it);
    // aft-pod rows get the one-shot "= front" button automatically — the
    // key table already exists in the generator (CAGE_AFT_SUB)
    let o2 = opts;
    if (G.CAGE_AFT_SUB && (!opts || !opts.copyFrom))
      for (const [ak, fk] of G.CAGE_AFT_SUB)
        if (ak === k) o2 = Object.assign({}, opts, { copyFrom: fk });
    // G439 (A5): A VIEW ROW - `opts.view` names a VIEW flag; the row reads and
    // writes that flag, never P, so it sits beside the settings it shows (the
    // canopy loops, the user: "hidden by default, with an option next to their
    // settings") and never lands in a save. The DISPLAY flyout's row of the
    // same flag follows it.
    if (opts && opts.view) {
      mkRow(parent, k, label, lo, hi, st, VIEW[opts.view] ? 1 : 0, v => {
        VIEW[opts.view] = +v >= 1 ? 1 : 0;
        document.querySelectorAll('#canLoopsV').forEach(c => { c.checked = !!VIEW.loops; });
        build();
      }, names, o2);
      continue;
    }
    // WS-009: a reference-section row carries the SET frame rows with it (cageRefRide: each keeps its deviation; a chine
    // under the keel rides the keel), and their sliders show where they went; every other row writes its key alone, as before
    const ride = G.cageRefRide && G.CAGE_REF_ROWS && G.CAGE_REF_ROWS.indexOf(k) >= 0;
    mkRow(parent, k, label, lo, hi, st, P[k], ride ? v => {
      const was = JSON.stringify(G.CAGE_FRAME_ORDER.map(fk => Object.values(G.CAGE_FRAME_KEYS[fk]).map(pk => P[pk])).concat(P.floorY));
      G.cageRefRide(P, k, v);
      if (JSON.stringify(G.CAGE_FRAME_ORDER.map(fk => Object.values(G.CAGE_FRAME_KEYS[fk]).map(pk => P[pk])).concat(P.floorY)) !== was) syncSliders();
      build();
    } : v => { if (unitPlaced(k) && !unitFree()) window.CAGE_PARTS.unitsMake(P); P[rowKey(k)] = v; build(); },
          names, o2);
  }
};
for (const gdef of GROUPS) {
  const gname = gdef[0], items = gdef[1];
  const det = document.createElement('details');
  det.dataset.g = gname;
  const sum = document.createElement('summary');
  sum.textContent = gname;
  det.appendChild(sum);
  if (gname === 'interior') det.open = true;
  groupTail(det, gdef, 2);
  ui.appendChild(det);
  renderItems(det, items, gname);
}
// ---- existence + expert pass (rec §2) -------------------------------------
// `when` rows/groups re-evaluate after every build, so a discriminator
// reveals its dependents live; expert-tagged content sits behind one
// global switch (persisted) instead of a "don't touch" folder.
function applyRowVis() {
  const FS = (G.CAGE_UNIT || 1) * (P.planeScale || 1);
  for (const g of GROUPMETA) {
    let vis = !(g.opts.level === 'expert' && !EXPERT.on);
    if (vis && g.opts.when) { try { vis = !!g.opts.when(P); } catch (e) {} }
    g.el.style.display = vis ? '' : 'none';
  }
  // RETRACT G2: ROWS THAT GO RED - a layer may publish window.CAGE_ROW_BAD() -> { rowKey: reason } (the retractable
  // gear's fit, _cage_gear.js), read once a refresh: a flagged row turns red with the reason as its tooltip, and back
  // the moment the next build says it fits. Nothing else about the row changes
  let BAD = null;
  if (typeof window.CAGE_ROW_BAD === 'function') { try { BAD = window.CAGE_ROW_BAD() || null; } catch (e) { BAD = null; } }
  // SEA-OFF (_cage_gear.js CAGE_LAB_ROWS): with the lab switch off, a lab row at its OFF value is not shown
  const LABR = window.CAGE_LAB_ROWS || null;
  let labOn = true;
  if (LABR && typeof window.CAGE_RETRACT_LAB === 'function') { try { labOn = !!window.CAGE_RETRACT_LAB(); } catch (e) {} }
  const PR = rowP();                     // (ENGUNITS E1: the selected unit's rows, P itself for Engine 1)
  for (const meta of ROWMETA) {
    const o = meta.opts;
    { const why = BAD && BAD[meta.k];
      if (why || meta.badOn) {
        meta.row.classList.toggle('rowBad', !!why);
        if (why) { if (!meta.badOn) meta.titleWas = meta.row.title || ''; meta.row.title = why; }
        else meta.row.title = meta.titleWas || '';
        meta.badOn = !!why;
      } }
    const labRow = LABR && !labOn && Object.prototype.hasOwnProperty.call(LABR, meta.k);
    if (labRow && (P[meta.k] == null || +P[meta.k] === LABR[meta.k])) meta.row.style.display = 'none';
    else if (o && (o.when || o.level)) {
      let vis = !(o.level === 'expert' && !EXPERT.on);
      if (vis && o.when) { try { vis = !!o.when(PR); } catch (e) {} }
      meta.row.style.display = vis ? '' : 'none';
    } else if (labRow) meta.row.style.display = '';
    if (meta.noteEl && o && o.note) {
      let t = ''; try { t = o.note(PR) || ''; } catch (e) {}
      meta.noteEl.textContent = t;
      meta.noteEl.style.display = t ? '' : 'none';
      meta.row.classList.toggle('noted', !!t);
    }
    // optHide (2026-09-05): a select whose OPTIONS follow a discriminator —
    // P => [hidden per option]. The value stays the index into the full
    // list, so a saved number never changes meaning; the engine row folds
    // the other layouts' catalogue away.
    if (meta.kind === 'select' && o && o.optHide && meta.el) {
      let hide = null;
      try { hide = o.optHide(PR); } catch (e) {}
      if (hide)
        Array.from(meta.el.options).forEach(op => {
          // by VALUE, not position: optOrder may have reordered the options
          const i = +op.value;
          op.hidden = !!hide[i]; op.disabled = !!hide[i];
        });
    }
    if (meta.mu) {
      // a follow row reads the value the generator derived (T2.1)
      const pv = rowVal(meta.k) == null && meta.opts.follow ? frameVal(meta.opts.follow) : rowVal(meta.k);
      // WS-047: CAGE2.cageLenReadout - a half-width row reads out the whole width, both sides ("≈ 0.52 m wide")
      meta.mu.textContent = G.cageLenReadout ? G.cageLenReadout(pv, meta.opts.dim, meta.label, FS)
        : pv == null ? '' : '≈ ' + (pv * (meta.opts.dim === 'm' ? 1 : FS)).toFixed(2) + ' m';
    }
  }
  // ...AND THEN THE PANEL THAT OWNS THE ROWS (G77). In the game the rows do
  // not live in the accordion above: the editor moves them into its own
  // part inspector, so the GROUP-level `when`/`level` rules just applied to
  // the <details> elements no longer reach them. This is where it takes over.
  // The order matters — it runs LAST, over rows this pass has just decided
  // about, and it is the only hook that can override that decision.
  if (typeof window !== 'undefined' && window.CAGE_ON_VIS)
    try { window.CAGE_ON_VIS(); } catch (e) {}
}
{
  // In the game the switch is a pill at the foot of the properties column
  // (the design's `expert rows`, beside `reset part`) and the editor owns it.
  const hasExpert = !window.CAGE_IN_GAME &&
    (GROUPMETA.some(g => g.opts.level === 'expert') ||
     ROWMETA.some(m => m.opts && m.opts.level === 'expert'));
  if (hasExpert) {
    const d = document.createElement('div'); d.className = 'r';
    d.innerHTML = `<span class="k">expert rows</span>
      <label style="flex:none"><input type="checkbox" id="expertOn"
        ${EXPERT.on ? 'checked' : ''}></label>`;
    const anchor = ui.querySelector('.r.wrap');
    if (anchor) anchor.after(d); else ui.prepend(d);
    d.querySelector('#expertOn').onchange = e => {
      EXPERT.on = e.target.checked;
      try { localStorage.setItem('cageExpert', EXPERT.on ? '1' : '0'); }
      catch (err) {}
      applyRowVis();
    };
  }
}
// ---- G28: one home for the chrome -----------------------------------------
// The header's controls duplicate the panel's territory (user: "all in
// panel or all in top bar"). They MOVE into the panel — the elements
// themselves relocate, so ids and handlers survive — the header keeps
// the title. subsurf (and a page's template-step select) join the
// POLYCOUNT group when the page has one, the display toggles join
// `view`, export/reset join the file row, which also gains COLLAPSE.
{
  const viewDet = document.querySelector('details[data-g="view"]');
  const polyDet = document.querySelector('details[data-g="polycount"]');
  const fileRow = ui.querySelector('.r.wrap');
  const adopt = (id, label, host, first) => {
    const el = $(id);
    if (!el || !host) return;
    const lab = el.closest('label');
    const d = document.createElement('div'); d.className = 'r';
    const k = document.createElement('span');
    k.className = 'k'; k.textContent = label; k.title = label;
    d.appendChild(k); d.appendChild(el);
    el.style.flex = el.tagName === 'SELECT' ? '1' : 'none';
    const sum = host.querySelector('summary');
    if (first && sum) sum.after(d); else host.appendChild(d);
    if (lab) lab.remove();
  };
  // the surface-field view (G66) makes its OWN control: every bench page
  // would otherwise need the same three lines of HTML, and this one is a
  // diagnostic that has to be available wherever a cage is built.
  // AEROSKIN's own switch (G67), built here for the same reason: every bench
  // page would otherwise need the same lines, and the material mode has to be
  // reachable wherever a cage is built.
  if (!$('mat') && viewDet) {
    const s3 = document.createElement('select');
    s3.id = 'mat';
    // THE MATERIAL IS THE DEFAULT NOW (G67.1), and the section palette is the
    // diagnostic it always said it was. It was the other way round at G67
    // because AEROSKIN was new and the palette was how you told the sections
    // apart; but the game now OPENS on the cage build, and opening it in a
    // harlequin of magenta and green would say the aeroplane looks like that.
    // The order of these two rows IS the default — the first option is what a
    // select shows — so it is stated here rather than set somewhere else.
    for (const [v, t] of [['material', 'AEROSKIN'],
                          ['sections', 'section colours']]) {
      const o = document.createElement('option');
      o.value = v; o.textContent = t; s3.appendChild(o);
    }
    // ...and the choice STICKS, which the diagnostic view needs more than the
    // default does: switching to section colours to find a band and coming
    // back to a rebuilt panel that had silently reverted was the annoyance.
    try {
      const sv = localStorage.getItem('flydiy.cageMatView');
      if (sv === 'sections' || sv === 'material') s3.value = sv;
    } catch (e) {}
    s3.addEventListener('change', () => {
      try { localStorage.setItem('flydiy.cageMatView', s3.value); } catch (e) {}
    });
    s3.title = 'flat section colours (the diagnostic palette) or the real ' +
      'finish for each section under the current construction, tinted by ' +
      'the section colour';
    viewDet.appendChild(s3);
  }
  adopt('mat', 'materials', viewDet, true);
  if (!$('surf') && viewDet) {
    const s2 = document.createElement('select');
    s2.id = 'surf';
    for (const [v, t] of [['off', 'off'], ['tile', 'metric checker'],
                          ['grid', 'stations & rails']]) {
      const o = document.createElement('option');
      o.value = v; o.textContent = t; s2.appendChild(o);
    }
    s2.title = 'the surface field: a ' + SURF_TILE +
      ' m checker off (sL, sC) — squares stay square where the field is ' +
      'metric — or the station/rail lattice, with GUARD loops in red';
    viewDet.appendChild(s2);
  }
  adopt('surf', 'surface field', viewDet, true);
  adopt('step', 'template step', polyDet || viewDet, true);
  // SUBSURF IS A BENCH INSTRUMENT (G106.1, the user: "force subsurf too,
  // level 2. It shouldn't even be an option in this editor anymore. OK to keep
  // it in the cage, but not in game"). The subdivision level is how smooth the
  // aeroplane IS, not how you are looking at it — the builder does not choose
  // it any more than they choose how many rings a fuselage has. On the bench
  // it is exactly the right control: that is where the template's behaviour at
  // each level is the thing under study.
  //
  // The ELEMENT stays where it was built (#edBar, hidden) rather than being
  // removed, because `build()` reads `+$('lvl').value` on every build and its
  // markup carries `<option selected>2</option>`. A missing element there is a
  // NaN level, which is a different and much louder kind of wrong.
  if (!window.CAGE_IN_GAME)
    adopt('lvl', 'subsurf', polyDet || viewDet, true);
  // last-called lands first under the summary: view reads cage,
  // wireframe, colours, curvature, then the alpha rows
  adopt('curv', 'curvature heat', viewDet, true);
  adopt('color', 'section colours', viewDet, true);
  adopt('wire', 'wireframe', viewDet, true);
  adopt('cage', 'control cage', viewDet, true);
  if (fileRow) {
    for (const [id, txt] of [['objBtn', 'obj'], ['resetBtn', 'reset']]) {
      const b = $(id);
      if (b) { b.textContent = txt; fileRow.appendChild(b); }
    }
    const col = document.createElement('button');
    col.textContent = 'collapse';
    col.title = 'close every group';
    fileRow.appendChild(col);
    col.onclick = () =>
      ui.querySelectorAll('details').forEach(d2 => { d2.open = false; });
  }
}
// THE SECTION LEGEND is a bench diagnostic — a key to the flat colour palette
// the `sections` display mode paints. In the game the part tree IS the legend
// (and G79 will tint the selected part in the view), so it does not appear
// there; it stays the anchor the materials panel inserts itself before.
const lg = document.createElement('div');
if (!window.CAGE_IN_GAME)
  lg.innerHTML = '<h2>sections</h2>' + Object.keys(SEC).map(k =>
    `<div class="leg"><span class="sw" style="background:${SEC[k]}"></span>${k}</div>`
  ).join('');
ui.appendChild(lg);

// ---- THE MATERIALS PANEL (G67) --------------------------------------------
// The user's ask, from the start: "at some point I will want to tweak
// individual materials, so maybe it's better to make me a little editor like
// the hangar". So this is the hangar section's own shape (G41): one row per
// dressable thing, the choice on the left, the override on the right, and
// the whole state persisted as ONE JSON pref that restores with the build.
//
// THE LIST IS READ OFF THE BUILD, never hard-coded — the same discipline
// _props.html states for the prop bench ("nothing on this page knows any
// asset's name"). A section that exists in the mesh and not in this panel
// would be a bake failure, not a panel that needs editing; and the sections
// that exist depend on what you built (a rod boom has no taper, a pod has no
// tail cap), so a fixed list would go stale the first time a discriminator
// moved.
// ---- DECALS (G69) ---------------------------------------------------------
// The registration first, because it is the one every aeroplane must carry
// and because G4.5 named it the seed of exactly this. It is placed in the
// SURFACE FIELD — metres along the body, metres around the section — so it
// holds its proportions on any shape, lands on both flanks by construction,
// and needs no projection matrix at all (see aeroskin.js).
// TWO CHANNELS AND A REGISTRATION (G108). The user: "the fuselage projection
// and the fin projection should be one if possible. The wing and the slabs
// projection should [be] another, fully independent one, allowing its own
// projection and image and settings."
//
// EVERY KEY BELOW THAT EXISTED BEFORE MEANS EXACTLY WHAT IT MEANT, and the
// new ones default to the old behaviour — `spec.finish.decals` stores
// DEVIATIONS from these values, so a build saved last week still describes
// the same aeroplane. That is why the body channel is still spelt `img*`
// rather than renamed to something tidier.
// THE DEFAULTS MOVED (G160) to src/viewer/aeroskin.js as AERO_DEC_DEF, because
// `finish.decals` stores DEVIATIONS and the flight side needs the same thing to
// deviate from — and this file is not in the flight bundle. The keys and their
// meanings are unchanged; the commentary that explains each one moved with it.
// reached through `window` and not as a bare name: the editor is its own
// bundle and a bare `AEROSKIN` is not in its scope even when the object exists.
const DEC = (typeof window !== 'undefined' && window.AEROSKIN
             && window.AEROSKIN.AERO_DEC_DEF)
  ? JSON.parse(JSON.stringify(window.AEROSKIN.AERO_DEC_DEF))
  : {
  reg: null,              // filled from the spec's own meta on first build
  regH: 0.30,             // 300 mm is the legal marking height in most places
  regL: 2.10, regC: 0.28, // metres aft of the firewall, metres above the waist
  regTarget: 0,           // 0 fuselage, 1 flying surfaces, 2 both, 3 body+tail
  regMode: 0,             // 0 field, 1 box side view, 2 box plan view
  regRot: 0,
  // NULL FOLLOWS THE PAINT (G113.4). The glyph has always been drawn in
  // `spec.paint.trim` with a white outline, which garage.js's own legacy
  // sheet also uses — so the two could not disagree. They still cannot: null
  // means "whatever the trim is", and a number is the builder overruling it
  // for this marking only.
  // LIVERY-5: no keyline (regOut / regOutOn gone: "the outline looks bad in every circumstance"); an old save's rows
  // are dropped on load like any key missing from this list
  regCol: null,
  regMetal: 0,
  // INDEPENDENT WIDTH (G113.1). The width was DERIVED — `regH * aspect` —
  // and there was no way to stretch or condense a marking to fit the space
  // it has. Locked (the default, and exactly what the old code did) the
  // width still follows the height at the face's own aspect.
  regW: 0.96, regLock: 1,
  regFont: 0,             // an index into AEROSKIN.AERO_DEC_FONTS
  // LIVERY-TEXT (9 Nov): the registration takes a text piece's controls - a face (null: the old row above), bold,
  // italic, slant, an outline (null: none) and the side (0 both, 1 left, 2 right); aeroskin AERO_DEC_DEF's own
  regFace: null, regB: 1, regI: 0, regSl: 0, regLine: null, regSide: 0, regLineW: null,
  // CARBON-CUB-LIVERY (16 Nov): the registration's drop shadow (aeroskin AERO_DEC_DEF's regShd*): on, its colour (null:
  // near-black), its offset to the reader's right and down, in fractions of the letters' height
  regShd: 0, regShdCol: null, regShdX: 0.06, regShdY: 0.08,
  // LIVERY-5: THE TWO IMAGE CHANNELS ARE GONE (img* / wim*): an old save's rows are dropped on load; their atlas
  // pages carry kit layers 4 and 5
  // G2829: THE REGISTRATION ON THE WING TOP (aeroskin AERO_DEC_DEF's wreg*: the registration's page placed a second
  // time, in plan - L across the span, C fore / aft, the turn in radians). This file loads BEFORE aeroskin.js on
  // dev.html, so this literal is the editor's list of decal keys: a key missing here is dropped from a loaded build
  wregOn: 0, wregH: 0.55, wregL: 2.6, wregC: 0.5, wregRot: 0, wregMode: 2,
};
// which surface CLASSES each `target` value means. 0/1/2 are G69's own and
// keep their meanings exactly; 3 is the one the user asked for and the old
// scalar could not express.
const DEC_ON = [
  { body: 1 },                        // 0 the fuselage
  { wing: 1, tail: 1 },               // 1 the flying surfaces
  { body: 1, wing: 1, tail: 1 },      // 2 both
  { body: 1, tail: 1 },               // 3 the body and the tail
  { wing: 1 },                        // 4 the wings (G2870)
  { tail: 1 },                        // 5 the tail (G2870)
  { tail: 1, stab: 0 },               // 6 the fin (27 Oct: the stabiliser is its own class, 3)
  { stab: 1 },                        // 7 the stabiliser
];
const DEC_MODE = ['field', 'side', 'plan'];
const MODE_NAMES = ['round the body (field)', 'from the side (box)',
                    'from above (box)'];
const MODE_HELP =
  'FIELD wraps: metres along and around the body, which is what a fuselage ' +
  'marking must do and what a nearly flat fin cannot use. FROM THE SIDE and ' +
  'FROM ABOVE are orthographic projections through the whole craft, so one ' +
  'image runs unbroken across fuselage, cowl and fin, or across both wings.';
let decApplyRanges = () => {};
// what DEC means before anybody touches it. Frozen at module load, because
// `spec.finish` carries DEVIATIONS and a deviation needs something to deviate
// from — and because a reset has to have somewhere to reset TO.
const DEC_DEF = JSON.parse(JSON.stringify(DEC));
// THE KIT'S KEYS ARRIVE LATE, AND THEY HAVE TO (G162). This file is bundled
// AHEAD of aeroskin.js — measured rather than assumed: in index.html the
// editor block sits at 3.17 MB and `window.AEROSKIN =` at 3.54 MB — so the
// FALLBACK literal above is the branch that actually runs in the game, and
// writing the kit's forty-eight defaults into it would be a second copy of
// exactly the table G160 spent an arc reducing to one.
//
// So they are FOLDED IN the first time AEROSKIN can be reached, into DEC and
// DEC_DEF both. DEC_DEF is the one that matters: every door that saves or
// loads a marking walks `for (const k in DEC_DEF)`, so a key missing from it
// is a setting that silently does not persist — which is the shape of the bug
// G160 fixed one layer up, arriving one layer down.
//
// THREE DOORS CALL IT, and they are the three that touch DEC_DEF: the export,
// the load, and the panel. Idempotent, so calling it a fourth time costs a
// boolean.
let decKitIn = false;
function decKitDefaults() {
  if (decKitIn) return true;
  const A = AK();
  if (!A || !A.AERO_KIT_LDEF || !A.AERO_KIT_FIELDS || !A.AERO_KIT_LAYERS)
    return false;
  for (let i = 1; i <= A.AERO_KIT_LAYERS; i++)
    for (const k of A.AERO_KIT_FIELDS) {
      const key = 'm' + i + k;
      if (!(key in DEC_DEF)) DEC_DEF[key] = A.AERO_KIT_LDEF[k];
      if (!(key in DEC)) DEC[key] = A.AERO_KIT_LDEF[k];
    }
  // LIVERY-TEXT: the six text pieces' keys (t1On .. t6Metal), folded in the same way for the same reason
  if (A.AERO_TXT_LDEF && A.AERO_TXT_FIELDS && A.AERO_TXT_N)
    for (let i = 1; i <= A.AERO_TXT_N; i++)
      for (const k of A.AERO_TXT_FIELDS) {
        const key = 't' + i + k;
        if (!(key in DEC_DEF)) DEC_DEF[key] = A.AERO_TXT_LDEF[k];
        if (!(key in DEC)) DEC[key] = A.AERO_TXT_LDEF[k];
      }
  // LIVERY-STICKERS: the livery stickers' rows arrive the same way and for the same reason (vn<i><field>)
  if (A.AERO_VINYL_LDEF && A.AERO_VINYL_FIELDS && A.AERO_VINYL_N)
    for (let i = 1; i <= A.AERO_VINYL_N; i++)
      for (const k of A.AERO_VINYL_FIELDS) {
        const key = 'vn' + i + k;
        if (!(key in DEC_DEF)) DEC_DEF[key] = A.AERO_VINYL_LDEF[k];
        if (!(key in DEC)) DEC[key] = A.AERO_VINYL_LDEF[k];
      }
  return (decKitIn = true);
}
let decPanel = null, decImgAspect = 1;
// THE REGISTRATION IS NOT A PREFERENCE (G160). Everything else in DEC is a
// placement the builder likes and may reasonably carry from one session to the
// next; the registration is the aeroplane's IDENTITY. Stored here it was a
// third owner of one fact — a per-browser value that reapplied itself to every
// aeroplane you opened — so it is stripped on the way out and ignored on the
// way in. The spec is the owner; this key is where the SHAPE of a marking
// lives, not whose aeroplane it is.
function decLoadPrefs() {
  try {
    const j = JSON.parse(localStorage.getItem(AERO_PREF) || '{}');
    const d = Object.assign({}, j.dec || {});
    delete d.reg;
    Object.assign(DEC, d);
  } catch (e) {}
}
function decSavePrefs() {
  try {
    const j = JSON.parse(localStorage.getItem(AERO_PREF) || '{}');
    const d = Object.assign({}, DEC);
    delete d.reg;
    j.dec = d;
    localStorage.setItem(AERO_PREF, JSON.stringify(j));
  } catch (e) {}
}

// ===========================================================================
// THE FINISH BELONGS TO THE AEROPLANE (G105)
// ===========================================================================
// Everything above stores the finish in ONE localStorage key, which is right
// for a bench — one page, one aeroplane — and wrong for a fleet. In the game
// it meant every aeroplane wore the same paint: loading a second build left
// the first one's tints on it, and a build you saved and sent to somebody else
// arrived in whatever colours THEY had last used.
//
// So the finish goes into the spec, the way the shape did at G63 and by the
// same route: OUT through the join's export (`spec.finish`), IN through
// applySpec. The pref stays and stays useful — it is the working state between
// builds, and it is the bench's only home — but it is no longer the AUTHORITY.
// `finishFromSpec` is, and the first thing it does is forget.
//
// DEVIATIONS ONLY, like `cageToSpec`: a section the builder has not touched is
// a section this file does not mention, so a build goes on meaning the same
// thing when a later chantier changes what `auto` derives.
//
// ONE OBJECT PER SECTION, not five parallel maps. The five maps are the
// panel's internal shape (one per row kind); a file wants to say "this
// section, these choices", and it makes "has this section been touched at all"
// a question with an answer.
function finishToSpec() {
  decKitDefaults();
  const sections = {};
  let n = 0;
  const names = new Set([].concat(
    Object.keys(secFin), Object.keys(secTint), Object.keys(secTile),
    Object.keys(secRough), Object.keys(secNrm), Object.keys(secWear),
    Object.keys(secCc), Object.keys(secField), Object.keys(secMetal),
    Object.keys(secFieldL)));
  for (const nm of names) {
    const o = {};
    if (secFin[nm]) o.fin = secFin[nm];
    if (secTint[nm] != null) o.tint = secTint[nm];
    if (secTile[nm] != null) o.tile = secTile[nm];
    if (secRough[nm] != null) o.rough = secRough[nm];
    if (secNrm[nm] != null) o.nrm = secNrm[nm];
    if (secWear[nm] != null) o.wearM = secWear[nm];
    if (secCc[nm] != null) o.cc = secCc[nm];
    if (secField[nm] != null) o.field = secField[nm];
    if (secMetal[nm] != null) o.metal = secMetal[nm];
    if (secFieldL[nm] != null) o.fieldL = secFieldL[nm];
    if (Object.keys(o).length) { sections[nm] = o; n++; }
  }
  // THE GLAZING, deviations only — the same rule the sections and the decals
  // follow, so a build that never touched the glass says nothing about it and
  // goes on meaning the same thing when a later chantier changes the defaults.
  const glass = {};
  for (const k in GLASS_DEFV) if (GLASS[k] !== GLASS_DEFV[k]) glass[k] = GLASS[k];
  const decals = {};
  for (const k in DEC_DEF) if (DEC[k] !== DEC_DEF[k]) decals[k] = DEC[k];
  // THE REGISTRATION IS NOT THE FINISH'S. It is `spec.meta.reg` and has been
  // since G69 — the panel edits it, the spec owns it. Writing it here as well
  // would give one string two homes and let them disagree.
  delete decals.reg;
  const out = {};
  if (n) out.sections = sections;
  // G345: `weather` holds the four macros as deviations; `wear` is never
  // written again (aeroWxMacroFromSpec still reads it on an old build)
  {
    const WX = window.AEROWX;
    const wx = WX ? WX.aeroWxMacroToSpec(WEAR)
               : (WEAR.age || WEAR.flight || WEAR.bush || WEAR.rain ? Object.assign({}, WEAR) : null);
    if (wx) out.weather = wx;
  }
  if (Object.keys(decals).length) out.decals = decals;
  if (Object.keys(glass).length) out.glass = glass;
  return Object.keys(out).length ? out : null;
}

// ...and IN. THE RESET IS THE POINT: this runs on every load, and a load that
// only applied what the file mentions would leave the previous aeroplane's
// paint underneath — which is the bug the whole block exists to fix. Null is
// the factory finish and is a complete instruction, not a missing one.
function finishFromSpec(f) {
  decKitDefaults();
  for (const m of [secFin, secTint, secTile, secRough, secNrm, secWear,
                   secCc, secField, secMetal, secFieldL])
    for (const k in m) delete m[k];
  // AND THE REGISTRATION IS CLEARED WITH THE REST (G160). This used to carry
  // DEC.reg across a load, on the reasoning that it belonged to meta.reg and
  // was "not ours to clear" — but nothing wrote meta.reg, so this cache was
  // the only copy, and preserving it meant the LAST aeroplane's registration
  // followed you onto the next one. Now that the panel commits to the spec,
  // clearing is both safe and required: decReg() re-reads, and a loaded
  // aeroplane wears the letters its own file carries.
  Object.assign(DEC, JSON.parse(JSON.stringify(DEC_DEF)));
  Object.assign(GLASS, JSON.parse(JSON.stringify(GLASS_DEFV)));
  WEAR.age = WEAR.flight = WEAR.bush = WEAR.rain = 0;
  const o = (f && typeof f === 'object' && !Array.isArray(f)) ? f : null;
  if (o) {
    let S = (o.sections && typeof o.sections === 'object') ? o.sections : {};
    // G1911: the stock Cub's bare-alloy strut pin, inherited by saved builds, dropped on load (AEROSKIN says which)
    { const A = AK(); if (A && A.aeroFinishLegacy) S = A.aeroFinishLegacy(S).sections; }
    for (const nm in S) {
      const r = S[nm] || {};
      if (r.fin) secFin[nm] = r.fin;
      if (typeof r.tint === 'number') secTint[nm] = r.tint;
      if (typeof r.tile === 'number') secTile[nm] = r.tile;
      if (typeof r.rough === 'number') secRough[nm] = r.rough;
      if (typeof r.nrm === 'number') secNrm[nm] = r.nrm;
      if (typeof r.wearM === 'number') secWear[nm] = r.wearM;
      if (typeof r.cc === 'number') secCc[nm] = r.cc;
      if (typeof r.field === 'number') secField[nm] = r.field;
      if (typeof r.metal === 'number') secMetal[nm] = r.metal;
      if (typeof r.fieldL === 'number') secFieldL[nm] = r.fieldL;
    }
    // G345: the four macros, or an old build's one number as age + flight —
    // through the module's own keeper so the flight side agrees
    {
      const WX = window.AEROWX;
      const m = WX ? WX.aeroWxMacroFromSpec({ finish: o })
        : (typeof o.wear === 'number' ? { age: o.wear, flight: o.wear } : (o.weather || {}));
      for (const k of WEAR_KEYS) if (m[k] != null) WEAR[k] = Math.max(0, Math.min(1, +m[k]));
    }
    if (o.decals && typeof o.decals === 'object')
      for (const k in DEC_DEF) if (k !== 'reg' && o.decals[k] !== undefined)
        DEC[k] = o.decals[k];
    if (o.glass && typeof o.glass === 'object')
      for (const k in GLASS_DEFV) if (o.glass[k] !== undefined)
        GLASS[k] = o.glass[k];
  }
  aeroSavePrefs(); decSavePrefs();
  // G2829: the decal rows show what was just loaded (DEC_RELOAD, above)
  for (const k in SYNC) try { SYNC[k](); } catch (e) {}
  for (const f of DEC_RELOAD) try { f(); } catch (e) {}
  // EVERY ROW'S VALUE JUST CHANGED, and the panel only rebuilds when the
  // SECTION LIST changes shape — so loading into an aeroplane with the same
  // sections would have redrawn nothing and gone on showing the old numbers.
  // Clearing the signature is how this file already says "rebuild next time".
  matPanelSig = '';
}
// THE REGISTRATION IS THE AEROPLANE'S OWN, not a field in this panel: the
// spec already carries it (`meta.reg`, default F-PGAR) and garage.js's
// registration sheet has always read it from there. The panel edits it; the
// spec owns it.
let regInputEl = null;                   // the finish panel's registration input (G334)
// G334: a registration committed through the OTHER door (the design flow's
// field, GARAGE_SPEC.update) lands here: the cache takes it, the input shows
// it, the decal and the dash's tape repaint
if (typeof window !== 'undefined') window.addEventListener('flydiy:specUpdated', e => {
  const j = e && e.detail;
  const r = j && j.meta && j.meta.reg;
  if (r == null || r === DEC.reg) return;
  DEC.reg = String(r).toUpperCase();
  if (regInputEl && document.activeElement !== regInputEl) regInputEl.value = DEC.reg;
  try { applyDecals(); } catch (e2) {}
  if (window.CAGE_PANEL && window.CAGE_PANEL.setReg) try { window.CAGE_PANEL.setReg(DEC.reg); } catch (e2) {}
  try { draw(); } catch (e2) {}
});
function decReg() {
  if (DEC.reg != null) return DEC.reg;
  try {
    const S = window.GARAGE_SPEC && window.GARAGE_SPEC.get();
    const r = S && ((S.meta && S.meta.reg) || S.reg);
    if (r) return (DEC.reg = r);
  } catch (e) {}
  return (DEC.reg = 'F-PGAR');
}
function applyDecals() {
  const A = AK();
  if (!A || !A.aeroSetDecals) return;
  if (!aeroOn()) { A.aeroSetDecals(THREE, []); return; }
  const list = [];
  // page 0: the registration. Its trim colour is the paint block's, which is
  // what garage.js used, so the two paths cannot disagree about it.
  let trim = 0x1b3a5c, base = 0xf2c437;
  try {
    const S = window.GARAGE_SPEC && window.GARAGE_SPEC.get();
    if (S && S.paint) { trim = S.paint.trim; base = S.paint.base; }
  } catch (e) {}
  // ONE KEEPER FOR THE TRANSLATION (G160). This used to build the decal list
  // here, and that is why the registration never reached the flown aeroplane:
  // this function is the EDITOR's, it runs on a slider, and the flight side
  // has no editor. The list is built in aeroskin.js now and this panel calls
  // it with its LIVE state, so an un-saved drag still previews while the flown
  // aeroplane reads the same code off the saved spec.
  decFitApply(A);                          // G2870: fitted layers first
  const R = A.aeroDecalsFor(THREE, DEC,
              { reg: decReg(), trim, base });
  ASPECT.regOn = R.aspect;
  // the lock is the panel's to display: aeroDecalsFor DERIVES the locked width
  // rather than trusting the stored one, so this only mirrors it into the row.
  if (DEC.regLock) DEC.regW = DEC.regH * Math.max(1.2, R.aspect);
  if (SYNC.regW) SYNC.regW();
  A.aeroSetDecals(THREE, R.list);
  // G345.1: the spinner's spiral rides the same block
  if (window.AEROWX && window.AEROWX.aeroWxSetSpiral) window.AEROWX.aeroWxSetSpiral(THREE, DEC);
}
// LIVERY-TEXT: a face fetched on first use has arrived (aeroskin aeroTxtArrived): its pages are drawn again and the
// placement remade there; here the panel's own mirror of it (the locked width) and a frame
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function')
  window.addEventListener('aero-face', () => { try { if (decPanel) { applyDecals(); draw(); } } catch (e) {} });

// ---- FIT TO THE SURFACE (G2870, LIVERY-PATTERNS) ---------------------------
// "Surface-scaled": a fade or a sunburst means edge to edge of a fin or a
// wing, and a 1 m fin and a 9 m wing must both get the whole pattern. A
// fitted layer's rectangle is MEASURED off the drawn surfaces — in the very
// coordinate the shader places it by (the field's metres, or craft space
// through the same uCraftInv for the two box projections) — and written into
// the layer's own L / C / W / H. So the saved build carries plain metres and
// the flight side, the parked copies and the far bake need nothing new: they
// read a placement exactly as they always have.
//
// LAZY, AND ONLY WHEN ASKED. The scan walks the decal-taking vertices, and
// the 43.1 hold was exactly per-garage-change work nobody needed: it runs on
// the first applyDecals after a build ONLY if some layer is on AND fitted.
// `var`, not `let`: decRange() runs inside boot builds that can reach this
// before the line is evaluated, and a TDZ throw there is swallowed silently
var decFitStale = true, decFitBox = null;
function decFitScan(A) {
  const S = (typeof window !== 'undefined') && window.CAGE_UI_SCENE;
  // aeroSharedU: the name the PAGE exports (aeroDecUniforms is only its internal alias - the 04:15 run found the fit dead)
  if (!S || typeof THREE === 'undefined' || !A.aeroSharedU) return null;
  const CI = A.aeroSharedU(THREE).uCraftInv.value;
  // [class 0 body, 1 wing, 2 tail][mode 0 field, 1 side, 2 plan] = lo/hi x2
  const box = [0, 1, 2].map(() => [0, 1, 2].map(() => [1e9, -1e9, 1e9, -1e9]));
  const ext = (b, x, y) => { if (x < b[0]) b[0] = x; if (x > b[1]) b[1] = x;
                             if (y < b[2]) b[2] = y; if (y > b[3]) b[3] = y; };
  const M = new THREE.Matrix4(), v = new THREE.Vector3();
  S.updateWorldMatrix(true, true);
  S.traverse(o => {
    if (!o.isMesh || !o.visible || !o.geometry || !o.geometry.attributes.position) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    // only what a marking can land on: an AEROSKIN material that takes decals
    const m = mats.find(x => x && x.userData && x.userData.aeroskin
      && !(x.userData.aeroU && x.userData.aeroU.uDecOk && !x.userData.aeroU.uDecOk.value));
    if (!m) return;
    const cls = Math.max(0, Math.min(2, m.userData.aeroWing | 0));
    const fm = m.userData.aeroFieldM || 1;
    const P = o.geometry.attributes.position, St = o.geometry.attributes.aStruct;
    const fld = St && m.userData.aeroSurf;
    M.multiplyMatrices(CI, o.matrixWorld);
    const step = Math.max(1, Math.floor(P.count / 6000));
    for (let i = 0; i < P.count; i += step) {
      v.fromBufferAttribute(P, i).applyMatrix4(M);
      ext(box[cls][1], v.y, v.z);                  // side: aft, up
      ext(box[cls][2], v.x, v.y);                  // plan: lateral, aft
      if (fld) { const x = St.getX(i), y = St.getY(i);
        if (x || y) ext(box[cls][0], x * fm, y * fm); }
    }
  });
  // THE WING'S ROOT IS 0. A high wing's centre section runs its span
  // coordinate NEGATIVE across the cabin roof (G214), and a fit that took it
  // in would start a root-to-tip fade half a metre inboard of the root.
  if (box[1][0][0] < 0 && box[1][0][1] > 0) box[1][0][0] = 0;
  return box;
}
// LIVERY-STICKERS: A STICKER'S FIRST PLACE (the user, 9 Nov: "in the middle of the fuselage of the plane"). A slot the
// player switches on whose placement is still untouched (station, height and projection at their defaults) goes to the
// middle of THIS build's fuselage - the body's field box, mid-length - with its top just UNDER the waist line, on the solid
// flank (on the stock Cub the waist is the window sill: centred on it, the top half fell on the glass, which takes no
// decal and showed half a sticker), in the field frame. Measured
// by decFitScan, the kit's own fit; no geometry (a bench, a stub), the defaults stand. The rows it writes are deviations
// like any the player drags, so a build that never turns a sticker on still carries none.
function decVinylFirstPlace(q) {
  const A = AK();
  if (!A || !DEC[q + 'On']) return false;
  if (DEC[q + 'L'] !== DEC_DEF[q + 'L'] || DEC[q + 'C'] !== DEC_DEF[q + 'C'] || (+DEC[q + 'Mode'] || 0) !== 0) return false;
  let b = null;
  try { b = decFitScan(A); } catch (e) { b = null; }
  const f = b && b[0] && b[0][0];
  if (!f || !(f[1] > f[0])) return false;
  DEC[q + 'L'] = +((f[0] + f[1]) / 2).toFixed(2);
  DEC[q + 'C'] = -Math.round(((+DEC[q + 'H'] || 0.35) / 2 + 0.03) * 100) / 100;
  for (const k of ['L', 'C']) if (SYNC[q + k]) SYNC[q + k]();
  return true;
}
function decFitApply(A) {
  if (!A.AERO_KIT_LAYERS) return;
  let any = false;
  for (let i = 1; i <= A.AERO_KIT_LAYERS; i++)
    if (DEC['m' + i + 'On'] && DEC['m' + i + 'Fit']) { any = true; break; }
  if (!any) return;
  if (decFitStale || !decFitBox) { decFitBox = decFitScan(A); decFitStale = false; }
  if (!decFitBox) return;
  for (let i = 1; i <= A.AERO_KIT_LAYERS; i++) {
    const q = 'm' + i;
    if (!DEC[q + 'On'] || !DEC[q + 'Fit']) continue;
    const on = DEC_ON[Math.max(0, Math.min(DEC_ON.length - 1, +DEC[q + 'Tgt'] || 0))];
    const mode = Math.max(0, Math.min(2, +DEC[q + 'Mode'] || 0));
    const b = [1e9, -1e9, 1e9, -1e9];
    [on.body, on.wing, on.tail].forEach((y, c) => { if (!y) return;
      const s = decFitBox[c][mode];
      b[0] = Math.min(b[0], s[0]); b[1] = Math.max(b[1], s[1]);
      b[2] = Math.min(b[2], s[2]); b[3] = Math.max(b[3], s[3]); });
    if (!(b[1] > b[0] && b[3] > b[2])) continue;     // nothing of it drawn
    const r3 = x => +x.toFixed(3);
    DEC[q + 'L'] = r3((b[0] + b[1]) / 2); DEC[q + 'C'] = r3((b[2] + b[3]) / 2);
    // TOP-DIR: an ALONG layer's length runs nose to tail - the plan box's second axis - and its depth span-wise
    const al = A.aeroKitAlong ? A.aeroKitAlong(DEC, q) : 0;
    DEC[q + 'W'] = r3(Math.max(0.02, al ? b[3] - b[2] : b[1] - b[0]));
    DEC[q + 'H'] = r3(Math.max(0.02, al ? b[1] - b[0] : b[3] - b[2]));
    for (const k of ['L', 'C', 'W', 'H']) if (SYNC[q + k]) SYNC[q + k]();
  }
}
// a fitted layer's four placement sliders are the MEASUREMENT's, not the
// builder's: shown (they say where it went) and greyed (dragging one would be
// overwritten by the next fit)
function decFitGrey(q) {
  const fit = !!DEC[q + 'Fit'];
  for (const k of ['L', 'C', 'W', 'H']) if (GREY[q + k]) GREY[q + k](!fit);
}
// ---- THE WEATHERING'S SOURCES (G345, replacing G70's applyWear) ------------
// The four macros are one number each; WHERE the exhaust and the wheels land
// is measured off this build, every build, and handed to aeroweather.js in
// CRAFT SPACE (metres, x lateral, y aft, z up — the one frame every layer
// shares, so a plume can reach the cowl and a wheel can spray a strut).
//   THE EXHAUST — every engine unit's exit, read off the pipes' own
//     triangles by the engine layer (CAGE_ENG.units[*].exhaustAt), and the
//     pipe's direction where the layer publishes one (exhaustDir; absent
//     means straight aft, which the slipstream makes nearly true anyway).
//   THE WHEELS — every contact the gear layer publishes, with its radius,
//     the tyre's half-width off the profile table, and which one is the
//     third wheel (it runs in the mains' track and throws less).
//   THE FLOOR — the footwell's own floor, for the cabin's corner dirt.
// G70 converted the two points to the SURFACE FIELD by nearest vertex, and
// read engine 0 and main 0 only; craft space needs no conversion and takes
// them all. The macros themselves are written by the condition rows.
// G2227 (FLEET-PROPS B): THE EDITOR'S OWN SHARED UNIFORMS PUBLISHED AGAIN. A parked / fleet capture borrows the shared
// block (aeroskin's, the weather's spread in) for the aeroplane it captures, and its restore copies back the block as it
// was when the batch began - which may predate the editor's last publish: after a fleet bake the FIRST drag's preview
// ended on the footwell and the weather's sources ~13 cm off the whole build (INSTANT --fleet's wgSpan; --fleet-baked, no
// capture, clean). This puts back what the editor's layers hold NOW: the crew's footwell and plate holes (CAGE_CREW, set
// at each crew build), the weather's sources and macros (applyWeather re-measures them off the live layers).
// (holes: false - the release's call: the crew layer publishes its footwell at every build it runs, its plate holes only
// as null with the crew off, so a release puts back the footwell alone - the whole build's block)
function republishCrew(holes = true) {
  const A = AK(), C = window.CAGE_CREW;
  if (A) try {
    const crew = !!(P.crewOn && C);
    if (A.aeroSetFootwell) A.aeroSetFootwell(THREE, crew ? (C.footwell || null) : null);
    if (holes && A.aeroSetHoles) A.aeroSetHoles(THREE, crew ? (C.holes || null) : null);
  } catch (e) { console.error('republish: crew', e); }
}
// WS-260b: the room lifted the mount outside a build (app.js sitOnFloor): the craft frame from where it stands now, as a
// build measures it (else every world-read of the skin's craft space is off by the lift, and the next repaint is a build)
function sitMoved() {
  if (CRAFT_KEY == null || craftKey() === CRAFT_KEY) return;
  const A = AK();
  if (!A || !A.aeroSetCraft) return;
  const mnt = (window.CAGE_JOIN && window.CAGE_JOIN.mount && window.CAGE_JOIN.mount()) || window.CAGE_UI_SCENE;
  if (!mnt) return;
  mnt.updateWorldMatrix(true, false);
  A.aeroSetCraft(THREE, mnt.matrixWorld, { lateral: 'x', along: 'z', up: 'y', aft: true });
  CRAFT_KEY = craftKey();
}
function republish() {
  republishCrew();
  try { applyWeather(); } catch (e) { console.error('republish: weather', e); }
}
function applyWeather() {
  const A = AK();
  const WX = window.AEROWX;
  if (!A || !WX || !A.aeroSharedU) return;
  // THE LAYERS PUBLISH IN THE CAGE'S OWN FRAME (G345.3, measured in the
  // game): the gear's contacts never pass through a THREE transform, and the
  // engine layer's localToWorld runs while the sit group's matrix is still
  // identity — so these points are mesh-local metres, and the craft frame
  // for them is the cage convention applied DIRECTLY (x lateral, aft = -z,
  // up = y), never uCraftInv (which inverts the sit group's hangar pose
  // and, in the game, turned every "up" and "aft" gate sideways). On a bench
  // the mesh sits at the identity and the two agree, which is why the bench
  // never showed it.
  const craft = (p, dir) => [+p[0], -p[2], +p[1]];
  const exhaust = [], wheels = [];
  try {
    const E = window.CAGE_ENG;
    for (const u of (E && E.units) || []) {
      if (!u.exhaustAt) continue;
      const p = craft(u.exhaustAt);
      const d = u.exhaustDir ? craft(u.exhaustDir, true) : [0, 1, 0];
      exhaust.push({ x: p[0], y: p[1], z: p[2], dx: d[0], dy: d[1], dz: d[2],
                     run: 1.8, hw: 0.10 });
    }
  } catch (e) { console.error('weather: exhaust', e); }
  try {
    const G = window.CAGE_GEAR, GG = window.GEAR_GEN;
    const prof = (GG && GG.TYRE && GG.TYRE[Math.round(P.whProfile || 0)]) || { hw: 0.40 };
    for (const c of (G && G.contacts) || []) {
      if (!c.p) continue;
      const p = craft(c.p);
      const R = c.R || (c.st && c.st.R) || 0.2;
      const pw = c.st && c.st.P && c.st.P.whProfile != null && GG && GG.TYRE ? (GG.TYRE[Math.round(+c.st.P.whProfile || 0)] || prof) : prof;   // WS-236
      wheels.push({ x: p[0], y: p[1], z: p[2], R, hw: R * pw.hw,
                    kind: (c.st && c.st.leg === 3) ? 'T' : 'M' });
    }
  } catch (e) { console.error('weather: wheels', e); }
  let floor = null;
  try {
    const U = A.aeroSharedU(THREE);
    if (U.uFootB && U.uFootB.value.x > 0) floor = U.uFootA.value.w;
  } catch (e) {}
  // THE THRUST LINES: the cowl reads its grunge cylindrically about its
  // engine's axis; the cowl layer publishes its length, the radius is a
  // generous envelope round the crank
  const engines = [];
  try {
    const E2 = window.CAGE_ENG, CL = window.CAGE_COWL;
    for (const u of (E2 && E2.units) || []) {
      if (!u.at) continue;
      const p = craft(u.at);
      // G345.3: the cowl's crevices — the panel joint's station (the cowl runs
      // forward from the firewall face, which sits zFw ahead of the unit) and
      // the split line's azimuth (partY: 0 the waist, 1 the top pole)
      const CP = window.COWL_GEN && window.COWL_GEN.P, zFw = (E2 && +E2.zFw) || 0;
      const len = (CL && +CL.len > 0) ? +CL.len : 1.0;
      engines.push({ x: p[0], y: p[1], z: p[2], r: 0.8, len: len + 0.3,
                     seam: p[1] - zFw - (CP ? +CP.seamPos : 0.75) * len,
                     split: Math.PI * 0.5 * (1 - (CP ? +CP.partY : 0)),
                     seamOn: CP ? (+CP.seamOn ? 1 : 0) : 0 });
    }
  } catch (e) { console.error('weather: engines', e); }
  WX.aeroWxSetSources(THREE, { exhaust, wheels, engines, floor });
  // ...and THE BAKED CAVITY (G345.5) on every aeroskin mesh the layers drew:
  // the attribute is the mark, so a rebuilt geometry bakes once
  if (WX.aeroWxBakeCavity) try {
    const mnt = (window.CAGE_JOIN && window.CAGE_JOIN.mount && window.CAGE_JOIN.mount()) || window.CAGE_UI_SCENE;
    WX.aeroWxBakeCavity(THREE, mnt);
  } catch (e) { console.error('weather: cavity', e); }
  // ...and the four macros themselves (uniforms; the module clamps)
  WX.aeroWxSetMacro(THREE, aeroOn() ? WEAR : { age: 0, flight: 0, bush: 0, rain: 0 });
}

// A COLOUR WELL FOR ONE PANE, and the same double-click-to-clear the other
// sections' wells have — one idiom, not two.
function glassWell(row, nm) {
  const c = document.createElement('input');
  c.type = 'color'; c.style.flex = 'none';
  wellRecent(c);                                   // G156
  c.value = '#' + ((secTint[nm] != null ? secTint[nm] : GLASS.tint != null
                    ? GLASS.tint : 0xaec9d8) >>> 0).toString(16).padStart(6, '0');
  c.title = 'the tint of this pane';
  c.oninput = () => { secTint[nm] = parseInt(c.value.slice(1), 16);
    aeroSavePrefs(); repaint(); };
  const k = row.querySelector('span.k');
  if (k) { k.style.cursor = 'pointer';
    k.ondblclick = () => { delete secTint[nm];
      c.value = '#' + ((GLASS.tint != null ? GLASS.tint : 0xaec9d8) >>> 0)
        .toString(16).padStart(6, '0');
      aeroSavePrefs(); repaint(); }; }
  row.appendChild(c);
}

let matPanel = null, matPanelBody = null, matPanelSig = '';
// the value-only refresh for builds where the panel's SHAPE is unchanged:
// today that is the colour wells of rows following an ancestor's tint —
// dragging the fuselage's colour must repaint the wing's well without
// rebuilding a panel of selects under the cursor
let matPanelSync = [];
function syncMatPanel() {
  for (const f of matPanelSync) try { f(); } catch (e) {}
}
// built ONCE, and in its own <details> so the section list rebuilding under
// it cannot wipe a text field the user is typing into
// the panel's own little registries: a value re-sync per key (so a locked
// ratio can move the slider it owns), a grey-out per key, and the ratio rule
// itself. They live here rather than inside the builder because `decRange`
// and `applyDecals` are called from the build and the builder runs once.
const SYNC = {}, GREY = {}, LOCK = {};
// G2829: what a LOADED build re-shows. The decal panel is built once; a load writes DEC (the drawing follows) but the
// rows went on showing the boot aeroplane's values - the toggles and the pickers had no SYNC at all, and nothing
// called the sliders'. A load now calls every SYNC and every hook here (the livery layers' titles)
const DEC_RELOAD = [];
const TXT_LOOK = [];   // LIVERY-TEXT: the face rows' notes, told when a text changes (a letter the face lacks)
// ---- SWITCHING PROJECTION KEEPS THE MARKING WHERE IT IS (G113.4) ---------
// MEASURED, and it settles this the other way round from how it was planned.
// The two frames do NOT differ by a constant anybody forgot to plumb: over
// the cage's own fielded vertices the offset between craft space and the
// field spreads 2.32 m along the body and 1.25 m around the section. That is
// because `sL` and `sC` are ARC LENGTHS on a curved surface and the box
// coordinates are a straight projection — the difference IS wrapping versus
// projecting, which is the whole reason both modes exist. No shared origin
// can reconcile them and one would be a lie.
//
// So the numbers are allowed to differ and the MARKING is what is preserved:
// on a mode change, find the point the decal currently sits on and re-read
// its coordinate in the frame being switched to. The mesh is the dictionary —
// its vertices carry both the field (`aStruct`) and the position — so this is
// a lookup, not a formula.
function decReframe(fromMode, toMode, keys) {
  if (fromMode === toMode) return;
  const S = (typeof window !== 'undefined') && window.CAGE_UI_SCENE;
  if (!S || typeof THREE === 'undefined') return;
  let mesh = null;
  S.traverse(o => { if (!mesh && o.isMesh && o.userData && o.userData.matNames &&
    o.geometry && o.geometry.attributes.aStruct) mesh = o; });
  if (!mesh) return;
  const A = mesh.geometry.attributes.aStruct, P = mesh.geometry.attributes.position;
  S.updateWorldMatrix(true, false); mesh.updateWorldMatrix(true, false);
  const toCraft = new THREE.Matrix4().copy(S.matrixWorld).invert()
                    .multiply(mesh.matrixWorld);
  const F = fieldM();
  const v = new THREE.Vector3();
  // the frame a mode reads a decal's centre in: 0 the field, 1 the flank
  // (along, up), 2 the plan (lateral, along) — all in metres
  const coord = (mode, i) => {
    if (mode === 0) return [A.getX(i) * F, A.getY(i) * F];
    v.fromBufferAttribute(P, i).applyMatrix4(toCraft);
    return mode === 1 ? [-v.z, v.y] : [v.x, -v.z];
  };
  const want = [DEC[keys.l], DEC[keys.c]];
  let best = -1, bestD = 1e9;
  for (let i = 0; i < A.count; i++) {
    if (A.getX(i) === 0 && A.getY(i) === 0) continue;   // unfielded vertex
    const c = coord(fromMode, i);
    const d = (c[0]-want[0])*(c[0]-want[0]) + (c[1]-want[1])*(c[1]-want[1]);
    if (d < bestD) { bestD = d; best = i; }
  }
  if (best < 0) return;
  const to = coord(toMode, best);
  DEC[keys.l] = +to[0].toFixed(3);
  DEC[keys.c] = +to[1].toFixed(3);
  if (SYNC[keys.l]) SYNC[keys.l]();
  if (SYNC[keys.c]) SYNC[keys.c]();
}
// ---- THE GLAZING (G113.2) -------------------------------------------------
// ONE set of dials for every pane, not one per section, and the reason is the
// aeroplane rather than the code: a windscreen and a skylight on the same
// machine are the same glass, cut twice. Per-section tint stays per-section
// (that is `secTint`, which glass has always been able to take and never had
// a well for); what is shared is the CONDITION of the glazing.
// G206: opacity 0.5 -> 0.2 with the hand blend — see aeroskin.js GLASS_DEF
// G217: `scratch` and `wipe` retired (they read as corduroy at any strength
// that showed); `touch` is the handling smear that replaced them
const GLASS = { tint: null, opacity: 0.2, touch: 0.35, grime: 0,
                refl: 1, rainbow: 0 };
const GLASS_DEFV = JSON.parse(JSON.stringify(GLASS));

// THE MATERIAL LAB'S OWN DOM (G206). Re-rendered on its own whenever its
// selection changes; the panel rebuild around it happens only when the
// section list changes shape. Sliders write LIVE (uniforms and scalars, no
// rebuild); `cc` rebuilds on release because a clear coat appearing on a row
// changes the material class; the resets rebuild too.
const LAB = { kind: 'finish', key: null, gkey: null, open: false,
              wkind: 'layer', wkey: null };   // G345.6: the weathering's own rows
// WHAT THIS AEROPLANE WEARS (G206.3, the user: "I can't see a single thing
// moving from any slider in finish rows and construction rows" — the lab
// opened on doped fabric and tube + fabric, and the aeroplane was ply on a
// wood construction; every slider was editing a row nothing on the stand
// wore). The finish select now opens on the FUSELAGE'S finish, the
// construction select on the build's, and rows in use are marked.
function labUsed() {
  const fins = new Set(), grms = new Set();
  const sc = (typeof window !== 'undefined') && window.CAGE_UI_SCENE;
  if (sc) sc.traverse(o => {
    const ms = Array.isArray(o.material) ? o.material
             : (o.material ? [o.material] : []);
    for (const m of ms) {
      const u = m && m.userData;
      if (!u) continue;
      if (u.aeroFinish) fins.add(u.aeroFinish);
      if (u.aeroGrm && u.aeroStruct) grms.add(u.aeroGrm);
    }
  });
  return { fins, grms };
}
function labRender(box) {
  const A = AK();
  if (!A || !A.aeroLabSet) return;
  box.textContent = '';
  const used = labUsed();
  if (!LAB.key) LAB.key = secFin.body || A.aeroFinishFor('body', consOf());
  if (!LAB.gkey) LAB.gkey = consOf();
  const sel = (opts, val, on) => {
    const s = document.createElement('select'); s.style.flex = '1';
    for (const [v, t] of opts) {
      const o = document.createElement('option');
      o.value = v; o.textContent = t; s.appendChild(o);
    }
    s.value = val; s.onchange = () => on(s.value); return s;
  };
  const row = (label, title) => {
    const r = document.createElement('div'); r.className = 'r dial';
    const k = document.createElement('span');
    k.className = 'k'; k.textContent = label; k.title = title || label;
    r.appendChild(k); box.appendChild(r); return r;
  };
  const btn = (t, on) => {
    const b = document.createElement('button'); b.textContent = t;
    b.style.cssText = 'font:inherit;font-size:10px;padding:1px 6px;';
    b.onclick = on; return b;
  };
  // WHAT THESE TWO SELECTS ARE (G217, the user: "there is no effect on
  // changing the finish in 'finish rows' and 'construction rows', and I also
  // don't understand the terminology"). They PICK WHICH ROW THE SLIDERS
  // BELOW EDIT. Changing them is meant to have no effect on the aeroplane —
  // the aeroplane's own finish is the dropdown on each section further down
  // this panel. Said in the labels now rather than in a comment nobody sees.
  const head = row('editing', 'which of the tables these sliders are over');
  head.appendChild(sel([['finish', 'a MATERIAL (what a surface is made of)'],
                        ['grammar', 'a CONSTRUCTION (how its structure shows)'],
                        ['gain', 'the display gains (how much is exaggerated)'],
                        ['glass', 'the glazing itself'],
                        ['weather', 'the WEATHERING (its layers, colours and knobs)']],
                       LAB.kind, v => { LAB.kind = v; labRender(box); }));
  let fields, get, set, key = null;
  const fmt = v => v == null ? '-'
    : (Math.abs(v) < 0.02 && v !== 0) ? (v * 1000).toFixed(2) + ' mm'
    : (+v).toFixed(3);
  if (LAB.kind === 'finish') {
    const keys = Object.keys(A.AERO_FINISH);
    if (!A.AERO_FINISH[LAB.key]) LAB.key = keys[0];
    const kr = row('  material', 'WHICH material the sliders below edit — ' +
                   'picking one here does not change what the aeroplane is ' +
                   'made of (that is the finish dropdown on each section ' +
                   'below). * = edited, \u2022 = worn by this aeroplane');
    kr.appendChild(sel(keys.map(k => [k, A.AERO_FINISH[k].name +
                                          (used.fins.has(k) ? ' \u2022' : '') +
                                          (A.AERO_LAB.finish[k] ? ' *' : '')]),
                       LAB.key, v => { LAB.key = v; labRender(box); }));
    key = LAB.key; fields = A.AERO_LAB_FIELDS;
    get = f => A.aeroLabGet('finish', key, f);
    set = (f, v) => A.aeroLabSet(THREE, 'finish', key, f, v);
  } else if (LAB.kind === 'grammar') {
    const D = A.aeroGramDef() || {};
    const keys = Object.keys(D);
    if (!keys.length) { row('(the core is not loaded)', ''); return; }
    if (!D[LAB.gkey]) LAB.gkey = keys[0];
    const kr = row('  construction', 'WHICH construction the sliders below ' +
                   'edit — picking one here does not change what the ' +
                   'aeroplane is built of (that is Design & construction). ' +
                   '* = edited, \u2022 = this build');
    kr.appendChild(sel(keys.map(k => [k, (D[k].name || k) +
                                         (used.grms.has(k) ? ' \u2022' : '') +
                                         (A.AERO_LAB.grammar[k] ? ' *' : '')]),
                       LAB.gkey, v => { LAB.gkey = v; labRender(box); }));
    key = LAB.gkey; fields = A.AERO_LAB_GRAM;
    get = f => A.aeroLabGet('grammar', key, f);
    set = (f, v) => A.aeroLabSet(THREE, 'grammar', key, f, v);
  } else if (LAB.kind === 'weather') {
    // THE WEATHERING'S LAB (G345.6, design doc §7): the same deviations the
    // bench edits — a layer's four macro coefficients, a colour's rgb and
    // roughness floor, or a knob — through the module's own keeper
    // (aeroWxLabSet: localStorage 'flydiy.aeroWx', uniforms live, no build)
    const W = window.AEROWX;
    if (!W) { row('(aeroweather.js is not loaded)', ''); return; }
    const wr = row('  over', 'which of the weathering tables');
    wr.appendChild(sel([['layer', 'a LAYER (how much each macro drives it)'],
                        ['col', 'a DIRT COLOUR (and its roughness floor)'],
                        ['knob', 'the knobs (tiles, gains, depths)']],
                       LAB.wkind, v => { LAB.wkind = v; LAB.wkey = null; labRender(box); }));
    if (LAB.wkind === 'layer') {
      if (!W.AERO_WX_LAYERS.some(L => L.k === LAB.wkey)) LAB.wkey = W.AERO_WX_LAYERS[0].k;
      const kr = row('  layer', 'WHICH layer the sliders below edit; * = edited');
      kr.appendChild(sel(W.AERO_WX_LAYERS.map(L => [L.k, L.label + (W.AERO_WX.lab.layers[L.k] ? ' *' : '')]),
                         LAB.wkey, v => { LAB.wkey = v; labRender(box); }));
      key = LAB.wkey;
      fields = {}; W.AERO_WX_MACRO.forEach((m, g) => { fields[g] = [-1, 1.5, 0.01, 'by ' + (WEAR_LABEL[m] || m)]; });
      get = f => W.aeroWxLabGet('layer', key, +f);
      set = (f, v) => W.aeroWxLabSet(THREE, 'layer', key, +f, v);
    } else if (LAB.wkind === 'col') {
      if (!W.AERO_WX_COL.some(C => C.k === LAB.wkey)) LAB.wkey = W.AERO_WX_COL[0].k;
      const kr = row('  colour', 'WHICH dirt colour the sliders below edit; * = edited');
      kr.appendChild(sel(W.AERO_WX_COL.map(C => [C.k, C.k + (W.AERO_WX.lab.cols[C.k] ? ' *' : '')]),
                         LAB.wkey, v => { LAB.wkey = v; labRender(box); }));
      key = LAB.wkey;
      fields = { 0: [0, 1, 0.005, 'red'], 1: [0, 1, 0.005, 'green'], 2: [0, 1, 0.005, 'blue'], 3: [0, 1, 0.005, 'roughness floor'] };
      get = f => W.aeroWxLabGet('col', key, +f);
      set = (f, v) => W.aeroWxLabSet(THREE, 'col', key, +f, v);
    } else {
      fields = {}; for (const k in W.AERO_WX_KNOB_RANGE) fields[k] = W.AERO_WX_KNOB_RANGE[k].concat(k + (W.AERO_WX.lab.knobs[k] != null ? ' *' : ''));
      get = f => W.aeroWxLabGet('knob', f);
      set = (f, v) => W.aeroWxLabSet(THREE, 'knob', f, null, v);
    }
  } else if (LAB.kind === 'gain') {
    fields = A.AERO_LAB_GAIN;
    get = f => A.aeroLabGet('gain', f);
    set = (f, v) => A.aeroLabSet(THREE, 'gain', f, f, v);
  } else {
    fields = A.AERO_LAB_GLASS;
    get = f => A.aeroLabGet('glass', f);
    set = (f, v) => A.aeroLabSet(THREE, 'glass', f, f, v);
  }
  for (const f in fields) {
    const [lo, hi, st, label] = fields[f];
    const v0 = get(f);
    if (v0 == null) continue;          // a construction with no such row
    const r = row('  ' + label, f);
    const i = document.createElement('input');
    i.type = 'range'; i.min = lo; i.max = hi; i.step = st;
    i.value = v0; i.style.flex = '1';
    const v = document.createElement('span');
    v.className = 'v'; v.textContent = fmt(+v0);
    i.oninput = () => { set(f, +i.value); v.textContent = fmt(+i.value); };
    if (f === 'cc') i.onchange = () => build();
    r.appendChild(i); r.appendChild(v);
  }
  const foot = row('', '');
  // the weathering's rows reset through their own keeper, and need no build
  const WXL = LAB.kind === 'weather' ? window.AEROWX : null;
  foot.appendChild(btn('reset row', () => {
    if (WXL) { if (LAB.wkind === 'knob') WXL.aeroWxLabReset(THREE); else WXL.aeroWxLabResetRow(THREE, LAB.wkind, key); labRender(box); return; }
    A.aeroLabReset(THREE, LAB.kind, key); build(); labRender(box); }));
  foot.appendChild(btn('reset all', () => {
    if (WXL) { WXL.aeroWxLabReset(THREE); labRender(box); return; }
    A.aeroLabReset(THREE); build(); labRender(box); }));
  foot.appendChild(btn(LAB.open ? 'hide json' : 'export json', () => {
    LAB.open = !LAB.open; labRender(box); }));
  if (LAB.open) {
    const ta = document.createElement('textarea'); ta.readOnly = true;
    ta.style.cssText = 'flex:1 1 100%;height:110px;font:10px/1.3 monospace;';
    ta.value = WXL ? WXL.aeroWxLabExport() : A.aeroLabExport(); box.appendChild(ta);
    try { if (navigator.clipboard) navigator.clipboard.writeText(ta.value); }
    catch (e) {}
  }
}
// the pane's own extent in field metres, measured off the drawn mesh so
// "toward the edge" is a real distance on a real pane
const GLASS_EXT = {};
// the measured aspect of whatever each channel is currently drawing, so a
// locked ratio has something to be locked TO. The registration's is measured
// by the text baker on every applyDecals; an image's is measured on load.
const ASPECT = {};
// the build's own size, re-read every rebuild
let decSpan = { len: 6, span: 10, up: 2 };
function decRange() {
  decFitStale = true;                      // G2870: the surfaces moved
  const S = (typeof window !== 'undefined') && window.CAGE_UI_SCENE;
  if (!S || typeof THREE === 'undefined' || !THREE.Box3) return;
  try {
    const b = new THREE.Box3().setFromObject(S);
    if (!isFinite(b.min.x) || b.isEmpty()) return;
    const d = b.getSize(new THREE.Vector3());
    // the cage frame's lateral axis is x; along is z, up is y
    decSpan = { span: Math.max(1, d.x), len: Math.max(1, d.z),
                up: Math.max(0.5, d.y) };
  } catch (e) {}
}
function buildDecPanel() {
  const A = AK();
  if (!A || decPanel) return;
  decKitDefaults();
  if (aeroPrefsOwn()) decLoadPrefs();      // G775: the marking too — see aeroBootPrefs
  decPanel = document.createElement('details');
  decPanel.dataset.g = 'decals';
  decPanel.innerHTML = '<summary>decals</summary>';
  const body = document.createElement('div');
  decPanel.appendChild(body);
  ui.insertBefore(decPanel, lg);
  // the optional PARENT is what lets the kit put its layers in nested
  // <details> instead of adding forty-two rows to one flat panel
  // WHICH BLOCK A ROW BELONGS TO (G207, the user: "the marking and livery
  // section needs its controls reorganized ... separating clearly the
  // registration, the livery system, the body and the wing sections"). Every
  // row carries `data-dec`, and the game's FINISH view emits one heading per
  // block instead of one for the lot. The bench's flat panel is unchanged.
  const DECG = { cur: 'reg' };
  const row = (label, title, parent) => {
    const d = document.createElement('div'); d.className = 'r';
    d.dataset.dec = DECG.cur;
    const k = document.createElement('span');
    k.className = 'k'; k.textContent = label; k.title = title || label;
    d.appendChild(k); (parent || body).appendChild(d); return d;
  };
  // WHAT A SLIDER MAY REACH IS THE AEROPLANE'S OWN SIZE (G108). The image
  // width was capped at a literal 4.0 m — the user: "the image max width is
  // insufficient to cover the full plane" — and 4 m is a number that was
  // right for one aeroplane. `decRange` re-reads the build's own extent on
  // every rebuild and moves the bounds with it, so a 16 m biplane and a 6 m
  // single-seater both get a slider that reaches their own tips.
  const ranged = [];
  const num = (lab, key, lo, hi, step, title, span, parent) => {
    const d = row(lab, title, parent);
    const i = document.createElement('input');
    i.type = 'range'; i.min = lo; i.max = hi; i.step = step;
    i.value = DEC[key]; i.style.flex = '1';
    const v = document.createElement('span');
    v.className = 'v'; v.textContent = (+DEC[key]).toFixed(2);
    i.oninput = () => { DEC[key] = +i.value; v.textContent = (+i.value).toFixed(2);
      if (LOCK[key]) LOCK[key]();
      decSavePrefs(); applyDecals(); draw(); };
    d.appendChild(i); d.appendChild(v);
    if (span) ranged.push({ i, v, key, span, lo });
    SYNC[key] = () => { i.value = DEC[key]; v.textContent = (+DEC[key]).toFixed(2); };
    GREY[key] = on => { i.disabled = !on; d.style.opacity = on ? '' : '.45'; };
    return d;
  };
  const flag = (lab, key, title, onChange, parent) => {
    const d = row(lab, title, parent);
    const c = document.createElement('input');
    c.type = 'checkbox'; c.checked = !!DEC[key];
    c.onchange = () => { DEC[key] = c.checked ? 1 : 0;
      decSavePrefs(); if (onChange) onChange(); applyDecals(); draw(); };
    d.appendChild(c);
    SYNC[key] = () => { c.checked = !!DEC[key]; };
    return d;
  };
  const pick = (lab, key, names, title, onChange, parent) => {
    const d = row(lab, title, parent);
    const sel2 = document.createElement('select'); sel2.style.flex = '1';
    names.forEach((n, i) => { const o = document.createElement('option');
      o.value = i; o.textContent = n; sel2.appendChild(o); });
    sel2.value = DEC[key];
    sel2.onchange = () => {
      const was = +DEC[key];
      DEC[key] = +sel2.value;
      if (onChange) onChange(was, +sel2.value);
      decSavePrefs(); applyDecals(); draw();
    };
    d.appendChild(sel2);
    SYNC[key] = () => { sel2.value = DEC[key]; };
    return d;
  };
  // LIVERY-TEXT (9 Nov): A TEXT PIECE'S FACE ROWS, the registration's ('reg', its old four faces first) and each
  // piece's ('t1'..'t6'): the face and why it is there, bold, italic, slant, outline, sides
  const TXF = A.AERO_TXT_FACES || [];
  const txtRows = (q, parent, legacy) => {
    const fk = q + 'Face', textOf = () => legacy ? decReg() : String(DEC[q + 'Txt'] || '');
    const faceNow = () => DEC[fk] ? (TXF.find(f => f.key === DEC[fk]) || TXF[0]) : null;
    const d = row('face', 'only faces the game ships (OFL, from Google Fonts), each picked on its looks - the line under ' +
                  'it says why. A face is fetched the first time it is asked for (13-29 KB)', parent);
    const sel = document.createElement('select'); sel.style.flex = '1';
    if (legacy) (A.AERO_DEC_FONTS || []).forEach((f, i) => {
      const o = document.createElement('option'); o.value = 'L' + i;
      // REG-JOST: rows 0-1 draw Jost now (AEROSKIN.AERO_DEC_FONT_FACE names what each old row draws)
      const rn = ((A.AERO_DEC_FONT_FACE || [])[i] || {}).name || ('Plex ' + f.name);
      o.textContent = rn + (i === 0 ? ' (the registration\'s own)' : ''); sel.appendChild(o); });
    for (const f of TXF) { const o = document.createElement('option'); o.value = f.key; o.textContent = f.name; sel.appendChild(o); }
    d.appendChild(sel);
    const nd = row('', '', parent), nk = nd.querySelector('span.k');
    nk.style.cssText = 'flex:1;opacity:.72;font-size:11px;white-space:normal;line-height:1.3';
    const bRow = flag('bold', q + 'B', 'the face\'s own bold - offered only where the face ships one (never a smeared fake)', null, parent);
    const iRow = flag('italic', q + 'I', 'the face\'s own italic - offered only where the face ships one; the slant below is apart', null, parent);
    num('slant', q + 'Sl', -0.45, 0.45, 0.01, 'lean the letters, any face - forward (+) or back (-)', null, parent);
    const grey = (r, on) => { const c = r.querySelector('input'); if (c) c.disabled = !on; r.style.opacity = on ? '' : '.45'; };
    const look = () => {
      const F = faceNow();
      sel.value = F ? F.key : (legacy ? 'L' + Math.max(0, Math.min(3, Math.round(+DEC.regFont || 0))) : (TXF[0] || {}).key);
      grey(bRow, !!(F && F.b)); grey(iRow, !!(F && F.it));
      let t = F ? F.why : 'the registration\'s old face (IBM Plex)';
      const miss = F && F.miss ? Array.from(new Set(Array.from(textOf()).filter(c => F.miss.indexOf(c) >= 0))) : [];
      if (miss.length) t += ' — ' + miss.join(' ') + ': not in this face, drawn in IBM Plex Sans';
      nk.textContent = t;
    };
    sel.onchange = () => {
      const v = sel.value;
      if (/^L\d$/.test(v)) { DEC[fk] = null; DEC.regFont = +v.slice(1); } else DEC[fk] = v;
      look(); decSavePrefs(); applyDecals(); draw();
    };
    SYNC[fk] = look; DEC_RELOAD.push(look); TXT_LOOK.push(look); look();
    // THE OUTLINE (the user: offered, off by default): a tick and its colour; unticked it is null - none
    {
      const r = row('outline', 'a keyline round the letters, in its own colour - off by default', parent);
      const c = document.createElement('input'); c.type = 'checkbox';
      const w = document.createElement('input'); w.type = 'color'; w.style.flex = 'none'; w.style.marginLeft = '6px';
      wellRecent(w);
      const lk = () => { const v = DEC[q + 'Line']; c.checked = v != null; w.disabled = v == null; w.style.opacity = v == null ? '.35' : '';
        w.value = '#' + ((v != null ? v : 0xffffff) >>> 0).toString(16).padStart(6, '0'); };
      c.onchange = () => { DEC[q + 'Line'] = c.checked ? parseInt(w.value.slice(1), 16) : null; lk(); if (SYNC[q + 'LineW']) SYNC[q + 'LineW'](); decSavePrefs(); applyDecals(); draw(); };
      w.oninput = () => { if (DEC[q + 'Line'] == null) return; DEC[q + 'Line'] = parseInt(w.value.slice(1), 16); decSavePrefs(); applyDecals(); draw(); };
      r.appendChild(c); r.appendChild(w); SYNC[q + 'Line'] = lk; DEC_RELOAD.push(lk); lk();
    }
    // WS-054 (2 Dec, the user): THE OUTLINE'S WIDTH - x the keyline's own width (1 = as before; unset is 1)
    {
      const r = row('outline width', 'the width of the keyline, x its usual - with the outline on', parent);
      const i = document.createElement('input'); i.type = 'range'; i.min = '0.25'; i.max = '4'; i.step = '0.05';
      const v = document.createElement('span'); v.className = 'v';
      const lk = () => { const on = DEC[q + 'Line'] != null, k = +DEC[q + 'LineW'] > 0 ? +DEC[q + 'LineW'] : 1;
        i.value = String(k); v.textContent = k.toFixed(2); i.disabled = !on; r.style.opacity = on ? '' : '.45'; };
      i.oninput = () => { const k = +i.value; DEC[q + 'LineW'] = Math.abs(k - 1) < 1e-9 ? null : k; v.textContent = k.toFixed(2); decSavePrefs(); applyDecals(); draw(); };
      r.appendChild(i); r.appendChild(v); SYNC[q + 'LineW'] = lk; DEC_RELOAD.push(lk); TXT_LOOK.push(lk); lk();
    }
    pick('sides', q + 'Side', ['both, each reading right', 'the left side only', 'the right side only'],
         'a marking is on both flanks, reading the right way on each - or on one side only', null, parent);
  };
  // the registration
  {
    const d = row('registration', 'the aeroplane\'s own marking — the spec ' +
      'carries it as meta.reg and this edits it');
    const i = document.createElement('input');
    i.type = 'text'; i.value = decReg(); i.style.flex = '1';
    i.spellcheck = false;
    regInputEl = i;                        // G334: applySpec refreshes it
    // THE SPEC OWNS IT, AND NOW SOMETHING ACTUALLY WRITES IT (G160). The row
    // above has always said "the spec carries it as meta.reg and this edits
    // it" and that was simply not true: `oninput` set DEC.reg — an editor
    // cache and a browser pref — and nothing ever put the letters into the
    // spec. So a registration typed here repainted the garage, was never
    // saved with the build, and could not reach the flown aeroplane even
    // after the flight side learned to read it. That is the whole of the
    // user's "the registration did not make it in-game intact, my settings
    // affected only the garage", and their build file proves it: meta.reg is
    // still the default F-PGAR under a thoroughly customised aeroplane.
    //
    // TWO EVENTS, DELIBERATELY. `oninput` keeps the live repaint, because a
    // marking you cannot see while typing is worse than one you cannot save.
    // The commit goes on `change` (blur or Enter): GARAGE_SPEC.update REBUILDS
    // the aeroplane, and doing that per keystroke would tear down and re-derive
    // the whole cage for every letter of a registration.
    i.oninput = () => { DEC.reg = i.value.toUpperCase(); i.value = DEC.reg;
      for (const f of TXT_LOOK) f();   // (LIVERY-TEXT: the face's note names a letter it lacks)
      decSavePrefs(); applyDecals();
      // G318: the tape on the dash follows every keystroke (a repaint, not a rebuild)
      if (window.CAGE_PANEL && window.CAGE_PANEL.setReg) window.CAGE_PANEL.setReg(DEC.reg);
      draw(); };
    i.onchange = () => {
      const v = i.value.toUpperCase().trim();
      DEC.reg = v; i.value = v; decSavePrefs();
      try {
        const G = (typeof window !== 'undefined') && window.GARAGE_SPEC;
        if (G && G.update) G.update({ meta: { reg: v } });
        else { applyDecals(); draw(); }      // the bench has no spec store
      } catch (e) { applyDecals(); draw(); }
    };
    d.appendChild(i);
  }
  // G207: these are the GLYPHS' height and width now (the page was a
  // quarter empty above and below the letters), so the ranges are letter
  // sizes — 50 mm to 1.2 m tall, up to 3 m wide — and the width no longer
  // follows the fuselage length
  num('height', 'regH', 0.05, 1.20, 0.01, 'metres — 300 mm is the usual legal size');
  num('width', 'regW', 0.10, 3.0, 0.02,
      'metres. Locked, this follows the height at the face aspect; unlocked ' +
      'it condenses or stretches the marking to fit the space it has');
  // WS-053 (the user's register, 27 Nov: "registration width cannot readily be adjusted ... the aspect-ratio lock has
  // moved far down the panel. Put the ratio-lock option adjacent to registration size controls"): the lock stands
  // under the width it greys, unticked the width is its own slider (G113.1)
  // THE REGISTRATION'S LOCK RUNS THE OTHER WAY, and that is not an
  // inconsistency: a marking is specified by its legal HEIGHT ("300 mm is the
  // usual"), so height drives width here where an image's width drives its
  // height. The greyed slider is what says which of the pair is the input.
  {
    const apply = () => {
      const on = !!DEC.regLock;
      if (GREY.regW) GREY.regW(!on);
      if (on) { DEC.regW = DEC.regH * Math.max(1.2, ASPECT.regOn || 3.2);
                if (SYNC.regW) SYNC.regW(); }
    };
    LOCK.regH = () => { if (DEC.regLock) apply(); };
    flag('lock ratio', 'regLock',
         'hold the face aspect: the width follows the height', apply);
    apply();
  }

  // THE MARKING'S OWN COLOURS. Null follows the paint's trim (and white), so
  // an aeroplane that never touches these looks exactly as it always has;
  // double-click the label to go back to following.
  {
    const well = (lab, key, dflt, title) => {
      const d = row(lab, title);
      const c = document.createElement('input');
      c.type = 'color'; c.style.flex = 'none';
      wellRecent(c);                               // G156
      const cur = () => {
        if (DEC[key] != null) return DEC[key];
        try { const S = window.GARAGE_SPEC && window.GARAGE_SPEC.get();
          if (S && S.paint && key === 'regCol') return S.paint.trim; } catch (e) {}
        return dflt;
      };
      const paint = () => { c.value = '#' + (cur() >>> 0).toString(16).padStart(6, '0'); };
      paint();
      c.oninput = () => { DEC[key] = parseInt(c.value.slice(1), 16);
        decSavePrefs(); applyDecals(); draw(); };
      const k = d.querySelector('span.k');
      if (k) { k.style.cursor = 'pointer';
        k.ondblclick = () => { DEC[key] = null; paint();
          decSavePrefs(); applyDecals(); draw(); }; }
      d.appendChild(c);
    };
    well('ink', 'regCol', 0x1b3a5c,
         'the glyph. Unset it follows the aeroplane trim colour — ' +
         'double-click the label to go back to following');
  }
  // LIVERY-TEXT (9 Nov, the user: "registration is just a dedicated text field"): the registration's face, bold,
  // italic, slant, outline and side are a text piece's rows (txtRows) - its old four faces first in the list
  txtRows('reg', null, true);
  // CARBON-CUB-LIVERY (the user 16 Nov: "the drop shadow effect they use as an outline"): a tick and its colour, then
  // how far right and down - each glyph copied whole under the letters, so it draws as sharp as they do
  {
    const r = row('drop shadow', 'a copy of the letters in its own colour, set down and to the right under them - the ' +
                  'shadow that outlines a registration on a bright flank. Off by default');
    const c = document.createElement('input'); c.type = 'checkbox';
    const w = document.createElement('input'); w.type = 'color'; w.style.flex = 'none'; w.style.marginLeft = '6px';
    wellRecent(w);
    const lk = () => { const on = !!+DEC.regShd, v = DEC.regShdCol; c.checked = on; w.disabled = !on;
      w.style.opacity = on ? '' : '.35'; w.value = '#' + ((v != null ? v : 0x1c1e22) >>> 0).toString(16).padStart(6, '0'); };
    c.onchange = () => { DEC.regShd = c.checked ? 1 : 0; lk(); decSavePrefs(); applyDecals(); draw(); };
    w.oninput = () => { DEC.regShdCol = parseInt(w.value.slice(1), 16); decSavePrefs(); applyDecals(); draw(); };
    r.appendChild(c); r.appendChild(w); SYNC.regShd = lk; DEC_RELOAD.push(lk); lk();
  }
  num('shadow right', 'regShdX', 0, 0.3, 0.01, 'how far the shadow sits to the right, a fraction of the letters\' height');
  num('shadow down', 'regShdY', 0, 0.3, 0.01, 'how far the shadow sits below, a fraction of the letters\' height');
  num('station', 'regL', -1.0, 6.0, 0.05, 'metres AFT of the firewall', 'len');
  num('height on side', 'regC', -1.0, 1.2, 0.02,
      'metres around the section from the waist rail, + upward', 'up');
  num('turn', 'regRot', -0.6, 0.6, 0.01, 'radians — the atlas has always ' +
      'carried a rotation and nothing ever offered it');
  num('metallic', 'regMetal', 0, 1, 0.02,
      'metal flake in the ink — the letters become paint with flake in it');
  pick('goes on', 'regTarget',
       ['the fuselage', 'the flying surfaces', 'both', 'the body & the tail'],
       'a decal is on BOTH flanks by construction — the surface field is ' +
       'mirrored about the spine, which is what a registration wants');
  pick('projected as', 'regMode', MODE_NAMES, MODE_HELP,
       (a, b) => decReframe(a, b, { l: 'regL', c: 'regC' }));
  // G2829 (the user, 27 Oct: "a large registration on the wing top ... we need a new option then"): THE SAME MARKING
  // A SECOND TIME, ON THE WING TOP - the registration's text, colour and font, its own size and place, read from
  // above (aeroskin's wreg*; off by default)
  flag('on the wing top', 'wregOn',
       'the registration a second time, large, on the wing - read from above');
  num('wing letters', 'wregH', 0.10, 1.20, 0.01, 'metres - the letters\' height on the wing', 'len');
  num('wing across', 'wregL', -6.0, 6.0, 0.05,
      'metres from the centreline, in PLAN: + one wing, - the other', 'span');
  num('wing along', 'wregC', -3.0, 3.0, 0.02, 'metres fore and aft, in PLAN, + forward', 'len');
  num('wing turn', 'wregRot', -0.6, 0.6, 0.01, 'radians');

  // ---- THE MARKING KIT (G162) --------------------------------------------
  // Three layers, each its own <details>, and every row GENERATED from
  // AERO_KIT's own table rather than typed out here. That is not tidiness: a
  // pattern declares its two knobs' names, ranges and defaults and its colour
  // slots' names, so a pattern that arrives without them cannot get a panel,
  // and a panel cannot go on offering a knob a pattern stopped having.
  //
  // THE KIT IS FIRST IN THE PAINT ORDER and LAST-BUT-ONE in the panel, which
  // is deliberate: the registration is the row people open this panel for, and
  // the image channels below are the ones almost nobody uses.
  // ---- LIVERY-TEXT (9 Nov): THE LETTERING - six pieces, a name, a slogan ------------------------------------------
  // the user's answers: one line, 24 characters, no curve; the livery layer's placement; both sides or one; an outline
  // offered, off; real bold and italic where the face has them, and a slant. Each piece its own <details>.
  DECG.cur = 'txt';
  // LIVERY-10: a piece the panel does not offer says so in data-off; the editor's applyVis, which writes every row's display
  // after this, reads it
  const offered = (det, yes) => { if (yes) delete det.dataset.off; else det.dataset.off = '1'; det.style.display = yes ? '' : 'none'; };
  if (A.AERO_TXT_N && A.AERO_TXT_LDEF) {
    for (let ti = 1; ti <= A.AERO_TXT_N; ti++) {
      const q = 't' + ti;
      const det = document.createElement('details');
      det.dataset.g = 'lettering/' + ti; det.dataset.dec = 'txt';
      const sum = document.createElement('summary');
      det.appendChild(sum); body.appendChild(det);
      const say = () => {
        const on = !!DEC[q + 'On'], t = String(DEC[q + 'Txt'] || '').trim();
        sum.textContent = 'text ' + ti + ' — ' + (on && t ? '“' + t + '”' : t ? 'off' : 'empty');
        sum.style.opacity = on && t ? '' : '.55';
      };
      DEC_RELOAD.push(say);
      // LIVERY-10: four are offered; 5 and 6 are there on a build that wears them (asked when a build loads, so a line
      // switched off keeps its rows while you work)
      const offer = () => offered(det, ti <= (A.AERO_TXT_OFFER || 6) || DEC[q + 'On'] || String(DEC[q + 'Txt'] || '').trim());
      offer(); DEC_RELOAD.push(offer);
      flag('on', q + 'On', 'letter this line onto the aeroplane', say, det);
      {
        const d = row('text', 'one line, up to ' + (A.AERO_TXT_MAX || 24) + ' characters - a name, a slogan', det);
        const i = document.createElement('input');
        i.type = 'text'; i.maxLength = A.AERO_TXT_MAX || 24; i.style.flex = '1'; i.spellcheck = false;
        i.value = DEC[q + 'Txt'] || '';
        // (a repaint per keystroke, as the registration's: no rebuild - the text is a page of the atlas)
        i.oninput = () => {
          DEC[q + 'Txt'] = A.aeroTxtClean ? A.aeroTxtClean(i.value) : i.value.slice(0, 24);
          if (i.value && !DEC[q + 'On']) { DEC[q + 'On'] = 1; if (SYNC[q + 'On']) SYNC[q + 'On'](); }   // typing is asking for it
          say(); for (const f of TXT_LOOK) f(); decSavePrefs(); applyDecals(); draw();
        };
        d.appendChild(i);
        SYNC[q + 'Txt'] = () => { i.value = DEC[q + 'Txt'] || ''; };
        DEC_RELOAD.push(SYNC[q + 'Txt']);
      }
      txtRows(q, det, false);
      {   // the ink: null follows the trim, as the registration's (double-click the label to follow again)
        const d = row('ink', 'the letters. Unset they follow the aeroplane trim colour - double-click the label to go back to following', det);
        const c = document.createElement('input'); c.type = 'color'; c.style.flex = 'none';
        wellRecent(c);
        const cur = () => { if (DEC[q + 'Col'] != null) return DEC[q + 'Col'];
          try { const S = window.GARAGE_SPEC && window.GARAGE_SPEC.get(); if (S && S.paint) return S.paint.trim; } catch (e) {}
          return 0x1b3a5c; };
        const paint = () => { c.value = '#' + (cur() >>> 0).toString(16).padStart(6, '0'); };
        paint();
        c.oninput = () => { DEC[q + 'Col'] = parseInt(c.value.slice(1), 16); decSavePrefs(); applyDecals(); draw(); };
        const k = d.querySelector('span.k');
        if (k) { k.style.cursor = 'pointer'; k.ondblclick = () => { DEC[q + 'Col'] = null; paint(); decSavePrefs(); applyDecals(); draw(); }; }
        d.appendChild(c); SYNC[q + 'Col'] = paint; DEC_RELOAD.push(paint);
      }
      num('height', q + 'H', 0.05, 1.20, 0.01, 'metres - the letters\' height; the width follows the face', null, det);
      num('station', q + 'L', -1.0, 6.0, 0.05, 'metres AFT of the firewall', 'len', det);
      num('height on side', q + 'C', -1.2, 1.2, 0.02, 'metres around the section from the waist rail, + upward', 'up', det);
      num('turn', q + 'Rot', -0.6, 0.6, 0.01, 'radians', null, det);
      num('metallic', q + 'Metal', 0, 1, 0.02, 'metal flake in the letters', null, det);
      pick('goes on', q + 'Tgt',
           ['the fuselage', 'the flying surfaces', 'both', 'the body & the tail',
            'the wings', 'the tail', 'the fin', 'the stabiliser'],
           'the surfaces the line lands on - as a livery layer', null, det);
      pick('projected as', q + 'Mode', MODE_NAMES, MODE_HELP,
           (was, now) => decReframe(was, now, { l: q + 'L', c: q + 'C' }), det);
      say();
    }
  }

  DECG.cur = 'kit';
  if (A.AERO_KIT && A.AERO_KIT_LAYERS) {
    const KIT = A.AERO_KIT;
    const patOf = key => KIT[Math.max(0, Math.min(KIT.length - 1,
                           Math.round(+DEC[key] || 0)))];
    const hexOf = v => '#' + ((v == null ? 0 : v) >>> 0).toString(16)
                              .padStart(6, '0');
    const kkey = j => A.aeroKitKey ? A.aeroKitKey(j) : 'PQRS'[j];
    for (let li = 1; li <= A.AERO_KIT_LAYERS; li++) {
      const q = 'm' + li;
      const det = document.createElement('details');
      det.dataset.g = 'livery/' + li;
      det.dataset.dec = 'kit';
      const sum = document.createElement('summary');
      det.appendChild(sum); body.appendChild(det);
      // WHAT THE PATTERN CHANGES, collected rather than chased: a colour slot
      // that has to relabel, a knob that has to re-range, a help string that
      // has to follow. One list, one call, and no row can be forgotten in the
      // handler of a pattern added later.
      const refresh = [];
      const say = () => {
        const on = !!DEC[q + 'On'];
        sum.textContent = 'livery ' + li + ' — ' +
          (on ? patOf(q + 'Pat').name : 'off');
        sum.style.opacity = on ? '' : '.55';
      };
      const redo = () => { for (const f of refresh) f(); say(); };
      DEC_RELOAD.push(redo);

      flag('on', q + 'On', 'paint this layer onto the aeroplane',
           () => { if (DEC[q + 'On']) det.open = true; redo(); }, det);
      const pd = pick('pattern', q + 'Pat', KIT.map(k => k.name), '',
        () => {
          // THE KNOBS ARE CLEARED, NOT CARRIED. 8 squares and a 0.08 bend are
          // not the same number wearing two labels, and a knob carried across
          // a pattern change is how a chequer becomes a one-square sweep.
          // null is "this pattern's own default", which is the only thing a
          // shared value can honestly mean here.
          DEC[q + 'P'] = null; DEC[q + 'Q'] = null;
          DEC[q + 'R'] = null; DEC[q + 'S'] = null;
          // LIVERY-STROKE: and the knobs past the fourth, and the formula (a stroke's own)
          for (let j = 4; j < (A.AERO_KIT_KNOBS || 4); j++) DEC[q + 'K' + j] = null;
          if ((q + 'Fx') in DEC) DEC[q + 'Fx'] = '';
          // G2870: a fade or a sunburst is meant edge to edge of a SURFACE,
          // so it arrives fitted to the one it goes on (untick FIT to place
          // it by hand). The stripes keep whatever placement they had.
          // (LIVERY-5: a flag keeps its hand placement - `fit: 0`; a pattern's ground arrives transparent - `clr0`)
          if (patOf(q + 'Pat').asp && patOf(q + 'Pat').fit !== 0) DEC[q + 'Fit'] = 1;
          if (patOf(q + 'Pat').clr0 != null) DEC[q + 'Clr'] = patOf(q + 'Pat').clr0;
          // THE SHARK MOUTH (21 Dec): a pattern may arrive with its own colours and size (`pick`: the user's "Warbird,
          // shark mouth" - black, red and white at a P-40's size), sized and moved by hand after like any layer
          const pk = patOf(q + 'Pat').pick;
          if (pk) for (const f in pk) if ((q + f) in DEC) DEC[q + f] = pk[f];
          redo();
        }, det);
      refresh.push(() => {
        const k = pd.querySelector('span.k'), pat = patOf(q + 'Pat');
        if (k) k.title = pat.help || pat.name;
      });

      // the colour slots the CURRENT pattern actually has: a cheat line takes
      // a band and a keyline, a twin stripe takes three, and a slot a pattern
      // does not read is hidden rather than greyed — there is no colour there
      // to be disabled.
      const kwell = (slot, key) => {
        const d = row('', '', det);
        const kk = d.querySelector('span.k');
        const c = document.createElement('input');
        c.type = 'color'; c.style.flex = 'none';
        wellRecent(c);                                   // G156
        c.value = hexOf(DEC[key]);
        // G2870 TRANSPARENT IS A COLOUR YOU CAN PICK: a tick beside the well,
        // one bit of the layer's Clr per slot. Picking a colour in the well
        // un-ticks it — a builder who reaches for a colour wants that colour.
        const bit = 1 << slot;
        const tl = document.createElement('label');
        tl.style.cssText = 'flex:none;display:inline-flex;align-items:center;' +
          'gap:3px;margin-left:6px;font-size:11px;opacity:.85';
        tl.title = 'transparent — this colour is left out, and the paint ' +
          'below shows through';
        const tc = document.createElement('input'); tc.type = 'checkbox';
        tc.dataset.clr = q + slot;
        tl.appendChild(tc); tl.appendChild(document.createTextNode('transparent'));
        const clrOn = () => !!((+DEC[q + 'Clr'] || 0) & bit);
        const look = () => { tc.checked = clrOn(); c.style.opacity = tc.checked ? '.3' : ''; };
        tc.onchange = () => {
          const v = (+DEC[q + 'Clr'] || 0) & 7;
          DEC[q + 'Clr'] = tc.checked ? (v | bit) : (v & ~bit);
          look(); decSavePrefs(); applyDecals(); draw(); };
        c.oninput = () => { DEC[key] = parseInt(c.value.slice(1), 16);
          if (clrOn()) DEC[q + 'Clr'] = ((+DEC[q + 'Clr'] || 0) & 7) & ~bit;
          look(); decSavePrefs(); applyDecals(); draw(); };
        d.appendChild(c); d.appendChild(tl);
        refresh.push(() => {
          const pat = patOf(q + 'Pat'), nm = pat.cn && pat.cn[slot];
          d.style.display = nm ? '' : 'none';
          if (nm && kk) { kk.textContent = nm; kk.title = nm + ' — ' + pat.name; }
          c.value = hexOf(DEC[key]); look();
        });
      };
      kwell(0, q + 'A'); kwell(1, q + 'B'); kwell(2, q + 'D');

      // THE TWO KNOBS, re-ranged and relabelled from the table on every
      // pattern change. A slider that keeps 0..0.6 while the pattern under it
      // counts squares is a control that lies, and this panel has no room for
      // one: aeroKitKnob is the same clamp the drawing uses, so what the row
      // shows is what the page gets.
      // LIVERY-STROKE: a knob may declare when(values) - shown only where it means something (a stroke's steepness
      // for the exponential curve, its corner knobs once it turns) - so a knob moved re-asks every knob row
      const knobShows = [];
      const kvals = pat => (pat.k || []).map((_, jj) => A.aeroKitKnob(pat, jj, DEC[q + kkey(jj)]));
      const knob = j => {
        const key = q + kkey(j);         // G2870: up to four knobs; LIVERY-STROKE: P Q R S, then K4 .. (aeroKitKey)
        const d = row('', '', det);
        const kk = d.querySelector('span.k');
        const i = document.createElement('input');
        i.type = 'range'; i.style.flex = '1';
        const v = document.createElement('span'); v.className = 'v';
        const show = () => {
          const pat = patOf(q + 'Pat'), kd = pat.k && pat.k[j];
          if (!kd || (kd.when && !kd.when(kvals(pat)))) { d.style.display = 'none'; return; }
          d.style.display = '';
          if (kk) { kk.textContent = kd.n; kk.title = kd.n + ' — ' + pat.name; }
          i.min = kd.lo; i.max = kd.hi; i.step = kd.st;
          const cur = A.aeroKitKnob(pat, j, DEC[key]);
          i.value = cur;
          // LIVERY-5: a knob that picks (a shape, a layout, a flag) says the name, not the index
          v.textContent = kd.o && kd.o[Math.round(cur)] != null ? kd.o[Math.round(cur)]
                        : kd.st >= 1 ? String(Math.round(cur)) : cur.toFixed(2);
        };
        i.oninput = () => { DEC[key] = +i.value; for (const f of knobShows) f();
          decSavePrefs(); applyDecals(); draw(); };
        d.appendChild(i); d.appendChild(v);
        refresh.push(show); knobShows.push(show);
      };
      for (let j = 0; j < (A.AERO_KIT_KNOBS || 4); j++) knob(j);
      // LIVERY-STROKE: the width formula, typed - shown for a pattern that reads one (fx) with its curve on 'formula'.
      // aeroFxParse is the draw's own parser (a whitelist, never eval): the row says what it did not understand,
      // and a refused formula draws the linear curve
      {
        const d = row('width formula', 'a formula of t (0 at the start, 1 at the end): numbers, t, pi, e, + - * / ^, ' +
          '( ), sqrt exp sin cos log abs pow min max - e.g. t^3, sqrt(t), sin(pi*t). The width is start + (end - ' +
          'start) x f(t)', det);
        const i = document.createElement('input');
        i.type = 'text'; i.maxLength = 64; i.style.flex = '1'; i.spellcheck = false; i.placeholder = 't^2';
        const v = document.createElement('span'); v.className = 'v';
        const show = () => {
          const pat = patOf(q + 'Pat'), kv = kvals(pat), fi = (pat.k || []).findIndex(kd => kd.o === A.AERO_STROKE_CURVES);
          const on = !!pat.fx && fi >= 0 && kv[fi] != null && pat.k[fi].o[Math.round(kv[fi])] === 'formula';
          d.style.display = on ? '' : 'none';
          if (document.activeElement !== i) i.value = DEC[q + 'Fx'] || '';
          const r = A.aeroFxParse ? A.aeroFxParse(DEC[q + 'Fx'] || '') : { ok: false, err: '' };
          v.textContent = r.ok ? 'ok' : (r.err === 'empty' ? 'linear' : '?');
          v.title = r.ok ? 'understood' : (r.err === 'empty' ? 'no formula: the linear curve' : r.err + ' - drawn linear');
          i.style.outline = r.ok || r.err === 'empty' ? '' : '1px solid #c84';
        };
        i.oninput = () => { DEC[q + 'Fx'] = i.value.slice(0, 64); show(); decSavePrefs(); applyDecals(); draw(); };
        d.appendChild(i); d.appendChild(v);
        refresh.push(show); knobShows.push(show);
      }

      num('opacity', q + 'Alp', 0, 1, 0.02,
          'a transparent layer lets what is under it through — which is how ' +
          'two kit layers read as one scheme instead of two stickers',
          null, det);
      num('metallic', q + 'Metal', 0, 1, 0.02,
          'metal flake in this layer\'s paint', null, det);
      flag('mirror', q + 'Flip',
           'flip the pattern fore-and-aft. A sweep that rises AFT becomes one ' +
           'that rises FORE, and it is the same pattern either way',
           null, det);
      const fitRow = flag('fit to surface', q + 'Fit',
           'size the layer to the surface it goes on — the whole fuselage, ' +
           'the wings root to tip, the tail — and keep it fitted when the ' +
           'aeroplane changes. Off, the four sliders below place it by hand',
           () => { decFitStale = true; decFitGrey(q); }, det);
      // the pattern switch turns FIT on for a fade or a sunburst: the tick
      // has to say so, or the panel shows a hand placement that is not one
      refresh.push(() => { const c = fitRow.querySelector('input');
                           if (c) c.checked = !!DEC[q + 'Fit']; });
      num('station', q + 'L', -1.0, 6.0, 0.05,
          'metres AFT of the firewall', 'len', det);
      num('height on side', q + 'C', -1.2, 1.2, 0.02,
          'metres around the section from the waist rail, + upward', 'up', det);
      // (LIVERY-STROKE, the user 14 Dec: a bigger pattern - 6 -> 12 m, 3 -> 4 m; fit to surface already went past)
      num('length', q + 'W', 0.10, 12.0, 0.05,
          'metres the pattern is stretched over, nose to tail', 'len', det);
      num('depth', q + 'H', 0.05, 4.0, 0.02,
          'metres the pattern is stretched over, top to bottom', 'up', det);
      num('turn', q + 'Rot', -0.6, 0.6, 0.01, 'radians', null, det);
      pick('goes on', q + 'Tgt',
           ['the fuselage', 'the flying surfaces', 'both', 'the body & the tail',
            'the wings', 'the tail', 'the fin', 'the stabiliser'],
           'a kit layer lands on BOTH flanks by construction, like every ' +
           'decal in this panel', null, det);
      pick('projected as', q + 'Mode', MODE_NAMES, MODE_HELP,
           (was, now) => { decReframe(was, now, { l: q + 'L', c: q + 'C' }); showDir(); }, det);
      // TOP-DIR (24 Dec, the user): from the top, the pattern runs ACROSS the aeroplane (span-wise, every layer saved before)
      // or ALONG it (nose to tail, the left end forward as from the side). Shown only while the layer is projected from the top
      const dirRow = pick('from the top', q + 'Dir', ['across the aeroplane', 'along the aeroplane'],
           'which way the pattern runs seen from above (and below): ACROSS, span-wise, wing tip to wing tip; ALONG, nose to ' +
           'tail, its left end forward as from the side. Length is then measured the way it runs',
           () => { decFitStale = true; }, det);
      const showDir = () => { dirRow.style.display = (+DEC[q + 'Mode'] || 0) === 2 ? '' : 'none'; };
      refresh.push(showDir); showDir();
      refresh.push(() => decFitGrey(q));
      redo();
    }
  }

  // ---- THE LIVERY STICKERS (LIVERY-STICKERS, 9 Nov) ---------------------------
  // Four slots, each its own <details> like a kit layer: a mark (the twelve North Coast marks, picked from their pictures),
  // one colour (unset: the trim, like the registration's ink), a size, the livery layer's placement rows, the sides
  // and the mirror. aeroskin draws and places them (aeroVinylLayers); this panel only edits DEC's vn* rows.
  DECG.cur = 'vny';
  if (A.AERO_VINYL_MARKS && A.AERO_VINYL_N) {
    const MK = A.AERO_VINYL_MARKS;
    const mkOf = q => MK[Math.max(0, Math.min(MK.length - 1, Math.round(+DEC[q + 'Mk'] || 0)))];
    // THE PICTURES come with the marks' geometry (the lazy livery_marks.js): the buttons say the number until it lands
    const thumbs = [];
    const thumbFill = () => {
      const G = A.aeroVinylGeo && A.aeroVinylGeo();
      if (!G) return false;
      for (const t of thumbs) {
        if (t.done) continue;
        const rings = A.aeroVinylRings(G, t.mk), b = MK[t.mk].b;
        if (!rings) continue;
        const d = rings.map(r => 'M' + r.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('L') + 'Z').join('');
        t.el.innerHTML = '<svg viewBox="' + [b[0], b[1], b[2] - b[0], b[3] - b[1]].map(v => +v.toFixed(1)).join(' ') +
          '" width="30" height="30" style="display:block"><path fill="currentColor" fill-rule="evenodd" d="' + d + '"/></svg>';
        t.done = true;
      }
      return true;
    };
    for (let li = 1; li <= A.AERO_VINYL_N; li++) {
      const q = 'vn' + li;
      const det = document.createElement('details');
      det.dataset.g = 'sticker/' + li;
      det.dataset.dec = 'vny';
      const sum = document.createElement('summary');
      det.appendChild(sum); body.appendChild(det);
      const refresh = [];
      const say = () => {
        const on = !!DEC[q + 'On'];
        sum.textContent = 'sticker ' + li + ' — ' + (on ? mkOf(q).name : 'off');
        sum.style.opacity = on ? '' : '.55';
      };
      // LIVERY-10: two are offered; 3 and 4 are there on a build that wears them
      const offer = () => offered(det, li <= (A.AERO_VINYL_OFFER || 4) || DEC[q + 'On']);
      offer(); DEC_RELOAD.push(offer);
      const redo = () => { for (const f of refresh) f(); say(); };
      DEC_RELOAD.push(redo);
      flag('on', q + 'On', 'put this sticker on the aeroplane - switched on, it goes to the middle of the fuselage',
           () => { if (DEC[q + 'On']) { det.open = true; decVinylFirstPlace(q); } redo(); }, det);
      // the mark: twelve buttons, the picked one outlined
      {
        const d = row('mark', 'the twelve North Coast marks: one colour, cut from vinyl', det);
        // WS-253 (the user, 7 Dec): two lines of six marks in a one-line row (#edRows .r is 30 px) spilled over the rows under
        // it - the row grows to its grid (GARAGEBUGS-PAGE: no garage row's widget leaves its row)
        d.style.height = 'auto'; d.style.padding = '3px 0';
        const grid = document.createElement('div');
        grid.style.cssText = 'flex:1;display:grid;grid-template-columns:repeat(6,1fr);gap:3px';
        const btns = [];
        MK.forEach((m, k) => {
          const bt = document.createElement('button');
          bt.type = 'button'; bt.title = m.name; bt.dataset.mk = k;
          bt.style.cssText = 'padding:2px;min-width:0;height:36px;display:flex;align-items:center;justify-content:center;' +
            'background:transparent;color:inherit;border:1px solid rgba(127,127,127,.35);border-radius:3px;cursor:pointer';
          bt.textContent = String(k + 1);
          bt.onclick = () => { DEC[q + 'Mk'] = k; if (!DEC[q + 'On']) { DEC[q + 'On'] = 1; if (SYNC[q + 'On']) SYNC[q + 'On'](); decVinylFirstPlace(q); }
            redo(); decSavePrefs(); applyDecals(); draw(); };
          grid.appendChild(bt); btns.push(bt); thumbs.push({ el: bt, mk: k });
        });
        d.appendChild(grid);
        refresh.push(() => { const cur = Math.round(+DEC[q + 'Mk'] || 0);
          btns.forEach((bt, k) => { bt.style.outline = k === cur ? '2px solid currentColor' : ''; bt.style.opacity = k === cur ? '1' : '.7'; }); });
        SYNC[q + 'Mk'] = () => redo();
      }
      // the colour: unset follows the trim, as the registration's ink does; double-click the label to follow again
      {
        const d = row('colour', 'the vinyl\'s colour. Unset it follows the aeroplane\'s trim — double-click the label to go back to following', det);
        const c = document.createElement('input');
        c.type = 'color'; c.style.flex = 'none';
        wellRecent(c);
        const cur = () => {
          if (DEC[q + 'Col'] != null) return DEC[q + 'Col'];
          try { const S = window.GARAGE_SPEC && window.GARAGE_SPEC.get(); if (S && S.paint && S.paint.trim != null) return S.paint.trim; } catch (e) {}
          return 0x1b3a5c;
        };
        const paint = () => { c.value = '#' + (cur() >>> 0).toString(16).padStart(6, '0'); };
        paint();
        c.oninput = () => { DEC[q + 'Col'] = parseInt(c.value.slice(1), 16); decSavePrefs(); applyDecals(); draw(); };
        const k = d.querySelector('span.k');
        if (k) { k.style.cursor = 'pointer'; k.ondblclick = () => { DEC[q + 'Col'] = null; paint(); decSavePrefs(); applyDecals(); draw(); }; }
        d.appendChild(c);
        refresh.push(paint);
      }
      num('size', q + 'H', 0.05, 1.5, 0.01, 'metres — the mark\'s height; its width follows the mark', null, det);
      num('station', q + 'L', -1.0, 6.0, 0.05, 'metres AFT of the firewall', 'len', det);
      num('height on side', q + 'C', -1.2, 1.2, 0.02,
          'metres around the section from the waist rail, + upward', 'up', det);
      num('turn', q + 'Rot', -3.15, 3.15, 0.01, 'radians', null, det);
      pick('sides', q + 'Side', A.AERO_VINYL_SIDES || ['both sides', 'the right side only', 'the left side only'],
           'both flanks, or one: the right is the pilot\'s right', null, det);
      flag('mirror on the left', q + 'Mir',
           'the left flank wears the mirror image, so the mark faces the same way (to the nose, say) on both sides', null, det);
      pick('goes on', q + 'Tgt',
           ['the fuselage', 'the flying surfaces', 'both', 'the body & the tail',
            'the wings', 'the tail', 'the fin', 'the stabiliser'],
           'where the sticker may land; a sticker is vinyl, so it skips the floats like the registration', null, det);
      pick('projected as', q + 'Mode', MODE_NAMES, MODE_HELP,
           (was, now) => decReframe(was, now, { l: q + 'L', c: q + 'C' }), det);
      redo();
    }
    // WS-253b (the user, 7 Dec: "I don't wanna see numbers, I wanna see the icons"): the pictures go in once the buttons
    // exist - this ran before the slots were made, so with the marks' geometry already loaded it filled an empty list,
    // never asked again, and every button said its number for good
    if (!thumbFill() && typeof window !== 'undefined' && typeof window.FLYDIY_LAZY === 'function')
      try { window.FLYDIY_LAZY('livery_marks').then(() => { thumbFill(); if (A.aeroVinylReady) A.aeroVinylReady(); draw(); }); } catch (e) {}
  }

  // THE CERTIFICATION STICKERS (G208.2, the user: "we should be able to
  // choose where certification stickers are applied, and maybe move them
  // manually a little (like the fuel tanks, default section + manual fine
  // tuning)"). A place from stickers.js's own table, then metres of fine
  // tuning off that place's station — the tank's bay-plus-offset grammar.
  DECG.cur = 'stk';
  const STK = (window.STICKERS && window.STICKERS.PLACES) || [];
  flag('stickers shown', 'stkOn',
       'the bench\'s certification roundels, one per passed test; off hides them');
  pick('stickers go on', 'stkPlace', STK.map(p => p.name),
       'the place the strip is worn — its own station and height; the two rows below fine-tune from there');
  num('stickers along', 'stkL', -3.0, 3.0, 0.02, 'metres fore (-) or aft (+) of the place\'s own station', 'len');
  num('stickers up', 'stkC', -1.0, 1.0, 0.02, 'metres below (-) or above (+) the place\'s own height', 'up');
  num('sticker size', 'stkSize', 0.06, 0.30, 0.01, 'the roundel\'s diameter, metres (120 mm is a real placard)');
  num('stickers turn', 'stkRot', -0.6, 0.6, 0.01, 'radians');
  // WS-071 (the user: "too much spacing between them ... options to move them and dispose them better"): the gap, and the
  // rows - on the fin, auto fits the block on the faces that take the marking (one row, else two, else three)
  num('sticker spacing', 'stkGap', 0, 0.06, 0.005, 'the gap between two roundels, metres', 'len');
  pick('sticker rows', 'stkRows', ['auto (fit the fin)', 'one row', 'two rows', 'three rows'],
       'how the roundels are laid out; auto keeps every one on the fin, never past its edge');
  // A9: THE MASTER — the AIRWORTHY roundel the whole certificate earns
  flag('master sticker shown', 'mstOn',
       'the AIRWORTHY roundel — worn when the bench check, the wing loading and the test flight are all held; off hides it');
  pick('master goes on', 'mstPlace', ((window.STICKERS && window.STICKERS.MASTER_PLACES) || STK).map(p => p.name),
       'the place the master is worn — in the sticker row (its first roundel, the default), or a place of its own: its station and height, the two rows below fine-tune from there');
  num('master along', 'mstL', -3.0, 3.0, 0.02, 'metres fore (-) or aft (+) of the station of the place', 'len');
  num('master up', 'mstC', -1.0, 1.0, 0.02, 'metres below (-) or above (+) the height of the place', 'up');
  num('master size', 'mstSize', 0.06, 0.60, 0.01, 'the diameter of the roundel, metres (in the sticker row it takes the row\'s size)');
  num('master turn', 'mstRot', -0.6, 0.6, 0.01, 'radians');
  // THE SPINNER'S SPIRAL (G345.1, the user: "the nose cone option to draw
  // the little typical spiral and choose its colour"). Painted by the
  // weathering module in the cone's own polar frame, so it turns with it.
  DECG.cur = 'spiral';
  flag('spinner spiral', 'spiralOn', 'one stroke from the tip, widening to the base — the classic mark that shows the propeller is turning');
  {
    const d = row('spiral colour', 'unset it is white; double-click the label to go back to white');
    const c = document.createElement('input');
    c.type = 'color'; c.style.flex = 'none';
    wellRecent(c);
    const paint = () => { c.value = '#' + ((DEC.spiralCol != null ? DEC.spiralCol : 0xffffff) >>> 0).toString(16).padStart(6, '0'); };
    paint();
    c.oninput = () => { DEC.spiralCol = parseInt(c.value.slice(1), 16); decSavePrefs(); applyDecals(); draw(); };
    const k = d.querySelector('span.k');
    if (k) { k.style.cursor = 'pointer'; k.ondblclick = () => { DEC.spiralCol = null; paint(); decSavePrefs(); applyDecals(); draw(); }; }
    d.appendChild(c);
  }
  pick('spiral hand', 'spiralHand', ['one way', 'the other'], 'which way the stroke winds');
  num('spiral pitch', 'spiralPitch', 0.03, 0.30, 0.005, 'metres of radius per turn — smaller winds tighter');
  num('spiral width', 'spiralW', 0.05, 0.60, 0.01, 'the stroke\'s width at the base, as a fraction of one turn');

  // WHAT A SLIDER MAY REACH IS THE AEROPLANE'S OWN SIZE. The image width was
  // capped at a literal 4.0 m — the user: "the image max width is
  // insufficient to cover the full plane" — and 4 m is a number that was
  // right for one aeroplane. These bounds are re-read from the build's own
  // extent on every rebuild, so a 16 m biplane and a 6 m single-seater each
  // get a slider that reaches their own tips.
  decApplyRanges = () => {
    for (const r of ranged) {
      const m = Math.max(r.lo + 0.1, +(decSpan[r.span] * 1.1).toFixed(2));
      r.i.max = m;
      if (+r.i.min < 0) r.i.min = -m;
    }
  };
  decApplyRanges();

  // QOL 2 / WS-050 / WS-093 (2 Dec, the user via A0: "projection type at the TOP; the drop shadow in its own group,
  // separate from the registration and the other params (position -> size -> detail)"): THE ROWS IN READING ORDER, set
  // after the panel is built (the rows' own wiring - the locks, the syncs, the greys - is untouched; only their place
  // moves). Every block: what it is (its first row), then where it is projected ('goes on', 'projected as'); the
  // registration then its position (station, height on side, turn), then its size (height, width, the lock), then the
  // detail as before; the drop shadow's three rows are their own block ('shd': the FINISH view's own heading).
  {
    const labOf = e => { const k = e && e.querySelector && e.querySelector(':scope > span.k'); return k ? k.textContent : null; };
    const after = (at, labs, pool) => {
      for (const l of labs) { const e = pool.find(x => labOf(x) === l); if (e && e !== at) { at.after(e); at = e; } }
      return at;
    };
    // the registration: its rows sit on the panel's body, tagged 'reg'
    const reg = [...body.children].filter(e => e.dataset && e.dataset.dec === 'reg');
    const head = reg.find(e => labOf(e) === 'registration');
    if (head) after(head, ['goes on', 'projected as', 'station', 'height on side', 'turn', 'height', 'width', 'lock ratio'], reg);
    const shd = ['drop shadow', 'shadow right', 'shadow down'].map(l => reg.find(e => labOf(e) === l)).filter(Boolean);
    const wingTop = reg.find(e => labOf(e) === 'on the wing top');
    for (const e of shd) { e.dataset.dec = 'shd'; if (wingTop) wingTop.before(e); }
    // every layer's own group (the lettering, the kit's layers, the stickers): its projection after its first row
    for (const det of body.querySelectorAll('details')) {
      const rows = [...det.children].filter(e => e.classList && e.classList.contains('r'));
      if (rows.length > 2) after(rows[0], ['goes on', 'projected as'], rows);
    }
  }
}

function buildMatPanel() {
  const A = AK();
  if (!A) return;
  buildDecPanel();
  if (!matPanel) {
    matPanel = document.createElement('details');
    matPanel.dataset.g = 'materials';
    matPanel.innerHTML = '<summary>materials</summary>';
    matPanelBody = document.createElement('div');
    matPanel.appendChild(matPanelBody);
    ui.insertBefore(matPanel, lg);
  }
  // only rebuild the DOM when the section list actually changes: this runs
  // after every build, and a slider drag must not rebuild a panel of selects
  // under the user's cursor
  const names = Object.keys(matSurf).sort();
  // ...then the LAYER sections this build actually drew (secMat's stamps),
  // after the cage's own. The signature carries each one's RESOLVED
  // auto-finish and its source — an override on `body` must relabel every
  // `auto (follows …)` under it — but never a tint: a colour drag must not
  // rebuild DOM under an open native picker (syncMatPanel covers the wells).
  const live = Object.keys(SEC_LIVE).sort();
  // (G2750: + the canopy mode - the waistband row's LABEL is the bubble's 'canopy sill band')
  const sig = names.join(',') + '|' + consOf() + '|' + (+P.canopy === 3 ? 'bub|' : '') +
    live.map(n => { const r = secResolveAuto(n);
                    return n + ':' + r.fin + ':' + (r.src || ''); }).join(',');
  if (sig === matPanelSig) { syncMatPanel(); return; }
  matPanelSig = sig;
  matPanelBody.textContent = '';
  matPanelSync = [];
  const cons = consOf();
  const mkRow2 = (label, title) => {
    const d = document.createElement('div'); d.className = 'r';
    const k = document.createElement('span');
    k.className = 'k'; k.textContent = label; k.title = title || label;
    d.appendChild(k); matPanelBody.appendChild(d); return d;
  };
  const head = mkRow2('construction', 'the skin material every section ' +
    'inherits its finish from (the "3b interior" construction row)');
  // DERIVED, not chosen: this row READS OUT the construction the sections
  // inherit from. The game's FINISH view shows the `intCons` row itself and
  // skips this one — two rows labelled `construction`, one of them dead, is
  // worse than either alone. The bench keeps it: there is no other row there
  // that says which AEROSKIN construction the intent resolved to.
  head.dataset.matHead = 'derived';
  const hv = document.createElement('span');
  hv.className = 'v'; hv.textContent = cons;
  head.appendChild(hv);
  // THE CONDITION DIAL (G70). One row, above the section list, because it is
  // a property of the AEROPLANE and not of any section — and because every
  // placement under it is derived, there is nothing else to expose.
  {
    // G345: FOUR ROWS, one per macro. Each is a UNIFORM — the row writes the
    // module and draws; nothing is rebuilt (the condition dial used to cost
    // a full build per notch). The words are the user's own groupings.
    for (const k of WEAR_KEYS) {
      const d = mkRow2(WEAR_LABEL[k], WEAR_TIP[k]);
      d.dataset.matHead = '1';
      d.dataset.weather = k;
      const i = document.createElement('input');
      i.type = 'range'; i.min = 0; i.max = 1; i.step = 0.02;
      i.value = WEAR[k]; i.style.flex = '1';
      const v = document.createElement('span');
      v.className = 'v';
      const say = x => x < 0.02 ? 'none' : x < 0.35 ? 'a little' : x < 0.7 ? 'some' : 'a lot';
      v.textContent = say(+WEAR[k]);
      i.oninput = () => {
        WEAR[k] = +i.value; v.textContent = say(+i.value);
        aeroSavePrefs();
        try { applyWeather(); } catch (e) { console.error('weather:', e); }
        draw();
      };
      d.appendChild(i); d.appendChild(v);
    }
  }
  // ---- THE BASE COLOUR (G214, the user: "a macro base color in the plane
  // livery, that sets all the fuselage pieces to a single color, including
  // the rings, the pillars, the cowl, etc") -------------------------------
  // ONE pick writes every exterior cage section's tint (skin, rail and
  // pillar roles) and CLEARS the overrides on the layer parts that wear
  // their parent (the cowl, the struts, the fairings, the fittings) and on
  // the soft-pinned hardware (the hinges, 2026-09-13), so they follow the
  // body from here. The per-section wells below still override
  // afterwards; the wing and the tail keep their own colours (G1320: a
  // layer part that held the old base was wearing it, and follows on).
  //
  // G468 (playtest item 129, the user on the birdman: "the individual
  // settings of the parts should take precedence over the overall
  // colour"): a base pick reaches only the sections that were FOLLOWING
  // it. Before, every exterior section and every parent-wearing part was
  // overwritten on each pick, so a red waistband or a black cowl chosen
  // by hand was wiped the moment the base moved. Now a section keeps its
  // own value when it differs from the base the pick REPLACES (the value
  // the previous pick wrote, or the finish's own base when nothing was
  // written): equal = it was following, and follows on; different = the
  // user's own, kept. The picker fires per notch, so the base it replaces
  // is always the last notch's — a following section never falls behind.
  // The same rule for the base metallic and the base roughness.
  // G2750 (the user, 11 Oct: "changing the global paint again should just
  // plain repaint the aircraft"): WITHDRAWN for what the base covers — every
  // exterior cage section (skin, rail bands, frame bands), every part that
  // wears the body, and (the user: "include wings and tail too") the wings
  // and the tail take the pick, a hand colour too. See aeroBaseReach.
  //
  // `reach(map, prev, next, secs)`: for every exterior cage section and
  // every parent-wearing / soft-pinned layer part, write `next` (or delete,
  // when `next` is the neutral) if the entry is unset or equals `prev`;
  // leave it when it is the user's own.
  // G1320: the reach lives in AEROSKIN now (pure, gated by node) and
  // carries the layer sections that wore the base too — the rudder, the
  // wing, the tips — see aeroBaseReach
  // G3541: an open fuselage (no skin) shows its truss - the pick repaints it too
  const baseReach = (map, prev, next, neutral, eq) =>
    A.aeroBaseReach(map, prev, next, neutral, eq, names, { open: P.skinOn != null && !+P.skinOn });
  {
    const d = mkRow2('base colour', 'one colour for the whole aircraft — ' +
      'the skin, the rings, the bands and pillars, the nose deck, the cowl, ' +
      'the wings, the tail, the struts, the fairings and the fittings, in one ' +
      'pick (a colour set by hand is repainted too; the markings are not ' +
      'paint and stay); the wells below still override a section afterwards');
    d.dataset.matHead = '1';
    const c = document.createElement('input');
    c.type = 'color'; c.style.flex = 'none';
    wellRecent(c);
    const cur = () => {
      const t = secTint.body != null ? secTint.body
        : A.AERO_FINISH[secFin.body || A.aeroFinishFor('body', cons)].base;
      return '#' + (t >>> 0).toString(16).padStart(6, '0');
    };
    c.value = cur();
    matPanelSync.push(() => { if (document.activeElement !== c) c.value = cur(); });
    c.oninput = () => {
      const v = parseInt(c.value.slice(1), 16);
      // the base this pick replaces: what the body wears now (its override,
      // else its finish's base) — a section equal to it was following
      const prev = secTint.body != null ? secTint.body
        : A.AERO_FINISH[secFin.body || A.aeroFinishFor('body', cons)].base;
      baseReach(secTint, prev, v, null, (a, b) => (a >>> 0) === (b >>> 0));
      secTint.body = v;
      aeroSavePrefs(); repaint();
    };
    d.appendChild(c);
    // G215: THE BASE PAINT'S METAL, the same reach as its colour — every
    // exterior cage section, and the layer parts that wear the parent
    const dm = mkRow2('base metallic', 'metal flake in the whole fuselage\'s ' +
      'paint — 0 plain, 1 all flake; the per-section rows still override');
    dm.dataset.matHead = '1';
    const im = document.createElement('input');
    im.type = 'range'; im.min = '0'; im.max = '1'; im.step = '0.02';
    im.value = String(secMetal.body != null ? secMetal.body : 0);
    im.style.flex = '1';
    const vm = document.createElement('span');
    vm.className = 'v'; vm.textContent = (+im.value).toFixed(2);
    im.oninput = () => {
      const x = +im.value; vm.textContent = x.toFixed(2);
      const prev = secMetal.body != null ? secMetal.body : null;   // unset = 0, the neutral
      baseReach(secMetal, prev, x <= 0 ? null : x, 0, (a, b) => Math.abs(a - b) < 1e-6);
      if (x <= 0) delete secMetal.body; else secMetal.body = x;
      aeroSavePrefs(); repaint();
    };
    dm.appendChild(im); dm.appendChild(vm);
    // G316 (the user: "we need both base metallic and base roughness for the
    // master paint"): THE BASE PAINT'S ROUGHNESS, the same reach — a
    // multiplier on every exterior section's finish (1 = as designed), and
    // the parent-wearing layer parts cleared to follow
    const dr = mkRow2('base roughness', 'multiplies the finish’s own roughness ' +
      'over the whole fuselage — 0.05 mirror-gloss, 1 as designed, 4 chalk; ' +
      'the per-section rows still override');
    dr.dataset.matHead = '1';
    const ir = document.createElement('input');
    ir.type = 'range'; ir.min = '0.05'; ir.max = '4'; ir.step = '0.05';
    ir.value = String(secRough.body != null ? secRough.body : 1);
    ir.style.flex = '1';
    const vr = document.createElement('span');
    vr.className = 'v'; vr.textContent = (+ir.value).toFixed(2);
    ir.oninput = () => {
      const x = +ir.value; vr.textContent = x.toFixed(2);
      const prev = secRough.body != null ? secRough.body : null;   // unset = 1, the neutral
      baseReach(secRough, prev, Math.abs(x - 1) < 1e-6 ? null : x, 1, (a, b) => Math.abs(a - b) < 1e-6);
      if (Math.abs(x - 1) < 1e-6) delete secRough.body; else secRough.body = x;
      aeroSavePrefs(); repaint();
    };
    dr.appendChild(ir); dr.appendChild(vr);
  }
  // ---- THE GLAZING, once for every pane (G113.2) -------------------------
  // The user asked for "a lot more options" on the glass and named most of
  // them. These are the CONDITION of the glazing — one windscreen and one
  // skylight on the same aeroplane are the same glass cut twice — while the
  // TINT stays per-pane, on the section rows below.
  //
  // WHAT r128 ACTUALLY ALLOWS decided the list. Transparency and reflection
  // are real material fields; the scratches, the wiper arc, the grime and the
  // rainbow are drawn analytically in AEROGLASS_HOOK, because this release's
  // MeshPhysicalMaterial has no `iridescence` and no `thickness` on this path
  // and a downloaded scratch map would be the only bitmap in a material
  // system whose every other sheet is baked at runtime.
  {
    const gr = (lab, key, lo, hi, step, title) => {
      const d = mkRow2(lab, title);
      // matHead '1' is "this row is the AEROPLANE'S, not a section's" —
      // the same tag the condition dial carries, and what G104's finish view
      // collects onto the root. A row with neither this nor a `data-sec`
      // belongs to no bucket and is silently dropped, which is exactly what
      // happened to the first cut of these.
      d.dataset.matHead = '1';
      // ...and `glaze` besides (2026-08-31, the user editing the windshield:
      // "I don't have any material options like alpha, reflectivity" — they
      // were on the ROOT only). The finish view uses this to bring the
      // shared dials along wherever a GLASS section's part is selected: one
      // set of rows, borrowed, never a second home.
      d.dataset.glaze = '1';
      const i = document.createElement('input');
      i.type = 'range'; i.min = lo; i.max = hi; i.step = step;
      i.value = GLASS[key]; i.style.flex = '1';
      const v = document.createElement('span');
      v.className = 'v'; v.textContent = (+GLASS[key]).toFixed(2);
      i.oninput = () => { GLASS[key] = +i.value;
        v.textContent = (+i.value).toFixed(2);
        aeroSavePrefs(); build(); };
      d.appendChild(i); d.appendChild(v);
    };
    gr('glazing: clarity', 'opacity', 0.05, 1, 0.01,
       'how much of the pane you see THROUGH — the view alpha still wins ' +
       'when it is asking for less, because that is a way of looking');
    gr('glazing: handling', 'touch', 0, 1, 0.02,
       'the smear hands, cuffs and a cloth leave — a ROUGHNESS with no ' +
       'relief at all, and the pane goes rougher toward its frame with it');
    gr('glazing: edge grime', 'grime', 0, 1, 0.02,
       'dirt gathering toward the frame, measured from the PANE own extent ' +
       'so it does not move when the camera does');
    gr('glazing: reflections', 'refl', 0, 2, 0.05,
       'x the mood own environment strength, folded into the base so the ' +
       'two do not fight');
    gr('glazing: rainbow', 'rainbow', 0, 1, 0.02,
       'thin-film flare at the limb. An EFFECT, not physics: r128 has no ' +
       'iridescence and this is a Fresnel-driven hue rather than a film');
  }
  // ---- THE MATERIAL LAB (G206) --------------------------------------------
  // The user: "it would be good to have an editor to these parameters (right
  // now I can't access this layer)". ONE row element holding its own small
  // panel, so the finish view carries it as one block (data-lab) without
  // partitioning its innards. Everything in it writes the LIVE tables
  // through AEROSKIN's lab and never the spec — aeroskin.js, THE MATERIAL
  // LAB. The per-section dials below multiply whatever the lab says.
  if (A.aeroLabSet) {
    const d = mkRow2('material lab', 'the designer bench over the finish, ' +
      'construction and glazing tables — live, kept as deviations in this ' +
      'browser, exported as JSON to paste back into the table. Nothing ' +
      'here is saved with the aeroplane; the per-section dials multiply it');
    d.dataset.matHead = '1'; d.dataset.lab = '1';
    d.style.flexWrap = 'wrap'; d.style.alignItems = 'flex-start';
    const box = document.createElement('div');
    box.style.cssText =
      'flex:1 1 100%;display:flex;flex-direction:column;gap:2px;';
    d.appendChild(box);
    labRender(box);
  }
  // G365: THE DASH ROWS SAY WHAT THEY ARE. The section keys are the
  // cage's own words; these two are the ones a builder looks for by what
  // they see, so they wear a label — and their finish select opens on what
  // a dash is made of (DASH_HEAD, as optgroups), the rest under "other".
  // (T2.1: the pillar sections are the FRAMES' bands — named as such; the
  // raw 'pillarWindow' row was the playtest's "pillar window slider that
  // does nothing": it is a finish row, not a control)
  const SEC_LABEL = { dashFace: 'instrument facia', dash: 'glareshield & shell',
    pillarFront: 'nose frame band', pillarWindow: 'windscreen frame band',
    pillarCabin: 'cabin frame band', pillarPassenger: 'passenger frame band',
    pillarTaper: 'boom frame band', pillarTail: 'tail frame band',
    drawnPane: 'drawn windows (the panes)', reveal: 'window reveals', wheelWell: 'wheel wells',
    // G2750 (the user: "a dark part around the cockpit ... that can't be accessed using the finish editor"): the three
    // rails' strips by what they are on screen - and the waist one by what a BUBBLE makes of it, the band the canopy
    // re-sizes under its seam (cageCanopy) all round the cockpit; the stock Cub's black waist stripe rides into
    // every build made from it, and on a bubble it is that dark surround
    waistband: +P.canopy === 3 ? 'canopy sill band' : 'waist band',
    ceilingLoop: 'roof rail band', floorLoop: 'floor rail band',
    bulkTrim: 'aft wall upper panel', baggage: 'cargo net / sling',
    headliner: 'headliner', cabWall: 'upper wall trim' };
  const DASH_HEAD = [
    ['woods',    ['walnut', 'walnutFig', 'maple', 'spruce', 'ply']],
    ['alloys',   ['panelMetal', 'bareAlu', 'sillAlu', 'alclad', 'castAlu', 'chrome', 'bronze', 'copper']],
    ['leathers', ['leather', 'leatherDark', 'pleatLeather', 'hide']],
    ['plastics', ['plastic', 'plasticGrn', 'plasticWorn', 'plasticScr', 'rubberGrip']],
  ];
  for (const nm of names.concat(live)) {
    const isGlass = A.AERO_GLASS.has(nm);
    // a LAYER section's auto is the walked chain, not the role table: the
    // wing follows the fuselage's own choices before the construction
    const lay = A.AERO_SEC && A.AERO_SEC[nm] ? secResolveAuto(nm) : null;
    const derived = lay ? lay.fin : A.aeroFinishFor(nm, cons);
    const row = mkRow2(SEC_LABEL[nm] || nm, isGlass ? 'glazing: its own family (transmission ' +
      '+ clearcoat), no finish to choose' : 'finish and colour for ' + (SEC_LABEL[nm] ? SEC_LABEL[nm] + ' (' + nm + ')' : nm));
    // WHICH SECTION THIS ROW IS ABOUT. The bench reads it off the label; the
    // game's FINISH view moves these rows under the PART that owns the
    // section, and a label is not something to partition a panel by.
    row.dataset.sec = nm;
    if (isGlass) {
      // A PANE TAKES A COLOUR LIKE ANYTHING ELSE (G113.2). It always could —
      // aeroGlass has had a `tint` argument since G67 — and the panel showed
      // the dead word "glass" instead, which is a read-out of a fact nobody
      // asked about. The CONDITION dials are shared and live once, at the
      // head of the glazing block below; the colour is this pane's own.
      glassWell(row, nm);
      continue;
    }
    const sfin = document.createElement('select');
    sfin.style.flex = '1';
    const o0 = document.createElement('option');
    // whose choice the auto is following: an ancestor section's override by
    // its declared label ('body' is the fuselage's own skin), else the
    // construction — the same word the cage rows always showed
    const follow = lay && lay.src
      ? 'follows ' + (lay.src === 'body' ? 'the fuselage'
          : ((A.AERO_SEC[lay.src] || {}).label || lay.src)) + ' — ' : '';
    o0.value = ''; o0.textContent = 'auto (' + follow + derived + ')';
    sfin.appendChild(o0);
    if (SEC_LABEL[nm]) {                           // G365: the curated head, then the rest
      const seen = new Set();
      const grp = (label, keys) => {
        const og = document.createElement('optgroup'); og.label = label;
        for (const k of keys) {
          if (!A.AERO_FINISH[k] || seen.has(k)) continue;
          seen.add(k);
          const o = document.createElement('option');
          o.value = k; o.textContent = A.AERO_FINISH[k].name;
          og.appendChild(o);
        }
        if (og.children.length) sfin.appendChild(og);
      };
      for (const [label, keys] of DASH_HEAD) grp(label, keys);
      grp('other', Object.keys(A.AERO_FINISH).filter(k => !seen.has(k)));
    } else
    for (const k of Object.keys(A.AERO_FINISH)) {
      const o = document.createElement('option');
      o.value = k; o.textContent = A.AERO_FINISH[k].name;
      sfin.appendChild(o);
    }
    sfin.value = secFin[nm] || '';
    sfin.onchange = () => {
      if (sfin.value) secFin[nm] = sfin.value; else delete secFin[nm];
      // T2.3 (51): a pick on the hinges flips their own row to 'own'
      // (bare steel to 'bare steel'); a cleared pick to 'as the fuselage'
      if (nm === 'ctlHinge' && P.hgFinish != null) {
        P.hgFinish = !sfin.value ? 0 : sfin.value === 'steelTube' ? 1 : 2;
        syncSliders();
      }
      aeroSavePrefs(); build();
    };
    row.appendChild(sfin);
    const col = document.createElement('input');
    col.type = 'color';
    wellRecent(col);                               // G156
    col.style.flex = 'none'; col.style.width = '30px';
    col.title = 'tint the albedo. The colour you pick is the colour you get ' +
      '(it is converted sRGB -> linear on the way to the shader)';
    // an UNSET well shows the colour the section actually wears: its own
    // tint, else the inherited one (a layer row following an ancestor),
    // else the finish's own base. Re-resolved in the closure so the sync
    // pass repaints wells whose ancestor's tint just moved.
    const wellV = () => {
      const r = A.AERO_SEC && A.AERO_SEC[nm] ? secResolve(nm) : null;
      const g0 = SEC_CTX[nm];
      return '#' + (secTint[nm] != null ? secTint[nm]
        : r && r.tint != null ? r.tint
        : (r && g0 && g0.tint0 != null) ? g0.tint0
        : A.AERO_FINISH[secFin[nm] || (r ? r.fin : derived)].base)
        .toString(16).padStart(6, '0');
    };
    col.value = wellV();
    matPanelSync.push(() => {
      if (document.activeElement !== col) col.value = wellV();
    });
    col.oninput = () => {
      secTint[nm] = parseInt(col.value.slice(1), 16);
      aeroSavePrefs(); repaint();
    };
    row.appendChild(col);
    // double-click the LABEL to drop the whole section back to its finish's
    // own numbers — the same per-row reset gesture G27 established for every
    // other row, now covering the dials below as well
    row.firstChild.style.cursor = 'pointer';
    row.firstChild.ondblclick = () => {
      delete secTint[nm]; delete secFin[nm];
      delete secTile[nm]; delete secRough[nm]; delete secNrm[nm];
      delete secWear[nm]; delete secCc[nm]; delete secField[nm];
      delete secMetal[nm]; delete secFieldL[nm];
      aeroSavePrefs(); build();
    };
    // G215: METALLIC, and it is not a multiplier — 0 is plain paint, 1 is
    // all flake — so it has its own row rather than a slot in the x-dials
    {
      const d = mkRow2('   metallic',
        'metal flake in the paint of ' + nm + ' — 0 plain, 1 all flake');
      d.className = 'r dial';
      d.dataset.sec = nm;
      const inp = document.createElement('input');
      inp.type = 'range'; inp.min = '0'; inp.max = '1'; inp.step = '0.02';
      inp.value = String(secMetal[nm] != null ? secMetal[nm] : 0);
      const v = document.createElement('span');
      v.className = 'v';
      const show = () => { v.textContent = (+inp.value).toFixed(2); };
      show();
      inp.oninput = () => {
        show();
        const x = +inp.value;
        if (x <= 0) delete secMetal[nm]; else secMetal[nm] = x;
        aeroSavePrefs(); repaint();
      };
      d.appendChild(inp); d.appendChild(v);
    }
    // THE THREE DIALS, under the section they belong to. They MULTIPLY the
    // finish's own tile, roughness and normal strength, so 1.00 is the
    // material as designed — which is why they are x and not a value, and
    // why an untouched section stores nothing at all.
    for (const [key, store, label] of [['tile', secTile, 'tile x'],
                                       ['rough', secRough, 'roughness x'],
                                       ['nrm', secNrm, 'normal x'],
                                       // G206: the clear coat and the
                                       // large-scale field, as multipliers
                                       // of the finish's own numbers
                                       ['sheen', secCc, 'sheen x'],
                                       ['field', secField, 'field x'],
                                       ['fieldL', secFieldL, 'field length x'],
                                       // the part's own CONDITION (G114):
                                       // multiplies how much of the
                                       // aeroplane's one wear dial this
                                       // part shows — 0.25 the pampered
                                       // panel, 4 the one every hand opens
                                       ['wear rate', secWear, 'wear x']]) {
      const d = mkRow2('   ' + label,
        'multiplies the finish’s own ' + key + ' for ' + nm +
        ' — 1.00 is the material as it was designed');
      d.className = 'r dial';
      d.dataset.sec = nm;
      // WEAR-TAB (2026-11-05): the wear rate is the game's WEAR view's row, not FINISH's (src/viewer/editor.js
      // renderWear), named by its surface there; the bench keeps it under its section as before
      if (store === secWear) { d.dataset.wear = '1'; d.dataset.wearOf = SEC_LABEL[nm] || ((A.AERO_SEC || {})[nm] || {}).label || nm; }
      const inp = document.createElement('input');
      // G214: the floor came down 0.25 -> 0.05 (the user, dialling a
      // fabric wing: "all sliders need to go lower")
      inp.type = 'range'; inp.min = '0.05'; inp.max = '4'; inp.step = '0.05';
      inp.value = String(store[nm] != null ? store[nm] : 1);
      const v = document.createElement('span');
      v.className = 'v';
      const show = () => { v.textContent = (+inp.value).toFixed(2); };
      show();
      inp.oninput = () => {
        show();
        const x = +inp.value;
        if (Math.abs(x - 1) < 1e-6) delete store[nm]; else store[nm] = x;
        aeroSavePrefs(); repaint();
      };
      d.appendChild(inp); d.appendChild(v);
      d.firstChild.style.cursor = 'pointer';
      d.firstChild.ondblclick = () => {
        delete store[nm]; inp.value = '1'; show();
        aeroSavePrefs(); repaint();
      };
    }
  }
  // THE SECTION LIST JUST CHANGED SHAPE. Everything above is rebuilt DOM, and
  // the game's FINISH view is holding the old nodes in its own column — it has
  // to be told, or it shows the finish of an aeroplane that no longer exists.
  // Announced only on a real rebuild: the signature check above returns early
  // on every other build, which is nearly all of them.
  if (window.CAGE_ON_MAT) try { window.CAGE_ON_MAT(); } catch (e) {
    console.error('finish view:', e); }
}

// REF-LOCK (the user 21 Nov: "it's a lot better when sliders are hidden when the value is editable only after unlocking
// from the reference section. We do that in some section, but mostly not. Can we have this for all?"): ONE RULE for a
// LOCKED row - a frame row that follows the reference section (`follow`, the "follows" tick) and a row linked to
// another (`link`) alike: while locked, the slider, its number box and its metres readout are HIDDEN (the label and
// the tick stay, so it can be unlocked); unlocked, they show. It was the linked rows' rule alone - the follow rows only
// greyed out. GATE REFLOCK
function rowLock(meta, locked) {
  const vis = locked ? 'none' : '';
  for (const e of [meta.el, meta.vf, meta.mu]) if (e && e.style) e.style.display = vis;
  if (meta.el) meta.el.disabled = !!locked && !!meta.followEl;
  if (meta.vf) meta.vf.disabled = !!locked && !!meta.followEl;
  if (meta.row && meta.row.classList) meta.row.classList.toggle('follows', !!locked && !!meta.followEl);
}
// THE FOLLOW ROWS AFTER A BUILD (T2.1): their number is the generator's, so
// it moves whenever the reference section or a neighbour does — refreshed
// from CAGE_UI.frames after every build, the rest of the rows untouched
function syncFollow() {
  for (const meta of ROWMETA) {
    if (!meta.followEl || !meta.el) continue;
    const on = rowVal(meta.k) == null;
    meta.followEl.checked = on;
    rowLock(meta, on);                   // REF-LOCK
    if (!on) continue;
    const v = frameVal(meta.opts.follow);
    if (v == null) continue;
    meta.el.value = v;
    if (meta.vf) meta.vf.value = fmtV(+v);
  }
}
// ONE ID A ROW (A0, 21 Dec): a key drawn in more than one engine family's group (_cage_eng.js opts.fam) gives its
// element ids - 'p_' and 'v_' + key - to the copy of the family flown; the other copies carry '~n'. So
// getElementById, the gates and the hosts read the row on screen, never the hidden one.
function rowIds() {
  const by = {};
  for (const m of ROWMETA) if (m.el && m.opts && typeof m.opts.fam === 'function') (by[m.k] = by[m.k] || []).push(m);
  for (const k in by) {
    const L = by[k];
    let live = L.findIndex(m => { try { return !!m.opts.fam(rowP()); } catch (e) { return false; } });
    if (live < 0) live = 0;
    L.forEach((m, i) => { const s = i === live ? '' : '~' + i; m.el.id = 'p_' + k + s; const v = m.vf || m.vs; if (v) v.id = 'v_' + k + s; });
  }
}
// (heads-4) a row's `absent` is a number, or a function of the build (the engine's plate rows: the catalogue engine's own)
function absentOf(opts) {
  if (typeof opts.absent !== 'function') return opts.absent;
  try { const v = opts.absent(P); return v == null ? null : v; } catch (e) { return null; }
}
function syncSliders() {
  rowIds();
  for (const meta of ROWMETA) {
    const { k, kind, names, opts } = meta;
    const el = meta.el;
    if (!el) continue;
    let v = k === 'planeScale' ? relSize() : rowVal(k);
    if (v == null && opts && opts.absent != null) v = absentOf(opts);   // G3570: an absent key shows its row's own value (WS-006: or a function of P)
    if (opts && typeof opts.shown === 'function') { try { const s = opts.shown(P, v); if (s != null) v = s; } catch (e) {} }   // (ENGINE ROWS, 21 Dec)
    if (meta.followEl) {
      const on = v == null;
      meta.followEl.checked = on;
      if (on) v = frameVal(opts.follow);
      rowLock(meta, on);                 // REF-LOCK
      if (v == null) continue;
    }
    if (v == null) continue;
    if (kind === 'check') {
      el.checked = +v >= 1;
      if (meta.vs && names) meta.vs.textContent = names[el.checked ? 1 : 0];
    } else if (kind === 'select') el.value = String(+v);
    else if (kind === 'step') el.value = String(+v);
    else {
      el.value = v;
      if (meta.vf) meta.vf.value = fmtV(+v);
      if (k !== 'planeScale') markRange(meta, +v);   // (EDITOR-WINS 1b: a loaded or typed value outside the range: amber)
    }
    if (meta.linkEl) {
      const t = (opts.link && opts.link.test) ||
        (x => x === opts.link.sentinel);
      let on = false;
      try { on = !!t(rowVal(k)); } catch (e) {}
      meta.linkEl.checked = on;
      // while linked the number is the layer's to resolve — hidden (REF-LOCK: the one rule)
      rowLock(meta, on);
    }
  }
  applyRowVis();
  syncFollow();                          // T2.1: the follow rows read the new derivation
}
function applyPreset(name) {
  if (name.startsWith('* ')) {
    const cfg = savedCfgs()[name.slice(2)];
    if (cfg) Object.assign(P, cfg.P);      // cfg.M (old macros) is ignored
  } else {
    const pre = (PAGE.presets || {})[name] || {};
    // WHERE THE ROW STARTS FROM. Default is this page's own aeroplane, which
    // is what a preset written AGAINST it means. A row imported from a saved
    // build means something else: `spec.cage` is deviations from the
    // TEMPLATE, so laying one over the page defaults leaks every key the
    // export does not mention. `_base: 'template'` says so; see the piper
    // cub row in _cage_page5.js.
    const base = pre._base === 'template' ? G.CAGE_PARAMS : DEFAULTS;
    for (const k in base) P[k] = base[k];
    for (const k in pre) if (k !== '_base') P[k] = pre[k];
  }
  loaded();
  anchorSize();                            // this design is now ×1
  syncSliders(); build();
}
$('resetBtn').onclick = () => {
  // G770: IN THE GAME, reset is the PLAYER'S default aeroplane (the Cub), a whole build through the
  // shelf - the page's own cage below is the old stock's shape, the first test aircraft the user asked
  // never to be handed again; the bench (no game around it) keeps the page reset
  if (typeof window !== 'undefined' && typeof window.CAGE_RESET_BUILD === 'function') { window.CAGE_RESET_BUILD(); return; }
  for (const k in DEFAULTS) P[k] = DEFAULTS[k];
  loaded();
  anchorSize();
  syncSliders(); build();
};
$('objBtn').onclick = () => {
  const step = $('step') ? $('step').value : 'crease';
  const lines = ['# cage export, step ' + step, 'o cage_' + step];
  for (const v of M0.V)
    lines.push('v ' + v.map(c => c.toFixed(6)).join(' '));
  const byMat = {};
  M0.F.forEach(f => { (byMat[f.m] = byMat[f.m] || []).push(f.v); });
  for (const m in byMat) {
    lines.push('usemtl ' + m);
    for (const f of byMat[m]) lines.push('f ' + f.map(i => i + 1).join(' '));
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([lines.join('\n') + '\n'],
    { type: 'text/plain' }));
  a.download = 'cage_' + step + '.obj';
  a.click();
};
for (const id of ['lvl', 'cage', 'curv', 'surf', 'mat'])
  if ($(id)) $(id).onchange = build;
for (const id of ['wire', 'color'])
  if ($(id)) $(id).onchange = () => {
    // material flags only — rebuild materials, keep geometry
    if (meshObj && meshObj.material && meshObj.material.map) {}
    build();
  };
if ($('step')) $('step').onchange = () => { loadRef(); build(); };
if ($('refOn')) $('refOn').onchange = loadRef;
if ($('refA')) $('refA').oninput = loadRef;
const viewEl = EXT ? null : $('view');
// left drag = orbit; MIDDLE or RIGHT drag = PAN (user ask) — the pan
// moves the look-at centre in the camera's screen plane, scaled to the
// world size per pixel at the target distance; dblclick refits both.
// EXT has no viewport of its own — the game canvas and its controls are
// the viewport — so the whole wiring block is skipped.
let panD = null;
if (viewEl) {
viewEl.addEventListener('mousedown', e => {
  // WINDOWS-FREE: a press on a quad's corner handle takes the corner, not the view
  if (e.button === 0 && quadObj) {
    const h = quadPick(e);
    if (h) { quadDrag = h; DRAG_ON = 'quad'; e.preventDefault(); return; }
  }
  if (e.button === 1 || e.button === 2) {
    panD = [e.clientX, e.clientY, (centreOv || centre).clone()];
    e.preventDefault();
  } else drag = [e.clientX, e.clientY, yaw, pitch];
});
viewEl.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('mouseup', () => {
  drag = null; panD = null;
  if (quadDrag) { quadDrag = null; if (DRAG_ON === 'quad') { DRAG_ON = null; dragSettle(); } syncSliders(); draw(); }
});
addEventListener('mousemove', e => {
  if (quadDrag) { quadMove(e); return; }
  if (panD) {
    const r = cv.getBoundingClientRect();
    const wpp = 2 * (fitR / ZOOM) *
      Math.tan(camera.fov * Math.PI / 360) / Math.max(1, r.height);
    const e0 = new THREE.Vector3().setFromMatrixColumn(camera.matrix, 0);
    const e1 = new THREE.Vector3().setFromMatrixColumn(camera.matrix, 1);
    centreOv = panD[2].clone()
      .addScaledVector(e0, -(e.clientX - panD[0]) * wpp)
      .addScaledVector(e1, (e.clientY - panD[1]) * wpp);
    draw();
    return;
  }
  if (!drag) return;
  yaw = drag[2] + (e.clientX - drag[0]) * 0.008;
  pitch = Math.max(-1.35, Math.min(1.35, drag[3] + (e.clientY - drag[1]) * 0.006));
  draw(); });
viewEl.addEventListener('wheel', e => {
  e.preventDefault();
  ZOOM = Math.max(0.2, Math.min(15, ZOOM * (e.deltaY < 0 ? 1.12 : 1 / 1.12)));
  draw();
}, { passive: false });
viewEl.addEventListener('dblclick', () => {
  ZOOM = 1; centreOv = null; draw();
});
addEventListener('resize', () => MS && draw());
// the side pane is resizable (CSS resize on the aside) — the canvas must
// follow the #view box live, not only on window resize
if (typeof ResizeObserver !== 'undefined')
  new ResizeObserver(() => MS && draw()).observe(viewEl);
}

if (PAGE.defaultStep && $('step')) $('step').value = PAGE.defaultStep;
anchorSize();                              // the page opens at its ×1
syncSliders();
window.CAGE_UI = { P, rowMeta: () => ROWMETA /* ONE ID A ROW: GATE GARAGEIDS reads the rows the editor drew */, build, buildCg, releaseFlush: releaseFlushAll, settle: settleNow /* DRAGPAUSE: the exact aeroplane before a save / load / flight */, releaseOnly: releaseFlush /* WS-554 D: the release, its slices left (GATE INSTANT's interrupt) */, sliceFlush, slicing: () => !!(SLICE && !SLICE.done), held: sliceStructLeft /* WS-554 D: app.js holds the garage picture while a structural slice is left (R5's four detail layers wait out a drag and draw their old parts, as before) */, repaint, draw, applyPreset, syncSliders, republish /* G2227 */, sitMoved /* WS-260b */, reg: () => decReg(),   // G318: the tape reads it
  preview: PREVIEW,                      // G1442: the drag previews (n, the last plan)
  budget: BUDGET,                        // PERF-SLIDERS: the drag budget (held / rests / live ticks, each row's timed preview)
  release: RELEASE_INFO,                 // G1451: the releases (n run partially, whole, the last one's plan)
  // G3715 (COWL-RES): the eye sheet - the interior view's switch (eyeWatch's; a rig's), the flight capture's hold (_cage_join), the
  // counters (builds, the last build's ms, swaps, the last swap's ms, what stands) and the mesh standing's level
  eyeView, eyeHold, eyeStats: EYE_STATS, eyeStanding: () => !!(EYE_OBJ && meshObj === EYE_OBJ),
  wellStats: WELL_STATS, wellSig: () => (meshObj && meshObj.userData.wellSig) || '',   // RETRACT G4
  // G2920 (GARAGE-SHEET): a hand on a slider, or its settle build still owed - the performance sheet's thread is asked
  // for the aeroplane the drag ends on, not for each tick (app.js sheetAsk, sheet_link.js held)
  dragging: () => !!(DRAG_ON || DRAG_T || DRAG_LATE || REL_PEND),
  // THE TWO HALVES OF A LOAD (G63). `applySpec` puts a build into the editor;
  // `toSpec` takes the editor's whole parameter set out as the spec's `cage`
  // fragment — layer keys included, view keys excluded. Every shelf load,
  // every import and the game's own openEditor go through these, so there is
  // one route in and one route out instead of a preset menu standing in for
  // the load path that never existed.
  applySpec, applySpecSteps: (spec, what) => applySpec(spec, what, true), toSpec: () => G.cageToSpec(P),
  setView: (y, p, z, c) => { yaw = y; pitch = p; if (z) ZOOM = z;
    centreOv = c ? new THREE.Vector3(c[0], c[1], c[2]) : null; },
  get M0() { return M0; }, get MS() { return MS; },
  // G345: the render handles, for a bench that measures pixels off a
  // render target (tools/_weather_bench.js) — null under the game (EXT)
  get renderer() { return renderer; }, get scene() { return scene; },
  // REF-WIZARD: the last build's body sheet (cage units; its mesh stands at FS in `scene`) - the garage's blueprint view
  // reads the outline off it and the layers (bp_view.js through dt_build.collect)
  get lastSheet() { return LAST_SHEET ? LAST_SHEET.mesh : null; },
  get camera() { return camera; },
  // ---- WHAT THE GAME'S EDITOR READS (G77) --------------------------------
  // The panel above is the BENCH's. The game builds its own two-column screen
  // over the same rows — it MOVES these DOM nodes rather than rebuilding
  // them, so every behaviour they carry (the typed value, the clamp, the
  // double-click reset, the `link` checkbox, the `= front` button, the ≈ m
  // readout, the `when` hiding) is the same code in both places and cannot
  // drift. Everything below is a handle on state this file already keeps.
  ROWMETA, GROUPMETA, SEC, DEFAULTS, EXPERT, applyRowVis,
  // ENGUNITS E1: which engine unit the look's rows speak for (0 = Engine 1), and P as that unit reads it
  get unit() { return unitScope() ? UNIT : 0; },
  setUnit: i => { i = Math.max(0, Math.round(+i || 0)); if (i === UNIT) return; UNIT = i; syncSliders();
                  if (window.CAGE_COWL_ROWSTATE) window.CAGE_COWL_ROWSTATE(); },
  rowKey, rowP,
  // EDITOR-WINS 1b: the rows standing outside their tested range (a typed value accepted), for the bench check's list
  outOfRange: () => ROWMETA.filter(m => m.out && m.k in P).map(m => ({ k: m.k, label: m.label, v: P[m.k], lo: m.lo, hi: m.hi })),
  // the materials panel's own two bodies, for the same reason: the FINISH view
  // moves these rows rather than building a second set of colour pickers.
  get MATBODY() { return matPanelBody; },
  get DECBODY() { return decPanel ? decPanel.lastChild : null; },
  // the design the per-row and per-part resets go back to. It re-anchors on
  // every whole-set load (preset, import, reset, boot) — see anchorSize.
  get BASELINE() { return BASELINE; },
  // one route for writing a parameter from outside, so a reset and a slider
  // drag take the same path in
  setParam: (k, v) => { P[k] = v; },
  // THE FINISH, in and out of the spec (G105). `applySpec` already calls the
  // second one; the first is what `_cage_join.js`'s export puts on the build.
  finishToSpec, finishFromSpec,
  // G208: the certification stickers ride the decal list through aeroskin's
  // AERO_EXTRA_DECALS hook; when a certificate is awarded or withdrawn the
  // bench asks for the list to be rebuilt, which is this call
  redecal: () => viewOnly(() => { try { applyDecals(); draw(); } catch (e) {} }),
  // TANK-LOOP (PERF-LEAD 2 Dec): A BUILD THAT CHANGES HOW THE AEROPLANE IS SHOWN, NOT WHAT IT IS (the stickers' decal pass,
  // the capture's view neutralised and put back, see inside): the page's CAGE_ON_BUILD reads `viewOnly` and leaves the
  // bench and the autosave alone - the design did not move, and on the phone each of those was a bench pass and a 4.5 s
  // commit with no hand on anything
  viewOnly, get viewOnlyNow() { return VIEW_ONLY > 0; } };
// THE ROWS EXIST NOW, and the game's editor can take them. It runs BEFORE the
// first build(): the panel it builds is what the build's own applyRowVis pass
// then decides the visibility of, and doing it the other way round would show
// one frame of every row at once.
if (window.CAGE_ON_ROWS) try { window.CAGE_ON_ROWS(); } catch (e) {
  console.error('editor panel:', e); }
// G999 (A5-LOAD): the game's boot seeds the editor with the player's aeroplane right after this (app.js 'seed' step:
// applySpec builds it) and says so with CAGE_UI_DEFER_BUILD - this build of the page's own template was 1.3 s of the
// garage boot, thrown away a task later. Consumed here: every later boot builds as before.
if (window.CAGE_UI_DEFER_BUILD) window.CAGE_UI_DEFER_BUILD = false; else build();
}
window.CAGE_UI_BOOT = CAGE_UI_BOOT;
if (!window.CAGE_UI_LAZY) CAGE_UI_BOOT();
