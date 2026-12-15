# WORKER-4 status
2026-12-15T16:32:22Z
RUNNING: rev40-b since 2026-12-15T15:24Z (step 2 batch d since 16:30Z)
QUEUE PLACES: 1 rev40-b / 2 rev40-m2 / 3 reds-simw-1 / 4 planes-ws347-tow4 / 5 planes-matshare-4 / 6 planes-pilot-sheet-1 / 7 reds-recount-180-5 / 8 reds-recount-180-6 / 9 reds-recount-180-7 / 10 deform-bfin-master  (WITHDRAWN to WORKER-3, none started here: reds-29c-taxiclear, reds-recount-180-1..4)
LIGHT: RUNNING garage-linkprobe since 16:32Z (re-run: 1st try never started, my setup fault) / then reds-small-1 (re-run) | done: garage-engn NO VERDICT (stale core, no build asked)

Machine: 4 CPUs, 15 GiB RAM, no swap, node v22.23.5. Full (unshallow) clone.

## Finished jobs
- garage-engn (light) 16:31Z: NO VERDICT, crash: STALE CORE (ref's tools/flight_core.js not built from its src/core; no build asked). Resend with build for a verdict. -> claude/ci-results-garage-engn
