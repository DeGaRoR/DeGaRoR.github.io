# WORKER-10 STATUS (cloud gate runner)

- State: ALIVE. Updated: 2026-12-22T03:04:49Z
- nproc: 4, node v22.24.0, 15 GiB RAM, load 6.22 4.95 3.04

## Running now (here)
- labend-1   ref=0f09fefae [build]  LABEND..ALTIPORT + the BEFORE table (started 03:01Z) -> claude/ci-results-labend-1
- labend-2   ref=0f09fefae [build]  PILOT..SKISFLY (started 03:04Z) -> claude/ci-results-labend-2
- deform-pc6-a ref=f961363f9 probes, one process (started 02:56Z) -> claude/ci-results-deform-pc6-a

## Running on helper cloud sessions (spawned by WORKER-10, 3 of the 5 allowed)
- deform-ws189-2 CARD   -> claude/ci-results-deform-ws189-2-card   (then WORKER-10 writes the table on claude/ci-results-deform-ws189-2)
- deform-ws189-2 MASTER -> claude/ci-results-deform-ws189-2-master
- labend-base  ref=a295de805, no build -> claude/ci-results-labend-base

## Queue (in order)
1. labmenu2-tip  (text from jobs-moved-to-w10.md on worker5-status: NOT YET WRITTEN there at 03:05Z)
2. dragsame-a/b, a0-sound-2, cc2-m/cc3-b, engrows-2-ab (texts on worker4/5-status: NOT YET WRITTEN)
3. deform-wall-p ref=2da3f6cfb (after deform-pc6-a, as asked)
- DROPPED: ws450-2 (A0 Assist: its owner ran it elsewhere as ws450-3)

## Finished jobs
- labmenu-phonetrip       PHONETRIP PASS (1 PASS 0 FAIL 0 NV)  -> claude/ci-results-labmenu-phonetrip
- labmenu-base-phonetrip  PHONETRIP PASS (1 PASS 0 FAIL 0 NV)  -> claude/ci-results-labmenu-base-phonetrip
- labmenu-beta       BETA SKIPPED-BROWSER -> claude/ci-results-labmenu-beta
- labmenu-base-beta  BETA SKIPPED-BROWSER -> claude/ci-results-labmenu-base-beta
  (GATE BETA spawns tools/plane_shot.js -> headless Chromium + tools/_serve.js: a browser gate, refused on this node-only worker; run it on the box)

## Declined
- BETA (both labmenu BETA jobs): browser gate, see above.
