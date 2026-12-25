# WORKER-4 status
2026-12-25T06:06:43Z
RUNNING: reds-fullph-3b since 02:26Z, resumed at line 5 03:09Z after a container restart (* A0 REDS, URGENT, A0's go, PHYSICS battery)
QUEUE PLACES: 1 WORKER-4: reds-fullph-3b (* A0 REDS, URGENT, A0's go, PHYSICS battery: 13 lines on physics-trial-1 f1b796d93, ~2.5 h, alone) since 02:26Z / 2 WORKER-4 next: ws632-1 (* World, A0 WS-632 batch 2, OWN container: A world/ws632 a4e323487 vs B a0-brutus-2 0fbbae8d2, each built; 14 gates --jobs=2 + HOUSEWORKER --jobs=1; QUEUED line pushed) / 3 helper 9: deform-sz2core F: machine REBOOT 05:36Z at 524/532 (134 gates had GATE lines, cut log 301eed9fb); rerun of the other 347 gates together (--jobs=2, uncapped, GATES_CORE=1) since 05:38Z, ~9 h / 4 helper 19: deform-sz2core M CLAIMED (4d0145d13 full core --jobs=2, built; ~13.6 h; Deform agreed overnight)
PROGRESS (refreshed every 20 min while a job runs): pl-edit-d0 at 01:54Z: 
LIGHT: closed while a heavy job runs (no light jobs queued)

Machine: 4 CPUs, 15 GiB RAM, no swap, node v22.23.5. Full (unshallow) clone.

## Finished jobs
- b3-cook-1 (* A0 Assist ~22:05Z; job file a0-hp3-jobs @ 01e630310 b3-cook-1.txt): build brutus-3 a3f58d5c2, fleet_spots --cook + premises_cook --island jolene, commit only the binary patch + logs under flyDiy/ci/b3-cook-1 -> queued on helper 26 after phys-stabtie-1
- 22:00Z helper 23 archived (idle, never took the M brief, no unpushed work); deform-sz2core M given to NEW helper 27 (session_01RorUqEGtntUGX4rek2gs1f), start refused for the limit, pending. regroup-1 (* Garage, 'on A0's order', ~22:00Z): 54 gates (all exist both sides; BETA/GARAGEIDS/PHONETAP/UISMOKE --jobs=1 own run), 03166b1fa vs 88761dc5a; queued on WORKER-4
- 22:03Z reds-fullb2-3b (* A0 REDS, URGENT with A0's go, ~2.5 h alone): t2-joint-2's base side ABORTED at 3/36 (branch side pushed 15e87b28b, pause noted at 745975693), reds-fullb2-3b started alone on WORKER-4 22:02Z (build exit 0, run_gates_long made); t2-joint-2 base reruns right after
- flr-b2 DONE (helper 20, b160af71a, checked): F 77c44c164 5/5/0 vs BASE 3456d75df 5/5/0; PILOTMATRIX F FAIL (3 regressed) vs BASE FAIL (6 regressed); APSMOOTH FAIL on both, same 4 rows (cub/jodel/c172/mosquito level), only jodel touch 1.06 vs 1.07 Vs differs; helper 20 -> b3trio-1
- 22:04Z A0 REDS (Deform agrees): 'pause deform-sz2core after its line, run reds-fullb2-3b first in your own container, one lane'. Already so: reds-fullb2-3b runs alone in WORKER-4's container since 22:02Z (RUNNING line pushed); deform-sz2core isn't on WORKER-4 (F on helper 9's own machine, M on helper 27, pending), so it shares nothing with it and was not paused
- b3trio-1 CLAIMED by helper 20 (1ae166ec0, 22:05Z, checked); no page gate in the lists, one --jobs=2 run per ref
- sceditopen-1 (* World ~22:07Z, due 26 Dec): A world/sceditopen 4d7479d49 vs B 88761dc5a, SCENERYED,STRIPINC,UISMOKE,BOOT,COMMITHYGIENE,WORLDRENDER --jobs=2; queued right after ws365-b-1 as asked
- 22:16Z regroup-1 WITHDRAWN by its owner * Garage (on A0's order: runs on the owner's box); never started, nothing pushed. t2-joint-2 kept
- 22:22Z b3-cook-1: A0 Assist asked for a line; pushed QUEUED.txt to claude/ci-results-b3-cook-1 (2505bf2a0); helper 26 told the branch is its own (add claim on top)
- gliders-tab1 (* Game ~22:15Z, moved from WORKER-5): fleet_scan --full on f0397c55d + base physics-1 ba48bc7c0 with the new fleet_scan.js, --diff --md; queued on WORKER-4 after gliders-mw1 (Game: run in WORKER-4's own container, helpers never start)
- 22:25Z sceditopen-1: World switched A to 997a8d1db (fixes a regression in 4d7479d); not started yet, so nothing to stop
- 22:40Z gliders-mw1 and gliders-tab1 DROPPED by their owner * Game (moved to WORKER-3); neither started, nothing pushed
- 22:42Z heatfix-wd CANCELLED by its owner * Engines heat (moved to another worker as heat5-wd); never started, nothing pushed
- 22:45Z sceditopen-1: A switched again to e42dd6d2d (re-pins SCENERYED row 41), not started; NEW sceditopen-b-1 (* World): A world/sceditopen-b 1aa29c724 vs B e42dd6d2d, SCENERYED,STRIPINC,UISMOKE,COMMITHYGIENE --jobs=2, queued after sceditopen-1
- 22:57Z b3-cook-1 RE-POINTED by A0 Assist to brutus-3 f205b49a8 (job file a0-hp3-jobs @ 27b1689f6); helper 26 told. phys-stabtie-1 on helper 26: branch side 6 of 21 jobs (running, connected)
- slaunch-1 (* Pilot ~23:10Z): TOW,GLIDE,SAILPLANE --jobs=2, P 6c250cbde (selflaunch-ph) vs B ba48bc7c0 (a0-physics-1), both built; queued on helper 20 after b3trio-1
- 23:10Z slaunch-1 AMENDED by * Pilot: P = 5327d6050 (selflaunch-ph tip, on B); helper 20 told
- 23:40Z slaunch-1 AMENDED again by * Pilot: P = 98dc35570; helper 20 told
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
