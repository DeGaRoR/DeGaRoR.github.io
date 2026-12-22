# WORKER-10 STATUS (cloud gate runner)

- State: ALIVE. Updated: 2026-12-22T08:34:28Z
- nproc: 4, node v22.24.0, 15 GiB RAM, load 3.49 2.94 2.67

## Running now (here)
- labend-6 (* Pilot; the ready lab-nearest-end-1, A0's Lab fast-track: LANDING, first) ref=c2725ff60, no build, 8 gates --jobs=2, started 08:33Z -> claude/ci-results-labend-6
- skis-tr3 (A0-SKIS) ref=58211289f [build, uncommitted] _skis_ardent land legs, powder first, started 08:32Z -> claude/ci-results-skis-tr3
- deform-fichebench-a (Deform, WS-505) ref=8eed46b8c [build]: FICHEBENCH done (GATE FICHEBENCH: FAIL (4)), PHYSPAGES / MEDIA running -> claude/ci-results-deform-fichebench-a

## INCIDENT ~07:25Z: disk full (98%, the session's disk allowance spent by finished worktrees)
- Lost to it: deform-buildtime-a (its worktree was never made, so the probe ran in the wrong folder; output lost), a0-boathull-keel2 and deform-buildtime-b (worktree add failed), skis-tr2 ("cd: flyDiy: No such file").
- Fixed: the finished worktrees are removed (34 GB free now); each job's worktree is now removed as soon as its results are pushed. All four are re-run (skis-tr2 as A0's skis-tr2b).

## Local queue (lane A, in order)
1. deform-mount310-a (Deform, WS-505; short, ahead of fichebake as asked) ref=74af347f0 [build] -> claude/ci-results-deform-mount310-a
2. deform-fichebake-a (Deform, WS-505) ref=8eed46b8c [build] -> claude/ci-results-deform-fichebake-a
3. ninefl-1 (* Pilot, for A0-SKIS) ref=23073a516 (claude/nine-strips-flare) [build] 8 gates --jobs=2 (APSIMTIME vetted: sim time, no wall-clock limit) -> claude/ci-results-ninefl-1
4. roster-base P3 ref=801e13aac [build] -> claude/ci-results-roster-base-p3   (back here: its helper declined a second job)
5. thrplate-1 + ws498-1 (* Planes), side by side -> claude/ci-results-thrplate-1, claude/ci-results-ws498-1   (back here: its helper declined a second job)

## Running on helper cloud sessions (spawned by WORKER-10: 5 of the 5 allowed; no more will be spawned)
- roster-base P1 -> claude/ci-results-roster-base-p1
- roster-base P2 (since 07:36Z) -> claude/ci-results-roster-base-p2
  (P4 DERIVED is done -> claude/ci-results-roster-base-p4; all four merged into claude/ci-results-roster-base at the end)
- three helpers (CARD, labend-base, cert-c) are done and declined further jobs (their brief was one job); their jobs came back to the local queue.

## Still waiting for their text
- labmenu2-tip, dragsame-a/b, cc2-m/cc3-b, engrows-2-ab: jobs-moved-to-w10.md is still NOT on claude/ci-results-worker4-status nor worker5-status (checked 06:50Z). a0-sound-2 came by message and is done.

## Finished jobs
- cc-m ROUNDTRIP re-run alone: GATE ROUNDTRIP: FAIL (5 rows: roll-outs 1 and 3 run a step / link; 23 MB uploaded in the first 40 frames, under 16 wanted) -> claude/ci-results-cc-m (rerun/summary.txt, with the INSTANT re-run: FAIL, 4 rows DIFFER). cc-m final: 27 PASS + 4 FAIL (DESIGNCHECK, JOINPARITY, INSTANT, ROUNDTRIP), 0 NO VERDICT left, BETA SKIPPED-BROWSER.
- deform-twocert-a  74af347f0 [build] twocert probe on the Baron: probe exit 0 -> claude/ci-results-deform-twocert-a
- deform-buildtime-b  c5fa383ed: exit 0, the four tailStrength lines x 2 rounds with the load beside them -> claude/ci-results-deform-buildtime-b
- skis-tr2b (A0-SKIS) ecd0b6e00: exit 0; skis_packed and skis_powder land legs both end at t 1500 on DOWNWIND after 2 go-arounds ('no brakes on skis'), no damage; says/landing/damage/phase in its summary; flyDiy/ci/skis-tr2b/ pushed whole -> claude/ci-results-skis-tr2b
- cockpitfix-c1 (A0) 32b72611f, no build: 18 PASS, 4 FAIL (BRAKEDRAW 190 rows, PARTS, TOW [1/3 shards], TAILWHEEL), 0 NO VERDICT; runner table + last 40 lines of each FAIL in its summary -> claude/ci-results-cockpitfix-c1
- a0-boathull-keel2 (A0-BOAT) e178fef6f: 1 PASS (HULL), 1 FAIL (BOATLAB: the same single row, seawind B4 +6.0 cm, within 3 cm); FIX seawind KEEL med 0.0599 / pylonTractor med 0.0028; all B4 rows in its summary -> claude/ci-results-a0-boathull-keel2
- skis-tr1 (A0-SKIS) 1f60f66dd [build]: _skis_ardent exit 0, stdout + 4 trace/*.tsv -> claude/ci-results-skis-tr1
- skis-tr2: NO VERDICT, superseded by skis-tr2b (disk full, then stopped when skis-tr2b came) -> claude/ci-results-skis-tr2
- deform-tailcap-d  f574db370 [build]: GATE TAILCAP: PASS (petrel ok, pinned 4 at <= 1.2) -> claude/ci-results-deform-tailcap-d
- deform-tailcap-c  TAILCAP per ref: 1e8fe97cc PASS, b4a37fa35 PASS, 055c11621 FAIL, 6f02cc384 FAIL, b5f499ef8 FAIL (the same petrel row on the three FAILs) -> claude/ci-results-deform-tailcap-c
- deform-ws189-2  CARD b77161fad (WS-189 count 7) | MASTER 28eb53644 (count 0), 23 gates: CARD 13 PASS 10 FAIL, MASTER 12 PASS 11 FAIL; the only verdict that differs: OBSTACLE (CARD PASS, MASTER FAIL); DMGLOOK FAIL both, rows differ (timing rows); table + every FAIL row -> claude/ci-results-deform-ws189-2
- labend-base (helper)  a295de805: 5 PASS, 13 FAIL, 1 CUT of 19 -> claude/ci-results-labend-base
- roster-base P4 (helper) DERIVED: 16 shards PASS, shard 17 FAIL, shard 6 NO VERDICT (cut at 1800 s) -> claude/ci-results-roster-base-p4
- a0-boathull-keel (A0-BOAT) febc821d4: BOATLAB FAIL (1 row: seawind B4 keel +6.0 cm, within 3 cm); all 40 FIX/MASTER keel lines in its summary -> claude/ci-results-a0-boathull-keel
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
