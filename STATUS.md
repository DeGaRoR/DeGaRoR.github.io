2026-12-22T11:04:03Z
RUNNING: pl-aero-g1 since 2026-12-22T06:31Z (bb1d86b64, the whole core battery at --jobs=2 --verbose; the longest gates first; then a 3 h rerun of any NO VERDICT gate)
QUEUE PLACES: 1 pl-aero-g1 (running). HELPERS: none running (cloud sub-sessions of WORKER-5; new jobs that would wait behind pl-aero-g1 go to a new helper, which pushes to the job's own claude/ci-results-<id>). DONE on helpers: skis-m2, pilot-unify-1, labback-2, a0-boathull-d, nine63-master (+ compare_labback-2.txt on its branch: of labback-2's reds only STOL is green on master), rb-master (REALBAND FAIL, 3 rows), skisfl2-tr, cockpitfix-c2 (4 PASS / DERIVED FAIL only on list:106 Spitfire (WIP), its walk rows the same as on 28eb53644). NOTE: origin/master is now 8dec759d6; jobs sent with a SHA run that SHA. DROPPED/CANCELLED (never started here): a0-sound-3; ws484-rekey-1 (to WORKER-1); dragsame-b. MOVED: garageids-2 to WORKER-9; engrows-2-ab, labmenu2-tip, cc3-b to WORKER-10.

WORKER-5: node v22.23.5, 4 CPUs, 15 GiB RAM, no swap. One heavy job at a time.

Finished jobs:
- RULE (A0 Assist, 21:39Z): every job starts with git fetch -q origin master:refs/remotes/origin/master (built into the job start).
- RULE (own, 22 Dec 00:1xZ): a sharded gate is read from EVERY shard's own GATE line (bin/gatever.js); a shard with none = NO VERDICT. Corrections pushed for width-1-ab (ARCHETYPES) and nc3-node-base (OPENORDER).

(last 36 of 104; every result is on its claude/ci-results-<id> branch)
pilot-nine-master DONE 03:36Z: 9 PASS / 9 FAIL / 0 NV, by-row comparison included -> claude/ci-results-pilot-nine-master b180750c8
ws365-4 DONE 03:38Z: FLIGHTREC PASS, LAZY FAIL (1), same row on master -> claude/ci-results-ws365-4
points36-2 DONE 04:23Z: 5 PASS / 4 FAIL (WORLDRENDER, CONTACT, MICRO, FRAMECOST) / 1 NV (PROGRAMS crash), same on master -> claude/ci-results-points36-2 e362c968b
ws405-2 DONE 04:56Z: 3 PASS (CLOUD, CLOUDSOFT, ASSETS) -> claude/ci-results-ws405-2
rg-grasslog-1 DONE 05:06Z: 78591a99d COVER/GREENGRASS/LAWN/COMMITHYGIENE PASS, COVERGROW FAIL (2); parent COVER FAIL (1, GRASS-GAPS only) -> claude/ci-results-rg-grasslog-1
rg-grass130-1 DONE 2026-12-21T06:18Z 0e39bbf0f (7c115e1e2: 5 PASS / 4 FAIL COVER 1, COVERGROW 2, COVERBLOCKS 1, FRAMECOST 16; base 088dd1e3b: COVER PASS, others same reds)
rg-treewalk-2 DONE 2026-12-21T07:21Z c8efa81c1 (b280efcf1: 11 PASS / 2 FAIL SCENERYED 1, FRAMECOST 15; base fcc24a5eb: same reds)
rg-treerows-1 DONE 2026-12-21T08:26Z 09bab1ea0 (ea1845e3d: 9 PASS / 1 FAIL FRAMECOST 19; base b280efcf1 FRAMECOST 15; 4 rows branch only: stand/world grHeight+terrainH)
rg-treerows-probe DONE 2026-12-21T11:28Z c42c9cb97 (stand: A fill BUSY, B QUIET; grHeight A 1435.5 / B none; no SETTLE, not set)
a0-cand5-4 DONE 2026-12-21T12:04Z 6a4ad4518 (1f6d12a7f: 4 PASS / 2 FAIL ROLLANIM 1, INSTANT 4; nothing skipped)
ws405-3 DONE 2026-12-21T14:18Z (93f6b3262: 4 PASS; CLOUDSOFT page ran)
a0-rollanim-1 DONE 2026-12-21T14:43Z bc76b27a6 (ROLLANIM x6: ours P/F/P, base F/P/P; each FAIL 64.1 vs 64)
a0-cand7-2 DONE 2026-12-21T15:50Z (28eb53644 CLOUDSOFT PASS 1348 s, pages ran)
rg-treerows-2 DROPPED by owner before start, 18:42Z (nothing ran)
rg-treerows-3 DROPPED by owner before start, 18:42Z (nothing ran)
reds-jp-1 DONE 2026-12-21T19:41Z (3ce52a883: JOINPARITY 3 FAIL; page ran, google-chrome SwiftShader, page_c7.json pushed)
a0-lights-2 DONE 2026-12-21T20:30Z (115870502 LINKFRAME FAIL: 5 shards PASS, shard 3/6 liftctl row 11b ?liftwait=0 CONTROL FAIL)
ws395-1 CANCELLED by owner before start, 20:31Z (nothing ran, nothing pushed)
nc3-node-base DONE 2026-12-21T20:58Z (fcc24a5eb 109 node gates: 94 PASS / 15 FAIL; CORRECTION 00:10Z: OPENORDER shards 0-1 NO VERDICT (exit code null), 2-3 FAIL)
engrows-1-ab CANCELLED by owner before start, 21:05Z (superseded by engrows-2-ab on WORKER-4; nothing ran, nothing pushed)
width-1-ab DONE 2026-12-21T22:08Z (4ecdcd9a1 vs master 6167a7873, 30 gates both halves: A 23P/7F, B 24P/6F after the 00:10Z CORRECTION (ARCHETYPES FAIL in shards 2-3 on both); only PROCURE differs)
width-c7-2 DONE 2026-12-22T01:09Z (A f621667b1 vs master 28eb53644, 15 gates: both 11P/4F, same 14 FAIL rows; push 2daca8a15)
engrows-2-ab WITHDRAWN 2026-12-22T02:5xZ -> WORKER-10 (A_b1 done here; partial on its branch)
garageids-2 DROPPED 2026-12-22T03:2xZ -> WORKER-9 (never started here)
a0-sound-3 DROPPED 2026-12-22T04:2xZ (never started; its check moved to the merged cut on the box)
ws484-rekey-1 CANCELLED 2026-12-22T04:3xZ -> WORKER-1 (never started here)
a0-hp-5 DONE 06:12:48Z push 1bbe848dc: 7 PASS / 1 FAIL (DERIVED list:106 Spitfire WIP) / 4 NO VERDICT (LINKFRAME x2 file missing, mist x2 no GATE line); every red the same on base 28eb53644, word for word
skis-m2 DONE 06:17:57Z (helper session_01RorUqHt8w3Xf229qBFANCe) push 83600e867: b9fafbf67 16 PASS / 1 FAIL / 0 NO VERDICT; FAIL SKISARDENT (2): POWDER TAKE-OFF downhill, PACKED LANDING overrun (re-read here from its run.log, every shard)
pl-master-tf DONE 06:3xZ: 28eb53644 5 PASS / 0 FAIL / 0 NV (TESTFIELD PHONETRIP BEAMSIMD COMPSTEPS GFX)
pilot-unify-1 DONE 06:4xZ (helper session_01RorUqJQUp7hqHrnFbMUrxZ) push 245f86c7f: as sent, core 73ecdd7c5 exit 0; c2725ff60 and 487066681 NO VERDICT (STALE CORE, exit 1, _core_fresh.js); extra run with FLYDIY_STALE_OK=1 (run_staleok.log): both exit 0; all 3 cores' plan lines identical (checked here by hash), wall times differ
labback-2 DONE 06:00Z (helper session_01RorUqJMeQXiWjFa1Rnr2fN) push 8e55c5e2d: 9f3008bad built, 4 PASS / 9 FAIL / 0 NV (PASS PILOT PILOTCANFLY PILOTACT SKISFLY); re-read here from run.log, every shard
a0-boathull-d DONE 08:4xZ (helper session_01RorUqFcHNzQWEmHrZPUcAJ) push dbb5d4661: DERIVED FAIL on card 9d9311c70 and on master 28eb53644, both only shard 17/18 list:106 Spitfire (WIP); FAIL rows the same on both sides, 0 changed (re-read here: gatever every shard, failcmp, rowcmp2)
nine63-master DONE 10:02Z (helper session_01RorUqJMeQXiWjFa1Rnr2fN) push be6e4dd43: 28eb53644 20 PASS / 19 FAIL / 0 NV (re-read here). + compare_labback-2.txt by WORKER-5: only STOL red on labback-2 and green on master
rb-master DONE 10:33Z (helper session_01RorUqJYRYdWi4CUB6ixEez) push 2102ee049: 8dec759d6 built, REALBAND FAIL (3 rows: dc3r core changed, archaeo build file changed, c172v2 build file changed); re-read here
skisfl2-tr DONE 10:37Z (helper session_01RorUqJ9vCVU1KBiS1fXZGd) push 896f79326: 8e2608049 built, build exit 0, probe exit 0; skis_packed land BASE (no landing), skis_powder land STOPPED 3-pt roll 120 m 35 m left 0 damage; 2 trace tsv (~310 KB each); re-read here
cockpitfix-c2 DONE 11:03Z (helper session_01RorUqEA13mJcChuNQU9mQ1) push 1d715160d: 32b72611f 4 PASS / 1 FAIL (DERIVED shard 17/18 list:106 Spitfire WIP; its s1X walk rows the same as on 28eb53644, from a0-hp-5's base log) / 0 NV; re-read here
