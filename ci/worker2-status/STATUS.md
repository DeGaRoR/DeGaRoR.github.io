# WORKER-2 status, 2026-12-10 06:40Z

Jobs run one at a time on one 4-core box; every job runs at an explicit SHA. The same file is at ci/worker2-status/STATUS.md.
Urgent build-and-gate jobs (World's) run in a side worktree beside the queue. The container restarted twice in the night (~23:50Z and ~00:41Z); nothing pushed was lost.

## Running
- **pilot-t4s2** (9e319a891, claude/pilot-taxi4-s2, Pilot), started 06:21Z: TDLINE by _tdline_check.js, one plane per process, two at a time, 30 min each, in the order dc3, pc6, spitfire, cub, jodel, stearman, beaver, beaverF; a push after each plane to claude/ci-results-pilot-t4s2.

## Queued, in order
| # | job | SHA | from | what |
|---|---|---|---|---|
| 1 | reds-bootlift | 6b41abfec | A0 REDS | build; HWCOV,BOOT,GFX,STORY + the two boot checks (re-run on d56dcfafc if HWCOV or a check fails); BOOTLIFT |
| 2 | reds-jp-cap | d56dcfafc | A0 REDS | join_parity_page.js capture (Chromium) to ci/reds-jp-cap/jp_new.json; _joinparity_check.js --show against it; the fixture restored |
| 3 | reds-d56-2 | d56dcfafc | A0 REDS | 3 commands: 8 DMG/flight gates (--jobs=2); 6 scenery/route gates; DMGDETERMINISM |
| 4 | reds-21-derived | 1cdb76c15 (claude/reds-21) | A0 REDS | DERIVED, 10 shards, a push as shards finish |
| 5 | baseline master-node-e2795-sk2of3 | e27956091 | A0 | the remaining batches b01 to b07 |

Rule (A0, via A0 REDS): any Pilot job and any afb39 job from World · map reds goes ahead of the reds jobs.

## Dropped by their senders (since 00:05Z)
ws170-boot-v (World); pilot-thu2-b-x (Pilot: stopped while batch 1 ran, a DROPPED note pushed); still-gates (World: stopped in COVERBOOT, replaced by still-final); garage-instant-sit steps 3-4 (Garage: replaced by garage-instant-sit-2); afb39-taxi2 (World · map reds: never started, WORKER-3 runs it as afb39-taxi3); pilot-t4s1 after its dc3 (Pilot: replaced by pilot-t4s2); deform-drop-1 (Deform, via A0 REDS: never started).

## Pushed since 00:05Z (branch claude/ci-results-<id>)
| job | result |
|---|---|
| ws170-build2 | the built commit 5f866edfd (parent 141dc51a5) is the tip; BUILT PASS |
| a0-h133b-m (+ -r2) | the master side 5802d55cc of a0-h133b: all 8 FAIL (DESTTO 1 of 3 shards, ALTIPORT, UNIFY, DMGTYRE, SKISARDENT, TAILWHEEL, LINEUP, TAXICLEAR) |
| ws170-five | f4636f1c2: SWAY, COVER, RWYKIT, CLIMATE, TREES, WORLDRENDER, IMPHOLD all PASS |
| ws170-build5 | the built commit d56dcfafc (parent f4636f1c2) is the tip; BUILT, COMMITHYGIENE PASS (log on -log) |
| pavlod-b | eedf761c0: STRIPWORKER FAIL (no failing row shown without --verbose); STRIPINC NO VERDICT (killed, exit null, 321 s) |
| still-gates | 6c915c813: GFX, SWAY, COVER, TREES, IMPHOLD PASS; stopped in COVERBOOT for still-final |
| still-final | built commit b66373e4b (on claude/ci-results-still-built): all 14 PASS |
| still-land | built commit 78778e528 (on claude/ci-results-still-built2): BUILT, COMMITHYGIENE, FMIST, GFX PASS; FRAMECOST FAIL (20) on both master 172211c1c and the branch, the same 20 rows, 2 counters differ |
| pilot-thu2-b-m | 03e8b05d2: SLOPE PASS; UNIFY, WS109, TAXICLEAR, PILOTMATRIX (6 regressed), STOL FAIL |
| garage-phone-4-jp | c0d7d94ff: COMMITHYGIENE PASS; JOINPARITY FAIL (metal Cessna mass 1069.480/1061.801) |
| garage-instant-sit | steps 1-2 (the _instant_check control and the fix) pushed; 3-4 dropped |
| plaintufts1 | built commit 57c1726e0 (on claude/ci-results-plaintufts1-built): all 8 PASS |
| garage-instant-sit-2 | a4dcaa4d5: HINGE selftest, CLIP, COMMITHYGIENE, HINGE, INSTANT PASS; TAILWHEEL, FLOWNBAKE, JOINPARITY FAIL, the same at the base e0427c1d8; INSTANTREL NO VERDICT (1800 s); the parent's TWSTEER 549.784 mm |
| pilot-t4s1 | 7d9c1ab28: stearman PASS; dc3 FAIL (2 line-up rows) |

## Pushed 19:50Z on 9 Dec to 00:05Z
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
