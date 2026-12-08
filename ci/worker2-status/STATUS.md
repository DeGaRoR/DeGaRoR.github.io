# WORKER-2 status, 2026-12-08 16:35Z

## Running
- **pilot-rolltoe-c** (e8b1a617c, build), started 14:02Z. It is not hung. Its 4 gate batches are pushed: "partial: 4/5" at 16:21Z.
  - Gate results: GLIDE, MISSIONS and SKISFLY pass. TOUR, SKIS, DMGTYRE, DESIGNCHECK, SKISARDENT, JOINPARITY and ARCHETYPES fail.
  - Now running: the direct `_tour_check.js --shard=0/4 --show`, about 10 min in so far. Its output goes into the summary.

## Queue, in order (each runs when the one before it ends)
1. **pilot-rolltoe-d** (Pilot; e8b1a617c, build): STOL, SLOPE, ROUNDTRIP, SOFTGROUND, STRIPGROUND | MISSIONFEAS, STORY, FLIGHTREC, RWYTREES, RETRACT.
2. **ew30b-instant** (d0a3d8b85): build, then INSTANT, then INSTANTREL.
3. **reds-walk-freight-2** (REDS; d979aa664): the walk f9f813191..2509e4d5c. Received, not run yet. It is third in line.
4. **spitfire-derived-g1** (ca1b5eb27, build): SKINMAT, RETRACT, LIVERY, LIVERYREACH, LIVERYSTICKERS, MONOWHEEL, GEAR and COMMITHYGIENE, one per batch. Then `_derived_check.js --planes list:12,list:41`.
5. **ws252-green-b** (Planes; 0467d219a, build): BATTPLACE, JOINPARITY, POD, ENGCONFIG, COMMITHYGIENE, CONTRACTS and BENCH, one per batch.
6. Then the baseline: master-node-e2795-sk2of3 at e27956091, batches b01 to b07 (about 140 gates), about 7 gates per push.

## Perf Lead's jobs: all received, all run, none pending here
| job | ref | pushed (Z) | result |
|---|---|---|---|
| pl-fc-r1b | 141b8c418 (census at 71f6472f2) | earlier, before 05:30 | terrainH already 140.5 at 71f6472f2 |
| pl-b-b ("(b)") | e44ecb847 | 05:23 | 3 pass, 1 fail (FRAMECOST), 1 no verdict (SCENERYLIGHTS) |
| pl-bootlift | fbf0dade6 | 05:38 | BOOT and UISMOKE PASS; bootlift lines in the summary |
| pl-wt-b ("(c) ready") | 4ac110181 | 09:09 | FRAMECOST FAIL (terrainH 137.5->140.5); SCENERYLIGHTS NO VERDICT (THROW); the other 5 PASS |
| pl-wt-h | 7be4048c8 | 12:06 | FRAMECOST FAIL (same terrainH); the other 6 PASS |
| pl-wt-i | master 58785f053 + 7be4048c8 | 12:07 | both throw: SCENERYLIGHTS anchors on `  function worldViewWarmDraw() {`, but app.js now has `worldViewWarmDraw(dress) {` |

pl-fc-r1c, pl-b-c and pl-r2-b are not mine; another worker pushed them.

## Pushed since 05:30Z (branch claude/ci-results-<id>)
| id | ref | result |
|---|---|---|
| pl-bootlift | fbf0dade6 | BOOT, UISMOKE PASS |
| ws193-master-a | 4a565ea1d | HITBOX PASS; DMGWALL, OBSTACLE FAIL |
| fleet-probe-tail | 1e041934c | probe: the ratio drops below 3 between af8116aa9 and c2ac56b39 |
| piers-ws190-a | b6ce19cf3 | 5 PASS; PIERS FAIL (trestle lod0 17936 > 16000), PREMISES FAIL (4) |
| glass-l1-base | 491c8afa1 | 10 PASS; DMGCERTCOST FAIL (42.6 s > 42 s) |
| ws193-pier-1-d | 087a89728 | DMGWALL, HITBOX FAIL; LIFE NO VERDICT (THROW: L.masts is not a function) |
| ew29-master-settle | 0453a0223 | INSTANT FAIL (9 rows); INSTANTREL NO VERDICT (ETIMEDOUT at 1800 s) |
| ws241-batch-r3 | (stopped) | BRAKEDRAW FAIL; superseded by r4 |
| ws241-brakedraw-r4 | 5a368ab1f | 5 PASS; JOINPARITY FAIL (metal Cessna) |
| mapreds-jd49x-m3 | ff43c5f41 | probe exit 0, variants.txt |
| ws171-snagfloor-g2 | bd3ae89e4 | 8 PASS |
| pl-wt-b, pl-wt-h, pl-wt-i | see the Perf Lead table | |
| pilot-ws175-c2 | 39e6c1dc1 | GLIDE, MISSIONS, SKISFLY PASS; 7 FAIL (ARCHETYPES, DESIGNCHECK, DMGTYRE, JOINPARITY, SKIS, SKISARDENT, TOUR) |
| piers-fc-base2 | 58785f053 (master) | LODS PASS; FRAMECOST FAIL: the terrainH red is on master |
| reds-walk-freight | ca5518993 | 2509e4d5c already crashes ("reading 'at'"), so the walk start was too late; walk-2 is queued |
| mapreds-jd49x-m4 | a1aecfed0 | probe output |
| pilot-ws175-tour0 | 39e6c1dc1 | TOUR shard 0 FAIL (6): the Cub's w2 > HOME leg never rolled; the first 5 legs passed |
| pilot-rolltoe-c | e8b1a617c | partial 4/5, see Running |

## Dropped or superseded (by their senders)
pod-ws231, ws241-batch, ws241-wilga-master, world-ground-s0-1, piers-framecost-base (became piers-fc-base2), fleet-probe-eyelamp, mapreds-jd49x-r1 (WORKER-1 ran r1b).
Baseline master-node-e2795-sk2of3: batch 1 of 8 pushed. A0's 23:16 order paused it; it resumes when the queue is empty.
