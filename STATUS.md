# WORKER-4 status
2026-12-21T07:04:49Z
RUNNING: reds-tyre-hunt-1 since 06:33Z (the hunt; taxi-turn bisect over at #15: only skipped commits left, 9 candidates between 5c0a14c15 (good) and a69f31fda (bad) on 12-13 Oct, 8 of them NO VERDICT from a check crash; now bisecting the Cub crosswind rows)
QUEUE PLACES: 
LIGHT: CLOSED for band25-1 (alone); nothing queued

Machine: 4 CPUs, 15 GiB RAM, no swap, node v22.23.5. Full (unshallow) clone.

## Finished jobs
- a0-late-1 DONE (STOPPED after line 3) a0-late-1: line 3: PASS 25 / FAIL 5 / NO VERDICT 0 -> claude/ci-results-a0-late-1
- afb0220-1 DROPPED (the owner ~18:55Z: nothing of it ran; afb0220-2 takes its remaining gates) -> claude/ci-results-afb0220-1
- a0-cand2-4 DONE a0-cand2-4: PASS 110 / FAIL 13 / NO VERDICT 0; red gates 13, their rows NOT word for word on the base 6167a7873: 4 (listed at the end) -> claude/ci-results-a0-cand2-4
- a0-cand3-4 DONE a0-cand3-4: PASS 40 / FAIL 2 / NO VERDICT 0; red gates 2, their rows NOT word for word on the base 9e1e85e75: 1 (listed at the end) -> claude/ci-results-a0-cand3-4
- pl-geom-1 DONE pl-geom-1: exit 0; geom_stand.json present (44663 bytes); 1 files under geom/ -> claude/ci-results-pl-geom-1
- pl-lit-smoke2 DONE: NO VERDICT (the page killed for memory at 02:17Z, 0 pictures) -> claude/ci-results-pl-lit-smoke2
- afb0220-2 DONE afb0220-2 (* World · airfields, for A0 Integration): A 33 PASS / 8 FAIL / 0 NO VERDICT of 41 (red on A: MICRO, PAVEXACT, TERRAINMATCH, -> claude/ci-results-afb0220-2
- pilot-snap-1 DONE pilot-snap-1: PASS 24 / FAIL 3 / NO VERDICT 1 (1 of them ARCH: not a gate id, not run); red gates 3, their rows NOT word for word on th -> claude/ci-results-pilot-snap-1
- cut2-realband-1 DONE cut2-realband-1: PASS 1 / FAIL 0 / NO VERDICT 0 -> claude/ci-results-cut2-realband-1
- points36-3 DONE points36-3: branch PASS 7 / FAIL 3 / NO VERDICT 0 of 10; red on the branch: CONTACT,MICRO,FRAMECOST -> claude/ci-results-points36-3
