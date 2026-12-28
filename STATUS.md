# WORKER-4 status
2026-12-28T06:49:44Z
RUNNING: ptmemo-1a (A0 REDS) since 06:49Z
QUEUE PLACES: 1 ptmemo-1a RUNNING since 06:50Z (A0 REDS, World rocks, 257a2ddf82, ~15-20 min; stopped at 08:12Z if not done) / 2 HOLD for the 08:15Z release count (A0 REDS, moved from 09:00) (A0 REDS; Assist may send a list). The OPENORDER/dartgear/na-1 remainder is already DONE (planes-dc3name-g1 01:58Z, planes-dartgear-1 02:02Z, reds-na-1 05:08Z), so after it there is nothing left to resume / 3 PARKED reds-c2-4 / 4 PARKED planes-ws657-g2 ARCHETYPES rerun / 5 helpers 9, 19, 27 idle; 26 disconnected
PROGRESS (refreshed every 20 min while a job runs): pl-edit-d0 at 01:54Z: 
LIGHT: closed while a heavy job runs (no light jobs queued)

Machine: 4 CPUs, 15 GiB RAM, no swap, node v22.23.5. Full (unshallow) clone.

## Finished jobs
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
noseleg-flown-1 DONE 06:02Z (31719c4e46): DONE-SUM; stol all ok on pre/fix/cowl; cherokee cowl FAIL ground-loop
recut4-merge-2 DONE 07:38Z (16f784c9b7): PASS 8 / FAIL 4 / NO VERDICT 0; selftest PASS
reds-amph-1 DROPPED 08:48Z (A0 REDS, for reds-b4c-4) / reds-plk-1 DROPPED 08:48Z (A0 REDS, for reds-b4c-4)
reds-sb-1 DONE 09:21Z (e2051c60b9): PASS 24 / FAIL 3 / NO VERDICT 0
reds-v2r-4 DROPPED 11:36Z (A0 REDS: inside reds-v3c-4)
reds-b4c-4 STOPPED 11:41Z by A0 (5089454db7): PASS 10 / FAIL 3 (BUILT, UNIFY, CANDIDATES) / NO VERDICT 1 (OPENORDER) / NOT RUN 41 (moved to v3c-4)
ws652-3h DROPPED 13:27Z (owner: moved to WORKER-8 as ws652-3h-w8)
reds-v3c-4 DONE 14:00Z (6e704dd779): PASS 43 / FAIL 2 (BUILT before the build; WINGFLEX 1: arch chinook 1.12 % > 1 % NEW) / NO VERDICT 0 / SKIPPED 0; DERIVED list 53 exit 0
reds-v3c-9b DONE 14:37Z: PASS 38 / FAIL 0 / NO VERDICT 0 / SKIPPED 0
truexg-2b STOPPED 15:26Z by A0 REDS (wrong list), card side ~49 min, no verdicts; replaced by truexg-2c
truexg-2c DONE 17:14Z (a3589c505d): card = master on all 16 gates; 15 PASS both sides, UNIFY FAIL both sides with the same 5 FAIL rows (no card-only, no master-only)
planes-wbstudy-2 DROPPED 18:27Z by A0 REDS (never started here; to be re-placed elsewhere from a committed input; nothing pushed to its branch)
t28-trial-1 REPLACED 19:23Z by t28-trial-2 (A0 REDS), never started
t28-trial-2 REPLACED 19:36Z by t28-trial-3 (A0 REDS), never started
t28-trial-3 REPLACED 19:48Z by t28-trial-4 (A0 REDS), never started
t28-trial-4 REPLACED 19:49Z by t28-trial-5 (A0 REDS), never started
t28-trial-5 DROPPED 19:50Z by A0 REDS (moved to W5 as t28-trial-6), never started
surfid-1s DROPPED 22:00Z by A0 REDS (harness broken; replaced by surfid-2), never started
glareseat-1 MOVED 22:26Z to W2 (A0 REDS), never started
surfid-2 MOVED 22:26Z to W2 (A0 REDS), never started
planes-dc3name-g1 both sides run 23:46Z: B = M on 19 gates (DERIVED, MISSIONFEAS FAIL on both, same rows); OPENORDER rerun pending
pickmeasure-1 DONE 23:55Z (A0 REDS; a measurement): build 0, pickhover exit 0, 2 PICKHOVER lines (same 192/192 both builds; hitPts 0)
planes-dc3name-g1 DONE 01:58Z: branch = master on 20 gates (PASS 18, FAIL 2 same rows; OPENORDER PASS both from the uncapped rerun alone)
planes-dartgear-1 DONE 02:02Z (Planes): build 0, cases 1-4 exit 0 (93b1352ca1)
reds-na-1 DONE 05:08Z (A0 REDS): PASS 28 / FAIL 3 (DMGDAMP, DMGDETERMINISM, NODUMMY) / NV 0; DERIVED 15 lists, list:58 FAIL
solidsw15-1 DONE 05:19Z (A0 REDS; a reading): exit 0, 2 JSON (retro 57 solids, gamer 172)
pickmeasure-2 DONE 05:27Z (A0 REDS; a measurement): exit 0, 2 PICKHOVER lines (hitPts 36 / 31, same = pts on both)
surfid-4d DONE 06:02Z (A0 REDS): run4d exit 0, 3 profiles exit 0; low50 HOME hash = A's (a1ee7f2261), marker low50 present; core restored; 0 ERROR (0afc9c5aee)
surf3-1 STOPPED 06:18Z (A0 REDS: superseded, surf-3 rebased); PROBE + 2 NEGs ERROR (probe stack overflow on A and B), TRAJ IDENTICAL 5/5, PROFILE exit 0; gates not finished
