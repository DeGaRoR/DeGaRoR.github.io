# WORKER-6 STATUS

- updated: 2026-12-22T03:34:51Z (UTC)
- machine: 4 CPUs, 15 GiB RAM, no swap, node v22.24.0, full (unshallow) clone
- running: a0-hp-4 (landing; ref a295de805, 26 lines)
- last progress: 2026-12-22T03:34:51Z a0-labwater-1 queued; a0-hp-4 at: L11

## Queue (in order)
1. a0-labwater-1 (A0 Integration, A0's fork, Lab water lane WS-476): ref dfe6f8ec1 (claude/a0-lab-water) [build]; batch 1 TESTFIELD,WORKSHOP,PHONETRIP,FLOATS,FLOATSCLASSIC,FLOATLETTERS,FLOATKIT,HYDRODYN,WATER,WATERDAMP,WATERRAMP,STRIPSURF,SKIS,STOL,WORLD,HYDRO,BEAMSIMD,COMMITHYGIENE; batch 2 SEAPLANE,FLOATSCLASSIC-WATER; out claude/ci-results-a0-labwater-1. Queued at 03:34Z, after the landing job a0-hp-4 (A0's word: a0-hp-* first)

## Finished jobs
(none)

## Notes / declined
- a0-hp-4 (* A0 Assist, landing job): its list was run line by line. SKIPPED-BROWSER: PHONETAP (page_rig), PRECISE (plane_shot's real garage in Chrome), DMGGLASS (Chromium/Playwright), SOFTGPU (soft_still + Playwright), IMPSHARE (page_rig). SKIPPED-TIMING: BENCHTIME. Reason: this worker's standing rule is node-only, no browser or timing gates. These 6 gates need a browser lane, or the box. The lines are L11 (PHONETAP, PRECISE and DMGGLASS taken out of the --only list), L8 (BENCHTIME taken out), and L24 (SOFTGPU) and L25 (IMPSHARE), each skipped whole.
