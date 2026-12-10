# WORKER-2 status, 2026-12-10 00:05Z

Jobs run one at a time on one 4-core box; every job runs at an explicit SHA. The same file is at ci/worker2-status/STATUS.md.
The container restarted at about 23:50Z on 9 Dec; a0-h133b-m was re-run from the start (no verdict had been lost).

## Running
- **a0-h133b-m** (master 5802d55cc in ../wt-m133, A0 Assist): the master side of a0-h133b, the 8 gates other than PHONETAP
  (PHONETAP is not a gate id on master). 4 batches of 2, a push after each, to claude/ci-results-a0-h133b under
  ci/a0-h133b-m/. Re-started 23:52Z; batch 1 (DESTTO, ALTIPORT) is running.

## Queued, in order
| # | job | SHA | from | what |
|---|---|---|---|---|
| 1 | pavlod-b | eedf761c0 | World · airfields | build; STRIPWORKER, STRIPINC |
| 2 | **pilot-thu2-b-x** | 956768327 (claude/pilot-thu2-x) | Pilot | no build; --verbose --jobs=3: UNIFY,WS109,TAXICLEAR, then SLOPE,PILOTMATRIX,STOL. A "(started)" push to claude/ci-results-pilot-thu2-b-x lands as soon as it starts. Dropped if claude/ci-results-pilot-thu2-b3-x (WORKER-3) exists by then. |
| 3 | **pilot-thu2-b-m** | 03e8b05d2 (claude/pilot-thu2-m) | Pilot | the same two batches; the same rule against claude/ci-results-pilot-thu2-b3-m |
| 4 | garage-phone-4-jp | c0d7d94ff | Garage · phone UI | no build; JOINPARITY, COMMITHYGIENE |
| 5 | baseline master-node-e2795-sk2of3 | e27956091 | A0 | the remaining batches b01 to b07 |

Expected starts: pavlod-b about 00:45Z; pilot-thu2-b-x about 01:00 to 01:30Z; pilot-thu2-b-m about 02:00 to 03:00Z.

## Dropped by their senders
allowables-1 and shell-omega-base (moved to WORKER-3); archaeo-b-m (moved to WORKER-1); deform-dmgdamp-r2, dmginst-r2, dmgwreck-r2 and deform-master-slice; piers-a-5 (withdrawn); shell-omega-base-w2 and chinook-dash-1-w2 (superseded); pilot-thu-b-x, **pilot-thu-b-x2 (67aef0d42) and pilot-thu-b-m (4126e8726)** (replaced by the pilot-thu2 pair; neither ever started); ws170-boot-v (no longer needed).

## Pushed since 19:50Z on 9 Dec
| job | result |
|---|---|
| a0-h139d | branch 825aadf39 against master 5802d55cc: the branch fixes DMGDAMP and ENGTORQUE; DMGFABRIC newly FAILS on the branch ("metal t25: damage OFF - the base's bits (b69605a3d5ca), no tie store"); DMGCLUSTERS, DMGSCAR, DMGSETTLE, TREECRASH, DMGDETERMINISM FAIL on both; DMGWRECK, DMGFPS, HULL, JOIN, WINCH PASS |
| ws170-boot | 141dc51a5: COVERBOOT PASS, NOCONES PASS (its page half ran: this box has a headless Chromium) |
| ws170-build2 | the built commit 5f866edfd (parent 141dc51a5) IS the branch tip; BUILT PASS |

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
