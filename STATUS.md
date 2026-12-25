# WORKER-4 status
2026-12-25T08:23:29Z
RUNNING: cldskip-3 retro retry since 08:23Z (after the container restart)
QUEUE PLACES: 1 WORKER-4: cldskip-3 RUNNING since 07:55Z (* World airfields, A0 batch 2: fb5cea2fe; moved here from helper 26 when WORKER-4 freed; CLOUDGHOST PARTIAL pushed, probes running) / 2 WORKER-4 next: ws635-air-1 (* World airfields, A0 batch 2, renamed from ws635-1 by its owner: dcd033aaa; QUEUED line 4e8a7d345; chained after cldskip-3) / 3 helper 26: ws632-3 (* World: A dbf65058b towngeo_ab + 10 gates --verbose both sides vs B 00457e2f3; RUNNING since 08:00Z, 1d22a7175; towngeo on A first) / 4 helper 9: deform-sz2core F: machine REBOOT 05:36Z at 524/532 (134 gates had GATE lines, cut log 301eed9fb); rerun of the other 347 gates together (--jobs=2, uncapped, GATES_CORE=1) since 05:38Z, ~9 h / 5 helper 19: deform-sz2core M CLAIMED (4d0145d13 full core --jobs=2, built; ~13.6 h; Deform agreed overnight)
PROGRESS (refreshed every 20 min while a job runs): pl-edit-d0 at 01:54Z: 
LIGHT: closed while a heavy job runs (no light jobs queued)

Machine: 4 CPUs, 15 GiB RAM, no swap, node v22.23.5. Full (unshallow) clone.

## Finished jobs
- b3trio-1 REF A DONE (helper 20, b0f425db6, checked): 2ae6f0be1 3/4/0 of 7; FAIL ARCHETYPES (1 shard), TAKEOFF, PILOTMATRIX (6 regressed), UNIFY x4; C started 23:45Z
- 00:00Z b3-cook-1 RE-POINTED again to brutus-3 c8461963d; helper 26 told; QUEUED.txt updated with ETA ~00:30Z start (phys-stabtie-1 base at 5/21 at 23:29Z)
- phys-stabtie-1 DONE (helper 26, a44742d7b, checked): a0-physics-1 ba48bc7c0 12/3/0 vs master 88761dc5a 12/3/0 of 15; same GATE lines, FAIL rows identical (ARCHETYPES s2, CARDS, DESIGNCHECK = on master); only differing rows: PARTS 1785 vs 1784 rows (stTieK row), COMMITHYGIENE 1 vs 0 commits; no card/hash/flight row moves. Helper 26 -> b3-cook-1
- b3-cook-1 CLAIMED by helper 26 (155cbd014, 00:19Z, checked), cooking brutus-3 c8461963d (job file at a0-hp3-jobs 3caa0fb1b still names it)
- 00:23Z slaunch-1 AMENDED again by * Pilot: P = 627c9b134; not started yet; helper 20 told
- b3-cook-1 DONE (helper 26, d72275985, checked): brutus-3 c8461963d; patch = 1 file, premises_packs.json jolene 'cooked' date 2026-12-24 -> 2026-12-25 only, no cooked data moved; all 3 tools exit 0; premises.log has 18 'Cannot read properties of null' dress lines (sites s36..s83) despite exit 0. World's ws365-b-1, sceditopen-1, sceditopen-b-1 moved from WORKER-4's queue to helper 26 (free now; WORKER-4 busy till ~01:00Z + t2-joint-2 base)
- ws365-b-1 CLAIMED by helper 26 (c662c449b, 00:35Z, checked); the three world/ tips equal the A SHAs given
- 01:01Z slaunch-1 AMENDED by * Pilot: final P = 9bbfddf65; not started; helper 20 told
- deform-sizedgates DONE (helper 19, 82cbb8143, headline checked): F 402/53/6 vs M 422/38/2 (with solo reruns F 403/56/2, M 424/38/0), F-only reds 25; SIZING prints 'SIZING PASS 21' but no 'GATE SIZING:' line = NO VERDICT (run_gates table FAIL); UISMOKE-PHONEFLY prints 'GATE UISMOKE: FAIL' = NO VERDICT; F's merge base a813c6357 older than M 9bc7a13a5. 01:04Z: deform-sz2core M moved to helper 19 (live container); pending helper 27 archived
- deform-sz2core M CLAIMED by helper 19 (f0f5d15919, checked)
- b3trio-1 REF C DONE (helper 20, 61ba0186f, checked): 670f59780 5/5/0 of 10; FAIL SKISARDENT (2), ALTIPORT (3 shards), UNIFY x4, DESTTO (1 of 3), ROUTE (2 of 3); B started 01:33Z
- reds-fullb2-3b DONE (WORKER-4, f462fd5e0 + meta 2ebdefe3a): brutus-2 3d854a84c, 13 lines, PASS 52 / FAIL 3 / NO VERDICT 0 of 55 gates; FAIL CARDS (S1 centred card), LAZY (1, route_draw), TREECRASH (2 of 3 shards: cub/trunk25, metal/trunk0, the load test); DERIVED 4 of 46 all PASS (Super Petrel LS, pusherLight, Christen Eagle, The Bee); 0 kills, no reruns needed. 02:13Z t2-joint-2 base side rerun started
- 02:28Z reds-fullph-3b STARTED (* A0 REDS, A0's go; RUNNING pushed bd1b2de04 at 02:26Z); t2-joint-2 base side aborted again at 2/36 (9797635fe), reruns after it
- b3trio-1 DONE (helper 20, cb8422605, checked): REF B 3fc6b50ed 3/5/0 of 8 distinct gates: PASS WS109, PILOT, STOL; FAIL PILOTMATRIX (6 regressed, same as A), UNIFY x4 (same as A, C), TAKEOFF (same East Point cub row), ALTIPORT 3 shards (same 6 rows as C); B ws109 --selftest 'GATE WS109 SELFTEST: PASS (rows 1, 3, 4, 6 caught the old pilot)'; no reruns, no kills
- slaunch-1 CLAIMED by helper 20 (8c8336dc1, checked), P 9bbfddf65 first, then B
- ws365-b-1 DONE (helper 26, f3b0f0760, checked): A 068526967 and B 88761dc5a all 7 PASS (ROUNDTRIP first runs CUT at 1800 s both sides = NO VERDICT; reruns alone uncapped PASS A 34 min, B 27 min); HWCOV SELFTEST PASS, 'caught a pick in a lifted chain falls through (WS-365) (3 checks failed)' reads red; NEW on A: HWCOV 1H-1J + 3 WS-365 ROUNDTRIP rows, all ok; GONE none
- sceditopen-1 CLAIMED by helper 26 (d8a36ee74, checked); world/sceditopen tip = e42dd6d2d = A
- 03:11Z CONTAINER RESTART ~03:07Z during reds-fullph-3b line 5; worktree/build/logs kept; resumed from line 5 at 03:10Z (run_gates_long.js made again per README)
- sceditopen-1 DONE (helper 26, eb3434075): A e42dd6d2d 6/6 PASS, B 88761dc5a 6/6 PASS; no FAIL, no '!', no SKIP; rows SAME 19/19; COMMITHYGIENE 3 vs 0 commits. sceditopen-b-1 CLAIMED (e64fe43fe)
- slaunch-1 DONE (helper 20, 9b502798e, checked): P 9bbfddf65 2/1/0 = B ba48bc7c0 2/1/0; GLIDE, SAILPLANE PASS both; TOW FAIL both (shard 0): ALTIPORT row P 'landed on the runway 43 m in, 4.2 m off the centreline, 69 m left' vs B 'landed OFF it 334 m in, 0.5 m off, -125 m left' (both still FAIL); PERF P 4.260/8.490 ms vs B 4.186/7.360 ms. 03:30Z t2-joint-2 base side moved to helper 20
- t2-joint-2 base side CLAIMED by helper 20 (cf9dd5cd7, checked)
- sceditopen-b-1 DONE (helper 26, 97132b19e): A 1aa29c724 4/4 PASS = B e42dd6d2d 4/4 PASS; no FAIL/'!'/SKIP; nothing NEW/GONE; report-only timings A slower (SCENERYED '20b with Metlakatla put back' 4601 vs 3647 ms; PLACER-FAST rebuild 144 vs 54 ms). helper 26 free
- 04:43Z cldskip-1 received (* World airfields, A0 batch 2): queued on helper 26 after its RWYTREES rerun (WORKER-4 holds REDS, helpers 9/19/20 busy)
- t2-joint-2 branch RWYTREES rerun DONE (helper 26, 0c5534951, checked): 187143573 alone --jobs=1 uncapped, unsharded: GATE RWYTREES: PASS, 3409 s (beyond the 1800 s cap: the cause of the shard timeout); helper 26 now on cldskip-1
- cldskip-1 CLAIMED by helper 26 (82e79b1e6, checked)
- cldskip-1 PARTIAL (helper 26): both probes crashed 'Chrome never opened its debugging port' (root, no --no-sandbox); told to rerun with the same --no-sandbox wrapper WORKER-4 uses (/usr/bin/google-chrome), both tries kept
- 05:26Z ws632-1 received (* World): must run on WORKER-4 itself; QUEUED line pushed to its branch (behind reds-fullph-3b, start ~06:45Z)
- 05:36Z helper 9 machine REBOOT: deform-sz2core F cut at 524/532 jobs (core_F.txt as cut 301eed9fb, checked: 159 GATE lines = 134 gates, no summary block); rerun of the 347 missing gates started 05:38Z (~9 h); told to keep it and log both runs
- t2-joint-2 DONE (7d78a200f): branch 187143573 25/5/0 vs base fd1af7502 26/4/0 of 30; HITBOX NEW red on branch (2 rows: list:50 a ailerons/flaps 5.8 cm, stock build d wingtip 2.128 m); TAXICLEAR, LINEUP, PLANELISTS, MEDIA red on both (PLANELISTS +1 row on branch: 'core: the career, the Market and the contracts must not read the lists'); RWYTREES PASS on both after uncapped reruns. helper 20 archived (idle, frees a container slot)
- cldskip-1 FAILED (helper 26, 56594a211, checked): both probes 'PROBE CLDSKIP: ERROR' (retro: 'TypeError: C.active is not a function' _cldskip_probe.js:43 = probe bug; gamer: Chrome OOM-killed at 6.5 GB); CLOUDGHOST FAIL (5) NEW (base 80cca2961 PASS); PROGRAMS FAIL (1) same on base; CLOUD PASS; CLOUDSOFT PASS with the --no-sandbox wrapper (run 1 env). helper 26 archived (idle)
- 06:15Z cldskip-2 received (* World airfields): helper 26 unarchived for it (13aedabb7 = cldskip-1 + 2 fixes, checked)
- cldskip-2 CLAIMED by helper 26 (9a966644f, checked)
- reds-fullph-3b DONE (WORKER-4, 6bd1bb3ab + meta 6a67c6af2): physics-trial-1 f1b796d93, 13 lines (container restart ~03:07Z during line 5; resumed from line 5), PASS 45 / FAIL 9 / NO VERDICT 1; FAIL DMGFABRIC (8), POD, REALBAND, CARDS, LAZY (1), ROCKMAP (mean 1.61 > 1.5 ms), TREECRASH (2 of 3 shards, + jodel/trunk0), PROFILE (1, cessnaMetal reversals), STRUTOPT (3); NV DESIGNSIM ('TypeError ... terrainH' in groundH) on both runs; DERIVED 4 of 46 PASS; 0 kills. 06:23Z ws632-1 started
- 06:43Z retire-pair-1 received (* Garage, A0's go, own container): QUEUED meta pushed (23ca45e72), chained after ws632-1
- 07:03Z deform-reds2 received (* Deform, own container): run.sh + kg.js read (build + read-only probes at 7 points); QUEUED note pushed, chained after retire-pair-1
- cldskip-2 PARTIAL (helper 26, 1124e9cfc, checked): probes retro SAME, overcast SAME, gamer ERROR (Chrome OOM 6.1 GB); no wrapper needed; caveat: 'A held still: false' on both SAME probes, the verdict rests on B alone, whose means fall by run order
- ws632-1 DONE (WORKER-4, dd2df5d0f): A a4e323487 13/2/0 vs B 0fbbae8d2 14/1/0 of 15; OBSTACLE NEW red on A (1 row: 'the page gives a placed car and a traffic car 0.07 m, a boat and a house their own cell'; its 3 WS-632 rows ok); CONTACT red on both, same 6 rows; LIFE 2c / HITBOX 2b pass but unprinted without --verbose: add-on chained. 07:32Z retire-pair-1 started
- 07:36Z ws632-2 received (* World): replaces the ws632-1 add-on (stopped before it started); QUEUED line pushed (6c60d51a5); sent to helper 26 after cldskip-2
- cldskip-2 FAILED (helper 26, c7fb2b7a3, checked): CLOUD PASS; CLOUDGHOST FAIL (3 rows, all among cldskip-1's; the uniforms fix cleared 2); probes retro SAME, overcast SAME (A never held still: verdict on B alone), gamer ERROR (Chrome OOM 6.07 GB)
- retire-pair-1 DONE (WORKER-4, 4b94ee40c): T 8dce16395 15/0, B 23bfe0771 14/0, A 580ae4425 3/0; no FAIL row anywhere; nothing rerun. deform-reds2 started after it
- 07:52Z cldskip-3 received (* World airfields): ref checked; QUEUED line pushed (f9fc1599b); sent to helper 26 after ws632-2
- deform-reds2 DONE (WORKER-4, 07:50-07:52Z): 7/7 points; etrainer 579.626 -> 571.051 kg and carbon base 411.970 -> 408.377 kg first at c4a525f10c (composite wing shear = its skin), with ENERGYBASE rc 1 (4 carbon FAIL rows) there, at bee9695fa4, 9b2a3586f1, f1b796d93; 275d762ee and 4d0145d13 = brutus-1
- cldskip-3 moved to WORKER-4 (freed at 07:52Z; helper 26 told to drop it); a 07:53Z start ran nothing (results folder not a worktree), restarted 07:55Z; CLOUDGHOST PASS 37/37 (PARTIAL pushed)
- ws632-2 DONE (helper 26, 4dd4a5e1b, checked): A b1cc793ed 4/0, B 00457e2f3 4/0; OBSTACLE 'placed car' row ok on both; A's WS-632 rows: HITBOX 2b (12 ok), LIFE 'PASS WS-632: 4 landings appended to the pack (of 4)...'
- 07:59Z ws632-3 received (* World): QUEUED line 965346c73; to helper 26
- 08:07Z ws635-1 (airfields) received: out claude/ci-results-ws635-1-af (the -1 branch is WORKER-3 helper 7's own ws635-1); QUEUED line aa71e4308; chained after cldskip-3
- 08:10Z ws635-1 (airfields) renamed ws635-air-1 by its owner before it started: out claude/ci-results-ws635-air-1 (QUEUED 4e8a7d345); claude/ci-results-ws635-1-af carries only a MOVED note (ae097ed6b); nothing pushed to claude/ci-results-ws635-1
- 08:20Z WORKER-4 CONTAINER RESTART (right after cldskip-3's gamer probe: Chrome OOM-killed, anon-rss ~6.5 GB at 480x270). cldskip-3: retro ERROR (page_rig 150 s page-call limit), overcast SAME (STILL held, 0 px off vs on), gamer OOM -> stopped as asked; retro retry restarted 08:22Z, then ws635-air-1
