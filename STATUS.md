# WORKER-10 STATUS (cloud gate runner)

- State: ALIVE. Updated: 2026-12-22T06:35:50Z
- nproc: 4, node v22.24.0, 15 GiB RAM, load 3.79 2.83 4.52

## Running now (here)
- a0-boathull-keel (A0-BOAT, first in line) ref=febc821d4, no build: the FIX / MASTER keel lines + BOATLAB, started 06:34Z -> claude/ci-results-a0-boathull-keel
- cc-m RE-RUNS ALONE: INSTANT (OOM-killed in the main run), then ROUNDTRIP (cut at 1800 s), one run_gates each, started 06:35Z -> claude/ci-results-cc-m, ci/cc-m/rerun/
- skis-tr1 (A0-SKIS) ref=1f60f66dd [build] _skis_ardent.js packed+powder x land+to --trace, started 06:07Z (long landing flights) -> claude/ci-results-skis-tr1
- NEXT here: roster-base P2, then P3 (unless a helper frees first).

## Running on helper cloud sessions (spawned by WORKER-10: 5 of the 5 allowed; they will be reused for later jobs)
- deform-ws189-2 CARD   -> claude/ci-results-deform-ws189-2-card   (then WORKER-10 writes the table on claude/ci-results-deform-ws189-2)
- deform-ws189-2 MASTER: DONE -> claude/ci-results-deform-ws189-2-master; that helper now runs roster-base P1 -> claude/ci-results-roster-base-p1
- labend-base  ref=a295de805, no build -> claude/ci-results-labend-base
- roster-base P4 (DERIVED, 18 shards) on the helper freed by a0-sound-2 -> claude/ci-results-roster-base-p4 (merged into claude/ci-results-roster-base at the end)
- deform-cert-c ref=c5fa383ed [build, uncommitted], 7 long-runner lists -> claude/ci-results-deform-cert-c
  (DMGDETERMINISM run with CHROMIUM=/nonexistent: its node parts only, part 4 the page not run - browser refused)

## Queue here (in order)
0. roster-base (* Livery, A0's order) ref=801e13aac [build, uncommitted]: P2, P3 still to place (P1 and P4 on helpers) -> claude/ci-results-roster-base
   to helpers/slots as they free; vetted: all node (QSCUT's quickshot is node; PERFBENCH is a selftest, no timing limit)
1. labend-2 (see above)
2. labmenu2-tip   (text from jobs-moved-to-w10.md on worker5-status: NOT YET WRITTEN there at 03:23Z)
3. dragsame-a/b, cc2-m/cc3-b, engrows-2-ab (texts on worker4/5-status: NOT YET WRITTEN)
- DROPPED: ws450-2 (A0 Assist: its owner ran it elsewhere as ws450-3)

## Finished jobs
- cc-m (A0, master side of card-contract) 28eb53644 + build 4d970a251712: 27 PASS, 2 FAIL (DESIGNCHECK, JOINPARITY), 2 NO VERDICT (INSTANT killed by the 05:19Z OOM; ROUNDTRIP cut at 1800 s), BETA SKIPPED-BROWSER -> claude/ci-results-cc-m (re-runs of the two NO VERDICTs running, see above)
- labend-2  0f09fefae [build]: 5 PASS, 7 FAIL (TAKEOFF, SLOPE, TAILWHEEL, FLIGHTQ, ROUTE [2/3 shards], STOL, PILOTMATRIX), 1 NO VERDICT (DESTTO shard 1/3 cut at 1800 s) -> claude/ci-results-labend-2
- deform-tailcap-b  TAILCAP: b5f499ef8 FAIL (petrel row), c5fa383ed FAIL (same petrel row), a295de805 NO VERDICT (THROW: _tailcap_check.js not in that tree); BIPLANE SKIPPED-TIMING on all three -> claude/ci-results-deform-tailcap-b
- dmgpagew-hp3 (A0 URGENT)  BASE 033cb4e55 [build]: GATE DMGPAGEW: PASS; CARD cb95d0f8af67 (claude/deform-wreckfps-hp3) [build]: GATE DMGPAGEW: PASS (card/); card green so no master run -> claude/ci-results-dmgpagew-hp3
- deform-cert-p  c5fa383ed [build, uncommitted]: TAIL new + TAIL base whole; BOTH FLEET runs CUT by the job's own timeout 3600 before TOTAL, so NO fleet_new.json / fleet_base.json (written only at the end); 78 / 96 build lines printed before the cuts -> claude/ci-results-deform-cert-p
- labend-1  0f09fefae [build]: 2 PASS, 5 FAIL, 0 NO VERDICT (LABEND PASS, ONEWAYLAND PASS; TESTFIELD, LINEUP, TAXICLEAR [3/4 shards], TOUR [3/4], ALTIPORT [3/4] FAIL) + the BEFORE table (exit 0) -> claude/ci-results-labend-1
- a0-sound-2 (helper)  5eb726c69 + UNCOMMITTED build e28cbb998c3d: 16 PASS, 1 FAIL (AUDIO), 1 NO VERDICT (PROGID: not a gate id) -> claude/ci-results-a0-sound-2
    AUDIO: NUMBERS + 10 SELF-TEST rows inherited from a295de805 (green on master); NEW here: SELF-TEST "the engine emits no start": the anchor is found 0 times in src/viewer/audio/src_engine.js (want 1) - green on a295de805 and master. Table by check name in its summary.txt.
    No claude/a0-sound-built was made (declined, see below).
- reds-hp3-1 (URGENT, run first)  run.sh exit 0, 04:03-04:30Z -> claude/ci-results-reds-hp3-1
    K=default: DMGFABRIC FAIL, POD FAIL, DMGSKINGPU FAIL (0 PASS 3 FAIL)
    K=1:       DMGFABRIC PASS, POD FAIL, DMGSKINGPU PASS (2 PASS 1 FAIL)
    K=2:       DMGSKINGPU FAIL
- deform-turn-c   turn.js PC-6, exit 0 (HEAD 3aec9af11, no build) -> claude/ci-results-deform-turn-c  (ran on the spare core beside deform-cert-p: cert-c already on a helper)
- deform-wall-p   wall.js MASTER core + WS189 core, exit 0 -> claude/ci-results-deform-wall-p
- deform-broke-a  broke.js beaver + pc6, exit 0 -> claude/ci-results-deform-broke-a
- deform-pc6-a  probes, exit 0, all six sections (CERT tree/aero/bundle/h177, TURN tree/aero) -> claude/ci-results-deform-pc6-a
- reds-jp3-1   jp3.js exit 0 (no gates) -> claude/ci-results-reds-jp3-1
- labmenu-phonetrip       PHONETRIP PASS (1 PASS 0 FAIL 0 NV)  -> claude/ci-results-labmenu-phonetrip
- labmenu-base-phonetrip  PHONETRIP PASS (1 PASS 0 FAIL 0 NV)  -> claude/ci-results-labmenu-base-phonetrip
- labmenu-beta       BETA SKIPPED-BROWSER -> claude/ci-results-labmenu-beta
- labmenu-base-beta  BETA SKIPPED-BROWSER -> claude/ci-results-labmenu-base-beta

## Declined
- deform-tailcap-b, its BIPLANE runs: test_biplane.js is timed ("a biplane builds in under 3x the stock", PERF) - a wall-clock check: SKIPPED-TIMING.
- BETA (both labmenu BETA jobs): GATE BETA spawns tools/plane_shot.js -> headless Chromium + tools/_serve.js: a browser gate, refused on this node-only worker; run it on the box.
- a0-sound-2, its build-commit step: "commit ONLY the built files as one SOUND (built) commit and push claude/a0-sound-built" - DECLINED: WORKER-10's standing rules forbid committing or pushing built files. The gates run instead on 5eb726c69 + an uncommitted build (BUILT / COMMITHYGIENE then read HEAD's committed copies: noted in its summary). Someone allowed to commit built files must make claude/a0-sound-built.
- a0-sound-2, line 7 names PROGID, which is not a gate id at 5eb726c69 nor on master: run_gates rejects the whole line. Run word for word anyway (no gates run), plus ONE extra line labelled "EXTRA (WORKER-10)": the same list without PROGID.
