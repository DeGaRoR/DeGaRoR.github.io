2026-12-16T02:24:55Z
RUNNING: RUNNING: engunits-e0-4 since 02:17Z (step 1 _engunits_check); light lane free
QUEUE PLACES: QUEUE PLACES: 1 gaugecull-b5 b2+counts / 2 gaugecull-m5 / 3 tree-sheets-1 / 4 draw-who-1 / 5 progsort-p1 / 6 deform-ws189-card / 7 deform-ws189-master / 8 floatkit-2 / 9 cabindraws-5 p3 / 10 engunits-ab-1 p2 / 11 planes-ws332-r1-b5 / 12 planes-ws332-r1-m5 / 13 pilot-ls4-tow2

WORKER-5: node v22.23.5, 4 CPUs, 15 GiB RAM, no swap. One heavy job at a time.

Finished jobs:
- 18:5xZ A0 Integration: deform-ws189-card (a7d44154d) then deform-ws189-master (c1d0e0def) taken over from WORKER-1, right after engunits-e0-2, back to back; the full 7 calls + step 8 copied from WORKER-1's STATUS.md (67 gates, no build). Placed AHEAD of engunits-ab-1, which * Livery relayed as 'A0: right after e0-2': A0 can swap them.
- * World · piers: new refs before start (same commands, places, out branches): draw-who-1 -> e07f03282 (no other page beside it, 45 min stop); progsort-p1 -> f51c8d720 (exact SHA as sent; the branch tip is its (built) commit 4c174a65e, the job builds anyway).
- A0 Assist, a0-182cb and a0-182d: NOT DONE: steps "commit the built files" and "push the NEW branch claude/a0-cand-182c / -182d". My standing orders from my user: push ONLY to claude/ci-results-<id>, and a build is never committed. A peer cannot widen that. What I do instead: build in the tree (uncommitted), give the build id and sha256 of every built file, run the asked gates on that uncommitted built tree, push results to claude/ci-results-a0-182cb / -182d. The candidate commit must be made by a session allowed to push it.
- fleet fixes: gaugecull-b5 batch 2 + two cabin_draws counting runs (5f8ed6f53's tool) after it; cabindraws-5 part 3 cabin tree -> 5f8ed6f53 (build first).
- * Livery relays A0 (21:30): engunits-e0-3 takes engunits-ab-1's place; ab-1 part 1 right after.
- ORDER (A0 21:40 relayed by * World · piers): tree-sheets-1 after every a0- job and engunits-e0-3, before draw-who-1 and progsort-p1. So e0-3 moves up ahead of draw-who-1 too. Order: a0-182d, cabinfar-5, gaugecull-b5 b2, gaugecull-m5, engunits-e0-3, tree-sheets-1, draw-who-1, progsort-p1, deform-ws189-card, -master, engunits-ab-1 p1, floatkit-2, beta-boatlab-1, cabindraws-5 p3, ab-1 stills, ws332 b5, m5.
- Pilot: pilot-ls4-a and -tow REPLACED before start by pilot-ls4-a2 / -tow2 (f0ee5571d).
- ORDER (A0 22:50 relayed by * Livery): a0- jobs, cabinfar-5, engunits-e0-3, engunits-ab-1 part 1, gaugecull-b5 batch 2, gaugecull-m5, then the rest as they stood (tree-sheets-1, draw-who-1, progsort-p1, deform-ws189-card/-master, floatkit-2, ...). Push e0-3 step 1 before its gates.
- Pilot: pilot-ls4-a2 DROPPED (flown on the box; never started here). pilot-ls4-tow2: last, only if nothing better.
- ~00:20Z 16 Dec: THE CONTAINER RESTARTED; every running process ended (no kill of mine). Cut: a0-185a step 4 (BETA on m, 6 min in) and pilot-t42f-td shard 1 (it had run 22:51-00:00Z). Both run again from the start: a0-185a step 4 first (alone), then a0-gr185; t42f shard 1 restarts from the beginning in the light lane once BETA is done. The cut logs are kept as *_cut_by_restart.*.
- 00:5xZ A0 (relayed by fleet fixes): cabinfar-5 right after a0-gr185, ahead of any new a0 job. That conflicts with A0 23:55 (relayed by Pilot: t42f shard 1 ahead of cabinfar-5). Both kept: cabinfar-5 started at once and pilot-t42f-td shard 1 KEEPS RUNNING beside it (not paused this time), with the memory guard (t42f stops below 3 GiB available). A0 can say which one should wait.
- ~01:06Z 16 Dec: SECOND CONTAINER RESTART; every process ended. Cut: engunits-e0-3 step 2 (30 s in; step 1 had ended rc 0 and is pushed) and pilot-t42f-td shard 1 (00:29-01:06Z). Both restarted at once from the start; cut logs kept as *_cut_by_restart*.
- 01:3xZ A0 Integration (directly): defaults-g1 (from * World, not yet arrived) runs after engunits-ab-1 part 1, ahead of gaugecull-b5. The chain holds after ab-1 part 1 for it; if it has not arrived by then, the chain goes on and defaults-g1 runs as soon as it comes.
- * Livery: engunits-e0-4 (75081a8a1, build 1c8ff35aa7c9; master 9fe29d77f build d267b2482c6b) placed behind ab-1 part 1, after defaults-g1 (A0's order came first). The light lane is held by pilot-t42f-td shard 1, so e0-4 step 1 does not run beside ab-1.
- * World: defaults-g1 ARRIVED (39af55462, build bd965d91d252). Runs as soon as engunits-ab-1 part 1 ends: GFX first (pushed at once), then the other 7, then FRAMECOST (t42f paused), then FRAMECOST + any red on master 9fe29d77f.
- * World for A0: defaults-g2 (bbe9818e3 on train 185, build 7d0461798fce) right after defaults-g1, ahead of engunits-e0-4. No train-185 FRAMECOST log of 677718585 here, so FRAMECOST also runs on 677718585 (build 2d234c7a2ed3, the same id as a0-gr185's build).

- (earlier finished jobs: see finished list in git history of this branch, and each claude/ci-results-<id> branch)
- townppl1 batches 1-6: PASS except PREMRASTER, PREMCOOK, ASSETS, FRAMECOST (18 rows) FAIL; NOCONES NO VERDICT (killed), re-run 4b pending. Pushed.
- fwide4: part1 9 PASS + COVERBLOCKS FAIL; FRAMECOST branch FAIL (16), master FAIL (18): 16 same, 2 master-only (taxi/tris.main cub+cessna). Pushed, fwide4 DONE.
- progsort-u1: PROGSORT PASS, PROGSORT-SELFTEST PASS. Pushed.
- pilot-l1w-b (fix): GATE ONEWAYLAND: FAIL (2) (w2 story final, 0 and 1 kt). Pushed.
- pilot-l1w-x (mutant, expected red): GATE ONEWAYLAND: FAIL (28). Pushed.
- draw-why-2: WITHDRAWN by its owner, dropped unrun.
- townppl1 DONE: 17 PASS; FAIL PREMRASTER, PREMCOOK, ASSETS, NOCONES (re-run alone), FRAMECOST (18).
- pilot-l1w-b2: GATE ONEWAYLAND: PASS. Pushed.
- fwrow7 (M c1d0e0def x3, B 97480bbfe x3, alone): planting row M FAIL 3/3 (0 plants); B ok 2/3 (1348, 1369), FAIL 1/3 (run2, 0 plants). Pushed.
- planes-arch2 (b297e60ed): archaeopteryx BAKE rejected-takeoff 27 s, JOINED completed; ls4 BAKE capsized, JOINED rejected-takeoff 8 s; motorglider both completed; caravan BAKE completed, JOINED rejected-takeoff 8 s. Pushed.
- engunits-e0-2 (a8c603a27 vs master c1d0e0def, built): step 1 FRAMES/PARTS/ENGCONFIG FAIL, JOINPARITY '3 FAIL', identical both sides; step 2 ui exit 0; step 3 branch 16 PASS / 3 FAIL (UISMOKE, PHONETAP no GPU, GARAGETAPS), master 15/3 same rows; ENGUNITS PASS, check 5 761 s. Pushed.
- a0-183p (a0c0713c1, alone): GATE BETA: FAIL, 1 row ('categorizes extra rows as WIP'); the beta boot all 11 ok; 'pictures are current' ok this time. Pushed.
- gaugecull-b6 (9bbee7c80): GAUGECULL PASS (632 s), DMGGLASS PASS (154 s, browser part ran). Pushed.
- a0-183r (288999f43, alone, direct): GATE RETRACT: PASS, 1359 s, 0 FAIL rows. Pushed.
- a0-182cb (97f6c494c, build 4a49e3b577d8 UNCOMMITTED, no candidate branch - not allowed): BUILT, COMMITHYGIENE, BUILD, JOIN PASS; SPAWNSEAT and SIMWORKER-START print 'PASS - N checks' (runner table FAIL on format), rows all ok. Pushed.
- a0-182d (9154e530f, build bd15775a85b9 UNCOMMITTED, no candidate branch - not allowed): STOPPED at A0 Assist's word after step 4 branch. Step 2: SIMWORKER-PAGE FAIL (4), SIMWORKER-PLACE FAIL (12), others PASS; UISMOKE PASS whole; FRAMECOST branch FAIL (16). Pushed.
- beta-boatlab-1 (53a041fad, alone, full history): GATE BETA: FAIL, 1 row: 'pictures are current' (50, 106, 107, 111); WIP row ok. Pushed.
- a0-185cam (e8a8f6f53, build 4804e22b7e87 uncommitted): GARAGEBUGS-PAGE PASS, GARAGEBUGS PASS. Pushed.
- a0-184e (c1ef6f9ca vs 5714c1ee1): FRAMECOST FAIL (16) both, identical rows and numbers. Pushed.
- a0-184fin (5bd83b5d7): BUILT PASS, COMMITHYGIENE PASS. Pushed.
- a0-184d (c1ef6f9ca vs 5714c1ee1): step 1 all 9 PASS; step 3 SIMWORKER-PAGE FAIL (4), rest PASS; step 4 master the same 4 rows. Pushed.
- a0-184ls (fa421f465, build 36f9b368631a uncommitted): STOPPED at A0 Assist's word in step 1; FLIGHTREC, UISMOKE, BOOT, GFX, PROGRAMS PASS; rest NO VERDICT. Pushed.
- a0-185a (6fc66c872, build 3848f42f57e7 uncommitted vs 5bd83b5d7): step 1 all 12 PASS; FRAMECOST 16 = 16 same; BETA b FAIL (pictures current), m FAIL (pictures current + WIP row; first m try cut by the restart). Pushed.
- a0-gr185 (c73d9f07f, build 2d234c7a2ed3 uncommitted): step 1 all 12 PASS; FRAMECOST 16 = hotfix 184's 16, no number changed. Pushed.
cabinfar-5 (5f8ed6f53, build 76bbde5254a7): CABINFAR FAIL (7), FRAMECOST FAIL (18), JOINPARITY 4 FAIL, 4 PASS
- engunits-e0-3 (905b51a3d): step 1 exit 0 (3 stills); step 2 9 PASS / 4 FAIL; master a0c0713c1 same 4 FAIL, rows identical
- engunits-ab-1 part 1 (f3c8796cc vs 2d66eb3ff): SELF PASS, AB 49/49 identical, COOL PASS (base+head), ENGUNITS PASS (part 2 queued)
- defaults-g1 (39af55462, build bd965d91d252): 8 gates PASS; FRAMECOST b FAIL 17 / m 9fe29d77f FAIL 16; branch only: cub stand/draws.main 1045 (m 1044)
- defaults-g2 (bbe9818e3, build 7d0461798fce): 5 gates PASS (ROCKMAP 7a/7b ok); FRAMECOST b FAIL 17 / t185 677718585 FAIL 16; branch only: cub stand/draws.main 1045 (t185 1044)
- pilot-t42f-td (cf58b78d9, build 46b3f99efe1a): shard 0 TDLINE PASS; shard 1 TDLINE FAIL (2), both beaverF (3rd start of shard 1 after 2 restarts)
