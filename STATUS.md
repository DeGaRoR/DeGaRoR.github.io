# WORKER-4 status
2026-12-21T03:00:51Z
RUNNING: afb0220-2 since 02:20Z (step2a_A on A since 02:43Z)
QUEUE PLACES: 1 pilot-snap-1 (* A0 Assist, for REDS, the missing-pilot fix, "A0's priority for the first update": 27 gates on 9ee53b3aa, built; ARCH NOT RUN: not a gate id; then the red gates on the base fcc24a5eb; next after the running afb0220-2, ahead of everything queued. To put it in at afb0220-2's next step boundary instead, A0 Integration or A0 Assist can say NOW) / 2 a0-cand3-4 (* A0 Assist: release candidate a0-cand3 on fcc24a5eb, PLANT-CALM off by default; 14 lines, built, no build; then the red gates on the base 9e1e85e75; NEXT after a0-cand2-4, ahead of the others) / 3 afb0220-2 (* World · airfields for A0 Integration; replaces afb0220-1, dropped: 1 FRAMECOST alone on A ec535a04f then B 9e1e85e75 + counters, push; 2 41 gates on A in 3 groups --jobs=2, pushed after each (2c = afb0220-1's remaining 13); 3 reds on B; after a0-cand2-4, pl-geom-1 and pl-lit-smoke2) / 4 cut2-realband-1 (* A0 Assist: REALBAND alone on 9c8faf553, built; asked "after a0-cand3-4": placed by the order a0- / pl- / arrival, after the pl- jobs and afb0220-2, which came earlier; A0 Integration can reorder; after pilot-snap-1) / 5 reds-tyre-hunt-1 (A0 REDS via A0 · Assist, LOWEST priority: DMGTYRE bisect on b0a7d1e44, ~10-20 tries of ~6 min; alone; a later candidate job goes ahead between two tries)
LIGHT: CLOSED for band25-1 (alone); nothing queued

Machine: 4 CPUs, 15 GiB RAM, no swap, node v22.23.5. Full (unshallow) clone.

## Finished jobs
- pilot-f2-fly (light) done: fly_cub_w11_day|exit 0 fly_cub_mn_day|exit 0 fly_cub_w4_day|exit 0 fly_cub_w17_day|exit 0  -> claude/ci-results-pilot-f2-fly
- pilot-f2-roll (light) done: roll_cub_w11|exit 0  -> claude/ci-results-pilot-f2-roll
- pilot-least-new (light) done: fly_cub_w4|exit 0 fly_cub_mn|exit 0 fly_c172_w8|exit 0 finalclear|exit 1 fly_cub_w17|exit 0 onewayland|exit 0  -> claude/ci-results-pilot-least-new
- pilot-least-old (light) done: finalclear|exit 1  -> claude/ci-results-pilot-least-old
- pilot-finals (light) done: ground|exit 0 sweep|exit 0 fly_cub|exit 0 (fly c172, fly stol dropped) -> claude/ci-results-pilot-finals
- pilot-w11-old (light) done: cub|exit 0  -> claude/ci-results-pilot-w11-old
- pilot-bowl-final-page (light) done: run|exit 0 -> claude/ci-results-pilot-bowl-final-page
- pilot-roll70 (light) done: w11 completed 111 m, w17 completed 101 m, both exit 0, summary pushed -> claude/ci-results-pilot-roll70
- pilot-trunks (light) done: trunks exit 0, summary pushed -> claude/ci-results-pilot-trunks
- pilot-bvcut (light) done: _p_bv.sh exit 0, 5 flights landed on the strip, summary pushed -> claude/ci-results-pilot-bvcut
- pilot-trunks2 (light) done: trunks2 exit 0 (ft flight paused 8 s for it), summary pushed -> claude/ci-results-pilot-trunks2
- pilot-fill (light) done: fill exit 0 (ft flight paused 5.5 min for it), summary pushed -> claude/ci-results-pilot-fill
- deform-bfin-master: 13 FAIL, 55 PASS of 68 gates, no NO VERDICT (TAXICLEAR shard 0/4 rerun FAIL (2)); summary with the by-name compare to deform-bfin-card pushed -> claude/ci-results-deform-bfin-master
- pilot-drift1, pilot-drift2 DROPPED ~16:55Z on the owner's ask (never started); pilot-taxi-fix-3 DROPPED (never started), replaced by pilot-taxi-fix2-3
- pl-fcbis-7 done: FRAMECOST FAIL on all 4 refs (50d13c493 FAIL (10), 0aba98bf3 FAIL (11), 83ecc3f57 FAIL (2), e6f28a133 FAIL (2)); summary pushed -> claude/ci-results-pl-fcbis-7
- reds-derived187-4 WITHDRAWN ~17:30Z by A0 REDS (never started): reds-full-4 replaces it
- rev40-m2 STOPPED 17:40Z on A0 Integration's ask: batch a cut mid-run (TAKEOFF FAIL, LINEUP FAIL (6), 6 gates NO VERDICT); the rest dropped; PARTIAL pushed -> claude/ci-results-rev40-m2
- (19 Dec) the queue of 16 Dec was dropped at 17:40Z on A0 Integration's ask; nothing ran 16 Dec 17:40Z - 19 Dec 18:09Z
- ws365-3: WITHDRAWN by its owner * World at 21:18Z before it started; nothing run, nothing pushed
- pilot-nine-w1 + pilot-nine-w3: DROPPED by their owner * Pilot at 23:44Z before they started (the code they fly was replaced); nothing run, nothing pushed
- reds-full-4 DONE: REDS FULL 4 DONE: PASS 109 / FAIL 14 / NO VERDICT 0 -> claude/ci-results-reds-full-4
- engunits-ab-3-b DONE: step 3 PASS 21 / FAIL 7; all 7 red on master too (23 rows both, 0 only branch); 2 Lazair far views cut off -> claude/ci-results-engunits-ab-3-b
- a0-cand1-4 DONE: SS 112 / FAIL 11 / NO VERDICT 0; red rows not in reds-full (94d5db388): 0 (listed at the end) -> claude/ci-results-a0-cand1-4
- home30-3: SKIPPED at A0 Integration's order (~07:40Z, superseded by home30-4 before it started); nothing run, nothing pushed
- home30-nocalm: DROPPED by A0 Integration (~08:55Z) before it started (WORKER-2 runs those tables as home30-tex); home30-3 dropped too (superseded)
- a0-mown-1 DONE a0-mown-1: n 7 PASS / 2 FAIL / 0 NO VERDICT of 9 (red: LAWN, FRAMECOST); b not rerun (a0-whole-1); addition: corrected LAWN check PASS (row 5 ok), with mownK 0.1 FAIL (row 5 FAIL) -> claude/ci-results-a0-mown-1
- band25-1 DONE (old A 5da5ee51d steps 1-3; new A 3d403f4f7: n1 PREMRASTER/PREMCOOK/MICRO/SCENERYED FAIL, also red on B; STRIPINC PASS; RWYTREES shard 0 PASS on B; census A and B) -> claude/ci-results-band25-1
- home30-4 PUSHED (DONE: PASS 15 / FAIL 8 / NO VERDICT 0; STRIPWORKER and PAVEXACT red with a child killed for memory, see NOTES) -> claude/ci-results-home30-4
- home30-base: DROPPED by A0 Integration (~11:05Z) before it started, replaced by home30-5; home30-4 had already finished and was pushed whole
- a0-tf-1 DONE a0-tf-1: r 10 PASS / 1 FAIL / 0 NO VERDICT of 11 (red: FRAMECOST) -> claude/ci-results-a0-tf-1
- reds-quad-m-1 DONE reds-quad-m-1: PASS 0 / FAIL 3 / NO VERDICT 0 -> claude/ci-results-reds-quad-m-1
- reds-quad-f-1 DONE reds-quad-f-1: PASS 0 / FAIL 3 / NO VERDICT 0 -> claude/ci-results-reds-quad-f-1
13:18Z reds-quad-f-1 DONE: FAIL 3 (ENGCONFIG 4 rows, ROUTE 1 PASS/2 FAIL shards 3 rows, PILOTMATRIX 6 regressed); vs reds-quad-m-1: on both 13, only f 0, only m 3 (ENGCONFIG quad wings-level rows)
- a0-grow-1 DONE a0-grow-1: run1_r PASS / run2_m PASS / run3_r FAIL / run4_m PASS -> claude/ci-results-a0-grow-1
- home30-5 DONE home30-5: PASS 24 / FAIL 4 / NO VERDICT 0 of 28 (red: PATCHWORKER, SHADOWSKY, TERRAINMATCH, FRAMECOST) -> claude/ci-results-home30-5
- band25-2 DONE band25-2 (* World · airfields, for A0 Integration): A 4 PASS / 2 FAIL / 1 NO VERDICT of 8 (cut short: afb0220-1 replaces the rest) -> claude/ci-results-band25-2
- home30-6 DROPPED before it started (A0 Assist on A0 Integration's word ~15:50Z: WORKER-3's a0-next1-1 covers the same gates on 5705d1621); nothing run, no results branch
- pl-pairtime-1 DONE pl-pairtime-1: exit 0; 4 json, 12 png (from /tmp/pairtime, under out/) -> claude/ci-results-pl-pairtime-1
- a0-late-1 DONE (STOPPED after line 3) a0-late-1: line 3: PASS 25 / FAIL 5 / NO VERDICT 0 -> claude/ci-results-a0-late-1
- afb0220-1 DROPPED (the owner ~18:55Z: nothing of it ran; afb0220-2 takes its remaining gates) -> claude/ci-results-afb0220-1
- a0-cand2-4 DONE a0-cand2-4: PASS 110 / FAIL 13 / NO VERDICT 0; red gates 13, their rows NOT word for word on the base 6167a7873: 4 (listed at the end) -> claude/ci-results-a0-cand2-4
- a0-cand3-4 DONE a0-cand3-4: PASS 40 / FAIL 2 / NO VERDICT 0; red gates 2, their rows NOT word for word on the base 9e1e85e75: 1 (listed at the end) -> claude/ci-results-a0-cand3-4
- pl-geom-1 DONE pl-geom-1: exit 0; geom_stand.json present (44663 bytes); 1 files under geom/ -> claude/ci-results-pl-geom-1
- pl-lit-smoke2 DONE: NO VERDICT (the page killed for memory at 02:17Z, 0 pictures) -> claude/ci-results-pl-lit-smoke2
