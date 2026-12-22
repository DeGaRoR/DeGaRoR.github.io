# WORKER-6 STATUS

- updated: 2026-12-22T03:36:54Z (UTC)
- machine: 4 CPUs, 15 GiB RAM, no swap, node v22.24.0, full (unshallow) clone
- running: a0-hp-4 (landing; ref a295de805, 26 lines)
- last progress: 2026-12-22T03:36:54Z pilot-turnaround-1 queued; a0-hp-4 at L11

## Queue (in order)
1. a0-labwater-1 (A0 Integration, A0's fork, Lab water lane WS-476): ref dfe6f8ec1 (claude/a0-lab-water) [build]; 2 batches (18 + 2 gates, all node); out claude/ci-results-a0-labwater-1. Starts when a0-hp-4 ends (A0: a0-hp-* first)
2. labend-3 (* Pilot, for A0's red map): ref 0f09fefae (lab-nearest-end-1) [build]; RADIALDIV,APSMOOTH,TOW,MISSIONFEAS,ENGTORQUE,DESIGNSIM (--jobs=2, all node); out claude/ci-results-labend-3
3. pilot-turnaround-1 (* Pilot, short): master 28eb53644 (built, no build); pilot_one_turnaround.js x2 + _taxiclear_check.js (whole log kept beside the tail -60); out claude/ci-results-pilot-turnaround-1

## Finished jobs
(none)

## Notes / declined
- a0-hp-4 (* A0 Assist, landing job): its list was run line by line. SKIPPED-BROWSER: PHONETAP (page_rig), PRECISE (plane_shot's real garage in Chrome), DMGGLASS (Chromium/Playwright), SOFTGPU (soft_still + Playwright), IMPSHARE (page_rig). SKIPPED-TIMING: BENCHTIME. Reason: this worker's standing rule is node-only, no browser or timing gates. These 6 gates need a browser lane, or the box. The lines are L11 (PHONETAP, PRECISE and DMGGLASS taken out of the --only list), L8 (BENCHTIME taken out), and L24 (SOFTGPU) and L25 (IMPSHARE), each skipped whole.
