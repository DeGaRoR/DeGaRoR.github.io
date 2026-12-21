# WORKER-4 status
2026-12-21T21:07:27Z
RUNNING: planes-cabin-1-a since 18:43Z (20 gates, --jobs=2; Planes' queued jobs reordered at their ask, other lanes keep their places)
QUEUE PLACES: 1 planes-cabin-1-a2 (* Planes; 0c01992e5, 21 gates with BOATLAB) / 2 ws364-q-1 (* World; branch 5357a73d7 + master 6167a7873, built) / 3 planes-cabin-1-m (* Planes; master 6167a7873, 19 gates with BOATLAB) / 4 planes-genfuel-3 (* Planes; 7d059d2eb, 14 gates) / 5 planes-reds-m (* Planes; master 6167a7873, 12 gates) / 6 planes-derived-3 (* Planes; 9d6fcd80b, 12 gates) / 7 planes-openorder-1 (* Planes; 9adc3de2f, 9 gates) / 8 reds-wd-1 (for * A0 REDS via * A0 Assist; waterdamp 4+4, cand3 vs base) / 9 redsmap-1 (* World; branch 14fa888eb + base 9e1e85e75, built; World asked after ws364-q-1, arrival order puts it here) / 10 ws395-smoke (* World · water; software-browser smoke of _ws395_rig.js on c672d210a, up to 60 min) / 11 engrows-2-ab (from * Engine Rows via A0 Integration, replaces engrows-2-bench; A 2d6a7ac09 vs B master 28eb53644, built; 2 checks + 132 gates each, --jobs=3) / 12 width-c7-1 (* A0 Assist, fast-track hotfix asked NEXT: arrival order puts it here, as its id is not a0- and only A0 Integration orders the queue; 5 gates on e72cf5f28)
LIGHT: closed while a heavy job runs (no light jobs queued)

Machine: 4 CPUs, 15 GiB RAM, no swap, node v22.23.5. Full (unshallow) clone.

## Finished jobs
- pilot-snap-1 DONE pilot-snap-1: PASS 24 / FAIL 3 / NO VERDICT 1 (1 of them ARCH: not a gate id, not run); red gates 3, their rows NOT word for word on th -> claude/ci-results-pilot-snap-1
- cut2-realband-1 DONE cut2-realband-1: PASS 1 / FAIL 0 / NO VERDICT 0 -> claude/ci-results-cut2-realband-1
- points36-3 DONE points36-3: branch PASS 7 / FAIL 3 / NO VERDICT 0 of 10; red on the branch: CONTACT,MICRO,FRAMECOST -> claude/ci-results-points36-3
- reds-tyre-hunt-1 DONE: 31 tries (3 PASS / 8 FAIL / 20 NO VERDICT, check crash), no single first bad commit: taxi turn 9 candidates (12-13 Oct), Cub roll-out 13 (G2640, 11-13 Oct) -> claude/ci-results-reds-tyre-hunt-1
- a0-cand5-3 a0-cand5-3 on 1f6d12a7f: PASS 8 / FAIL 0 / NO VERDICT 0 of 8 -> claude/ci-results-a0-cand5-3
- a0-cand6-1 DONE on 61b171d2d: PASS 5 / FAIL 2 / NO VERDICT 0 of 7; red: FRAMECOST,ROUNDTRIP; the two cessna onBeforeRender rows GONE; every red row word for word on cand3 -> claude/ci-results-a0-cand6-1
- a0-cand7-3 DONE on 28eb53644: PASS 5 / FAIL 1 / NO VERDICT 0 of 6; red: FRAMECOST; FRAMECOST 15 rows all same as cand6, 0 NOT on cand6 -> claude/ci-results-a0-cand7-3
- points36-on-1 DONE: branch 5854483da PASS 7 / FAIL 3 / NO VERDICT 0; parent 0214ef252 PASS 7 / FAIL 3 / NO VERDICT 0; red: CONTACT,MICRO,FRA; every red row on both sides word for word (0 only on either) -> claude/ci-results-points36-on-1
