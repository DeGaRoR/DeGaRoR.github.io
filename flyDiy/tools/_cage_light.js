// CAGE LIGHT LAYER (G96) — the aeroplane's own lights, and the switches that
// work them.
//
// THE RULE, AND IT IS THE USER'S: "there should be no light without emitting
// geometry." An aeroplane that gets brighter with nothing on it to be bright
// is the exact failure GATE LIGHT was written for — three separate reports of
// "the plane is lit from below", three different KINDS of invisible source.
// So every row in the table below OWNS a lamp, a lens or a strip you can point
// at, the gate asserts it, and every one of them is declared on the room's own
// switchboard so the census can see it.
//
// AND EVERY POSITION IS MEASURED. A navigation light goes on the wingtip — so
// it is placed at the extreme of the WING'S OWN geometry, not at a station
// somebody typed. The beacon goes on top of the fin, the panel lights in the
// coaming lip the crew layer measured, the pedalier lights in the footwell the
// floor already defines. Nothing here knows a number about the aeroplane that
// the aeroplane could not be asked for.
//
// Load after _cage_crew (anchors), _cage_wing and _cage_fin (the surfaces the
// outside lamps sit on), and before _cage_ui. Chains PAGE.post.
'use strict';
(() => {

const PAGE = window.CAGE_PAGE || (window.CAGE_PAGE = {});

// ---------------------------------------------------------------------------
// THE DECLARED TABLE
// ---------------------------------------------------------------------------
// `grp` is the user's own split and it is not cosmetic: OUTSIDE lights are
// PHYSICAL SWITCHES — a landing light is on or it is off — and INSIDE lights
// are POTENTIOMETERS, because the one thing you do with a cabin light at night
// is turn it down until you can just read by it.
//
// `col` is the light's own colour, and the international ones are not a
// choice: port RED, starboard GREEN, tail WHITE, beacon RED. `w` is the lens
// or strip size in metres.
const LIGHTS = {
  // ---- OUTSIDE, on/off ----------------------------------------------------
  nav: { name: 'navigation', grp: 'ext', ctl: 'switch', order: 3,
         col: 0xfff0e0, w: 0.052,
         note: 'port red, starboard green, tail white' },
  // THE BEACON ROTATES (G99, user: "now do the beacon flash"). It is not a
  // strobe and it is not a pulsing lamp: a light aeroplane's anti-collision
  // beacon is a fixed red dome with a MIRROR TURNING INSIDE IT, and what you
  // see from any one place is that beam sweeping past you once a turn. So
  // `rpm` is a rotation rate and not a flash rate — and the flash you see IS
  // the rotation, computed against the camera, rather than a sine wave
  // pretending to be one. 45 rpm is the ordinary rate for the type.
  beacon: { name: 'beacon', grp: 'ext', ctl: 'switch', order: 1,
            col: 0xff2412, w: 0.060, rotor: true, rpm: 45 },
  taxi: { name: 'taxi', grp: 'ext', ctl: 'switch', order: 0,
          col: 0xfff2d6, w: 0.090, beam: 0.62, thr: 1.6 },
  land: { name: 'take-off & landing', grp: 'ext', ctl: 'switch', order: 2,
          col: 0xfffaf0, w: 0.110, beam: 0.30, thr: 4.0 },
  // ---- INSIDE, dimmable ---------------------------------------------------
  flood: { name: 'flood (overhead)', grp: 'int', ctl: 'dim', order: 0,
           col: 0xffd9a0, w: 0.075 },
  // THE INSTRUMENT LIGHT IS REAL (the panel arc, session 3): the dial faces
  // are painted surfaces on one emissive material (_cage_panel.js
  // `material('faces')`) and this dimmer is what lights the printing. No
  // lamp of its own: the faces ARE the emitting geometry, declared on the
  // switchboard by the panel layer. `byPanel` keeps this layer from
  // drawing or declaring anything for it.
  instr: { name: 'instrument', grp: 'int', ctl: 'dim', order: 1,
           col: 0xff9a4a, w: 0.030, byPanel: true },
  // (the `panel` strip in the glareshield lip is GONE — session 4b, the
  // user: "there's an horizontal bar for ages on top of the dash, I really
  // don't know what it's for, and I would want it removed". It was a 1 cm
  // lens across the whole panel under the coaming, seen from the seat as a
  // grey bar; the instrument light above lights the dials from their own
  // faces, which is what the strip was for.)
  pedal: { name: 'pedalier', grp: 'int', ctl: 'dim', order: 3,
           col: 0xffc27a, w: 0.026 },
  pax: { name: 'passenger', grp: 'int', ctl: 'dim', order: 4,
         col: 0xffd9a0, w: 0.048 },
};
const EXT = Object.keys(LIGHTS).filter(k => LIGHTS[k].grp === 'ext')
  .sort((a, b) => LIGHTS[a].order - LIGHTS[b].order);
const INT = Object.keys(LIGHTS).filter(k => LIGHTS[k].grp === 'int')
  .sort((a, b) => LIGHTS[a].order - LIGHTS[b].order);

// THE LAMP BAY, DECLARED ONCE AND READ BY TWO LAYERS. The wing has to CUT
// itself here and this layer has to put a lamp in the hole, and if the two
// disagreed by a centimetre the lamp would sit behind solid skin. So the bay
// is stated in the WING'S OWN COORDINATES — a span fraction and a chord
// fraction — and published at load time, before any build runs.
//
//   frac   how far out along the semispan the lamp sits
//   half   half the bay's spanwise width, in metres
//   chord  how far aft of the leading edge the cut reaches, as a chord
//          fraction. 0.13 stops SHORT OF THE FRONT SPAR at 0.15 — you may cut
//          a light into the D-nose, you may not cut the spar.
//   depth  how far into the D-nose the bay reaches, in metres — the back
//          wall of the little box the lamp sits in
//
// ALL FOUR ARE PARAMETERS (the user: "we need to be able to parametrize
// these, move them, size them"), so the bay is rebuilt from the panel's own
// rows rather than from these defaults whenever the rows exist.
window.CAGE_LIGHT_BAY = { frac: 0.24, half: 0.17, chord: 0.13, depth: 0.06 };
// the panel's rows drive it; the object above is the default and the shape
function bayFromP(P) {
  const B = window.CAGE_LIGHT_BAY;
  if (!P) return B;
  if (P.li_bayFrac != null) B.frac = +P.li_bayFrac;
  if (P.li_bayHalf != null) B.half = +P.li_bayHalf;
  if (P.li_bayChord != null) B.chord = +P.li_bayChord;
  if (P.li_bayDepth != null) B.depth = +P.li_bayDepth;
  return B;
}
// PUBLISHED, because THE WING CUTS THE HOLE AND THIS LAYER FILLS IT, and the
// wing's post hook runs FIRST. A declaration that is only resolved when its
// owner builds is resolved too late for the layer that reads it: all four
// rows moved nothing at all, because the wing had already cut the bay from
// the DEFAULTS by the time this file looked at the panel. Both layers now
// call this before they read the bay, so there is still one owner and one
// description, and the order they happen to run in stops mattering.
window.CAGE_BAY_FROM_P = bayFromP;

// ---- parameters -----------------------------------------------------------
// One row per light, plus the master. A switch stores 0/1 and a potentiometer
// stores 0..1, which is exactly the difference between the two control kinds.
const defaults = { lightOn: 1, lightSw: 1,
  // THE BAY, as rows (G98). Station and half-width place it, chord says how
  // far aft the cut reaches, depth how deep the box behind it is, and size
  // scales the lamp inside.
  li_bayFrac: 0.24, li_bayHalf: 0.17, li_bayChord: 0.13, li_bayDepth: 0.06,
  li_lampSize: 1.0, li_beaconRpm: LIGHTS.beacon.rpm,
  // THE FAIRING'S SHAPE, for every lamp that wears one. `li_lampSize` scaled
  // the LAMP; these two scale the pod around it, which is the other half of
  // "more options for the lights geometry in general" (user, 2026-08-31).
  li_podLen: 1.0, li_podGirth: 1.0,
  // HOW DEEP THE BEACON SITS IN THE FIN. 0.5 is the old straddle — centre ON
  // the fitted top line, so half the fairing is inside the fin and its inner
  // faces render through the surface (measured: 619 of 633 beacon vertices
  // inside the fin's own 44 mm slab, buried up to 221 mm). 0 sits it on top.
  // G315: 0.04 — ON TOP (the user: "not being positioned on top of it, as it
  // should, but inside it"): the fairing's foot seats on the edge, no more.
  li_beaconSink: 0.04,
  // THE WINGTIP NAV, which was five inline literals and no rows at all.
  li_navSpan: 0.00, li_navChord: 0.00, li_navRise: 0.0,   // A7: the tip fitment's own rule places it; these are nudges
  // G185: on a biplane, which plane carries the bay and the tip lights
  li_plane: 0,
  // the reflector inside a lit fitting glows (user: "it feels strange to have
  // this reflector full dark with a lit bulb in it")
  li_reflect: 1 };
for (const k of EXT) defaults['li_' + k] = 0;
for (const k of INT) defaults['li_' + k] = 0;
// G2796 (the user's garage review, 18 Oct: "lights installable individually,
// not all on/off"): one FITTED row per light, every one fitted by default (the
// set `lightOn` has always fitted). Unfitted, a light has no lamp, no real
// light, no panel switch and no load on the flight's bus. The wing bay's cut
// stays on the master (A0's ruling): the flown wing is unchanged.
for (const k of EXT.concat(INT)) defaults['li_' + k + 'Fit'] = 1;
const fitted = (P, k) => P['li_' + k + 'Fit'] == null || !!+P['li_' + k + 'Fit'];
// LIGHTS THAT CANNOT LIGHT (the user 4 Nov: "We need a warning for no electrics"; the flagship flew dark with every row
// saying fitted). Pure, so GATE LIGHT holds it; the garage's top bar says it (editor.js QUICK 'lightsWarn'). `sys` is
// genSystemsResolve's record, `sites` this layer's own (wingLampNone: the wing cut no bay, so no lens and no lamp)
function lightWarnings(P, sys, sites) {
  const out = [];
  if (!P || !+P.lightOn) return out;
  if (sys && !(sys.battAh > 0) && !(sys.altA > 0) && EXT.concat(INT).some(k => fitted(P, k)))
    out.push({ key: 'power', part: 'instruments',
               text: 'Lights fitted, no power: no battery and no generator, so every lamp stays dark. Fit them under electrics, or take the lights off.' });
  const lost = sites && sites.wingLampNone ? ['land', 'taxi'].filter(k => fitted(P, k)) : [];
  if (lost.length)
    out.push({ key: 'bay', part: 'lights',
               text: (lost.length > 1 ? 'Landing and taxi lights are' : lost[0] === 'land' ? 'The landing light is' : 'The taxi light is') +
                     ' fitted, but the wing cuts no bay for them at this station, so none is drawn. Move the wing bay along the wing.' });
  return out;
}
window.CAGE_LIGHT_WARNINGS = lightWarnings;
PAGE.defaults = Object.assign(defaults, PAGE.defaults || {});

const items = [
  ['lightOn', 'lights', 0, 1, 1],
  ['lightSw', 'draw the switches', 0, 1, 1, { when: P => +P.lightOn }],
  ['fitted, one by one', EXT.concat(INT.filter(k => !LIGHTS[k].later))
    .map(k => ['li_' + k + 'Fit', LIGHTS[k].name, 0, 1, 1]),
   { when: P => +P.lightOn }],
  ['outside', EXT.map(k => ['li_' + k, LIGHTS[k].name, 0, 1, 1, { when: P => fitted(P, k) }]),
   { when: P => +P.lightOn }],
  ['inside (dimmers)', INT.filter(k => !LIGHTS[k].later)
    .map(k => ['li_' + k, LIGHTS[k].name, 0, 1, 0.05, { when: P => fitted(P, k) }]),
   { when: P => +P.lightOn }],
  ['the wing bay', [
    ['li_plane', 'tip lights on which wing', 0, 1, 1, ['first', 'second'],
     { when: P => +P.lightOn && !!+P.w2On }],
    // CESSNA-REFIT (16 Nov): the bay in both wings or in one (absent 0: both, as every build before it)
    // (QOL 2 Dec, the user: "a quick option for no wing bay light": the fourth stop - no bay at all, the wing's skin whole
    // and no landing lamp (G304: no bay, no lamp); absent 0 = both, as before)
    ['li_baySide', 'cut in', 0, 3, 1, ['both wings', 'one: the port (left) wing', 'one: the starboard (right) wing', 'none (no bay)']],
    ['li_bayFrac', 'station (semispan)', 0.10, 0.80, 0.01, { when: P => Math.round(+P.li_baySide || 0) !== 3 }],
    // THE RANGE HAS TO REACH THE NEXT ROW. The cut snaps to the loft's own
    // spanwise rows, which on this wing are 0.735 m apart — so a slider that
    // stopped at 0.45 could never widen the bay past one cell, and moving it
    // did nothing at all. Whatever the user asks for, the bay steps.
    // ...and since G189 the loft CUTS a row at each edge of the bay (the
    // wing spec's `cuts`), so the width is the width asked for, down to a
    // lamp's own size, instead of one loft strip
    ['li_bayHalf', 'half-width', 0.04, 2.0, 0.01,
     { dim: 'm', when: P => Math.round(+P.li_baySide || 0) !== 3 }],
    ['li_bayChord', 'cut aft to (chord)', 0.04, 0.14, 0.005, { when: P => Math.round(+P.li_baySide || 0) !== 3 }],
    ['li_bayDepth', 'lamp setback', 0.03, 0.28, 0.005, { dim: 'm', when: P => Math.round(+P.li_baySide || 0) !== 3 }],
    ['li_lampSize', 'lamp size', 0.4, 1.8, 0.05, { when: P => Math.round(+P.li_baySide || 0) !== 3 }],
  ], { when: P => +P.lightOn }],
  // EVERY FAIRING, not one row per lamp: the same economy GEN_ACCESS applies
  // to its own fittings. Three knobs across all of them, not fifteen.
  ['lamp fairings', [
    ['li_podLen',   'fairing length',  0.5, 2.0, 0.05],
    ['li_podGirth', 'fairing girth',   0.6, 1.8, 0.05],
    ['li_reflect',  'reflector glows', 0, 1, 1],
  ], { when: P => +P.lightOn }],
  ['the navigation lights', [
    ['li_navSpan',  'inboard from the tip', 0.00, 0.30, 0.005, { dim: 'm' }],
    ['li_navChord', 'aft along the tip', -0.10, 0.40, 0.005, { dim: 'm' }],
    ['li_navRise',  'up / down in the section', -1, 1, 0.05],
  ], { when: P => +P.lightOn && +P.li_nav }],
  ['the beacon', [
    // 0.5 is the old behaviour: the fairing's centre ON the fin's top edge,
    // so half of it is inside the fin. The user reported the consequence as
    // the red light rendering THROUGH the dorsal fin.
    ['li_beaconSink', 'sunk into the fin', 0, 0.5, 0.01],
    // 0 parks the mirror and the beacon burns steady, which is also what an
    // aeroplane with a failed beacon motor looks like
    ['li_beaconRpm', 'rotation', 0, 120, 1, { dim: 'rpm' }],
  ], { when: P => +P.lightOn }],
];
(PAGE.groupsOverride || (PAGE.groups = PAGE.groups || []))
  .push(['2e · lights', items]);

// ---------------------------------------------------------------------------
// MATERIALS
// ---------------------------------------------------------------------------
// A LENS IS EMISSIVE, NOT UNLIT. `MeshBasicMaterial` is the kind of source
// GATE LIGHT's census calls 'unlit' — "lit by nothing and therefore cannot be
// dimmed by anything" — and a lamp that cannot be dimmed is exactly what a
// potentiometer needs not to be. An emissive Standard material carries its
// own brightness in `emissiveIntensity`, which is the dimmer.
// THE LAYER'S OWN MATERIAL NAMES, declared as a table like every other
// layer's, so `AERO_HARD.light` can be checked against it in both directions
// (GATE SKINMAT parses this out of the source rather than trusting a list).
const MAT = {
  lodge: { col: 0x9aa1a9, rough: 0.45, metal: 0.70 },  // machined housing
  seal:  { col: 0x2a2d33, rough: 0.60, metal: 0.10 },  // the rubber joint
};
// scratch, so the frame drive allocates nothing
const vAx = new THREE.Vector3(), vCam = new THREE.Vector3(),
      mInv = new THREE.Matrix4();
const emMats = {};
function lensMat(key, level, colOver) {
  const L = LIGHTS[key];
  const col = colOver != null ? colOver : L.col;
  const id = key + '|' + level.toFixed(2) + '|' + col;
  if (emMats[id]) return emMats[id];
  // THE LENS IS COLOURED PLASTIC BY DAY (A7, 2026-09-21): unlit it was
  // 0x14161a, a black bead on the tip whatever the side - a nav lens is a
  // red or green dome you can tell apart from across the apron; the tint
  // is the lens colour darkened, the emissive term the lamp's as before
  const m = new THREE.MeshStandardMaterial({ userData: { progOwner: 'aircraft / lights / lens' },
    color: new THREE.Color(col).multiplyScalar(0.32), emissive: new THREE.Color(col),
    emissiveIntensity: level * 2.4, roughness: 0.26, metalness: 0,  // pre-ok: a lens's drawn level; in flight CK.glow drives the clone x P
    side: THREE.DoubleSide });
  // the G38 understudy replaces every lit material with flat grey unless it is
  // told not to; a lamp that goes grey is a lamp nobody can see is on
  m.userData.aeroskin = 1;
  // the panel arc (session 4): WHICH LIGHT, so the join gives the lens its
  // own bucket and the flight can switch it
  m.userData.lampKey = key; m.userData.lampCol = col;
  return (emMats[id] = m);
}
// THE REFLECTOR IS LIT BY THE BULB IT SURROUNDS (user, 2026-08-31: "is it
// possible to set the inside reflector of the ceiling lamps use an emitting
// material when turned on? Now it feels strange to have this reflector full
// dark with a lit bulb in it").
//
// It is the lodge's own alloy, plus an emissive term driven by the SAME
// `level(P, key)` every lens already reads, so one dimmer moves both and they
// cannot disagree. Deliberately much weaker than the lens: a reflector is lit
// BY the lamp, it is not the lamp — at parity the cup reads as a second bulb
// and the fitting loses its shape.
//
// NOT an AERO_HARD change: `AERO_HARD.light` is `{lodge, seal}` and adding a
// third name there would make every layer that reads the table carry a
// finish for something that is a lighting state, not a material.
// THE SOCKET GLOWS TOO (G468, playtest item 123, the user: "the lights should
// probably come with their socket mesh also being given an emissive material,
// like we did for the hangar's hanging lamps"): the HOUSING - the barrel of a
// proud fitting, the teardrop fairing of a wingtip light, the shell of a
// recessed one - is the same cup material at a THIRD of the reflector's term
// (`k` 0.33: a housing is lit by spill, a reflector by the bulb it holds).
// It crosses the join as `lampK` on the cup's bucket, so the flight's
// dimmer (cockpit.js CK.glow) and the hour's drive scale it with the lamp.
const cupMats = {};
const SOCK_K = 0.33;
function cupMat(level, colOver, on, key, k) {
  const lv = on ? level : 0;
  const col = colOver != null ? colOver : 0xfff0d8;
  const kk = k || 1;
  const id = lv.toFixed(2) + '|' + col + '|' + (key || '') + '|' + kk.toFixed(2);
  if (cupMats[id]) return cupMats[id];
  const row = MAT.lodge;
  const m = new THREE.MeshStandardMaterial({ userData: { progOwner: 'aircraft / lights / reflector cup and socket' },
    color: row.col, roughness: row.rough, metalness: row.metal,
    emissive: new THREE.Color(col), emissiveIntensity: lv * 0.55 * kk,  // pre-ok: a cup's drawn level; in flight CK.glow drives the clone x P
    side: THREE.DoubleSide });
  m.userData.aeroskin = 1;            // as for the lens: never the grey understudy
  if (key) { m.userData.lampCup = key; m.userData.lampCol = col;   // the panel arc
             if (kk !== 1) m.userData.lampK = kk; }
  return (cupMats[id] = m);
}

const bodyMats = {};
function hwMat(kind) {
  if (bodyMats[kind]) return bodyMats[kind];
  const A = window.AEROSKIN, row = MAT[kind] || MAT.seal;
  let m = null;
  if (A && A.aeroHardMat)
    m = A.aeroHardMat(THREE, 'light', kind, row.col, { side: THREE.DoubleSide });
  if (!m) m = new THREE.MeshStandardMaterial({ userData: { progOwner: 'aircraft / lights / housing hardware fallback' },
    color: row.col, roughness: row.rough, metalness: row.metal,
    side: THREE.DoubleSide });
  return (bodyMats[kind] = m);
}

// ---- small builders (bag-based; one mesh per material) ---------------------
function Bag(mat) {
  const pos = [], idx = [];
  return {
    v: (x, y, z) => { pos.push(x, y, z); return pos.length / 3 - 1; },
    quad: (a, b, c, d) => { idx.push(a, b, c, a, c, d); },
    tri: (a, b, c) => { idx.push(a, b, c); },
    mesh: parent => {
      if (!idx.length) return null;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position',
        new THREE.BufferAttribute(new Float32Array(pos), 3));
      g.setIndex(idx); g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat);
      parent.add(m); return m;
    },
  };
}
// a dome on an axis: the shape of every lens and every lamp glass there is
// A DOME THAT IS CLOSED (G98, user: "I'm also not sure that your lamp and
// bulb are continuous ... They feel hollow"). They were: the rings ran from
// the rim to the pole and the rim was left open, so every lamp was a shell you
// could see the inside of. `cap` closes it with a fan to the rim's own centre,
// which makes each one a solid that reads from any angle.
function domeInto(bag, c, ax, r, h, seg, rows, cap) {
  const a = Math.abs(ax[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const e1 = nrm(cross(ax, a)), e2 = cross(ax, e1);
  const ring = [];
  for (let j = 0; j <= rows; j++) {
    const t = j / rows, rr = r * Math.cos(t * Math.PI / 2), hh = h * Math.sin(t * Math.PI / 2);
    const row = [];
    for (let i = 0; i < seg; i++) {
      const th = 2 * Math.PI * i / seg, cs = Math.cos(th), sn = Math.sin(th);
      row.push(bag.v(c[0] + e1[0] * cs * rr + e2[0] * sn * rr + ax[0] * hh,
                     c[1] + e1[1] * cs * rr + e2[1] * sn * rr + ax[1] * hh,
                     c[2] + e1[2] * cs * rr + e2[2] * sn * rr + ax[2] * hh));
    }
    ring.push(row);
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) {
    const i2 = (i + 1) % seg;
    bag.quad(ring[j][i], ring[j][i2], ring[j + 1][i2], ring[j + 1][i]);
  }
  if (cap !== false) {
    const c0 = bag.v(c[0], c[1], c[2]);
    for (let i = 0; i < seg; i++)
      bag.tri(c0, ring[0][(i + 1) % seg], ring[0][i]);
  }
}
// A SOLID OF REVOLUTION FROM A PROFILE (G98, user: "I'm also not sure that
// your lamp and bulb are continuous, and form some clear geometry. They feel
// hollow atm"). They did, and a cap on a dome was not the answer: a reflector
// cup is not a dome, it is a WALL WITH TWO SIDES AND A THICKNESS, and a bulb
// is a body with a base on it. Both are one profile spun about the axis.
//
// `prof` is a list of [radius, axialOffset] in units of the lamp radius,
// walked in order. A profile that starts and ends on the axis (r === 0) comes
// out CLOSED with no cap needed, because the two poles are the same point on
// their ring — which is what makes the cup solid from the inside as well as
// the outside, and the bulb solid where it enters its collar.
function revolveInto(bag, c, ax, prof, seg, k) {
  const a = Math.abs(ax[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const e1 = nrm(cross(ax, a)), e2 = cross(ax, e1);
  const at = (rr, tt, th) => {
    const cs = Math.cos(th), sn = Math.sin(th);
    return bag.v(c[0] + e1[0] * cs * rr + e2[0] * sn * rr + ax[0] * tt,
                 c[1] + e1[1] * cs * rr + e2[1] * sn * rr + ax[1] * tt,
                 c[2] + e1[2] * cs * rr + e2[2] * sn * rr + ax[2] * tt);
  };
  const rings = prof.map(([pr, pt]) => {
    const rr = pr * k, tt = pt * k;
    if (Math.abs(rr) < 1e-6) return { pole: at(0, tt, 0) };
    const row = [];
    for (let i = 0; i < seg; i++) row.push(at(rr, tt, 2 * Math.PI * i / seg));
    return { row };
  });
  for (let j = 0; j + 1 < rings.length; j++) {
    const A = rings[j], B = rings[j + 1];
    for (let i = 0; i < seg; i++) {
      const i2 = (i + 1) % seg;
      if (A.pole && B.row) bag.tri(A.pole, B.row[i2], B.row[i]);
      else if (B.pole && A.row) bag.tri(B.pole, A.row[i], A.row[i2]);
      else if (A.row && B.row) bag.quad(A.row[i], A.row[i2], B.row[i2], B.row[i]);
    }
  }
}
// THE PROFILES, once, so a lamp is the same object wherever it is fitted.
// t runs along the lamp axis and 0 is the lens plane, so everything with a
// negative t is BEHIND the glass — which is the whole reason the recessed
// installation stopped bulging through the underside of the wing.
const PROF = {
  // reflector: outside wall from the back pole out to the rim, then the
  // parabolic inside wall back to the back pole. One closed surface.
  cup: [[0.00, -1.18], [0.34, -1.14], [0.66, -0.80], [0.88, -0.26],
        [0.94, -0.04], [0.94, -0.02], [0.86, -0.05], [0.80, -0.26],
        [0.56, -0.76], [0.24, -1.05], [0.00, -1.02]],
  // bulb: base collar, shoulder, envelope, dome. Pole to pole.
  bulb: [[0.00, -0.86], [0.13, -0.84], [0.14, -0.66], [0.11, -0.60],
         [0.20, -0.50], [0.30, -0.36], [0.32, -0.22], [0.27, -0.10],
         [0.15, -0.02], [0.00, 0.01]],
  // proud housing: a barrel with a flange at the skin and a shoulder the
  // dome sits on — the reason a nav light reads as a fitting, not a blob.
  can: [[0.00, -0.62], [0.62, -0.62], [1.34, -0.58], [1.34, -0.48],
        [0.92, -0.44], [0.86, -0.06], [0.74, -0.02], [0.74, -0.10],
        [0.80, -0.46], [0.00, -0.50]],
  // the gasket under a flange: a flat ring, revolved about the lamp's axis so
  // it lies ON the skin whatever direction the lamp faces
  gasket: [[0.00, -0.10], [1.45, -0.10], [1.45, 0.00], [0.00, 0.00]],
};
// THE CUP'S OWN EXTENT, read off its profile rather than typed beside it —
// the recessed fit divides by these, and a profile edited without them is a
// lamp that pokes through the wing again.
PROF.cupRim = Math.max(...PROF.cup.map(q => q[0]));
PROF.cupBack = -Math.min(...PROF.cup.map(q => q[1]));
// A STREAMLINED FAIRING FOR A THIN SURFACE (G100, user: "you're also trying
// to fit discs to very slim surfaces ... do some teardrop design that fits
// better on thin surfaces").
//
// A fin is 40 mm thick and a wingtip is not much more; a 60 mm disc with an
// 87 mm gasket plate under it is wider than the thing it is bolted to, which
// is why every one of these read as a square stuck on a blade. What actually
// goes there is a TEARDROP: long along the chord, no wider than the surface
// it straddles, rounded at the nose and drawn out to a point aft.
//
// `along` is the chord, `up` is the direction the fitting stands off in, and
// the body is lofted as ellipses on the (side, up) plane — so its width is set
// by the SURFACE'S OWN THICKNESS and it can never overhang. The origin `c` is
// the widest station, which is where the lamp goes: a beacon over the fin's
// tip chord, a nav light at the tip's leading edge.
const POD_NOSE = 0.34;         // where the widest station sits, along the pod
// `u0`/`u1` cut the body at fractions of its length, so the SAME shape can be
// drawn in two materials: a wingtip light's lens is not a dome stuck on the
// side of the fairing, it IS the fairing's nose, and building it any other way
// gives you a green ball glued to a pod.
function podInto(bag, c, along, up, len, wide, high, seg, rows, u0, u1) {
  const A = nrm(along), U = nrm(up), Sd = nrm(cross(A, U));
  const S2 = seg || 14, R2 = rows || 16;
  const lo = u0 == null ? 0 : u0, hi2 = u1 == null ? 1 : u1;
  // the teardrop: a quarter ellipse to the shoulder, then a fine tail
  const f = u => u <= POD_NOSE
    ? Math.sqrt(Math.max(0, 1 - Math.pow((POD_NOSE - u) / POD_NOSE, 2)))
    : Math.pow(Math.max(0, (1 - u) / (1 - POD_NOSE)), 0.72);
  const ring = [];
  for (let j = 0; j <= R2; j++) {
    // COSINE-SPACED along the pod, not uniform. Both ends come to a point, so
    // uniform rows put the first ring at 58% of full width one step off the
    // nose and the fairing reads as a cut-off cylinder.
    const uu = 0.5 * (1 - Math.cos(Math.PI * j / R2));
    const u = lo + (hi2 - lo) * uu, k = f(u);
    const t = (u - POD_NOSE) * len;
    if (k < 1e-4) { ring.push({ pole: bag.v(c[0] + A[0] * t, c[1] + A[1] * t,
                                            c[2] + A[2] * t) }); continue; }
    const row = [];
    for (let i = 0; i < S2; i++) {
      const th = 2 * Math.PI * i / S2;
      const a2 = Math.cos(th) * wide / 2 * k, b2 = Math.sin(th) * high / 2 * k;
      row.push(bag.v(c[0] + A[0] * t + Sd[0] * a2 + U[0] * b2,
                     c[1] + A[1] * t + Sd[1] * a2 + U[1] * b2,
                     c[2] + A[2] * t + Sd[2] * a2 + U[2] * b2));
    }
    ring.push({ row });
  }
  for (let j = 0; j + 1 < ring.length; j++) {
    const P0 = ring[j], P1 = ring[j + 1];
    for (let i = 0; i < S2; i++) {
      const i2 = (i + 1) % S2;
      if (P0.pole && P1.row) bag.tri(P0.pole, P1.row[i2], P1.row[i]);
      else if (P1.pole && P0.row) bag.tri(P1.pole, P0.row[i], P0.row[i2]);
      else if (P0.row && P1.row)
        bag.quad(P0.row[i], P0.row[i2], P1.row[i2], P1.row[i]);
    }
  }
}
function boxInto(bag, c, s) {
  const [x, y, z] = c, [a, b, d] = s;
  const v = [];
  for (const sz of [-1, 1]) for (const sy of [-1, 1]) for (const sx of [-1, 1])
    v.push(bag.v(x + sx * a / 2, y + sy * b / 2, z + sz * d / 2));
  const q = (p, r, t, u) => bag.quad(v[p], v[r], v[t], v[u]);
  q(0, 1, 3, 2); q(4, 6, 7, 5); q(0, 2, 6, 4); q(1, 5, 7, 3);
  q(0, 4, 5, 1); q(2, 3, 7, 6);
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const nrm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1;
                   return [a[0]/l, a[1]/l, a[2]/l]; };

// A LAMP IS FITTED TO THE SECTION IT SITS IN, not to the bay's box.
// (G98, user: "your lamp sticks out a tad. Have this not happen by
// default.") The box is wrong twice over for this job: its HEIGHT is the
// aerofoil at the aft cut, where the section is thickest, and its MIDDLE
// is the middle of that box — while the lamp sits well forward in the
// D-nose, where there is both less room and, on a cambered section, a
// different centreline. Sizing off the box put the reflector's rim 17 mm
// through the top skin. So the bay publishes its two branches per station
// (`profR`/`profL`) and everything below is read off them:
//
//   Z  — the setback the user dials, back from the leading edge
//   Y  — the MIDDLE OF THE SECTION at that chord, interpolated
//        across the bay's stations
//   R  — the smaller of two clearances, both 8 mm:
//          radial, against the section's half-thickness (the reflector's
//            rim is its widest ring and sits at the front of the cup,
//            which is the thinnest place it reaches)
//          axial, against the aft wall, 1.18 radii behind the lens
//
// `li_lampSize` scales the result, so 1 fits by construction on any
// aerofoil, any taper, and any bay the user dials in.
const CLR = 0.008;
const on = (poly, z) => {
  if (z <= poly[0][0]) return poly[0][1];
  const n = poly.length;
  if (z >= poly[n - 1][0]) return poly[n - 1][1];
  for (let i = 0; i + 1 < n; i++) {
    const a2 = poly[i], b2 = poly[i + 1];
    if (z >= a2[0] && z <= b2[0]) {
      const t = b2[0] - a2[0] < 1e-9 ? 0 : (z - a2[0]) / (b2[0] - a2[0]);
      return a2[1] + (b2[1] - a2[1]) * t;
    }
  }
  return poly[n - 1][1];
};
// the wing's upper and lower surface at THIS station and this chord.
// Interpolated across the bay's stations, never intersected: dihedral
// puts them at different heights, and the overlap of two offset sections
// is a shape the wing does not have anywhere.
const skin = (pf, x, z) => {
  if (!pf || !pf.length) return null;
  const st = pf.slice().sort((a2, b2) => a2.x - b2.x);
  let a2 = st[0], b2 = st[st.length - 1];
  for (let i = 0; i + 1 < st.length; i++)
    if (x >= st[i].x && x <= st[i + 1].x) { a2 = st[i]; b2 = st[i + 1]; break; }
  const t = Math.abs(b2.x - a2.x) < 1e-9 ? 0
          : Math.max(0, Math.min(1, (x - a2.x) / (b2.x - a2.x)));
  const u = on(a2.up, z) * (1 - t) + on(b2.up, z) * t;
  const d = on(a2.dn, z) * (1 - t) + on(b2.dn, z) * t;
  return u > d ? { u, d } : null;
};
// ---------------------------------------------------------------------------
// THE BEACON'S FLASH — the sweep, not a sine wave
// ---------------------------------------------------------------------------
// A rotating beacon has ONE bright direction at a time. What an observer sees
// is that beam crossing their line of sight, so the law is a lobe on the angle
// between the beam and the viewer, and the flash rate falls out of the
// rotation rate for free: turn the mirror faster and it flashes faster,
// without a second number anywhere that could disagree with the first.
//
// Both vectors are flattened onto the plane the mirror turns in, because the
// mirror sweeps in azimuth only — a beacon on a fin is just as bright to
// someone above it as to someone level with it, which is the whole point of an
// anti-collision light.
//
// `BEACON_LOBE` is the exponent. 26 gives a beam about 20 degrees wide at half
// brightness — a real one is narrower, but a narrower one flickers between
// frames at 60 Hz and reads as a fault rather than as a beacon.
const BEACON_LOBE = 26;      // the beam's sharpness
const BEACON_FLOOR = 0.12;   // the dome's own scatter, never black
function beaconPhase(tSec, rpm) { return tSec * (rpm / 60) * Math.PI * 2; }
// ax: the beacon's own axis. beam and view are 3-vectors in the same frame.
function beaconGain(phase, ax, e1, e2, view) {
  const d = view[0] * ax[0] + view[1] * ax[1] + view[2] * ax[2];
  const fx = view[0] - ax[0] * d, fy = view[1] - ax[1] * d,
        fz = view[2] - ax[2] * d;
  const fl = Math.hypot(fx, fy, fz);
  // straight up the axis there is no azimuth to compare against; the observer
  // sees the dome's own scatter and nothing sweeps
  if (fl < 1e-6) return BEACON_FLOOR;
  const c = Math.cos(phase), sn = Math.sin(phase);
  const bx = e1[0] * c + e2[0] * sn, by = e1[1] * c + e2[1] * sn,
        bz = e1[2] * c + e2[2] * sn;
  const dot = (bx * fx + by * fy + bz * fz) / fl;
  const lobe = dot > 0 ? Math.pow(dot, BEACON_LOBE) : 0;
  return BEACON_FLOOR + (1 - BEACON_FLOOR) * lobe;
}

// WHAT DRIVES IT, and why it is not a `requestAnimationFrame` loop in the
// game. `Object3D.onBeforeRender` is handed the CAMERA THAT IS ABOUT TO DRAW —
// which is the one thing the law needs and the one thing this layer has no
// other way to get. It also fires exactly when a frame is being produced, so a
// paused tab, a hidden pane and a headless run all cost nothing, and the phase
// comes from the wall clock rather than from a frame count, so the beacon
// turns at 45 rpm whatever the frame rate is doing.
//
// The BENCH still needs waking: its `draw()` is on demand, so nothing would
// ever ask for a second frame. A rAF ticker calls it — and ONLY on the bench.
// `window.CAGE_UI_SCENE` is set by the game and by nothing else, which is the
// same test the beacon's own placement uses.
const rotors = [];
let tickRAF = 0;
const nowSec = () => (typeof performance !== 'undefined' && performance.now
  ? performance.now() : 0) / 1000;
function driveRotor(R, camera) {
  const rpm = +R.rpm || 0;
  if (rpm <= 0) {                       // parked: steady, mirror stopped
    R.rot.rotation.set(0, 0, 0);
    R.mat.emissiveIntensity = R.base * (typeof LIGHT_RIG !== 'undefined' && LIGHT_RIG.P ? LIGHT_RIG.P() : 1);   // G2620: x P (the beacon's rotor turns in the world too)
    return;
  }
  const ph = beaconPhase(nowSec(), rpm);
  R.rot.quaternion.setFromAxisAngle(vAx.set(R.ax[0], R.ax[1], R.ax[2]).normalize(), ph);
  if (!camera) return;
  // THE VIEWER, IN THE HOUSING'S FRAME — measured against the group the lamp
  // hangs in, NOT against the rotor. Two reasons, and the first cost an hour.
  // The rotor is turning, so its local frame turns with it and the camera
  // appears to circle in it; un-spinning that afterwards means committing to a
  // sign, and the sign that reads correctly is not the one the transform
  // algebra says it should be. The housing does not move, so measure there and
  // the question never arises. The second reason is the `edSit` trap of G98:
  // in the GAME this group is rotated and offset, so a camera compared in
  // world coordinates would give a beacon that flashes at the hangar.
  R.host.updateMatrixWorld(true);
  mInv.copy(R.host.matrixWorld).invert();
  vCam.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(mInv);
  const g = beaconGain(ph, R.ax, R.e1, R.e2,
                       [vCam.x - R.p[0], vCam.y - R.p[1], vCam.z - R.p[2]]);
  R.mat.emissiveIntensity = R.base * g * (typeof LIGHT_RIG !== 'undefined' && LIGHT_RIG.P ? LIGHT_RIG.P() : 1);   // G2620: x P
}
function tick() {
  tickRAF = 0;
  if (!rotors.length) return;
  let live = false;
  for (const R of rotors) if (+R.rpm > 0) live = true;
  if (!live) return;
  if (!window.CAGE_UI_SCENE && window.CAGE_UI && window.CAGE_UI.draw)
    window.CAGE_UI.draw();                       // the bench, on demand
  tickRAF = requestAnimationFrame(tick);
}
function armRotors() {
  for (const R of rotors) {
    R.dome.onBeforeRender = (rn, sc, cam) => driveRotor(R, cam);
    driveRotor(R, null);
  }
  if (tickRAF) cancelAnimationFrame(tickRAF);
  tickRAF = 0;
  if (rotors.length && typeof requestAnimationFrame === 'function')
    tickRAF = requestAnimationFrame(tick);
}

// the catalogue tip light: a 14 cm teardrop, 55 mm wide, 48 mm high, a
// 20 mm lens — the same fitting on a Cub's wingtip and a glider's fin (G179.5)
const TIP_POD = { len: 0.14, wide: 0.055, high: 0.048, r: 0.020 };

function lampFit(q, pf, setback) {
  if (!q) return null;
  const x = (q.min[0] + q.max[0]) / 2;
  // THE SETBACK IS CLAMPED INTO THE BAY, and the radius is NOT floored.
  // The slider goes to 280 mm and a bay is about 200 mm deep, so a request
  // can land behind the aft wall — where the axial clearance is negative and
  // a floor on the radius quietly overrides it, which is how a lamp gets to
  // stick out with every constraint in the code satisfied. A floor on a
  // derived quantity is not a safety net; it is a way of ignoring the
  // measurement that was taken. Clamp the REQUEST instead, and let the lamp
  // be as small as the bay says it has to be.
  const d = q.max[2] - q.min[2];
  const z = Math.min(q.max[2] - d * 0.08,
            Math.max(q.min[2] + d * 0.22,
                     q.max[2] - Math.max(0.05, (setback || 0.10) * 1.35)));
  const sk = skin(pf, x, z);
  const y = sk ? (sk.u + sk.d) / 2 : (q.min[1] + q.max[1]) / 2;
  const half = sk ? (sk.u - sk.d) / 2 : (q.max[1] - q.min[1]) / 2;
  const r = Math.min((half - CLR) / PROF.cupRim,
                     (z - q.min[2] - CLR) / PROF.cupBack);
  if (!(r > 0)) return null;
  return { p: [x, y, z], ax: [0, -0.10, 1], recess: true, r };
}

// ---------------------------------------------------------------------------
// WHERE EACH LIGHT GOES — measured, never typed
// ---------------------------------------------------------------------------
// Every site below is read from a published bound of the thing the light is
// mounted ON. A wingtip is the extreme of the wing group; the fin top is the
// top of the fin mesh; the cabin roof, the coaming lip and the footwell are
// the crew layer's own anchors. If the aeroplane changes shape the lights move
// with it, which is the only way a light stays on the aeroplane.
// EVERY MEASUREMENT IS TAKEN IN THE LAMP GROUP'S OWN FRAME, and that is not
// a nicety. `Box3.setFromObject` reports WORLD coordinates; the lamps are
// children of a group that, IN THE GAME, hangs under a mount rotated -90
// degrees about y and lifted to the hangar floor (app.js `edSit`). On the
// BENCH that mount does not exist, so world and local are the same thing and
// everything measured in world landed correctly — the frame error was
// invisible in the one place the work was being checked, and showed up as
// lamps flying in mid-air above the aeroplane the first time it was looked at
// in the room.
//
// So the inverse of the group's own world matrix is taken once, and every
// point that comes out of a bound or a vertex goes through it.
function sites(scene, group, P) {
  const out = {};
  P = P || {};
  // the placement rows this function reads, clamped once at the top so a
  // stale save cannot reach the geometry below as a NaN
  const num = (k, d, lo, hi) => {
    const v = +P[k];
    return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d;
  };
  const beaconSink = num('li_beaconSink', 0.04, 0, 0.5);
  const navSpan = num('li_navSpan', 0, 0, 0.30);
  const navChord = num('li_navChord', 0, -0.10, 0.40);
  const navRise = num('li_navRise', 0, -1, 1);
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const V = new THREE.Vector3();
  const local = (x, y, z) => V.set(x, y, z).applyMatrix4(inv).toArray();
  // a bound taken in the group's frame rather than in the world's: the box of
  // an object's vertices AFTER they are brought home
  const box = o => {
    if (!o) return null;
    o.updateMatrixWorld(true);
    const b = new THREE.Box3();
    let any = false;
    o.traverse(m => {
      if (!m.isMesh || !m.geometry) return;
      const pos = m.geometry.getAttribute('position');
      if (!pos) return;
      for (let i = 0; i < pos.count; i++) {
        V.set(pos.getX(i), pos.getY(i), pos.getZ(i))
          .applyMatrix4(m.matrixWorld).applyMatrix4(inv);
        b.expandByPoint(V); any = true;
      }
    });
    return any ? b : null;
  };
  // THE TOP OF A SURFACE, AND THE LINE IT RUNS ALONG. Not just the apex: a
  // fin tip is SWEPT, so over the top 4% of its height the edge climbs 65 mm
  // across 200 mm of chord. A fairing laid flat at the apex floats clear of
  // the forward half of the very edge it is supposed to straddle, which is
  // exactly what the user saw. So the band's own top line is fitted and the
  // fitting is laid ALONG it.
  const topSlice = (obj, invM, frac) => {
    const v = new THREE.Vector3();
    let yTop = -1e9, yLo = 1e9;
    const P = [];
    obj.updateMatrixWorld(true);
    obj.traverse(o => {
      if (!o.isMesh || !o.geometry) return;
      const pos = o.geometry.getAttribute('position');
      if (!pos) return;
      for (let i = 0; i < pos.count; i++) {
        v.set(pos.getX(i), pos.getY(i), pos.getZ(i))
          .applyMatrix4(o.matrixWorld).applyMatrix4(invM);
        P.push(v.x, v.y, v.z);
        if (v.y > yTop) yTop = v.y;
        if (v.y < yLo) yLo = v.y;
      }
    });
    if (!P.length || !(yTop > yLo)) return null;
    const cut = yTop - (yTop - yLo) * (frac || 0.04);
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, n = 0;
    for (let i = 0; i < P.length; i += 3) {
      if (P[i + 1] < cut) continue;
      n++;
      if (P[i] < x0) x0 = P[i]; if (P[i] > x1) x1 = P[i];
      if (P[i + 2] < z0) z0 = P[i + 2]; if (P[i + 2] > z1) z1 = P[i + 2];
    }
    if (!n || !(z1 > z0)) return null;
    if (typeof window !== 'undefined' && Array.isArray(window.__LIGHT_DBG)) {
      // DIAG (WS-554 D, the cub beacon): the slice, and the host's world matrix against one with its parents brought up to date
      const r9 = x => Math.round(x * 1e9) / 1e9, mw = obj.matrixWorld.elements.slice();
      const fresh = obj.clone(false); let staleD = 0;
      try { const M = new THREE.Matrix4(); const chain = []; for (let q = obj; q; q = q.parent) chain.unshift(q);
        for (const q of chain) { q.updateMatrix && q.matrixAutoUpdate && q.updateMatrix(); M.multiply(q.matrix); }
        staleD = Math.max(...M.elements.map((e, i) => Math.abs(e - mw[i]))); } catch (e) { staleD = 'err ' + e.message; }
      let nearCut = 0; for (let i = 1; i < P.length; i += 3) if (Math.abs(P[i] - cut) < 1e-4) nearCut++;
      const chainN = []; for (let q = obj.parent; q; q = q.parent) chainN.push(q.name || q.type);
      let gsum = 0, gq = 0; obj.traverse(o => { if (!o.isMesh || !o.geometry) return; const pa = o.geometry.getAttribute('position'); if (!pa) return; for (let i = 0; i < pa.array.length; i++) { gsum += pa.array[i]; gq += pa.array[i] * ((i % 7) + 1); } });
      const kids = []; obj.traverse(o => { if (o === obj) return; kids.push({ n: o.name || o.type, u: o.uuid.slice(0, 6), p: o.parent === obj ? '^' : (o.parent && (o.parent.name || o.parent.type)), v: o.geometry && o.geometry.getAttribute('position') ? o.geometry.getAttribute('position').count : 0, au: o.matrixAutoUpdate, m: o.matrix.elements.map(r9).join(','), w: o.matrixWorld.elements.map(r9).join(',') }); });
      const loc = obj.matrix.elements.map(r9).join(','), par = obj.parent ? obj.parent.matrix.elements.map(r9).join(',') : '';
      window.__LIGHT_DBG.push({ host: obj.name, kids, gsum: r9(gsum), gq: r9(gq), loc, par, uuid: obj.uuid.slice(0, 8), chain: chainN.join('<'), nv: P.length / 3, yTop: r9(yTop), yLo: r9(yLo), cut: r9(cut), n, x0: r9(x0), x1: r9(x1), z0: r9(z0), z1: r9(z1), nearCut, staleD,
        inv: invM.elements.map(r9).join(','), mw: mw.map(r9).join(',') });
    }
    // the top line: the highest vertex in each of a few chord bins, then a
    // least-squares fit through them. Binning first stops the fit being
    // dragged by the crowd of vertices on the surfaces BELOW the edge.
    const NB = 8, hi = new Array(NB).fill(-1e9), zc = new Array(NB).fill(0);
    for (let i = 0; i < P.length; i += 3) {
      if (P[i + 1] < cut) continue;
      let k = Math.floor((P[i + 2] - z0) / (z1 - z0) * NB);
      if (k < 0) k = 0; if (k >= NB) k = NB - 1;
      if (P[i + 1] > hi[k]) { hi[k] = P[i + 1]; zc[k] = P[i + 2]; }
    }
    if (typeof window !== 'undefined' && Array.isArray(window.__LIGHT_DBG) && window.__LIGHT_DBG.length && window.__LIGHT_DBG[window.__LIGHT_DBG.length - 1].host === obj.name) {
      const r9 = x => Math.round(x * 1e9) / 1e9, bins = [];
      for (let k = 0; k < NB; k++) { let t6 = 0, t4 = 0, zl = 1e9, zh = -1e9; for (let i = 0; i < P.length; i += 3) { if (P[i + 1] < cut) continue; let q = Math.floor((P[i + 2] - z0) / (z1 - z0) * NB); if (q < 0) q = 0; if (q >= NB) q = NB - 1; if (q !== k) continue; const d = hi[k] - P[i + 1]; if (d < 1e-6) { t6++; if (P[i + 2] < zl) zl = P[i + 2]; if (P[i + 2] > zh) zh = P[i + 2]; } if (d < 1e-4) t4++; }
        bins.push([r9(hi[k]), r9(zc[k]), t6, t4, r9(zl), r9(zh)].join(' ')); }
      window.__LIGHT_DBG[window.__LIGHT_DBG.length - 1].bins = bins;
    }
    let sz = 0, sy = 0, szz = 0, szy = 0, m2 = 0;
    for (let k = 0; k < NB; k++) {
      if (hi[k] < -1e8) continue;
      m2++; sz += zc[k]; sy += hi[k]; szz += zc[k] * zc[k]; szy += zc[k] * hi[k];
    }
    const den = m2 * szz - sz * sz;
    const slope = m2 >= 2 && Math.abs(den) > 1e-9 ? (m2 * szy - sz * sy) / den : 0;
    const zMid = (z0 + z1) / 2;
    const yMid = m2 ? (sy - slope * sz) / m2 + slope * zMid : yTop;
    // ...and how far the edge RISES above the fitted line (G304): a swept
    // tip's top is a curve, and a pod seated on the line's midpoint sat
    // 1-3 mm deeper into the crown than its declared sink (GATE CLIP)
    let rise = 0;
    for (let k = 0; k < NB; k++) {
      if (hi[k] < -1e8) continue;
      const d = hi[k] - (yMid + slope * (zc[k] - zMid));
      if (d > rise) rise = d;
    }
    return { y: yTop, yMid, slope, zMid, x0, x1, z0, z1, n, rise };
  };
  // G185: on a biplane the tip lights sit on the plane the row chose (the
  // landing-light bay stays the first plane's — it is cut there)
  const W0 = window.CAGE_WING, C = window.CAGE_CREW;
  const liPl = +((window.CAGE_UI && window.CAGE_UI.P || {}).li_plane || 0);
  const W = (W0 && W0.planes && liPl && W0.planes[liPl]) ? W0.planes[liPl] : W0;
  const wb = W && box(W.group);
  if (wb) {
    // A WING IS NOT A BOX, AND THIS IS WHERE THAT BITES. The first cut took
    // the mounting height from the whole wing's bounding box — and a wing has
    // DIHEDRAL, so the box's mid-height is most of half a metre BELOW the tip.
    // Every lamp hung in clear air under the wing it was supposed to be in.
    //
    // The wing is asked about ITSELF instead: sample its own vertices in a
    // slice about the target station and take the local surface there. Same
    // instrument as the gear's `fitPad` and the pitot's root — put the part ON
    // the emitted surface rather than near it.
    const slice = (xAt, tol) => {
      let y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9, n = 0;
      const v = new THREE.Vector3();
      W.group.updateMatrixWorld(true);
      W.group.traverse(o => {
        if (!o.isMesh || !o.geometry) return;
        // THE WING GROUP IS NOT ONLY THE WING. It carries the LIFT STRUTS and
        // the PITOT MAST, both of which hang well below the aerofoil — and a
        // slice that includes them puts the local mid-thickness half a metre
        // low, which is a lamp in clear air under the wing it is supposed to
        // be in. The layer names its fittings `edFit_*` precisely so they can
        // be told apart; this is that name being used.
        if ((o.name || '').lastIndexOf('edFit_', 0) === 0) return;
        const pos = o.geometry.getAttribute('position');
        if (!pos) return;
        for (let i = 0; i < pos.count; i++) {
          v.set(pos.getX(i), pos.getY(i), pos.getZ(i))
            .applyMatrix4(o.matrixWorld).applyMatrix4(inv);
          if (Math.abs(v.x - xAt) > tol) continue;
          n++;
          if (v.y < y0) y0 = v.y; if (v.y > y1) y1 = v.y;
          if (v.z < z0) z0 = v.z; if (v.z > z1) z1 = v.z;
        }
      });
      return n ? { y: (y0 + y1) / 2, y0, y1, zLE: z1, zTE: z0, n } : null;
    };
    const span = wb.max.x - wb.min.x;
    // AT THE TIP, AND ONLY AT THE TIP. A 0.24 m band of span is not a tip: on
    // this wing it reports the section 120 mm inboard, which is 126 mm thick
    // against the tip's own 52 mm and a chord of 1.04 m against 0.43. A
    // fairing sized from it is more than twice the fitting the tip can carry,
    // and it hangs below the wing (G100).
    // `li_navSpan` replaces the 0.03 literal: how far INBOARD of the tip the
    // section is sampled. The 0.04 tolerance stays a tolerance — it is the
    // width of the sampling band, not a placement.
    // THE WINGTIP LIGHT IS A FITMENT ON THE TIP'S OWN OUTLINE (A7, 2026-09-21,
    // the user: "try fitments, because we have many wingtip types ... with
    // accurate positioning rules"). Six tip treatments (GEN_TIPS: square,
    // clipped, rounded, elliptical, Hoerner, winglet) and one rule for all of
    // them, read off the built wing rather than the table:
    //   1. THE LAST FULL STATION - the outermost span station whose chord is
    //      still the tip chord (the bow starts there: on a square tip it is
    //      the tip itself; on a rounded one the chord closes outboard of it).
    //      Found by walking inboard from the extreme in 2 cm slices until the
    //      chord stops growing (within 4 %).
    //   2. THE SEAT STATION - 30 % of that chord aft of its leading edge, plus
    //      the builder's `aft of the leading edge` nudge: forward of the spar,
    //      where every wingtip light sits, and on a bowed tip still on the
    //      outboard face rather than at the apex.
    //   3. THE SEAT POINT - the outermost skin vertex at that station (the
    //      outline of the tip in plan), `inboard from the tip` moved in along
    //      the outline's normal; the height is the local mid-thickness,
    //      `up / down in the section` moving it within the local thickness.
    //   4. THE FITTING'S FRAME - its height axis is the outline's OUTWARD
    //      NORMAL there (pure outboard on a square tip, swung forward on a
    //      round one, so the fairing lies ON the tip's face whatever the
    //      bow), its length the outline's tangent, nose forward.
    //   5. SEATED: a third of the fairing's height buried in the skin, so it
    //      meets the surface instead of floating off it (site.sink).
    // A winglet's plan outline is the winglet's own edge, which is the right
    // face for it too (the rule walks the outline of whatever is outermost).
    const tipFit = (sgn) => {
      // the wing's own probes (G133): the skin's top and bottom at a plan
      // position, null off the planform - the outline is where they stop
      const over = W.overAt, under = W.underAt;
      if (typeof over !== 'function' || typeof under !== 'function') return null;
      // THE PROBES ANSWER IN THE WING GROUP'S OWN FRAME (its origin sits at
      // the wing's anchor height: measured (0, 1.328, 0) on the Cessna) and
      // everything below is in the light layer's, so the extreme and the
      // seat go through the wing's matrix and back through `inv`
      W.group.updateMatrixWorld(true);
      const wl = new THREE.Matrix4().copy(W.group.matrixWorld).premultiply(inv);   // wing local -> light local
      const toL = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(wl).toArray();
      const wlInv = new THREE.Matrix4().copy(wl).invert();
      const ext = new THREE.Vector3(sgn > 0 ? wb.max.x : wb.min.x, 0, 0).applyMatrix4(wlInv);
      const xExt = ext.x;
      const N = 48;
      const zb0 = (W.box && W.box.min) ? W.box.min[2] : wb.min.z, zb1 = (W.box && W.box.max) ? W.box.max[2] : wb.max.z;
      const edge = (x, fromFront) => {           // the LE (or TE) z at station x, wing frame
        for (let k = 0; k <= N; k++) {
          const z = fromFront ? zb1 - (zb1 - zb0) * k / N
                              : zb0 + (zb1 - zb0) * k / N;
          if (over(x, z) && under(x, z)) return z;
        }
        return null;
      };
      const chordAt = x => { const l = edge(x, true), t = edge(x, false); return (l != null && t != null) ? l - t : 0; };
      // G468: ON A WINGLET THE LIGHT RIDES THE BLADE'S TOP LEADING CORNER
      // (the airliner idiom - the probes below see the blade as a very
      // thick station and seat the pod on its inboard face). The wing's
      // own skin is read: the highest vertices within the outboard metre
      // are the winglet's top edge, the most forward of them its LE corner.
      // The pod stands on the top edge, its axis the blade's own (15 deg
      // off the vertical, outboard), its body running aft along the edge.
      const tipKind = (typeof GEN_TIPS !== 'undefined' && window.CAGE_UI && window.CAGE_UI.P)
        ? Object.keys(GEN_TIPS)[Math.round(window.CAGE_UI.P.wgTip) || 0] : null;
      if (tipKind === 'winglet' && GEN_TIPS.winglet.fin > 0) {
        const v = new THREE.Vector3(), wg = new THREE.Matrix4().copy(W.group.matrixWorld).invert();
        const pts = [];
        W.group.traverse(o => {
          if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
          if (!/^(edWing|wing)/i.test(o.name || '') && !(o.material && o.material.userData && o.material.userData.aeroSurf)) return;
          o.updateMatrixWorld(true);
          const m = new THREE.Matrix4().multiplyMatrices(wg, o.matrixWorld);
          const pa = o.geometry.attributes.position;
          for (let i = 0; i < pa.count; i++) {
            v.fromBufferAttribute(pa, i).applyMatrix4(m);
            if (sgn * v.x > sgn * xExt - 1.0) pts.push([v.x, v.y, v.z]);
          }
        });
        if (pts.length > 8) {
          let yMax = -1e9; for (const q of pts) if (q[1] > yMax) yMax = q[1];
          const top = pts.filter(q => q[1] > yMax - 0.025);
          let le = top[0]; for (const q of top) if (q[2] > le[2]) le = q;
          let te = top[0]; for (const q of top) if (q[2] < te[2]) te = q;
          const cTop = Math.max(0.05, le[2] - te[2]);
          const zSeat = le[2] - Math.max(0.03, cTop * 0.25) - navChord;
          // the top edge's own slope (sweep): the pod's body runs along it
          let tx = 0, ty = te[1] - le[1], tz = te[2] - le[2];
          const tl = Math.hypot(tx, ty, tz) || 1; ty /= tl; tz /= tl;
          const cant = 15 * Math.PI / 180;
          const ax = [sgn * Math.sin(cant), Math.cos(cant), 0];
          const at = top.reduce((b, q) => Math.abs(q[2] - zSeat) < Math.abs(b[2] - zSeat) ? q : b, top[0]);
          const p = toL(at[0] - ax[0] * navSpan, at[1] - ax[1] * navSpan, zSeat);
          return { p, ax, chord: [tx, ty, tz], thick: 0.03, len: Math.max(0.10, cTop * 0.35),
                   xFull: at[0], chordFull: cTop };
        }
      }
      // 1. the last full station: the chord stops growing (within 4 %)
      let xFull = xExt - sgn * 0.02, cFull = 0;
      for (let d = 0.02; d < Math.min(1.5, span * 0.45); d += 0.02) {
        const x = xExt - sgn * d, c1 = chordAt(x);
        if (!(c1 > 0.02)) continue;
        const c2 = chordAt(xExt - sgn * (d + 0.10)) || c1;
        xFull = x; cFull = c1;
        if (c1 >= c2 * 0.96) break;
      }
      if (!(cFull > 0.05)) return null;
      // 2. the seat station
      const zLE = edge(xFull, true);
      if (zLE == null) return null;
      const zSeat = zLE - Math.max(0.05, cFull * 0.30) - navChord;
      // 3. the outline at a station: the outermost x still on the planform,
      // bisected between the last full station and the extreme
      const outline = z => {
        let xi = xFull, xo = xExt + sgn * 0.02;
        if (!(over(xi, z) && under(xi, z))) return null;
        for (let i = 0; i < 18; i++) {
          const xm = (xi + xo) / 2;
          if (over(xm, z) && under(xm, z)) xi = xm; else xo = xm;
        }
        return xi;
      };
      const x0 = outline(zSeat), xF = outline(zSeat + 0.04), xA = outline(zSeat - 0.04);
      if (x0 == null) return null;
      // 4. the frame: the outline's tangent (aft) and its outward normal
      let tx = 0, tz = -1;
      if (xF != null && xA != null) { tx = xA - xF; tz = -0.08; }
      const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
      let nx = -tz, nz = tx;
      if (sgn * nx < 0) { nx = -nx; nz = -nz; }
      // the local thickness, a centimetre inside the outline
      const xs = x0 - sgn * 0.012;
      const t = over(xs, zSeat), u = under(xs, zSeat);
      const thick = (t && u) ? Math.max(0.02, t.y - u.y) : 0.04;
      const yMid = (t && u) ? (t.y + u.y) / 2 + navRise * thick * 0.5 : 0;
      // 3. (cont.) the builder's inboard nudge, along the normal - and into
      // the light layer's frame
      const p = toL(x0 - nx * navSpan, yMid, zSeat - nz * navSpan);
      return { p, ax: [nx, 0, nz], chord: [tx, 0, tz], thick,   // chord runs AFT: the pod's lens is at the seat, its body behind
               len: Math.max(0.12, cFull * 0.12), xFull, chordFull: cFull };
    };
    const fitR = tipFit(1), fitL = tipFit(-1);
    // THE LIGHT SITS AT THE TIP'S LEADING QUARTER - forward, because being
    // seen from ahead is the entire purpose of a navigation light.
    // G209: cage +x is the PORT wing (model +z; the crew layer's "pilot's
    // right = -x"), so the lamp at max.x wears the port RED and the one at
    // min.x the starboard GREEN. They were the other way round: a green
    // lens on the left wing of every build since G96.
    if (fitR) out.navR = Object.assign({ col: 0xff2a1e, pod: true, noseLens: true, sink: 0.34 }, fitR);
    if (fitL) out.navL = Object.assign({ col: 0x18e04a, pod: true, noseLens: true, sink: 0.34 }, fitL);
    // THE LANDING AND TAXI LAMPS LIVE IN THE LEADING EDGE, inboard, where the
    // spar is deep enough to carry them and the prop wash is not.
    //
    // A FRACTION OF THE SEMISPAN, which is what the wing's own classifier
    // measures against. The first cut took the same 0.24 against the FULL
    // span here and the semispan there, so the cut and the lamp landed a
    // metre apart — the bay was declared in one place precisely so this could
    // not happen, and it happened anyway because the two sides read the
    // fraction against different bases. The base is part of the declaration.
    // THE LAMP GOES BEHIND THE LENS, and it is placed from the LENS ITSELF.
    // Slicing the wing for a height was the first answer and it put the lamp
    // in clear air below the wing: at this station the LIFT STRUT crosses the
    // slice, and a strut hangs half a metre down. Excluding fittings by name
    // fixed one station and not this one.
    //
    // The wing layer already CUT the bay and named the glass `edLens_wing`.
    // That object is the hole, so it is also the answer: the lamp sits at the
    // lens's own centre, pushed aft into the D-nose behind it. Two layers, one
    // measurement, and it is the measurement one of them actually made.
    // ONE LENS SPANS BOTH WINGS — the bay class collects the faces from both
    // sides into one part, so its bounding box is centred on the aeroplane and
    // its middle is the fuselage. The STATION comes from what the wing says it
    // cut, and the height and the leading edge come from the lens itself.
    // EACH SIDE HAS ITS OWN BAY NOW (G98), published as a real box in this
    // same frame — so the lamp is placed from the hole it sits in rather than
    // from a station reconstructed out of the request that made it. It also
    // goes FAR ENOUGH AFT that the housing is inside the aerofoil: the wing is
    // thin near the leading edge and a cup at the lens bulges through both
    // surfaces.
    const B = window.CAGE_WING_BAY;
    const pR = B && lampFit(B.R, B.profR, B.depth),
          pL = B && lampFit(B.L, B.profL, B.depth);
    if (pR || pL) {
      if (pR) out.wingLampR = pR;
      if (pL) out.wingLampL = pL;
      // ONE BAY (li_baySide 2, the starboard bay alone; the R bay is the PORT one, +x): the landing lamp - the R bay's - goes in it, and no taxi lamp
      if (!pR && pL && Math.round(+P.li_baySide || 0) === 2) { out.wingLampR = pL; delete out.wingLampL; }
    } else {
      // NO BAY, NO LAMP (G304, the fitment study P2). The fallback put a
      // proud housing 10 mm BEHIND the leading edge, inside the D-nose —
      // 42 mm into the wing on the twin-boom build (GATE CLIP), a lamp
      // nobody could see and a skin nothing could pass through. The G296
      // rule for the cabin holds here too: a lamp goes on something the
      // wing offers, and a wing that cut no bay offers nothing.
      out.wingLampNone = 'no bay cut';
    }
  }
  // THE BEACON IS ON TOP OF THE FIN, so it is placed at the top of the fin's
  // own geometry. The layer publishes a mesh in cage units and no group, so
  // the bound is taken from the SCENE OBJECT that carries it — and from the
  // scene the post hook was handed, not from `window.CAGE_UI_SCENE`, which
  // only the GAME sets. Reading that global put the beacon on every aeroplane
  // in the game and none on the bench, which is a light that exists in one of
  // the two places it is supposed to.
  //
  // AND THE FIN GROUP IS NOT ONLY THE FIN (G100, user: "the beacon is wrongly
  // positioned ... really off, fore by 0.8 meter or so, and too much up by
  // 10-20 cm"). They were right to the decimetre, and the cause is the G96
  // wing lesson arriving on the tail. `cageLayer:fin` carries the STABILISER
  // as well, which reaches forward to the fuselage — so the group's box runs
  // z -2.62 to +0.41 and its midpoint is z -1.10, while the fin's own tip
  // chord is centred on z -2.05. Nearly a metre of tailplane, straight into
  // the beacon's station.
  //
  // The fin is asked about ITSELF, the same way the wing is above: take the
  // group's own vertices, keep the TOP SLICE, and read the chord centre and
  // the apex off that. The top of a fin is fin and nothing else, whatever the
  // group is called and whatever else is in it.
  if (scene && scene.children) {
    for (const ch of scene.children) {
      if ((ch.name || '').indexOf('cageLayer:fin') !== 0) continue;
      // THE CROWN'S OWNER (G300, the fitment study P1): with finCut 2 the
      // fin's crown IS the rudder (the horn keeps it, _fin_gen finCutMesh),
      // so a beacon sliced off the whole group sat on rudder geometry and
      // stayed still while the rudder turned; with finCut 1 the slice spanned
      // fin and rudder and its z-midpoint could land on the hinge line. The
      // slice is taken off the ONE object that owns the crown, and the lamp
      // names it (`partOf`) so the join bakes the beacon into that part.
      const wantRud = Math.round(+P.finCut || 0) === 2;
      const host = ch.children.find(o => (o.name || '').lastIndexOf(wantRud ? 'edSurf_rud' : 'edFinSkin', 0) === 0) || ch;
      const t = topSlice(host, inv);
      if (!t) continue;
      // laid along the fitted edge, and SEATED on it: `sink` says how much of
      // the fairing stays inside the fin. It used to straddle unconditionally
      // — centre ON the line, half the pod inside — and with DoubleSide on
      // both the lodge and the lens that reads as the red light showing
      // through the fin, which is what the user reported.
      const m = t.slope, k = Math.hypot(1, m);
      // `sink` replaces the straddle. The comment above described the old
      // behaviour and its reason ("which is where the bracketry of a real one
      // goes") — true of the BRACKETRY, and the fairing is not bracketry.
      // ONE BEACON PER FIN, ON THAT FIN (G267, the user: "a lamp that
      // expects a single boom/fin and that needs to be duplicated and
      // repositioned"). The station was x 0 whatever the fin's own x, and
      // the loop overwrote one record per fin group: on twin booms the one
      // beacon hung in mid-air on the centreline. The top slice knows the
      // fin's x; the second fin is `beacon2`.
      const site = { p: [0.5 * (t.x0 + t.x1), t.yMid + (t.rise || 0), t.zMid], ax: [0, 1 / k, -m / k],
                     chord: [0, -m / k, -1 / k], sink: beaconSink,
                     len: (t.z1 - t.z0) * k, thick: t.x1 - t.x0, pod: true,
                     partOf: host !== ch ? host.name : null };
      if (!out.beacon) out.beacon = site; else if (!out.beacon2) out.beacon2 = site;
    }
    // THE TAIL LIGHT IS WHITE AND FACES AFT (G295; the table's own note said
    // "tail white" and no lamp was ever drawn for it). On a fin it sits at
    // the rudder's trailing edge high up — the aft-most vertex of the fin
    // group's upper half; between twin booms at the stabiliser's centre
    // trailing edge — the aft-most vertex of the stab group near x 0. A
    // recessed lens on a lodge, its axis aft.
    // ...and the vertex's OWNER rides along (G300): the aft-most vertex of a
    // fin group is the RUDDER's trailing edge, and a lamp drawn there must
    // turn with the rudder — it names the `edSurf_*` / `ed*Skin*` object
    // the vertex belongs to, and the join bakes the lamp into that part
    const aftMost = (obj, pick) => {
      const v = new THREE.Vector3();
      let best = null, yTop = -1e9, yLo = 1e9;
      const pts = [];
      obj.updateMatrixWorld(true);
      obj.traverse(o => {
        if (!o.isMesh || !o.geometry) return;
        const pos = o.geometry.getAttribute('position');
        if (!pos) return;
        let owner = null;
        for (let a = o; a && a !== obj; a = a.parent)
          if (a.name && /^(edSurf_|edFinSkin|edStabSkin|edFinVentral)/.test(a.name)) { owner = a.name; break; }
        for (let i = 0; i < pos.count; i++) {
          v.set(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(o.matrixWorld).applyMatrix4(inv);
          pts.push([v.x, v.y, v.z, owner]);
          if (v.y > yTop) yTop = v.y;
          if (v.y < yLo) yLo = v.y;
        }
      });
      for (const q of pts) if (pick(q, yTop, yLo) && (!best || q[2] < best[2])) best = q;
      return best;
    };
    let tailPt = null;
    const booms = (typeof window !== 'undefined') && window.CAGE_BOOMS;
    for (const ch of scene.children) {
      const nm = ch.name || '';
      if (booms && nm === 'cageLayer:stab')
        tailPt = aftMost(ch, q => Math.abs(q[0]) < 0.06);
      else if (!booms && nm === 'cageLayer:fin' && !tailPt)
        tailPt = aftMost(ch, (q, yT, yL) => q[1] > yL + 0.55 * (yT - yL) && q[1] < yT - 0.08 * (yT - yL));
    }
    if (tailPt) out.navT = { p: [tailPt[0], tailPt[1], tailPt[2] + 0.012], ax: [0, 0, -1],
                             col: 0xfff6e8, recess: true, r: 0.018, partOf: tailPt[3] || null };
  }
  if (C && C.A) {
    const A = C.A;
    const seats = C.seatsAt || [];
    const pilot = seats.find(s => s.pilot) || seats[0];
    // THE CEILING IS MEASURED, NOT ASSUMED (user, 2026-08-31: "The interior
    // lights should indeed be on the ceiling, but right now they stick to the
    // wing... it should stick to the top of the fuselage, preferably on a
    // structural element, oriented correctly").
    //
    // WHAT THE REPORT IS, exactly: `A.roofY` is `spec.cabin.roofY`, a pure
    // fuselage number, and there is no wing-relative cabin-lamp anchor
    // anywhere in this file. But on a HIGH wing `yAnchor = deckY + 0.01`
    // (_cage_wing.js) puts the wing AT the deck — measured on the stock build,
    // roofY 0.607 against yAnchor 0.632, twenty-five millimetres apart — so a
    // roof lamp and the wing are in the same place and the lamp reads as hung
    // off the wing. It is not attached to it and never was.
    //
    // The fix is not a different number, it is a MEASUREMENT: ask the cage for
    // the ceiling it actually built over this seat, the way the wing lamps ask
    // the wing about itself, and hang the lamp from that with its axis along
    // the surface's own inward normal. Then it is right for a high wing, a low
    // wing and a parasol without knowing which it is on.
    // CABIN-CRAFT (2026-11-02, the user: "the placement of interior lights remains funny, it probably needs stronger
    // rules; find flat faces, try and stick on the ceiling, but not where there are windows. Never stick on bubble
    // canopies or any sort of glass. Stick to the aft bulkhead if no other option, or into the shoulder").
    // Measured before (tools/_cabinlamp_probe.js over the CABINLAMP set): 11 of 21 cabin lamps on glass or within reach
    // of it - the Jodel's and Rufus's touched the pilot window, the float Cessna's and the skylight build's the sky
    // windows, the bubble's arch lamp the windscreen. THE GLASS, ONCE PER BUILD: every glazed face of the sheet
    // (CAGE_GLASS_MATS - the panes, the screens, the skylights, a knife's drawn panes), in metres, so a rung can ask
    // whether a spot is clear of it -
    //   clear   no glass vertex within the lamp's own radius + 10 cm (not BESIDE a window: at 5 cm the twin's lamps
    //           still hugged the windscreen's rear corners), and no glass face along the surface's outward normal
    //           within 0.5 m (not UNDER a skylight or a bubble)
    const GLM = (window.CAGE2 && window.CAGE2.CAGE_GLASS_MATS) ||
      new Set(['windshield', 'pilotWindow', 'pasengerWindow', 'drawnPane', 'skyWindows']);
    const GL = { tri: [], pts: [] };
    {
      const M = window.CAGE_UI && window.CAGE_UI.MS;
      const k = (window.CAGE2 ? window.CAGE2.CAGE_UNIT : 1) *
                ((window.CAGE_UI && window.CAGE_UI.P && window.CAGE_UI.P.planeScale) || 1);
      if (M && M.V && M.F) for (const f of M.F) {
        if (!GLM.has(f.m) || f.v.length < 3) continue;
        const q = f.v.map(vi => [M.V[vi][0] * k, M.V[vi][1] * k, M.V[vi][2] * k]);
        for (const v of q) GL.pts.push(v);
        for (let i = 1; i + 1 < q.length; i++) GL.tri.push([q[0], q[i], q[i + 1]]);
      }
    }
    const rayHit = (o, d, T) => {              // Moller-Trumbore: the ray's distance to the triangle, or null
      const a = T[0], e1 = [T[1][0] - a[0], T[1][1] - a[1], T[1][2] - a[2]], e2 = [T[2][0] - a[0], T[2][1] - a[1], T[2][2] - a[2]];
      const pv = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]];
      const det = e1[0] * pv[0] + e1[1] * pv[1] + e1[2] * pv[2];
      if (Math.abs(det) < 1e-12) return null;
      const inv = 1 / det, tv = [o[0] - a[0], o[1] - a[1], o[2] - a[2]];
      const u = (tv[0] * pv[0] + tv[1] * pv[1] + tv[2] * pv[2]) * inv;
      if (u < 0 || u > 1) return null;
      const qv = [tv[1] * e1[2] - tv[2] * e1[1], tv[2] * e1[0] - tv[0] * e1[2], tv[0] * e1[1] - tv[1] * e1[0]];
      const v = (d[0] * qv[0] + d[1] * qv[1] + d[2] * qv[2]) * inv;
      if (v < 0 || u + v > 1) return null;
      const t = (e2[0] * qv[0] + e2[1] * qv[1] + e2[2] * qv[2]) * inv;
      return t > 1e-4 ? t : null;
    };
    const clearOfGlass = (p, nIn, kind) => {
      const r = (LIGHTS[kind || 'flood'].w / 2) * Math.max(0.2, +P.li_lampSize || 1) + 0.10;
      for (const q of GL.pts) if (Math.abs(q[0] - p[0]) < r && Math.abs(q[1] - p[1]) < r && Math.abs(q[2] - p[2]) < r &&
                                  Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < r) return false;
      if (nIn) {
        const up = [-nIn[0], -nIn[1], -nIn[2]];
        for (const T of GL.tri) { const t = rayHit(p, up, T); if (t != null && t < 0.5) return false; }
      }
      return true;
    };
    // A CEILING IS FLAT ENOUGH TO TAKE A LAMP: its downward normal within ~37 degrees of plumb (|n.y| >= 0.80; the
    // G296 roof test, 0.55, kept the cabin SIDES out and let a curved roof's flank, beside the window, in)
    const CEIL_FLAT = 0.80;
    const ceilAt = (x, z, rad, kind) => {
      const M = window.CAGE_UI && window.CAGE_UI.MS;
      if (!M || !M.V || !M.F) return null;
      const k = (window.CAGE2 ? window.CAGE2.CAGE_UNIT : 1) *
                ((window.CAGE_UI.P && window.CAGE_UI.P.planeScale) || 1);
      // the CEILING is the interior's own liner where there is one and the
      // skin's roof band otherwise — both are named, so neither is guessed
      const ROOF = { ceilingLoop: 1, body: 1, plywood: 1, cloth: 1,
                     composite: 1, toele: 1, waistband: 1,
                     headliner: 1, cabWall: 1 };   // CABIN-INTERIOR: the liner's split, still the liner
      // A CEILING FACES DOWN AND IS IN THE UPPER HALF OF THE CABIN. Both
      // halves are needed and the first cut had neither: filtering only on
      // "above the waist" and taking the LOWEST match returned a face 34 mm
      // over the waist rail — a cabin SIDE, 573 mm below the roof line — and
      // the lamp would have been mounted on the wall.
      const hi = (A.waistY + A.roofY) / 2;
      const near = [];
      for (const f of M.F) {
        if (!ROOF[f.m] || f.v.length < 3) continue;
        let cx = 0, cy = 0, cz = 0;
        for (const vi of f.v) {
          cx += M.V[vi][0]; cy += M.V[vi][1]; cz += M.V[vi][2];
        }
        cx = cx / f.v.length * k; cy = cy / f.v.length * k;
        cz = cz / f.v.length * k;
        if (cy < hi) continue;                       // not in the roof half
        const d = Math.hypot(cx - x, cz - z);
        if (d > (rad || 0.45)) continue;             // near this seat, not the whole tube
        // the face's own normal, so a high SIDE panel cannot pass for a roof
        const a = M.V[f.v[0]], b = M.V[f.v[1]], c = M.V[f.v[2]];
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
        const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
        const ny = uz * vx - ux * vz;
        const nl = Math.hypot(uy * vz - uz * vy, ny, ux * vy - uy * vx);
        if (!(nl > 1e-12) || Math.abs(ny / nl) < 0.55) continue;
        // the face's INWARD normal (down into the cabin), for the lamp's axis
        const sg = ny > 0 ? -1 : 1;
        near.push({ y: cy, x: cx, z: cz, flat: Math.abs(ny / nl),
                    n: [sg * (uy * vz - uz * vy) / nl, sg * ny / nl, sg * (ux * vy - uy * vx) / nl] });
      }
      if (!near.length) return null;
      // (CABIN-CRAFT: the crown is the structure's - every roof face counts; the lamp's own face must then be flat
      // enough and clear of glass: over a skylight the crown is the glass's frame, and the liner face under it is
      // refused)
      // THE CROWN FIRST, THEN THE LINER UNDER IT. Taking the LOWEST qualifying
      // face was the first cut and it was wrong twice over: `body` is the whole
      // fuselage skin, not just its roof, so a high SIDE panel qualifies, and
      // the lowest of those sat 269 mm under the roof line — the lamp would
      // have been screwed to the cabin wall. The crown is unambiguous; the
      // liner, when the interior built one, is the first surface under it.
      let crown = -1e9;
      for (const q of near) if (q.y > crown) crown = q.y;
      // (CABIN-CRAFT: ...and THE LINER IS THE LOWEST LAYER WHERE IT IS, not the lowest face anywhere in the band. On a
      // curved roof the lowest face of the band is its flank, at the window head, which is where the twin's and the
      // Cessnas' lamps went - "funny". So a face is the liner when nothing of the band lies under it within 4 cm
      // across; of those, flat enough and clear of glass, the one nearest over the seat)
      // (CAR-3, 13 Nov: a PADDED headliner, hdlDepth - its underside lies the slab's depth and the shell's under the
      // crown; the band reaches it, or the lamp hung on the skin inside the slab and the cabin went dark)
      const padD = (+P.hdlOn && +P.hdlDepth > 0) ? (+P.hdlDepth + Math.max(0, +P.skinT || 0)) * k : 0;
      const band = near.filter(q => q.y > crown - 0.06 - padD);
      let best = null, bd = 1e9;
      for (const q of band) {
        if (q.flat < CEIL_FLAT) continue;
        if (band.some(o => o !== q && o.y < q.y - 0.005 && Math.hypot(o.x - q.x, o.z - q.z) < 0.04)) continue;
        const d = Math.hypot(q.x - x, q.z - z);
        if (d < bd - 1e-9 && clearOfGlass([q.x, q.y, q.z], q.n, kind)) { bd = d; best = q; }
      }
      return best;
    };
    // WHERE A CABIN LAMP MOUNTS IS WHAT THE CABIN'S TOP IS (G296, the user:
    // "a skylight, a closed canopy or a bubble will have the ceiling lamps
    // behave real differently. We need to be clever about this and stick
    // them where they should"; the audit: futureDesigns/INTERIOR-LIGHTING-
    // 2026-09-12.md). One rule and one exception (G267's bubble) served four
    // kinds of top: over a SKYLIGHT `ceilAt` refuses the glass, finds nothing
    // and the G94 fallback hung the dome in the middle of the pane; an open
    // cockpit got a lamp in the air; a convertible got one on its removable
    // top. Now each seat tries a LADDER of real structures, in order, and
    // the first that exists wins — every rung a measured face or ring of
    // the cage, never a spec number, each with its own aim:
    //   roof     a downward face of the liner / roof skin over the seat
    //   frame    the ceiling-loop rail beside the glass (a skylight bay)
    //   header   the windscreen's top bow (a convertible: fixed structure)
    //   arch     the canopy's rear bow (a bubble), aimed forward-down
    //   coaming  the glareshield's aft lip (an open cockpit): a map light
    // A seat with no rung gets no lamp — and no lamp is ever in the air.
    const P0 = window.CAGE_UI && window.CAGE_UI.P;
    const canopy = P0 ? Math.round(+P0.canopy || 0) : 0;     // 0 closed 1 convertible 2 open 3 bubble
    const aimAt = (p, q) => nrm([q[0] - p[0], q[1] - p[1], q[2] - p[2]]);
    // THE FLANGE MEETS THE STRUCTURE (the pedalier's lesson, G296): a
    // fitting's flange sits 0.62 r behind its face (PROF.can), so the face
    // stands that far off the surface along the aim, less a millimetre
    const sizeK0 = Math.max(0.2, +P.li_lampSize || 1);
    const sink = kind => 0.62 * (LIGHTS[kind].w / 2) * sizeK0 - 0.001;
    const off = (q, ax, d) => [q[0] + ax[0] * d, q[1] + ax[1] * d, q[2] + ax[2] * d];
    const headOf = s => [s.x, A.waistY + 0.22, s.zBack + 0.15];     // where the light is wanted
    const kU = (window.CAGE2 ? window.CAGE2.CAGE_UNIT : 1) * ((P0 && P0.planeScale) || 1);
    const ringPt = (name, lv) => {
      const r = (A.rings || []).find(q => q.name === name);
      const q = r && r.lv && r.lv[lv];
      return q ? [q.x * kU, q.y * kU, q.z * kU] : null;
    };
    const M0 = window.CAGE_UI && window.CAGE_UI.MS;
    // THE FLANGE STAYS INSIDE (CABIN-SHOTS, 3 Nov: the twin's two front roof lamps showed as domes through the
    // windscreen's frame band from outside - the flange, 1.34 r wide (PROF.can), lies flat on the liner where the roof
    // falls to the screen, and its rim stood out through the skin). Every point of the rim (12 round it, in the
    // flange's plane) must have a face of the sheet over it, 2 mm clear; else the rung is refused and the ladder goes on.
    const skinOver = (q, ax, R) => {
      const M = M0;
      if (!M || !M.V || !M.F) return true;
      const tris = [];
      for (const f of M.F) {
        if (f.v.length < 3) continue;
        const pts = f.v.map(vi => [M.V[vi][0] * kU, M.V[vi][1] * kU, M.V[vi][2] * kU]);
        if (!pts.some(p => p[1] > q[1] - 0.05 && Math.hypot(p[0] - q[0], p[2] - q[2]) < R + 0.15)) continue;
        for (let n = 1; n + 1 < pts.length; n++) tris.push([pts[0], pts[n], pts[n + 1]]);
      }
      const u0 = Math.abs(ax[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
      const u = nrm([ax[1] * u0[2] - ax[2] * u0[1], ax[2] * u0[0] - ax[0] * u0[2], ax[0] * u0[1] - ax[1] * u0[0]]);
      const v = [ax[1] * u[2] - ax[2] * u[1], ax[2] * u[0] - ax[0] * u[2], ax[0] * u[1] - ax[1] * u[0]];
      for (let n = 0; n < 12; n++) {
        const t = 2 * Math.PI * n / 12, c = Math.cos(t) * R, sn = Math.sin(t) * R;
        const x = q[0] + u[0] * c + v[0] * sn, y = q[1] + u[1] * c + v[1] * sn, z = q[2] + u[2] * c + v[2] * sn;
        let over = false;
        for (const [a, b, d] of tris) {
          const dd = (b[2] - d[2]) * (a[0] - d[0]) + (d[0] - b[0]) * (a[2] - d[2]);
          if (Math.abs(dd) < 1e-12) continue;
          const l1 = ((b[2] - d[2]) * (x - d[0]) + (d[0] - b[0]) * (z - d[2])) / dd;
          const l2 = ((d[2] - a[2]) * (x - d[0]) + (a[0] - d[0]) * (z - d[2])) / dd;
          if (l1 < -1e-6 || l2 < -1e-6 || l1 + l2 > 1 + 1e-6) continue;
          if (l1 * a[1] + l2 * b[1] + (1 - l1 - l2) * d[1] > y + 0.002) { over = true; break; }
        }
        if (!over) return false;
      }
      return true;
    };
    // (CABIN-CRAFT: the ceiling-loop rail beside a skylight - G296's frame rung - left the ladder: it stands beside the glass)
    const roofAt = s => {
      // a face DIRECTLY over the seat (16 cm), and the lamp on that face —
      // not at the seat's own x under whatever the wider search found
      // (CABIN-CRAFT: ...or, when every face over the seat is flank, or beside or under glass, the nearest clear one
      // within 0.45 m: a skylight cabin's lamp moves to the solid roof fore or aft of the pane)
      const R = 1.34 * (LIGHTS[s.kind].w / 2) * sizeK0;
      // LINER-BACK (9 Nov, the user's yes): the liner is now the skin's back face, so the flange laid on it has no lining
      // under the skin to sink into - on a convex roof its rim stood out and every roof rung was refused. The lamp comes
      // down its own axis (up to 14 mm, the old ply lining's depth) until the rim clears the skin; the drop is kept.
      const inside = c => {
        if (!c) return false;
        const n = c.n || [0, -1, 0];
        // (10 Nov: up to 6 mm only - a 10 mm drop hung the twin's left pax lamp under the bare aluminium by the window
        // pillar, CABINLAMP red; a deeper drop gives the site up and the ladder looks a little further aft)
        for (const d of [0, 0.002, 0.004, 0.006]) {
          const q = [c.x + n[0] * d, c.y + n[1] * d, c.z + n[2] * d];
          if (skinOver(q, n, R)) { if (d) { c.x = q[0]; c.y = q[1]; c.z = q[2]; c.drop = d; } return true; }
        }
        return false;
      };
      let cl = ceilAt(s.x, s.zBack + 0.12, 0.16, s.kind);
      // a face over the seat whose flange would stand out (the roof falling to a raked screen): the same search a
      // little further aft, over the head, before the ladder gives the roof up
      if (cl && !inside(cl)) {
        cl = null;
        for (const dz of [0.06, 0, -0.06]) { const c = ceilAt(s.x, s.zBack + dz, 0.16, s.kind); if (inside(c)) { cl = c; break; } }
        if (!cl) return null;
      }
      cl = cl || ceilAt(s.x, s.zBack + 0.12, 0.45, s.kind);
      if (!cl || !inside(cl)) return null;
      const ax = cl.n || [0, -1, 0];
      return { p: off([cl.x, cl.y, cl.z], ax, sink(s.kind)), ax, onCeiling: true, rung: 'roof' };
    };
    const headerAt = s => {
      const h = ringPt('wsFront', 'roof') || ringPt('aeroWsA', 'roof');
      if (!h) return null;
      const q = [s.x * 0.6, h[1], h[2] - 0.02], ax = aimAt(q, headOf(s));
      return { p: off(q, ax, sink(s.kind)), ax, onCeiling: true, rung: 'header' };
    };
    // the bubble's rear bow: the aft-most station of the canopy glass over
    // the cabin, at the fuselage's own roof line there
    const archAt = s => {
      if (!M0 || !M0.V || !M0.F) return null;
      let zA = 1e9;
      for (const f of M0.F) {
        if (f.m !== 'windshield' && f.m !== 'pilotWindow' && f.m !== 'skyWindows') continue;
        for (const vi of f.v) { const z = M0.V[vi][2] * kU; if (z < zA) zA = z; }
      }
      if (zA > 1e8 || zA > s.zBack + 0.10) return null;           // no hood behind this seat
      // the fuselage's top at that station: the highest vertex of anything
      // that is not glass near the centreline there (the turtledeck's skin
      // is a pillar band here, not `body`)
      let yR = -1e9;
      const GLASS = { windshield: 1, pilotWindow: 1, pasengerWindow: 1, skyWindows: 1, joint: 1 };
      for (const f of M0.F) {
        if (GLASS[f.m]) continue;
        for (const vi of f.v) {
          const z = M0.V[vi][2] * kU, y = M0.V[vi][1] * kU;
          if (Math.abs(z - zA) < 0.06 && Math.abs(M0.V[vi][0] * kU) < 0.12 && y > yR) yR = y;
        }
      }
      if (yR < -1e8) yR = A.roofY;
      const q = [s.x * 0.5, yR, zA + 0.02], ax = aimAt(q, headOf(s));
      return { p: off(q, ax, sink(s.kind)), ax, onCeiling: false, rung: 'arch' };
    };
    // CABIN-CRAFT: THE AFT BULKHEAD - the interior's own (`bulkhead`, intBulk) or, on a pusher pod, the aft firewall -
    // the first one aft of the seat: its cabin face (normal along the axis), two thirds up from the waist to the roof
    // on the seat's own side, clear of glass, aimed at the seat's lap
    const bulkheadAt = s => {
      if (!M0 || !M0.V || !M0.F) return null;
      const zS = s.zBack + 0.05, yT = A.waistY + 0.66 * (A.roofY - A.waistY), xT = s.x * 0.7;
      const cand = [];
      for (const f of M0.F) {
        if ((f.m !== 'bulkhead' && f.m !== 'bulkTrim' && f.m !== 'firewall') || f.v.length < 3) continue;   // (+ AFT-BULKHEAD's upper panel)
        let cx = 0, cy = 0, cz = 0;
        for (const vi of f.v) { cx += M0.V[vi][0]; cy += M0.V[vi][1]; cz += M0.V[vi][2]; }
        cx = cx / f.v.length * kU; cy = cy / f.v.length * kU; cz = cz / f.v.length * kU;
        if (cz > zS || cy < A.waistY || cy > A.roofY) continue;       // aft of the seat, between the waist and the roof
        const a = M0.V[f.v[0]], b = M0.V[f.v[1]], c = M0.V[f.v[2]];
        const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
        const n = nrm([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]);
        if (Math.abs(n[2]) < 0.8) continue;                            // a wall across the cabin, not its rim
        cand.push({ p: [cx, cy, cz], n: n[2] < 0 ? [-n[0], -n[1], -n[2]] : n,   // the cabin side faces forward
                    poly: f.v.map(vi => [M0.V[vi][0] * kU, M0.V[vi][1] * kU, M0.V[vi][2] * kU]) });
      }
      if (!cand.length) return null;
      let zB = -1e9;
      for (const q of cand) if (q.p[2] > zB) zB = q.p[2];             // the first bulkhead aft of the seat
      // AT THE SEAT'S OWN SPOT, not a face's centre: a bulkhead is a few big faces, and their centres put the pilot's
      // and the right seat's lamps in one place - the face whose outline holds (xT, yT), the point on its plane
      const inPoly = (poly, x, y) => { let c = false;
        for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
          const a = poly[i], b = poly[j];
          if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
        }
        return c; };
      let best = null, bd = 1e9;
      for (const q of cand) {
        if (q.p[2] < zB - 0.08) continue;
        if (inPoly(q.poly, xT, yT)) {
          const o = q.poly[0], zP = o[2] - (q.n[0] * (xT - o[0]) + q.n[1] * (yT - o[1])) / q.n[2];
          const at = { p: [xT, yT, zP], n: q.n };
          if (clearOfGlass(at.p, at.n, s.kind)) { best = at; bd = -1; break; }
        }
        const d = Math.hypot(q.p[0] - xT, q.p[1] - yT);
        if (d < bd && clearOfGlass(q.p, q.n, s.kind)) { bd = d; best = q; }
      }
      if (!best) return null;
      // THE WHOLE FLANGE ON THE WALL: a low wall under a bubble left it over the top edge, and the Mosquito's flood stood
      // out through the deck behind the canopy. It comes down until it fits; a wall too low for that is the next rung's
      const rim = 1.34 * (LIGHTS[s.kind].w / 2) * Math.max(0.2, +P.li_lampSize || 1);
      let top = -1e9;
      for (const q of cand) {
        if (q.p[2] < zB - 0.08) continue;
        for (let i = 0, j = q.poly.length - 1; i < q.poly.length; j = i++) {
          const a = q.poly[i], b = q.poly[j];
          if ((a[0] > best.p[0]) !== (b[0] > best.p[0])) top = Math.max(top, a[1] + (b[1] - a[1]) * (best.p[0] - a[0]) / (b[0] - a[0]));
        }
      }
      const yFit = top - rim - 0.01;
      if (top > -1e9 && best.p[1] > yFit) {
        if (yFit < A.waistY) return null;
        const zF = best.p[2] - best.n[1] * (yFit - best.p[1]) / best.n[2];
        best = { p: [best.p[0], yFit, zF], n: best.n };
      }
      const ax = aimAt(best.p, [s.x, A.waistY - 0.05, s.zBack + 0.45]);
      return { p: off(best.p, ax, sink(s.kind)), ax, onCeiling: false, rung: 'bulkhead' };
    };
    // CABIN-CRAFT: INTO THE SHOULDER - the sill trim's vertical leg (_shoulder_gen.js, `shoulder` faces) on the
    // seat's own side, at its head station, high on the leg: the lamp set in its cabin face, aimed across the cabin
    const shoulderAt = s => {
      if (!M0 || !M0.V || !M0.F) return null;
      const sd = s.x < -0.02 ? -1 : 1, zH = s.zBack + 0.15;
      let best = null;
      for (const f of M0.F) {
        if (!f.shoulder || f.v.length < 3) continue;
        let cx = 0, cy = 0, cz = 0;
        for (const vi of f.v) { cx += M0.V[vi][0]; cy += M0.V[vi][1]; cz += M0.V[vi][2]; }
        cx = cx / f.v.length * kU; cy = cy / f.v.length * kU; cz = cz / f.v.length * kU;
        if (Math.sign(cx) !== sd || Math.abs(cz - zH) > 0.25) continue;
        const a = M0.V[f.v[0]], b = M0.V[f.v[1]], c = M0.V[f.v[2]];
        const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
        const n = nrm([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]);
        if (Math.abs(n[0]) < 0.8) continue;                            // the leg's cabin face, not the lip's top
        const nIn = n[0] * sd > 0 ? [-n[0], -n[1], -n[2]] : n;         // pointing into the cabin
        const score = Math.abs(cz - zH) - 0.5 * cy;                    // near the head station, high on the leg
        if ((!best || score < best.score) && clearOfGlass([cx, cy, cz], nIn, s.kind)) best = { p: [cx, cy, cz], n: nIn, score };
      }
      if (!best) return null;
      return { p: off(best.p, best.n, sink(s.kind)), ax: best.n, onCeiling: false, rung: 'shoulder' };
    };
    const coamingAt = s => {
      if (A.dashTop == null || A.dashAftZ == null) return null;
      const yT = A.dashTopAt ? A.dashTopAt(s.x, 0.05, A.dashAftZ - 0.01, A.dashAftZ + 0.06) : A.dashTop;
      const q = [s.x, yT, A.dashAftZ + 0.035], ax = aimAt(q, [s.x, A.waistY - 0.05, s.zBack + 0.35]);
      return { p: off(q, ax, sink(s.kind)), ax, onCeiling: false, rung: 'coaming' };
    };
    // G442.3 (the user: "when bubble mode is activated, position the flood
    // lighting in the aft bulkhead if available, and otherwise don't draw it
    // at all"): the bubble's ladder is the arch alone - no coaming fallback
    // CABIN-CRAFT (2026-11-02, the user's rule, in its order): a flat ceiling clear of glass (the roof rung, glass-
    // aware now; the skylight bay's frame rail stands beside the glass and left the ladder), then the AFT BULKHEAD,
    // then THE SHOULDER. A convertible keeps its windscreen header first (G296: its top comes off); an open cockpit
    // its coaming map light; a bubble has no ceiling that is not glass, so it starts at the bulkhead - G442.3's "aft
    // bulkhead if available" - then the arch (only clear of the glass now), then the user's last resort. No rung is
    // ever on glass: each asks clearOfGlass.
    const archClear = s => { const m = archAt(s); return m && clearOfGlass(m.p, null, s.kind) ? m : null; };
    // CABIN-INTERIOR G1: THE OVERHEAD CONSOLE, when the crew drew one (A.ohc, its lamp seats): the front row's lamps
    // go into its bezels - the flood on the pilot's side, a front passenger's on theirs - first on a closed cabin's
    // ladder (the console is never under glass: the crew draws none there)
    const consoleAt = s => {
      const O = A.ohc;
      if (!O || !O.seats || !O.seats.length || Math.abs(s.zBack - O.zSeat) > 0.15) return null;
      const sd = Math.abs(s.x) < 0.05 ? 0 : Math.sign(s.x);
      const q = O.seats.find(o => o.sd === sd) || (O.seats.length === 1 ? O.seats[0] : null);
      if (!q) return null;
      // the fitting the bezel was cut for (CABIN-SHOTS: the 75 mm flood hung under a 52 mm bezel): its radius, its sink
      const r = (O.r || LIGHTS[s.kind].w / 2);
      return { p: off(q.p, [0, -1, 0], 0.62 * r * sizeK0 - 0.001), ax: [0, -1, 0], r, onCeiling: true, rung: 'console' };
    };
    const LADDER = {
      flood: [[consoleAt, roofAt, bulkheadAt, shoulderAt], [headerAt, bulkheadAt, shoulderAt],
              [coamingAt, bulkheadAt, shoulderAt], [bulkheadAt, archClear, shoulderAt]],
      pax:   [[consoleAt, roofAt, bulkheadAt, shoulderAt], [bulkheadAt, shoulderAt], [bulkheadAt, shoulderAt],
              [bulkheadAt, shoulderAt]],
    };
    const mountAt = (kind, s) => {
      const s2 = Object.assign({}, s, { kind });
      for (const rung of (LADDER[kind][canopy] || [])) { const m = rung(s2); if (m) return m; }
      return null;
    };
    if (pilot) {
      const m = mountAt('flood', pilot);
      if (m) out.flood = m;
    }
    if (pilot) {
      // THE PEDALIER LAMP IS ON THE DASH'S UNDERSIDE (G291, the user: "there
      // is a lamp floating in the middle, what is it?"): it stood at a fixed
      // 0.30 m over the floor at the dash's station — 8 cm below the dash
      // box on the stock cabin, in mid-air between the pedals. The box's
      // lowest vertex is `dashLip` (the crew layer measures it), so the
      // fitting's flange sits against it there, 8 cm forward of the aft
      // face, aimed down at the pedals; a cabin without a measured dash
      // keeps the old station.
      // ...AND ITS FLANGE MEETS THE SURFACE (G296, the user: "there needs to
      // be an intersection, otherwise it floats"): the box's underside is
      // measured at the lamp's own place (`dashBotAt`, the lowest dash
      // vertex there — 20 mm under the lip was 12 mm of air), and the
      // fitting's flange (PROF.can: 0.62 r behind the face) is set 1 mm
      // INTO it. The size dial scales r, so it scales the offset too.
      const under = A.dashLip != null && A.dashAftZ != null;
      // CABIN-CRAFT: UNDER THE DASH MEANS UNDER THE PLATE'S BOTTOM EDGE. The window 8 cm forward of the dash's
      // aft-most point found the glareshield roll's underside on a leaning plate (the aft-most point is its top):
      // 9 of 11 builds measured hung this lamp at the top of the panel, 1-4 cm over it. The plate's own outline
      // (A.face) gives the bottom edge at the pilot's x and the plate's depth there; the box's underside is searched
      // from 6 cm forward of that edge, never higher than the edge (the parking brake's rule, _cage_crew.js)
      const colP = A.face && A.face.at ? A.face.at(pilot.x) : null;
      const plateB = colP && isFinite(colP.y0) && A.face.depthAt;
      const zP = plateB ? A.face.depthAt(pilot.x, colP.y0) + 0.06 : A.dashAftZ + 0.08;
      const rP = (LIGHTS.pedal.w / 2) * Math.max(0.2, +P.li_lampSize || 1);
      let yU = under ? (A.dashBotAt ? A.dashBotAt(pilot.x, 0.05, zP - 0.03, zP + 0.03) : A.dashLip) : null;
      if (under && plateB) yU = Math.max(colP.y0 - 0.03, Math.min(yU, colP.y0));
      out.pedal = { p: under ? [pilot.x, yU - 0.62 * rP + 0.001, zP]
                             : [pilot.x, A.floorAt(A.zDash) + 0.30, A.zDash - 0.02],
                    ax: [0, -1, 0] };
    }
    // the passenger lights are over every seat that is not the pilot's,
    // on the same ladder
    out.pax = seats.filter(s => !s.pilot).map(s => mountAt('pax', s)).filter(Boolean);
    // CABIN-CRAFT: ONE LAMP PER SPOT - on a bulkhead or a shoulder a front and a rear seat on the same side ask for the
    // same place, and two fittings would stand in each other; the first (the flood, then seat order) serves both
    {
      const taken = out.flood ? [[out.flood.p, LIGHTS.flood.w]] : [];
      out.pax = out.pax.filter(m => {
        if (taken.some(([q, w]) => Math.hypot(m.p[0] - q[0], m.p[1] - q[1], m.p[2] - q[2]) < (w + LIGHTS.pax.w) / 2 + 0.02))
          return false;
        taken.push([m.p, LIGHTS.pax.w]);
        return true;
      });
    }
    // (the coaming strip's site went with the `panel` light — session 4b)
  }
  return out;
}

// ---------------------------------------------------------------------------
let group = null, board = null;
// THE HOUR'S HAND ON THE LAMPS (G440, the user: "do the owed shed aeroplane lights at night too").
// The design's rows (li_*) are the switch positions the aeroplane was DRAWN with, and by day
// that is what the shed shows. At night the shed applies the pilot's rule over them - the
// same CK.lightsFor the flight flies by (nav, beacon, the panel) - through this drive, and
// takes it off again at sunrise. Nothing new emits: it is the drawn lenses, cups, the
// beacon's dome and the dial faces at another level, restored to the design's own.
// `lampMats` is rebuilt with the group; `driveLevels` outlives a rebuild (a slider dragged
// at night rebuilds the lamps, and they must come back lit).
let lampMats = [], driveLevels = null;
// G2787: the light sets the shed has linked programs for ('points,spots' of the layer's lights in the count)
const LINKED = new Set(['0,0']);
const LINKING = new Map();            // sig -> the prep under way (a second build of the same set waits on it)
const CUR_ON = new Map();             // sig -> the newest build's lights of that set (what that set's prep dresses in)
// ROUNDTRIP (22 Dec): the newest build's lamp lights, shown or not - the game's light stand-ins (app.js lightStandIns)
// step aside for each one shown, so the shed's light COUNT is the aeroplane's with or without the cage's lamps lit
let lampLights = [];
PAGE.lampLights = () => lampLights;
const LENS_K = 2.4, CUP_K = 0.55;
function applyDrive() {
  const L = driveLevels;
  for (const e of lampMats) {
    const lv = (L && L[e.key] != null) ? Math.max(0, Math.min(1, +L[e.key])) : e.lv;
    if (e.kind === 'lens') e.mat.emissiveIntensity = lv * LENS_K;  // pre-ok: the shed's night drive (P = 1 there)
    else e.mat.emissiveIntensity = (e.reflect ? lv : 0) * CUP_K * (e.k || 1);  // pre-ok: the shed's night drive (P = 1 there)
  }
  for (const R of rotors) R.base = ((L && L.beacon != null) ? Math.max(0, Math.min(1, +L.beacon)) : R.lv) * LENS_K;
  // the dial faces are the panel layer's one emissive material (the instrument dimmer)
  const PL = window.CAGE_PANEL, fm = PL && PL.material ? PL.material('faces') : null;
  if (fm) {
    if (fm.userData.liBase == null) fm.userData.liBase = fm.emissiveIntensity;
    fm.emissiveIntensity = (L && L.instr != null) ? Math.max(0, Math.min(1, +L.instr)) * 1.6 : fm.userData.liBase;  // pre-ok: the shed's night drive (P = 1 there)
  }
}
const level = (P, k) => {
  if (!+P.lightOn || !fitted(P, k)) return 0;
  const v = +P['li_' + k];
  return isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
};

const prevPost = PAGE.post;
PAGE.post = (ctx) => {
  if (prevPost) prevPost(ctx);
  // G1303: a drag tick - built when the hand stops. G2782: the LAMPS hide, the real lights stay: a hidden group
  // takes its lights out of three's count and every lit program in the shed re-keys at the drag's first tick
  if (ctx.defer) { if (group) for (const c of group.children) if (!c.isLight) c.visible = false; return; }
  const { scene, P, stat } = ctx;
  if (group) {
    group.traverse(c => { if (c.geometry) c.geometry.dispose(); });
    scene.remove(group);
    group = null;
  }
  // the old rotors belong to a group that has just been thrown away
  rotors.length = 0; lampMats = []; lampLights = [];
  if (tickRAF) { cancelAnimationFrame(tickRAF); tickRAF = 0; }
  if (!+P.lightOn) return;
  bayFromP(P);            // the same resolution the wing layer did, one owner
  const beaconRpm = P.li_beaconRpm != null ? +P.li_beaconRpm
                                           : LIGHTS.beacon.rpm;
  group = new THREE.Group();
  group.name = 'cageLayer:light';
  scene.add(group);

  const S = sites(scene, group, P);
  const drawn = {};
  const sizeK = Math.max(0.2, +P.li_lampSize || 1);
  const lenK = Math.max(0.2, +P.li_podLen || 1);
  const girthK = Math.max(0.2, +P.li_podGirth || 1);
  const reflectOn = P.li_reflect == null ? 1 : (+P.li_reflect ? 1 : 0);
  const lamp = (key, site, colOver) => {
    const L = LIGHTS[key], lv = level(P, key);
    const col = colOver != null ? colOver : L.col;
    // ONE SIZE, ONE SHAPE FOR EVERY TIP LIGHT (G179.5, the user: "they try
    // to size with IDK what. Keep the positioning, but give them a single
    // size and shape"). A pod used to take its girth from the surface's
    // thickness and its length from the tip chord, so a thick tip grew a
    // fat lamp and a thin fin a sliver. A navigation light is a catalogue
    // part: the same fitting on every aeroplane. `li_lampSize` still scales
    // it as one knob; nothing about the surface does.
    const r = (site.pod ? TIP_POD.r : (site.r || L.w / 2)) * sizeK;
    // WHERE THE FITTING ACTUALLY ENDED UP. A pod that is seated rather than
    // straddling moves its own origin, and the ROTOR has to move with it or
    // the mirror sweeps inside the fin while the dome stands on top of it.
    // Defaults to the site so every other installation is unchanged.
    let seat = site.p;
    // A LAMP IS THREE THINGS, and leaving any of them out is what makes one
    // read as a sticker: the LODGE it sits in, the JOINT that fairs it to the
    // skin, and the LENS.
    //
    // TWO INSTALLATIONS, because there are two kinds. A lamp on the OUTSIDE of
    // a surface — a nav light on a tip, a beacon on a fin — stands proud in
    // its own housing. A lamp RECESSED behind a cut, which is the wing
    // installation, has no lens of its own at all: the WING'S OWN GLASS is the
    // lens, and putting a second dome in front of it is how the first cut of
    // this ended up with a lamp poking through the panel it was supposed to be
    // behind. So a recessed lamp is a REFLECTOR CUP with a bulb in it and a
    // RIM round the cut, and the glass belongs to the wing.
    const seal = Bag(hwMat('seal'));
    const lensM = lensMat(key, lv, col), cupM = cupMat(lv, col, reflectOn, key);
    // G468 (item 123): the housing is the socket material - the lodge's
    // alloy lit by the lamp's spill, a third of the reflector's term
    const sockM = cupMat(lv, col, reflectOn, key, SOCK_K);
    const lodge = Bag(sockM);
    const lens = Bag(lensM);
    // the reflector: the lodge's alloy, lit by the bulb it surrounds
    const cup = Bag(cupM);
    // for the hour's drive (applyDrive): the design's level, the factories' materials
    if (!lampMats.some(e => e.mat === lensM)) lampMats.push({ key, kind: 'lens', mat: lensM, lv });
    if (!lampMats.some(e => e.mat === cupM)) lampMats.push({ key, kind: 'cup', mat: cupM, lv, reflect: reflectOn });
    if (!lampMats.some(e => e.mat === sockM)) lampMats.push({ key, kind: 'cup', mat: sockM, lv, reflect: reflectOn, k: SOCK_K });
    if (site.recess) {
      // THE REFLECTOR AND THE BULB ARE SOLIDS, and the bulb is the emitter —
      // it is drawn in the lens material because a bulb IS the light. The
      // wing's glass is the lens; there is no second dome here.
      // G468: the recessed shell IS the reflector - lit by its bulb, as the
      // proud fitting's cup is (it was the bare lodge alloy, dark round a
      // lit bulb - the ceiling-lamp complaint of 2026-08-31 in the wing bay)
      revolveInto(cup, site.p, site.ax, PROF.cup, 18, r);
      revolveInto(lens, site.p, site.ax, PROF.bulb, 14, r);
      // the mount: the cup hangs off the back of the bay on a bracket, which
      // is the difference between a lamp fitted in a bay and one floating in
      // the middle of it.
      boxInto(seal, [site.p[0] - site.ax[0] * r * 1.42,
                     site.p[1] - site.ax[1] * r * 1.42,
                     site.p[2] - site.ax[2] * r * 1.42],
              [r * 1.5, r * 0.22, r * 0.5]);
    } else if (site.pod) {
      // SEATED, NOT STRADDLING (2026-08-31). See `seat` below.
      // ON A THIN SURFACE: a teardrop fairing sized from the surface itself,
      // with the glass on top of it. NO GASKET PLATE — `boxInto` builds an
      // AXIS-ALIGNED box, so on a fin (which lies in the y-z plane) an 87 mm
      // square plate stood out sideways as a black square through the fin.
      // That is what the user saw on every one of these. The fairing IS the
      // joint here; there is nothing left for a plate to do.
      const wide = TIP_POD.wide * sizeK * girthK;
      const high = TIP_POD.high * sizeK * girthK;
      const chord = site.chord || [0, 0, -1], len = TIP_POD.len * sizeK * lenK;
      // THE FAIRING SITS ON THE SURFACE INSTEAD OF THROUGH IT. `site.sink` is
      // the fraction of the fairing's height that stays buried; 0.5 puts its
      // centre ON the fitted line, which is what this did unconditionally and
      // is why the beacon's inner faces rendered through the fin. A wingtip
      // light keeps 0.5 on purpose — there the fairing extends OUTBOARD along
      // its axis and there is no surface to stand on.
      const sink = site.sink == null ? 0.5 : site.sink;
      const lift = high * (0.5 - sink);
      site.buried = high * sink;               // what GATE CLIP allows below the skin
      const P0 = [site.p[0] + site.ax[0] * lift,
                  site.p[1] + site.ax[1] * lift,
                  site.p[2] + site.ax[2] * lift];
      seat = P0;
      if (site.noseLens) {
        // A WINGTIP LIGHT'S LENS IS THE NOSE OF THE FAIRING. Drawing a dome on
        // the pod's flank instead gives a coloured ball stuck to a tip, which
        // is what the first cut looked like — and the ball has to be as wide
        // as the declared lens, which on a 52 mm tip is the whole fitting.
        // The same body, cut at a fraction of its length, in two materials.
        podInto(lens, P0, chord, site.ax, len, wide, high, 14, 12, 0, 0.32);
        podInto(lodge, P0, chord, site.ax, len, wide, high, 14, 16, 0.30, 1);
        // the bulb inside, on the fairing's own axis
        revolveInto(lens, [P0[0] - chord[0] * len * 0.16,
                           P0[1] - chord[1] * len * 0.16,
                           P0[2] - chord[2] * len * 0.16],
                    chord, PROF.bulb, 10, Math.min(r, high * 0.34));
      } else {
        podInto(lodge, P0, chord, site.ax, len, wide, high);
        // the lamp sits ON the fairing's widest station: at 0.42 of the
        // half-height the dome's centre is still under the skin and the lens
        // reads as a flat sticker rather than as glass standing proud.
        const st = high * 0.50;
        const q = [P0[0] + site.ax[0] * st, P0[1] + site.ax[1] * st,
                   P0[2] + site.ax[2] * st];
        revolveInto(lens, q, site.ax, PROF.bulb, 14, r * 0.80);
        domeInto(lens, [q[0] - site.ax[0] * r * 0.10,
                        q[1] - site.ax[1] * r * 0.10,
                        q[2] - site.ax[2] * r * 0.10],
                 site.ax, r * 0.86, r * 0.72, 16, 5);
      }
    } else {
      // a proud fitting on a surface with room for it: housing, then the
      // REFLECTOR inside it, then the glass seated on its shoulder, then a
      // gasket ring under the flange — REVOLVED about the lamp's own axis,
      // not an axis-aligned box.
      //
      // THE CUP WAS MISSING FROM THIS BRANCH ENTIRELY, and that is why the
      // ceiling flood had a bulb standing in a bare barrel. `PROF.can` is a
      // barrel with a flange and a shoulder — a HOUSING — and `PROF.cup` (the
      // parabolic reflector) existed but was used only by the recessed wing
      // lamp and the beacon's rotating mirror. It goes in every proud fitting
      // now, on its own material so it can glow with the bulb.
      revolveInto(lodge, site.p, site.ax, PROF.can, 16, r);
      revolveInto(cup, [site.p[0] - site.ax[0] * r * 0.30,
                        site.p[1] - site.ax[1] * r * 0.30,
                        site.p[2] - site.ax[2] * r * 0.30],
                  site.ax, PROF.cup, 16, r * 0.74);
      revolveInto(lens, site.p, site.ax, PROF.bulb, 14, r * 0.85);
      domeInto(lens, [site.p[0] - site.ax[0] * r * 0.06,
                      site.p[1] - site.ax[1] * r * 0.06,
                      site.p[2] - site.ax[2] * r * 0.06],
               site.ax, r * 0.78, r * 0.62, 16, 4);
      revolveInto(seal, [site.p[0] - site.ax[0] * r * 0.60,
                         site.p[1] - site.ax[1] * r * 0.60,
                         site.p[2] - site.ax[2] * r * 0.60],
                  site.ax, PROF.gasket, 16, r);
    }
    const ms = [lodge.mesh(group), seal.mesh(group), cup.mesh(group)];
    const o = lens.mesh(group);
    for (const m of ms.concat([o])) {
      if (!m) continue;
      m.name = 'edLamp_' + key;
      m.userData.lampKey = key;               // GATE CLIP's identity per lamp
      if (key === 'beacon' && typeof window !== 'undefined' && Array.isArray(window.__LIGHT_DBG)) {
        const pa = m.geometry.getAttribute('position'); let sm = 0; for (let i = 0; i < pa.array.length; i++) sm += pa.array[i];
        const r9 = x => Math.round(x * 1e9) / 1e9;
        window.__LIGHT_DBG.push({ made: m.name, nv: pa.count, sum: r9(sm), p: site.p.map(r9), ax: site.ax.map(r9), len: r9(site.len || 0), thick: r9(site.thick || 0), sink: site.sink, r: r9(r) });
        m.userData.__dbgGeo = m.geometry;
      }
      if (site.partOf) m.userData.partOf = site.partOf;   // G300: rides its part
    }
    // THE MIRROR THAT MAKES IT FLASH. It is a child GROUP so that it can turn
    // while the housing and the dome stand still, and it is REAL GEOMETRY
    // aimed sideways — the user's rule again: no light without something to be
    // bright. The bulb rides at the cup's focus, on the axis of rotation, so
    // it stays put while the reflector sweeps round it, exactly as it does in
    // the fitting.
    if (L.rotor && !site.recess) {
      const rot = new THREE.Group();
      rot.name = 'liRotor_' + key;
      if (site.partOf) rot.userData.partOf = site.partOf;   // G300: the mirror too
      rot.position.set(seat[0], seat[1], seat[2]);
      // the mirror's own axis is ACROSS the beacon's, which is what makes the
      // beam horizontal on a beacon whose can stands vertical
      const a2 = Math.abs(site.ax[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
      const side = nrm(cross(site.ax, a2));
      const mir = Bag(cupM), fil = Bag(lensMat(key, lv, col));   // G468: the mirror is a reflector, lit
      revolveInto(mir, [0, 0, 0], side, PROF.cup, 14, r * 0.52);
      revolveInto(fil, [0, 0, 0], site.ax, PROF.bulb, 10, r * 0.30);
      mir.mesh(rot); fil.mesh(rot);
      group.add(rot);
      rotors.push({ rot, host: group, dome: o, mat: o.material,
                    base: lv * LENS_K, lv,      // the design's, not the material's (see applyDrive)
                    ax: nrm(site.ax), e1: side, e2: nrm(cross(site.ax, side)),
                    rpm: beaconRpm, p: seat.slice() });
    }
    drawn[key] = (drawn[key] || 0) + 1;
    return o;
  };
  // AFT-BULKHEAD: the wall lamp on the aft wall's tagged face - its station, its top edge sampled across it
  function wallLamp(mode, paxSites) {
    const M = window.CAGE_UI && window.CAGE_UI.MS;
    if (!M || !M.V || !M.F) return;
    const kU = (window.CAGE2 ? window.CAGE2.CAGE_UNIT : 1) * (P.planeScale || 1);
    const faces = M.F.filter(f => f.bhFace && f.v.length >= 3);
    if (!faces.length) return;
    let zf = 0, n = 0, x0 = 1e9, x1 = -1e9, yMin = 1e9;
    for (const f of faces) for (const vi of f.v) {
      const q = M.V[vi];
      zf += q[2] * kU; n++;
      if (q[1] * kU < yMin) yMin = q[1] * kU;
      if (q[0] * kU < x0) x0 = q[0] * kU;
      if (q[0] * kU > x1) x1 = q[0] * kU;
    }
    zf /= n;
    const xc = (x0 + x1) / 2, W = x1 - x0;
    // the cargo net stands in front of the wall: the lamp keeps above it (the strip narrower, a dome with no room left off)
    let yNet = -1e9;
    for (const f of M.F) if (f.m === 'baggage') for (const vi of f.v) if (M.V[vi][1] * kU > yNet) yNet = M.V[vi][1] * kU;
    // the face's top at a lateral station: the highest of its edges crossing it
    const topAt = x => {
      let y = -Infinity;
      for (const f of faces) for (let e = 0; e < f.v.length; e++) {
        const a = M.V[f.v[e]], b = M.V[f.v[(e + 1) % f.v.length]];
        const ax = a[0] * kU, bx = b[0] * kU;
        if ((ax - x) * (bx - x) > 0 || ax === bx) continue;
        y = Math.max(y, (a[1] + (b[1] - a[1]) * (x - ax) / (bx - ax)) * kU);
      }
      return y;
    };
    const lv = level(P, 'pax'), col = LIGHTS.pax.col;
    const lensM = lensMat('pax', lv, col), sockM = cupMat(lv, col, reflectOn, 'pax', SOCK_K);
    if (!lampMats.some(e => e.mat === lensM)) lampMats.push({ key: 'pax', kind: 'lens', mat: lensM, lv });
    if (!lampMats.some(e => e.mat === sockM)) lampMats.push({ key: 'pax', kind: 'cup', mat: sockM, lv, reflect: reflectOn, k: SOCK_K });
    const ax = [0, 0, 1];
    // THE STRIP: a shallow channel (the socket's alloy) with a diffuser in it, 35 mm under the top edge, across the
    // middle 70 % of the face, narrower where the arch drops onto the shelf. STRAIGHT, like every moulding on the wall
    // (the user: the top edge's own path looks bad); only a true round arch bends it, on one clean curve
    let stripMid = null;
    if (mode & 2) {
      const drop = P.bhLampY != null ? Math.max(0.02, +P.bhLampY) : 0.035;   // under the top edge: a wing box across the cabin hides the top
      const clear = f => [xc - f * W, xc + f * W].every(x => topAt(x) - (drop + 0.015) * sizeK > yMin + 0.015 && topAt(x) - (drop + 0.013) * sizeK > yNet + 0.003);
      let hw = 0.35;
      while (hw > 0.12 && !clear(hw)) hw -= 0.03;
      const topsAt = f => { const a = []; for (let i = 0; i <= 10; i++) a.push(topAt(xc - f * W + 2 * f * W * i / 10)); return a; };
      // a round arch: its crown well over its ends, no dip anywhere along it
      const isArch = t => t[5] - Math.max(t[0], t[10]) > 0.07 * sizeK && t.every((y, i) => i === 0 || i === 10 || y >= (t[i - 1] + t[i + 1]) / 2 - 0.004 * sizeK);
      let tops = topsAt(hw);
      while (hw > 0.2 && !isArch(tops) && Math.max(...tops) - Math.min(...tops) > 0.06 * sizeK) tops = topsAt(hw -= 0.03);
      const arch = isArch(tops), yEnd = Math.min(tops[0], tops[10]), yLine = Math.min(...tops);
      const pts = [];
      for (let i = 0; clear(hw) && tops.every(isFinite) && i <= 10; i++) {
        const u = i / 5 - 1, x = xc + hw * W * u;
        pts.push([x, (arch ? yEnd + (tops[5] - yEnd) * (1 - u * u) : yLine) - drop * sizeK, zf]);
      }
      if (pts.length) stripMid = pts[5][1];
      if (pts.length >= 3) {
        const chan = Bag(sockM), lens = Bag(lensM);
        const wH = 0.013 * sizeK, wL = 0.009 * sizeK, dH = 0.008 * sizeK;
        const at = (i, s, h) => {
          const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
          const tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1;
          const ux = -ty / l, uy = tx / l;             // in the face, across the strip (up)
          return [pts[i][0] + ux * s, pts[i][1] + uy * s, pts[i][2] + h];
        };
        const rowOf = (bag, s, h) => pts.map((_, i) => bag.v(...at(i, s, h)));
        const ribbon = (bag, ra, rb) => { for (let i = 0; i < ra.length - 1; i++) bag.quad(ra[i], ra[i + 1], rb[i + 1], rb[i]); };
        // the channel: back, the two walls
        const bL = rowOf(chan, -wH, 0.001), bR = rowOf(chan, wH, 0.001);
        const tL = rowOf(chan, -wH, dH), tR = rowOf(chan, wH, dH);
        ribbon(chan, bL, bR); ribbon(chan, bL, tL); ribbon(chan, tR, bR);
        // the diffuser: three facets, a shallow crown
        const l0 = rowOf(lens, -wL, dH * 0.7), l1 = rowOf(lens, -wL * 0.35, dH * 0.95),
              l2 = rowOf(lens, wL * 0.35, dH * 0.95), l3 = rowOf(lens, wL, dH * 0.7);
        ribbon(lens, l0, l1); ribbon(lens, l1, l2); ribbon(lens, l2, l3);
        for (const m of [chan.mesh(group), lens.mesh(group)]) {
          if (!m) continue;
          m.name = 'edLamp_pax';
          m.userData.lampKey = 'pax';
        }
        drawn.pax = (drawn.pax || 0) + 1;
      }
    }
    // THE DOME: a 90 mm fitting in the face's middle, under the strip when both - not where a passenger lamp already
    // landed on this wall (the bulkhead rung)
    if (mode & 1) {
      const yt = topAt(xc);
      if (!isFinite(yt)) return;
      const dr = P.bhLampY != null ? Math.max(0.02, +P.bhLampY) : 0.035;
      const r = 0.045, q = [xc, stripMid != null ? stripMid - 0.085 * sizeK : yt - (mode & 2 ? dr + 0.075 : Math.max(0.08, dr + 0.045)) * sizeK, zf];
      if (q[1] - r * sizeK < Math.max(yMin + 0.01, yNet + 0.003)) return;   // a low arch, or the net: no room under it
      if (paxSites.some(s => Math.hypot(s.p[0] - q[0], s.p[1] - q[1], s.p[2] - q[2]) < r + LIGHTS.pax.w / 2 + 0.03)) return;
      lamp('pax', { p: [q[0], q[1], q[2] + 0.62 * r * sizeK - 0.001], ax, r });
    }
  }

  // ---- OUTSIDE ------------------------------------------------------------
  // (G2796: each one only when it is FITTED - a light the builder took off has
  // no lamp, no real light and no switch)
  const fit = k => fitted(P, k);
  if (S.navR && fit('nav')) { lamp('nav', S.navR, S.navR.col); lamp('nav', S.navL, S.navL.col); }
  if (S.navT && fit('nav')) lamp('nav', S.navT, S.navT.col);       // G295: the tail's white
  if (S.beacon && fit('beacon')) lamp('beacon', S.beacon);
  if (S.beacon2 && fit('beacon')) lamp('beacon', S.beacon2);         // G267: the other fin's
  if (S.wingLampR) {
    if (fit('taxi') && S.wingLampL) lamp('taxi', S.wingLampL);   // (one bay, li_baySide: no second lamp)
    if (fit('land')) lamp('land', S.wingLampR);
  }
  // ---- INSIDE -------------------------------------------------------------
  if (S.flood && fit('flood')) lamp('flood', S.flood);
  if (S.pedal && fit('pedal')) lamp('pedal', S.pedal);
  if (fit('pax')) for (const s of (S.pax || [])) lamp('pax', s);
  // AFT-BULKHEAD (3 Nov): THE WALL LAMP (`bhLamp`: 1 a dome, 2 an LED strip under the top edge, 3 both), on the
  // passenger dimmer. The study: the face is seen only through the rear side glass, near-black on most builds because
  // the cabin's darkness takes every light off an inside section - the lamps' too - and spares only what EMITS. So the
  // wall's own lamp is the one thing on it that cannot go dark. Its lens, cup and socket are the passenger lamps'
  // own materials (one bucket each, already there when a passenger lamp is); the face is the generator's
  // (_cage_gen.js bulkWall tags it `bhFace`).
  if (fit('pax') && Math.round(+P.bhLamp || 0)) wallLamp(Math.round(+P.bhLamp), S.pax || []);

  armRotors();       // the beacon starts turning as soon as it is built

  // ---- REAL LIGHT, AND ONLY WHERE IT EARNS ITS PLACE ----------------------
  // Every lamp above is emitting GEOMETRY, which is what the user's rule asks
  // for and what the census can see. A THREE.Light on top of that is a
  // different cost: r128 is a forward renderer, so each one is per-fragment
  // work on every material in the room, and the hangar already runs a
  // directional plus six spots against a realistic sixteen samplers.
  //
  // So exactly two are added, and each is the one that actually CHANGES the
  // picture rather than merely being visible: the landing lamp, which throws a
  // beam, and the cabin flood, which is the only interior source with anything
  // to light. Neither casts a shadow.
  //
  // IN THE COUNT ONLY WHEN LIT, AND ONLY ONCE ITS PROGRAMS LINKED (G2782 -> G2787, the user: "lights -> inside
  // dimmer -> flood. Moving that froze my interface for a few seconds"). three keys every lit program on the scene's
  // COUNT of point and spot lights, so the dimmer's first notch off 0 linked the whole shed again in one frame.
  // G2782 kept every fitted lamp's light in the count at 0 (the flight's rule) - and the shed's boot compiles, which
  // take the cage down (G1027 / G1085), keyed without them: train 52b's 10 s boot freeze. So G1340's law, the shed's
  // side: a fitted lamp's light is MADE whatever its level, but it is in the count (visible) only while its row reads
  // > 0, and a light set the shed has not linked yet is first linked in the background (app.js GARAGE_LIGHTS_PREP,
  // the room compiled with the new lights dressed in, a task at a time) and SHOWN when that resolves - the lamp's lens
  // glows at once, its light follows. With every dimmer at 0 the count is the pre-G2782 count, boot included.
  const lit = [];
  if (S.wingLampR && fit('land')) {
    const l = new THREE.SpotLight(LIGHTS.land.col, level(P, 'land') * LIGHTS.land.thr,  // pre-ok: the editor cage's light (the garage, P = 1)
      70, LIGHTS.land.beam, 0.5, 1.2);
    l.position.set(...S.wingLampR.p);
    l.target.position.set(S.wingLampR.p[0], S.wingLampR.p[1] - 8, S.wingLampR.p[2] + 60);
    l.castShadow = false;
    group.add(l); group.add(l.target); lit.push(['land', l]);
  }
  if (S.flood && fit('flood')) {
    // G3449 (the user 22 Oct, Rufus's cabin at T0: "flood *4 looks good"): 4x the lamp (0.9 -> 4.0) and its reach
    // 2.4 -> 4.5 m - at 0.9 / 2.4 the cabin flood on an open ultralight under a 9.8 m wing did not show in the shed
    const l = new THREE.PointLight(LIGHTS.flood.col, level(P, 'flood') * 4.0, 4.5, 1.6);  // pre-ok: the editor cage's light (the garage, P = 1)
    l.position.set(...S.flood.p);
    l.castShadow = false;
    group.add(l); lit.push(['flood', l]);
  }
  // ...and the pedalier (G308): the flight has had it since G296; the shed
  // is where the user tests the switches from the seat, so it lights the
  // footwell here too — the same numbers as cockpit.js's
  if (S.pedal && fit('pedal')) {
    const l = new THREE.PointLight(LIGHTS.pedal.col, level(P, 'pedal') * 0.35, 1.2, 1.6);  // pre-ok: the editor cage's light (the garage, P = 1)
    l.position.set(...S.pedal.p);
    l.castShadow = false;
    group.add(l); lit.push(['pedal', l]);
  }
  lampLights = lit.map(x => x[1]);   // (ROUNDTRIP 22 Dec: the game's stand-ins give these their places - app.js cageLampsIn)
  // G2787: which of them are in the count. `LINKED` (module scope, it outlives a rebuild) holds the light sets the
  // shed has programs for, by their point / spot count; the dimmers-at-0 set is the boot's own
  {
    const on = lit.filter(([k]) => level(P, k) > 0).map(x => x[1]);
    const sig = on.filter(l => l.isPointLight).length + ',' + on.filter(l => l.isSpotLight).length;
    for (const [, l] of lit) l.visible = false;
    const show = () => { for (const l of on) l.visible = true; };
    CUR_ON.set(sig, on);
    if (LINKED.has(sig)) show();
    else {
      const prep = window.GARAGE_LIGHTS_PREP;
      // the dress shows the NEWEST build's lights (a prep a later build joined compiles on, after this group is gone)
      const dress = f => { const L = CUR_ON.get(sig) || [], was = L.map(l => l.visible); for (const l of L) l.visible = true; try { return f(); } finally { L.forEach((l, i) => { l.visible = was[i]; }); } };
      const pr = LINKING.get(sig) || (typeof prep === 'function' ? prep(dress) : null);
      if (pr) LINKING.set(sig, pr);
      if (!pr) { LINKED.add(sig); show(); }            // no room to compile (the bench, before the hangar): as before
      else {
        const mine = group;
        pr.then(() => { LINKED.add(sig); LINKING.delete(sig); if (group === mine) show(); });
      }
    }
  }

  // ---- THE SWITCHBOARD ----------------------------------------------------
  // Declared on the room's own board (G-LIGHT's contract) so the CENSUS stays
  // complete: an emitting thing nobody claims is exactly what that gate exists
  // to catch, and an aeroplane full of lamps is the largest new population of
  // emitters this project has ever added at once.
  if (window.LIGHT_RIG && window.LIGHT_RIG.board) {
    board = window.LIGHT_RIG.board('aircraft');
    for (const k of Object.keys(LIGHTS)) {
      if (!drawn[k]) continue;
      board.declare('ac_' + k, 'aircraft: ' + LIGHTS[k].name, 'emissive', () => {
        group.traverse(o => {
          if (o.material && o.material.emissive) o.material.emissiveIntensity = 0;  // pre-ok: 0: the mute
        });
      });
    }
    for (const [k, l] of lit)
      board.declare('ac_' + k + '_src', 'aircraft: ' + LIGHTS[k].name + ' (source)',
                    'light', () => { l.intensity = 0; });
  }

  // ---- THE SWITCHES, ON THE DASH ------------------------------------------
  // the panel layer owns the switch row since session 3 of the panel arc —
  // levers, knobs, the key and the rockers as moving parts on the dash
  if (+P.lightSw && !(window.CAGE_PANEL && window.CAGE_PANEL.switches)) buildSwitches(group, P);

  window.CAGE_LIGHT = { LIGHTS, EXT, INT, sites: S, drawn,
                        warnings: sys => lightWarnings(P, sys, S),
                        lit: lit.map(x => x[0]),
                        // the panel arc (session 4): the flight rebuilds a
                        // lamp's lens and cup through the same factories
                        lensMat, cupMat,
                        // G440: the hour's hand - drive({nav, beacon, instr, ...}) lights the drawn
                        // lamps at those levels over the design's; drive(null) is the design again
                        drive: levels => { driveLevels = levels || null; applyDrive(); return driveLevels; },
                        driven: () => driveLevels };
  if (driveLevels) applyDrive();   // the night survives a rebuild
  if (stat) {
    const on = Object.keys(LIGHTS).filter(k => drawn[k] && level(P, k) > 0);
    stat.textContent += '  ·  lights: ' + Object.keys(drawn).length + ' fitted' +
      (on.length ? ', ' + on.length + ' on' : ', all off') +
      (lit.length ? ' · ' + lit.length + ' real' : '');
  }
};

// ---------------------------------------------------------------------------
// THE SWITCHES
// ---------------------------------------------------------------------------
// TOGGLE LEVERS FOR THE OUTSIDE, KNOBS FOR THE INSIDE — the user's own split,
// and it is the split every light aeroplane has: a row of throws along the
// bottom of the panel and the dimmers beside them. The lever ANGLE and the
// knob ROTATION show the state, so the panel reads at a glance without a
// label on it.
function buildSwitches(parent, P) {
  const C = window.CAGE_CREW;
  if (!C || !C.panel || !C.panel.ext) return 0;
  const E = C.panel.ext;
  const body = Bag(hwMat('seal')), lever = Bag(hwMat('lodge'));
  const y = E.y0 - 0.030;                     // a row under the instruments
  const z = E.z - 0.004;
  const all = EXT.concat(INT.filter(k => !LIGHTS[k].later));
  const pitch = Math.min(0.040, (E.x1 - E.x0) / Math.max(1, all.length));
  let x = (E.x0 + E.x1) / 2 - pitch * (all.length - 1) / 2;
  for (const k of all) {
    const L = LIGHTS[k], v = +P['li_' + k] || 0;
    // the base plate every switch stands on
    boxInto(body, [x, y, z + 0.004], [pitch * 0.62, 0.020, 0.008]);
    if (L.ctl === 'switch') {
      // A LEVER THAT LEANS. Up is on, down is off, and the throw is 24 mm —
      // the same lever every DPDT toggle in an aeroplane has.
      const a = (v > 0.5 ? 1 : -1) * 0.42;
      const h = 0.020;
      const tip = [x + Math.sin(a) * 0, y + Math.cos(a) * h, z - 0.006 - Math.sin(a) * h];
      boxInto(lever, [(x + tip[0]) / 2, (y + tip[1]) / 2, (z - 0.003 + tip[2]) / 2],
              [0.005, h * 0.9, 0.006]);
    } else {
      // A KNOB THAT TURNS: a disc with a pointer, and the pointer IS the value
      const b2 = Bag(hwMat('lodge'));
      domeInto(b2, [x, y, z - 0.004], [0, 0, -1], 0.011, 0.006, 12, 2);
      const th = (0.75 + 1.5 * v) * Math.PI;
      const r0 = 0.004, r1 = 0.010;
      const c2 = Math.cos(th), s2 = Math.sin(th);
      b2.quad(b2.v(x + c2 * r0 - s2 * 0.0012, y + s2 * r0 + c2 * 0.0012, z - 0.011),
              b2.v(x + c2 * r0 + s2 * 0.0012, y + s2 * r0 - c2 * 0.0012, z - 0.011),
              b2.v(x + c2 * r1 + s2 * 0.0012, y + s2 * r1 - c2 * 0.0012, z - 0.011),
              b2.v(x + c2 * r1 - s2 * 0.0012, y + s2 * r1 + c2 * 0.0012, z - 0.011));
      b2.mesh(parent);
    }
    x += pitch;
  }
  body.mesh(parent); lever.mesh(parent);
  return all.length;
}

})();
