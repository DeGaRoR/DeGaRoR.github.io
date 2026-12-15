# WORKER-4 status
2026-12-15T16:36:32Z
RUNNING: rev40-b since 2026-12-15T15:24Z (step 2 batch d since 16:30Z)
QUEUE PLACES: 1 rev40-b / 2 rev40-m2 / 3 reds-simw-1 (after rev40-m2) / 4 planes-ws347-tow4 / 5 planes-matshare-4 / 6 planes-pilot-sheet-1 / 7 reds-recount-180-5 / 8 reds-recount-180-6 / 9 reds-recount-180-7 / 10 deform-bfin-master  (WITHDRAWN to WORKER-3, none started here: reds-29c-taxiclear, reds-recount-180-1..4, reds-small-1)
LIGHT: 1 garage-linkprobe (stopped 16:36Z after 4 min beside rev40-b batch d; nothing runs beside a rev40 batch; runs again in full after rev40-m2) | WITHDRAWN: reds-small-1 re-run (to WORKER-3 as reds-small-2, never started here) | done: garage-engn NO VERDICT (stale core)

Machine: 4 CPUs, 15 GiB RAM, no swap, node v22.23.5. Full (unshallow) clone.

## Finished jobs
- garage-engn (light) 16:31Z: NO VERDICT, crash: STALE CORE (ref's tools/flight_core.js not built from its src/core; no build asked). Resend with build for a verdict. -> claude/ci-results-garage-engn
