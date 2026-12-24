#!/usr/bin/env node
// engconfig_fixtures.js (ENGINE-CONFIGS-2, G3493, 2026-10-22) - THE THREE EXAMPLE LAYOUTS as saved builds, baked the
// way the garage makes them: the archetype card (tools/_cage_design.js ARCHETYPES - the user, 27 Oct: the layout
// starters are cards in the New aeroplane dialog, and the files are those cards), then the page's chain under node
// (tools/_bake_joined.js: the drawing layers, the join, the merge). Each card says why it is balanced as it is; each
// passes the bench's design check at its worst loading corner:
//   pushpull  the Push-pull starter: two IO-360s, the tail on twin booms outboard of the rear disc
//   trimotor  the Trimotor: nose + wing nacelles, three Rotax 912s, a mid strut-braced wing
//   four      the Four-engine starter: four Rotax 912s, inner and outer nacelles, a mid strut-braced wing
//   node tools/engconfig_fixtures.js            rebake and compare with the saved files (exit 1 on a difference)
//   node tools/engconfig_fixtures.js --write    rebake and write tools/fixtures/build_v10_engcfg_*_2026-10-22.json
//
// REBAKED 22 Dec 2026 (REDS, on master 8dec759d6, cloud JOB reds-eng-write-1; GATE ENGCONFIG 9 red since the files were
// the bake of 22 Oct). Every field that moved is named, each step against its own parent in the bakes reds-eng-bake-3..6b
// (the three cards baked at 240 commits, 27 Oct - 23 Nov, on claude/ci-results-reds-eng-bake-*):
//   cowl openings (apW/apH, scoop*, cooling.*): ENGINE-COOLING 3 2f2e79a63 + 42dab109a (12 Nov), ENGINE-COOLING 4 b87a6a3f7
//   the fin's taper (vTaper 0.477 -> 0.534, push-pull 0.496 -> 0.501, its tail rounding): JOIN 894e3dae3 (the user, 3 Nov)
//   the tanks (form box -> deck, dims, along, lv; fuel 45 -> 46 push-pull, -> 60 four): TANK-FIT 4 455f502fd (the user's
//     rulings, 3 Nov) and LINER-BACK 11c626544 (the user, 9 Nov: the liner is the skin's back face)
//   the trimotor's fuel 45 -> 56 -> 53 -> 50 -> 54: TANK-FIT 4, LINER-BACK, PETREL-FIXES 580253c4e (the seats 6.5 cm up, parts
//     out of a V hull, 22 Nov), then the L40K merge b9ce0e764's tools/_cage_crew.js (PETREL-FIXES + LS4-alike 3156646ef, crew
//     parts kept inside the skin; its one-file probe = 54)
//   the four's nacelles (fitNose 1 -> 2, lobeN 2 -> 0, cowl block, engines.y -0.078 m): HULL-B7..B8 1f2798bb3 (the user,
//     4 Nov: wing nacelles stay on the wing and wear the POD), with G3914 a0ecf6c62; master in L35c 7d6ad8b11
//   rows added since 22 Oct, each at its absent default: the pylons/fins/nacelle rows of L35c (G3913 e7f0f109a ...), STOL-WING-2
//     244a82365 (wg*), the elliptic plan 233cc76da (wgPlan*, w2Plan*, eng_exPair), the radiators bfda7ad54 (rad*), TUNDRA
//     51d46e603 (whSlick), FLOATS-CLASSIC 60abcca8c / 27167b8b8 (flt*, finVentralShape), FLOAT-KIT 663618c8c (fltKit*), TWIN4B
//     d5ad06580 (fltFrontRing), CONFIG-MATRIX 55b211d69 (finDorsalTube), GEN-BRAKES cd8343b92 (brkHold), PETREL-LS 28ff894f7
//     (rodSocket*, rodRootAft, bpPylon*), ARCHAEOPTERYX f8151b6de (aeroAftOver), ENGINE-COOLING cd8cfd601 (scoopRev, nacInlet),
//     PROPER-COWLS 21633574a (gills), PHYSICS-AUDIT 2 1e5bf6e74 (wireSection), TAILWHEELS 3cfc6d101 / 270db62e5 (iv*), the
//     null rows of the spec (tail.ctl, stabUp/Dn, bracing.section/jury)
//   the crew figure's rows dum* -> pil*, cabWho: DUMMY-RETIRE 5a7642c30 (25 Oct)
//   the outfit's drawn/ctl and the lamp census off the card: G2809 billed as drawn 4a5581e8d (25 Oct, re-landed a18ba17c2)
//   the last 1e-7 m of the tails and nacelles: the fin taper's and the nacelle step's own rounding
// No field moved without one of these. GATE ENGCONFIG's 3 quad flight rows are not the files' (claude/ready/reds-quad-2-1).
//
// REBAKED 24 Dec 2026 (* Livery, on brutus-1 d2f7ac3db, A0's re-bake word via A0 Assist): THE FOUR ONLY - the push-pull and
// the trimotor are not rewritten here (they differ from their files on master 9bc7a13a5 too). Found by livery-bisect-2 (caches
// off, forced checkouts; claude/ci-results-livery-bisect-2-four), each part against its own first red merge:
//   eng_coverStyle 4 (added): heads-1 (brutus-1 97d4274d0; Livery) - the Rotax 912 preset's own cylinder cover plate, written
//     into the card by applyEngPreset as WIDTH-1's cylK is; drawing only (no src/core file reads it; GATE ENGID 11c)
//   the nose tank (fuel.litres 60 -> 90; vessels[0] capacity 60 -> 90, along -0.2642 -> 0, lv 0.7283 -> 1, form deck -> box,
//     dims -> null, fit 'auto' gone): planes-genfuel-4 (brutus-1 b184d86b2; Planes, confirmed intended): the card's own tank
//     reaches the game. The four's fuel.litres (90 L) is lifted by the core (genEnergyLift) into ONE nose vessel at the core's
//     explicit station (along 0 = the firewall top, lv 1: GATE ENERGYBASE's billing point). The old 60 L deck auto-fit was the
//     energy layer's own default tank, which the physics never declared; the 3 Nov nose auto-shape applies only to a nose tank
//     with NO station of its own, and the lifted one has the core's, so it is drawn as a plain box
// No other field of the four moved.
// REBAKED 24 Dec 2026 (* Planes - seaplanes, WS-270 float kit, floatkit-props-3 on brutus-1 e3848d64a): THE FOUR ONLY, one
// leaf: cage.fltKitPrevDrop 0 added - the float kit's new undo memory (_cage_float.js PAGE.defaults: the keel height it gives
// back when the floats come off), written into every card at its default as fltKitPrevPitch already is. Leaf diff and the
// file from cloud JOB floatkit-r4 (claude/ci-results-floatkit-r4 8561be15b). The push-pull and the trimotor still differ as
// on brutus-1 (not rewritten here).
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname;
const BJ = require('./_bake_joined.js');
const LB = require('./_load_build.js');
const { D } = BJ.loadPanel();
const FIX = {
  pushpull: { card: 'pushPull', name: 'Push-pull (Skymaster layout)' },
  trimotor: { card: 'trimotor', name: 'Trimotor (three Rotax 912)' },
  four:     { card: 'fourEngine', name: 'Four (wing nacelles, four Rotax 912)' },
};
const ENGCFG_FILES = { pushpull: 'build_v10_engcfg_pushpull_2026-10-22.json', trimotor: 'build_v10_engcfg_trimotor_2026-10-22.json', four: 'build_v10_engcfg_four_2026-10-22.json' };   // (CANON-CLEAN: test copies, by name)
const fileOf = k => path.join(T, 'fixtures', 'test_copies', ENGCFG_FILES[k]);
function bake(k) {
  const F = FIX[k], a = D.ARCHETYPES.find(q => q.key === F.card);
  const r = BJ.bakeJoined(D.designBake(a.sel, a.over));
  // ...and then what the GAME holds once it has loaded that (tools/_load_build.js: the load door, the join, the
  // energy layer's tank write-back), until it no longer moves: the file is the game's own fixpoint, so opening it in
  // the garage changes nothing (GATE ENGCONFIG 9 checks it)
  let spec = r.spec, errors = r.errors.slice();
  for (let i = 0; i < 4; i++) {
    const g = LB.gameSpecFull({ spec });
    errors = errors.concat(g.errors || []);
    if (JSON.stringify(g.spec) === JSON.stringify(spec)) break;
    spec = g.spec;
  }
  return { what: 'flydiy-build', v: 10, name: F.name, errors, spec };
}
module.exports = { FIX, fileOf, bake };
if (require.main === module) {
  const write = process.argv.includes('--write');
  let bad = 0;
  for (const k of Object.keys(FIX)) {
    const b = bake(k), env = { what: b.what, v: b.v, name: b.name, spec: b.spec };
    const txt = JSON.stringify(env, null, 1) + '\n';
    if (b.errors.length) { bad++; console.log(`${k}: the join says ${b.errors.join('; ')}`); }
    if (write) { fs.writeFileSync(fileOf(k), txt); console.log(`${k}: wrote ${path.relative(path.join(T, '..'), fileOf(k))}`); }
    else {
      const same = fs.existsSync(fileOf(k)) && fs.readFileSync(fileOf(k), 'utf8') === txt;
      if (!same) bad++;
      console.log(`${k}: ${same ? 'the saved file is the bake' : 'DIFFERS from the saved file (run --write after a deliberate change)'}`);
    }
  }
  process.exitCode = bad ? 1 : 0;
}
