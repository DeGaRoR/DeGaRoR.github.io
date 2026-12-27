# WORKER-4 status
2026-12-27T05:48:06Z
RUNNING: noseleg-flown-1 RUNNING (Planes fleet fixes) try 2, resumed 02:58Z after a container restart
QUEUE PLACES: 1 noseleg-flown-1 RUNNING try 2, resumed at the flights after a container restart 02:56Z (Planes fleet fixes, input 7f9b783704, job.sh ~2-3 h; A0's order: first after rrf-1) / 2 recut4-merge-2 (A0 REDS, abcc5959d5, destto selftest + 12 gates; Pilot needs it by 09:00) / 3 reds-sb-1 (A0 REDS, slipball-1 312ae396c8 branch side, 27 gates; replaces slipball-1's full battery, which is DROPPED) / 4 reds-plk-1 (A0 REDS, plant-look-1 7d8ae4b918; by ~08:00 is enough) / 5 reds-na-1 (A0 REDS, noseanchor + noseleg-1 fix-up 02d9334d9f branch side, re-pointed) / 6 planes-dc3name-g1 (Planes, two sides, 20 gates; last in A0's order) / 7 ws652-3h (Planes seaplanes, c8d0fac01b, job3.sh ~15 min) / 8 then FREE; planes-wbstudy-2 not before 08:00Z / 9 then planes-dartgear-1 / 10 PARKED reds-c2-4 / 11 PARKED planes-ws657-g2 ARCHETYPES rerun / 12 helpers 9, 19, 27 idle; 26 disconnected
PROGRESS (refreshed every 20 min while a job runs): pl-edit-d0 at 01:54Z: 
LIGHT: closed while a heavy job runs (no light jobs queued)

Machine: 4 CPUs, 15 GiB RAM, no swap, node v22.23.5. Full (unshallow) clone.

## Finished jobs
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
- stonecensus-1 DONE 20:05Z (World rocks & ground, helper 27, 7e1402ba9): pass 2 census exit 0 in 5 min 13 s, output identical to pass 1 (whose exit code is unknown)
- garage-picfresh-1 DROPPED 19:3xZ (A0 Assist: moved to WORKER-3 as picfresh-1b); never started here
- tmfine-1 DONE 19:59Z (World rocks & ground, helper 27, c52978da8): TERRAINMATCH FAIL, 10 rows (w16/w17/w18 strip on gamer and potato + 4 HOME budget); all strips 10645254 tris; pass 2 exits build 0 / fine.js 0 / gate 1
- garage-picfresh-1c DROPPED 20:38Z (A0 Assist: WORKER-1 runs it as 1d); never started here
- reds-grace-cure STOPPED 21:25Z (A0 REDS: tree frozen; 6b40e62f1): STANDYIELD 4 shards FAIL (2/3/3/1); the 20 Deform gates NO VERDICT (STOPPED at 9/22 jobs)
- reds-rr-1 DROPPED 21:26Z (A0 REDS: replaced by reds-rrf-1); never started
reds-rrf-1 DONE 01:21Z (0407a650c8): PASS 52 / FAIL 9 / NO VERDICT 0
