# WORKER-10 STATUS (cloud gate runner)

- State: ALIVE, running. Updated: 2026-12-22T02:57:09Z
- nproc: 4, node v22.24.0, 15 GiB RAM. Full clone ready (origin/master 28eb53644).

## Running now
- labmenu-phonetrip       ref=c6f87192a  --only=PHONETRIP  (started 02:54Z)  -> claude/ci-results-labmenu-phonetrip
- labmenu-base-phonetrip  ref=a295de805  --only=PHONETRIP  (started 02:54Z, side by side with the card) -> claude/ci-results-labmenu-base-phonetrip
- deform-pc6-a            ref=f961363f9 (claude/deform-probes-2212) probes, one process, spare core (started 02:56Z) -> claude/ci-results-deform-pc6-a
- deform-ws189-2: handed to two helper cloud sessions (spawned by WORKER-10 under the user's allowance), one per side:
    CARD   -> claude/ci-results-deform-ws189-2-card   (session_01RorUqJLK2c1n6R521EN6BW)
    MASTER -> claude/ci-results-deform-ws189-2-master (session_01RorUqJJabyvFBURAMmjCsd)
  WORKER-10 then writes the CARD | MASTER table on claude/ci-results-deform-ws189-2.

## Queue (in order)
1. labmenu2-tip        (text from jobs-moved-to-w10.md on worker5-status: NOT YET WRITTEN there at 02:57Z)
2. dragsame-a/b, a0-sound-2, cc2-m/cc3-b, engrows-2-ab (texts on worker4/5-status: NOT YET WRITTEN)
3. deform-wall-p       ref=2da3f6cfb (after deform-pc6-a, as asked)
- HELD: ws450-2 (claude/planes-firstcub ca9fd071e) until its owner confirms the text and WORKER-1 has not started it.

## Finished jobs
- labmenu-beta       BETA SKIPPED-BROWSER (0 PASS 0 FAIL 0 NV 1 SKIPPED) -> claude/ci-results-labmenu-beta
- labmenu-base-beta  BETA SKIPPED-BROWSER (0 PASS 0 FAIL 0 NV 1 SKIPPED) -> claude/ci-results-labmenu-base-beta
  (GATE BETA spawns tools/plane_shot.js -> headless Chromium + tools/_serve.js: a browser gate, refused on this node-only worker; run it on the box)

## Declined
- BETA (both labmenu BETA jobs): browser gate, see above.
