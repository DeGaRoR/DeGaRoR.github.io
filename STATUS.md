# WORKER-4 status
2026-12-21T05:55:01Z
RUNNING: cut2-realband-1 since 05:50Z (REALBAND alone on 9c8faf553)
QUEUE PLACES: 1 points36-3 (* World, "after your current places, no hurry": branch 242bf105d [build] 10 gates --jobs=1, master 6167a7873 [build] 5 gates, then FRAMECOST with PAVMEM_Q=pav36=1; ahead of the hunt only because the hunt asked to be lowest) / 2 reds-tyre-hunt-1 (A0 REDS via A0 · Assist, LOWEST priority: DMGTYRE bisect on b0a7d1e44, ~10-20 tries of ~6 min; alone; a later candidate job goes ahead between two tries)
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
