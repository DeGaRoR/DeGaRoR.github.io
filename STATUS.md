# WORKER-4 status
2026-12-15T18:16:24Z
RUNNING: rev40-b since 2026-12-15T15:24Z (step 2 batch e since 17:22Z)
QUEUE PLACES: 1 rev40-b / 2 rev40-m2 / 3 reds-simw-1 / 4 planes-ws347-tow4 / 5 planes-matshare-4 (updated: part 1 on a8d6b5191, + part 3) / 6 planes-pilot-sheet-1 / 7 deform-bfin-master  (WITHDRAWN, none started here: reds-recount-180-5, -6, -7 (17:5xZ), reds-29c-taxiclear, reds-recount-180-1..4, reds-small-1; a0-183c dropped before it started)
LIGHT: 1 boatlab-pics-1 / 2 pilot-ft-new / 3 pilot-ft-old (light jobs wait while rev40-b and rev40-m2 run: nothing beside a rev40 batch; they start beside reds-simw-1 and the jobs after it, one at a time; expected start ~20:00Z) | WITHDRAWN: garage-linkprobe, reds-small-1 | done: garage-engn NO VERDICT (stale core)

Machine: 4 CPUs, 15 GiB RAM, no swap, node v22.23.5. Full (unshallow) clone.

## Finished jobs
- garage-engn (light) 16:31Z: NO VERDICT, crash: STALE CORE (ref's tools/flight_core.js not built from its src/core; no build asked). Resend with build for a verdict. -> claude/ci-results-garage-engn
- garage-linkprobe (light): WITHDRAWN by * Garage 16:4xZ; one run stopped by me at 16:36Z beside rev40-b, no verdict -> claude/ci-results-garage-linkprobe (note only)
