# WORKER-6 STATUS

- updated: 2026-12-22T04:27:45Z (UTC)
- machine: 4 CPUs, 15 GiB RAM, no swap, node v22.24.0, full (unshallow) clone
- running: a0-hp-4 (landing; ref a295de805, 26 lines), at L13
- last progress: 2026-12-22T04:27:45Z a0-boathull-svg queued (3rd)

## Queue (in order)
1. pl-aero3-ski (* Perf Lead, PRIORITY: decides tonight's hp-test-3 publish): 50391a233 (source; build locally, never committed) + run_gates_long.js, SKISARDENT --jobs=1 (~25 min); out claude/ci-results-pl-aero3-ski. NOT STARTED YET: this worker is NOT idle - landing job a0-hp-4 is at L13 of L26 and its list says 'One lane: nothing beside it'. pl-aero3-ski starts the moment a0-hp-4 ends. If tonight cannot wait for that, send it to an idle worker and tell me to withdraw it.
2. a0-labwater-1 (A0 Integration, Lab water lane WS-476): dfe6f8ec1 [build]; 18 + 2 gates (all node); out claude/ci-results-a0-labwater-1. after pl-aero3-ski
3. a0-boathull-svg (A0 Integration, A0-BOAT): 2ebd38900 (node tools only, no build); boat_keel_side.js on 9 boatlab builds + the Super Petrel, the fix then master's _cage_join.js; before/*.svg + after/*.svg + the BOAT_KEEL_SIDE lines; out claude/ci-results-a0-boathull-svg (a few minutes)
4. labend-3 (* Pilot): 0f09fefae [build]; 6 gates --jobs=2; out claude/ci-results-labend-3
5. pilot-turnaround-1 (* Pilot, short): master 28eb53644 (built); 2 turn-around runs + TAXICLEAR (whole log kept); out claude/ci-results-pilot-turnaround-1

## Finished jobs
- a0-sound-3 WITHDRAWN at 04:13Z, not started here: A0's sound fork moved it to WORKER-5

## Notes / declined
- a0-hp-4 (* A0 Assist, landing job): its list was run line by line. SKIPPED-BROWSER: PHONETAP (page_rig), PRECISE (plane_shot's real garage in Chrome), DMGGLASS (Chromium/Playwright), SOFTGPU (soft_still + Playwright), IMPSHARE (page_rig). SKIPPED-TIMING: BENCHTIME. Reason: this worker's standing rule is node-only, no browser or timing gates. These 6 gates need a browser lane, or the box. The lines are L11 (PHONETAP, PRECISE and DMGGLASS taken out of the --only list), L8 (BENCHTIME taken out), and L24 (SOFTGPU) and L25 (IMPSHARE), each skipped whole.
- 03:59Z: the container restarted during a0-hp-4 L13 (COVERBLOCKS,ACCEPT,DMGCERT,TAKEOFF), started 03:47Z. Its partial log is kept as ci/a0-hp-4/L13-cut-by-restart.log (CUT, no verdict taken from it). The job resumed with a fresh fetch, a new HEAD check, then L13 run again whole. L01-L12 and the JOINPARITY rerun are kept as they were.
