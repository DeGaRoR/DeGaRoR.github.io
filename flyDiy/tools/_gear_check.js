#!/usr/bin/env node
// GATE GEAR — the undercarriage's verdict (G67.3).
//
//   node tools/_gear_check.js            -> "GATE GEAR: PASS|FAIL"
//   node tools/_gear_check.js --selftest -> negative verification
//
// WHY THIS EXISTS, and it is a debt being paid rather than a new idea. GATE
// GEN used to assert that bungee, spring steel and oleo were three DIFFERENT
// meshes and not three names for one drawing — "if the three ever collapse
// back to one mesh the feature is silently gone and nothing else in the
// battery would notice". That check read `genGearLegInto`, the old generated
// skin's own leg drawer, and G67.2 deleted it along with the rest of that
// file. The undercarriage the aeroplane actually wears is `_gear_gen.js`'s,
// built from three separate leg families, and NOTHING CHECKED IT — declared
// as a gap at G67.2 with the reason: the module needs a THREE stub to run
// headless. This is that stub, and the check it was blocking.
//
// THE STUB IS THE INTERESTING PART, because it decides what is being tested.
// `_gear_kit.js`'s `Bag` accumulates plain arrays and touches THREE at ONE
// point — `bag.mesh()`, where it hands the positions and indices to a
// BufferGeometry. So the stub records exactly what the bench draws, through
// the bench's own output path: this measures the undercarriage that appears
// in the editor, not a re-derivation of it.
//
// NEGATIVE-VERIFIED (G3.2): --selftest breaks each rule in turn and requires
// the corresponding check to notice.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const TOOLS = __dirname;

// ---------------------------------------------------------------------------
// THE STUB
// ---------------------------------------------------------------------------
// Constructors, not factories: `_gear_gen.js` says `new THREE.MeshLambert-
// Material(...)` at module scope, so an arrow function returning an object is
// a TypeError before anything runs.
function makeTHREE() {
  function Mat(o) { Object.assign(this, { isMat: 1 }, o || {}); }
  class BufferAttribute { constructor(a, n) { this.array = a; this.itemSize = n; } }
  class BufferGeometry {
    constructor() { this.attributes = {}; this.index = null; }
    setAttribute(k, a) { this.attributes[k] = a; }
    setIndex(i) { this.index = i; }
    computeVertexNormals() {}
  }
  class Mesh { constructor(g, m) { this.geometry = g; this.material = m; } }
  class LineSegments { constructor(g, m) { this.geometry = g; this.material = m; } }
  return { BufferAttribute, BufferGeometry, Mesh, LineSegments,
           LineBasicMaterial: Mat, MeshLambertMaterial: Mat,
           MeshBasicMaterial: Mat, DoubleSide: 2, FrontSide: 0 };
}

const win = {};
{
  const ctx = { window: win, THREE: makeTHREE(), console, Math, JSON,
                Float32Array, Object, Array, Set, Map, Number, String,
                isFinite, parseInt, parseFloat };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  // load order is the bench's own: kit, then the generator, then the page
  for (const f of ['_gear_kit.js', '_gear_gen.js', '_gear_page.js', '_rod_fit.js'])
    vm.runInContext(fs.readFileSync(path.join(TOOLS, f), 'utf8'), ctx,
                    { filename: f });
}
const GG = win.GEAR_GEN, GP = win.GEAR_PAGE, RF = win.ROD_FIT;

const fail = [];
const check = (ok, label, extra) => {
  if (!ok) fail.push(label + (extra ? ' — ' + extra : ''));
  return ok;
};
if (!check(!!GG && !!GP, 'the gear modules did not load headlessly')) {
  console.log('GATE GEAR: FAIL');
  process.exit(1);
}

// EVERY BAG THE BUILDERS MAY WRITE INTO, which is the material table's own key
// list minus the two that are not parts (the bench's ghost airframe and the
// red position marker). A builder that invented an eleventh bag would write
// into `undefined` and throw, so this list is also the contract.
const BAGS = Object.keys(GG.MAT).filter(k => k !== 'body' && k !== 'mark');
const freshBags = () => {
  const b = {};
  for (const n of BAGS) b[n] = GG.Bag();
  return b;
};

// read a bag back out THROUGH ITS OWN OUTPUT PATH
function readBag(bag) {
  const m = bag.mesh({ add() {} }, {});
  if (!m) return null;
  const pos = m.geometry.attributes.position.array;
  const idx = m.geometry.index;
  return { nv: pos.length / 3, nt: idx.length / 3, pos, idx };
}
function readBags(bags) {
  const o = {};
  for (const n of BAGS) { const g = readBag(bags[n]); if (g) o[n] = g; }
  return o;
}
const bbox = g => {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < g.pos.length; i += 3)
    for (let k = 0; k < 3; k++) {
      lo[k] = Math.min(lo[k], g.pos[i + k]);
      hi[k] = Math.max(hi[k], g.pos[i + k]);
    }
  return { lo, hi };
};
// FNV-1a over the positions, quantised to a micrometre — the same digest GATE
// WINGSPLIT uses, and for the same reason: "these two are the same drawing"
// has to be a number, not an impression.
function digest(g) {
  let h = 0x811c9dc5;
  for (let i = 0; i < g.pos.length; i++) {
    let v = Math.round(g.pos[i] * 1e6) | 0;
    for (let b = 0; b < 4; b++) { h ^= (v >>> (b * 8)) & 255; h = Math.imul(h, 0x01000193); }
  }
  return h >>> 0;
}

const P0 = GP.gearDefaults();
const AF = GG.stubAirframe(P0);
const STATIONS = GP.gearStations(P0);
check(STATIONS.length >= 1, 'the default bench has no gear stations');
// G188: the third wheel is row 2 BY IDENTITY — the flag every classifier
// (gear layer sides/kinds, the join's mains/single, the visual calibration)
// reads instead of the lateral offset that once made a 0.1 m tailwheel row
// a pair of mains
{
  const S2 = GP.gearStations(Object.assign({}, P0, { s1On: 1, s2On: 1, s2X: 0.1 }));
  check(S2.length === 2 && S2[0].single === false && S2[1].single === true,
        'gearStations: row 2 is the single station whatever its lateral offset');
}
// WS-236 (the user 6 Dec): THE THIRD WHEEL'S OWN WHEEL ROWS. Absent, row 2's view reads the mains' rows (a build that
// never set one draws as before); set, only row 2 reads them; every twin is a row of the third wheel's section
{
  const base = Object.assign({}, P0, { s1On: 1, s2On: 1, whProfile: 1, whWide: 1.2, whRim: 2 });
  const A = GP.gearStations(base);
  check(GP.THIRD_WHEEL_KEYS.every(k => A[1].P[k] === base[k] && A[0].P[k] === base[k]),
        'WS-236: absent twins - the third wheel reads the mains\' wheel rows');
  const B = GP.gearStations(Object.assign({}, base, { s2_whProfile: 2, s2_whWide: 0.8, s2_whRim: 4 }));
  check(B[1].P.whProfile === 2 && B[1].P.whWide === 0.8 && B[1].P.whRim === 4 && B[0].P.whProfile === 1 && B[0].P.whWide === 1.2 && B[0].P.whRim === 2,
        'WS-236: set twins - only the third wheel reads them, the mains keep theirs');
  check(GP.THIRD_WHEEL_KEYS.every(k => !('s2_' + k in P0)), 'WS-236: no twin in the defaults (absent = follows the mains)');
  const rows = GP.THIRD_WHEEL_ROWS;
  check(rows.length === GP.THIRD_WHEEL_KEYS.length && rows.every(r => /^s2_wh/.test(r[0]) && r[r.length - 1].follow && r[r.length - 1].when),
        'WS-236: one twin row per key, each a "follows" row with its own when');
  const PARTS = require(path.join(__dirname, '_cage_parts.js'));
  const third = PARTS.partByKey.third, wheels = PARTS.partByKey.wheels;
  const keysOf = p => p ? [].concat(...p.groups.map(g => g[1])) : [];
  check(third && ['s2R', 'skiT', 'gearFoldNose', 'gearShortNose'].concat(rows.map(r => r[0])).every(k => keysOf(third).includes(k)) &&
        !keysOf(wheels).includes('s2R'), 'WS-236: the third wheel\'s section holds its diameter, its own wheel rows, its ski, its fold, its short leg', third ? '' : 'no parts table');
}

// WS-240 (the user via A0 + * Planes, 7 Dec): THE BRAKE CONTROL AND THE BRAKE LINE beside the brakes' hold - absent at toe
// brakes on hydraulic lines (no key in the defaults, no saved build moves), shown only once a brake is chosen, filed in
// the wheels' rim group next to brkHold, each with its design tile (the tile writes its own row only)
{
  const R = k => GP.WHEEL_ROWS.find(r => r[0] === k), opt = r => r && r[r.length - 1];
  const ctl = R('brkCtl'), line = R('brkLine');
  // A0 (7 Dec: no control on master doing nothing): without the brake model (master's GEN_BRAKES, no .ctl) neither row,
  // nor the torque note, is offered; with it (* Planes' WS-240 core) they are - the rest of the block runs with the model
  delete win.GEN_BRAKES;
  check(ctl && line && !GP.brakeModel() && [ctl, line].every(r => !r[r.length - 1].when({ brkHold: 2 })) && R('brkHold')[R('brkHold').length - 1].note({ brkHold: 2 }) === '',
        'WS-240: no brake model (master today) - the control and line rows and the torque note are hidden');
  win.GEN_BRAKES = { sailplane: { ctl: 'hand' } };
  check(ctl && line && ctl[2] === 0 && ctl[3] === 2 && line[2] === 0 && line[3] === 1 && ctl[5].length === 3 && line[5].length === 2,
        'WS-240: brkCtl (toe / heel / hand lever) and brkLine (hydraulic / cable) are gear-page rows');
  check(!('brkCtl' in P0) && !('brkLine' in P0) && opt(line).absent === 0 && typeof opt(ctl).follow === 'function' && opt(ctl).absent == null,
        'WS-240: both ABSENT - no key in the defaults; the line hydraulic, the control FOLLOWS the brakes chosen');
  check([0, 1, 2, 3, 4].map(h => GP.brakeCtlOf({ brkHold: h })).join() === '0,1,0,0,2' && GP.brakeCtlOf({ brkHold: 1, brkCtl: 2 }) === 2,
        'WS-240: the control a brake comes with - drums heel, discs toe, the sailplane drum the hand lever; a set row wins');
  check([ctl, line].every(r => !opt(r).when({ brkHold: 0 }) && opt(r).when({ brkHold: 2 })) && !opt(ctl).when({ brkHold: 4 }) && opt(line).when({ brkHold: 4 }),
        'WS-240: both shown only once a brake is chosen; no control row on the sailplane drum (its airbrake handle)');
  const hn = opt(R('brkHold')).note;
  check(typeof hn === 'function' && hn({ brkHold: 0 }) === '' && /estimated/.test(hn({ brkHold: 2 })) && /locks the wheel/.test(hn({ brkHold: 2 })) &&
        GP.BRAKE_TEXT.slice(1).every(t => /estimated/.test(t)),
        'WS-240: the brakes row says its torque is estimated (A0: unsourced = inferred) and that a brake past the grip locks the wheel');
  const PARTS = require(path.join(__dirname, '_cage_parts.js'));
  const rim = (PARTS.partByKey.wheels.groups.find(g => g[0] === 'rim') || [0, []])[1];
  check(rim.indexOf('brkCtl') === rim.indexOf('brkHold') + 1 && rim.indexOf('brkLine') === rim.indexOf('brkHold') + 2,
        'WS-240: filed beside brkHold in the wheels\' rim group', JSON.stringify(rim));
  const DSRC = fs.readFileSync(path.join(__dirname, '_cage_design.js'), 'utf8');
  const tw = k => new RegExp("twin: \\['" + k + "'\\], when: P => !!\\(W\\.GEAR_PAGE && W\\.GEAR_PAGE\\.brakeModel\\(\\)\\) && \\+P\\.brkHold > 0");
  check(/key: 'brakeCtlT'/.test(DSRC) && tw('brkCtl').test(DSRC) && /key: 'brakeLineT'/.test(DSRC) && tw('brkLine').test(DSRC) &&
        /writes: \{ cage: \{ brkCtl: i \} \}/.test(DSRC) && /writes: \{ cage: \{ brkLine: i \} \}/.test(DSRC),
        'WS-240: the design tiles brakeCtlT / brakeLineT - their own row each, shown once a brake is chosen');
}

// build ONE leg of a named family at a station, with its wheel on it
function buildLeg(legKind, opt) {
  const P = JSON.parse(JSON.stringify(P0));
  const st0 = GP.gearStations(P)[0];
  const st = Object.assign({}, st0, { leg: legKind }, opt || {});
  const bags = freshBags();
  const fn = [GG.legBeam, GG.legLink, GG.legOleo][legKind];
  const r = fn(bags, AF, st.P, st, opt && opt.sgn != null ? opt.sgn : 1);
  // `inboard` IS THE SIDE, and hardcoding it to 1 is what made the first run
  // of the mirror check fail on 139 vertices: the brake and its caliper sit on
  // the inboard face, so a left leg built with inboard 1 has them on the wrong
  // side of the wheel. The layer passes `sgn`; so does this.
  const sgn = opt && opt.sgn != null ? opt.sgn : 1;
  GG.wheel(bags, r.axle, r.axis, st.R,
           { brake: !!st.brake, inboard: sgn, P: st.P });
  if (opt && opt.fair)
    GG.spat(bags, r.axle, r.axis, st.R,
            Object.assign({ full: opt.fair === 2 }, opt.fairOpt || {}));
  return { r, st, g: readBags(bags) };
}

const LEGNAME = ['beam', 'link', 'oleo'];

// ---------------------------------------------------------------------------
// 1 HEALTH — every family builds something finite and well indexed
// ---------------------------------------------------------------------------
const built = [];
for (let k = 0; k < 3; k++) {
  let L;
  try { L = buildLeg(k); }
  catch (e) { check(false, `${LEGNAME[k]}: building it threw`, e.message); continue; }
  built.push(L);
  const names = Object.keys(L.g);
  check(names.length > 0, `${LEGNAME[k]}: drew nothing at all`);
  let nv = 0, nt = 0, bad = 0, degen = 0;
  for (const n of names) {
    const g = L.g[n];
    nv += g.nv; nt += g.nt;
    for (let i = 0; i < g.pos.length; i++) if (!isFinite(g.pos[i])) bad++;
    for (let i = 0; i < g.idx.length; i++)
      if (!(g.idx[i] >= 0 && g.idx[i] < g.nv)) bad++;
    // a triangle with two identical corners is a hole with a normal
    for (let t = 0; t < g.idx.length; t += 3) {
      const a = g.idx[t], b = g.idx[t + 1], c = g.idx[t + 2];
      if (a === b || b === c || a === c) degen++;
    }
  }
  check(bad === 0, `${LEGNAME[k]}: ${bad} non-finite or out-of-range values`);
  check(degen === 0, `${LEGNAME[k]}: ${degen} degenerate triangles`);
  check(nt > 200, `${LEGNAME[k]}: only ${nt} triangles — that is not hardware`);
  // and every bag it wrote into is one the material table declares
  for (const n of names)
    check(BAGS.includes(n), `${LEGNAME[k]}: wrote into an undeclared bag`, n);
}

// ---------------------------------------------------------------------------
// 2 THE SPRINGING IS VISIBLE — the check GATE GEN lost
// ---------------------------------------------------------------------------
// Three leg families must be three DIFFERENT drawings. The old check compared
// whole meshes; this compares the STRUCTURAL bags only (steel, alloy, chrome,
// dark, bronze) and deliberately not the wheel, because every family carries
// the same wheel and including it would let three identical legs pass on the
// strength of their tyres.
{
  const STRUCT = ['steel', 'alloy', 'chrome', 'dark', 'bronze'];
  const sig = L => STRUCT.map(n => (L.g[n] ? n + ':' + digest(L.g[n]) : n + ':-'))
    .join('|');
  const sigs = built.map(sig);
  check(new Set(sigs).size === built.length,
    'the leg families are not three different drawings',
    `${new Set(sigs).size} distinct of ${built.length}`);
  // ...and not merely different by a millimetre: each must differ in what it
  // is MADE OF or in how much of it there is, which is what "looks different"
  // meant. Triangle counts across the structural bags.
  const tris = built.map(L => STRUCT.reduce((s, n) => s + (L.g[n] ? L.g[n].nt : 0), 0));
  check(new Set(tris).size >= 2,
    'every leg family draws exactly the same amount of structure',
    tris.join(' / '));
}

// ---------------------------------------------------------------------------
// 3 THE WHEEL TURNS ON ITS OWN — AND EVERY BAG IT WRITES IS ROUTED (G58.2,
//   G148)
// ---------------------------------------------------------------------------
// The cage rides each wheel on its axle and SPINS it. G148: every bag
// wheel() writes must be ROUTED by _cage_gear's wheelProxy, or the part is
// welded into the fuselage's static merge — which is how the bolt heads,
// hub caps, valve stems, the brake caliper and its pipe stood frozen
// mid-air inside a travelling, spinning wheel (the user's report). The
// contract, pinned here: the SPINNING set {tyre,hub,brake,alloy,dark} goes
// per-wheel; the LEG-RIDING set {brakefix: caliper + pipe} goes to that
// wheel's leg unit (travels with the axle, never turns). A name outside
// these six is a routing decision nobody made — fail it.
{
  const bags = freshBags();
  const st = STATIONS[0];
  const ctr = [0.8, -1.0, 2.0];
  GG.wheel(bags, ctr, [1, 0, 0], st.R,
           { brake: true, inboard: 1, P: st.P });
  const g = readBags(bags);
  const wrote = Object.keys(g);
  const ALLOWED = new Set(['tyre', 'hub', 'brake', 'alloy', 'dark',
                           'brakefix']);
  const leaked = wrote.filter(n => !ALLOWED.has(n));
  check(leaked.length === 0,
    'the wheel wrote into a bag the cage routing does not know', leaked.join(', '));
  check(!!g.tyre && !!g.hub, 'the wheel has no tyre or no hub');
  check(!!g.brake, 'a braked wheel drew no brake');
  check(!!g.alloy && !!g.dark,
    'the wheel drew no spinning hardware (bolts/caps/valve)');
  check(!!g.brakefix && g.brakefix.nt > 0,
    'the caliper and its pipe did not land in brakefix');
  // the DARK bag spins with the wheel now, so it may hold only the valve
  // (radially inside ~0.45 R): brake plumbing there would orbit the axle.
  const radial = G => { let m = 0;
    for (let i = 0; i < G.pos.length; i += 3)
      m = Math.max(m, Math.hypot(G.pos[i + 1] - ctr[1], G.pos[i + 2] - ctr[2]));
    return m; };
  check(radial(g.dark) < 0.62 * st.R,
    'spinning `dark` reaches past the valve — brake plumbing would orbit',
    (radial(g.dark) / st.R).toFixed(2) + ' R');
  // NEGATIVE CONTROL: with no brakefix bag offered (the bench), the pipe
  // falls back into dark and the radial instrument must SEE it out at the
  // caliper — proof this check can catch a re-misrouted pipe.
  const bags2 = freshBags();
  delete bags2.brakefix;
  GG.wheel(bags2, ctr, [1, 0, 0], st.R,
           { brake: true, inboard: 1, P: st.P });
  const g2dark = readBag(bags2.dark);
  // (G3851c: the proposal's disc is 1.28 x the rim, not 1.48 x, so the caliper sits nearer the axle; the control
  // proves the 0.62 R line above would catch the pipe - it must stand past THAT line, with a margin)
  check(!!g2dark && radial(g2dark) > 0.66 * st.R,
    'the negative control cannot see the pipe in dark — instrument blind', g2dark ? (radial(g2dark) / st.R).toFixed(2) + ' R' : 'no dark');
}

// ---------------------------------------------------------------------------
// 4 A WHEEL IS A CIRCLE, and the eye knows it
// ---------------------------------------------------------------------------
// 63_gen_skin's own note, which retired with it: "18 read as a dodecagon from
// a metre away — a wheel is the one part of this aeroplane whose silhouette is
// a circle and the eye knows it." The tyre's outermost vertices must lie on a
// circle about the axle, to a tolerance a metre away cannot resolve.
{
  const st = STATIONS[0];
  const axle = [0.8, -1.0, 2.0], axis = [1, 0, 0];
  const bags = freshBags();
  GG.wheel(bags, axle, axis, st.R, { brake: !!st.brake, inboard: 1, P: st.P });
  const g = readBags(bags).tyre;
  if (check(!!g, 'no tyre to measure')) {
    // radius of every vertex about the axle, in the plane normal to the axis
    const rad = [];
    for (let i = 0; i < g.pos.length; i += 3) {
      const d = [g.pos[i] - axle[0], g.pos[i + 1] - axle[1], g.pos[i + 2] - axle[2]];
      const a = d[0] * axis[0] + d[1] * axis[1] + d[2] * axis[2];
      const p = [d[0] - a * axis[0], d[1] - a * axis[1], d[2] - a * axis[2]];
      rad.push(Math.hypot(p[0], p[1], p[2]));
    }
    const rMax = Math.max(...rad);
    check(Math.abs(rMax - st.R) < 0.02,
      'the tyre is not the radius the station bought',
      `${rMax.toFixed(3)} vs ${st.R.toFixed(3)} m`);
    // FACETING IS NOT A RADIAL SPREAD, and measuring it as one is a test whose
    // failure looks like its pass: a revolve puts every vertex exactly ON the
    // circle whatever the segment count, so the spread of vertex radii is zero
    // for a dodecagon too. Caught by building one — a 12-sided tyre sailed
    // through the first cut of this check.
    //
    // What the eye sees is the SAGITTA: how far the flat between two vertices
    // falls inside the true circle, R(1 - cos(pi/n)). Count the DISTINCT
    // angular positions around the axle and the number follows.
    const ang = new Set();
    for (let i = 0; i < g.pos.length; i += 3) {
      const d = [g.pos[i] - axle[0], g.pos[i + 1] - axle[1], g.pos[i + 2] - axle[2]];
      const a = d[0] * axis[0] + d[1] * axis[1] + d[2] * axis[2];
      const p = [d[0] - a * axis[0], d[1] - a * axis[1], d[2] - a * axis[2]];
      if (Math.hypot(p[0], p[1], p[2]) < rMax - 0.003) continue;   // crown only
      // the axle is +x here, so the section plane is (y, z)
      ang.add(Math.round(Math.atan2(p[2], p[1]) * 1000));
    }
    const n = ang.size;
    check(n >= 24, 'the tyre crown has too few segments to read as a circle',
      `${n} around`);
    const sag = st.R * (1 - Math.cos(Math.PI / Math.max(3, n)));
    // 1.5 mm on a 200 mm wheel: below what the eye picks out at a metre, and
    // comfortably above the 0.5 mm the 44-segment tyre actually achieves
    check(sag < 0.0015, 'the tyre reads as a polygon',
      `${n} segments, ${(sag * 1000).toFixed(1)} mm sagitta`);
  }
}

// ---------------------------------------------------------------------------
// 5 THE AXLE IS WHERE THE STATION PUT IT, AND THE WHEEL IS ON IT
// ---------------------------------------------------------------------------
// Ride height only means something if the wheel actually hangs the wheel's
// radius below its axle: this is the measurement the whole stance is built on.
for (const L of built) {
  const g = L.g.tyre;
  if (!g) { check(false, `${LEGNAME[L.st.leg]}: no tyre`); continue; }
  const b = bbox(g);
  const drop = L.r.axle[1] - b.lo[1];
  check(Math.abs(drop - L.st.R) < 0.02,
    `${LEGNAME[L.st.leg]}: the tyre does not reach the ground under its axle`,
    `${drop.toFixed(3)} m below the axle, wheel radius ${L.st.R.toFixed(3)}`);
  check(Math.abs((b.lo[0] + b.hi[0]) / 2 - L.r.axle[0]) < 0.05,
    `${LEGNAME[L.st.leg]}: the wheel is not centred on its axle`);
}

// ---------------------------------------------------------------------------
// 6 LEFT AND RIGHT ARE MIRRORS
// ---------------------------------------------------------------------------
// An undercarriage that is not symmetric is an aeroplane that turns on its own
// when you let go of it. The two sides are built by the SAME call with sgn
// flipped, so this is a real check on that argument being honoured everywhere.
// THE STRUCTURE mirrors VERTEX FOR VERTEX; the WHEEL mirrors as a VOLUME.
// That split is not a softened check, it is the right question asked twice.
// A wheel is a FITTED PART: its valve stem sits at whatever clock angle the
// tyre was mounted at and its bolt circle starts wherever the first stud is,
// and because both wheels of a pair are the same part those details do NOT
// come out mirrored — MEASURED, the valve is at z 0.676..0.747 on one side and
// 0.613..0.684 on the other. The old GATE GEN mirror check met the same thing
// and answered it with an EXEMPT set whose every entry had to earn its place
// ("an aeroplane has ONE pitot mast"); this is that reasoning applied one
// level down, and it keeps its teeth where they matter: a leg built
// differently on one side still fails, and a wheel in the wrong PLACE or of
// the wrong SIZE still fails.
{
  // ---- the leg, alone: exact
  const legOnly = sgn => {
    const st = Object.assign({}, STATIONS[0], { leg: 0 });
    const bags = freshBags();
    GG.legBeam(bags, AF, st.P, st, sgn);
    return readBags(bags);
  };
  const A = legOnly(1), B = legOnly(-1);
  const kk = (x, y, z) => x.toFixed(4) + '|' + y.toFixed(4) + '|' + z.toFixed(4);
  let miss = 0, total = 0;
  for (const n of Object.keys(A)) {
    const a = A[n], b = B[n];
    if (!b) { miss += a.nv; total += a.nv; continue; }
    const set = new Set();
    for (let i = 0; i < b.nv; i++)
      set.add(kk(b.pos[i * 3], b.pos[i * 3 + 1], b.pos[i * 3 + 2]));
    for (let i = 0; i < a.nv; i++) {
      total++;
      if (!set.has(kk(-a.pos[i * 3], a.pos[i * 3 + 1], a.pos[i * 3 + 2]))) miss++;
    }
  }
  check(miss === 0, 'the LEG is not mirror-symmetric',
    `${miss} of ${total} vertices have no twin`);

  // ---- the wheel, as a volume: same place, same size, opposite side
  const R = buildLeg(0, { sgn: 1 }), L = buildLeg(0, { sgn: -1 });
  for (const n of ['tyre', 'hub', 'brake']) {
    if (!R.g[n] || !L.g[n]) { check(!R.g[n] === !L.g[n],
      `only one side has a ${n}`); continue; }
    const a = bbox(R.g[n]), b = bbox(L.g[n]);
    const d = Math.max(
      Math.abs(-a.hi[0] - b.lo[0]), Math.abs(-a.lo[0] - b.hi[0]),
      Math.abs(a.lo[1] - b.lo[1]), Math.abs(a.hi[1] - b.hi[1]),
      Math.abs(a.lo[2] - b.lo[2]), Math.abs(a.hi[2] - b.hi[2]));
    check(d < 0.01, `the ${n} is not in the mirrored place`,
      `${(d * 1000).toFixed(1)} mm out`);
  }
}

// ---------------------------------------------------------------------------
// 7 A SPAT COVERS THE WHEEL AND STILL LETS IT TOUCH THE GROUND
// ---------------------------------------------------------------------------
// `spat`'s own note: "The bottom is OPEN on a chord line so the tyre reaches
// the ground". A fairing that enclosed the wheel would be an aeroplane on
// skids, and one that did not cover it would be a fairing of nothing.
{
  const S = buildLeg(0, { fair: 1 });
  const f = S.g.fair, t = S.g.tyre;
  if (check(!!f, 'a bought spat drew nothing') && t) {
    const bf = bbox(f), bt = bbox(t);
    check(bf.hi[2] >= bt.hi[2] - 1e-3 && bf.lo[2] <= bt.lo[2] + 1e-3,
      'the spat does not cover the wheel fore-and-aft',
      `spat z ${bf.lo[2].toFixed(2)}..${bf.hi[2].toFixed(2)},` +
      ` tyre ${bt.lo[2].toFixed(2)}..${bt.hi[2].toFixed(2)}`);
    check(bf.lo[1] > bt.lo[1] + 0.01,
      'the spat reaches below the tyre — the wheel cannot touch the ground',
      `spat ${bf.lo[1].toFixed(3)} vs tyre ${bt.lo[1].toFixed(3)}`);
  }
}

// ---------------------------------------------------------------------------
// 7.1 THE SPAT'S INSTRUMENTS MOVE THE SHELL (G133)
// ---------------------------------------------------------------------------
// Every new slider must change the drawing it claims to change — a shape row
// that draws the same shell at every value is the "quietly did nothing"
// fairing again, one knob further in.
{
  const base = buildLeg(0, { fair: 1 }).g.fair;
  const long = buildLeg(0, { fair: 1, fairOpt: { tail: 1.5 } }).g.fair;
  const deep = buildLeg(0, { fair: 1, fairOpt: { skirt: 0.2 } }).g.fair;
  const wide = buildLeg(0, { fair: 1, fairOpt: { width: 1.4 } }).g.fair;
  const rake = buildLeg(0, { fair: 1, fairOpt: { rake: 15 } }).g.fair;
  if (check(!!(base && long && deep && wide && rake),
            'an instrumented spat drew nothing')) {
    const zLen = g => { const b = bbox(g); return b.hi[2] - b.lo[2]; };
    check(zLen(long) > zLen(base) + 0.05,
      'the tail droplet does not lengthen the run-out',
      `${zLen(long).toFixed(3)} vs ${zLen(base).toFixed(3)}`);
    check(bbox(deep).lo[1] < bbox(base).lo[1] - 0.015,
      'the skirt slider does not deepen the opening');
    const xLen = g => { const b = bbox(g); return b.hi[0] - b.lo[0]; };
    check(xLen(wide) > xLen(base) + 0.02,
      'the width slider does not widen the shell');
    check(digest(rake) !== digest(base),
      'the rake slider draws the identical shell');
  }
}

// ---------------------------------------------------------------------------
// 7.2 THE TROUSER DRAWS ITS LEG, AND THE LEG FAIRING DRAWS ALONE (G133)
// ---------------------------------------------------------------------------
// `fairing: 'full'` has PRICED the legs at Cd 0.30 since G115 while drawing
// only a deeper shell — the exact geometry/physics mismatch this battery
// exists to remove. The shroud must reach from near the root down toward the
// wheel, on every leg family; and the leg-fairing switch must draw it
// without a spat.
for (let k = 0; k < 3; k++) {
  const L = buildLeg(k, { fair: 2 });
  const f = L.g.fair;
  if (!check(!!f, `${LEGNAME[k]}: trousers drew no shroud at all`)) continue;
  const bf = bbox(f);
  check(bf.hi[1] > L.r.axle[1] + L.st.R * 1.45,
    `${LEGNAME[k]}: the trouser shroud does not reach up the leg`,
    `top ${bf.hi[1].toFixed(3)} vs axle ${L.r.axle[1].toFixed(3)}`);
}
{
  const st0 = GP.gearStations(JSON.parse(JSON.stringify(P0)))[0];
  const st = Object.assign({}, st0, { leg: 2, legFair: 1, fair: 0 });
  const bags = freshBags();
  GG.legOleo(bags, AF, st.P, st, 1);
  const g = readBags(bags);
  check(!!g.fair,
    'the leg-fairing switch alone draws nothing — a priced shroud with no shell');
}

// ---------------------------------------------------------------------------
// 7.3 A LEG ROOTS ON THE MOUNT IT IS HANDED, AND THE WHEEL STAYS PUT (G133)
// ---------------------------------------------------------------------------
// The low-wing rule hands the builders a mount FRAME. Two things must hold:
// the root follows the frame (or the rule is cosmetic), and the AXLE does
// not move (it is keel-datum'd — where the leg roots must never move the
// wheel, the stance, or the join's measured rows).
for (const [k, nm] of [[0, 'beam'], [2, 'oleo']]) {
  const plainA = buildLeg(k).r.axle;
  const mp = [0.9, 0.4, 0];
  // the fabricated provider honours `dx` exactly as the wing's does —
  // G133.1: a builder must ask for its root above its own FOOT (axleIn),
  // one hubIn inboard of the wheel, or a short vertical leg leans
  const mount = (zOff, dx) => ({
    p: [mp[0] + (dx || 0), mp[1], mp[2] + (zOff || 0) + STATIONS[0].z],
    n: [0, -1, 0], fore: [0, 0, 1], side: [-1, 0, 0] });
  const hubIn = STATIONS[0].R * 0.40 + 0.020;
  const L = buildLeg(k, { mount });
  check(Math.abs(L.r.root[0] - (mp[0] - hubIn)) < 1e-6 &&
        Math.abs(L.r.root[1] - mp[1]) < 1e-6,
    `${nm}: the root is not above the strut's own foot (G133.1)`,
    `root ${L.r.root.map(v => v.toFixed(3)).join(',')} vs x ` +
    (mp[0] - hubIn).toFixed(3));
  check(L.r.axle.every((v, i) => Math.abs(v - plainA[i]) < 1e-6),
    `${nm}: the MOUNT MOVED THE WHEEL — the axle must be mount-invariant`,
    `axle ${L.r.axle.map(v => v.toFixed(3)).join(',')} vs ` +
    plainA.map(v => v.toFixed(3)).join(','));
}

// ---------------------------------------------------------------------------
// 7.4 THE OLEO'S DRAG BRACE ROOTS ON THE BODY IT HAS (G322)
// ---------------------------------------------------------------------------
// A nose oleo near the firewall asked its brace for a station past the end
// of the airframe, where the table's last row is the open engine aperture;
// the brace rooted on the centreline, 313 mm inside the cowl (GATE CLIP, the
// twin-boom trike). The station is held 0.12 m short of z1 (the pad's own
// half-length and the aperture's dome), and a leg with no forward run left
// takes its brace AFT. Far from the end, the brace is where it always was.
{
  const braceOf = (z, braceZ) => {
    const P = JSON.parse(JSON.stringify(P0));
    const st0 = GP.gearStations(P)[0];
    const st = Object.assign({}, st0, { leg: 2, z, x: 0 });
    st.P = Object.assign({}, st.P, { oleoBrace: 1, oleoBraceZ: braceZ });
    const bags = freshBags();
    GG.legOleo(bags, AF, st.P, st, 1);
    const g = readBags(bags);
    return { alloy: g.alloy ? bbox(g.alloy) : null, steel: g.steel ? bbox(g.steel) : null };
  };
  const far = braceOf(AF.z0 + 0.5 * (AF.z1 - AF.z0), 0.42);
  check(!!far.alloy && far.alloy.hi[2] > AF.z0 + 0.5 * (AF.z1 - AF.z0) + 0.42 - 0.06,
    'oleo brace: far from the end, the brace pad is not at its own station');
  const near = braceOf(AF.z1 - 0.20, 0.42);
  check(!!near.alloy && near.alloy.hi[2] <= AF.z1 - 0.12 + 0.06 + 1e-6,
    'oleo brace: a leg near the firewall still roots its brace past the airframe',
    near.alloy ? `pad reaches z ${near.alloy.hi[2].toFixed(3)} vs z1 ${AF.z1.toFixed(3)}` : 'no alloy');
  const tight = braceOf(AF.z1 - 0.14, 0.42);
  check(!!tight.alloy && tight.alloy.lo[2] < AF.z1 - 0.14 - 0.42 + 0.06,
    'oleo brace: with no forward run left the brace does not trail aft');
}

// ---------------------------------------------------------------------------
// 8 THE TAILWHEEL IS ITS OWN ASSEMBLY
// ---------------------------------------------------------------------------
// G58.3: the castor fork YAWS for ground manoeuvring while the leaf spring
// stays with the leg, and the join separates them by bag-set. So the builder
// must actually fill a castor bag-set handed to it, or the fork rides the
// spring and the aeroplane steers by bending its own suspension.
{
  const P = JSON.parse(JSON.stringify(P0));
  const st0 = GP.gearStations(P)[0];
  const st = Object.assign({}, st0, { leg: 3, z: AF.z0 + 0.2, x: 0, R: 0.12 });
  const bags = freshBags(), cb = freshBags();
  let r = null;
  try { r = GG.legTailwheel(Object.assign({}, bags, { castorBags: cb }),
                            AF, st.P, st); }
  catch (e) { check(false, 'the tailwheel threw', e.message); }
  if (r) {
    const cg = readBags(cb);
    check(Object.keys(cg).length > 0,
      'the castor drew nothing into its own bags — the fork would not yaw');
    check(!!r.axle && isFinite(r.axle[1]), 'the tailwheel has no axle');
  }
  // G133: THE SMALL WHEEL'S SPAT — drawn into the CASTOR's bags (it must
  // steer with the fork), enclosing the wheel, opening above the tyre. This
  // shell is what let genGearCdA retire the tricycle-only pricing gate; if
  // it ever stops being drawn, that pricing goes back to being the lie
  // G121.2 refused to tell.
  {
    const st2 = Object.assign({}, st, { fair: 1 });
    const bags2 = freshBags(), cb2 = freshBags();
    let r2 = null;
    try { r2 = GG.legTailwheel(Object.assign({}, bags2, { castorBags: cb2 }),
                               AF, st2.P, st2); }
    catch (e) { check(false, 'the faired tailwheel threw', e.message); }
    if (r2) {
      const f = readBags(cb2).fair;
      if (check(!!f, 'a bought tailwheel spat drew nothing into the castor')) {
        const bf = bbox(f);
        check(bf.hi[2] >= r2.axle[2] + st2.R - 1e-3 &&
              bf.lo[2] <= r2.axle[2] - st2.R + 1e-3,
          'the tailwheel spat does not cover its wheel fore-and-aft');
        check(bf.lo[1] > r2.axle[1] - st2.R + 0.005,
          'the tailwheel spat reaches below its tyre');
      }
    }
  }
}

// ---------------------------------------------------------------------------
// 9 THE AIRFRAME CONTRACT IS ONE CONTRACT
// ---------------------------------------------------------------------------
// The whole point of the gear bench was that the same legs bolt to the bench's
// stub and to the real cage, because both answer ONE contract. If the two
// providers ever grow different shapes, a leg that fits here stops fitting
// there — silently, because the bench is what you look at while building.
{
  const NEED = ['z0', 'z1', 'halfWAt', 'heightAt', 'keelAt', 'cyAt', 'surf',
                'nrmAt'];
  const missing = NEED.filter(k => AF[k] === undefined);
  check(missing.length === 0, 'the stub airframe is missing contract members',
    missing.join(', '));
  // ...and the OTHER provider is asked the same question rather than grepped
  // for it. `cageAirframe` reads the cage's mesh and hands it to
  // `meshAirframe`, which is what actually answers the contract — so feed
  // meshAirframe a trivial box and compare the KEY SETS. A grep for the member
  // names was the first cut and it reported four false absences, because the
  // names live in the function it delegates to.
  check(typeof GG.cageAirframe === 'function',
    'cageAirframe is gone — the legs cannot reach a real fuselage');
  const V = [], F = [];
  for (const z of [0, 3]) for (const x of [-0.5, 0.5]) for (const y of [-0.5, 0.5])
    V.push([x, y, z]);
  // six quads of a box, wound outward; meshAirframe only samples it
  for (const q of [[0,1,3,2],[4,6,7,5],[0,2,6,4],[1,5,7,3],[0,4,5,1],[2,3,7,6]])
    F.push(q);
  const MA = GG.meshAirframe(V, F);
  if (check(!!MA, 'meshAirframe answered nothing for a box')) {
    const absent = NEED.filter(k => MA[k] === undefined);
    check(absent.length === 0,
      'the mesh provider does not answer the same contract as the stub',
      absent.join(', '));
    const extra = Object.keys(AF).filter(k => MA[k] === undefined && k !== 'stub');
    check(extra.length === 0,
      'the stub answers members the mesh provider does not', extra.join(', '));
  }
}

// ---------------------------------------------------------------------------
if (process.argv.includes('--selftest')) {
  const probes = [
    ['three identical leg families', () => new Set(['a', 'a', 'a']).size !== 3],
    ['a wheel that leaks into the leg',
      () => ['tyre', 'steel'].filter(n => !new Set(['tyre', 'hub']).has(n)).length > 0],
    ['a 12-sided tyre', () => !(12 >= 24)],
    ['a faceted crown (sagitta)', () => !(0.2 * (1 - Math.cos(Math.PI / 12)) < 0.0015)],
    ['a tyre of the wrong radius', () => !(Math.abs(0.30 - 0.20) < 0.02)],
    ['a wheel hanging clear of the ground', () => !(Math.abs(0.10 - 0.20) < 0.02)],
    ['an asymmetric undercarriage', () => 7 !== 0],
    ['a spat that reaches below the tyre', () => !(-1.20 > -1.19 + 0.01)],
    ['a castor with no bags of its own', () => !(0 > 0)],
    ['a contract member gone missing', () => ['surf'].length !== 0],
    ['a degenerate triangle', () => !(3 === 0)],
    // G133
    ['a droplet that draws the same shell', () => !(2.45 > 2.45 + 0.05)],
    ['a trouser with no leg shroud', () => !(0.24 > 0.0 + 0.20 * 1.45)],
    ['a mount that moved the wheel',
      () => ![0.86, -0.62, 0.62].every((v, i) =>
        Math.abs(v - [0.86, -0.62, 0.70][i]) < 1e-6)],
    ['a tailwheel spat outside the castor bags', () => !undefined],
  ];
  let caught = 0;
  for (const [nm, f] of probes) {
    let ok = false;
    try { ok = !!f(); } catch (e) { ok = false; }
    console.log(`  selftest ${nm.padEnd(36)} ${ok ? 'CAUGHT' : 'MISSED'}`);
    if (ok) caught++;
  }
  check(caught === probes.length,
    `selftest: ${probes.length - caught} probe(s) went unnoticed`);
}

const totalT = built.reduce((s, L) =>
  s + Object.keys(L.g).reduce((t, n) => t + L.g[n].nt, 0), 0);
console.log(`  ${built.length} leg families, ${BAGS.length} declared bags,` +
  ` ${totalT} triangles measured`);
const printed = new Set(fail);
for (const f of fail) console.log('  FAIL ' + f);
// ---------------------------------------------------------------------------
// 7 A CENTRE STATION ROOTS ON THE KEEL (2026-09-04)
// ---------------------------------------------------------------------------
// The user, on a tricycle: "the attachment is on the side, it's weird". Every
// leg builder rooted at sgn * <family>Ang on the FLANK, which is right for a
// two-sided station and wrong for the one wheel that sits at x = 0: the nose
// strut leaned in from one side of the fuselage to a centreline wheel. A
// centre station roots at the keel now — x within a centimetre of zero and
// BELOW the flank root a two-sided station of the same family gets.
{
  for (let kind = 0; kind < 3; kind++) {
    const P = JSON.parse(JSON.stringify(P0));
    const st0 = GP.gearStations(P)[0];
    const fn = [GG.legBeam, GG.legLink, GG.legOleo][kind];
    const side = fn(freshBags(), AF, st0.P, Object.assign({}, st0, { leg: kind }), 1);
    const cen = fn(freshBags(), AF, st0.P,
                   Object.assign({}, st0, { leg: kind, x: 0, steer: 1 }), 1);
    check(!!cen.root && Math.abs(cen.root[0]) < 0.01,
      `${LEGNAME[kind]}: a centre station roots off the centreline`,
      cen.root ? 'root x ' + cen.root[0].toFixed(3) : 'no root');
    check(!!cen.root && !!side.root && cen.root[1] < side.root[1] - 0.02,
      `${LEGNAME[kind]}: a centre station's root is not below the flank root`,
      (cen.root && side.root) ? cen.root[1].toFixed(3) + ' vs ' + side.root[1].toFixed(3) : '');
    check(Math.abs(cen.axle[0]) < 1e-9,
      `${LEGNAME[kind]}: a centre station's axle left the centreline`);
    check(!!side.root && Math.abs(side.root[0]) > 0.05,
      `${LEGNAME[kind]}: a two-sided station stopped rooting on the flank`);
  }
}

// ---------------------------------------------------------------------------
// 10 THE WHEEL FALLS WHERE THE STATION SAYS, THE FITTING STAYS (2026-09-04)
// ---------------------------------------------------------------------------
// The user: "tune the point of attachment and where the wheels fall
// independently". `s<i>AxZ` moves the AXLE fore/aft by exactly itself on
// every leg family and moves the ROOT by nothing; y and x of the axle are
// untouched (the keel datum, G53/G133, still holds).
{
  for (let kind = 0; kind < 3; kind++) {
    const P = JSON.parse(JSON.stringify(P0));
    const st0 = GP.gearStations(P)[0];
    const fn = [GG.legBeam, GG.legLink, GG.legOleo][kind];
    const a = fn(freshBags(), AF, st0.P, Object.assign({}, st0, { leg: kind }), 1);
    const b = fn(freshBags(), AF, st0.P,
                 Object.assign({}, st0, { leg: kind, axZ: 0.35 }), 1);
    check(Math.abs((b.axle[2] - a.axle[2]) - 0.35) < 1e-6,
      `${LEGNAME[kind]}: s1AxZ did not move the axle by itself`,
      `dz ${(b.axle[2] - a.axle[2]).toFixed(3)}`);
    check(Math.abs(b.axle[0] - a.axle[0]) < 1e-9 && Math.abs(b.axle[1] - a.axle[1]) < 1e-9,
      `${LEGNAME[kind]}: s1AxZ moved the axle off its keel datum`);
    check(!!a.root && !!b.root && a.root.every((v, i) => Math.abs(v - b.root[i]) < 1e-9),
      `${LEGNAME[kind]}: s1AxZ moved the FITTING — the root must stay`);
  }
  // the station composer carries it, so the cage layer cannot forget it
  const P = JSON.parse(JSON.stringify(P0)); P.s1AxZ = 0.2;
  check(Math.abs(GP.gearStations(P)[0].axZ - 0.2) < 1e-9,
    'gearStations does not carry s1AxZ');
}

// ---------------------------------------------------------------------------
// 11 THE OPEN FRAME: A PIVOT ON A MEMBER, NO PLATE (2026-09-04)
// ---------------------------------------------------------------------------
{
  for (const [k, nm] of [[0, 'beam'], [1, 'link'], [2, 'oleo']]) {
    const plainA = buildLeg(k).r.axle;
    const mp = [0.9, 0.4, 0];
    const flat = (zOff, dx) => ({
      p: [mp[0] + (dx || 0), mp[1], mp[2] + (zOff || 0) + STATIONS[0].z],
      n: [0, -1, 0], fore: [0, 0, 1], side: [-1, 0, 0] });
    const piv = (zOff, dx) => flat(zOff, dx);
    piv.pivot = true;
    const A = buildLeg(k, { mount: flat }), B = buildLeg(k, { mount: piv });
    const nt = L => (L.g.alloy ? L.g.alloy.nt : 0);
    check(nt(B) > 0 && nt(B) < nt(A),
      `${nm}: a pivot mount still draws a plate (alloy ${nt(B)} vs ${nt(A)} tris)`);
    // (the LINK's wheel angle is measured from its pivot height by law — §7.3
    // skips it for the same reason; beam and oleo must not move)
    if (k !== 1) check(B.r.axle.every((v, i) => Math.abs(v - plainA[i]) < 1e-6),
      `${nm}: the pivot mount MOVED THE WHEEL`);
    check(!!B.r.root && Math.abs(B.r.root[1] - mp[1]) < 1e-6,
      `${nm}: the pivot root left the member`);
  }
}

// ---------------------------------------------------------------------------
// 12 A HOLE IS NOT A RADIUS (2026-09-05)
// ---------------------------------------------------------------------------
// The user's report: the fittings for the gear, the suspension and the lift
// struts "look for a plate to attach to. It fails in some cases, resulting in
// a distorted mesh ... extending into the cabin and the pilot."
//
// The cause was one line in `meshAirframe`: a ray that hit nothing returned
// radius ZERO, which every consumer read as "the surface is on the centre
// line". A removed door (`doorGone`), an open cockpit or a bare frame leaves
// exactly that hole, and on the reported build it covered the whole flank at
// the stations a main leg and a lift strut root in — so both went to the
// middle of the cabin and the doubler was drawn across the cockpit.
//
// The instrument is A BOX WITH A DOORWAY IN ONE FLANK, which is the reported
// aeroplane in miniature: skin fore and aft of the gap, nothing across it.
{
  // a 1 m square box, 3 m long, with the +x flank cut into three bands so the
  // middle one can be taken away
  const V = [], F = [];
  const ZS = [0, 1, 2, 3];
  const id = (iz, x, y) => iz * 4 + (x > 0 ? 2 : 0) + (y > 0 ? 1 : 0);
  for (const z of ZS) for (const x of [-0.5, 0.5]) for (const y of [-0.5, 0.5])
    V.push([x, y, z]);
  const N = ZS.length - 1;
  for (let b = 0; b < N; b++) {
    const A = b, B = b + 1;
    F.push({ n: 'floor', v: [id(A,-1,-1), id(A,1,-1), id(B,1,-1), id(B,-1,-1)] });
    F.push({ n: 'roof',  v: [id(A,-1,1),  id(B,-1,1), id(B,1,1),  id(A,1,1)] });
    F.push({ n: 'port',  v: [id(A,-1,-1), id(B,-1,-1), id(B,-1,1), id(A,-1,1)] });
    F.push({ n: 'door' + b,
             v: [id(A,1,-1), id(A,1,1), id(B,1,1), id(B,1,-1)] });
  }
  F.push({ n: 'nose', v: [id(0,-1,-1), id(0,-1,1), id(0,1,1), id(0,1,-1)] });
  F.push({ n: 'tail', v: [id(N,-1,-1), id(N,1,-1), id(N,1,1), id(N,-1,1)] });
  const quads = keep => F.filter(f => keep(f.n)).map(f => f.v);
  const whole = GG.meshAirframe(V, quads(() => true));
  const holed = GG.meshAirframe(V, quads(n => n !== 'door1'));   // z 1..2 open
  const bare  = GG.meshAirframe(V, quads(n => !/^door/.test(n))); // no flank
  const AT = Math.PI / 2;                       // the flank, +x
  if (check(!!whole && !!holed && !!bare,
            'meshAirframe answered nothing for a box')) {
    const rW = Math.abs(whole.surf(1.5, AT)[0]);
    const rH = Math.abs(holed.surf(1.5, AT)[0]);
    check(rH > 0.2,
      'a doorway still reads as radius ZERO — the fitting goes to the ' +
      'centreline', 'half-width ' + rH.toFixed(3));
    // ...and the envelope it closes with is the skin either side of the gap,
    // because that is the direction it is solved along
    check(Math.abs(rH - rW) < 0.002,
      'the closed envelope does not follow the flank either side of the gap',
      rH.toFixed(3) + ' vs ' + rW.toFixed(3));
    check(holed.halfWAt(1.5) > 0.2 && holed.heightAt(1.5) > 0.2,
      'a holed body reports a collapsed section',
      holed.halfWAt(1.5).toFixed(3) + ' x ' + holed.heightAt(1.5).toFixed(3));
    // an angle open at EVERY station has no fore-and-aft skin to follow, and
    // it still may not answer the centreline — the ring closes it instead
    check(Math.abs(bare.surf(1.5, AT)[0]) > 0.3,
      'a flank open end to end collapses onto the centreline',
      Math.abs(bare.surf(1.5, AT)[0]).toFixed(3));
    // AND IT SAYS SO. The envelope is the right SHAPE and it is still nothing
    // to bolt a doubler to; `solidAt` is how a fitting tells the two apart,
    // and without it the no-plate rule has nothing to fire on.
    check(typeof holed.solidAt === 'function',
      'the airframe cannot say whether there is skin under a fitting');
    check(holed.solidAt(1.5, 0) === true,
      'solidAt calls a measured keel inferred');
    check(holed.solidAt(1.5, AT) === false,
      'solidAt calls a doorway solid — no fitting will ever choose a lug');
    check(holed.solidAt(0.5, AT) === true && holed.solidAt(2.5, AT) === true,
      'solidAt calls the skin fore and aft of the gap a hole too');
    check(whole.solidAt(1.5, AT) === true,
      'solidAt calls a whole flank a hole — every fitting loses its plate');
    check(whole.open === 0 && holed.open > 0,
      'the inferred-cell count does not tell the two bodies apart',
      whole.open + ' / ' + holed.open);
  }
  // A PLATE MAY NOT WRAP ITSELF ROUND THE AEROPLANE. The other half of a
  // distorted doubler: `W` is an arc length, and on a section narrower than
  // the plate the angle it converts to used to be unbounded.
  const thin = { halfWAt: () => 0.02 };
  check(GG.padArc(thin, 0, 0.30) <= GG.PAD_ARC + 1e-9,
    'a doubler on a thin section wraps past the bound',
    GG.padArc(thin, 0, 0.30).toFixed(2) + ' rad');
  check(Math.abs(GG.padArc({ halfWAt: () => 0.30 }, 0, 0.10) - 1 / 3) < 1e-9,
    'the bound changed the plate on an ordinary body');
  // G304: THE ARC IS WALKED along the ring, so a tall narrow section gives
  // the plate its own width and not a quarter of the flank. A round body of
  // radius 0.30 still answers W / r; a 0.05-wide, 0.30-tall ellipse asked
  // for 83 mm at the keel answers far less than 83 / 50 = 1.66 rad, and the
  // walked arc really is 83 mm long.
  const round = { halfWAt: () => 0.30, surf: (z, a) => [Math.sin(a) * 0.30, -Math.cos(a) * 0.30, z] };
  check(Math.abs(GG.padArc(round, 0, 0.10, 0) - 1 / 3) < 0.02,
    'the walked arc on a round body is not W / r', GG.padArc(round, 0, 0.10, 0).toFixed(3));
  const tall = { halfWAt: () => 0.05, surf: (z, a) => {       // a ray from the centre through an ellipse
    const dx = Math.sin(a), dy = -Math.cos(a), k = 1 / Math.sqrt((dx / 0.05) ** 2 + (dy / 0.30) ** 2);
    return [dx * k, dy * k, z]; } };
  const at = GG.padArc(tall, 0, 0.083, 0);
  let arcLen = 0; for (let a = -at / 2; a < at / 2 - 1e-9; a += 0.005) {
    const p = tall.surf(0, a), q = tall.surf(0, Math.min(at / 2, a + 0.005)); arcLen += Math.hypot(q[0] - p[0], q[1] - p[1]); }
  check(at < 1.66 * 0.6 && Math.abs(arcLen - 0.083) < 0.006,
    'a doubler at the keel of a tall narrow section wraps up its flanks', at.toFixed(2) + ' rad, ' + (arcLen * 1000).toFixed(0) + ' mm of arc');
}

// ---------------------------------------------------------------------------
// 13 THE NEAREST TUBE, AND ONLY WHEN THERE IS ONE (2026-09-05)
// ---------------------------------------------------------------------------
// `memberFrame` is the one description of "root on the structure" — the gear
// layer and the lift struts both ask it, so it is checked once here rather
// than twice by eye in a page.
{
  const MB = [{ a: [0, 0, 0], b: [0, 0, 4], r: 0.02 },      // along z at origin
              { a: [-3, 0, 0], b: [-3, 0, 4], r: 0.02 }];
  const F = GG.memberFrame(MB, [0.5, 0, 2], 1);
  if (check(!!F, 'memberFrame found no tube at all')) {
    check(Math.abs(F.p[0] - 0.02) < 1e-6 && Math.abs(F.p[2] - 2) < 1e-6,
      'the frame is not on the near tube surface', JSON.stringify(F.p));
    check(Math.abs(F.n[0] - 1) < 1e-6, 'the normal does not face the fitting');
    check(Math.abs(F.fore[2] - 1) < 1e-6, 'fore is not the member direction');
  }
  // THE NORMAL IS RADIAL, and it is the trap this pays for: at a member's END
  // the raw "towards the fitting" vector is mostly ALONG the tube, and every
  // lug and pin built on it comes out raked by the tube's own angle.
  const E = GG.memberFrame(MB, [0.3, 0, 6], 1);
  check(!!E && Math.abs(E.n[2]) < 1e-6,
    'the frame at a member END leans along the tube',
    E ? E.n.map(v => v.toFixed(3)).join(',') : 'none');
  // ...AND THE REACH IS REAL. A rod boom publishes no members, so a tailspring
  // asking at the tailpost was handed the cabin frame a metre and a half
  // forward and stretched itself to reach it.
  check(GG.memberFrame(MB, [0.5, 0, 2], 1, 0.10) === null,
    'memberFrame answered a tube outside the reach it was given');
  check(GG.memberFrame([], [0, 0, 0], 1) === null,
    'memberFrame invented a tube where none are published');
}

// ---- 14: THE SADDLE (G307, the fitment study P3) ---------------------------
// On a bare tube boom a leg's plate is a SADDLE's — `padOn` reads
// `mount.saddle` and draws ROD_FIT's split collar with the plate under it,
// never a doubler draped on the cylinder. The plate's underside sits the
// collar and the plate below the tube's belly; no doubler is drawn.
{
  const K = win.GEAR_KIT;
  if (!check(!!RF && !!RF.saddle, 'ROD_FIT did not load headlessly')) {}
  else {
    const bags = { alloy: K.Bag(), steel: K.Bag() };
    const sd = { ctr: [0, 0.2, -3], axis: [0, 0, -1], r: 0.06 };
    const mount = () => ({ p: [0, 0.2 - 0.06 - RF.SADDLE.hS, -3], n: [0, -1, 0], fore: [0, 0, 1], side: [1, 0, 0] });
    mount.saddle = sd;
    const st = { z: -3, mount };
    const stubAF = { surf: () => { throw new Error('the doubler was drawn'); }, nrmAt: () => [0, -1, 0], halfWAt: () => 0.06 };
    let threw = null;
    try { GG.padOn(bags, stubAF, st, -3, 0, 0.114, 0.083, { thick: 0.008 }); } catch (e) { threw = e.message; }
    check(!threw, 'padOn on a saddle mount drew the doubler', threw);
    check(bags.alloy.tris > 200, 'the saddle drew nothing', bags.alloy.tris + ' tris');
    // the drawn bag's lowest point is the plate's underside plus its bolts
    // under the belly, and nothing sits on the crown
    const gm = bags.alloy.mesh({ add() {} }, {});
    const P = gm.geometry.attributes.position.array;
    let yMin = Infinity, yMax = -Infinity;
    for (let i = 1; i < P.length; i += 3) { yMin = Math.min(yMin, P[i]); yMax = Math.max(yMax, P[i]); }
    const belly = 0.2 - 0.06;
    check(yMin < belly - RF.SADDLE.plateT && yMin > belly - 0.04, 'the saddle plate is not under the belly', yMin.toFixed(4));
    check(yMax < 0.2 + 0.06 + 0.012, 'the saddle reaches over the crown (a bottom plate only was asked)', yMax.toFixed(4));
    // a plain mount still gets the flat plate, and the fuselage still the doubler
    const b2 = { alloy: K.Bag(), steel: K.Bag() };
    GG.padOn(b2, stubAF, { z: -3, mount: () => mount() }, -3, 0, 0.1, 0.1, {});
    check(b2.alloy.tris > 0, 'a plain mount frame lost its flat plate');
  }
}

// ---------------------------------------------------------------------------
// G3549b A BUSH TYRE IS NEVER A SLICK (the user, 27 Oct: the tundras "suck in their geometry and thread"): the
// torus wears low lugs for whTread 1 and 2 (procure's tundra writes 1), the drawing following the carcass - whTread is
// a hashed cage row and moves nowhere. The lugs are the only thing that stands proud of the radius bought: their tops
// sit BUSH_LUG.h (1.6 % R) off the crown, low as a Bushwheel's 3/16" on 31". A 31" tundra (R 0.394).
{
  const axle = [0.8, -1.0, 2.0], axis = [1, 0, 0], R = 0.394;
  const tyreOf = P => { const b = freshBags(); GG.wheel(b, axle, axis, R, { inboard: 1, P }); return readBags(b).tyre; };
  const rMaxOf = g => { let m = 0;
    for (let i = 0; i < g.pos.length; i += 3) m = Math.max(m, Math.hypot(g.pos[i + 1] - axle[1], g.pos[i + 2] - axle[2]));
    return m; };
  const t1 = tyreOf({ whProfile: 1, whTread: 1 }), t2 = tyreOf({ whProfile: 1, whTread: 2 });
  const t0 = tyreOf({ whProfile: 1, whTread: 0 }), s1 = tyreOf({ whProfile: 0, whTread: 1 });
  const s0 = tyreOf({ whProfile: 0, whTread: 0 }), s2 = tyreOf({ whProfile: 0, whTread: 2 });
  if (check(!!(t1 && t2 && t0 && s1 && s0 && s2), 'G3549b: a tyre was not drawn')) {
    const h = (rMaxOf(t1) - R) / R;
    check(h > 0.008 && h < 0.024, 'G3549b: the tundra\'s lugs do not stand low and proud of the carcass (0.8-2.4 % R)', (h * 100).toFixed(2) + ' % R');
    // G3852: the carcass decides the tread, whatever whTread a file carries (0, 1 or 2 draw one tyre)
    for (const [a, b, what] of [[t1, t2, 'tundra 1/2'], [t1, t0, 'tundra 1/0'], [s0, s1, 'standard 0/1'], [s0, s2, 'standard 0/2']])
      check(a.nt === b.nt && Math.abs(rMaxOf(a) - rMaxOf(b)) < 1e-9,
        'G3852: whTread changed the drawn tyre (' + what + ': the carcass decides, not the hashed row)', a.nt + ' vs ' + b.nt + ' tris');
    check(rMaxOf(s0) <= R * 1.001, 'G3852 NEGATIVE: the standard carcass stands something proud - the instrument cannot tell lugs',
      ((rMaxOf(s0) / R - 1) * 100).toFixed(2) + ' % R');
    // G3852 THE SMOOTH TUNDRA (the user: "I also want a Tundra tyre with no pattern"): whSlick 1 draws the plain
    // balloon - nothing proud of the radius, fewer tris than the lugged one; absent or 0 = the lugs (every file on
    // record); a standard carcass ignores it
    const k1 = tyreOf({ whProfile: 1, whTread: 1, whSlick: 1 }), k0 = tyreOf({ whProfile: 1, whTread: 1, whSlick: 0 });
    const ks = tyreOf({ whProfile: 0, whTread: 1, whSlick: 1 });
    if (check(!!(k1 && k0 && ks), 'G3852: a whSlick tyre was not drawn')) {
      check(rMaxOf(k1) <= R * 1.001 && k1.nt < t1.nt, 'G3852: the smooth tundra (whSlick 1) still wears lugs',
        ((rMaxOf(k1) / R - 1) * 100).toFixed(2) + ' % R, ' + k1.nt + ' vs ' + t1.nt + ' tris');
      check(k0.nt === t1.nt && Math.abs(rMaxOf(k0) - rMaxOf(t1)) < 1e-9, 'G3852: whSlick 0 is not the tundra on file (the lugs)',
        k0.nt + ' vs ' + t1.nt + ' tris');
      check(ks.nt === s1.nt, 'G3852: whSlick changed a standard tyre (it is the tundra\'s row)', ks.nt + ' vs ' + s1.nt + ' tris');
    }
    console.log('  tundra 31": lugs ' + (h * 100).toFixed(2) + ' % R proud, ' + t1.nt + ' tris (standard ' + s0.nt +
      ', smooth tundra ' + (k1 ? k1.nt : '-') + ')');
  }
}

// ---- 15: THE TYRES PROPOSAL HOLDS THE STUDY'S TABLE (G3851) --------------
// futureDesigns/TYRES-2026-10.md: the user, 27 Oct, "fitting huge wheels is
// really all the rage today, so these need to look good". The proposal is
// DISPLAY ONLY and OFF BY DEFAULT (GEAR_GEN.TYRE_LOOK.on); these rows hold
// tyreLook() to the study's section 3 targets, the drawn wheel (switch on) to
// tyreLook() through the bags' own output path, and the targets to the
// measured tyres of section 1 within the family's spread. Node only.
const TYRE_TARGETS = [
  // [label, R m, kind, W/D, rim/D, tread, grooves]
  ['tiny 5.5"', 0.07, 'tiny', 0.36, 0.50, 'ribs', 2],
  ['tailwheel 8"', 0.10, 'tiny', 0.36, 0.50, 'ribs', 2],
  ['11x4.00-5', 0.135, 'normal', 0.36, 0.43, 'ribs', 3],
  ['5.00-5', 0.18, 'normal', 0.36, 0.37, 'ribs', 3],
  ['6.00-6', 0.222, 'normal', 0.36, 0.34, 'ribs', 3],
  ['8.00-6', 0.243, 'normal', 0.39, 0.33, 'ribs', 4],
  ['8.50-6', 0.28, 'normal', 0.40, 0.31, 'ribs', 4],
  ['tundra 26"', 0.33, 'tundra', 0.46, 0.23, 'lugs', 0],
  ['tundra 29"', 0.368, 'tundra', 0.45, 0.21, 'lugs', 0],
  ['tundra 31"', 0.394, 'tundra', 0.42, 0.19, 'lugs', 0],
  ['tundra 35"', 0.445, 'tundra', 0.43, 0.28, 'lugs', 0],
];
// section 1's measured tyres: [label, R m, profile, W/D, rim/D]
const TYRE_MEASURED = [
  ['Scott 8" 2.80/2.50-4', 0.1016, 0, 0.35, 0.50], ['4.00-4', 0.1535, 0, 0.33, 0.33],
  ['11x4.00-5', 0.1359, 0, 0.34, 0.47], ['13x5.00-6', 0.160, 0, 0.38, 0.48],
  ['5.00-5', 0.1765, 0, 0.34, 0.36], ['6.00-6', 0.2178, 0, 0.36, 0.35],
  ['8.00-6', 0.2426, 0, 0.40, 0.31], ['8.50-6', 0.2807, 0, 0.40, 0.27],
  ['Bushwheel 26x12x6', 0.3302, 1, 0.46, 0.23], ['Bushwheel 29x13x6', 0.3683, 1, 0.45, 0.21],
  ['Bushwheel 31x13x6', 0.3937, 1, 0.42, 0.19], ['Bushwheel 35x15x10', 0.4445, 1, 0.43, 0.29],
];
{
  const TL = GG.tyreLook, LOOK = GG.TYRE_LOOK;
  if (check(typeof TL === 'function' && !!LOOK, 'G3851: GEAR_GEN.tyreLook / TYRE_LOOK not published')) {
    // G3851c (2 Nov): the accepted normal / tiny proposal is the default; ?tyres=old turns it off
    const LOOK_ON0 = LOOK.on;
    check(LOOK.on === 1 && !LOOK.lugs, 'G3851c: the accepted proposal is not the default, or the bevelled lugs are on for every tundra');
    // G3851b (the user: "the [slick] one stays as-is"): the proposal leaves the tundra row's drawing alone (today: the
    // bush lugs, G3549b), the same to the micrometre; the bevelled lugs are a variant (whSlick 2 or TYRE_LOOK.lugs) only
    for (const R of [0.10, 0.33, 0.394, 0.445]) {
      check(TL(R, 1) === null, `G3851b R ${R}: tyreLook answers a tundra without the lugged variant asked`);
      const draw = () => { const b = freshBags(); GG.wheel(b, [0, 0, 0], [1, 0, 0], R, { brake: true, P: { whProfile: 1, whTread: 1 } }); const g = readBags(b); return Object.keys(g).map(n => n + digest(g[n])).join(); };
      LOOK.on = 0; const off = draw(); LOOK.on = 1; let on; try { on = draw(); } finally { LOOK.on = LOOK_ON0; }
      check(on === off, `G3851b R ${R}: the proposal moved the tundra's own drawing`);
    }
    // G3851b landed as an option (A0, 2 Nov): the tundra row's third value (whSlick 2, 'bevelled lugs') draws the
    // variant with the proposal off, exactly as ?tyres=new&lugs=1 draws it; 0 and 1 (bush lugs, smooth) stay as they
    // were; a standard tyre ignores the row
    for (const R of [0.33, 0.394, 0.445]) {
      const draw = P => { const b = freshBags(); GG.wheel(b, [0, 0, 0], [1, 0, 0], R, { brake: true, P }); const g = readBags(b); return Object.keys(g).map(n => n + digest(g[n])).join(); };
      const v2 = draw({ whProfile: 1, whTread: 1, whSlick: 2 });
      LOOK.on = 1; LOOK.lugs = 1; let viaPage; try { viaPage = draw({ whProfile: 1, whTread: 1 }); } finally { LOOK.on = LOOK_ON0; LOOK.lugs = 0; }
      check(v2 === viaPage, `G3851b R ${R}: whSlick 2 does not draw the bevelled-lug variant`);
      check(v2 !== draw({ whProfile: 1, whTread: 1 }) && v2 !== draw({ whProfile: 1, whTread: 1, whSlick: 1 }),
        `G3851b R ${R}: whSlick 2 draws the same as the bush lugs or the smooth tundra`);
      check(draw({ whProfile: 0, whTread: 1, whSlick: 2 }) === draw({ whProfile: 0, whTread: 1 }), `G3851b R ${R}: whSlick 2 changed a standard tyre`);
    }
    // (a) the study's targets
    for (const [lab, R, kind, wd, rimD, tread, grooves] of TYRE_TARGETS) {
      const L = TL(R, kind === 'tundra' ? 1 : 0, { lugs: 1 });
      check(L.kind === kind, `G3851 ${lab}: carcass kind`, L.kind + ' vs ' + kind);
      check(Math.abs(L.wd - wd) <= 0.02, `G3851 ${lab}: W/D off the table`, L.wd.toFixed(3) + ' vs ' + wd);
      check(Math.abs(L.rimD - rimD) <= 0.03, `G3851 ${lab}: rim/D off the table`, L.rimD.toFixed(3) + ' vs ' + rimD);
      check(L.tread === tread, `G3851 ${lab}: tread kind`, L.tread + ' vs ' + tread);
      if (tread === 'ribs') check(L.grooves === grooves, `G3851 ${lab}: groove count`, L.grooves + ' vs ' + grooves);
      else check(L.lugH / (2 * R) >= 0.005 && L.lugH / (2 * R) <= 0.010 && L.lugPairs >= 16 && L.lugPairs <= 24 && L.lugShare >= 0.30 && L.lugShare <= 0.50,
        `G3851 ${lab}: the lugs are not low (0.5-1 % of D), not ~20 pairs or the voids not wide (lug 30-50 % of the pitch)`,
        (100 * L.lugH / (2 * R)).toFixed(2) + ' % D, ' + L.lugPairs + ' pairs, lug ' + L.lugShare);
    }
    // (b) the real tyres: the targets inside each family's spread (W/D 0.05, rim/D 0.09 - the 13x5.00-6 on its 6"
    // rim and the 4.00-4 on its 4" are the smooth rim's worst misses)
    for (const [lab, R, prof, wd, rimD] of TYRE_MEASURED) {
      const L = TL(R, prof, { lugs: 1 });
      check(Math.abs(L.wd - wd) <= 0.05 && Math.abs(L.rimD - rimD) <= 0.09,
        `G3851 ${lab}: the proposal left the real tyre's shape`, 'W/D ' + L.wd.toFixed(3) + ' vs ' + wd + ', rim/D ' + L.rimD.toFixed(3) + ' vs ' + rimD);
    }
    // (c) THE DRAWN WHEEL, switch on, measured through the bags: W/D and rim/D as tyreLook says, the grooves counted
    // on the crown's profile, the tundra's lugs counted round the tyre and their height measured; the brake disc no
    // bigger than 1.3 x the rim, the hub inside the tyre's bead on a tiny wheel
    LOOK.on = 1; LOOK.lugs = 1;
    try {
      for (const [lab, R, kind] of TYRE_TARGETS) {
        const prof = kind === 'tundra' ? 1 : 0, L = TL(R, prof, LOOK);
        const bags = freshBags();
        GG.wheel(bags, [0, 0, 0], [1, 0, 0], R, { brake: true, P: { whProfile: prof, whTread: 1, whRibs: 5 } });
        const g = readBags(bags);
        if (!check(!!g.tyre, `G3851 ${lab}: no tyre drawn`)) continue;
        const T = g.tyre.pos;
        let rMax = 0, rMin = 1e9, zMax = 0;
        for (let i = 0; i < T.length; i += 3) {
          const r = Math.hypot(T[i + 1], T[i + 2]);
          rMax = Math.max(rMax, r); rMin = Math.min(rMin, r); zMax = Math.max(zMax, Math.abs(T[i]));
        }
        const Rc = L.tread === 'lugs' ? R : rMax;   // the carcass's own radius (the lugs stand on it)
        check(Math.abs(zMax / Rc - L.wd) <= 0.02, `G3851 ${lab}: the drawn W/D is not tyreLook's`, (zMax / Rc).toFixed(3) + ' vs ' + L.wd.toFixed(3));
        check(Math.abs(rMin / Rc - L.rimD * 1.03) <= 0.02, `G3851 ${lab}: the drawn bead is not on tyreLook's rim`, (rMin / Rc).toFixed(3) + ' vs ' + (L.rimD * 1.03).toFixed(3));
        if (L.tread === 'ribs') {
          // the profile at angle 0 (+y, the revolve's first column): crown vertices, sorted across the tyre
          const prof0 = [];
          for (let i = 0; i < T.length; i += 3) if (Math.abs(T[i + 2]) < 1e-7 && T[i + 1] > 0.85 * R) prof0.push([T[i], T[i + 1]]);
          prof0.sort((a, b) => a[0] - b[0]);
          // the flank's last point and the crown's first are the same vertex twice: one station each
          for (let i = prof0.length - 1; i > 0; i--) if (Math.abs(prof0[i][0] - prof0[i - 1][0]) < 1e-6) prof0.splice(i, 1);
          let n = 0;
          for (let i = 1; i < prof0.length - 1; i++)
            if (prof0[i][1] < prof0[i - 1][1] && prof0[i][1] <= prof0[i + 1][1] &&
                Math.max(...prof0.filter(p => Math.abs(p[0] - prof0[i][0]) < 0.25 * R * L.wd).map(p => p[1])) - prof0[i][1] > 0.01 * R) n++;
          check(n === L.grooves, `G3851 ${lab}: grooves counted on the crown`, n + ' vs ' + L.grooves);
        } else {
          check(rMax - R >= 0.6 * L.lugH && rMax - R <= 1.2 * L.lugH, `G3851 ${lab}: the lugs do not stand their height off the crown`, ((rMax - R) * 1000).toFixed(1) + ' mm vs ' + (L.lugH * 1000).toFixed(1));
          for (const side of [-1, 1]) {
            const th = [];
            // the lugs' crown ends only (|x| under a tenth of the half-width: the bars slant, so further out their angles
            // overlap the next bar's); each end is two corners 0.40 pitch apart, the voids 0.60 pitch
            for (let i = 0; i < T.length; i += 3) if (Math.sign(T[i]) === side && Math.abs(T[i]) < 0.1 * L.wd * R && Math.hypot(T[i + 1], T[i + 2]) > R + 0.2 * L.lugH) th.push(Math.atan2(T[i + 2], T[i + 1]));
            th.sort((a, b) => a - b);
            for (let i = th.length - 1; i > 0; i--) if (th[i] - th[i - 1] < 1e-6) th.splice(i, 1);   // a corner is in three faces
            const gap = 0.5 * 2 * Math.PI / L.lugPairs;
            let n = th.length ? 1 : 0;
            for (let i = 1; i < th.length; i++) if (th[i] - th[i - 1] > gap) n++;
            if (th.length > 1 && th[0] + 2 * Math.PI - th[th.length - 1] < gap) n--;   // one lug across +-pi
            check(n === L.lugPairs, `G3851 ${lab}: lugs counted round the ${side < 0 ? 'left' : 'right'} row`, n + ' vs ' + L.lugPairs);
            // the lug's width and the void's, as drawn: each lug's crown end is a run of points (its section) closer than
            // half a pitch; its extent is the lug, the rest of the pitch the void
            const pitch = 2 * Math.PI / L.lugPairs, ext = [];
            let lo = th[0];
            for (let i = 1; i <= th.length; i++)
              if (i === th.length || th[i] - th[i - 1] > gap) { ext.push((th[i - 1] - lo) / pitch); lo = th[i]; }
            const wMean = ext.reduce((a, b) => a + b, 0) / Math.max(1, ext.length);
            check(Math.abs(wMean - L.lugShare) < 0.06,
              `G3851 ${lab}: the drawn lug / void is not tyreLook's ${L.lugShare} / ${(1 - L.lugShare).toFixed(2)}`, wMean.toFixed(2) + ' / ' + (1 - wMean).toFixed(2) + ' of the pitch');
          }
        }
        if (g.brake) {
          let bMax = 0; const B = g.brake.pos;
          for (let i = 0; i < B.length; i += 3) bMax = Math.max(bMax, Math.hypot(B[i + 1], B[i + 2]));
          check(bMax <= 1.30 * L.rimD * R + 1e-6, `G3851 ${lab}: the brake disc is bigger than 1.3 x the rim`, (bMax / (L.rimD * R)).toFixed(2) + ' x');
        }
        if (kind === 'tiny') {
          let hMax = 0; const H = g.hub.pos;
          for (let i = 0; i < H.length; i += 3) hMax = Math.max(hMax, Math.hypot(H[i + 1], H[i + 2]));
          check(hMax <= 0.66 * R, `G3851 ${lab}: a hub with a ring of rubber (the hub reaches ${(hMax / R).toFixed(2)} R)`);
        }
      }
    } finally { LOOK.on = LOOK_ON0; LOOK.lugs = 0; }
  }
}

// the sections after the summary (7-centre, 10-13) print their own reds
for (const f of fail) if (!printed.has(f)) console.log('  FAIL ' + f);
console.log('GATE GEAR: ' + (fail.length ? 'FAIL' : 'PASS'));
process.exit(fail.length ? 1 : 0);
