# WORKER-4 status
2026-12-16T16:58:36Z
RUNNING: rev40-m2 since 16:58Z (batch a since 16:58Z)
QUEUE PLACES: 1 rev40-m2 / 2 reds-derived187-4 (A0 REDS; before any reds-full) / 3 cars-shape-1 (World · map reds; step 4 only: steps 1-3 withdrawn, step 5 an empty log) / 4 planes-pilot-sheet-2 (* Planes; no hurry) [all Pilot jobs stop at 22:00Z on the owner's ask, partials pushed]  (WITHDRAWN, none started here: pilot-drift1, pilot-drift2 (Pilot ~16:55Z: the box flies them), pilot-taxi-fix-3 (Pilot ~16:55Z: replaced by pilot-taxi-fix2-3), pl-housebc-1, pl-housebc-2 (replaced by pl-housebc-3), planes-hide-a, planes-hide-m, reds-simw-1, pl-foldwarm-1 (replaced), planes-matshare-4 (to WORKER-3), reds-recount-180-1..7, reds-29c-taxiclear, reds-small-1, edges-hand-3 (World · map reds ~11:45Z: runs on the box); a0-183c dropped before it started)
LIGHT: NONE RUNNING (light lane closed by pl-fcbis-7, rev40-m2, reds-derived187-4: alone) | queue after it: pilot-taxi-fix2-3 / pilot-taxi-live-3 / pilot-ft-new2 rest / pilot-ft-old2 / poses c172 w11 x2 / boatlab-pics-2 | done: pilot-w11-new, boatlab-pics-1; garage-engn NO VERDICT | STOPPED on the owner's ask 03:43Z: pilot-ft-new2 'poses c172 w11' (partial log pushed; runs again at the end) | WITHDRAWN/REPLACED: pilot-ft-new full re-run, pilot-ft-old (-> -new2/-old2), garage-linkprobe, reds-small-1 | then: boatlab-pics-2

Machine: 4 CPUs, 15 GiB RAM, no swap, node v22.23.5. Full (unshallow) clone.

## Finished jobs
- rev40-b DONE 21:00Z: RED PREMRASTER PREMCOOK SCENERYED TOW LINEUP TAKEOFF TAXICLEAR DESTTO RWYTREES CONTACT TERRAINMATCH (cut shards re-run directly, all got verdicts); 29 PASS -> claude/ci-results-rev40-b
- garage-engn (light) 16:31Z: NO VERDICT, crash: STALE CORE (ref's tools/flight_core.js not built from its src/core; no build asked). Resend with build for a verdict. -> claude/ci-results-garage-engn
- garage-linkprobe (light): WITHDRAWN by * Garage 16:4xZ; one run stopped by me at 16:36Z beside rev40-b, no verdict -> claude/ci-results-garage-linkprobe (note only)
- pl-foldwarm-2 DONE: ROUNDTRIP FAIL (5) on both cand 522521dd4 and base 2d66eb3ff, same rows; first-40-frames links cand 1/0/0, base 3/0/0 -> claude/ci-results-pl-foldwarm-2
- eastpoint-1 DONE 22:0xZ: CONTACT FAIL, TERRAINMATCH FAIL (both red on master a0c0713c1 too; by name 21 on both, 0 only branch, 2 only master); PAVEMENT PAVEXACT PATCHWORKER PASS -> claude/ci-results-eastpoint-1
- boatlab-pics-1 (light) done: thumbs 0, heroes 0, look 1 -> claude/ci-results-boatlab-pics-1
- day-air-1 DONE 23:54Z: SIMWORKER-EDGES FAIL (4), 3b SIMDIVERGE FAIL (3); the other 11 gates PASS; step 6 drift exit 0 -> claude/ci-results-day-air-1
- pilot-w11-new (light) done: cub exit 0 -> claude/ci-results-pilot-w11-new
- a0-185d: side b done 02:36Z, side m moved to WORKER-1/3 (summary being written) -> claude/ci-results-a0-185d
- a0-185d DONE 02:36Z (side b only; side m moved to WORKER-1/3): CLIMATE PASS, PILOT PASS (3 shards), TAKEOFF FAIL (1: turn-around cub East Point) -> claude/ci-results-a0-185d
- pilot-alti2 (light) done: exit 0 -> claude/ci-results-pilot-alti2
- pilot-bowl (light) done: exit 0 -> claude/ci-results-pilot-bowl
- pilot-alti3 (light) done: exit 0 -> claude/ci-results-pilot-alti3
- pilot-alti4 (light) done: exit 0 -> claude/ci-results-pilot-alti4
- pilot-finals2 (light) done: fly_cub_w4|exit 0 fly_cub_w17|exit 0 fly_cub_mn_strip|exit 0  -> claude/ci-results-pilot-finals2
- pilot-bowl1 (light) done: fly_cub_w11|exit 0  -> claude/ci-results-pilot-bowl1
- pilot-bowl3 (light) done: fly_cub_w11|exit 0  -> claude/ci-results-pilot-bowl3
- pilot-since: partial run (stopped, then dropped by the owner) -> claude/ci-results-pilot-since
- pose-hold-1: runs done 05:42Z (summary being written) -> claude/ci-results-pose-hold-1
- pose-hold-1 DONE 05:42Z: summary -> claude/ci-results-pose-hold-1 (step 10 all PASS; step 7 DMGSETTLE, DMGLOOK FAIL; step7_master stopped on A0's ask)
- pl-housebc-3 DONE 05:5xZ: GFX FAIL (1), ASSETS FAIL (1), 10 PASS; FRAMECOST FAIL (16) = hotfix 185 rows -> claude/ci-results-pl-housebc-3
- pl-housebc-3 DONE 05:5xZ: GFX FAIL (1), ASSETS FAIL (1), 10 PASS; FRAMECOST FAIL (16) = hotfix 185 rows -> claude/ci-results-pl-housebc-3
- pl-foldwarm-3 DONE 06:4xZ: ROUNDTRIP CAND FAIL (4) vs BASE FAIL (5) (first-40 links 0/0/0 vs 3/0/0); BOOT, HWCOV, PROGRAMS, SHADOWSKY PASS -> claude/ci-results-pl-foldwarm-3
- planes-ws347-tow4 DONE 07:25Z: 8 runs, GATE TOW FAIL each (ALTIPORT row), PERF rows in summary -> claude/ci-results-planes-ws347-tow4
- pl-foldwarm-4 DONE 07:56Z: ROUNDTRIP CAND FAIL (2) / BASE FAIL (3); first-40 links CAND 0/0/0 ok, BASE 3/0/0; SHEDSHADOW 2 FAIL (CAND), 4 others PASS; FRAMECOST FAIL (16) both, same rows
- pilot-least-h3 (light) done: finalclear|exit 1 onewayland|exit 0  -> claude/ci-results-pilot-least-h3
- pilot-w8-live (light) done: fly_c172_w8_away|exit 0  -> claude/ci-results-pilot-w8-live
- pilot-bowl5 (light) done: fly_c172_w11|exit 0 fly_cub_w11_day|exit 0  -> claude/ci-results-pilot-bowl5
- edges-hand-2 DONE 08:39Z: step1 cessna SIMWORKER-EDGES FAIL (2), step2 cars_study exit 0 (study.json), step3 cub SIMWORKER-EDGES PASS -> claude/ci-results-edges-hand-2
- edges-hand-2 DONE 08:39Z: step1 cessna SIMWORKER-EDGES FAIL (2), step2 cars_study exit 0 (study.json), step3 cub SIMWORKER-EDGES PASS -> claude/ci-results-edges-hand-2
- pilot-bowl6 (light) done: fly_cub_w11_day|exit 0  -> claude/ci-results-pilot-bowl6
- pl-foldwarm-5 DONE 08:49Z: ROUNDTRIP FAIL (2), same 2 rows and numbers as fw4 CAND; first-40 links 0/0/0 ok; ASSETS, PROGRAMS, MATLIB, BOOT, SHADOWSKY, HWCOV PASS -> claude/ci-results-pl-foldwarm-5
- planes-pilot-sheet-1 DONE 08:52Z: plane_shot exit 0, probe decoded per key (ch20, ch01, ch02, ch22, ch42, remy; PNGs) -> claude/ci-results-planes-pilot-sheet-1
- pilot-bowl7 (light) done: fly_cub_w11_day|exit 0 fly_cub_w17|exit 0 fly_beaver_w11|exit 0 finalclear|exit 1  -> claude/ci-results-pilot-bowl7
- pavexit-pavement-1 DONE 09:16Z: GATE PAVEMENT: PASS on 5c3501d37 (pave-exit-2-w) -> claude/ci-results-pavexit-pavement-1
- a0-191p DONE 09:56Z: BUILT, COMMITHYGIENE, BOOT, UISMOKE, SIMWORKER, SIMWORKER-START, ONEWAYLAND all PASS on b77882efe -> claude/ci-results-a0-191p
- pilot-bowl8 (light) done: slopes|exit 0 fly_cub_w17_day|exit 0 fly_cub_w17|STOPPED (owner ~10:00Z), no exit code  -> claude/ci-results-pilot-bowl8
- pilot-circ-new (light) done: circ_cub_w11_a|exit 0 circ_cub_w11_b|exit 0 circ_cub_w17|exit 0  -> claude/ci-results-pilot-circ-new
- a0-192a DONE 11:12Z: step1 8 gates PASS; FRAMECOST FAIL (16) = a0-189b's 16 rows; ROUNDTRIP FAIL (2) known, links 0/0/0; SHEDSHADOW 2 FAIL known (9); nothing to m -> claude/ci-results-a0-192a
- pilot-f2b (light) done: finalclear|exit 1 circ_stol_w11|exit 0 circ_cub_w11|exit 0 circ_jodel_w11|exit 0  -> claude/ci-results-pilot-f2b
- pilot-f2-fly (light) done: fly_cub_w11_day|exit 0 fly_cub_mn_day|exit 0 fly_cub_w4_day|exit 0 fly_cub_w17_day|exit 0  -> claude/ci-results-pilot-f2-fly
- pilot-f2-roll (light) done: roll_cub_w11|exit 0  -> claude/ci-results-pilot-f2-roll
- pilot-least-new (light) done: fly_cub_w4|exit 0 fly_cub_mn|exit 0 fly_c172_w8|exit 0 finalclear|exit 1 fly_cub_w17|exit 0 onewayland|exit 0  -> claude/ci-results-pilot-least-new
- pilot-least-old (light) done: finalclear|exit 1  -> claude/ci-results-pilot-least-old
- pilot-finals (light) done: ground|exit 0 sweep|exit 0 fly_cub|exit 0 (fly c172, fly stol dropped) -> claude/ci-results-pilot-finals
- pilot-w11-old (light) done: cub|exit 0  -> claude/ci-results-pilot-w11-old
- pilot-bowl-final-page (light) done: run|exit 0 -> claude/ci-results-pilot-bowl-final-page
- pilot-roll70 (light) done: w11 completed 111 m, w17 completed 101 m, both exit 0, summary pushed -> claude/ci-results-pilot-roll70
- pilot-trunks (light) done: trunks exit 0, summary pushed -> claude/ci-results-pilot-trunks
- pilot-bvcut (light) done: _p_bv.sh exit 0, 5 flights landed on the strip, summary pushed -> claude/ci-results-pilot-bvcut
- pilot-trunks2 (light) done: trunks2 exit 0 (ft flight paused 8 s for it), summary pushed -> claude/ci-results-pilot-trunks2
- pilot-fill (light) done: fill exit 0 (ft flight paused 5.5 min for it), summary pushed -> claude/ci-results-pilot-fill
- deform-bfin-master: 13 FAIL, 55 PASS of 68 gates, no NO VERDICT (TAXICLEAR shard 0/4 rerun FAIL (2)); summary with the by-name compare to deform-bfin-card pushed -> claude/ci-results-deform-bfin-master
- pilot-drift1, pilot-drift2 DROPPED ~16:55Z on the owner's ask (never started); pilot-taxi-fix-3 DROPPED (never started), replaced by pilot-taxi-fix2-3
- pl-fcbis-7 done: FRAMECOST FAIL on all 4 refs (50d13c493 FAIL (10), 0aba98bf3 FAIL (11), 83ecc3f57 FAIL (2), e6f28a133 FAIL (2)); summary pushed -> claude/ci-results-pl-fcbis-7
