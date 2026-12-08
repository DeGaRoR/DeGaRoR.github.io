# WORKER-2 status, 2026-12-08 19:45Z

The same file is at ci/worker2-status/STATUS.md. All jobs run sequentially on one 4-core box. Each run has an explicit SHA; nothing uses ref=master.

## Running
- **spitfire-derived-g1** at ca1b5eb27, with a build, started 19:01Z.
  - All 8 gate batches have run and been pushed.
  - Now on the last step: `_derived_check.js --planes list:12,list:41`, started 19:38Z.

## Queued, in this order
| # | job | SHA | from | what |
|---|---|---|---|---|
| 1 | ws252-green-b | 0467d219a | Planes | build; BATTPLACE, JOINPARITY, POD, ENGCONFIG, COMMITHYGIENE, CONTRACTS, BENCH, one per batch |
| 2 | reds-17 | ee6716e46 | A0 REDS | DMGWIND,DMGNOSE,COMMITHYGIENE, then INSTANT,INSTANTREL (verbose; run_gates builds) |
| 3 | reds-derived-9b-b | 52d8b7d75 | A0 REDS | build; _derived_check.js shards 5 to 9 of 10, one push per shard |
| 4 | allowables-1 | f5aabf243 | Planes · fleet fixes | build; 14 gates in 4 batches (DESIGNCHECK ... ULTRALIGHT) |
| 5 | shell-omega-base | f3b86e723 | Planes · fleet fixes | the same 14 gates, no build (the commit already holds built files) |
| 6 | piers-a-base | f3b86e723 | World · piers | 11 gates in 3 batches, no build |
| 7 | mapreds-c-r1 | 7dfc3eaa6 | World · map reds | build, cook jolene, build; 9 gates verbose in 3 batches; the cook's files under ci/mapreds-c-r1/tree |
| 8 | a0-h99-flight | 1c8877efd, plus master side f3b86e723 | A0 Assist | build; TAXICLEAR,LINEUP,TAKEOFF,PILOT on each |
| 9 | world-look-1 | efab39292cda | World · rocks & ground | build; splat selftest, then 9 gates in 3 batches |
| 10 | ws246-cheap-g2 | 7a30439b3 | World · mud fx | build; DUST,SNOWMUDFX --jobs=1 |
| 11 | a0-h110-flight | 2bb4b4e65 | A0 Assist | build; TAXICLEAR,LINEUP,TAKEOFF,PILOT,OBSTACLE |
| 12 | baseline master-node-e2795-sk2of3 | e27956091 | A0 | the remaining batches b01 to b07, about 7 gates per push |

At this pace, #2 starts in about 30 to 60 min. Jobs with ARCHETYPES or RETRACT-class gates take 20 to 30 min per gate.

## Dropped or changed by their senders
- **deform-dmgdamp-r2, deform-dmginst-r2, deform-dmgwreck-r2:** cancelled by Deform with A0's OK ("they run on the box instead"). None had started.
- **shell-omega-1:** replaced by allowables-1 before it started.

## Can't run as sent
- **world-look-1:** the JOB named `efab392921ed`, which is not in the repo. The branch claude/world-cover-look's tip is efab39292cda, with the same first 9 characters, so that is what will run (noted in meta.txt).
- **SPLAT in world-look-1** launches a browser. This box has no GPU, so it may fail or time out. It runs anyway because the job named it.

## Pushed since 16:35Z
- **pilot-rolltoe-c** (e8b1a617c): 3 PASS, 7 FAIL. The direct TOUR shard 0 run gives GATE TOUR: FAIL (2): the Cub w2 > HOME roll began 514.1 m in, against the 110 m hold.
- **pilot-rolltoe-d** (e8b1a617c): 6 PASS, 3 FAIL (STOL, ROUNDTRIP, MISSIONFEAS), 1 NO VERDICT (RWYTREES ETIMEDOUT at 1800 s).
- **ew30b-instant** (d0a3d8b85): INSTANT FAIL (4 rows differ), INSTANTREL PASS.
- **reds-walk-freight-2** (d979aa664): both ends, f9f813191 and 2509e4d5c, already crash with "reading 'at'". The start is still too late; the walk needs an earlier start.
