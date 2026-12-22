# WORKER-6 STATUS

- updated: 2026-12-22T04:13:10Z (UTC)
- machine: 4 CPUs, 15 GiB RAM, no swap, node v22.24.0, full (unshallow) clone
- running: a0-hp-4 (landing; ref a295de805, 26 lines)
- last progress: 2026-12-22T04:13:10Z a0-sound-3 withdrawn (moved to WORKER-5); a0-hp-4 at L13

## Queue (in order)
1. a0-labwater-1 (A0 Integration, Lab water lane WS-476): dfe6f8ec1 [build]; 18 + 2 gates (all node); out claude/ci-results-a0-labwater-1. Starts when a0-hp-4 ends
2. labend-3 (* Pilot): 0f09fefae [build]; 6 gates --jobs=2; out claude/ci-results-labend-3
3. pilot-turnaround-1 (* Pilot, short): master 28eb53644 (built); 2 turn-around runs + TAXICLEAR (whole log kept); out claude/ci-results-pilot-turnaround-1

## Finished jobs
- a0-sound-3 WITHDRAWN at 04:13Z, not started here: A0's sound fork moved it to WORKER-5

## Notes / declined
- a0-hp-4 (* A0 Assist, landing job): its list was run line by line. SKIPPED-BROWSER: PHONETAP (page_rig), PRECISE (plane_shot's real garage in Chrome), DMGGLASS (Chromium/Playwright), SOFTGPU (soft_still + Playwright), IMPSHARE (page_rig). SKIPPED-TIMING: BENCHTIME. Reason: this worker's standing rule is node-only, no browser or timing gates. These 6 gates need a browser lane, or the box. The lines are L11 (PHONETAP, PRECISE and DMGGLASS taken out of the --only list), L8 (BENCHTIME taken out), and L24 (SOFTGPU) and L25 (IMPSHARE), each skipped whole.
- 03:59Z: the container restarted during a0-hp-4 L13 (COVERBLOCKS,ACCEPT,DMGCERT,TAKEOFF), started 03:47Z. Its partial log is kept as ci/a0-hp-4/L13-cut-by-restart.log (CUT, no verdict taken from it). The job resumed with a fresh fetch, a new HEAD check, then L13 run again whole. L01-L12 and the JOINPARITY rerun are kept as they were.
