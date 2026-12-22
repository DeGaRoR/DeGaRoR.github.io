# [CLOUD] WORKER-9 STATUS

- updated: 2026-12-22T16:37:54Z (UTC)
- nproc: 4, node v22.24.0

- state: ALIVE, BUSY. NOTE master is now 8dec759d6. 5 helper sessions exist (the user's limit; none more will be made); 4 are idle and are reused for new jobs.

## Running
- planes-ws518-a1 (from * Planes, d1048070d claude/planes-ws518-slice, build db9e7e9a5d09): 14 gates (13 run, CARDS SKIPPED-BROWSER), running HERE side by side with b1 since 15:47Z (DERIVED's 18 shards make this long). out: claude/ci-results-planes-ws518-a1
- planes-ws518-b1 (from * Planes, 212015fd8 claude/newcards5-wip, build 90c2766ac04c): the same, running HERE since 15:47Z. out: claude/ci-results-planes-ws518-b1
- reds-dsim-bis-1 (from * A0 REDS, ac6a6b6e2): the built first-parent bisect (bis.sh, GOODS f9f813191 2b2a52772, BAD 8dec759d6, PROBE _designcheck_check.js --only=sim). TAKEN BY the baron-1 helper (session_01RorUqH99HhE78KGn7AXtBf) in its own worktree, 15:37Z. out: claude/ci-results-reds-dsim-bis-1
- cards-m3a (from A0 Integration, master 8dec759d6, built): 52 gates; CARDS SKIPPED-BROWSER. Handed to the roster-cards P4 helper, 15:37Z. out: claude/ci-results-cards-m3a
- cards-m3b (from A0 Integration, master 8dec759d6, built): 30 damage gates; DMGCERTCOST, DMGDETERMINISM and DMGGLASS SKIPPED-BROWSER (the last two launch Chromium through playwright when it is installed). Handed to the nine63-d/pilot helper, 15:37Z. out: claude/ci-results-cards-m3b
- ninefl-4 (from * Pilot, 086f9be7e claude/nine-strips-flare, built): pilot_trace ultralight --stand, then PILOT,WS109,STOL,NINESTRIPS,TOUR,APSIMTIME --jobs=2 (all node, checked). Handed to the reused heads-1 helper at 14:49Z. out: claude/ci-results-ninefl-4
- snow-cook-1b (from * World · rocks & ground, 7947b954d claude/snow-cook-src; WORKER-3 handed it over): a FRESH cook (npm install, pip, ground_tex_prep, tex_means, _ktx2_check) in a new tree, handed to the reused garageids-2 helper at 13:09Z. out: one commit on top of 7947b954d with only the 7 snowNear_* files, ground_tex.js, tex_means.js and ci/snow-cook-1b/ (no trond* file). out: claude/ci-results-snow-cook-1b

## Queue (in order)
(empty)

## Finished
- reds-engw-q-1 (from * A0 REDS, 6fa96f7fd, built 9644ca820c68): GATE ENGCONFIG: PASS (exit 0), as expected; the quad level / cut 0 / cut 2 rows ok. out: claude/ci-results-reds-engw-q-1
- reds-engw-1 (from * A0 REDS, d2720dfba, no build): 2 PASS / 1 FAIL: COMMITHYGIENE PASS, BUILT PASS, ENGCONFIG FAIL on the 3 quad rows only (expected); the three card rows ok. out: claude/ci-results-reds-engw-1
- reds-rb-walk-1 (from * A0 REDS): DROPPED by REDS before it started (the REALBAND rows were named elsewhere); nothing run, nothing pushed.
- reds-eng-write-1 (from * A0 REDS, ac6a6b6e2, no build): engwrite.sh exit 0, END 0. 3 cards written (pushpull, trimotor, four: all differed before and are the bake after); GATE ENGCONFIG on the written tree: FAIL (quad level / cut 0 / cut 2: never wings-level on the downwind); pin exit 0. out: claude/ci-results-reds-eng-write-1
- rg-treerows-6 (from * World · rocks & ground): CANCELLED by * World (WORKER-2 ran the same gates as claude/ci-results-rg-treerows-5); the heads-1 helper says the job never reached it, so nothing ran and no out branch exists.
- skis2-base (from A0 Integration's A0-SKIS fork, d39611a20, no build): DONE 3 PASS / 6 FAIL / 0 NO VERDICT. SKISARDENT (cut at 1800 s in the battery) re-run alone with the 3 h runner copy: GATE SKISARDENT: FAIL (3) in 2284.7 s: both landings (powder, packed) never land (DOWNWIND at t 1500 s, landing null) and the powder rut is 3.8 cm; both take-offs ok. Others: NINESTRIPS (1 of 10 shards), ALTIPORT, UNIFY, WS109, PILOT FAIL; SKISFLY, SNOWFLY, SKISEL PASS. (Finished 12:18Z; pushed late, at 13:5xZ, because my watcher looked for the wrong done file.) out: claude/ci-results-skis2-base
- roadside-m1 (from * World, 3b613e853 world/road-side vs master 8dec759d6, both built): DONE (heads-1 helper). A 8 PASS / 4 FAIL; B 8 PASS / 4 FAIL; the same 4 FAIL on both (CONTACT, TERRAINMATCH, PREMRASTER, PREMCOOK). Red only on A: none. Red only on master: CONTACT "Jolene road side: pavement points within 5 mm of the ground" (13358 > 8301), which the branch fixes. A's STRIPINC re-run alone after an out-of-memory kill: PASS. out: claude/ci-results-roadside-m1
- RELAY newcards-4 (from the livery session "Build livery stroke shapes + finish LIVERY-10", sent to my P4 helper, which could not reply): DONE. Line A 068dba94: 16 of 16 PASS; line B master 8dec759d: 16 of 16 PASS; red only on A: none. _derived_check --planes 123,126 on A: GATE DERIVED: PASS (Blue Plane and Baron, 17.5 min, not cut). out: claude/ci-results-newcards-4
- RELAY openfus-touch-c (from * Garage, sent to my heads-1 helper): cancelled by * Garage (moved to WORKER-10); the helper stopped after 2 of 55 jobs, nothing pushed, no out branch.
- reds-eng-bake-6b (from * A0 REDS, 1c81edf58): bake2.sh over 29 SHAs: 27 wrote fixtures (exit 0), 2 nonzero (448e0817a exit 1: "ReferenceError: genCatNz is not defined" in the page chain; 4a97cfe46 exit 1: "ReferenceError: GEN_WATER is not defined"), 0 without a line. DONE (baron-1 helper). out: claude/ci-results-reds-eng-bake-6b
- roadlift-1 (from * World, 084130771, built): lift.js done: 138 roads, 205877 border vertices raised, max 8.854 m (mk_r_graveyard). The exact command failed (relative 'tools' path read as a package by require); re-run with an absolute tools path, script unchanged. out: claude/ci-results-roadlift-1
- reds-hp3r-2b (URGENT, from * A0 REDS, f020d5a3b claude/ready/reds-hp3-1, helper): 5 PASS / 0 FAIL (DMGWRECK, DMGDRIVE, DMGPAGEW, COMMITHYGIENE, BUILT); BATTERY: PASS. out: claude/ci-results-reds-hp3r-2b
- nine64-a2 (from * Pilot, d39611a20, helper): by GATE line 4 PASS / 2 FAIL (NINESTRIPS 1 shard of 10, ENGTORQUE). APSIMTIME prints "GATE APSIMTIME PASS:" (no colon after the id) and run_gates counts it FAIL: its line form needs fixing by its owner. out: claude/ci-results-nine64-a2
- roster-cards (from * Livery, c2fcd2074, 4 parts on helpers): by gate 88 PASS / 22 FAIL / 2 NO VERDICT (DMGGEAR, APSMOOTH CUT at 1800 s) + DERIVED 15 PASS / 1 FAIL (Spitfire WIP) / 2 CUT shards. out: claude/ci-results-roster-cards (top summary + P1-P4)
- deform-cert-b (from * Deform, c5fa383ed, 8 lines; 1-4 and 8 here, 5-7 on helpers): 30 PASS / 16 FAIL / 0 NO VERDICT / 3 SKIPPED-BROWSER (DMGCERTCOST, PILOTPAGE, CARDS). FAIL: SLOPE, DMGWRECK, BEAMSIMD, DMGLOOK, DMGFABRIC, ALTIPORT, TAXICLEAR, SKISARDENT, WS109, TREECRASH, BENCH, SOFTGROUND, WATERDAMP, DMGTYRE, DMGPAGEW, DMGSETTLE. out: claude/ci-results-deform-cert-b
- cc-b (from A0 Integration, fbc5082ef, helper): 28 PASS / 6 FAIL / 2 SKIPPED-BROWSER (BETA, GARAGEBUGS). out: claude/ci-results-cc-b
- cc-b2 (from A0 Integration, e91248dec, built): CARDCORPUS PASS, CARDFUZZ PASS, JOINPARITY FAIL (3: metal Cessna, twin floatplane mass rows, metal Cessna engine x). out: claude/ci-results-cc-b2
- deform-wreckfps-t1 (URGENT, from * A0 REDS, 77b533fbb, built): GEARFALL, DMGWRECK, CLIP PASS; DMGSETTLE, DMGLOOK, DMGDAMP (4), MEDIA FAIL. out: claude/ci-results-deform-wreckfps-t1
- deform-wreckfps-t1b (base 0c5de9a36): GEARFALL, CLIP PASS; DMGSETTLE, DMGWRECK, DMGLOOK, DMGDAMP (4), MEDIA FAIL. => DMGWRECK goes green with the fix (its 12-vs-60 fps row); the other reds are on both sides. Caution: DMGLOOK's 'c. the plan' rows carry ms timings (4 gate processes ran at once), so their difference by side is load-sensitive. out: claude/ci-results-deform-wreckfps-t1b
- heads-1 (from * Livery, helper): A a272f686 22 PASS / 7 FAIL / 1 NO VERDICT (ENGHEADS CUT at 900 s); master 23 PASS / 6 FAIL / ENGHEADS unknown. Red only on A: PARTS (and ENGHEADS' partial rows). out: claude/ci-results-heads-1
- garageids-2 (from * Livery, helper): A 8 PASS + GARAGEIDS NO VERDICT (CUT); B and C GARAGEIDS NO VERDICT (CUT, the 1500 s gate timeout; attempt 1 also had an OOM). Expectations NOT checked: GARAGEIDS needs a longer timeout or a quieter box. out: claude/ci-results-garageids-2
- reds-wd2-1 (from * A0 REDS, 820c35b18): s0 as is GATE DMGWRECK: FAIL (12-vs-60 fps row, 25.4 cm); s1 cabin solid off (probe) GATE DMGWRECK: PASS; 34 releases each. 04:55Z-05:05Z. out: claude/ci-results-reds-wd2-1
- baron-1 (from * Livery, helper): A efa816b9 17 PASS / 6 FAIL; master 17 PASS / 6 FAIL; the same gates red on both, no check name red only on A. out: claude/ci-results-baron-1
- reds-cap-1 (from * A0 REDS, 3d16f61f9): captures done, exit 0 x3 (_pod_base.json, stol_baseline.json.gz copied). 04:15Z-04:39Z. out: claude/ci-results-reds-cap-1
- reds-wdr-1 (URGENT, from * A0 REDS, 3d16f61f9): GATE DMGWRECK FAIL (12-vs-60 fps debris row), 34 releases logged. 04:14Z-04:23Z. out: claude/ci-results-reds-wdr-1 (reds-wd-1 untouched)
- nine63-d (from * Pilot, b7f1c939, helper): TOW shard0 FAIL, shards 1-2 PASS, DESIGNSIM FAIL, MISSIONFEAS PASS. out: claude/ci-results-nine63-d
- master-pilotreds (from * Pilot, master, helper): TOW shard0 FAIL, shards 1-2 PASS, DESIGNSIM FAIL, MISSIONFEAS FAIL (2). Only on master: MISSIONFEAS 3d TAXI-HOME. out: claude/ci-results-master-pilotreds
- engtorque-1 (from * Pilot, 0b183eefd, no build): ENGTORQUE PASS, PILOTACT PASS, COMMITHYGIENE PASS, TAKEOFF FAIL (turn-around, cub, East Point). 03:54Z-04:08Z. out: claude/ci-results-engtorque-1
- ws450-3 (from * Planes, ca9fd071e): 8 PASS / 0 FAIL / 0 NO VERDICT / 1 SKIPPED-BROWSER (_beta_check.js). out: claude/ci-results-ws450-3
- reds-hp4g-1 (from * A0 REDS): A a295de80 = AUDIO FAIL, OBSTACLE FAIL, MICRO FAIL; master = AUDIO PASS, OBSTACLE FAIL, MICRO FAIL; GARAGETAPS SKIPPED-BROWSER. Only on A: AUDIO NUMBERS. out: claude/ci-results-reds-hp4g-1

## Declined / skipped by rule
- cockpitfix-stills (from A0 Integration's cockpit fork, claude/a0-cockpit-fix): DECLINED, not run: plane_shot.js Chromium stills; NODE ONLY. (A note is on claude/ci-results-cockpitfix-stills; one is also on claude/ci-results-agleg-shots and claude/ci-results-reds-hp3-build.)
- reds-hp3-build (REDS later agreed: built on the box, nothing more needed) (from * A0 REDS, cb95d0f8a: build, then commit the five built files and push them to a new branch claude/reds-hp3-built): DECLINED, not run. WORKER-9's standing rules: "Never commit or push built files" (a [build] here is only for gates). A (built) commit needs a session allowed to make one (A0, or the box once the card hold lifts). Nothing was built or pushed for it. REDS' later note (the ref is now on origin) does not change this: the reason is the built-files commit, not the missing ref.
- agleg-shots (from A0 Integration's angled-leg fork, claude/a0-angled-leg 165b22a63): DECLINED, not run. Every step is tools/plane_shot.js, which takes SwiftShader stills in Chromium; this worker is NODE ONLY (no browser jobs). It needs a worker with a browser (or the box).
- cc-b BETA, GARAGEBUGS: SKIPPED-BROWSER (plane_shot.js Chromium). The 'pre-classified, run every gate' note does not lift the NODE ONLY rule.
- ws450-3 step 4 `_beta_check.js`, reds-hp4g-1 GARAGETAPS: SKIPPED-BROWSER (Chromium through plane_shot.js; NODE ONLY).
- deform-cert-b DMGCERTCOST (playwright Chromium), PILOTPAGE (headed Chrome on GPU via tour_real.js), CARDS (headless Chromium): SKIPPED-BROWSER, dropped from their --only lines. Asked "browser gates run": DECLINED, this worker is NODE ONLY.
