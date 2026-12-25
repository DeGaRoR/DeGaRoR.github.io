#!/usr/bin/env node
// GATE STOL — THE STOL WING (G2820, 2026-10-12).
//
//   node tools/_stol_check.js              -> "GATE STOL: PASS|FAIL"
//   node tools/_stol_check.js --selftest   -> negative verification (each
//                                             section must catch its break)
//   node tools/_stol_check.js --bench      -> the published-figures table only
//                                             (--bench --cub: and the user's Cub with its kit, flown)
//
// RE-PINNED 7 Dec (REDS, reds-5; section 1's fixture was 1a223f427's, 23 Nov, + hotfix 54's skymaster / pushPull): 8 cards
// and 2 builds re-taken WHOLE from a pristine capture on master 32f2ce618 (tools/_stol_samebits.js --capture), every other
// card and build untouched. A built-core bisect over master (each train's flight_core.js, the old stored spec) ties every
// move to an accepted train merge, and nothing else moved:
//   L40N (24-25 Nov, built 501202928): chinook, floatplane - flown bits (F!) - the merge named in reds-5's commit
//   L40R (29 Nov, built 2509e4d5c): chinook, roadster, ul1, floatplane, pusherPod, mw5, archaeopteryx - def + flown; and
//     the builds rufus (def, flown, check) and twinFloats (its joined fuselage / float rows too) - the WS-092 merge
//     1f7b1c86b (genOleoUsable: a strokeless tail oleo flies as the sprung leg; aid.sim), the only src/core change between
//     the last D= core and the first D! merge
//   L40T (30 Nov, built 6c43b5db8): radial - flown bits only - the merge named in reds-5's commit
//   WS-231 0e58d5d67 (hotfix 65, 7 Dec): the build metal (cessna172r) - its stored spec only, the nav aerial row
//     cage.acc_navAerial_z undefined -> 1.91; def / fly / draw / check unchanged; re-taken on master f321ce05a
//     (/_tmp/reds/stol_build_rec.js: spec, def, fly, draw, check re-taken, the old lap kept)
//   FIN-FOLD 250905612 (hotfix 80 cb7d86fa4, 8 Dec): the build metal again - the folded fin root repaired, so the join
//     measures a smaller fin: tail.Sv 1.5076 -> 1.4870, tail.vChord 0.8727 -> 0.8607, controls.rudder.chord 0.4467 ->
//     0.4529. Proven on d1120a3b8 with hotfix 80's _fin_gen.js alone taken out: the join is the old record's to the bit
//     (metal and cub SAME). Re-taken whole on master 99a97bb1b, its lap included; every other record untouched
//     (the record says what master does, not that the fin is right: the fin flown where it is drawn, * Planes' step 1,
//     asks/FIN-height-and-jet.md, will move it again)
// RE-TAKEN 22 Dec (ENGINE ROWS, the user's ENGINE MASS = DRY ruling, 21 Dec: an engine row is the dry engine without its
//   starter and alternator, those are the electrical ledger's): the 14 cards that fly a changed row (pittsAlike sesqui rv
//   savannah radial ttail vtail da62 twinBush skymaster p38 pushPull trimotor fourEngine: IO-360-L2A, O-200-A, Rotax 912 UL,
//   Rotec R3600) and the builds floats (O-540-B2C5) and rufus (912 UL), re-taken whole from a capture on engrows-2 0a27304f3
//   (/_tmp/engrows/scripts/stol_merge.js: every other record kept as it was). Master 28eb53644 was green here in the same run.
// RE-TAKEN 22 Dec (2) (ENGINE ROWS on the merge of * Livery's width-1-3): the build floats (cessnaFloatsWOrks, O-540) once
//   more, on the merged tree 461b19197 - the dry O-540-B2C5 row AND width-1-2's cylK 1.352 (the heads' reach in the wind,
//   riding in the joined cage) together; it supersedes width-1-3's own floats record (taken there on the old 182 kg row).
//   Every other record kept (/_tmp/engrows/scripts/stol_merge_floats.js).
// RE-PINNED 22 Dec (LIMITS-1a + CABIN-1, * Planes; the USER 21 Dec: "cabin update ... ship ASAP"): 7 cards and the build
//   floats re-taken (tools/_scratch_stol_retake.js on claude/planes-cabin1-wip, WORKER-7 job planes-cabin1-retake,
//   ci-results ff09e66a5). Proof first, for each: master 8dec759d6's built core flies the old stored spec to the
//   recorded bits ("old core = recorded: YES" on all 8), and the only differences are the values the old bounds cut,
//   now kept as drawn (60_gen_spec cabin.h 1.45 -> 3.60, cabin.len 2.60 -> 14.0, fuselage.tailArm 6.5 -> 26):
//     c172, floats (build)   cabin.h 1.45 -> 1.5103
//     spitfire               cabin.h 1.45 -> 1.523
//     caravan, twinBush      fuselage.tailArm 6.5 -> 7.6988, cabin.len 2.6 -> 3.2035
//     vtail, da62, beaver    fuselage.tailArm 6.5 -> 6.9166
//   Only the moved rows written (def, fly, draw; floats also its check: Vref 113.99 -> 114.04 km/h, TO 211 -> 210 m);
//   the bench / parked / certificate-store / procurement keys did not move, so no certificate is withdrawn. Every
//   other card and build untouched.
// RE-TAKEN 23 Dec (WS-553, the dash's v2 layout, A0's "layout-only release"): the builds cub, jodel and metal - their
//   stored spec only, systems.layoutV 2 (the roster's cards moved to the v2 dash layout: where the instruments stand on
//   the plate; buildGen the same with and without it, ws553_roster_v2.js --digest 36/36). tools/ws553_stol_rec.js writes
//   the join's spec only when it is the old record to the bit with the key taken out; def / fly / draw / check unchanged.
// NOSE-LEG WS-516 (Deform, 23 Dec, A0's go): the 18 records with a nose contact ahead of the mains re-taken, their 4-s
//   flight (`fly`) ONLY - every other byte of the fixture is master's (W4 deform-w4-nosecap minimal_repin: 18 paths,
//   /cards/<c>/fly and /builds/metal/fly). The nose leg damped on the mass it carries moves the 4-s roll of every tricycle
//   (c172 caravan rv roadster pusherPod etrainer ttail vtail mw5 archaeopteryx da62 twinBush skymaster p38 pushPull trimotor
//   fourEngine, the metal build); every taildragger and float record bit-identical (deform-w4-nosestol). Sizes: most 0.003-
//   0.17 m, rv 0.43 m / 1.7 deg, the archaeopteryx 3 mm / 0.009 deg, the metal build 1.1 m / 9.8 deg of yaw on its roll
//   (fpFly's aileron at 2 s); def, drawing and the design check identical on all 40
//   ON THE PHYSICS MERGE (deform-sizing-2, 25 Dec): NOT YET RE-TAKEN here - the fixture is the sizing base's (the engine
//   rows, CABIN-1 and WS-553 above); the 18 nose-contact records' `fly` are re-taken with the sizing's moves in the PHYSICS
//   battery's one STOL re-pin, each named with its reason
// The spec rows the capture writes differently (cage frLeanCap, boomRound(At), finVentralLand, cw_keel/deck rows at 0
// dropped; tail.ctl / stabUp / stabDn null) are the absent keys GEN_CAGE_ROW_NEUTRAL already strips: neutral.
//
// The user (2026-10-10): "it's a bush flying game, and there were plans for
// STOL wing features back in the day ... Could we resurrect that?" — slats
// ("the mini wing on the leading edge"), endplates ("the large flat surfaces
// at the wingtips"), fences / vortex generators ("the longitudinal ribs").
// 60_gen_spec GEN_SLATS / GEN_STOL hold the numbers and their sources; this
// gate holds what can be held about them in node:
//
//   1 OFF IS THE BITS   every card (the JOINED bake) and the six validated
//                       builds (tools/_load_build.js VALIDATED: Cub, Jodel,
//                       metal Cessna, Cessna floats, twin floats; and the
//                       certified Rufus) rebuild,
//                       fly 4 s and draw exactly as the untouched master the
//                       fixture names did (fixtures/stol_baseline.json.gz,
//                       tools/_stol_samebits.js --capture - re-capture on a
//                       merge of master that moves the physics); the builds
//                       are JOINED HERE, by this tree's editor chain, to the
//                       spec master joined, and their design check and
//                       machine sheet (Vref, Vs0, the take-off run) are
//                       master's to the bit; and a record that says
//                       "nothing" (null, {}, every device 0) is the absent
//                       key - the resolved spec, the strips and the
//                       certificate's fingerprint do not see it.
//   2 THE SPEC          the record normalises and clamps; the two new tips
//                       are APPENDED (the cage saves a tip as an index);
//                       the cage rows -> the record; the machine-shop flag.
//   3 THE PHYSICS       each device on the Savannah-alike, measured in the
//                       tunnel the AP is tuned from: a stall-angle device
//                       lowers the MEASURED stall and moves the stall
//                       attitude up by about its own dAs; the fixed slot
//                       pays cruise drag, the automatic slat only its seam
//                       until it runs out; fences and endplates price their
//                       area; drooped ailerons and Fowler area growth add
//                       lift on the flap lever only; the strips' and the
//                       analytic CLmax agree.
//   4 THE DRAWING       the devices are drawn where they fly: the slat
//                       ahead of the leading edge over its own span, the
//                       VG row on the upper skin, the fences at the strips'
//                       stations, the endplate beyond the tip and standing
//                       above and below it, the drooped tip below the
//                       plane, the drooping ailerons on the flap lever.
//   5 THE BENCH         Savannah, Super Cub, Highlander against the figures
//                       their makers publish (Vs, take-off roll, landing
//                       roll): the devices move every one TOWARD the sheet
//                       and none past it by more than the bound. Printed in
//                       full; the residual gaps are the model's known ones
//                       (HANDOVER perf study: the taildraggers' unstick,
//                       the generous sheets) and are reported, not gated.
//   3b TODAY'S PHYSICS  (G2822, STOL-WING-2) each device against its published
//                       range; the wing's stall angle as flown (every solver
//                       of a near-stall attitude caps at it); the design
//                       check's flare row swept to the slatted stall, its
//                       ctl.droop row (roll kept on a drooped approach); the
//                       autopilot's Vref off the measured STOL Vs0; the damage
//                       layer (the devices part with their wing, their drag
//                       on its strips); Fowler growth in the flapped polar.
//   6 THE USER'S CUB    (G2824) their Cub with a STOL kit (tools/fixtures/
//                       stol_cub_kit.json), joined from the editor's rows,
//                       benched and FLOWN against master's stock circuit.
//   9 THE STOL LAW AT   (STOL-PILOT-3) the showcase flown by the autopilot's
//     THE TOUCH         STOL law: the bush pilot calm (three-point, one
//                       touch, sink <= 1.6), the expert in gusts and across
//                       2 m/s (one touch, |bank| < 5 deg, sink <= 1.6) -
//                       tools/_stol_leg.js, three side by side.
'use strict';
const PHY = {};
const fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');
const T = __dirname;
const C = require(path.join(T, 'flight_core.js'));
const { ballast } = require(path.join(T, '_perf_probe.js'));
const SELF = process.argv.includes('--selftest');
const BENCH_ONLY = process.argv.includes('--bench');
let fails = 0, checks = 0;
const failed = [];
const ok = (cond, msg) => {
  checks++;
  if (!cond) { fails++; failed.push(msg); console.log('  FAIL ' + msg); } else console.log('  ok   ' + msg);
  return !!cond;
};
const h = s => crypto.createHash('sha1').update(s).digest('hex').slice(0, 16);
const rep = (k, v) => typeof v === 'function' ? undefined : v;
const clone = o => JSON.parse(JSON.stringify(o));
const FIX = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(T, 'fixtures', 'stol_baseline.json.gz'))));
const CARDS = FIX.cards;
// the wing layer's defaults for the STOL rows (tools/_cage_wing.js PAGE.defaults)
const STOL_ROW_DEFAULTS = require(path.join(T, '_stol_fp.js')).STOL_ROW_DEFAULTS;   // (one table: the capture drops the same rows)
const RHO = C.RHO;
// SEAPLANES-LAND: the hull-types branch's cage rows at their "off" (src/core/60_gen_spec.js GEN_HULL_ROW_OFF)
const HULL_ROW_OFF = require(path.join(T, '_stol_fp.js')).HULL_ROW_OFF;   // one table, the capture's (_stol_fp.js preStol drops them too)

// ---- the instruments ------------------------------------------------------
// G2821: ONE SOURCE with the capture (tools/_stol_fp.js) - the fixture and the
// gate hash the same things by construction
const FP = require(path.join(T, '_stol_fp.js'));
const fpDef = def => FP.fpDef(def), fpFly = def => FP.fpFly(C, def), fpDraw = def => FP.fpDraw(C, def);
// free-air CL sweep (64_gen_build genClMax's, to 36 deg): CLmax, the stall
// attitude, and the drag at a cruise attitude
function tunnel(def, flap) {
  const sim = C.makeSim(def, null); sim.reset(0); sim.ctl.flap = flap || 0;
  let Sw = 0; for (const st of def.strips) if (st.kind === 'wing') Sw += st.area;
  const V = 30, W = sim.totalM * 9.81;
  let CLmax = 0, aSt = 0;
  const at = a => { const al = a * Math.PI / 180, r = sim.probe([-V * Math.cos(al), -V * Math.sin(al), 0]);
    return { L: -r.Fx * Math.sin(al) + r.Fy * Math.cos(al), D: r.Fx * Math.cos(al) + r.Fy * Math.sin(al) }; };
  for (let a = -2; a <= 36; a += 0.25) {
    const CL = at(a).L / (0.5 * RHO * V * V * Sw);
    if (CL > CLmax) { CLmax = CL; aSt = a; }
  }
  const q = 0.5 * RHO * V * V * Sw, CL8 = at(8).L / q, CL4 = at(4).L / q, CL12 = at(12).L / q;
  return { CLmax, aSt, Sw, W, Vs: Math.sqrt(2 * W / (RHO * Sw * CLmax)), D2: at(2).D, D12: at(12).D, CL8, CL4, CL12 };
}
const build = (key, mod) => { const s = clone(CARDS[key].spec); if (mod) mod(s); return C.buildGen(s); };
// G2828: a device WEIGHS (GEN_STOL.cost, section 7) - its kilos size the structure and sag the wing, so a check of what
// a device does to the AIR or to the DRAWING against the plain wing builds it weightless (the price stays, it moves
// nothing): the shape and the lift are the device's, the mass is section 7's
const weightless = f => {
  const K = C.GEN_STOL.cost, save = clone(K);
  for (const k in K) { if ('kgM' in K[k]) K[k].kgM = 0; if ('kg' in K[k]) K[k].kg = 0; }
  try { return f(); } finally { for (const k in save) K[k] = save[k]; }
};
const buildA = (key, mod) => weightless(() => build(key, mod));
const W0 = s => s.wings[0];

// =========================================================================
if (!BENCH_ONLY) {
console.log('1. OFF IS THE BITS (' + Object.keys(CARDS).length + ' cards against ' + 'fixtures/stol_baseline.json.gz)');
{
  const bad = [];
  // HULL-B50 (the user, 8 Nov: "make this carbon worth it"; option d, no version bump): the carbon and glass frame rows
  // were recalibrated, so a card FRAMED in carbon or glass builds to its own recorded bits (FIX.b50, recorded on the
  // seaplanes merge); every other card is master's. Only a carbon / glass frame may hold a b50 row.
  const B50 = FIX.b50 || {}, matOf = s => s && (s.material || (s.fuselage && s.fuselage.material));
  const b50Bad = Object.keys(B50).filter(k => !CARDS[k] || ['carbon', 'glass'].indexOf(matOf(CARDS[k].spec)) < 0);
  for (const k of Object.keys(CARDS)) {
    const def = C.buildGen(clone(CARDS[k].spec));
    const d = fpDef(def), f = fpFly(def), w = fpDraw(def), R = B50[k] || CARDS[k];
    if (d !== R.def || f !== R.fly || w !== R.draw)
      bad.push(k + (d !== R.def ? ' def' : '') + (f !== R.fly ? ' fly' : '') + (w !== R.draw ? ' draw' : ''));
  }
  ok(!bad.length && !b50Bad.length, 'every card builds, flies 4 s and draws to the bit master ' + (FIX.master || '') + ' did' +
     (Object.keys(B50).length ? ' (the carbon / glass frames to HULL-B50\'s: ' + Object.keys(B50).join(' ') + ')' : '') +
     (bad.length ? ': ' + bad.join(', ') : '') + (b50Bad.length ? '; a b50 row on a card not framed in carbon or glass: ' + b50Bad.join(' ') : ''));
  const vm = require('vm');
  const m = { exports: {} };
  vm.runInNewContext(fs.readFileSync(path.join(T, '..', 'src', 'viewer', 'bench.js'), 'utf8'),
    { module: m, exports: m.exports, console, Math, JSON, parseFloat, isFinite, Number, String, Array, Object,
      Uint8ClampedArray, Infinity, setTimeout, clearTimeout, setInterval, clearInterval, performance: { now: () => 0 }, Date, Symbol,
      genStolCageOff: C.genStolCageOff,                // G2827: the core's global, as bench.js finds it in the page
      certMajorOf: C.certMajorOf, certStrip: C.certStrip });   // G3780: benchFingerprint is the cert rule's (66b) - without them it hashed null, every spec alike
  const BE = m.exports;
  // G2821: THE VALIDATED BUILDS (the load door's VALIDATED - Cub, Jodel, metal Cessna, Cessna floats, twin floats -
  // and the certified Rufus): LOADED HERE through the game's own load door
  // (tools/_load_build.js: this tree's editor chain, the join, the merge, the energy write-back; the
  // join now STATES the STOL record, null when off: A3) to the very spec master joined, then built, flown, drawn,
  // and benched - the design check's every row and the machine sheet the autopilot flies its Vref from - to master's
  // bits. Their whole circuits are tools/_stol_samebits.js's (a lap is minutes; the HANDOVER has the two runs).
  const BUILDS = FIX.builds || {};
  ok(Object.keys(BUILDS).join() === 'cub,jodel,metal,floats,twinFloats,rufus',
     'the fixture holds the six validated builds as the game ships them (' + Object.keys(BUILDS).join(' ') + ')');
  {
    const LB = require(path.join(T, '_load_build.js'));
    const BJ = require(path.join(T, '_bake_joined.js'));
    BJ.loadPanel();                                    // (the wing layer's PAGE.defaults, read below)
    for (const [k, B] of Object.entries(BUILDS)) {
      // the game's own load door, this tree's chain (the load door's VALIDATED table, its float patch included)
      const J = (B.load.validated ? LB.loadValidated(B.load.validated) : LB.loadBuild(B.load.file)).spec;
      const stated = !!J.wings && J.wings[0].stol === null;          // the first plane carries the rows
      for (const w of J.wings || []) if (w && w.stol === null) delete w.stol;
      for (const w of J.wings || []) if (w && w.tipShape === null) delete w.tipShape;   // (HULL-B26: the tip's own shape, stated null at the kind's own - A3, as stol)
      if (J.tail) for (const k of ['ctl', 'stabUp', 'stabDn', 'keel']) if (J.tail[k] === null) delete J.tail[k];   // (STABILATOR: the join states them null when off, as stol; FIN-KEEL's keel null too)
      // the cage carries the eight new rows AT THEIR DEFAULTS (the wing layer's PAGE.defaults) and nothing else moves;
      // the certificate's fingerprint (bench.js, against the page's cage defaults) drops them: no certificate withdrawn
      const rowsAt = STOL_ROW_DEFAULTS, J2 = clone(J);
      if (k === Object.keys(BUILDS)[0]) {
        const PD = (global.window && global.window.CAGE_PAGE && global.window.CAGE_PAGE.defaults) || {};
        ok(Object.keys(rowsAt).every(r => PD[r] === rowsAt[r]), 'the wing layer\'s PAGE.defaults are the STOL rows\' "off" (' + Object.keys(rowsAt).map(r => r + ' ' + PD[r]).join(', ') + ')');
      }
      const atDef = Object.keys(rowsAt).every(r => J2.cage && J2.cage[r] === rowsAt[r]);
      for (const r of Object.keys(rowsAt)) if (J2.cage) delete J2.cage[r];
      // SEAPLANES-LAND: the hull-types rows the load door writes at their "off" (the core's GEN_HULL_ROW_OFF, proved the
      // same table below: genStolCageOff drops every one of them) go as the STOL rows go
      if (k === Object.keys(BUILDS)[0])
        ok(Object.keys(C.genStolCageOff(Object.assign({}, HULL_ROW_OFF))).length === 0,
           'the hull-types rows\' "off" here is the core\'s (genStolCageOff drops all ' + Object.keys(HULL_ROW_OFF).length + ')');
      for (const r of Object.keys(HULL_ROW_OFF)) if (J2.cage && J2.cage[r] === HULL_ROW_OFF[r]) delete J2.cage[r];
      // REAL-FIGURES-3: the engine's tune and build dials (eng_bmepK, eng_massK) the load door writes at their neutral 1
      // (the core's GEN_CAGE_ROW_NEUTRAL, which genStolCageOff drops) go as the STOL and hull rows go
      const NEU = C.GEN_CAGE_ROW_NEUTRAL || {};
      if (k === Object.keys(BUILDS)[0])
        ok(Object.keys(NEU).length > 0 && Object.keys(C.genStolCageOff(Object.assign({}, NEU))).length === 0,
           'the neutral engine dials here are the core\'s (genStolCageOff drops all ' + Object.keys(NEU).length + ')');
      for (const r of Object.keys(NEU)) if (J2.cage && J2.cage[r] === NEU[r]) delete J2.cage[r];
      // HEAT-NET ADVISORY (the user 23 Dec: "advisory only for now"): the keys the join measures for the advisory air model
      // alone (ring, band, gill plate) go as the STOL rows go - through the core's own genHeatAdviceOff, the same function
      // the certificate store's key leaves them out with (so the key check below stays strict: it hashes the spec as joined)
      if (k === Object.keys(BUILDS)[0] && typeof C.genHeatAdviceOff === 'function') {
        // THE GATE'S OWN LIST (A0 23 Dec: the gate must not follow a core mistake): the keys it lets go, BY NAME - the ring,
        // the gap's band, the gill plate, on the cowl and on each unit. The core's list must be exactly these, and the core's
        // function must drop exactly these and nothing else, on a block that carries a real key beside each
        const HEAT_ADVICE_EXPECT = ['band', 'gillsPlate', 'ring'];
        const probe = { face: 0.02, exit: 0.01, gills: 0.006, scoop: 0.003, ring: 0.03, band: 0.01, gillsPlate: 0.06,
                        units: [{ face: 0.01, exit: 0.005, ring: 0.02, band: 0.004, gillsPlate: 0.03 }] };
        const dropsOnly = () => { const o = C.genHeatAdviceOff(probe), gone = b => Object.keys(b).filter(r => r !== 'units' && !(r in (b === probe ? o : o.units[0]))).sort().join();
          return C.GEN_HEAT_ADVICE_KEYS.slice().sort().join() === HEAT_ADVICE_EXPECT.join()
            && gone(probe) === HEAT_ADVICE_EXPECT.join() && gone(probe.units[0]) === HEAT_ADVICE_EXPECT.join(); };
        ok(dropsOnly(), 'the advisory air model\'s measured keys are the gate\'s own list (' + HEAT_ADVICE_EXPECT.join(', ') +
           '), on the cowl and on each unit; the core drops these and nothing else (the core: ' + C.GEN_HEAT_ADVICE_KEYS.join(', ') + ')');
        // NEGATIVE-VERIFIED: a real key slipped into the core's drop list (the face, a radiator-sized inlet) turns the row red -
        // and that same mistake would have let a real cooling change through the certificate key unseen
        C.GEN_HEAT_ADVICE_KEYS.push('face');
        const caught = !dropsOnly();
        const blind = JSON.stringify(C.genCertKeySpec({ cooling: probe })) === JSON.stringify(C.genCertKeySpec({ cooling: Object.assign({}, probe, { face: 0.05 }) }));
        C.GEN_HEAT_ADVICE_KEYS.pop();
        ok(caught && blind && dropsOnly(), 'NEG: the face added to the core\'s drop list turns the row above red (and would have hidden a real inlet change from the certificate key); restored');
        // the decisive network: once GEN_RULES.heatNet is on, the ring, band and gill plate ARE the certificate's - hashed
        const R = C.GEN_RULES, was = R.heatNet;
        R.heatNet = true;
        const onKeys = JSON.stringify(C.genCertKeySpec({ cooling: probe })) !== JSON.stringify(C.genCertKeySpec({ cooling: Object.assign({}, probe, { ring: 0.04 }) }));
        R.heatNet = was;
        const offKeys = JSON.stringify(C.genCertKeySpec({ cooling: probe })) === JSON.stringify(C.genCertKeySpec({ cooling: Object.assign({}, probe, { ring: 0.04 }) }));
        ok(onKeys && offKeys && R.heatNet === was, 'heatNet ON: a ring change moves the certificate key; advisory (off): it does not (restored to ' + was + ')');
        const cj = J.cooling || {}, off = C.genHeatAdviceOff(cj);
        ok(Object.keys(cj).filter(r => !(r in off)).every(r => HEAT_ADVICE_EXPECT.indexOf(r) >= 0),
           k + '\'s own cooling block as joined loses only those (' + Object.keys(cj).filter(r => !(r in off)).join(', ') + ')');
      }
      if (J2.cooling && typeof C.genHeatAdviceOff === 'function') J2.cooling = C.genHeatAdviceOff(J2.cooling);
      const sameSpec = atDef && JSON.stringify(J2) === JSON.stringify(B.spec);
      // G2827: EVERY key the game hashes a build by is master's - the certificate (against the page's defaults), the
      // parked fleet's bakes (no defaults: parked.js fleetSig), the certificate store's (genCertKey), the procurement's
      const fpSame = BE.benchFingerprint(J, rowsAt) === BE.benchFingerprint(B.spec, rowsAt)
        && BE.benchFingerprint(J, null) === BE.benchFingerprint(B.spec, null)
        && C.genCertKey(C.buildGen(clone(J))) === C.genCertKey(C.buildGen(clone(B.spec)))
        && C.procureFp(J) === C.procureFp(B.spec);
      const def = C.buildGen(clone(B.spec));
      const d = fpDef(def), f = fpFly(def), w = fpDraw(def), ck = FP.fpCheck(C, C.buildGen(clone(B.spec)));
      ok(sameSpec && stated && fpSame && d === B.def && f === B.fly && w === B.draw && ck.check === B.check,
         `${k} (${B.file}): joined here to master's spec${sameSpec ? '' : ' - DIFFERS'} + the STOL rows at their defaults (the join states stol: null${stated ? '' : ' - NOT'}; ` +
         `the bench / parked / certificate-store / procurement keys ${fpSame ? 'the same' : 'MOVED'}), ` +
         `def ${d === B.def ? '=' : 'DIFFERS'}, 4 s ${f === B.fly ? '=' : 'DIFFERS'}, drawing ${w === B.draw ? '=' : 'DIFFERS'}, ` +
         `design check + sheet ${ck.check === B.check ? '=' : 'DIFFERS'} (${ck.checkWords})`);
    }
  }
  // "nothing" is the absent key, in every spelling a save or the join can write
  const ref = CARDS.savannah;
  for (const [lbl, v] of [['null', null], ['{}', {}], ['every device 0', { slat: 'none', vg: 0, fences: 0, cuff: 0, droop: 0, grow: 0 }]]) {
    const def = build('savannah', s => { W0(s).stol = clone(v); });
    ok(fpDef(def) === ref.def && fpDraw(def) === ref.draw && !('stol' in def.spec.wings[0]),
       'a stol record of ' + lbl + ' is the absent key (strips, params, drawing; gone from the resolved spec)');
  }
  // the certificate's fingerprint (bench.js) and the procurement's: null hashes as absent
  const sp = clone(ref.spec), spN = clone(ref.spec); spN.wings[0].stol = null;
  const spOn = clone(ref.spec); spOn.wings[0].stol = { slat: 'slot', slatSpan: 1 };
  if (BE.benchFingerprint) {
    ok(BE.benchFingerprint(sp) === BE.benchFingerprint(spN), 'the certificate fingerprint: stol null === absent (no certificate withdrawn)');
    ok(BE.benchFingerprint(sp) !== BE.benchFingerprint(spOn), '...and a slat IS a different aeroplane');
  } else ok(false, 'bench.js exports benchFingerprint');
  ok(C.procureFp(sp) === C.procureFp(spN) && C.procureFp(sp) !== C.procureFp(spOn), 'the procurement fingerprint: the same rule');
  // through the garage's merge: a slat put on and taken back off is gone
  const on = C.genSpecMerge(clone(ref.spec), { wings: [{ stol: { slat: 'slot' } }] });
  const off = C.genSpecMerge(on, { wings: [{ stol: null }] });
  ok(on.wings[0].stol && off.wings[0].stol === null && fpDef(C.buildGen(off)) === ref.def,
     'the merge takes a device back off (the join states null, A3) and the aeroplane is the old one');
}

console.log('2. THE SPEC');
{
  const tips = Object.keys(C.GEN_TIPS);
  ok(tips.slice(0, 6).join() === 'square,clipped,rounded,elliptic,hoerner,winglet' && tips[6] === 'endplate' && tips[7] === 'drooped',
     'the tips are APPENDED (every saved wgTip index keeps its meaning): ' + tips.join(' '));
  ok(Object.keys(C.GEN_SLATS).join() === 'none,slot,auto', 'GEN_SLATS: none, slot, auto (the cage index)');
  const n = C.genStolOf({ slat: 'slot', slatSpan: 7, vg: 3, fences: 9, cuff: 1, cuffSpan: -1, droop: 3, grow: 1, junk: 4 });
  ok(n.slatSpan === 1 && n.vg === 1 && n.fences === 2 && n.cuffSpan === 0.2 && n.droop === C.GEN_STOL.droopMax && n.grow === 1 && !('junk' in n),
     'genStolOf clamps every field and drops what it does not know: ' + JSON.stringify(n));
  ok(C.genStolOf({ slat: 'bogus' }) === null && C.genStolOf(null) === null && C.genStolOf(5) === null, 'an unknown slat or a non-object is "off"');
  // the cage rows
  ok(C.genStolCage({ wgSpan: 10 }) === undefined, 'genStolCage: a P without the rows says nothing (undefined)');
  ok(C.genStolCage({ wgSlat: 0, wgVG: 0, wgFence: 0, wgCuff: 0, wgDroop: 0, wgFowlerGrow: 0 }) === null, '...the default rows say null (STATED, A3)');
  const c2 = C.genStolCage({ wgSlat: 2, wgSlatSpan: 0.6, wgVG: 1, wgFence: 1, wgCuff: 0, wgDroop: 1, wgFowlerGrow: 1 });
  ok(c2 && c2.slat === 'auto' && c2.slatSpan === 0.6 && c2.vg === 1 && c2.fences === 1 && !c2.cuff && c2.droop === 0.25 && c2.grow === 1,
     '...and a set of rows the record: ' + JSON.stringify(c2));
  // G2823: the droop row is an index (none / 10 / 20 deg of the plain flap's travel), as its drop-down and its tiles
  ok(C.GEN_STOL.droopSteps.join() === '0,0.25,0.5' && C.genStolCage({ wgDroop: 2 }).droop === 0.5 && C.genStolCage({ wgDroop: 0 }) === null
     && Math.abs(0.25 * C.genTravel('flap', 'plain') * 180 / Math.PI - 10) < 0.5,
     'the droop row: index 0 / 1 / 2 -> droop 0 / 0.25 / 0.50 of a plain flap\'s travel (' + (0.25 * C.genTravel('flap', 'plain') * 180 / Math.PI).toFixed(1) + ' / ' + (0.5 * C.genTravel('flap', 'plain') * 180 / Math.PI).toFixed(1) + ' deg)');
  // the join writes it (A3), from the same rows
  global.GEN_TIPS = C.GEN_TIPS; global.GEN_FLAPS = C.GEN_FLAPS; global.genStolCage = C.genStolCage;
  const J = require(path.join(T, '_cage_join.js'));
  const P0 = { wgSpan: 10, wgChord: 1.6, wgChordTip: 1.6, wgCamber: 2, wgThick: 12, wgTip: 2, wgFlapType: 0, wgPos: 0, wgPanels: 3, wgBrace: 0, wgAilSpan: 0.38, wgAilChord: 0.22 };
  const jA = J.cageJoinSpec(P0, {}, { TIP_KEYS: Object.keys(C.GEN_TIPS), FLAP_KEYS: Object.keys(C.GEN_FLAPS) });
  const jB = J.cageJoinSpec(Object.assign({}, P0, { wgSlat: 0, wgVG: 0 }), {}, { TIP_KEYS: Object.keys(C.GEN_TIPS), FLAP_KEYS: Object.keys(C.GEN_FLAPS) });
  const jC = J.cageJoinSpec(Object.assign({}, P0, { wgSlat: 1, wgVG: 1 }), {}, { TIP_KEYS: Object.keys(C.GEN_TIPS), FLAP_KEYS: Object.keys(C.GEN_FLAPS) });
  ok(!('stol' in jA.wings[0]) && jB.wings[0].stol === null && jC.wings[0].stol && jC.wings[0].stol.slat === 'slot',
     'the join: no rows -> no key; default rows -> null; a slat -> the record');
  // the machine shop's flag
  ok(C.genStolLocked('slat', undefined) === null && C.genStolLocked('slat', ['stol-kit']) === null
     && C.genStolLocked('slat', []) === 'stol-kit' && C.genStolLocked('drooped', []) === null,
     'genStolLocked: nothing locked without a shop; the pack named when it is missing; ungated options never lock');
  // the design rows grey a locked tile (and the tile never writes)
  global.window = global.window || {};
  const D = require(path.join(T, '_cage_design.js'));
  const rowOpts = key => { const r = D.DESIGN_ROWS.find(x => x.key === key); return r ? (typeof r.options === 'function' ? r.options() : r.options) : null; };
  global.MACHINE_SHOP_OWNS = []; global.window.MACHINE_SHOP_OWNS = [];
  global.genStolLocked = C.genStolLocked; global.GEN_SLATS = C.GEN_SLATS;
  const locked = rowOpts('wgSlat');
  global.MACHINE_SHOP_OWNS = ['stol-kit']; global.window.MACHINE_SHOP_OWNS = ['stol-kit'];
  const owned = rowOpts('wgSlat');
  delete global.MACHINE_SHOP_OWNS; delete global.window.MACHINE_SHOP_OWNS;
  const free = rowOpts('wgSlat');
  ok(locked && locked.length === 3 && !locked[0].inactive && locked[1].inactive && locked[2].inactive
     && owned.every(o => !o.inactive) && free.every(o => !o.inactive),
     'the Leading-edge tiles: greyed without the pack, live with it, live with no shop at all');
  for (const k of ['wgSlat', 'wgVG', 'wgFence', 'wgCuff', 'wgDroop', 'wgFowlerGrow'])
    ok((rowOpts(k) || []).every(o => o.icon && o.icon.paths && o.icon.paths.length), 'design row ' + k + ': every tile has its drawing');
  // G2823 (G2760's rule, one control per choice): each STOL tile row is its cage row's TWIN - it stands in the row's
  // slot on the wing panel and every value of the row is a tile's
  for (const k of ['wgSlat', 'wgVG', 'wgFence', 'wgCuff', 'wgDroop', 'wgFowlerGrow']) {
    const r = D.DESIGN_ROWS.find(x => x.key === k), os = rowOpts(k) || [];
    const vals = os.map(o => o.writes && o.writes.cage && o.writes.cage[k]);
    const n = { wgSlat: 3, wgVG: 2, wgFence: 3, wgCuff: 2, wgDroop: 3, wgFowlerGrow: 2 }[k];
    ok(r && Array.isArray(r.twin) && r.twin[0] === k && vals.join() === Array.from({ length: n }, (_, i) => i).join()
       && os.every(o => Object.keys(o.writes.cage).length === 1),
       `the ${k} tiles are the row's twin and write it alone, every value (${vals.join(' ')})`);
  }
  // HULL-B54 appends the upturned tip (index 8), hidden while the lab switch is off (SEA-OFF)
  const tipLab = () => { const w = typeof window !== 'undefined' ? window : null, was = w && w.CAGE_RETRACT_LAB;
    if (w) w.CAGE_RETRACT_LAB = () => false; try { const o = rowOpts('wgTip')[8]; return !!(o && o.hide && o.hide()); } finally { if (w) w.CAGE_RETRACT_LAB = was; } };
  ok(rowOpts('wgTip').length === 9 && rowOpts('wgTip')[6].label === 'Endplate' && rowOpts('wgTip')[7].label === 'Drooped' && tipLab(),
     'the Wing tips row offers Endplate and Drooped, in table order (and the lab upturned tip hidden with the switch off)');
}

console.log('3. THE PHYSICS (the Savannah-alike, as baked)');
{
  const base = tunnel(build('savannah'));
  PHY.base = base;
  const dev = (lbl, mod) => { const d = build('savannah', mod); return Object.assign(tunnel(d), { def: d }); };
  const slot = dev('slot', s => { W0(s).stol = { slat: 'slot' }; });
  const auto = dev('auto', s => { W0(s).stol = { slat: 'auto' }; });
  const vg = dev('vg', s => { W0(s).stol = { vg: 1 }; });
  const cuff = dev('cuff', s => { W0(s).stol = { cuff: 1 }; });
  const fen = dev('fences', s => { W0(s).stol = { fences: 2 }; });
  const ep = dev('endplate', s => { W0(s).tip = 'endplate'; });
  const sq = dev('square', s => { W0(s).tip = 'square'; });
  const r = (x, y) => x / y;
  const line = (lbl, t) => console.log('       ' + lbl.padEnd(10) + ' CLmax ' + t.CLmax.toFixed(2) + ' at ' + t.aSt.toFixed(2) + ' deg, Vs ' + (t.Vs * 3.6).toFixed(1) +
    ' km/h, D(2 deg) ' + t.D2.toFixed(1) + ' N, D(12 deg) ' + t.D12.toFixed(1) + ' N');
  for (const [l, t] of [['clean', base], ['slot', slot], ['auto slat', auto], ['VGs', vg], ['cuff', cuff], ['fences x2', fen], ['endplate', ep], ['(square)', sq]]) line(l, t);
  const deg = x => x * 180 / Math.PI;
  ok(r(slot.Vs, base.Vs) < 0.92 && r(slot.Vs, base.Vs) > 0.80, `the fixed slot: Vs x${r(slot.Vs, base.Vs).toFixed(3)} (in 0.80..0.92 - the 701 / Storch class)`);
  ok(Math.abs((slot.aSt - base.aSt) - deg(C.GEN_SLATS.slot.dAs)) < 2.5, `...its stall attitude moves by its dAs (${(slot.aSt - base.aSt).toFixed(2)} deg, ${deg(C.GEN_SLATS.slot.dAs).toFixed(1)} declared)`);
  ok(r(auto.Vs, base.Vs) < r(slot.Vs, base.Vs), 'the automatic slat out-lifts the fixed slot once it is out (Vs ' + r(auto.Vs, base.Vs).toFixed(3) + ')');
  ok(slot.D2 > base.D2 * 1.02, `the fixed slot pays its gap drag at cruise (D x${r(slot.D2, base.D2).toFixed(3)} at 2 deg)`);
  // (re-pinned 2026-11-22, PHYSICS-AUDIT step 2: the bound was 1 % of the clean Savannah's drag at 2 deg, 4.09 N of master's
  //  409.3 N; the seam itself costs 4.0-4.1 N on both trees. The clean aeroplane lost 10.6 N - its alloy tailplane no
  //  longer pays for four brace wires it does not carry (GATE WIRES) - so the same seam is x1.0102 of 398.7 N. The bound
  //  follows the base: 1.05 %, 4.19 N. The seam stays a tenth of the fixed slot's gap drag, which the line below holds.)
  ok(auto.D2 < slot.D2 && auto.D2 > base.D2 && auto.D2 < base.D2 * 1.0105, `the automatic slat pays only its seam at cruise (D x${r(auto.D2, base.D2).toFixed(4)})`);
  ok((auto.D2 - base.D2) < 0.12 * (slot.D2 - base.D2), `...a seam that is a tenth of the fixed slot's gap drag (${(auto.D2 - base.D2).toFixed(1)} N of ${(slot.D2 - base.D2).toFixed(1)} N)`);
  ok(r(vg.Vs, base.Vs) < 0.98 && r(vg.Vs, base.Vs) > 0.92, `VGs: Vs x${r(vg.Vs, base.Vs).toFixed(3)} (the kit sheets' 3-5 mph on a Cub: 0.92..0.98)`);
  ok(vg.D2 > base.D2 && vg.D2 < base.D2 * 1.02, `...for under 2 % of cruise drag (x${r(vg.D2, base.D2).toFixed(4)})`);
  ok(cuff.Vs <= base.Vs * 1.0001 && cuff.CL8 > base.CL8, `the cuff: no worse a stall (x${r(cuff.Vs, base.Vs).toFixed(3)}) and its nose camber lifts below it`);
  ok(fen.D2 > base.D2 && fen.def.params.gen.drag.stol > 0, `fences price their area (CdA ${(fen.def.params.gen.drag.stol || 0).toFixed(4)} m2)`);
  ok(ep.def.params.gen.drag.stol > 0 && ep.def.params.polarWing.eAR > sq.def.params.polarWing.eAR,
     `the endplate: span efficiency up (eAR ${ep.def.params.polarWing.eAR.toFixed(2)} vs square ${sq.def.params.polarWing.eAR.toFixed(2)}), its plates priced (CdA ${ep.def.params.gen.drag.stol.toFixed(4)} m2)`);
  ok(ep.D12 < sq.D12, `...and at climb alpha the endplate wing is the cheaper one (D(12) ${ep.D12.toFixed(1)} vs ${sq.D12.toFixed(1)} N)`);
  // the analytic CLmax (the AP's speed ladder) against the tunnel's
  for (const [l, t] of [['slot', slot], ['auto', auto], ['VGs', vg]]) {
    const gA = t.def.params.gen, kA = gA.Vs / Math.max(1e-6, gA.VsMeas), kB = PHY.base && build('savannah').params.gen;
    const k0 = kB.Vs / kB.VsMeas;
    ok(Math.abs(kA / k0 - 1) < 0.04, `${l}: the analytic stall moves with the measured one (analytic/measured ${kA.toFixed(3)} vs ${k0.toFixed(3)} clean)`);
  }
  // the auto slat is a FUNCTION of alpha: nothing below its opening band
  const sa = auto.def.strips.find(s => s.stol && s.stol.sa);
  ok(sa && !(sa.stol.dAs > 0), 'the automatic slat\'s strips carry its gain as `sa` (deploys), not as a fixed dAs');
  // drooped ailerons and Fowler growth: the flap lever only
  const fl = s => { s.controls.flap.type = 'fowler'; };
  const F0 = build('savannah', fl), Fd = buildA('savannah', s => { fl(s); W0(s).stol = { droop: 0.35 }; }), Fg = buildA('savannah', s => { fl(s); W0(s).stol = { grow: 1 }; });
  const t0c = tunnel(F0, 0), tdc = tunnel(Fd, 0), tgc = tunnel(Fg, 0);
  const t0f = tunnel(F0, 1), tdf = tunnel(Fd, 1), tgf = tunnel(Fg, 1);
  ok(Math.abs(tdc.CLmax - t0c.CLmax) < 1e-9 && Math.abs(tgc.CLmax - t0c.CLmax) < 1e-9 && tdc.D2 === t0c.D2,
     'droop and growth do nothing flaps-up (clean CLmax and drag the same bits)');
  ok(tdf.CLmax > t0f.CLmax + 0.04 && tdf.D2 > t0f.D2, `drooped ailerons: + ${(tdf.CLmax - t0f.CLmax).toFixed(3)} CLmax flaps-down, and their drag`);
  const sl0 = (t0f.CL12 - t0f.CL4) / 8, slg = (tgf.CL12 - tgf.CL4) / 8;
  ok(Math.abs(tgf.CLmax / t0f.CLmax - 1) < 0.08 && slg > sl0 * 1.02,
     `Fowler growth: the same CLmax to within 8 % (${tgf.CLmax.toFixed(2)} vs ${t0f.CLmax.toFixed(2)} - the stand-in dCl was fitted to it) on a steeper lift curve, the grown chord's (${slg.toFixed(4)} vs ${sl0.toFixed(4)} /deg)`);
  ok(Fg.params.flaps.dCl0 < F0.params.flaps.dCl0 && Fg.strips.some(s => s.fg > 0) && !F0.strips.some(s => 'fg' in s),
     'growth swaps the Fowler\'s stand-in camber for the slotted row\'s and grows the flapped strips only');
  // the solver's stall cap
  const allOn = build('savannah', s => { W0(s).stol = { slat: 'auto', vg: 1, cuff: 1, fences: 2 }; });
  const ta = tunnel(allOn);
  ok(ta.aSt - base.aSt <= deg(C.GEN_STOL.dAsMax) + 1.0, `everything at once is capped (the stall moves ${(ta.aSt - base.aSt).toFixed(2)} deg, cap ${deg(C.GEN_STOL.dAsMax).toFixed(1)})`);
}

console.log('3b. TODAY\'S PHYSICS (G2822): the stall angle as flown, the design check, the ladder, the damage layer');
{
  const deg = x => (x * 180 / Math.PI).toFixed(2);
  const clean = build('savannah'), slot = build('savannah', s => { W0(s).stol = { slat: 'slot' }; });
  // THE STALL ANGLE AS FLOWN (62_gen_aero genStallAngle): every solver of an attitude near the stall caps at 0.85 of it
  ok(C.genStallAngle(clean) === clean.params.polarWing.aStall, 'no STOL strip: the wing\'s stall angle is the section\'s own, the same bits');
  let A = 0, Ag = 0;
  for (const st of slot.strips) if (st.kind === 'wing') { A += st.area; if (st.stol) Ag += st.area * Math.min(st.stol.mx, st.stol.dAs + (st.stol.sa || 0)); }
  const gS = C.genStallAngle(slot) - slot.params.polarWing.aStall;
  ok(Math.abs(gS - Ag / A) < 1e-12 && gS > 0.08 && gS <= C.GEN_SLATS.slot.dAs,
     `the fixed slot's wing stalls ${deg(gS)} deg later, area-weighted (${deg(C.GEN_SLATS.slot.dAs)} on the slatted strips)`);
  // THE PUBLISHED RANGES (each device's sheet, see 60_gen_spec GEN_SLATS / GEN_STOL): the measured stall of the
  // Savannah-alike, the clean wing's CLmax gain and the stall-angle gain
  //   fixed slot / slat  NACA TR-428 (a fixed auxiliary aerofoil at its best station: +32 % CLmax on the Clark Y),
  //                      NACA TR-400 (Wenzinger & Shortal 1931, the slotted Clark Y: the stall carried well past the
  //                      plain wing's); a slot takes a typical section's stall from ~15 deg to 22-25 deg (as commonly
  //                      quoted) -> CLmax +25..+45 %, stall +6..+11 deg
  //   VGs                Flight International's PA-28 test of the Micro AeroDynamics kit: -3.5 kt flaps up, -4.4 kt
  //                      landing (5 mph); the kit's sheet "up to 5 mph" -> Vs x0.92..0.97
  const base = PHY.base || tunnel(clean), tS = tunnel(slot), tV = tunnel(build('savannah', s => { W0(s).stol = { vg: 1 }; }));
  const tA = tunnel(build('savannah', s => { W0(s).stol = { slat: 'auto' }; }));
  for (const [lbl, t, lo, hi, alo, ahi] of [['fixed slot', tS, 0.25, 0.45, 6, 11], ['automatic slat', tA, 0.25, 0.50, 6, 12], ['VGs', tV, 0.06, 0.18, 1, 4]]) {
    const dC = t.CLmax / base.CLmax - 1, dA = t.aSt - base.aSt;
    ok(dC >= lo && dC <= hi && dA >= alo && dA <= ahi,
       `${lbl}: CLmax ${dC >= 0 ? '+' : ''}${Math.round(100 * dC)} % (published ${Math.round(100 * lo)}..${Math.round(100 * hi)}), the stall ${dA.toFixed(1)} deg later (${alo}..${ahi}), Vs x${(t.Vs / base.Vs).toFixed(3)}`);
  }
  // THE DESIGN CHECK flies the wing it has: the flare row sweeps to the slatted wing's own stall, so a slat the
  // elevator cannot reach reads as one (the clean sweep stopped at the clean wing's stall and passed it)
  const shC = C.genShakedown(clean, { corners: true }), shS = C.genShakedown(slot, { corners: true });
  const rowOf = (sh, id) => (sh.design && sh.design.rows || []).find(r => r.id === id) || {};
  const fC = rowOf(shC, 'ctl.flare'), fS = rowOf(shS, 'ctl.flare');
  ok(fC.value != null && fS.value != null && fS.value >= fC.value,
     `ctl.flare: the slatted wing's stall is further from the stop (${fS.value} x Vs ${fS.level}, clean ${fC.value} ${fC.level})`);
  ok(!rowOf(shS, 'ctl.droop').id && !rowOf(shC, 'ctl.droop').id, 'no drooped aileron, no ctl.droop row');
  // DROOPING AILERONS KEEP THEIR ROLL: at 1.3 Vs0, full flap, the drooped pair against the same wing undrooped, each
  // at its own attitude. They lose SOME (the down-going aileron flies nearer its stall - the owners' reports), more
  // the further they droop, and keep the bulk of it (above the row's warn floor, 60 %)
  const fl = s => { s.controls.flap.type = 'slotted'; };
  const kept = [0.25, 0.50].map(dr => {
    const d = build('savannah', s => { fl(s); W0(s).stol = { droop: dr }; });
    const r = rowOf(C.genShakedown(d, { corners: true }), 'ctl.droop');
    console.log(`       drooped ${(dr * C.genTravel('flap', 'plain') * 180 / Math.PI).toFixed(0)} deg: ${r.value} x the undrooped roll, ${r.level} - ${r.why}`);
    return r.value;
  });
  ok(kept.every(v => v >= 0.60 && v <= 1.0) && kept[1] < kept[0],
     `drooping ailerons keep ${Math.round(100 * kept[0])} % / ${Math.round(100 * kept[1])} % of their roll at 10 / 20 deg (>= 60 %, less the further they droop)`);
  // THE AUTOPILOT'S LADDER (44_machine_sheet: Vref = 1.30 Vs0, MEASURED): a STOL approach is a slower approach, and
  // the touchdown attitude it is trimmed for is the slatted wing's (never capped at the clean wing's 0.85 aStall)
  const sC = C.machineSheet(clean, { shakedown: shC }), sS = C.machineSheet(slot, { shakedown: shS });
  ok(sS.Vref < sC.Vref && Math.abs(sS.Vref / sS.Vs0 - 1.30) < 1e-9 && sS.src.Vs0 === 'measured',
     `Vref ${(sS.Vref * 3.6).toFixed(1)} km/h on the slot (clean ${(sC.Vref * 3.6).toFixed(1)}), 1.30 x the measured Vs0`);
  ok(slot.params.gen.alphaTD < 0.85 * C.genStallAngle(slot) + 1e-9 && slot.params.gen.alphaTD > 0,
     `the touchdown attitude ${deg(slot.params.gen.alphaTD)} deg is solved under the slatted wing's own cap (${deg(0.85 * C.genStallAngle(slot))})`);
  // THE DAMAGE LAYER (ON by default): the devices are the wing's - their forces on its strips, their drawing on its
  // nodes - so a wing that parts takes them with it. The fences' and the endplate's drag rides the strips now (G2820
  // hung it on the fuselage's axial CdA, which a wingless wreck kept): the body's term is the clean one to the bit.
  const kit = build('savannah', s => { W0(s).stol = { slat: 'slot', vg: 1, fences: 2 }; W0(s).tip = 'endplate'; });
  const ep = build('savannah', s => { W0(s).tip = 'endplate'; });
  // the strips' share: the same kit without the fences and the plates, strip by strip (the same strips, the same areas)
  const kitNo = build('savannah', s => { W0(s).stol = { slat: 'slot', vg: 1 }; });
  let xs = 0, same = kitNo.strips.length === kit.strips.length;
  kit.strips.forEach((st, i) => { const o = kitNo.strips[i]; if (!o || o.area !== st.area) same = false;
    else xs += ((st.stol ? st.stol.cd : 0) - (o.stol ? o.stol.cd : 0)) * st.area; });
  // (ENGINE-COOLING, 12 Nov: the body row's cooling term is the engine's air at the aeroplane's own clean climb, so the
  // kit's mass and the endplate's span nudge it - the body's axial CdA is the clean one NET of that term, to 1e-12)
  const axNet = d => d.axial - (d.coolBy === 'momentum' ? d.cool : 0);
  ok(C.genDamageOn(kit) && Math.abs(axNet(kit.params.gen.drag) - axNet(clean.params.gen.drag)) < 1e-12 && kit.params.gen.drag.stol > 0
     && same && Math.abs(xs - kit.params.gen.drag.stol) < 1e-9,
     `damage ON; the body's axial CdA is the clean one net of its cooling term (${clean.params.gen.drag.axial.toFixed(4)} m2) and the fences + endplates' ${kit.params.gen.drag.stol.toFixed(4)} m2 ride the strips (${xs.toFixed(4)})`);
  ok(ep.strips.filter(st => st.stol).length === 2 && ep.strips.filter(st => st.stol).every(st => st.stol.dAs === 0 && st.stol.cd > 0),
     'an endplate alone: its plate\'s drag on each tip strip, no stall-angle term');
  {
    const sim = C.makeSim(kit, null); sim.reset(0);
    const R = new Set();
    for (const st of kit.strips) if (st.kind === 'wing' && st.side === 1 && st.t !== 0.5) for (const [i] of st.w) R.add(i);
    let nb = 0;
    sim.beams.forEach((b, bi) => { if (R.has(b.a) !== R.has(b.b)) { sim.damageBreak(bi, 'gate'); nb++; } });
    sim.step(1 / 60);
    const par = Array.from({ length: sim.n }, (_, i) => i);
    const f = i => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; };
    sim.beams.forEach(b => { if (!b.broken) { const x = f(b.a), y = f(b.b); if (x !== y) par[x] = y; } });
    for (const c of sim.clusterCuts().clusters) if (!c.off) { const r = f(c.nodes[0]); for (const i of c.nodes) { const x = f(i); if (x !== r) par[x] = r; } }
    const core = f(kit.refs.engine[0]), ss = kit.strips.filter(st => st.stol);
    const gone = ss.filter(st => st.side === 1).every(st => st.w.every(([i]) => f(i) !== core));
    const kept = ss.filter(st => st.side === -1).every(st => st.w.every(([i]) => f(i) === core));
    ok(nb > 0 && sim.damage().breaks >= nb && gone && kept,
       `the right wing let go (${nb} members, ${sim.damage().groups.length} break groups): every right STOL strip parts with it, every left one stays on the core`);
    // the drawing: every vertex the devices add to the skin is bound to wing nodes of one side only
    const g = C.genWing(kit).groups.skin, g0 = C.genWing(clean).groups.skin;
    const key = i => [g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]].map(x => x.toFixed(5)).join(',');
    const have = new Set(); for (let i = 0; i < g0.nv; i++) have.add([g0.pos[i * 3], g0.pos[i * 3 + 1], g0.pos[i * 3 + 2]].map(x => x.toFixed(5)).join(','));
    const wingN = new Set(); for (const st of kit.strips) if (st.kind === 'wing') for (const [i] of st.w) wingN.add(i);
    const NI = g.wi.length / g.nv;
    let added = 0, bad = 0;
    for (let v = 0; v < g.nv; v++) {
      if (have.has(key(v))) continue;
      added++;
      let sgn = 0;
      for (let q = 0; q < NI; q++) {
        if (!(g.ww[v * NI + q] > 0)) continue;
        const nd = g.wi[v * NI + q], z = kit.nodes[nd].p[2], s = z > 1e-6 ? 1 : z < -1e-6 ? -1 : 0;
        if (!wingN.has(nd) || (sgn && s && s !== sgn)) { bad++; break; }
        if (s) sgn = s;
      }
    }
    ok(added > 100 && !bad, `the devices' drawing (${added} vertices) hangs on wing nodes, one side each (${bad} astray): it comes off with its wing`);
  }
  // FOWLER AREA GROWTH IN THE POLAR: flaps down, the lift curve on the REFERENCE area (the NACA convention - TN-459
  // quotes its Fowler wing's CLmax 3.17 on the original area) steepens by the chord the flap adds, c'/c, over the
  // flapped span (thin-aerofoil theory on the extended chord; the Raymer-type table: a Fowler's dClmax 1.3 c'/c)
  {
    const fo = s => { s.controls.flap.type = 'fowler'; };
    const F0 = build('savannah', fo), Fg = build('savannah', s => { fo(s); W0(s).stol = { grow: 1 }; });
    const t0 = tunnel(F0, 1), tg = tunnel(Fg, 1);
    let Aw = 0, Ag2 = 0;
    for (const st of Fg.strips) if (st.kind === 'wing') { Aw += st.area; if (st.fg) Ag2 += st.area * st.fg; }
    const want = 1 + Ag2 / Aw;                                 // the area-weighted c'/c at full run-out
    const got = ((tg.CL8 - tg.CL4) / 4) / ((t0.CL8 - t0.CL4) / 4);
    ok(Math.abs(got / want - 1) < 0.10,
       `Fowler growth: the flapped lift slope x${got.toFixed(3)} on the reference area, the grown area's c'/c x${want.toFixed(3)} (within 10 %)`);
  }
}

console.log('4. THE DRAWING');
{
  const geo = def => {
    const w = C.genWing(def), g = w.groups.skin, P = [];
    for (let i = 0; i < g.nv; i++) P.push([g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]]);
    return { w, P, nv: g.nv };
  };
  const b = geo(build('savannah'));
  // what a device ADDED to the skin: the vertices the plain wing does not
  // have (the devices are emitted side by side with each wing's own loft)
  const keyOf = p => p.map(x => x.toFixed(5)).join(',');
  const baseKeys = new Set(b.P.map(keyOf));
  const added = G => G.P.filter(p => !baseKeys.has(keyOf(p)));
  const xMin = Math.min(...b.P.map(p => p[0])), xMax = Math.max(...b.P.map(p => p[0]));
  const zMax = Math.max(...b.P.map(p => Math.abs(p[2]))), yMax = Math.max(...b.P.map(p => p[1])), yMin = Math.min(...b.P.map(p => p[1]));
  // the model frame's fore/aft sign, read off the drawing (the nose is the end the LE sits nearer)
  const sl = geo(buildA('savannah', s => { W0(s).stol = { slat: 'slot', slatSpan: 0.5 }; }));
  const ext = added(sl);
  const fore = ext.length ? (Math.abs(Math.min(...ext.map(p => p[0])) - xMin) < Math.abs(Math.max(...ext.map(p => p[0])) - xMax) ? -1 : 1) : 0;
  const leX = fore < 0 ? xMin : xMax;
  ok(ext.length > 0 && ext.some(p => fore < 0 ? p[0] < leX - 0.02 : p[0] > leX + 0.02),
     `the fixed slot stands proud of the leading edge (${ext.length} vertices)`);
  const semi = zMax, zIn = Math.min(...ext.map(p => Math.abs(p[2])));
  ok(Math.abs(zIn - 0.5 * semi) < 0.25, `...over its own span: inboard edge at ${zIn.toFixed(2)} m, half the ${semi.toFixed(2)} m semispan`);
  const v = geo(buildA('savannah', s => { W0(s).stol = { vg: 1 }; }));
  const vx = added(v);
  ok(vx.length > 60 && vx.length % 6 === 0, `the VG row: ${vx.length / 6} vanes, each a two-faced blade`);
  ok(Math.min(...vx.map(p => p[1])) > yMin + 0.5 * (yMax - yMin) - 0.6, '...standing on the upper skin');
  const f2 = geo(buildA('savannah', s => { W0(s).stol = { fences: 2 }; }));
  const fz = [...new Set(added(f2).map(p => Math.round(Math.abs(p[2]) * 50) / 50))];
  const def2 = buildA('savannah', s => { W0(s).stol = { fences: 2 }; });
  const want = C.genStolFences(def2.spec.wings[0].stol, def2.spec.geom.semi, def2.parts.zRoot, (1 - def2.spec.controls.aileron.span) * def2.spec.geom.semi, def2.spec.controls.aileron.span);
  ok(want.length === 2 && want.every(z => fz.some(q => Math.abs(q - z) < 0.03)), `two fences a side, drawn at the strips' stations (${want.map(z => z.toFixed(2)).join(', ')} m)`);
  // FENCE GEOMETRY (the user, 24 Dec: "too thin ... clipping/shading issues ... Ensure they get proper geometry"): each fence
  // a CLOSED plate - two faces of 2 + 2 x 13 vertices each (the wrap ahead of the nose, the hug under it, the foot, the top)
  // a thickness apart (0.35 % of the chord, 5 to 10 mm: each face vertex and its twin on the other face), and a rim of 15
  // quads on vertices of their own (no normal smoothed across the plate's edge): 116 vertices a fence. And EVERY triangle
  // of a fence faces OUT of the plate (the first plate's wrap triangle folded back over the face, wound the other way: the
  // band down the Cessna STOL's fence in the stills)
  {
    const ad = added(f2), per = 2 * 28 + 4 * 15;
    const groups = want.flatMap(z => [1, -1].map(sg => ad.filter(p => Math.sign(p[2]) === sg && Math.abs(Math.abs(p[2]) - z) < 0.04)));
    const th = groups.map(g => g.length === per ? Math.min(...g.slice(0, 28).map((p, k) => Math.hypot(...p.map((x, j) => x - g[k + 28][j])))) : 0);
    const thMax = groups.map(g => g.length === per ? Math.max(...g.slice(0, 28).map((p, k) => Math.hypot(...p.map((x, j) => x - g[k + 28][j])))) : 0);
    ok(groups.length === 4 && groups.every(g => g.length === per) && th.every((t, i) => t >= 0.005 - 1e-5 && thMax[i] <= 0.010 + 1e-5 && thMax[i] - t < 1e-5),
       `...each a closed plate: ${groups.map(g => g.length).join('/')} vertices (${per} a fence, a rim on its own), ${th.map(t => (t * 1000).toFixed(1)).join('/')} mm thick`);
    // the facing: each fence's triangles (all three corners its own) - a face triangle's normal leaves the midplane, a rim
    // triangle's leaves the outline (a step along it from the triangle's middle lands outside the plate's outline, in the
    // plate's plane: the outline is face A's ring - the top aft to front, the wrap, the hug, the foot)
    const g = f2.w.groups.skin, FR = (f2.w.stol && f2.w.stol.fence) || [], Pv = i => [g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]];
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = a => { const L = Math.hypot(...a) || 1; return a.map(x => x / L); };
    let inward = 0, tris = 0, fences = 0;
    for (const [a0, b0] of FR) for (let f0 = a0; f0 + per <= b0; f0 += per) { fences++;
      const A = k => Pv(f0 + k), mid = [0, 1, 2].map(q => 0.5 * (A(0)[q] + A(28)[q]));       // (the wrap's two twins)
      const nP = unit(sub(A(28), A(0))), u = unit(sub(A(2 + 12), A(2))), v = cr(nP, u);        // (foot[0] -> foot[12])
      const ring = [...Array(13).keys()].map(i => A(15 + 12 - i)).concat([A(0), A(1)], [...Array(13).keys()].map(i => A(2 + i)))
        .map(p => [dot(sub(p, mid), u), dot(sub(p, mid), v)]);
      const inside = (x, y) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, yi] = ring[i], [xj, yj] = ring[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
      for (let t = 0; t < g.nt; t++) { const x = g.idx[t * 3], y = g.idx[t * 3 + 1], z = g.idx[t * 3 + 2];
        if (x < f0 || x >= f0 + per || y < f0 || y >= f0 + per || z < f0 || z >= f0 + per) continue;
        tris++; const n = unit(cr(sub(Pv(y), Pv(x)), sub(Pv(z), Pv(x)))), m = [0, 1, 2].map(q => (Pv(x)[q] + Pv(y)[q] + Pv(z)[q]) / 3);
        const side = dot(sub(m, mid), nP);
        if (Math.abs(dot(n, nP)) > 0.9) { if (dot(n, nP) * side <= 0) inward++; }                // a face
        else { const p = sub(m, mid), st = 0.001; if (inside(dot(p, u) + st * dot(n, u), dot(p, v) + st * dot(n, v))) inward++; } } }
    ok(fences === 4 && tris === 4 * (2 * 26 + 2 * 15) && !inward, `...every triangle faces out of its plate: ${tris} triangles on ${fences} fences, ${inward} facing in`);
  }
  const e = geo(buildA('savannah', s => { W0(s).tip = 'endplate'; }));
  const ex = added(e);
  ok(ex.length && Math.min(...ex.map(p => Math.abs(p[2]))) > semi - 0.01, 'the endplate stands at the tip, outboard of the skin');
  const ey = ex.map(p => p[1]);
  ok(Math.max(...ey) - Math.min(...ey) > 0.6 * 1.45 * 0.5, `...a plate ${(Math.max(...ey) - Math.min(...ey)).toFixed(2)} m tall, above and below the chord`);
  const dr = geo(buildA('savannah', s => { W0(s).tip = 'drooped'; }));
  const rd = geo(buildA('savannah', s => { W0(s).tip = 'hoerner'; }));
  const tipY = G => { let best = null; for (const p of G.P) if (Math.abs(p[2]) > zMax - 0.06 && (best === null || p[1] < best)) best = p[1]; return best; };
  ok(dr.nv === rd.nv && tipY(dr) < tipY(rd) - 0.05, `the drooped tip bends down (${(tipY(rd) - tipY(dr)).toFixed(3)} m below the Hoerner tip at the very end)`);
  const da = build('savannah', s => { W0(s).stol = { droop: 0.35 }; s.controls.flap.type = 'slotted'; });
  const mv = C.genWing(da).moving.filter(m => /^ail/.test(m.group));
  ok(mv.length === 2 && mv.every(m => m.drive2 === 'flap' && m.k2 > 0.2 && m.k2 < 0.3) && mv[0].sgn2 === -mv[1].sgn2,
     `drooping ailerons ride the flap lever (drive2 flap, ${(mv[0].k2 * 57.3).toFixed(1)} deg at full flap, the flap's own sense each side)`);
}
}

// =========================================================================
// 5. THE BENCH: three STOL aeroplanes against their makers' figures.
// Built from the cards (the Savannah-alike as it is; the Cub-alike with the
// Super Cub's O-320 and slotted flaps; the Cub-alike with the Highlander's
// Rotax 912 and its big slotted flaps), loaded to the sheet's weight, with
// and without the devices that aeroplane is sold with. Vs is the MEASURED
// stall (the tunnel); the take-off roll is genTORunAt (the plaque's, the
// pilot's take-off notch); the landing roll is Vtd^2 / 2a with Vtd = 1.10 x
// the landing-configuration stall and a = 0.30 g of braking (an estimate of
// the bench's own, stated as such - the flown landing is perf_study's
// --fly). Sources: the makers' sheets as commonly published (+-10 %, and
// generous - see HANDOVER G2820).
const BENCH = {
  // `sheetHas`: the published figures are the aeroplane WITH its devices
  // (the Savannah's slats, the Highlander's VGs) or WITHOUT (the Super Cub's
  // POH predates every VG kit - the kit's own claim is `kitDVs`, km/h)
  savannah: { name: 'ICP Savannah S (Rotax 912, 100 hp)', card: 'savannah', mtow: 600, sheetHas: true,
              Vs1: 52, Vs0: 45, TO: 60, LDG: 70, devices: { slat: 'slot' },
              src: 'ICP data (perf_study REAL.savannah): Vs 52 km/h clean / 45 flaps, TO run 60 m, landing 70 m at 600 kg; the family flies a slatted wing (the classic) or a VG wing (the VG / S) - measured here with the fixed slot' },
  supercub: { name: 'Piper PA-18-150 Super Cub', card: 'cub', mtow: 794, engine: 'o320_mccauley', flap: 'slotted', sheetHas: false, kitDVs: [3, 8],
              Vs1: 76, Vs0: 69, TO: 61, LDG: 107, devices: { vg: 1 },
              src: 'POH PA-18-150: stall 47 mph flaps up / 43 mph flaps 50 deg at 1750 lb, ground roll 200 ft, landing roll 350 ft; the usual Micro VG kit' },
  highlander: { name: 'Just Aircraft Highlander (Rotax 912 ULS)', card: 'cub', mtow: 599, engine: 'rotax912_warp', flap: 'slotted', flapSpan: 0.58, sheetHas: true,
              Vs1: null, Vs0: 45, TO: 30, LDG: 46, devices: { vg: 1, droop: 0.35 },
              src: 'Just Aircraft: stall 28 mph (flaps; no clean figure published), take-off 100 ft, landing 150 ft at 1320 lb; VGs and drooping ailerons stand in for its STOL kit' },
};
function benchRow(B, withDev) {
  const s = clone(CARDS[B.card].spec);
  if (B.engine) for (const e of s.engines) e.type = B.engine;
  if (B.flap) { s.controls.flap.type = B.flap; if (B.flapSpan) s.controls.flap.span = B.flapSpan; }
  if (withDev) s.wings[0].stol = clone(B.devices);
  const def = C.buildGen(s);
  const sim = C.makeSim(def, null); sim.reset(0);
  const asBaked = sim.totalM;
  ballast(sim, Math.max(0, B.mtow - asBaked));
  const W = sim.totalM * 9.81, k = Math.sqrt(sim.totalM / asBaked);
  const c = tunnel(def, 0), f = def.params.flaps ? tunnel(def, 1) : c;
  const Vs1 = c.Vs * k, Vs0 = f.Vs * k;
  const to = C.genTORunAt(sim, def, W);
  const VsL = (def.params.flaps && def.params.flaps.ldg > 0) ? Vs0 : Vs1;
  const ldg = Math.pow(1.10 * VsL, 2) / (2 * 0.30 * 9.81);
  return { Vs1: Vs1 * 3.6, Vs0: Vs0 * 3.6, TO: to.sRoll, LDG: ldg, mass: sim.totalM, ldgFlaps: !!(def.params.flaps && def.params.flaps.ldg > 0) };
}
console.log('5. THE BENCH (the makers\' figures; Vs km/h, rolls m; measured / published (gap))');
const pct = (a, b) => (a >= b ? '+' : '') + Math.round(100 * (a / b - 1)) + ' %';
for (const [key, B] of Object.entries(BENCH)) {
  const a = benchRow(B, false), b = benchRow(B, true);
  console.log('   ' + B.name + ' at ' + Math.round(b.mass) + ' kg, devices ' + JSON.stringify(B.devices) + (b.ldgFlaps ? '' : ' (lands flapless - the trim solver\'s verdict)'));
  for (const [lbl, k] of [['Vs1 clean', 'Vs1'], ['Vs0 flaps', 'Vs0'], ['TO roll', 'TO'], ['LDG roll~', 'LDG']])
    console.log('     ' + lbl.padEnd(10) + ' without ' + a[k].toFixed(1).padStart(6) + ' (' + (B[k] ? pct(a[k], B[k]) : '-').padStart(6) + ')   with ' + b[k].toFixed(1).padStart(6) +
                ' (' + (B[k] ? pct(b[k], B[k]) : '-').padStart(6) + ')   sheet ' + (B[k] || '-'));
  console.log('     src: ' + B.src);
  if (BENCH_ONLY) continue;
  // what is gated: the devices never take the aeroplane AWAY from a sheet
  // that includes them (2 % of slack: a slot's drag is a real cost on a
  // roll the wing cannot shorten), never more than 15 % past it; the take-
  // off roll never grows by more than the device's drag; a kit's claimed
  // stall gain is met. The absolute gaps are the model's, and are printed.
  if (B.sheetHas) {
    for (const k of ['Vs1', 'Vs0', 'LDG'].filter(k => B[k])) {
      const gA = Math.abs(a[k] / B[k] - 1), gB = Math.abs(b[k] / B[k] - 1);
      ok(gB <= gA + 0.02 && b[k] / B[k] >= 0.85,
         `${key} ${k}: the devices move it toward the sheet (gap ${Math.round(100 * gA)} -> ${Math.round(100 * gB)} %) and not 15 % past it`);
    }
  } else {
    const d = a.Vs1 - b.Vs1;
    ok(d >= B.kitDVs[0] && d <= B.kitDVs[1], `${key}: the kit buys ${d.toFixed(1)} km/h of clean stall (its claim: ${B.kitDVs[0]}-${B.kitDVs[1]})`);
    ok(Math.abs(a.Vs1 / B.Vs1 - 1) < 0.10, `${key}: the stock aeroplane is the POH's (Vs1 ${pct(a.Vs1, B.Vs1)})`);
  }
  ok(b.TO <= a.TO * 1.03, `${key}: the take-off roll is not lengthened past the devices' drag (${a.TO} -> ${b.TO} m)`);
}

// =========================================================================
// 6. THE USER'S CUB WITH A STOL KIT (G2824, tools/fixtures/test_copies/stol_cub_kit.json): their Cub (builds/
// cub_2026-09-20_corrected.json) with a fixed slot, a VG row, the drooped bush tips and the ailerons drooped 10 deg,
// set in the editor's own rows. JOINED HERE (what the editor draws is what the join flies), benched and FLOWN - the
// pilot's whole circuit off HOME - against the stock aeroplane as master flew it (the fixture's builds.cub: its lap).
// The published STOL-kit figures it is read against (the makers' claims are generous - HANDOVER's perf-study rule):
//   VGs        Micro AeroDynamics: stall "up to 5 mph" lower; Flight International's PA-28 test -3.5 kt clean, -4.4 kt
//              landing (Vs -6..-8 %)
//   slots      NACA TR-428 (+32 % CLmax, a fixed auxiliary aerofoil at its best station), NACA TR-400 (the slotted
//              Clark Y: the stall carried well past the plain wing's) -> Vs -12..-17 % from the slot alone
//   kits       the Robertson / Sierra R/STOL: "15-25 mph slower approaches, up to 40 % less runway" (the maker's)
if (!BENCH_ONLY || process.argv.includes('--cub')) {
  console.log('6. THE USER\'S CUB WITH A STOL KIT (tools/fixtures/test_copies/stol_cub_kit.json, flown)');
  const BJ = require(path.join(T, '_bake_joined.js'));
  BJ.loadPanel();
  const KIT = JSON.parse(fs.readFileSync(path.join(T, 'fixtures', 'test_copies', 'stol_cub_kit.json'), 'utf8'));
  const r = BJ.bakeJoined(KIT.spec);                  // the drawing chain (its CAGE_JOIN, for the snapshot below)
  const J = require(path.join(T, '_load_build.js')).gameSpec(KIT);   // the spec the game flies (its load door)
  ok(JSON.stringify(J.wings[0].stol) === JSON.stringify(KIT.spec.wings[0].stol) && J.wings[0].tip === 'drooped',
     'the editor\'s rows (wgSlat 1, wgVG 1, wgTip 7, wgDroop 1) join to the kit: ' + JSON.stringify(J.wings[0].stol) + ', tip ' + J.wings[0].tip);
  // the game's flown model (CAGE_JOIN.snapshot, what app.js rolls out): the ailerons droop with the flap lever
  const snap = r.W.CAGE_JOIN.snapshot(J), sp = snap.parts.filter(p => /^(ail|flap)[RL]$/.test(p.surf));
  const tr = C.genTravel('flap', 'plain');
  ok(['R', 'L'].every(sd => { const a = sp.find(p => p.surf === 'ail' + sd), f = sp.find(p => p.surf === 'flap' + sd);
       return a && f && a.drive2 === 'flap' && a.sgn2 === f.sgn && Math.abs(a.k2 - 0.25 * tr) < 1e-9; }),
     `the game's snapshot: both ailerons ride the flap lever, ${(0.25 * tr * 180 / Math.PI).toFixed(1)} deg, each with its own side's flap sense`);
  const stockB = FIX.builds && FIX.builds.cub;
  if (!stockB) ok(false, 'the fixture holds the stock Cub (builds.cub)');
  else {
    // TANK-FIT (3 Nov): THE KIT IS COMPARED ON THE STOCK'S TANK. The kit's nose tank has no station of its own, so it
    // now takes the nose's auto shape (44 L, the user's ruling) while the stock Cub is master's pinned capture (its
    // 28 L): 15 kg apart, the kit read a faster Vref and a longer lift-off than the stock - the tank, not the kit.
    // The kit flies here with the stock's own energy and fuel, everything else its own: the kit's effect alone.
    if (stockB.spec && stockB.spec.energy) { J.energy = clone(stockB.spec.energy); if (stockB.spec.fuel) J.fuel = clone(stockB.spec.fuel); }
    const dS = C.buildGen(clone(stockB.spec)), dK = C.buildGen(clone(J));
    const gS = dS.params.gen, gK = dK.params.gen;
    const shS = C.genShakedown(dS, { corners: true }), shK = C.genShakedown(dK, { corners: true });
    const mS = C.machineSheet(dS, { shakedown: shS }), mK = C.machineSheet(dK, { shakedown: shK });
    const t0 = Date.now(), L = FP.fpLap(C, C.buildGen(clone(J))), LS = stockB.lap;
    const kmh = v => (v * 3.6).toFixed(1), p = (a, b) => (a >= b ? '+' : '') + Math.round(100 * (a / b - 1)) + ' %';
    console.log('     stock / kit             Vs1 km/h      Vs0 km/h      Vref km/h     TO (plaque) m   lift-off run m   landing roll m   lands');
    console.log('     stock (master\'s lap)   ' + kmh(gS.VsMeas).padStart(6) + '        ' + kmh(gS.VsFlap).padStart(6) + '        ' + kmh(mS.Vref).padStart(6) + '        ' +
                String(dS.params.ap.TORun).padStart(5) + '           ' + LS.liftRun.toFixed(1).padStart(6) + '           ' + (LS.ldgRun == null ? '-' : LS.ldgRun.toFixed(1)).padStart(6) + '           ' + (gS.landsFlapless ? 'flapless' : 'flaps'));
    console.log('     STOL kit (flown here)  ' + kmh(gK.VsMeas).padStart(6) + ' ' + p(gK.VsMeas, gS.VsMeas).padStart(6) + ' ' + kmh(gK.VsFlap).padStart(6) + ' ' + p(gK.VsFlap, gS.VsFlap).padStart(6) + ' ' +
                kmh(mK.Vref).padStart(6) + ' ' + p(mK.Vref, mS.Vref).padStart(6) + ' ' + String(dK.params.ap.TORun).padStart(5) + ' ' + p(dK.params.ap.TORun, dS.params.ap.TORun).padStart(6) + '    ' +
                (L.liftRun == null ? '-' : L.liftRun.toFixed(1)).padStart(6) + ' ' + (L.liftRun == null ? '' : p(L.liftRun, LS.liftRun)).padStart(6) + '    ' +
                (L.ldgRun == null ? '-' : L.ldgRun.toFixed(1)).padStart(6) + ' ' + (L.ldgRun == null ? '' : p(L.ldgRun, LS.ldgRun)).padStart(6) + '    ' + (gK.landsFlapless ? 'flapless' : 'flaps') +
                '   [' + L.outcome + ', ' + L.t.toFixed(0) + ' s, ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s wall]');
    const dc = (shK.design && shK.design.rows) || [];
    console.log('     the kit\'s design check: ' + dc.filter(x => /^ctl\.|^pitch\.sm/.test(x.id)).map(x => x.id + ' ' + x.value + (x.level === 'pass' ? '' : ' (' + x.level + ')')).join(', '));
    const dVs = 1 - gK.VsMeas / gS.VsMeas;
    ok(dVs >= 0.12 && dVs <= 0.25, `the kit's clean stall ${Math.round(100 * dVs)} % lower (the slot's -12..-17 % and the VGs' -6..-8 %, not simply added: 12..25 %)`);
    // THE AUTOPILOT FLIES WHAT THE ELEVATOR CAN HOLD (G2826): the slot takes the stall past the attitude this Cub's
    // elevator can reach in the flare (the design check's ctl.flare warns), so its ladder is off the held speed, the
    // flap stays down (never G970's flapless cure: that took the VG Cub's landing roll from 62 m to 160) and the
    // approach is no faster than the stock one
    const fl = dc.find(x => x.id === 'ctl.flare') || {};
    ok(gK.VsFlapAP > gK.VsFlap && mK.Vs0 === gK.VsFlapAP && fl.level && fl.level !== 'pass' && !gK.landsFlapless,
       `the elevator holds ${kmh(gK.VsHeld)} km/h at the touchdown (the slatted stall ${kmh(gK.VsFlap)}; ctl.flare ${fl.value} ${fl.level}): the ladder's Vs0 is the held ${kmh(gK.VsFlapAP)}, flaps down`);
    ok(mK.Vref <= mS.Vref * 1.02, `an approach no faster than the stock one: Vref ${kmh(mK.Vref)} km/h (stock ${kmh(mS.Vref)}; R/STOL claims 15-25 mph slower - on this Cub the elevator decides)`);
    const rd = dc.find(x => x.id === 'ctl.droop');
    ok(rd && rd.level === 'pass', `the kit's drooped ailerons keep their roll on the approach: ${rd ? rd.value + ' x, ' + rd.level : 'no row'}`);
    ok(L.outcome === 'completed', 'the pilot flies the kit\'s whole circuit: ' + L.outcome);
    ok(L.liftRun != null && L.liftRun < LS.liftRun, `a shorter lift-off run (${L.liftRun && L.liftRun.toFixed(1)} vs ${LS.liftRun.toFixed(1)} m)`);
    ok(L.ldgRun != null && L.ldgRun <= 1.25 * LS.ldgRun, `the landing roll held to the stock one's neighbourhood (${L.ldgRun} vs ${LS.ldgRun} m, <= +25 %: the touchdown is the elevator's, not the wing's)`);
  }
}

// =========================================================================
// 7. THE WEIGHTS AND PRICES (G2828, the user 23 Oct: "add weights and prices first"): every device bills its mass
// and its price (60_gen_spec GEN_STOL.cost) into the ledger's own 'stol' row, on the wing nodes it hangs on; a wing
// without one has no row (section 1 holds the bits). Each device's row against its catalogue line, and the whole
// kit against the real ones: a Zenith 701-style slat pair + VGs + droop + drooped tips is ~10-35 kg and a fraction
// of the airframe's price, not a second aeroplane.
if (!BENCH_ONLY) {
  console.log('7. THE WEIGHTS AND PRICES (GEN_STOL.cost, the ledger\'s \'stol\' row)');
  const K = C.GEN_STOL.cost;
  const row = mod => { const d = build('savannah', mod); return { d, L: d.parts.ledger, r: d.parts.ledger.stol || null }; };
  const B0 = row(null);
  ok(!B0.r, 'no device, no row: the plain Savannah-alike\'s ledger has no \'stol\'');
  const slot = row(s => { W0(s).stol = { slat: 'slot', slatSpan: 0.5 }; });
  const auto = row(s => { W0(s).stol = { slat: 'auto', slatSpan: 0.5 }; });
  ok(slot.r && Math.abs(slot.r.mass / slot.r.cost - K.slot.kgM / K.slot.perM) < 1e-9,
     `a fixed slot bills ${slot.r && slot.r.mass.toFixed(2)} kg and ${slot.r && Math.round(slot.r.cost)} at its catalogue line (${K.slot.kgM} kg / ${K.slot.perM} per metre)`);
  ok(slot.r && auto.r && Math.abs(auto.r.mass / slot.r.mass - K.auto.kgM / K.slot.kgM) < 1e-9 && Math.abs(auto.r.cost / slot.r.cost - K.auto.perM / K.slot.perM) < 1e-9,
     `the automatic slat over the same span weighs and costs its tracks: ${auto.r && auto.r.mass.toFixed(2)} kg, ${auto.r && Math.round(auto.r.cost)}`);
  const vg = row(s => { W0(s).stol = { vg: 1 }; });
  ok(vg.r && vg.r.cost === K.vg.kit && vg.r.mass > 0 && vg.r.mass < 2, `a VG row is grams and a kit price: ${vg.r && vg.r.mass.toFixed(2)} kg, ${vg.r && vg.r.cost}`);
  const f2 = row(s => { W0(s).stol = { fences: 2 }; });
  ok(f2.r && Math.abs(f2.r.mass - 4 * K.fence.kg) < 1e-9 && f2.r.cost === 4 * K.fence.each, `two fences a side: ${f2.r && f2.r.mass} kg, ${f2.r && f2.r.cost}`);
  const dr = row(s => { W0(s).stol = { droop: 0.1 }; });
  ok(dr.r && Math.abs(dr.r.mass - K.droop.kg) < 1e-9 && dr.r.cost === K.droop.kit, `the droop's mixer and rods: ${dr.r && dr.r.mass} kg, ${dr.r && dr.r.cost}`);
  const pl = row(s => { W0(s).tip = 'endplate'; }), td = row(s => { W0(s).tip = 'drooped'; });
  ok(pl.r && Math.abs(pl.r.mass - 2 * K.plate.kg) < 1e-9 && td.r && Math.abs(td.r.mass - 2 * K.tipD.kg) < 1e-9,
     `the two tips bill their own: endplates ${pl.r && pl.r.mass} kg, drooped tips ${td.r && td.r.mass} kg`);
  // where the mass sits: the leading-edge devices ahead of the trailing-edge ones (the ledger's own centroid, mx / mass)
  ok(slot.r && dr.r && slot.r.mx / slot.r.mass < dr.r.mx / dr.r.mass - 0.3,
     `the slat's mass on the front spar (x ${slot.r && (slot.r.mx / slot.r.mass).toFixed(2)} m), the droop's on the rear (x ${dr.r && (dr.r.mx / dr.r.mass).toFixed(2)} m)`);
  const full = row(s => { W0(s).stol = { slat: 'slot', slatSpan: 1, vg: 1, droop: 0.1 }; W0(s).tip = 'drooped'; });
  let cost0 = 0; for (const k in B0.L) cost0 += B0.L[k].cost;
  ok(full.r && full.r.mass >= 10 && full.r.mass <= 35 && full.r.cost < 0.3 * cost0,
     `a full kit (full-span slot, VGs, droop, drooped tips): ${full.r && full.r.mass.toFixed(1)} kg, ${full.r && Math.round(full.r.cost)} on a ${Math.round(cost0)} airframe`);
}

// =========================================================================
// 8. THE SHOWCASE STOL CUB (G2829, the user 26 Oct: "Build a STOL cub, and do to it the modifications you need to
// demonstrate real STOL capabilities. Give it a new paintjob too, and large wheels"): tools/fixtures/
// stol_cub_showcase.json - the user's Cub with the kit (full-span fixed slot, VGs, drooped tips, ailerons drooped
// 10 deg), a Rotax 915 iS (141 hp for the A-65's 65, 4 kg heavier: the CG stays) on a three-blade carbon prop, the standard
// 31-inch tundra tyres (s1R 0.39) on 3-inch extended gear,
// a 45 % elevator on a 20 % wider stab (the slatted wing's stall attitude is past what the stock elevator holds -
// section 6's ctl.flare - and a bigger tail is what the real STOL Cubs carry) and a new paint job. Every change is
// an editor row in spec.cage, JOINED here through the game's load door. Read on the design numbers (the circuits
// are in reports/evidence/STOL-WING-2/showcase_flown.log: lift-off 46.2 m against the stock 96.1).
// ITS BATTERY (ENGINE ROWS, 22 Dec 2026): the user's ENGINE MASS = DRY ruling took the starter and alternator out of the
// 915 iS row (82.2 -> 77.8 kg; the ledger already bills both under the basic fit), so 4.4 kg left the nose and the CG went
// 1.2 cm aft (x 0.728 -> 0.740): the full-flap approach trim passed its nose-down budget and the build was judged
// flapless (Vs0 42.5 -> 49.2 km/h). The cure is the builder's, a garage row: the heavy 35 Ah battery (12.5 kg) on the
// firewall where the 16 Ah sat (systems.elec.battery 'leadHeavy') - x 0.734, 500.6 kg against the old 500.0, flaps back
// (Vs0 42.5, Vref 55.2 as before). The battery cannot go further forward (battPlace st 0 is the firewall already); moving
// the engine 5 cm forward on its mount does it too (x 0.729) but redraws the nose.
if (!BENCH_ONLY) {
  console.log('8. THE SHOWCASE STOL CUB (builds/candidates/stol_cub_showcase.json)');
  const SHOW = JSON.parse(fs.readFileSync(path.join(T, '..', 'builds', 'candidates', 'stol_cub_showcase.json'), 'utf8'));
  const J = require(path.join(T, '_load_build.js')).gameSpec(SHOW);
  const stockB = FIX.builds && FIX.builds.cub;
  ok(J.engines[0].type === 'rotax915_carbon' && Math.abs(J.gear.wheelR - 0.39) < 0.02 && J.wings[0].tip === 'drooped' &&
     J.wings[0].stol && J.wings[0].stol.slat === 'slot' && J.wings[0].stol.vg && J.wings[0].stol.droop > 0,
     `the editor's rows join to the showcase: ${J.engines[0].type}, wheel radius ${J.gear.wheelR.toFixed(3)} m, ${JSON.stringify(J.wings[0].stol)}, tip ${J.wings[0].tip}`);
  if (!stockB) ok(false, 'the fixture holds the stock Cub (builds.cub)');
  else {
    // TANK-FIT (3 Nov): THE KIT IS COMPARED ON THE STOCK'S TANK. The kit's nose tank has no station of its own, so it
    // now takes the nose's auto shape (44 L, the user's ruling) while the stock Cub is master's pinned capture (its
    // 28 L): 15 kg apart, the kit read a faster Vref and a longer lift-off than the stock - the tank, not the kit.
    // The kit flies here with the stock's own energy and fuel, everything else its own: the kit's effect alone.
    const JOwn = clone(J);   // (the showcase as saved: its own 25 L tank, what the game flies)
    if (stockB.spec && stockB.spec.energy) { J.energy = clone(stockB.spec.energy); if (stockB.spec.fuel) J.fuel = clone(stockB.spec.fuel); }
    const dS = C.buildGen(clone(stockB.spec)), dK = C.buildGen(clone(J));
    const gS = dS.params.gen, gK = dK.params.gen;
    const mS = C.machineSheet(dS, { shakedown: C.genShakedown(dS, { corners: true }) });
    const shK = C.genShakedown(dK, { corners: true }), mK = C.machineSheet(dK, { shakedown: shK });
    const kmh = v => (v * 3.6).toFixed(1);
    ok(J.controls.elevator.chord > 1.3 * stockB.spec.controls.elevator.chord && J.tail.hSpan > 1.15 * stockB.spec.tail.hSpan,
       `the bigger tail: elevator chord ${J.controls.elevator.chord.toFixed(2)} (stock ${stockB.spec.controls.elevator.chord.toFixed(2)}), stab span ${J.tail.hSpan.toFixed(2)} m (stock ${stockB.spec.tail.hSpan.toFixed(2)})`);
    ok(dK.params.ap.TORun <= 0.5 * dS.params.ap.TORun, `the take-off run halved and more: plaque ${dK.params.ap.TORun} m (stock ${dS.params.ap.TORun})`);
    ok(gK.VsMeas <= 0.9 * gS.VsMeas, `the clean stall ${kmh(gK.VsMeas)} km/h (stock ${kmh(gS.VsMeas)})`);
    // genStolHeld writes no key when the elevator reaches the slatted wing's whole range, and a held speed when it
    // runs out first (section 6's kit: 48.6 for 41.8); the showcase's tail holds it to within 1 %
    // READ ON THE SHOWCASE'S OWN TANK (4 Nov): the rows around it compare the kit's effect on the stock's tank, but this one is
    // the saved aeroplane's own tail. The stock's 44 L nose tank (TANK-FIT), a heavier one further forward, is not what the
    // showcase carries: there the elevator runs out first, said below, not judged.
    const dO = C.buildGen(clone(JOwn)), gO = dO.params.gen, mO = C.machineSheet(dO, { shakedown: C.genShakedown(dO, { corners: true }) });
    const v0 = gO.VsFlapAP === undefined ? gO.VsFlap : gO.VsFlapAP;
    ok(!gO.landsFlapless && v0 <= gO.VsFlap * 1.01 && mO.Vs0 === v0,
       `the elevator holds the slatted stall in the flare on its own tank: the ladder's Vs0 ${kmh(v0)} km/h, the wing's ${kmh(gO.VsFlap)}, flaps down`);
    console.log(`       on the stock's tank (${JSON.stringify(J.fuel)}) the elevator holds ${kmh(gK.VsFlapAP === undefined ? gK.VsFlap : gK.VsFlapAP)} km/h, the wing's ${kmh(gK.VsFlap)}`);
    // G2811 + G2813 (rule b, the check updated for a meant change): THE STOCK NOW LANDS ON ITS NOTCH. Measured against a
    // flapless stock (74.8 km/h, 0.92 asked); the landing notch flies the stock Cub's approach at 67.2 km/h, the kit's 64.0:
    // still slower, by 0.952 - asked 0.96
    ok(mK.Vref <= 0.96 * mS.Vref, `a slower approach: Vref ${kmh(mK.Vref)} km/h (stock ${kmh(mS.Vref)})`);
    const L = dK.parts.ledger;
    ok(L.stol && L.stol.mass > 5, `the kit is billed: ${L.stol && L.stol.mass.toFixed(1)} kg, ${L.stol && Math.round(L.stol.cost)}`);
    const dc = (shK.design && shK.design.rows) || [];
    ok(shK.design && shK.design.verdict !== 'fail' && !dc.some(r => r.level === 'fail'),
       `the design check: ${shK.design && shK.design.verdict} (${dc.filter(r => r.level !== 'pass').map(r => r.id + ' ' + r.value).join(', ')})`);
  }
}

// =========================================================================
// 9. THE STOL LAW AT THE TOUCH (STOL-PILOT-3, A0 + PILOT's review of a8dbda45e, 28 Oct): the showcase flown by the autopilot's
// STOL law (43_pilot.js, STOL-PILOT) on three legs off HOME, side by side (tools/_stol_leg.js, ~2.5 min wall), each with its
// shakedown as the page hands it:
//   bush   the bush pilot (STOL-qualified), calm - the full-stall flare pinned: three-point, one touch, sink <= 1.6 m/s
//          (flareStolIth 1.5: 2 x under the 3.0 that bounced)
//   gust   the expert in 1,4 m/s, gust 0.6 (the planner reads ~1.1 m/s of spread: over stolGustMax 0.75) - NO full-stall
//          three-point in gusty air (the hold-off's integrator; a8dbda45e's full stall hopped 16 cm off a -8.6 deg wing
//          drop): one touch, |bank| < 5 deg at the touch, sink <= 1.6 m/s
//   xwind  the expert in a 2 m/s crosswind (0,2: across HOME's strip), calm otherwise - the same three
if (!BENCH_ONLY) {
  console.log('9. THE STOL LAW AT THE TOUCH (the showcase: bush calm, expert in gusts, expert across 2 m/s)');
  const os = require('os'), cp = require('child_process');
  const FXS = path.join(T, '..', 'builds', 'candidates', 'stol_cub_showcase.json'), RUN = path.join(T, '_stol_leg.js');
  const LEGS = { bush: ['--profile', 'bush'], gust: ['--wind', '1,4', '--gust', '0.6'], xwind: ['--wind', '0,2'] };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stol9_')), t0 = Date.now();
  // the three legs side by side, each into its .out, waited for: node is the launcher (A0 3 Nov: shell '/bin/bash' threw
  // ENOENT under the Windows node - the box has no /bin/bash, the section never ran there)
  const jobs = Object.keys(LEGS).map(k => ({ args: [RUN, FXS, ...LEGS[k]], out: path.join(dir, k + '.out') }));
  // GATES_JOBS=1 (a shared box, the riders' one-process rule): the three legs one after the other, the same files
  if (process.env.GATES_JOBS === '1') for (const j of jobs) { const fd = fs.openSync(j.out, 'w'); try { cp.execFileSync(process.execPath, j.args, { stdio: ['ignore', fd, fd] }); } catch (e) {} finally { fs.closeSync(fd); } }
  else cp.execFileSync(process.execPath, ['-e', "const cp = require('child_process'), fs = require('fs');" +
    'for (const j of ' + JSON.stringify(jobs) + ") { const fd = fs.openSync(j.out, 'w'); cp.spawn(process.execPath, j.args, { stdio: ['ignore', fd, fd] }).on('exit', () => fs.closeSync(fd)); }"],
    { stdio: 'inherit' });
  const R = {};
  for (const k of Object.keys(LEGS)) {
    const txt = fs.readFileSync(path.join(dir, k + '.out'), 'utf8').trim().split('\n');
    try { R[k] = JSON.parse(txt[txt.length - 1]); } catch (e) { R[k] = { err: txt.slice(-3).join(' | ') }; }
    console.log('     ' + k.padEnd(6) + ' ' + JSON.stringify(R[k]));
  }
  fs.rmSync(dir, { recursive: true, force: true });
  const flew = (r, k) => ok(r && r.outcome === 'completed' && !r.ga && r.appr && r.appr.stol && r.appr.technique === 'short',
    `${k}: the STOL law flew it and landed first time (${r && (r.err || r.outcome)})`);
  const B = R.bush, G = R.gust, X = R.xwind;
  if (flew(B, 'bush')) ok(B.landing.three === true && B.touches === 1 && B.td.sink <= 1.6,
    `bush (calm): three-point, one touch, ${B.td.sink} m/s at ${B.td.V} m/s (three ${B.landing.three}, ${B.touches} touch(es)); roll ${B.landing.run} m`);
  if (flew(G, 'gust')) {
    ok(G.appr.gust > 0.75, `gust: the day reads ${G.appr.gust} m/s of gust - over stolGustMax 0.75, the gusty branch armed`);
    ok(G.touches === 1 && Math.abs(G.td.bank) < 5 && G.td.sink <= 1.6,
       `gust: one touch (${G.touches}), bank ${G.td.bank} deg at the touch (< 5), ${G.td.sink} m/s (<= 1.6) at ${G.td.V} m/s; roll ${G.landing.run} m`);
  }
  if (flew(X, 'xwind')) ok(X.touches === 1 && Math.abs(X.td.bank) < 5 && X.td.sink <= 1.6,
    `xwind 2 m/s: one touch (${X.touches}), bank ${X.td.bank} deg at the touch (< 5), ${X.td.sink} m/s (<= 1.6) at ${X.td.V} m/s; roll ${X.landing.run} m`);
  console.log('     [section 9: ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s wall]');
}

// =========================================================================
if (SELF) {
  console.log('SELFTEST (each break must be caught)');
  const t = [];
  // a: a strip that carries a zero stol record is NOT the bits (section 1's instrument sees it)
  { const def = build('savannah'); def.strips.find(s => s.kind === 'wing').stol = { dAs: 0, dCl: 0, cd: 0, mx: 0.22 };
    t.push(['an empty stol key on one strip moves the def hash', fpDef(def) !== CARDS.savannah.def]); }
  // b: a tip inserted (not appended) would renumber the saved indices
  { const keys = ['square', 'endplate', 'clipped', 'rounded', 'elliptic', 'hoerner', 'winglet', 'drooped'];
    t.push(['an inserted tip is caught by the append rule', !(keys.slice(0, 6).join() === 'square,clipped,rounded,elliptic,hoerner,winglet')]); }
  // c: a slot with no stall gain would fail the Vs band
  { const save = C.GEN_SLATS.slot.dAs; C.GEN_SLATS.slot.dAs = 0;
    const tt = tunnel(build('savannah', s => { W0(s).stol = { slat: 'slot' }; }));
    C.GEN_SLATS.slot.dAs = save;
    const b0 = PHY.base || tunnel(build('savannah'));
    t.push(['a slot with no dAs fails the Vs band', !(tt.Vs / b0.Vs < 0.92)]); }
  // d: the fingerprint without the null strip would move
  // (the absent key made here: a post-STOL master's bake already carries stol: null, A0 3 Nov)
  { const sp = clone(CARDS.savannah.spec); delete sp.wings[0].stol; const spN = clone(sp); spN.wings[0].stol = null;
    t.push(['a null stol hashed raw differs from the absent key (what bench.js strips)', JSON.stringify(sp) !== JSON.stringify(spN)]); }
  for (const [lbl, caught] of t) ok(caught, 'selftest: ' + lbl);
}

if (fails) console.log('FAILED CHECKS: ' + failed.join(' | '));
console.log(`(${checks} checks)`);
console.log(fails ? 'GATE STOL: FAIL' : 'GATE STOL: PASS');
process.exitCode = fails ? 1 : 0;
