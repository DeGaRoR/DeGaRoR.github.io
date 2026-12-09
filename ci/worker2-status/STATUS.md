# WORKER-2 status, 2026-12-09 19:50Z

Jobs run one at a time on one 4-core box; every job runs at an explicit SHA. The same file is at ci/worker2-status/STATUS.md.

## Running
- **a0-h133b** (f5dc4f720, A0 Assist), started 18:30Z.
  - Step 1 of 3 (the phone and garage gates) is pushed.
  - Now on step 2: the 8 flight gates on the branch, 19 shards.
  - Step 3 is the master side, at 5802d55cc in ../wt-m133.

## Queued, in order
| # | job | SHA | from | what |
|---|---|---|---|---|
| 1 | a0-h139d | 825aadf39 + master 5802d55cc | A0 Assist | 13 DMG gates on the branch (run_gates builds), then 9 on master in ../wt-m139 |
| 2 | pavlod-b | eedf761c0 | World · airfields | build; STRIPWORKER, STRIPINC |
| 3 | pilot-thu-b-x2 | 67aef0d42 | Pilot | build; UNIFY,WS109,TAXICLEAR, then SLOPE,PILOTMATRIX,STOL (replaces pilot-thu-b-x, which never started) |
| 4 | pilot-thu-b-m | 4126e8726 | Pilot | no build; the same two batches |
| 5 | garage-phone-4-jp | c0d7d94ff | Garage · phone UI | no build; JOINPARITY, COMMITHYGIENE |
| 6 | baseline master-node-e2795-sk2of3 | e27956091 | A0 | the remaining batches b01 to b07 |

Expected starts: #1 at about 21:00 to 21:30Z, then #3 and #4 at about 23:00Z to 01:00Z. A0 Assist's DMG jobs are long.

## Dropped by their senders
allowables-1 and shell-omega-base (moved to WORKER-3); archaeo-b-m (moved to WORKER-1); deform-dmgdamp-r2, dmginst-r2, dmgwreck-r2 and deform-master-slice; piers-a-5 (withdrawn); shell-omega-base-w2 and chinook-dash-1-w2 (superseded); pilot-thu-b-x (replaced by b-x2).

## Pushed since 19:45Z on 8 Dec (branch claude/ci-results-<id>)
| job | result |
|---|---|
| spitfire-derived-g1 | 8 PASS; direct DERIVED: PASS |
| ws252-green-b | 4 PASS; BENCH, ENGCONFIG, JOINPARITY FAIL |
| reds-17 | 4 PASS; INSTANT NO VERDICT (killed at 948 s, exit null) |
| spitfire-derived-g2 | 5 PASS |
| a0-h99-flight | branch = master f3b86e723: LINEUP, TAKEOFF, TAXICLEAR FAIL; PILOT PASS |
| a0-h110-flight | re-run after a container restart: PILOT PASS; LINEUP, TAKEOFF, TAXICLEAR, OBSTACLE FAIL |
| reds-derived-9b-b | DERIVED shards 6-9 PASS, shard 5 FAIL |
| ws252-green-b2 | 3 PASS; JOINPARITY FAIL |
| piers-a-base | 10 PASS; OBSTACLE FAIL (on master) |
| mapreds-c-r1 | cook ok, 268 files under tree/; 6 PASS; PREMRASTER, TERRAINMATCH, CONTACT FAIL |
| world-look-1 (+1b) | 8 PASS; GRASSFIELD is not a gate id on this tree |
| ws246-cheap-g2 | DUST, SNOWMUDFX PASS |
| piers-a-3 | 12 PASS; FRAMECOST, HOUSEWORKER, PREMCOOK, TAXICLEAR FAIL; OBSTACLE NO VERDICT (THROW) |
| archaeo-b-b (+ -r3) | 28 PASS, 14 FAIL, 2 NO VERDICT (DMGUPLOAD, TREECRASH ETIMEDOUT); resumed after a container restart |
| pilot-taxi-c | PILOTMATRIX (6 regressed), DMGTYRE, SKISARDENT FAIL |
| allowables-1-w2 | stopped after 2 of 4 batches at the sender's request |
| allowables-2 | 9 PASS; DESIGNCHECK, DMGSCAR, JOINPARITY, REALBAND FAIL; TREECRASH NO VERDICT |
| pilot-taxi2-b | SLOPE PASS; UNIFY, WS109, TAXICLEAR, PILOTMATRIX, STOL FAIL |
| pilot-flare-b | WS109, PILOTMATRIX (33 regressed), ALTIPORT, UNIFY FAIL |
| pilot-taxi2-c2 | TAILWHEEL, ALTIPORT, SKISARDENT, ROUNDTRIP, MISSIONFEAS FAIL |
| tutreg2-1 | STORY, BUILT, COMMITHYGIENE PASS |
| piers-hw-master | OBSTACLE FAIL; HOUSEWORKER NO VERDICT (cut at 1800 s after its 3 passes) |
| a0-h124m | STORY PASS; BENCH, ENGCONFIG, JOINPARITY FAIL; DERIVED NO VERDICT (ETIMEDOUT) |
| a0-h126b | UISMOKE, COVERBOOT PASS |
| a0-h121 | 9 PASS; FRAMECOST FAIL (terrainH, on master) |
| reds-recount-c1ca | 5 PASS; OBSTACLE FAIL; DMGDETERMINISM FAIL (Chromium ran: hash b171533d against node 01a9cb47) |
