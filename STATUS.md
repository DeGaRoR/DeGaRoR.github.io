# WORKER-4 status
2026-12-15T21:47:21Z
RUNNING: eastpoint-1 since 21:16Z (step 3: CONTACT on master a0c0713c1 since 21:47Z)
QUEUE PLACES: 1 eastpoint-1 (running) / 2 rev40-m2 / 3 planes-ws347-tow4 / 4 planes-pilot-sheet-1 / 5 deform-bfin-master  (WITHDRAWN, none started here: reds-simw-1 (21:2xZ), pl-foldwarm-1 (replaced), planes-matshare-4 (to WORKER-3), reds-recount-180-1..7, reds-29c-taxiclear, reds-small-1; a0-183c dropped before it started)
LIGHT: 1 boatlab-pics-1 / 2 pilot-ft-new / 3 pilot-ft-old / 4 pilot-bvcut  -- NONE STARTED YET: eastpoint-1, rev40-m2 and planes-ws347-tow4 each asked to run alone; light jobs start beside planes-pilot-sheet-1 / deform-bfin-master, one at a time | WITHDRAWN: garage-linkprobe, reds-small-1 | done: garage-engn NO VERDICT (stale core)

Machine: 4 CPUs, 15 GiB RAM, no swap, node v22.23.5. Full (unshallow) clone.

## Finished jobs
- rev40-b DONE 21:00Z: RED PREMRASTER PREMCOOK SCENERYED TOW LINEUP TAKEOFF TAXICLEAR DESTTO RWYTREES CONTACT TERRAINMATCH (cut shards re-run directly, all got verdicts); 29 PASS -> claude/ci-results-rev40-b
- garage-engn (light) 16:31Z: NO VERDICT, crash: STALE CORE (ref's tools/flight_core.js not built from its src/core; no build asked). Resend with build for a verdict. -> claude/ci-results-garage-engn
- garage-linkprobe (light): WITHDRAWN by * Garage 16:4xZ; one run stopped by me at 16:36Z beside rev40-b, no verdict -> claude/ci-results-garage-linkprobe (note only)
- pl-foldwarm-2 DONE: ROUNDTRIP FAIL (5) on both cand 522521dd4 and base 2d66eb3ff, same rows; first-40-frames links cand 1/0/0, base 3/0/0 -> claude/ci-results-pl-foldwarm-2
