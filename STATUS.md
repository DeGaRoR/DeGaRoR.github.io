# WORKER-4 status
2026-12-15T22:02:21Z
RUNNING: day-air-1 since 22:02Z (setup + build)
QUEUE PLACES: 1 eastpoint-1 (running) / 2 day-air-1 / 3 planes-ws347-tow4 / 4 planes-pilot-sheet-1 / 5 rev40-m2 (moved back by its owner) / 6 deform-bfin-master  (WITHDRAWN, none started here: reds-simw-1, pl-foldwarm-1 (replaced), planes-matshare-4 (to WORKER-3), reds-recount-180-1..7, reds-29c-taxiclear, reds-small-1; a0-183c dropped before it started)
LIGHT: 1 boatlab-pics-1 / 2 pilot-ft-new / 3 pilot-ft-old / 4 pilot-bvcut -- NONE STARTED YET; the lane opens beside day-air-1, planes-pilot-sheet-1 and deform-bfin-master (a light step that is running is let finish before an alone job starts) | WITHDRAWN: garage-linkprobe, reds-small-1 | done: garage-engn NO VERDICT (stale core)

Machine: 4 CPUs, 15 GiB RAM, no swap, node v22.23.5. Full (unshallow) clone.

## Finished jobs
- rev40-b DONE 21:00Z: RED PREMRASTER PREMCOOK SCENERYED TOW LINEUP TAKEOFF TAXICLEAR DESTTO RWYTREES CONTACT TERRAINMATCH (cut shards re-run directly, all got verdicts); 29 PASS -> claude/ci-results-rev40-b
- garage-engn (light) 16:31Z: NO VERDICT, crash: STALE CORE (ref's tools/flight_core.js not built from its src/core; no build asked). Resend with build for a verdict. -> claude/ci-results-garage-engn
- garage-linkprobe (light): WITHDRAWN by * Garage 16:4xZ; one run stopped by me at 16:36Z beside rev40-b, no verdict -> claude/ci-results-garage-linkprobe (note only)
- pl-foldwarm-2 DONE: ROUNDTRIP FAIL (5) on both cand 522521dd4 and base 2d66eb3ff, same rows; first-40-frames links cand 1/0/0, base 3/0/0 -> claude/ci-results-pl-foldwarm-2
- eastpoint-1: runs done 22:02Z (summary being written) -> claude/ci-results-eastpoint-1
