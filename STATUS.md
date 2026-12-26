# WORKER-4 status
2026-12-26T19:31:44Z
RUNNING: reds-grace-cure (A0 REDS, to the front) since 19:31Z
QUEUE PLACES: 1 WORKER-4: planes-ws657-g2 RUNNING (* Planes: 48f63c0d7b, TAILWHEEL/ARCHETYPES/COMMITHYGIENE + tw_probe x2) / 2 WORKER-4 then: reds-grace-cure (* A0 REDS, A0's order TO THE FRONT: 6d64ab09f7, SIDE=cure run.sh; right after planes-ws657-g2's runs) / 3 WORKER-4 then: garage-picfresh-1 (* A0 Assist, FRONT SLOT: 6a73763c91, 10 steps incl. 10 gates + soft-GL warm; right after planes-ws657-g2's runs) / 4 WORKER-4 then: planes-ws657-g2 ARCHETYPES rerun alone, uncapped (its battery run was cut at 3600 s, no GATE line; A0 default 3) / 5 WORKER-4 then: reds-rr-1 (* A0 REDS, now a PREVIEW: 186e652de6, 15 lines / 6 gates + DERIVED 5 lists; right after planes-ws657-g2's runs) / 7 WORKER-4 then: planes-wbstudy-2 (* Planes: c50cf8d9c9, _wb_study.js e743310198) (held behind reds-rr-1) / 8 WORKER-4 then: planes-dc3name-g1 (* Planes: B 4924952b14 (moved on from 7b3996d590 by Planes) vs M e1957d192a, 20 gates --jobs=2) (held behind reds-rr-1) / 9 WORKER-4 then: slipball-1 (* Game: card 312ae396c8 vs master e1957d192a, run_gates --all --jobs=2 twice; own container) / 10 A Pilot reds helper job, if one arrives, goes before anything not yet started / 11 helper 27: tmfine-1 RUNNING (* World · rocks & ground: 347901026c, fine.js + TERRAINMATCH) since 19:28Z / 12 helpers 9 and 19: idle (deform-sz2core DONE ae7621bd7) / 13 helper 26: idle and disconnected; takes no work
PROGRESS (refreshed every 20 min while a job runs): pl-edit-d0 at 01:54Z: 
LIGHT: closed while a heavy job runs (no light jobs queued)

Machine: 4 CPUs, 15 GiB RAM, no swap, node v22.23.5. Full (unshallow) clone.

## Finished jobs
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
- 13:24Z boxlive-1 CANCELLED before start (World water/A0: moved to WORKER-10)
- undo26-1 DONE (WORKER-4, Garage phone UI): card = base on all 7 gates (PHONETAP FAIL 2 both: no GPU); HISTPENDING NO VERDICT (check prints PASS, exit 0, but no GATE line), raw check exit 0
- deform-dmgm2 FAILED (WORKER-4, Deform): DMGMEMBERS FAIL 94/96: half-strength bench red on Cub (14.91 g) and Jodel (8.36 g); metal Cessna now ok (5.13 g)
- 13:50Z deform-v6c CANCELLED before start (Deform/A0: moved to WORKER-2)
- 13:58Z relrules-2 (Garage phone UI, A0, due 16:30Z) given to NEW helper 27 (WORKER-4 busy with ws629-2); P3 added
- 13:58Z relrules-2 CANCELLED (Garage/A0: moved to WORKER-3); helper 27 told to stop and push nothing more
- 14:27Z overrun-2 moved to helper 27 (free); engmix-1 now next after ws629-2
- 14:48Z World/A0 rule noted: REDS lists have the right of way over ws629-2 (stop at a boundary, restart after ~22:00)
- overrun-2 DONE (helper 27, 3dbf03ee1): TERRAINMATCH FAIL/FAIL (only on m: 5 over-run rows incl. w17 overrun start p95 76.9 mm), PROGRAMS FAIL/FAIL, PAVEXACT OOM both then PASS/PASS alone, PATCHWORKER/PATCHFAR/PREMCOOK PASS; census b 4991 chunks vs m-src 4987
- 16:10Z reds-full4b-4 (A0 REDS) queued right after reds-fullb3-3, ahead of ws629-2's gates
- 16:16Z reds-fullb3-3 cut to lines 1-9 (A0 REDS: 10-14 moved to reds-fullb3-3t, W1); then reds-full4b-4
- 16:19Z wallride-s1 WITHDRAWN before start (Planes fleet/A0: moved to W9); nothing pushed (its QUEUED note stays)
- deform-sz2core M END (helper 19, d5d776e0e): 479 distinct gates, PASS 436 / FAIL 43 / NO VERDICT 0 (reruns: STRIPINC PASS, INSTANT PASS, DMGGEAR FAIL); joint summary waits for F (helper 9)
- 16:28Z reds-full4b-4 CANCELLED here (A0 REDS: another worker); never started
- 16:39Z cardtrip-t1b DROPPED before start (Game: moved to WORKER-3); nothing more pushed
- 17:14Z ws629-2 DONE as superseded/withdrawn (World/A0): proof exit 2 NO VERDICT, gates not run (6a125f822); ws629-3 withdrawn before start
- tmbuilt-1 DONE (helper 27, b44131f61): TERRAINMATCH FAIL/FAIL (only on m: 5 over-run rows); the w16/w17/w18 strip rows identical b vs m; no worst-points list in the json
- reds-fullb3-3 STOPPED after line 9 (A0 REDS; 10-14 to W1) 17:37Z (2e822c35d): lines 1-9 PASS 21 / FAIL 5 (SKIS, MISSIONFEAS, TAKEOFF, FLOATSCLASSIC-WATER, TREECRASH) / NO VERDICT 0
- deform-sz2core DONE (helpers 9 F + 19 M; joint summary ae7621bd7): FAIL; F 430/50/1 (481), M 436/43/0 (479); 19 gates differ; SIZECORE/SIZING on F only (SIZING NO VERDICT)
- tmsplit-1 DONE (helper 27, 19ce3c25e): TERRAINMATCH FAIL/FAIL; only on V1: 'grass one's cells round a strip split' row; w18 strip p95 9.43->8.66, creased 130->51; w16/w17 same; HOME rows same
- reds-b3node-1 DONE 19:13Z (A0 REDS, 7136ece73+): PASS 9 / FAIL 1 (PILOTPAGE (4): 'no page target', a page that never came up) / NO VERDICT 0
- 20:37Z engmix-1 DROPPED (Engines heat: moved to WORKER-10 as engmix-1b); never started; worktrees removed
- 20:42Z floatcg-p1 WITHDRAWN (Planes fleet / A0 REDS: moved to WORKER-3); never started; its branch left to W3
- w16ref-1 DONE (helper 27, 15bfd964f): w16 strip p95 V0 7.1 / Va 3.0 / Vb 7.1 / Vc 3.0; all-strip tris 10.6M / 18.7M / 13.5M / 24.6M; (2) needed tris.js (node -e argv fault in the job's command)
- recut2-base DONE 01:31Z (Pilot reds helper, 7e6f6ec09): PASS 16 / FAIL 15 / NO VERDICT 0; TOUR PASS in 5150 s on its 3rd run (first two cut at its own 3600 s)
- stonecensus-1 DONE 18:53Z (World rocks & ground, helper 27, 4aa302df9): census exit 0 in 4 min 58 s; 1 SETS + 3 CENSUS2 lines
