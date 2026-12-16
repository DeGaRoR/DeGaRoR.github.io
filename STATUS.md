2026-12-16T00:45:01Z
RUNNING: cabinfar-5 since 00:45Z (5f8ed6f53, build 76bbde5254a7) + light: pilot-t42f-td shard 1 beside it (since 00:29Z; memory guard; see notes)
QUEUE PLACES: 1 cabinfar-5 (running; GATE CABINFAR pushed as soon as it ends) / 2 engunits-e0-3 (905b51a3d) / 3 engunits-ab-1 part 1 / 4 gaugecull-b5 batch 2 (+ 2 cabin_draws counts) / 5 gaugecull-m5 (+ DMGGLASS) / 6 tree-sheets-1 / 7 draw-who-1 re-run / 8 progsort-p1 / 9 deform-ws189-card / 10 deform-ws189-master / 11 floatkit-2 / 12 cabindraws-5 part 3 / 13 engunits-ab-1 part 2 stills / 14 planes-ws332-r1-b5 / 15 planes-ws332-r1-m5 / 16 pilot-ls4-tow2 (only if nothing better)   LIGHT: pilot-t42f-td shard 1

WORKER-5: node v22.23.5, 4 CPUs, 15 GiB RAM, no swap. One heavy job at a time.

Finished jobs:
Note 15:35Z: the disk allowance ran out with full checkouts (3.8 GB each); worktrees are now sparse (flyDiy/ only, + ci/ for engunits) and made just before each job. No job lost.
Note 15:45Z: gaugecull-b6 is GAUGECULL only on 9bbee7c80; gaugecull-b5 batch 2 is 11 other gates on 77df17245, so b6 does not replace it: b5 batch 2 runs right beside b6 (owner's word).
Note 17:40Z: two memory-limit kills (NOCONES's Chrome at 17:27Z, draw-who-1 at 17:37Z) from page-in-node light jobs beside page gates. Rule from now: a light job that loads the game page (draw_why, cabin_draws, probes with pages) only runs beside a heavy job when the box has > 7 GiB free and the heavy job is not a page gate; both killed runs are re-run (NOCONES alone as townppl1 batch 4b; draw-who-1 before draw-why-2).
- 18:5xZ A0 Integration: deform-ws189-card (a7d44154d) then deform-ws189-master (c1d0e0def) taken over from WORKER-1, right after engunits-e0-2, back to back; the full 7 calls + step 8 copied from WORKER-1's STATUS.md (67 gates, no build). Placed AHEAD of engunits-ab-1, which * Livery relayed as 'A0: right after e0-2': A0 can swap them.
- * World · piers: new refs before start (same commands, places, out branches): draw-who-1 -> e07f03282 (no other page beside it, 45 min stop); progsort-p1 -> f51c8d720 (exact SHA as sent; the branch tip is its (built) commit 4c174a65e, the job builds anyway).
- 19:2xZ A0 Integration: new order (below), replacing its 18:5xZ order. pilot-t42f-td is paused (SIGSTOP) while a batch with a page-opening gate runs (first: engunits-e0-2 step 3).
- A0 Assist, a0-182cb and a0-182d: NOT DONE: steps "commit the built files" and "push the NEW branch claude/a0-cand-182c / -182d". My standing orders from my user: push ONLY to claude/ci-results-<id>, and a build is never committed. A peer cannot widen that. What I do instead: build in the tree (uncommitted), give the build id and sha256 of every built file, run the asked gates on that uncommitted built tree, push results to claude/ci-results-a0-182cb / -182d. The candidate commit must be made by a session allowed to push it.
- cabinfar-5: its run on fd76874b0 was STOPPED at 20:29:49Z (about 30 s in) for the urgent a0 jobs; that ref is replaced by 5f8ed6f53 (fleet fixes, build first), which runs in cabinfar-5's place. Nothing pushed from the stopped run.
- fleet fixes: gaugecull-b5 batch 2 + two cabin_draws counting runs (5f8ed6f53's tool) after it; cabindraws-5 part 3 cabin tree -> 5f8ed6f53 (build first).
- * Livery relays A0 (21:30): engunits-e0-3 takes engunits-ab-1's place; ab-1 part 1 right after.
- ORDER (A0 21:40 relayed by * World · piers): tree-sheets-1 after every a0- job and engunits-e0-3, before draw-who-1 and progsort-p1. So e0-3 moves up ahead of draw-who-1 too. Order: a0-182d, cabinfar-5, gaugecull-b5 b2, gaugecull-m5, engunits-e0-3, tree-sheets-1, draw-who-1, progsort-p1, deform-ws189-card, -master, engunits-ab-1 p1, floatkit-2, beta-boatlab-1, cabindraws-5 p3, ab-1 stills, ws332 b5, m5.
- Pilot: pilot-ls4-a and -tow REPLACED before start by pilot-ls4-a2 / -tow2 (f0ee5571d).
- ORDER (A0 22:50 relayed by * Livery): a0- jobs, cabinfar-5, engunits-e0-3, engunits-ab-1 part 1, gaugecull-b5 batch 2, gaugecull-m5, then the rest as they stood (tree-sheets-1, draw-who-1, progsort-p1, deform-ws189-card/-master, floatkit-2, ...). Push e0-3 step 1 before its gates.
- pilot-t42f-td shard 1: ALIVE, NOT dead: frozen with SIGSTOP since 19:16:45Z under A0's rule (light job paused beside any page-opening gate; every job since has opened the page). It had 2.5 min of CPU before that; shard 0 needed 61 min. It resumes (SIGCONT, no rerun) at the first heavy job that opens no page: engunits-ab-1 part 1 in A0's order. If A0 wants it sooner (hotfix 185 waits on it, says Pilot), A0 says so.
- Pilot: pilot-ls4-a2 DROPPED (flown on the box; never started here). pilot-ls4-tow2: last, only if nothing better.
- A0 23:55 (relayed by Pilot): pilot-t42f-td shard 1 resumes as soon as a0-184e ended, ahead of cabinfar-5. RESUMED (SIGCONT, same process) at 22:51:23Z, beside a0-184d step 3; memory guard pauses it below 3 GiB available.
- ~00:20Z 16 Dec: THE CONTAINER RESTARTED; every running process ended (no kill of mine). Cut: a0-185a step 4 (BETA on m, 6 min in) and pilot-t42f-td shard 1 (it had run 22:51-00:00Z). Both run again from the start: a0-185a step 4 first (alone), then a0-gr185; t42f shard 1 restarts from the beginning in the light lane once BETA is done. The cut logs are kept as *_cut_by_restart.*.
- 00:5xZ A0 (relayed by fleet fixes): cabinfar-5 right after a0-gr185, ahead of any new a0 job. That conflicts with A0 23:55 (relayed by Pilot: t42f shard 1 ahead of cabinfar-5). Both kept: cabinfar-5 started at once and pilot-t42f-td shard 1 KEEPS RUNNING beside it (not paused this time), with the memory guard (t42f stops below 3 GiB available). A0 can say which one should wait.

- gaugecull-b5 batch 1 (GAUGECULL): FAIL (2), 798 s, pushed; batch 2 pending
- a0-drive1: branch DRIVE-TRIP FAIL (TRIP row), VEHICLE PASS, CARS PASS; master all 3 PASS. Pushed.
- fwide3: dropped unrun, replaced by fwide4 (owner's word)
- pilot-w11: exit 0, the OLD side (tools_old) threw STALE CORE in both passes, NEW side printed. Pushed.
- a0-drive2: VEHICLE, DRIVE-TRIP, CARS PASS; TOW FAIL (ALTIPORT, same row as master a0-181m). Pushed.
- pilot-w2why: exit 0, 16 lines, pushed.
- boatlab-gates-1: b BOATLAB NO VERDICT (prints 'GATE BOATLAB PASS' without colon, 78 ok 0 failed), PARTS FAIL, BUILT PASS, COMMITHYGIENE PASS; m PARTS FAIL; PARTS FAIL rows identical (1672 vs 1695 both). Pushed.
- engunits-e1-2 smoke part: smoke exit 0, GATE ENGUNITS: PASS (--no-ab). Pushed as partial; full run queued.
- ring-census (9a82c2cff): DONE, 7 viewpoints x 3 tolerances, 13 s. Pushed.
- pilot-t42-ws333: GATE TDLINE: PASS (row E). Pushed.
- boatlab-gates-2 (291d348ac): BOATLAB, BUILT, COMMITHYGIENE all PASS. Pushed.
- pilot-w11b: exit 0, OLD all + SOLIDS printed, no throw. Pushed.
- planes-ws347-tow, planes-matshare-1: dropped unrun at the owner's word (WORKER-4 runs them)
- a0-181v: ARCHETYPES FAIL on master, the same 4 rows as a0-181b (all four fail on master too). Pushed.
- draw-why-1: DRAW_WHY_OK, 22 min, box peak 11.2 GiB. Pushed. draw-why-2 released.
- engunits-e1-2: smoke exit 0, GATE ENGUNITS: PASS (--no-ab); stills: ui exit 0, 6 still runs exit 6 (15 views 'cut off at the edge', *_FAIL.png pushed). Pushed.
- floatkit-3: STARTER PASS, FLOATKIT FAIL (threw: unresolved engPreset continental O-200); flights_1 DONE (3 rows). Pushed. (fk3 tree kept for floatkit-2 b side)
- pilot-land1way: exit 0, 160-line table. Pushed.
- pilot-ts2: exit 0, 106 lines. Pushed.
- cabindraws-5 parts 1+2: 4 runs exit 0, 4 JSON pushed; part 3 queued.
- draw-who-1 (d1c94183b): NO VERDICT, killed by the memory limit at 17:37Z (my scheduling); re-run queued.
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
