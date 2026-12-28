#!/usr/bin/env node
// GATE ANGLEDLEG (WS-482, 22 Dec 2026) - THE ANGLED LEG, A LEG TYPE OF ITS OWN. The user, 22 Dec: "the petrel still has
// the horizontal part of its angle leg not moving with retract. This angled leg should be considered the leg and be a new
// option in the leg types, with settings for the length of both section before and after the angle. Then the whole
// assembly moves. I reported that many times. Treat this as a proper new type."
// The mains' leg 5 (tools/_gear_page.js LEG_ROWS[5]: s1_agIn the inner section, s1_agOut the outer, s1_agBend the angle
// between them, s1_agTilt the inner section's lean; the outer section's suspension agSusp, the oleo) - its geometry
// tools/_cage_gear.js agGeom; retracting, the whole bent leg turns about its root as one piece (the rigid L's turn).
// Three rows, drawn headless (_scene_headless) and joined (_bake_joined):
//   1. THE PETREL'S ANGLED LEG RETRACTS AS ONE ASSEMBLY: the Super Petrel V4.2 (builds/candidates/superpetrel_V4_2.json)
//      wears leg 5; every rigid part of a main unit - the leg, the wheel, the inner section (edMech<k>_arm) - carries
//      its rest base o0 (the join flies a mechanism part only with one: _cage_join `mp.o0` - the arm went out without,
//      fell into the static merge and stayed down in the game while the shed posed it); at the gear 0.5 and 0 the inner
//      section's pose IS the leg's (one rigid turn, 1e-9), the bend rides the leg's top, and the inner section moves
//   2. THE TWO SECTION LENGTHS AND THE ANGLE REACH THE DRAWING AND THE PHYSICS: on the Petrel, +0.05 m on the inner
//      section puts the bend and the axle 0.05 m further out and the join's spec.gear.track 0.10 m wider; +0.05 m on the
//      outer section raises the root 0.05 m up the side (the wheel where the drop puts it); a bend of 100 deg draws the
//      outer section 100 deg from the inner; a FIXED angled leg (no retraction) stands the same way, its inner section
//      structure; the join flies the outer section's oleo
//   3. AN OLD CARD KEEPS ITS LEG BIT-IDENTICAL: the Petrel as it was saved before (s1Leg 0, the rigid L's fold solving
//      its arm and leg) draws the same L as the angled card (root, bend and axle within 1 micron) and joins the same
//      spec (hash); the old fixtures - the Cub (fixed, bungee), the Cessna 172R (fixed oleo) and the 172R retracting -
//      join the spec they joined on master (pinned below, from origin/master 28eb53644) and draw the same gear record
// Run: node tools/_angledleg_check.js   (one final `GATE ANGLEDLEG: PASS|FAIL`)
//      node tools/_angledleg_check.js --solve   (the rigid L's solve on the Petrel as saved before: the card's rows)
//      node tools/_angledleg_check.js --pins [flyDiy dir]   (print the old fixtures' hashes from that checkout - the pins)
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const argv = process.argv.slice(2), PINS = argv.includes('--pins');
const ROOT = PINS && argv[argv.indexOf('--pins') + 1] ? path.resolve(argv[argv.indexOf('--pins') + 1]) : path.join(__dirname, '..');
const T = p => path.join(ROOT, 'tools', p);
const SH = require(T('_scene_headless.js')), BJ = require(T('_bake_joined.js'));
let bad = 0;
const check = (ok, label, note) => { console.log((ok ? '  ok   ' : '  FAIL ') + label + (note != null ? '  (' + note + ')' : '')); if (!ok) bad++; return ok; };
const readCard = rel => { const j = JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8')); return j.spec || j; };
// a stable hash of a JSON value (keys sorted, numbers as JS writes them)
const canon = v => Array.isArray(v) ? '[' + v.map(canon).join(',') + ']'
  : v && typeof v === 'object' ? '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}' : JSON.stringify(v);
const hash = v => crypto.createHash('sha1').update(canon(v)).digest('hex').slice(0, 12);
const withCage = (sp, over) => Object.assign({}, sp, { cage: Object.assign({}, sp.cage, over) });
const joined = sp => { const r = BJ.bakeJoined(sp); return r.spec; };
const drawn = (sp, over) => { const S = SH.sceneBuild(sp, { over: over || {}, garage: sp }); return { S, G: S.W.CAGE_GEAR, W: S.W }; };
// the gear's drawn record: the mechanism (units, parts) and the contacts, as numbers
// (a contact's station carries its leg rows' overlay, st.P - every leg kind's rows, the angled leg's among them: the rows,
// not the drawing, so it is left out)
const gearRec = G => ({ contacts: (G.contacts || []).map(c => Object.assign({}, c, c.st ? { st: Object.assign({}, c.st, { P: null }) } : {})),
                        mech: G.mech ? { units: G.mech.units, parts: G.mech.parts } : null });
const noCage = sp => { const o = Object.assign({}, sp); delete o.cage; return o; };

// ---- the old fixtures (row 3's pins) ----------------------------------------------------------------------------------
const FIX = [['cub', 'builds/cub_2026-09-20_corrected.json', {}], ['c172r', 'builds/cessna172r_2026-11-08.json', {}],
             ['c172r-retract', 'builds/cessna172r_2026-11-08.json', { gearRetract: 1 }]];
// (JOINPARITY, A0 24 Dec: the validated cards read through the game's load door, tools/_load_build.js - the card with its
// option, as the game loads it; the joined spec IS the door's answer, the gear record is drawn from it)
const LB = require(T('_load_build.js'));
const fixHashes = () => FIX.map(([k, rel, over]) => { const sp = LB.gameSpec(withCage(readCard(rel), over));
  return [k, hash(sp), hash(gearRec(drawn(sp).G))]; });
if (PINS) { for (const [k, hs, hg] of fixHashes()) console.log("  ['" + k + "', '" + hs + "', '" + hg + "'],"); process.exit(0); }
// (printed by --pins: [key, joined spec, drawn gear record]. The DRAWN GEAR RECORD - what this row holds the leg to - is
// master's to the bit (28eb53644's pins, and 9bc7a13a5's again through the load door). The JOINED SPEC is re-pinned
// 24 Dec, A0: "read through the game's load door, as the game flies the card", printed on claude/a0-brutus-1 c361a101f
// (planes-brutusreds-2). Before -> after: cub d92d1422205a -> 9e384aa7b439, c172r c2871a28a89f -> 61fae3ee70d3,
// c172r-retract 4243cc8915e8 -> 9769a935e5cb. The door on master prints ce63164cd629 / b8d1931e43b6 / 1298a6a49630; the
// gap to brutus-1 is its own core (CABIN-1's drawn cabin and the merges with it), not the leg, which draws the same.)
// RE-PINNED 25 Dec (brutus-3 d99873f0c, A0's grant, NAMED by REDS: reds-skisb3-1 + reds-angledpins-1): TWO CAUSES, the
// joined spec only, both inert for flight. (1) floatkit-props-4 (merged at b6e680b924) writes the float kit's undo memory
// cage.fltKitPrevDrop = 0 into every joined spec, read only by the editor's float page. (2) engines-heat-6 (merged at
// 51c5dc1548, HEAT-NET H1) writes the ADVISORY cooling net spec.cooling.ring / .band (and units[].ring / .band, gillsPlate
// when set) while GEN_RULES.heatAdvice is on: heatNet stays false, genHeatAdviceOff strips them from the certificate,
// GATE HEATNET holds that no level, value, drag or certificate moves (the user, 23 Dec: advisory only). Before -> after:
// cub 9e384aa7b439 -> 1092943d9a09, c172r 61fae3ee70d3 -> 7a87678e72ea, c172r-retract 9769a935e5cb -> 49f771d56d66; the
// drawn gear records unchanged (83930e1c2fc0, 2f48ef863f1c, 6c9ace20333a).
const PIN = [
  ['cub', '1092943d9a09', '83930e1c2fc0'],
  ['c172r', '7a87678e72ea', '2f48ef863f1c'],
  ['c172r-retract', '49f771d56d66', '6c9ace20333a'],
];

// (the fixtures FIRST: the layers keep their module state across builds in one process, as the page does across drags -
// a fixture hashed after the Petrel's eight builds is another walk than the pins' first)
const FIXGOT = argv.includes('--solve') ? null : fixHashes();
const card = readCard('builds/candidates/superpetrel_V4_2.json');
const C = card.cage || {};
// --solve: the rigid L's own solve on the Petrel as saved before (s1Leg 0) - the angled card's rows, full precision
if (argv.includes('--solve')) { const o = withCage(card, { s1Leg: 0 }); for (const k of ['s1_agIn', 's1_agOut', 's1_agBend', 's1_agTilt']) delete o.cage[k];
  const U = drawn(o).G.mech.units; for (const k of ['L', 'R']) console.log(k, 'a', U[k].lfold.a.toPrecision(17), 'b', U[k].lfold.b.toPrecision(17), 'P', U[k].lfold.P.join(' '));
  process.exit(0); }

// ---- 1. the Petrel's angled leg retracts as one assembly --------------------------------------------------------------
console.log('1 THE PETREL\'S ANGLED LEG RETRACTS AS ONE ASSEMBLY');
const P1 = drawn(card), G1 = P1.G, R1 = G1.mech, CM = require(T('flight_core.js')).GEAR_MECH;
check(Math.round(+C.s1Leg || 0) === 5 && +C.gearRetract === 1 && !!(G1.angled && G1.angled.L && G1.angled.R),
      'the Super Petrel V4.2 wears the angled leg (leg 5), retracting', 's1Leg ' + C.s1Leg + ', angled ' + !!G1.angled);
if (R1) {
  const rigid = R1.parts.filter(p => p.rule === 'rigid' && (p.unit === 'L' || p.unit === 'R') && /^ed(Leg|Wheel|Mech)/.test(p.name) && p.name.lastIndexOf('edLeg', 0) && p.name.lastIndexOf('edWheel', 0));
  check(['L', 'R'].every(k => R1.parts.some(p => p.name === 'edMech' + k + '_arm' && p.o0)) && rigid.every(p => p.o0),
        'every mechanism part of a main unit carries its rest base o0 - the join flies it (the inner section was dropped into the static merge)',
        rigid.map(p => p.name + (p.o0 ? '' : ' NO o0')).join(', '));
  let worst = 0, moved = 0, kneeErr = 0;
  for (const g of [0.5, 0]) { const pose = CM.gearMechPose(R1, g), Q = CM.gearMechPoints(R1, g);
    for (const k of ['L', 'R']) { const A = pose['edMech' + k + '_arm'], L = pose['edLeg' + k], U = R1.units[k];
      if (!A || !L) { worst = Infinity; continue; }
      for (let i = 0; i < 12; i++) worst = Math.max(worst, Math.abs(A[i] - L[i]));
      const kn = U.lfold ? U.lfold.knee0 : U.top, kA = [A[0] * kn[0] + A[1] * kn[1] + A[2] * kn[2] + A[3], A[4] * kn[0] + A[5] * kn[1] + A[6] * kn[2] + A[7], A[8] * kn[0] + A[9] * kn[1] + A[10] * kn[2] + A[11]];
      const kU = Q.pt({ unit: k, p: kn });
      kneeErr = Math.max(kneeErr, Math.hypot(kA[0] - kU[0], kA[1] - kU[1], kA[2] - kU[2]));
      if (g === 0) moved = Math.max(moved, Math.hypot(kA[0] - kn[0], kA[1] - kn[1], kA[2] - kn[2])); } }
  check(worst < 1e-9 && kneeErr < 1e-9 && moved > 0.10,
        'at the gear 0.5 and 0 the inner section turns WITH the leg (one rigid pose), its bend on the leg\'s top, and it moves',
        'pose gap ' + worst.toExponential(1) + ', bend gap ' + kneeErr.toExponential(1) + ', the bend travels ' + (moved * 1000).toFixed(0) + ' mm');
} else check(false, 'the Petrel has a mechanism record', 'none');

// ---- 2. the two section lengths and the angle reach the drawing and the physics ---------------------------------------
console.log('2 THE SECTION LENGTHS AND THE ANGLE REACH THE DRAWING AND THE PHYSICS');
{ const a = +C.s1_agIn, b = +C.s1_agOut, base = G1.angled && G1.angled.L;
  const gi = drawn(card, { s1_agIn: a + 0.05 }).G.angled, go = drawn(card, { s1_agOut: b + 0.05 }).G.angled, gb = drawn(card, { s1_agBend: 100 }).G.angled;
  const ok0 = !!(base && gi && go && gb);
  check(ok0 && Math.abs(gi.L.knee0[0] - base.knee0[0] - 0.05) < 1e-6 && Math.abs(gi.L.A0[0] - base.A0[0] - 0.05) < 1e-6 && Math.abs(gi.L.P[0] - base.P[0]) < 1e-6,
        'the inner section +0.05 m: the bend and the axle 0.05 m further out, the root where it was',
        ok0 ? 'bend +' + ((gi.L.knee0[0] - base.knee0[0]) * 1000).toFixed(1) + ' mm, axle +' + ((gi.L.A0[0] - base.A0[0]) * 1000).toFixed(1) + ' mm' : 'no angled leg');
  check(ok0 && Math.abs(go.L.P[1] - base.P[1] - 0.05) < 1e-6 && Math.abs(go.L.A0[1] - base.A0[1]) < 1e-9,
        'the outer section +0.05 m: the root 0.05 m higher up the side, the wheel at the drop',
        ok0 ? 'root +' + ((go.L.P[1] - base.P[1]) * 1000).toFixed(1) + ' mm, axle ' + ((go.L.A0[1] - base.A0[1]) * 1000).toFixed(1) + ' mm' : 'no angled leg');
  const angOf = K => { const u = [K.knee0[0] - K.P[0], K.knee0[1] - K.P[1]], v = [K.axIn[0] - K.knee0[0], K.axIn[1] - K.knee0[1]];
    return 180 - Math.acos((u[0] * v[0] + u[1] * v[1]) / Math.hypot(...u) / Math.hypot(...v)) * 180 / Math.PI; };
  check(ok0 && Math.abs(angOf(base) - 90) < 0.01 && Math.abs(angOf(gb.L) - 100) < 0.01,
        'the angle: 90 deg drawn as 90, 100 deg as 100 (between the inner and the outer section)', ok0 ? angOf(base).toFixed(2) + ' / ' + angOf(gb.L).toFixed(2) + ' deg' : 'no angled leg');
  const fx = drawn(card, { gearRetract: 0 }).G.angled;
  check(!!(fx && fx.L && base) && Math.abs(fx.L.A0[1] - base.A0[1]) < 1e-9 && fx.L.P[0] < base.P[0] && Math.abs(fx.L.knee0[0] - fx.L.P[0] - a) < 1e-9,
        'a FIXED angled leg stands on the same sections - its root on the side itself (a retracting one stands 30 mm off it)',
        fx && fx.L ? 'root ' + (fx.L.P[0] * 1000).toFixed(0) + ' vs ' + (base.P[0] * 1000).toFixed(0) + ' mm out' : 'none');
  const j0 = joined(card), j1 = joined(withCage(card, { s1_agIn: a + 0.05 }));
  check(j0.gear.suspension === 'oleo' && Math.abs(j1.gear.track - j0.gear.track - 0.10) < 0.002,
        'the physics: the join flies the outer section\'s oleo, and the inner section +0.05 m widens spec.gear.track by 0.10 m',
        j0.gear.suspension + ', track ' + j0.gear.track + ' -> ' + j1.gear.track); }

// ---- 3. an old card keeps its leg bit-identical -----------------------------------------------------------------------
console.log('3 AN OLD CARD KEEPS ITS LEG BIT-IDENTICAL');
{ const old = withCage(card, { s1Leg: 0 });
  for (const k of ['s1_agIn', 's1_agOut', 's1_agBend', 's1_agTilt']) delete old.cage[k];
  const Go = drawn(old).G, Uo = Go.mech && Go.mech.units.L, Un = R1 && R1.units.L, Ko = Uo && Uo.lfold, Kn = Un && Un.lfold;
  const gap = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  const ok = !!(Ko && Kn && !Ko.ag && Kn.ag);
  const e = ok ? Math.max(gap(Ko.P, Kn.P), gap(Ko.knee0, Kn.knee0), gap(Uo.axle, Un.axle)) : Infinity;
  check(ok && e < 1e-6, 'the Petrel as saved before (s1Leg 0, the rigid L solving its arm and leg) draws the same L as the angled card',
        ok ? 'root, bend, axle within ' + (e * 1e6).toFixed(3) + ' micron; arm ' + Ko.a.toFixed(4) + ' / ' + Kn.a.toFixed(4) + ', leg ' + Ko.b.toFixed(4) + ' / ' + Kn.b.toFixed(4) : 'no old rigid L or no angled leg');
  // (the joined spec less its cage rows: the cage itself differs by the leg's rows - s1Leg 5 and the two sections - which
  // is the card's change; what the physics flies must not)
  const ho = hash(noCage(joined(old))), hn = hash(noCage(joined(card)));
  check(ho === hn, 'and the two join the same flown spec (the cage rows aside: the leg\'s own) - the physics unchanged', ho + ' / ' + hn);
  const got = FIXGOT;
  for (const [k, hs, hg] of got) { const p = PIN.find(q => q[0] === k);
    check(!!p && p[1] === hs && p[2] === hg, 'the ' + k + ' joins and draws its gear as on master', p ? 'spec ' + hs + ' (pin ' + p[1] + '), gear ' + hg + ' (pin ' + p[2] + ')' : 'no pin: ' + hs + ' ' + hg); } }

console.log('GATE ANGLEDLEG: ' + (bad ? 'FAIL' : 'PASS'));
process.exit(bad ? 1 : 0);
