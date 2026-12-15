# WORKER-4 status
2026-12-15T20:20:44Z
RUNNING: rev40-b since 2026-12-15T15:24Z (cut shards, no timer: RWYTREES --shard=0/4 since 20:20Z)
QUEUE PLACES: 1 rev40-b (cut shards running) / 2 pl-foldwarm-2 (replaces pl-foldwarm-1, which never started here) / 3 rev40-m2 / 4 reds-simw-1 / 5 planes-ws347-tow4 / 6 planes-pilot-sheet-1 / 7 deform-bfin-master  (WITHDRAWN, none started here: pl-foldwarm-1 (replaced), planes-matshare-4 (to WORKER-3), reds-recount-180-1..7, reds-29c-taxiclear, reds-small-1; a0-183c dropped before it started)
LIGHT: 1 boatlab-pics-1 / 2 pilot-ft-new / 3 pilot-ft-old (light jobs wait while rev40-b and rev40-m2 run: nothing beside a rev40 batch; they start beside reds-simw-1 and the jobs after it, one at a time; expected start ~20:00Z) | WITHDRAWN: garage-linkprobe, reds-small-1 | done: garage-engn NO VERDICT (stale core)

Machine: 4 CPUs, 15 GiB RAM, no swap, node v22.23.5. Full (unshallow) clone.

## Finished jobs
- garage-engn (light) 16:31Z: NO VERDICT, crash: STALE CORE (ref's tools/flight_core.js not built from its src/core; no build asked). Resend with build for a verdict. -> claude/ci-results-garage-engn
- garage-linkprobe (light): WITHDRAWN by * Garage 16:4xZ; one run stopped by me at 16:36Z beside rev40-b, no verdict -> claude/ci-results-garage-linkprobe (note only)
