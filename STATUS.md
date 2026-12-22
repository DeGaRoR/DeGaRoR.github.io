# WORKER-6 STATUS

- updated: 2026-12-22T04:50:31Z (UTC)
- machine: 4 CPUs, 15 GiB RAM, no swap, node v22.24.0, full (unshallow) clone
- running: a0-hp-4 (landing; ref a295de805, 26 lines), at L14
- last progress: 2026-12-22T04:50:31Z pl-edit-g2 queued (6th)

## Queue (in order)
1. a0-labwater-1 (A0 Integration, Lab water lane WS-476; starts when a0-hp-4 ends): dfe6f8ec1 [build]; 18 + 2 gates (all node); out claude/ci-results-a0-labwater-1. starts when a0-hp-4 ends
2. a0-boathull-svg (A0 Integration, A0-BOAT): 2ebd38900 (node tools only, no build); boat_keel_side.js on 9 boatlab builds + the Super Petrel, the fix then master's _cage_join.js; before/*.svg + after/*.svg + the BOAT_KEEL_SIDE lines; out claude/ci-results-a0-boathull-svg (a few minutes)
3. a0-rt-fix-3 (A0 Integration, a fork): A = c4c17a7b0 (claude/a0-roundtrip), B = origin/master head (SHA atop B.log); PHONETRIP,INSTANT,BOOTLIFT --jobs=2, no build (--no-build added: the sent cmd lacked it); A.log + B.log; out claude/ci-results-a0-rt-fix-3
4. labend-3 (* Pilot): 0f09fefae [build]; 6 gates --jobs=2; out claude/ci-results-labend-3
5. pilot-turnaround-1 (* Pilot, short): master 28eb53644 (built); 2 turn-around runs + TAXICLEAR (whole log kept); out claude/ci-results-pilot-turnaround-1
6. pl-edit-g2 (* Perf Lead, FORK-EDIT): 857849f1e (claude/perf-editlocal-1) [builds locally] + the same run_gates line on master b9fafbf67 into ci/pl-edit-g2/master/; BUILD,COMMITHYGIENE,UISMOKE,BOOT,GARAGEFIRST,GARAGERES,GARAGEBUGS,EDBUGS + _instant_pick_check.js (dc3,cub); SKIPPED-BROWSER: GARAGEBUGS-PAGE, CARDS; out claude/ci-results-pl-edit-g2

## Finished jobs
- a0-sound-3 WITHDRAWN at 04:13Z, not started here: A0's sound fork moved it to WORKER-5
- pl-aero3-ski WITHDRAWN at 04:31Z, not started here: * Perf Lead says ref 50391a233 is superseded and it runs elsewhere

## Notes / declined
- a0-hp-4 (* A0 Assist, landing job): its list was run line by line. SKIPPED-BROWSER: PHONETAP (page_rig), PRECISE (plane_shot's real garage in Chrome), DMGGLASS (Chromium/Playwright), SOFTGPU (soft_still + Playwright), IMPSHARE (page_rig). SKIPPED-TIMING: BENCHTIME. Reason: this worker's standing rule is node-only, no browser or timing gates. These 6 gates need a browser lane, or the box. The lines are L11 (PHONETAP, PRECISE and DMGGLASS taken out of the --only list), L8 (BENCHTIME taken out), and L24 (SOFTGPU) and L25 (IMPSHARE), each skipped whole.
- 03:59Z: the container restarted during a0-hp-4 L13 (COVERBLOCKS,ACCEPT,DMGCERT,TAKEOFF), started 03:47Z. Its partial log is kept as ci/a0-hp-4/L13-cut-by-restart.log (CUT, no verdict taken from it). The job resumed with a fresh fetch, a new HEAD check, then L13 run again whole. L01-L12 and the JOINPARITY rerun are kept as they were.
- reds-hp3t2-k3 (* A0 REDS, URGENT) DELEGATED at 04:34Z to a helper cloud session, [CLOUD] WORKER-6b (session_01RorUqFqYr6K4Hvv3jV6KCt). This lane is held by a0-hp-4 (one lane) for 2+ more hours. The job is unchanged: the same ref, the exact command, the same out branch claude/ci-results-reds-hp3t2-k3 (only ci/reds-hp3t2-k3/, no built files). Watch that branch for DONE.
- pl-edit-g2 (* Perf Lead): SKIPPED-BROWSER GARAGEBUGS-PAGE (the real garage via plane_shot.js) and CARDS (launches Chrome when one is found), on both sides. Reason: node-only worker. They need a browser lane.
