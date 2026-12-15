# WORKER-4 status
2026-12-15T17:09:53Z
RUNNING: rev40-b since 2026-12-15T15:24Z (batch d, TOW running; driver paused after d so a0-183c goes next)
QUEUE PLACES: 1 a0-183c (a0-: first; starts when rev40-b batch d ends) / 2 rev40-b (batches e, f, step 3 after a0-183c) / 3 rev40-m2 / 4 reds-simw-1 / 5 planes-ws347-tow4 / 6 planes-matshare-4 / 7 planes-pilot-sheet-1 / 8 reds-recount-180-5 / 9 reds-recount-180-6 / 10 reds-recount-180-7 / 11 deform-bfin-master  (WITHDRAWN to WORKER-3, none started here: reds-29c-taxiclear, reds-recount-180-1..4, reds-small-1)
LIGHT: 1 boatlab-pics-1 (browser+Pillow present; waits: nothing runs beside a rev40 batch, so it runs beside the first non-rev40 job, reds-simw-1, if memory allows) | WITHDRAWN: garage-linkprobe, reds-small-1 | done: garage-engn NO VERDICT (stale core)

Machine: 4 CPUs, 15 GiB RAM, no swap, node v22.23.5. Full (unshallow) clone.

## Finished jobs
- garage-engn (light) 16:31Z: NO VERDICT, crash: STALE CORE (ref's tools/flight_core.js not built from its src/core; no build asked). Resend with build for a verdict. -> claude/ci-results-garage-engn
- garage-linkprobe (light): WITHDRAWN by * Garage 16:4xZ; one run stopped by me at 16:36Z beside rev40-b, no verdict -> claude/ci-results-garage-linkprobe (note only)
