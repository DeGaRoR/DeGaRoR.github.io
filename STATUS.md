2026-12-16T07:20:51Z
RUNNING: cabindraws-6 (acbfbfba6, five counts) since 07:15:37Z
QUEUE PLACES: 1 cabindraws-6 (running) / 2 tree-sheets-2 (replaces tree-sheets-1 steps 2-4) / 3 draw-who-1 / 4 progsort-p1 / 5 deform-ws189-card / 6 deform-ws189-master / 7 floatkit-2 / 8 engunits-ab-1 part 2 / 9 planes-ws332-r1-b5 / 10 planes-ws332-r1-m5 / 11 presetnote-1

WORKER-5: node v22.23.5, 4 CPUs, 15 GiB RAM, no swap. One heavy job at a time.

Finished jobs:
- 18:5xZ A0 Integration: deform-ws189-card (a7d44154d) then deform-ws189-master (c1d0e0def) taken over from WORKER-1, right after engunits-e0-2, back to back; the full 7 calls + step 8 copied from WORKER-1's STATUS.md (67 gates, no build). Placed AHEAD of engunits-ab-1, which * Livery relayed as 'A0: right after e0-2': A0 can swap them.
- * World · piers: new refs before start (same commands, places, out branches): draw-who-1 -> e07f03282 (no other page beside it, 45 min stop); progsort-p1 -> f51c8d720 (exact SHA as sent; the branch tip is its (built) commit 4c174a65e, the job builds anyway).
- A0 Assist, a0-182cb and a0-182d: NOT DONE: steps "commit the built files" and "push the NEW branch claude/a0-cand-182c / -182d". My standing orders from my user: push ONLY to claude/ci-results-<id>, and a build is never committed. A peer cannot widen that. What I do instead: build in the tree (uncommitted), give the build id and sha256 of every built file, run the asked gates on that uncommitted built tree, push results to claude/ci-results-a0-182cb / -182d. The candidate commit must be made by a session allowed to push it.
- fleet fixes: gaugecull-b5 batch 2 + two cabin_draws counting runs (5f8ed6f53's tool) after it; cabindraws-5 part 3 cabin tree -> 5f8ed6f53 (build first).
- ORDER (A0 21:40 relayed by * World · piers): tree-sheets-1 after every a0- job and engunits-e0-3, before draw-who-1 and progsort-p1. So e0-3 moves up ahead of draw-who-1 too. Order: a0-182d, cabinfar-5, gaugecull-b5 b2, gaugecull-m5, engunits-e0-3, tree-sheets-1, draw-who-1, progsort-p1, deform-ws189-card, -master, engunits-ab-1 p1, floatkit-2, beta-boatlab-1, cabindraws-5 p3, ab-1 stills, ws332 b5, m5.
- ORDER (A0 22:50 relayed by * Livery): a0- jobs, cabinfar-5, engunits-e0-3, engunits-ab-1 part 1, gaugecull-b5 batch 2, gaugecull-m5, then the rest as they stood (tree-sheets-1, draw-who-1, progsort-p1, deform-ws189-card/-master, floatkit-2, ...). Push e0-3 step 1 before its gates.
- Pilot: pilot-ls4-a2 DROPPED (flown on the box; never started here). pilot-ls4-tow2: last, only if nothing better.
- ~00:20Z 16 Dec: THE CONTAINER RESTARTED; every running process ended (no kill of mine). Cut: a0-185a step 4 (BETA on m, 6 min in) and pilot-t42f-td shard 1 (it had run 22:51-00:00Z). Both run again from the start: a0-185a step 4 first (alone), then a0-gr185; t42f shard 1 restarts from the beginning in the light lane once BETA is done. The cut logs are kept as *_cut_by_restart.*.
- ~01:06Z 16 Dec: SECOND CONTAINER RESTART; every process ended. Cut: engunits-e0-3 step 2 (30 s in; step 1 had ended rc 0 and is pushed) and pilot-t42f-td shard 1 (00:29-01:06Z). Both restarted at once from the start; cut logs kept as *_cut_by_restart*.
- * Livery: engunits-e0-4 (75081a8a1, build 1c8ff35aa7c9; master 9fe29d77f build d267b2482c6b) ran after defaults-g1 and defaults-g2 (A0 orders came first).
- * Pilot: pilot-ls4-tow2 WITHDRAWN (never started). pilot-bvlim (a3de79a66, build d1493ca7ad63) runs in the light lane at once.
- pl-impshare-fc (* Perf Lead; pl- goes first): after gaugecull-m5, two worktrees (a88ee267d, then hotfix 185 e723d4d08) instead of a checkout -f in one tree. pavmem-1 (* World, A0's job; 8 GiB heap, a page process): alone right after it, before tree-sheets-1 (which wants nothing with a page beside).
- cabinfar-6 step 1 done (CABINFAR FAIL (2), pushed); its steps 2-4 DROPPED: replaced by cabinfar-7 (b 6b7dcb18e build 1daf36caa737, g 07128c0f7 build a2b9cab57454, m e723d4d08). cabinfar-7 steps 1-2 after pavmem-1; steps 3-4 in arrival order (end of the queue). A0 can reorder.
- pl-impshare-fc2 (* Perf Lead) runs before rockdraw-2: the standing rule puts pl- ids ahead of other orders (a0- first, then pl-/perf-). rockdraw-2 right after it, then pavmem-1.
- * World ~05:10Z: pavmem-2 (9926fb3b2) REPLACES pavmem-1 runs 2-3 (dropped, pavmem-1 closed and pushed), same place: after cabinfar-8. Its ref was not on origin at 05:12Z; the script fetches at its turn, 20 tries 1 min apart. rockdraw-3 already stopped; rockdraw-4 done 04:42Z.
- * World ~04:32Z: rockdraw-4 replaced rockdraw-3 (stopped 8 min in); rockdraw-4 DONE 04:42Z, pushed.
- cabinfar-8 (fleet fixes, acbfbfba6, committed build 1daf36caa737): alone right after cabinfar-7 step 2, before pavmem-1 runs 2-3 (a box turn waits). cabinfar-7 steps 3-4 stay at the end of the queue.
- pl-base186-1 (* Perf Lead, ~05:05Z): runs right after cabinfar-7 step 2, ahead of cabinfar-8 (user's rule: a0- > pl-/perf- > others). Its cmd's '&&' before FRAMECOST becomes ';' as the job asks (FRAMECOST even if the first set is red).
- pavmem-2: its ref reached origin before 07:09Z; it ran right after cabinfar-7 steps 3-4 (A0 Integration's order).
- a0-189a (* A0 Assist, ~05:35Z; a landing waits): right after tree-sheets-1 step 1 (its steps 2-4 held by wait_tree-sheets-1 until a0-189a ends).
- A0 Integration ~05:40Z: after tree-sheets-1 step 1 and a0-189a: cabinfar-7 steps 3-4 (one gate per run_gates call, pushed as each ends), pavmem-2 if its ref is there, then tree-sheets-1 steps 2-4, then the rest.
- cabindraws-6 (fleet fixes ~05:45Z, replaces cabindraws-5 part 3): after cabinfar-7 steps 3-4 and pavmem-2 (A0's explicit #2, if its ref is there), before tree-sheets-1 steps 2-4. A0 can move it.
- tree-sheets-2 (* World · piers ~06:15Z) REPLACES tree-sheets-1 steps 2-4, same place (after cabindraws-6). Its M FRAMECOST is not run: pl-base186-1 holds one for 008d91cf1 (--jobs=1).
- presetnote-1 (* World ~07:20Z, 'after pavmem-2, not urgent'): pavmem-2 already done, so at the end of the queue in arrival order; A0 can move it.

- engunits-ab-1 part 1 (f3c8796cc vs 2d66eb3ff): SELF PASS, AB 49/49 identical, COOL PASS (base+head), ENGUNITS PASS (part 2 queued)
- defaults-g1 (39af55462, build bd965d91d252): 8 gates PASS; FRAMECOST b FAIL 17 / m 9fe29d77f FAIL 16; branch only: cub stand/draws.main 1045 (m 1044)
- defaults-g2 (bbe9818e3, build 7d0461798fce): 5 gates PASS (ROCKMAP 7a/7b ok); FRAMECOST b FAIL 17 / t185 677718585 FAIL 16; branch only: cub stand/draws.main 1045 (t185 1044)
- pilot-t42f-td (cf58b78d9, build 46b3f99efe1a): shard 0 TDLINE PASS; shard 1 TDLINE FAIL (2), both beaverF (3rd start of shard 1 after 2 restarts)
- engunits-e0-4 (75081a8a1, build 1c8ff35aa7c9): ENGUNITS PASS; run.sh exit 0; step 3 9 PASS / PARTS FAIL; master 9fe29d77f PARTS same 2 rows
- pilot-bvlim (a3de79a66, build d1493ca7ad63): TDLINE FAIL (1), beaverF no damage in the turns (1 of 10)
- gaugecull-b5 (77df17245): GAUGECULL FAIL (2); batch 2 10 PASS / FRAMECOST FAIL (18); cabin_draws counts cub 1196->1176, c172 1217->1187
- gaugecull-m5 (c1d0e0def): 10 PASS + FRAMECOST FAIL (18), same rows as b5 (taxi tris numbers differ); DMGGLASS PASS
- pl-impshare-fc (a88ee267d vs hotfix 185 e723d4d08): FRAMECOST b FAIL 41 (cub did not boot; SELF-TEST, G906 FAIL) / m FAIL 16
- rockdraw-1 (d9c692fc7): classic exit 0 / new exit 0; stand draws.main 1044 / 1045
- cabinfar-6 (9567db6b8): step 1 CABINFAR FAIL (2), C8 x2; steps 2-4 dropped (-> cabinfar-7)
- pl-impshare-fc2 (74d54b067): FRAMECOST FAIL (16) = hotfix 185's rows; IMPSHARE PASS
- rockdraw-2 (99bf59298): exit 0 x2; only I:coverRing | grass_wide3 differs (1 -> 2) in all 36 stand frame pairs
- rockdraw-3 (99bf59298): STOPPED 8 min into its first arm, replaced by rockdraw-4 (NO VERDICT)
- rockdraw-4 (a866be199) DONE 04:42Z: both counts exit 0, 4 files pushed; first look: main 1044/1045, only cover:rock 5->6 (brackets stripped)
- cabinfar-7 step 2 (g 07128c0f7) 05:00Z, pushed: FRAMECOST FAIL (16), GAUGECULL PASS, JOINPARITY '4 FAIL' (row names _walkskip_check.js)
- pavmem-1 (a079723a9) CLOSED 05:12Z: run 1 only (PAVMEM DONE meshes 44 errors 63); runs 2-3 dropped by the owner -> pavmem-2
- pl-base186-1 (hotfix 186 008d91cf1) DONE 05:15Z: first set 12/12 PASS; FRAMECOST FAIL (16)
- cabinfar-8 (acbfbfba6) DONE 05:28Z: GATE CABINFAR: PASS (29 ok), pushed whole
- cabindraws-5 CLOSED 05:47Z: parts 1+2 pushed; part 3 dropped by fleet fixes -> cabindraws-6
- tree-sheets-1 step 1 (N c82decb93) 06:09Z, pushed: NO VERDICT (the tool's own 2400 s cap, no GATE line); rows T1-T5 ok, P1 FAIL, P2-P3 ok
- tree-sheets-1 CLOSED 06:30Z: step 1 only (NO VERDICT, own cap); steps 2-4 dropped by the owner -> tree-sheets-2
- a0-189a (b 259a9552f / m 3edb8d736) DONE 06:47Z: b UISMOKE FAIL (stops at app.js:22217), PARTS FAIL (2), ENGUNITS PASS 49/49, FRAMECOST FAIL (16); m PARTS same 2 rows, UISMOKE PASS
- gaugecull-smoke-1 (a8b24362d) 07:10Z: exit 0, GATE UISMOKE: PASS; cancelled by the owner after it ran; pushed as is
- cabinfar-7 (b 6b7dcb18e / g 07128c0f7 / m e723d4d08) DONE 07:12Z: steps 3-4 b and m the same verdicts and FAIL rows (JOINPARITY 4 both; FRAMECOST 16 = master's 16, same numbers)
- pavmem-2 (9926fb3b2) DONE 07:15Z: retro x4, gamer x1, both exit 0, PAVMEM DONE meshes 44 errors 63
