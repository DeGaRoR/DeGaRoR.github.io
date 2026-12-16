# WORKER-4 status
2026-12-16T02:17:52Z
RUNNING: a0-185d since 00:47Z (side b @ d59bd52bf: TAKEOFF,PILOT,CLIMATE since 00:47Z)
QUEUE PLACES: 1 a0-185d (running side b only; side m moved to WORKER-1/3; started 00:47Z after a full-disk failure, my fault) / 2 pose-hold-1 (all 7 steps on acdee2bdd) / 3 pl-foldwarm-3 / 4 planes-ws347-tow4 / 5 planes-pilot-sheet-1 / 6 deform-bfin-master / 7 rev40-m2 (end)  (WITHDRAWN, none started here: planes-hide-a, planes-hide-m, reds-simw-1, pl-foldwarm-1 (replaced), planes-matshare-4 (to WORKER-3), reds-recount-180-1..7, reds-29c-taxiclear, reds-small-1; a0-183c dropped before it started)
LIGHT: RUNNING pilot-ft-new since 22:15Z (build + _p_ft.sh) | queue after it: pilot-ft-old / pilot-bvcut | WITHDRAWN: garage-linkprobe, reds-small-1 | done: garage-engn NO VERDICT (stale core) | then (in Pilot's place): pilot-w11-new, pilot-w11-old before pilot-ft-old; boatlab-pics-2 last

Machine: 4 CPUs, 15 GiB RAM, no swap, node v22.23.5. Full (unshallow) clone.

## Finished jobs
- rev40-b DONE 21:00Z: RED PREMRASTER PREMCOOK SCENERYED TOW LINEUP TAKEOFF TAXICLEAR DESTTO RWYTREES CONTACT TERRAINMATCH (cut shards re-run directly, all got verdicts); 29 PASS -> claude/ci-results-rev40-b
- garage-engn (light) 16:31Z: NO VERDICT, crash: STALE CORE (ref's tools/flight_core.js not built from its src/core; no build asked). Resend with build for a verdict. -> claude/ci-results-garage-engn
- garage-linkprobe (light): WITHDRAWN by * Garage 16:4xZ; one run stopped by me at 16:36Z beside rev40-b, no verdict -> claude/ci-results-garage-linkprobe (note only)
- pl-foldwarm-2 DONE: ROUNDTRIP FAIL (5) on both cand 522521dd4 and base 2d66eb3ff, same rows; first-40-frames links cand 1/0/0, base 3/0/0 -> claude/ci-results-pl-foldwarm-2
- eastpoint-1 DONE 22:0xZ: CONTACT FAIL, TERRAINMATCH FAIL (both red on master a0c0713c1 too; by name 21 on both, 0 only branch, 2 only master); PAVEMENT PAVEXACT PATCHWORKER PASS -> claude/ci-results-eastpoint-1
- boatlab-pics-1 (light) done: thumbs 0, heroes 0, look 1 -> claude/ci-results-boatlab-pics-1
- day-air-1 DONE 23:54Z: SIMWORKER-EDGES FAIL (4), 3b SIMDIVERGE FAIL (3); the other 11 gates PASS; step 6 drift exit 0 -> claude/ci-results-day-air-1
