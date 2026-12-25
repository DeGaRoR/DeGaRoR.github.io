# WORKER-4 status
2026-12-25T13:20:39Z
RUNNING: undo26-1 (Garage phone UI) since 12:58Z
QUEUE PLACES: 1 WORKER-4: undo26-1 RUNNING since 12:58Z (* Garage phone UI, A0, due 15:30Z: card 4ab742e16a vs base ebe73204f9) / 2 WORKER-4 then: deform-dmgm2 (* Deform: 30073ba2fc, DMGMEMBERS again with the NEG fixed, ~2 min; chained after undo26-1) / 3 WORKER-4 then: ws629-2 (* World: world/ws629 cb75104780, proof uncapped to 10800 s + 3 gates; replaces ws629-1's retry; chained after deform-dmgm2) / 4 WORKER-4 then: boxlive-1 (* World water, A0: 3add6ff37c vs base 51b0cbf4a9, phantom + takeoff + 8 gates; chained after ws629-2) / 5 WORKER-4 then: overrun-2 (* World rocks & ground: b fdc349a0d3 vs m 8c0eaed12d, 6 gates --jobs=2 + patch census b vs m src; chained after boxlive-1) / 6 helper 9: deform-sz2core F: machine REBOOT 05:36Z at 524/532 (134 gates had GATE lines, cut log 301eed9fb); rerun of the other 347 gates together (--jobs=2, uncapped, GATES_CORE=1) since 05:38Z, ~9 h / 7 helper 19: deform-sz2core M CLAIMED (4d0145d13 full core --jobs=2, built; ~13.6 h; Deform agreed overnight) / 8 helper 26: IDLE, on hold (its own permission check wants the user's word to resume after my interrupt); takes no work
PROGRESS (refreshed every 20 min while a job runs): pl-edit-d0 at 01:54Z: 
LIGHT: closed while a heavy job runs (no light jobs queued)

Machine: 4 CPUs, 15 GiB RAM, no swap, node v22.23.5. Full (unshallow) clone.

## Finished jobs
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
- 08:36Z deform-trim received (* Deform, own container): run.sh + trim.js read; QUEUED line pushed; chained after ws635-air-1
- cldskip-3 DONE (WORKER-4, 39f4a3908): CLOUDGHOST PASS 37/37 (cldskip-2's 3 reds gone); retro SAME on its one retry (first ERROR: page_rig 150 s), overcast SAME (STILL held, 0 px), gamer NO VERDICT (Chrome OOM ~6.5 GB at 480x270; container restart)
- 08:58Z fmcut-1 received (* World airfields): ref checked; QUEUED line b2061f164; to helper 19 after deform-sz2core M
- ws632-3 towngeo (helper 26): child A ended ~08:58Z (58 min) with ERROR: 'no town geometry waiting (?town=1 did not defer it)' at towngeo_ab.js:35; child B running; timeout 7200 at ~10:01Z
- deform-sz2core F (helper 9): 2nd machine reboot 09:16Z cut rerun_F_rest at 223/373 with 0 GATE lines (pushed d078a3efa); now the 347 gates in 14 batches of 25, each pushed as it ends (approved)
- 09:23Z deform-trim CANCELLED by * Deform (A0's call: it moves to WORKER-5) before it started; nothing more pushed (its branch keeps my QUEUED note 500a3610d). fmcut-1 moved from helper 19 to WORKER-4 (chained after ws635-air-1)
- 09:30Z ws632-3: World stopped towngeo (superseded by ws632-4 on WORKER-5); helper 26 told to stop it, keep its logs, run the 10 gates
- ws635-air-1 FAILED (WORKER-4): 6/3 of 9; RAIN 6c NEW (base PASS), ROUNDTRIP NEW 'roll-out 1 after the boot runs NO step and links nothing (ran weather roads, links 0)' x2 (base PASS), PROGRAMS row 3 same on base; FRAMECOST PASS
- 09:41Z ws635-air-2 received (* World airfields): ref checked; QUEUED line fc28817c3; chained after fmcut-1
- 09:48Z ws629-1 received (* World, own container): ref + tools read; QUEUED line 0701df829; chained after ws635-air-2
- ws632-3 (helper 26): towngeo ran to timeout 7200 (exit 124, 10:01Z; only A's ERROR line) before the stop landed; told again: no retry, towngeo line 'stopped on World's word (superseded by ws632-4)'; step 2 running on A
- fmcut-1 (WORKER-4): FMIST/CLOUD/CLOUDGHOST PASS, CEIL SAME; retro DIFFERENT (STILL held; forced +1200 m: 2375-2738 px differ, max 168); cloudy ERROR (page-call time-out after Chrome OOM 7.5 GB) -> one retry chained after ws635-air-2
- 10:23Z regroup-oo-a received (* Garage, A0 go): refs checked; QUEUED note (meta.txt) fffe11f8a; chained after ws629-1
- ws635-air-2 FAILED (WORKER-4): 5/1 of 6; GARAGEFIRST 1c NEW ('... and no other (8 sites)'; base PASS); RAIN and ROUNDTRIP fixed; FRAMECOST PASS
- 10:28Z ws635-air-3 received (* World airfields): ref checked; QUEUED line pushed; chained after regroup-oo-a
- fmcut-1 DONE (WORKER-4): FMIST/CLOUD/CLOUDGHOST PASS, CEIL SAME; retro DIFFERENT; cloudy DIFFERENT on its one retry (first ERROR after Chrome OOM 7.5 GB); both DIFFERENT only at forced +1200 m
- ws632-3 (helper 26): step 2 done both sides (b4b58304d): A PATCHWORKER and B COMPSTEPS lost to OOM kills at --jobs=2 (other 9 PASS each side); reruns alone running; told a 3rd time: NO towngeo retry
- ws632-3 DONE (helper 26; summary fixed by WORKER-4, 11788872d): towngeo stopped on World's word (superseded by ws632-4; had timed out, exit 124, A's ERROR only; a 43 s retry was stopped, nothing committed); A 10/0, B 10/0 (PATCHWORKER on A, COMPSTEPS on B OOM-killed at --jobs=2, PASS on reruns alone); OBSTACLE 'placed car' ok both sides
- 11:03Z ws635-air-3 moved to helper 26 (free); WORKER-4 keeps ws629-1, then regroup-oo-a
- 11:04Z helper 26 on hold (its permission check blocks resuming on another session's word after my interrupt); ws635-air-3 back on WORKER-4 after regroup-oo-a
- 11:52Z CANCELLED before start: regroup-oo-a (Garage/A0: moved to WORKER-8; CANCELLED line pushed); ws635-air-3 and hideck-1 (World airfields/A0: moved as ws635-air-3b/hideck-1b; nothing pushed)
- 12:40Z deform-keydiff CANCELLED before start (Deform: superseded by deform-v6 on W2); deform-dmgm moved next, ahead of undo26-1
- ws629-1 DONE (WORKER-4, World): cook exit 0, 789 cells/789 files (4120037 B) committed; proof NO VERDICT (timeout 5400; A: TypeError PR.record is not a function; B cut); one uncapped retry queued after undo26-1
- deform-dmgm FAILED (WORKER-4, Deform): DMGMEMBERS FAIL 94/96: 'NEG the sized bench at half strength' red on Cub (28.17 g) and metal Cessna (9.59 g); 66 s
- 13:06Z ws629-1 retry DROPPED (World), replaced by ws629-2 (cb75104780) in its place
