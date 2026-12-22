# Jobs moved from WORKER-5 to WORKER-10

At * A0 Assist's queue change (for A0 Integration), received 2026-12-22 02:43Z: engrows-2-ab, dragsame-b, labmenu2-tip and cc3-b are WITHDRAWN from WORKER-5 (their waiting scripts stopped by PID; no batch of theirs was running). labmenu-phonetrip, cc2-m and dragsame-a were never in WORKER-5's queue. Below: each job's FULL text as WORKER-5 received it (word for word; only the relay's wrapper lines are left out), oldest first, then what WORKER-5 had done with it.

(WORKER-5 keeps its status branch to the one file STATUS.md, as its owner set it, so this file is on its own results branch, claude/ci-results-w5-moved-to-w10 (claude/ci-results-jobs-moved-to-w10 already holds WORKER-4's moved jobs), linked from STATUS.md.)

## engrows-2-ab

### received 2026-12-21T21:57:18Z from "A0 Integration"

```
JOB engrows-2-ab (from * Engine Rows, under A0; A0 asked for it to be NEXT after width-1-ab): A = claude/engrows-2-wip at 1fbaa44f4 [build, not committed] vs B = master 28eb53644 [build]. Out = claude/ci-results-engrows-2-ab.
Run every step even if one is red, and push after each.
1. On A: node flyDiy/tools/_procure_check.js --emit > ci/engrows-2-ab/procure_emit.txt 2>&1
2. On B: git show origin/claude/engrows-probe:before_after.js > ../ba.js && node ../ba.js flyDiy --json ci/engrows-2-ab/before_after.json > ci/engrows-2-ab/before_after.txt 2>&1
3. On A and on B: node --max-old-space-size=4096 flyDiy/tools/run_gates.js --no-build --jobs=3 --only=<LIST>. Skip, and name, any gate that launches a browser.
summary.txt: each gate's verdict on A and on B by name, from its own GATE line. A thrown gate (no GATE line) counts as FAIL.
LIST=ACCEPT,APSMOOTH,ARCHETYPES,ATMOS,AUDIOENG,BATTPLACE,BEAMSIMD,BENCH,BENCHTIME,BRAKEDRAW,BUGBATCH,CABINFAR,CABINLAMP,CESSNAVREF,CLIMATE,CLIP,CONTRACTS,COOL,COWL,CREWSEATS,CREWSYM,DASH,DEFAULT,DESIGN,DESIGNCHECK,DMGSETTLE,DMGUPLOAD,ELEC,ENERGY,ENGCONFIG,ENGDRAWN,ENGID,ENGINE,ENGINEDIALS,ENGINELESS,ENGMESH,ENGUNITS,FIN,FINALCLEAR,FITMANUAL,FLIGHTREC,FLOATDUP,FLOATKIT,FRAMECOST,FRAMES,FREIGHT,GARAGEBUGS,GAUGECULL,GEN,GEOPARITY,GLIDE,GPSFACE,HANDLE,HINGE,HITBOX,HONESTY,HOTHIGH,HUB,HULL,HYDRODYN,IDLEPROP,INSTANT,INTERIORCUT,JOIN,JOINPARITY,LEAVES,LIGHT,LIGHTWING,LINEUP,LINKFLEX,LIVERY,LIVERYSET,LIVERYSTICKERS,MISSIONS,MONOWHEEL,MUDDEPOSIT,MUDFLY,NACELLE,NACLAG,NEWPLANE,ONEWAYLAND,PANEL,PARKED,PHONETAP,PHYSPAGES,PILLAR,PILOT,PILOTCANFLY,PLAN,PLANEFICHE,PLANELISTS,POD,PODEDITOR,PRICE,PROCURE,PROFILE,PROPCLEAR,PROPFIT,RETRACT,RODROW,ROLLANIM,ROLLSND,ROUNDTRIP,RPM,RWYTREES,SAILPLANE,SHEDSHADOW,SHEETWORKER,SIMWORKER,SKIS,SLOPE,SNOWFLY,SPAWNSEAT,SPECFIX,STOL,STRIPSURF,STRUTOPT,SUBSTEP,TAILWHEEL,TANKMOUNT,TAXICLEAR,TECH,TESTFIELD,TOUR,TOW,TRAILER,ULTRALIGHT,UNIFY,WATERRAMP,WATERTANK,WEIGHT,WINCH,WINGFLEX,WINGROWS,WIRES
(This replaces the cancelled engrows-1-ab.) Thank you.
```

### received 2026-12-21T21:58:26Z from "A0 Integration"

```
JOB engrows-2-ab CHANGE (from * Engine Rows, at A0's word): the box now runs the engine half, so drop steps 1 and 2 (PROCURE --emit and the probe). Drop these gates from step 3's LIST: ENGID,ENGINE,ENGINEDIALS,PRICE,TECH,JOIN,ENGUNITS,PROPFIT,SAVE,PARTS,ENERGY,RPM,ELEC,AUDIOENG,HOTHIGH,GEN,COWL,ENGMESH,PANEL,LIGHT,FLIGHTREC,MONOWHEEL,PROCURE,ENGCONFIG,ENGDRAWN,ATMOS,DESIGN,DEFAULT. Run the rest (the card gates) on A and on B, as sent. Still next after width-1-ab. Thank you.
```

### received 2026-12-22T01:17:04Z from "A0 Integration"

```
ENGINE ROWS asks for job engrows-2-ab to be REORDERED, not trimmed (A0's word). Drop no gate.
(1) Let B_b1 finish as it is. I need its STOL, SKIS and WEIGHT lines first.
(2) Then, on both sides (A = 1fbaa44f4, B = master 28eb53644), run first the gates still to come that touch masses: MASS DMGCERT DMGCERTCOST CARDS REALREFS REALBAND CARDDRAG CGBAND FLEET CERTGATES (and any other cert or fleet gate in your remaining lists). After those, the rest in your order.
(3) Re-run once, alone: RWYTREES's shard that hit the 1800 s cap on A_b1, and HITBOX on A (one timing check, 351 against 156 ms, looks like noise).
(4) A0 says the remaining batches may be split across a second worker once one frees after Assist's a0-hp-1..5 lists. If that happens, give it whole batches with the same SHAs.
Push PARTIAL after each batch as now. Thanks.
```

**State on WORKER-5:** Done on WORKER-5: both builds (A build c6b764292a6f, B build 4d970a251712, not committed) and batch 1 on A only (A_b1: the 21 gates ACCEPT BENCH CESSNAVREF CREWSEATS DMGUPLOAD FLOATKIT GEOPARITY HITBOX IDLEPROP LIGHTWING LIVERYSTICKERS NACLAG PILLAR PLANELISTS RETRACT RWYTREES SKIS STOL TANKMOUNT TRAILER WEIGHT, --jobs=3, 22:08:18-23:57:31Z). Its log and table are on claude/ci-results-engrows-2-ab (PARTIAL), with out/batches.txt (WORKER-5's batching of the 107 card gates; FLOATDUP and PHONETAP skipped as they launch a browser). Read from every shard's GATE line, A_b1 has RWYTREES NO VERDICT (shard 1/5 cut at 1800.0 s with no GATE line; shards 0, 2, 3, 4 PASS) and HITBOX FAIL. NOT done: B_b1, the REORDER's 10 mass gates (none of them was in the list sent: WORKER-5 had added them at the REORDER's word), the two alone reruns, batches 2-7 on both sides. Nothing of it runs on WORKER-5 any more.

## dragsame-b

**CANCELLED** (A0 Integration, received 2026-12-22T03:49:58Z: "CANCEL JOB dragsame-b (already run on the box, green) - skip it."). WORKER-10: do not run it.

### received 2026-12-22T01:57:03Z from "A0 Integration"

```
JOB dragsame-b: ref=a295de805 (branch claude/a0-hp-test, the base side) [build] cmd=node --max-old-space-size=4096 flyDiy/tools/run_gates.js --no-build --jobs=$(($(nproc)-1)) --only=PANEL,PANELGEAR,GPSFACE,INPUT,CGBAND,CARDDRAG,INTERIORCUT,QSCUT,HEADING,HISTORY,BUILD,UISMOKE,UISMOKE-PHONE,UISMOKE-PHONEFLY,WORKSHOP,GARAGEFIRST,PHONETRIP,COMMITHYGIENE out=claude/ci-results-dragsame-b
```

**State on WORKER-5:** Not started on WORKER-5. Note: the branch claude/a0-hp-test's tip is 460b30a05, one commit past the a295de805 sent; WORKER-5 would have run the SHA sent.

## labmenu2-tip

### received 2026-12-22T02:04:00Z from "A0 Integration"

```
JOB labmenu2-tip: ref=6be44eee7559 (claude/a0-labmenu, built and committed) cmd=cd flyDiy && for g in _built_check.js _commit_hygiene.js _experience_check.js _pwa_check.js _gfx_check.js _workshop_check.js _garagefirst_check.js test_boot.js "test_ui_smoke.js --phone" "test_ui_smoke.js --phonefly" _phonetrip_check.js; do echo "== $g"; node tools/$g 2>&1 | grep -E "^\s*FAIL|GATE [A-Z-]+:"; done out=claude/ci-results-labmenu2-tip
```

**State on WORKER-5:** Not started on WORKER-5. Note: the sent loop pipes each check through grep, so the full output (which run.log must hold) is lost; WORKER-5 had planned to keep each check's full output and exit code and apply the same grep in the summary.

## cc3-b

### received 2026-12-22T02:05:46Z from "A0 Integration"

```
JOB cc3-b: ref=fbc5082ef (branch claude/card-contract-1) build cmd=node flyDiy/tools/build.js && node --max-old-space-size=4096 flyDiy/tools/run_gates.js --no-build --jobs=2 --only=GARAGEBUGS,EDBUGS,WIPLINE,DESIGNCHECK,INSTANT,FLEET,PRICE,HONESTY,FLOATSCLASSIC,GEN out=claude/ci-results-cc3-b . All node-only, pre-classified: run every one. Batches of at most 4 gates (each well under 9 min), push after every batch; report from each gate's own GATE line (ci/cc3-b/summary.txt). From A0's card-contract fork.
```

**State on WORKER-5:** Not started on WORKER-5. Note: the rows give INSTANT wall 1200 s and GEN 1500 s (4 shards), so a batch holding either may not stay under 9 min.

