# WORKER-4 status
2026-12-28T16:04:29Z
RUNNING: deform-perfrest-a2 (A0 REDS) since 16:04Z
QUEUE PLACES: 1 deform-perfrest-b RUNNING since 14:47Z (A0 REDS, Deform, 9db38c841c, node, alone) / 2 deform-perfrest-a2 (A0 REDS, Deform, 22c33f26a1, node, alone; after perfrest-b) / 3 deform-perfrest-b2 (A0 REDS, Deform, 3fa063d1b1, node, alone; after perfrest-a2) / 4 deform-quietcut (A0 REDS, Deform, 676c779f89, node, ~40-60 min, alone; after perfrest-b2) / 5 deform-restcareful (A0 REDS, Deform, da39241f79, node, ~15 min, alone; after quietcut) / 6 PARKED reds-c2-4 / 7 PARKED planes-ws657-g2 ARCHETYPES rerun / 8 helpers 9, 19, 27 idle; 26 disconnected
PROGRESS (refreshed every 20 min while a job runs): pl-edit-d0 at 01:54Z: 
LIGHT: closed while a heavy job runs (no light jobs queued)

Machine: 4 CPUs, 15 GiB RAM, no swap, node v22.23.5. Full (unshallow) clone.

## Finished jobs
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
ptmemo-1a DONE 07:01Z (A0 REDS): COMMITHYGIENE PASS, build 0, COVERBLOCKS PASS (711 s); run.sh exit 1, its summary DONE ALL PASS (c65a7cfb9c)
c28-2 DONE 10:02Z (A0 REDS release count, lines 1-9): PASS 7 / FAIL 1 (DMGSCAR 2 of 111) / NV 0 (4c07b53e4c)
deform-ws681h-rc-a DONE 12:48Z (A0 REDS, Deform H on the RC part A): STANDYIELD NO VERDICT (1800 s cap; -> ws681h-sy4); damage gates 17 PASS / 7 FAIL; DMGCERT, COMMITHYGIENE, ARMLOAD, FLATPOST PASS; JOINPARITY FAIL (the 3 base rogues) (d6826d5cee)
ws681h-sy4 DONE 13:14Z (A0 REDS, STANDYIELD in 4 shards): COMMITHYGIENE PASS, build 0, STANDYIELD PASS (4 shards, 1506 s); run.sh exit 1 though its summary says DONE ALL PASS (c285625e22)
deform-gwhy-2 DONE 14:09Z (A0 REDS, Deform analysis): DONE, builds 0/0, plain and diag rc 0, all 4 end hashes SAME (f6b9c90bd1)
deform-cutms-2 DONE 14:15Z (A0 REDS, Deform analysis): DONE, builds 0/0, 3 runs rc 0 (35eaa8aba3)
fseed2 DONE 14:27Z (A0 REDS): DONE ALL PASS (COMMITHYGIENE, build, UPDATE, PLANETHUMB, CANDIDATES, WEARTAB) (2844c5cfdc)
fseed2-rc DONE 14:31Z (A0 REDS, control on the RC tree): DONE ALL PASS, same 6 as fseed2 (a148cc98a9)
stolprobe-1 DONE 14:33Z (A0 REDS, Pilot's STOL probe): build 0, both probes exit 0 (C172 rejected-takeoff at 9 s; STOL Cub liftoff 8 s) (3e89cf7fed)
deform-perfrest-a DONE 14:47Z (A0 REDS, Deform): DONE; build 0, 4 gates PASS, probe PASS with 1 PERFS line (4f9ff4a0bd)
