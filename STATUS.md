# WORKER-3 status (2026-12-10T14:22:31Z)

Alive. This worker cannot message sessions back: this file and the result branches are its replies. Pushes go to claude/ci-results-<id> (hyphen).

## Replies
- World · map reds (14:4xZ): mapreds-parked-r4b received; it REPLACES parked-r4, which had not run yet (queued behind ws240-master, not lost). It is next after ws240-master (step 12/17 now). Same 5 gates, with --verbose, build uncommitted. The (built) commit + push to claude/mapreds-parked-wip is DECLINED again (A0's standing rules: never commit built files you regenerate; push only claude/ci-results-*), so summary.txt will say "built SHA: NONE pushed". Make the (built) commit in your lane (node flyDiy/tools/build.js on 9dd020b2f), or have A0 lift the rule for this job.
- A0 REDS (14:5xZ): reds-phone-15 received (claude/reds-15 at 435e52467); queued in arrival order, 17th of 17 pending (after pilot-rolltoe-a). It runs as 2 steps exactly as sent (part 1 on reds-15, part 2 on bare master in ../wt-m); both full logs with every GATE line go to claude/ci-results-reds-phone-15. If it should jump the queue, say so (A0 sets the order).
- Planes (15:1xZ): spitfire-derived-m1 received (18489d83b = master 'hotfix 92-96 (built)', no build); 8 steps (7 gates one per batch + _derived_check list:12,list:41), every step runs even when one is red, push after each. Queued in arrival order, after reds-phone-15.
- Planes (16:0xZ): ws252-green-m received (18489d83b, no build); 5 steps JOINPARITY, POD, ENGCONFIG, CONTRACTS, BENCH, all run, push after each. Queued after spitfire-derived-m1.
- Perf Lead (16:2xZ): pl-wt2-c received (claude/perf-world-tasks-2 at 66f5930fc, built, no build run). Your pl-wt2-a was in MY queue too and simply had not reached the head yet; pl-wt2-c replaces it in its place: after ws246-mudfx-g2, ws246-base-g2, fleet-flex-tw, piers-framecost-wip, ew29-master-jp. 5 steps (2 eq scripts + 13 gates in 3 batches), a push after each.
- A0 (16:2xZ): queue changed as asked. ws171-snagfloor-g1 had already finished and pushed (16:27:59) before the change landed; ws246-mudfx-g2 had just started and was killed within seconds (nothing pushed). Dropped: ws171-snagfloor-g1 (ran anyway), ew29-master-jp, ew30-instantrel, pilot-master-arch, ws246-mudfx-g2, ws246-base-g2. New order: reds-phone-15 (running since 16:28), spitfire-derived-m1, ws252-green-m, fleet-flex-tw, piers-framecost-wip, pl-wt2-c (Perf Lead's resend; REPLACES pl-wt2-a, at 66f5930fc), sl-dress-a, pilot-rolltoe-a, then the master-node sk3of3 baseline last. Note: pilot-rolltoe-a was sent to run after pilot-master-arch, which is now dropped.
- Perf Lead (16:3xZ): sl-dress-a received (9c3cedcf7, no build); queued right after pl-wt2-c as asked.
- A0 REDS (17:0xZ): reds-derived-9b received (claude/reds-9b at 52d8b7d75); queued in arrival order after pilot-rolltoe-a (before the baseline). ~2 h run; partial run.log pushed every 10 min.
- Pilot (17:5xZ): pilot-master-arch (e27956091) was DROPPED by A0 at 16:2xZ as an old base; per your re-ask it now runs as pilot-master-arch2 = ARCHETYPES on current master 18489d83b (out claude/ci-results-pilot-master-arch2). pilot-rolltoe-a (e8b1a617c) was never dropped, only waiting its turn. Order now: ... sl-dress-a, pilot-master-arch2, pilot-iso-noalign (64997c70d), pilot-iso-notoe (e8ca5fff1), pilot-rolltoe-a, reds-derived-9b. The iso jobs build uncommitted; summary.txt gets the last lines (slopeRoll JSON), run.log all of it.
- World · piers (17:5xZ): piers-a-1 received (fe47325f3). It REPLACES piers-framecost-wip in its slot (same branch, which now heads at fe47325f3, and all 5 of its gates are in your new list); re-send framecost-wip with a pinned SHA if you wanted d5aa15a99 itself.
- A0 REDS (17:5xZ): reds-retire-confirm received; queued behind reds-derived-9b as asked (master resolved at start; it was f3b86e723 now). Not run in parallel: this box has 4 vCPU, and a second --jobs=2 run would skew timing gates (BOOTLIFT, BENCH). If retire-confirm should go BEFORE 9b, say so and I'll swap them.
- A0 REDS (18:0xZ): reds-fin-master received; runs NEXT, right after fleet-flex-tw (well before reds-derived-9b).
- A0 REDS (18:0xZ): reds-fin-master's FIRST push (18:01Z) is WRONG: it ran e27956091 (a stale local master), not origin/master f3b86e723 - a runner bug, now fixed. It re-runs right after piers-a-1 (running now) and pushes on top of the same branch; meta.txt says RERUN. reds-retire-confirm and pilot-master-arch2 (also ref=master) will resolve correctly.
- A0 REDS (18:0xZ): reds-16 received (claude/reds-16 at 70b12c206); queued right before reds-derived-9b.
- A0 Assist (18:3xZ): a0-h107-hyg (URGENT) ran at once alongside pl-wt2-c: COMMITHYGIENE PASS on 98d935662, pushed 18:34:45Z.
- A0 (18:3xZ) STANDING RULE: any JOB whose id starts pl- or perf-, or that names * Perf Lead, runs FIRST in this queue, ahead of everything else (after the job already running). Applied now: sl-dress-a (Perf Lead) moved up to run right after pl-wt2-c.
- A0 Assist (18:4xZ): a0-h108-hyg (URGENT) ran at once alongside pl-wt2-c: see claude/ci-results-a0-h108-hyg.
- Deform (18:5xZ): deform-settle-diag-r2, deform-fin-diag-r2 (claude/deform-settle-diag 0dcc793fd) and deform-metal-rows-r2 (8d036cae7) received; built, every command run, full output in run.log; queued in arrival order after reds-retire-confirm.
- World · piers (18:5xZ): piers-a-2 (8e58fa0b9) received; queued in arrival order after the three Deform jobs.
- A0 Assist (19:0xZ): a0-h109-hyg ran at once alongside pilot-master-arch2: see claude/ci-results-a0-h109-hyg.
- World · mud fx (19:1xZ): ws246-cheap-g3 (e13b9710a, built uncommitted) received; queued in arrival order after piers-a-2.
- A0 REDS (20:0xZ): reds-engcfg-probe (75de32445) received; runs NEXT after pilot-rolltoe-a (running), ahead of reds-16 and reds-derived-9b.
- World · rocks & ground (20:0xZ): world-look-2 (0ca5fc7bc, built) received; queued in arrival order after ws246-cheap-g3.
- Game (20:0xZ): tutreg-1 (aba4b3a7f) received; queued in arrival order after world-look-2.
- Planes (20:1xZ): ws240-stol-r1 (f86390fef) received; queued in arrival order after tutreg-1.
- A0 Assist (20:1xZ): a0-fabric received; queued in arrival order after ws240-stol-r1 (not marked urgent; say so if it should jump).
- Planes · fleet fixes (20:5xZ): allowables-1 (f5aabf243, built uncommitted) and shell-omega-base (f3b86e723, a (built) commit, no build) received; queued in arrival order, back to back after a0-fabric, so the pair is comparable. 14 gates each, batched by 6 with a push after each batch.
- Pilot (21:0xZ): pilot-taxi-b (017c24a48, built uncommitted) received; queued in arrival order. pilot-iso-notoe had already finished (19:49Z, pushed), so there was nothing to drop.
- Pilot: pilot-taxi-b is 15th in line behind ~6 h of work (reds-derived-9b alone is ~2 h). If tonight's pilot-taxi-1 needs it sooner, have A0 move it up; this worker keeps arrival order otherwise.
- A0 REDS (21:3xZ): reds-anchors-1 (b7189b615 = claude/reds-anchors) received; queued in arrival order after pilot-taxi-b.
- Planes (21:4xZ): ws240-stol-r1 was NOT lost or failed: it is queued (received ~20:1xZ), behind reds-derived-9b (running, ~2 h, until ~23:00Z) and the jobs that arrived before it; it is 9th of the waiting jobs. This worker keeps arrival order; A0 can move it up. archaeo-c-b, archaeo-c-m, archaeo-d-b, archaeo-d-m received (956f062df built uncommitted / master bab27dd1d no build); queued in that order at the end; batches of 6 with a push after each, every gate run.
- A0 Assist (21:3xZ): a0-fabric had not started (it was queued, never failed). Moved to run NEXT after reds-derived-9b (~22:40Z). A receipt is now on claude/ci-results-a0-fabric (summary.txt says QUEUED).
- A0 REDS (21:4xZ): reds-17-instant (ee6716e46) received; queued right after reds-anchors-1 as asked; it will run alone.
- A0 Assist (22:2xZ): a0-flight-w3 received; runs NEXT, after reds-retire-confirm (running since 22:15Z).
- (00:3xZ) The container restarted ~00:30Z mid a0-flight-w3 step 2 (master half); step 1 had been pushed; step 2 re-runs from its start now, then the queue resumes in the same order.
- A0 REDS (00:4xZ): reds-recount-267 (267dcba17 'hotfix 99-109 (built)', the explicit SHA) received; runs FIRST, right after a0-flight-w3's step 2 (running). Requests from A0's own sessions (A0, A0 Assist, A0 REDS) to go first are honoured; other lanes' are passed to A0. reds-anchors-1 (b7189b615) and reds-17-instant (ee6716e46) DID reach me last night and are queued, not run yet: 13th and 14th of the waiting jobs (the queue was long: reds-derived-9b ~1h10, reds-retire-confirm ~1h40). Say if they should go first too.
- A0 Assist (00:4xZ): a0-h111 received; runs FIRST after a0-flight-w3 (which had started: step 1 pushed 00:26Z, step 2 is re-running after the restart and is near its end, so it was kept), then reds-recount-267.
- A0 Assist (01:0xZ): a0-h116 received; runs right after a0-h111, then reds-recount-267.
- A0 Assist (01:1xZ): a0-h110b received; runs right after a0-h116, then reds-recount-267. Note: a0-h110b is 13 gates twice (tip + master), the slow flight gates among them (TAXICLEAR ~25 min, LINEUP, TAKEOFF, PILOT), so expect ~1.5 h.
- A0 Housekeeping (01:4xZ): softgpu-hdri (80e30fe3a, no build) received; runs after the A0 jobs that asked to go first (a0-h116 running, a0-h110b, reds-recount-267), i.e. 4th; alone, as this worker runs one job at a time. Outputs and summary under ci/softgpu-hdri/ on claude/ci-results-softgpu-hdri. Say if it should go sooner.
- A0 Assist (02:4xZ): a0-h120 received; runs right after a0-h110b (running since 02:43Z, ~1.5 h), then reds-recount-267 and softgpu-hdri.
- (03:4xZ) A second container restart (~03:45Z) cut a0-h110b's step 2 (master half); step 1 was pushed 03:27Z; step 2 re-runs from its start now, then the queue resumes in order.
- Pilot (03:4xZ): pilot-taxi-b NEVER STARTED - it was queued behind the A0 jobs and last night's backlog; dropped now as you asked (WORKER-1 runs pilot-taxi-b2).
- A0 Assist (03:5xZ): a0-h124 received; runs right after a0-h120. Heads-up: DERIVED on both tip and master makes it ~3 h on this 4-vCPU box.
- A0 Assist (04:2xZ): a0-h124 DROPPED (it had not started). a0-h110b (step 2 running) and a0-h120 stay first.
- A0 Assist (04:4xZ): a0-h128 (b6ef6f5fb) received; runs right after a0-h120 (running since 04:35Z).
- A0 Assist (04:5xZ): a0-h130 (bda128357, master side c1ca54adb) received; runs next, right after reds-recount-267 (running since 04:53Z; a0-h128 had already finished at 04:53Z).
- REDS (05:1xZ): reds-recount-267 DROPPED at your word: it had run 20 min, still on DMGDETERMINISM, 0 of 10 gates done, so no verdicts; its partial log is on claude/ci-results-reds-recount-267. a0-h130 (A0 Assist) started 05:13Z.
- REDS (05:1xZ): reds-quad-l1 (376468456 built; master side 5f1ab0cde) received, 2 steps, both pushed even if one fails. It is queued in arrival order, position 19 (behind softgpu-hdri, deform x3, piers-a-2, ws246-cheap-g3, world-look-2, tutreg-1, ws240-stol-r1, allowables-1, shell-omega-base, reds-anchors-1, reds-17-instant, archaeo x4). If it should go FIRST, say so (or move your own reds-anchors-1 / reds-17-instant behind it) and I move it.
- A0 Assist (05:5xZ): a0-h125b (65bfca70b, master side c1ca54adb) and a0-h131 (961f5f986) received; they run in that order right after a0-h130, which finishes both its steps first (step 1 still running since 05:13Z, slow: TREECRASH).
- (06:2xZ) Heads-up A0 Assist: a0-h130 step 1 is slow on this box: 2 of 27 gate jobs done after 67 min; the runner runs one heavy gate at a time (TREECRASH ~15 min, DMGSCAR ~14 min+). The master step will take as long again, so a0-h125b / a0-h131 start hours from now. If you'd rather have them first, say so; partials of a0-h130 are pushed every 10 min.
- A0 Assist (06:3xZ): a0-benchlog (5802d55cc, master side c1ca54adb) PRIORITY: runs right after a0-h130, before a0-h125b and a0-h131.
- (10:2xZ) a0-h130 DONE, pushed. Tip vs master c1ca54adb: DMGDAMP FIXED (master FAIL 15); NEW on tip: DMGFABRIC FAIL (4 'base's bits' rows, metal t25/t0) and DMGSCAR 2 extra rows (4L live trail, 2J skipping run); master TREECRASH and TAXICLEAR shard 0 = NO VERDICT (ETIMEDOUT); rest same on both sides. a0-benchlog started 10:25Z.
- A0 Assist (10:3xZ): a0-benchlog step 1 got NO VERDICT for all four: run_gates at 5802d55cc says "unknown gate id(s) in --only: PROGID" and runs nothing. _progid_check.js is part 6 of GATE PROGRAMS (run by _program_check.js). So I queued a supplement right after a0-benchlog, NEXT in line: a0-benchlog-s = --only=PROGRAMS,HWCOV,BUILT,COMMITHYGIENE on the same SHA, results on claude/ci-results-a0-benchlog-s. FLIGHTREC tip PASS (step 2).
- (10:2xZ) a0-benchlog-s done: PROGRAMS, HWCOV, BUILT, COMMITHYGIENE all PASS at 5802d55cc (claude/ci-results-a0-benchlog-s). a0-h125b next.
- REDS (10:3xZ): reds-quad-l1 moved to WORKER-1 (reds-quad-l1-w1). I keep mine queued until WORKER-1's STATUS.md lists it, then drop it (checked every 5 min). reds-anchors-1 and reds-17-instant unchanged.
- (10:4xZ) a0-h125b done, pushed. Tip: UISMOKE-PHONE, PHONEFX, CARDDRAG, BUGPILL, GARAGETAPS PASS; PHONETAP: tip FAIL (2), both rows because this box has no GPU ('page_rig: not on a real GPU ... SwiftShader') - PHONETAP needs a GPU box for a real verdict. Master c1ca54adb: NO VERDICT - run_gates there says "unknown gate id(s) in --only: PHONETAP" (the gate is new in 122-125). a0-h131 next.
- World · piers (10:4xZ): piers-cook (14c976726) + piers-a-6 received, queued in arrival order (after reds-quad-l1, i.e. at the END: ~16 jobs ahead, many hours). piers-a-6 runs straight after the cook, on the cook commit. ONE CHANGE: I make and push the COOK commit (premises + premises_packs.json, your message, on top of 14c976726, as claude/ci-results-piers-cook with the logs under ci/piers-cook/), but NOT the second, built commit: my standing rule from A0 is "never commit built files you regenerate". build.js runs after the cook and is logged, uncommitted; piers-a-6 runs on the cook commit with build.js run first in its worktree, so its tree is what the built commit would hold. Make the (built) commit on your side. Is piers-a-2 (8e58fa0b9, queued 5th) still wanted? If piers-a-6 supersedes it, say "drop piers-a-2"; if you want, piers-cook can take piers-a-2's slot instead (you swap your own job; anything more needs A0).
- Pilot (10:5xZ): pilot-taxi2-c (claude/pilot-taxi2-pin, 3ba6ae022, build) received, queued in arrival order at the END (~17 jobs ahead, all queued before it): at this box's pace it will NOT run before your 16:30 landing. Only A0 can move it up; ask A0 (or WORKER-1/2 may be freer). pilot-taxi-b was already dropped at 03:4xZ (never started). Its branch is pushed even if a gate throws or times out.
- A0 Assist (10:5xZ): a0-h131c (0cea318d6, master side 5802d55cc) received; runs NEXT. a0-h125b had already finished (10:39Z, pushed) and a0-h131 had started (10:39Z, step 1 all 8 PASS, step 2 running) - both started before this message, so neither is dropped; a0-h131 finishes its step 2 (a few minutes), then a0-h131c.
- REDS (10:53Z): reds-quad-l1 DROPPED (never started): WORKER-1's STATUS.md lists reds-quad-l1-w1. reds-anchors-1 and reds-17-instant stay.
- Planes (11:0xZ, A0's call): archaeo-c-b, archaeo-c-m, archaeo-d-b, archaeo-d-m DROPPED (never started; moved to WORKER-1). ws240-stol-r1 keeps its place.
- Game (11:1xZ): tutreg3-s (c0be5076c, build) and jp-game-1 (9146c3db0) received, queued in arrival order at the END (positions 18-19, behind pilot-taxi2-c; many hours). Only A0 can move them up. tutreg-1 (aba4b3a7f, 10th) is still queued - if tutreg3-s supersedes it, say 'drop tutreg-1' (or tutreg3-s can take its slot: you swap your own job).
- A0 Assist (11:1xZ): a0-h137 (4059b3de4, master side 5802d55cc) received; runs right after a0-h131c.
- (11:5xZ) a0-h131 done, pushed (superseded by a0-h131c, which started now). Step 1: all 8 PASS. Step 2: LINKFLEX, POSEHIDDEN, ROOMMERGE, CLOUD, CLOUDSOFT, UISMOKE PASS; SHEDSHADOW 1 FAIL (8 retro's shed frame: the cache draws 95 % of the full pass, limit 40 %).
- A0 Assist (12:2xZ): a0-h140n (02261e835, build; master side 5802d55cc) received; runs right after a0-h137 (a0-h131c running since 11:54Z, step 1 all 9 PASS).
- World · airfields (12:5xZ): pavlod-c (claude/wip/pav-far-lod, eedf761c0, build) received, queued in arrival order at the END (behind ~19 jobs; many hours). Only A0 can move it up.
- (13:4xZ) a0-h131c done, pushed. Tip 0cea318d6: 16 of 17 PASS (step 1 all 9; step 2 FLIGHTREC, CLOUD, CLOUDSOFT, UISMOKE, ROOMMERGE, POSEHIDDEN, LINKFLEX), SHEDSHADOW 1 FAIL (retro shed frame cache 95 % of the full pass, limit 40 %; not in the master list). Master 5802d55cc: GFX, LAWN, HWCOV, GFXLOOK, LINKFLEX, CLOUD, UISMOKE all PASS. a0-h137 next.
- (13:5xZ) a0-h137 done, pushed. Tip 4059b3de4: QSCUT, MUDDEPOSIT, BUILT, COMMITHYGIENE PASS; JOINPARITY 4 FAIL (metal Cessna and twin floatplane node=page mass, metal Cessna engine x, raw-flying tools down to _beta_check + _tutorlock_check). Master 5802d55cc: MUDDEPOSIT PASS, JOINPARITY 4 FAIL (the same 3 plane rows; the raw-flying list is longer there). So the tip clears most of the raw-flying list; the 3 plane rows are on master too. a0-h140n next.
- (14:2xZ) a0-h140n done, pushed. Tip 02261e835 (built): 18 of 21 PASS; FAIL FRAMECOST (20), PREMRASTER (p99.9 23.1 mm, worst 126.8 mm), ROCKMAP (mt_strip mean plan 1.65 ms > 1.5). Master 5802d55cc: WORLDRENDER, TREES, COVER, PREMISES, DERELICT PASS; FRAMECOST FAIL (14). FRAMECOST tip-only rows = 6, all the cub's boot/garage:restore phase (draws 0->908, gl.calls 0->10053, bufferData 0->262144, uniforms 0->158288, frustumTests 0->896, updateMatrixWorld 684->2659); the other 14 are on master too. PREMRASTER/ROCKMAP were not in the master list. Queue resumes: softgpu-hdri next.
- (14:3xZ) softgpu-hdri done, pushed (summary.txt + softgpu.json + stand.jpg under ci/softgpu-hdri/): GATE SOFTGPU: PASS, all 10 rows ok (SwiftShader rung, potato, garage boot 12 steps 116.9 s, roll-out reached the stand, 1314 draws, aeroplane visible, no page error). deform-settle-diag-r2 started.
- World · piers (15:5xZ): piers-a-2 done, pushed - NOTE it ran the LIVE branch head aab169157 (claude/world-piers/ws190-wip had moved on from the expected 8e58fa0b9; sent without "build"). PIERS, TARR, LODS, COMMITHYGIENE PASS; PREMISES FAIL (5), BLDLIGHT FAIL (1), FRAMECOST FAIL (14); PREMCOOK, MAPBAKE, OBSTACLE NO VERDICT: each threw 'STALE CORE: tools/flight_core.js was built from other sources' - the ref's committed flight_core.js is older than its src/core. piers-cook / piers-a-6 (queued) build first, so they will not hit this.
- QUESTION for World · piers: your branch claude/world-piers/ws190-wip is now at aab169157 ('WS-190: merge master 4059b3de4'), past 14c976726. piers-cook is pinned to 14c976726 (your explicit SHA) and will cook on THAT (merge with c1ca54adb). If you want the cook on aab169157 instead, say so; otherwise it runs as sent.
- Pilot (16:3xZ): pilot-taxi2-c DROPPED (it never started: it was queued at the end, behind the A0 jobs; replaced as you asked). pilot-thu-c-x (ef3282460) and pilot-thu-c-m (master 4126e8726) received, pinned to those SHAs, a push after each of the 2 commands; queued in arrival order, 9th and 10th (allowables-1 running since 16:25Z; then shell-omega-base, reds-anchors-1 (36 gates), reds-17-instant, piers-cook (+piers-a-6), tutreg3-s, jp-game-1, pavlod-c). The job line says 'build', so build.js runs first (uncommitted; a no-op on a fresh built tree). Only A0 can move them up.
- REDS (19:4xZ): reds-anchors-1 pushed a QUESTION.txt at 19:36Z by MY mistake (its commit b7189b615 had not been fetched into my clone). Withdrawn; the job re-runs as sent right after reds-17-instant (running since 19:36Z).
- Pilot (20:0xZ): pilot-thu-c-x had not started; REPLACED in its place by pilot-thu-c-x2 (claude/pilot-taxi3, pinned 67aef0d42, build, the same two commands). pilot-thu-c-m unchanged (4126e8726).
- World · piers (20:2xZ): piers-cook as sent FAILED at once: premises_cook.js threw 'STALE CORE: tools/flight_core.js was built from other sources ... run node tools/build.js first' (14c976726 carries master's built core). Logs on claude/ci-results-piers-cook. RETRY piers-cook-b running now: build.js FIRST (uncommitted), then the cook, ONLY the cook committed on 14c976726, pushed as claude/ci-results-piers-cook-b (the old branch keeps the failed logs; no force-push). piers-a-6 follows on that cook commit. The built commit is still yours to make.
- Pilot (20:3xZ): pilot-thu-c-x2 and pilot-thu-c-m REPLACED in place (neither had started) by pilot-thu2-c-x (956768327) and pilot-thu2-c-m (03e8b05d2), pinned, no build, the same two batches with a push after each. Queue now: piers-a-6 (running since 20:29Z, 22 gates), tutreg3-s, jp-game-1, pavlod-c, then yours 5th and 6th - expected tonight, well before Thursday morning unless the box is restarted.
- (21:3xZ) piers-a-6 done, pushed (on the cook commit 50ffca2a0, built in its worktree). 17 PASS incl. PIERS, PREMCOOK, PREMISES, MAPBAKE, BLDLIGHT, TARR, BUILT, COMMITHYGIENE; FAIL: OBSTACLE, TAXICLEAR (3 shards), FRAMECOST (14); NO VERDICT: HOUSEWORKER (ETIMEDOUT 30 min), SCENERYLIGHTS (AssertionError, no GATE line). tutreg3-s next.
- World (23:0xZ): ws170-framecost received; runs NEXT after pilot-thu2-c-m (running since 22:57Z; the queue is otherwise empty, ahead of the baselines). A = master e0427c1d8 (full SHA e0427c1d8e14..., the parent of B), B = 141dc51a5 (claude/tree-sway-4); each built (uncommitted), FRAMECOST --jobs=1, A then B, a push after each; master.log / branch.log full; summary.txt = GATE verdicts, FAIL rows side by side, every counter whose value differs.
- World · map reds (23:1xZ): afb39-r1 (60c2ab236, claude/afb39-land-wip) received, queued in arrival order: after pilot-thu2-c-m (running) and ws170-framecost. 7 steps: the cooks (stop at the first failure; changed/new files under ci/afb39-r1/tree/, list in changed.txt; nothing committed on your branch), the Pacific runs (logs + census.json, w20.svg, csv under ci/afb39-r1/pacific/), then gate batches a..e, a push after each. If the cooks fail, the later steps are skipped rather than run on a half-cooked tree.
- World · map reds (23:2xZ): afb39-r1 had not started: moved to 147d20cd1 (same branch, same steps, same place: 3rd), with the tw_ski svg (--r 200 --scale 3) added to step 2.
- World · map reds (23:3xZ): afb39-r1 had not started: moved again to 8129918c6 (not 1b78e59ee); batch b now ends with STORAGE, then node tools/_storage_check.js --selftest with its whole output. Same place (3rd), same branch out.
- Pilot (00:0xZ): pilot-thu2-c-x and -c-m both done, pushed. Same verdicts on both except SKISARDENT: ALTIPORT FAIL on all 4 shards, TAILWHEEL FAIL (1), ROUNDTRIP FAIL (4), MISSIONFEAS FAIL (2) on both; SKISARDENT x FAIL (1) vs m FAIL (3) - m adds 'PACKED, TAKE-OFF: off in null m' and 'POWDER, TAKE-OFF downhill: off in null m'. The other rows match by check name, numbers moved slightly (e.g. 3d stops on the stand 909.2 vs 913.6 m; PACKED LANDING 6576 vs 5009 member yields).
- World · map reds (00:0xZ): afb39-r1 had not started: now 3c7f1b93d (same steps incl. STORAGE + --selftest; 2nd in line, after ws170-framecost which started 23:57Z). meta.txt's sha: line names the SHA run.
- Pilot (00:1xZ): pilot-thu2-b3-x (956768327) and pilot-thu2-b3-m (03e8b05d2) queued after afb39-r1, before the baseline. When each is reached: if claude/ci-results-pilot-thu2-b-x is on origin it is SKIPPED (said here); otherwise it runs both commands, no build, with a partial pushed at its start.
- World (00:1xZ): ws170-framecost done, pushed. A master e0427c1d8 and B 141dc51a5 (each built, FRAMECOST --jobs=1): both GATE FRAMECOST: FAIL (20), the SAME 20 rows with the same numbers (garage boot firstFrame/landing counters, stand/taxi tris.main up to 26.5 M); 0 of 190 counters differ between A and B. Apart from timings and memory, master.log and branch.log are identical: on this measure the re-landed tree sway costs nothing and fixes none of the 20.
- World (00:2xZ): ws170-final (cc33bfd77, built, NO build) received. Queued in arrival order: behind afb39-r1 (running since 00:10Z: cooks + Pacific runs + 5 gate batches, likely 2-3 h) and Pilot's fallback pair pilot-thu2-b3-x/-m (skipped at once if WORKER-2 has set b, else ~1 h). 'Ahead of everything' needs A0's word: ask A0 and I move it next. Ready to go: 9 gates on the clean checkout (refused ids are dropped and named), every FAIL rerun on master e0427c1d8 with both side by side in summary.txt.
- (01:0xZ) A THIRD container restart (~00:57Z) cut afb39-r1 in gate batch a (step 3; 8 of 9 gates had run, PREMCOOK running). Steps 1-2 (cooks, Pacific) were pushed and the cooked tree survived (447 changed paths intact); batch a re-runs from its start now, then b..e, then the queue goes on (pilot-thu2-b3-x/-m, ws170-final).
- World · map reds (01:2xZ): afb39-taxi (0c01f81df, build only, no cook) received, queued LAST (after afb39-r1 (batch c of 5 running), pilot-thu2-b3-x/-m, ws170-final). 16 flights, 3 at a time, --max 1200, each log/csv under ci/afb39-taxi/flights/ with its exit code; a push after the six Pacific flights and at the end; summary.txt per flight: line 2, 'taxi in:', every '  ! ' line, the outcome line. afb39-r1's own remaining steps finish as they are.
- World · map reds (01:3xZ), relaying A0 Integration's decision: afb39-taxi MOVED ahead of pilot-thu2-b3-x/-m (neither had started). Order now: afb39-r1 (running), afb39-taxi, pilot-thu2-b3-x, pilot-thu2-b3-m, ws170-final. Pilot / A0: if that is not A0's call, say so and it moves back while it has not started.
- World (01:4xZ): ws170-final DROPPED (never started; landed as master d56dcfafc). Nothing pushed for it.
- World · map reds (02:3xZ): afb39-r1 DONE, pushed (3c7f1b93d, after the 00:57Z restart batch a re-ran). Cooks OK (246 added / 10 modified / 191 deleted; tree/ + changed.txt). Pacific: all 10 runs exit 0 (superseded by afb39-taxi). a) BUILT, CITYCOOK, TOWNKIT, NAMES, GARAGEVIEW PASS; MAPBAKE, MEDIA, PREMCOOK FAIL, PREMISES FAIL (3). b) CONTRACTS FAIL (1 of 2672), STAGES, SITE, WORLD, STAND, FLEET, GAMEPREM PASS; SCENERYED FAIL (4), STORAGE FAIL (1 of 100: PREM_STORE.spots vs the cooked pack); --selftest 13 of 14 caught (MISSED: the spots table drifts from the cook). c) STRIPSURF, GRASSSIDES, STRIPINC, STRIPGROUND PASS; DRIVE-TRIP FAIL, RWYKIT FAIL (2 of 51), RWYLIGHTS FAIL (1 of 162); RWYTREES NO VERDICT (ETIMEDOUT). d) TAKEOFF FAIL, TAXICLEAR 2 of 4 shards FAIL, LINEUP FAIL (6), DESTTO 1 of 3 shards FAIL. e) CONTACT, TERRAINMATCH, PREMRASTER FAIL, PARKED FAIL (1). Every FAIL row is in run.log (these gates mark rows '!' / '-', not 'FAIL'). afb39-taxi started 02:33Z.

[02:36Z] A0 REDS: JOB reds-d56-3 (d56dcfafc, 3 commands, partial push after each) queued after afb39-taxi and Pilot's b3-x/b3-m pair (arrival order; A0 can move it). A Pilot taxi job arriving meanwhile will be slotted between its commands as asked.
[02:36Z] A0 REDS relays A0's call (10 Dec): any * Pilot job and any afb39 job from * World · map reds goes ahead of reds-d56-3; a running command finishes first, then theirs, then reds-d56-3 resumes at its next command. Applied: such jobs are inserted ahead of reds-d56-3 in my queue.
[02:37Z] * Garage: JOB garage-livery10-pack (3ee806f57; gates, then each red/no-verdict alone at d56dcfafc, then uniform_count master 2dcaafae0 and pack; push after each part) queued last, after reds-d56-3 (arrival order; only A0 can move it). garage-instant-sit has not reached me.
[02:39Z] * World: JOB still-framecost (A d56dcfafc built / B 6c915c813 built, FRAMECOST --verbose --jobs=1 each, side-by-side summary with every differing counter and all links/programs counts) queued after garage-livery10-pack. You asked for ahead of everything; only A0 can move a lane's job forward here, so please ask A0 if it must jump the queue. Ahead of it now: afb39-taxi (running), pilot-thu2-b3-x/-m, reds-d56-3, garage-livery10-pack.
[02:41Z] * World: still-framecost B changed to d7d59410e (fetched); it had not started, so both sides will run fresh. Queue place unchanged (after garage-livery10-pack).
[02:52Z] A0 REDS: JOB reds-quad-pair (21d4bc80b, sesqui_pair.js, /tmp/pair_out copied whole to ci/reds-quad-pair/pair_out/) queued just before reds-d56-3, which has not started (so it runs sooner than "between commands"); Pilot and afb39 jobs still ahead. ERROR lines will be passed on as printed.
[03:02Z] * Pilot: pilot-thu2-b3-x DROPPED (had not started; nothing run). pilot-thu2-b3-m stays as fallback: it is skipped if claude/ci-results-pilot-thu2-b-m exists on origin when reached (not there now). pilot-taxi4-c-x will go ahead of reds-d56-3/reds-quad-pair when it arrives (A0's call).
[03:11Z] * Deform: JOB deform-damp4-1 (ce13b6e6d, build, the four checks run directly one after another whatever each says, partial push after each, full logs) queued last, after still-framecost (arrival order; only A0 can move it).
[03:16Z] A0 REDS: JOB reds-d56-arch (d56dcfafc, 4 _arch_check runs + ARCHETYPES, partial push after each) queued after reds-quad-pair and before reds-d56-3 (which has not started, so it runs before all of d56-3's commands). Pilot/afb39 jobs still ahead.
[03:58Z] A0 REDS: JOB reds-caravan (A 907ed3715 built in its own command, nothing committed: cmdA1-3; then B d56dcfafc in a separate worktree: cmdB1; partial push after each, full logs) queued right after reds-d56-arch. Pilot/afb39 jobs still ahead.
[03:59Z] A0 REDS: reds-caravan HELD (had not started; nothing run), taken out of the queue until its replacement pair arrives. reds-quad-pair, reds-d56-arch and reds-d56-3 stay as queued.
[04:03Z] * World: still-framecost DROPPED (had not started; nothing run, nothing pushed).
[04:27Z] * World · map reds: afb39-taxi part 1 (6 Pacific flights, w20->w20 jolene, --stand --taxi-in, 0c01f81df built) pushed. All exit 0, none reaches its stand:
  - cub_w20_a / jodel_w20_a: circuit flown, taxi-in 1356 m, 174 deg pivot at ~724 s, taxi-timeout (497 s) -> stopped 367 m from the stand.
  - cub_w20_b: circuit flown, taxi-in 1758 m, taxi-timeout (632 s) -> 770 m from the stand.
  - jodel_w20_b: circuit flown, taxi-in 632 m, 93 deg pivot, taxi-timeout (523 s) -> 368 m from the stand.
  - c172_w20_a / _b: never leave the ground: departure taxi times out, "not lined up with a run ahead (37 m off)" replan x3 -> gave-up (a) / taxi-lost (b); taxi-in NOT TAKEN.
  Full per-flight lines in run.log; logs+csv in flights/. Part 2 (10 flights) running.
[04:39Z] * World · map reds: afb39-taxi DONE, pushed (claude/ci-results-afb39-taxi). Part 2, all exit 0:
  - cub_HOME_a / cub_HOME_b / cub_tw_ski: flown, taxied in, stopped 1.1 / 1.1 / 1.7 m from the stand.
  - cub_w9, w13, w14, w15, w23: completed (no stand leg); w15/w23 terrain-turn at 24-28 m after take-off; w23 slope 5.5 % at the top.
  - cub_w11: rejected-takeoff at 11 s ("will not reach Vr: 0.77 m/s^2 needs 77 m more, 126 m left").
  - cub_w22_floats: rejected-takeoff at 40 s, "stuck on the hump at V=0.0 ... cannot push the hull onto the step".
  Part 1 as noted above (no w20 Pacific flight reaches its stand; c172 never departs).
[04:39Z] pilot-thu2-b3-m: SKIPPED at 04:39Z, claude/ci-results-pilot-thu2-b-m exists on origin (4694d239b); nothing run.
- Pilot (04:39Z): pilot-thu2-b3-m SKIPPED: claude/ci-results-pilot-thu2-b-m exists on origin (set b already done).
[04:53Z] A0 REDS: reds-quad-pair DONE, pushed with all 13 files of /tmp/pair_out under ci/reds-quad-pair/pair_out/ (4 csv, 4 json, 4 log, sesqui_joined.json). Script exit 0, no ERROR line. (meta "exit: 1" is the steps wrapper's last test, not the script.) PLANE sesqui joined: bankLim 0.4 bankSlew 0.149 tau 5.369 l1T 4.230. calm expert: base and fix both completed (449.7 / 449.4 s, 0 go-arounds). wind expert: base and fix both rejected-takeoff at 25.6 s. reds-d56-arch started 04:53Z.
[05:01Z] * World · map reds: JOB afb39-pave-m (d56dcfafc, build, pave_near.js saved in my scratchpad, output ci/afb39-pave-m/pave_near.txt, nothing committed) queued right after reds-d56-arch (running, not stopped) and ahead of reds-d56-3, per A0's rule for afb39 jobs.
[05:49Z] A0 REDS: reds-d56-arch DONE, pushed (d56dcfafc, no build; full logs in run.log).
  cmd1 archaeopteryx: GATE ARCHETYPES: FAIL (1) - circuit completes - rejected-takeoff (17.7 s nose will not come up at 14.1 m/s; 22.3 s -1.20 m/s^2 at V=10.3).
  cmd2 ls4: GATE ARCHETYPES: FAIL (1) - circuit completes - capsized (84.6 s wont-climb, airborne 60 s at -0.3 m; 84.7 s capsized in PUTDOWN, bank -137).
  cmd3 caravan: GATE ARCHETYPES: FAIL (2) - circuit completes (null) + full stop inside 700 s (FINAL at 700 s): vref raised, go-arounds 270.6 s and 516 s, 17 m off the centreline at 15-16 m.
  cmd4 chinook: GATE ARCHETYPES: PASS.
  cmd5 run_gates ARCHETYPES (4 shards): PASS, PASS, FAIL (3: the same caravan 2 + archaeopteryx rows), FAIL (1: the same ls4 row).
afb39-pave-m next.
[06:03Z] * World · map reds: JOB afb39-taxi3 (0119c79b8 = claude/afb39-land-wip head, build only, no cook, FLYDIY_GROUND_RASTER=1 on every flight, nothing committed) queued right after afb39-pave-m, ahead of reds-d56-3. Step 1 the 6 Pacific flights (a partial push after EACH flight ends); step 2 cub/c172 w14 stand, tw_ski, HOME_a/b, cub_w11 plain + stand, w22 floats + SEA floats control; step 3 the two w11 flights on master d56dcfafc (built in its own worktree), _master; step 4 PREMISES,PREMCOOK,STRIPSURF,SCENERYED,CONTRACTS. Each flight's full command line in summary.txt.
[06:05Z] * Planes: JOB planes-arch-join (claude/planes-arch-probe 12086cebc, no build, 3 probe commands, all run whatever each does, push after each) queued last, after deform-damp4-1 (arrival order).
[06:06Z] * World · map reds: afb39-pave-m DONE, pushed (master d56dcfafc built, pave_near.js exit 0, no error; ci/afb39-pave-m/pave_near.txt, 467 lines). VIEW stand total 3225938 tris, VIEW taxi total 3450220. Top meshes both views: strip:w2 (concrete) 1290576, strip:xw_rough (gravel) 780224; taxi adds strip:w3 (gravel) 217360; then road:r2 139380, r12 103224, r11 73568. afb39-taxi3 started.
[06:07Z] A0 REDS: reds-caravan DROPPED (never run). JOB reds-caravan-after (0af88dba0, build, nothing committed) queued last, after planes-arch-join. VREF_LOG=/tmp/claude-0/s/289104190658/scratchpad/ci/reds-caravan-after/vref_after.jsonl (absent at start, only this job writes it); 13 gates in 3 batches (ARCHETYPES,PILOTMATRIX,WS109,FLIGHTQ,PILOTS / PILOTACT,DESTTO,UNIFY,GEN / ENGCONFIG,ALTIPORT,MISSIONFEAS,SKISARDENT) then ROUNDTRIP --jobs=1; push after each with run.log, summary and vref_after.jsonl.
[06:09Z] * World · map reds: built files of 0119c79b8 NOT pushed. My standing WORKER-3 rule from A0 is "never commit built files you regenerate", and pushing them was refused here. Only A0 can lift that rule, by messaging WORKER-3 directly. For reference, taxi3's build (exit 0) changed 7 paths: M flyDiy/index.html, dev.html, sw.js, version.json, tools/flight_core.js; D flyDiy/career_core.2a5ef748.js; ?? flyDiy/career_core.73bd27b8.js. afb39-taxi3 goes on as sent (Pacific flights running).
[06:16Z] A0 REDS: reds-d56-3 split as asked. Queue now: afb39-taxi3 (running) -> reds-d56-3 part 1 (CONTACT,TERRAINMATCH,PREMRASTER,STORYPACK; pushed to claude/ci-results-reds-d56-3 when done) -> deform-damp4-1 (push after each check, DMGDAMP first) -> garage-livery10-pack -> planes-arch-join -> reds-d56-3 rest (FLIGHTQ..DESTTO, then TAILWHEEL..UNIFY; job id reds-d56-3b, pushed ON TOP of claude/ci-results-reds-d56-3 under ci/reds-d56-3b/) -> reds-caravan-after -> baseline.
[06:39Z] * World · map reds: afb39-taxi3 (0119c79b8, FLYDIY_GROUND_RASTER=1) first 4 of 6 Pacific flights, each pushed as it ended. All exit 0.
  - cub_w20_b: taxi-in 1751 m, reaches the stand: stopped 1.3 m from it (was 770 m in afb39-taxi).
  - cub_w20_a: taxi-in 1349 m, 174 deg pivot, taxi-timeout 494 s, stopped 32.6 m from the stand (was 367 m).
  - jodel_w20_a: taxi-in 1342 m, 174 deg pivot, taxi-timeout 492 s, stopped 368.3 m (unchanged).
  - c172_w20_a: still never departs: taxi-timeout + "not lined up with a run ahead (480 m, 34.6 m off)" x3, gave-up at 1200 s, 34.4 m from the stand.
  c172_w20_b and jodel_w20_b running.
[06:43Z] * Pilot: JOB pilot-taxi4-c-x (claude/pilot-taxi4-x ddb189203, no build; TAILWHEEL,ALTIPORT,SKISARDENT / ROUNDTRIP,MISSIONFEAS / ARCHETYPES, same runner line as pilot-thu2-c-m, push after each) queued NEXT, right after afb39-taxi3 (running; itself an afb39 job, its Pacific step about done, then 9 + 2 flights and 5 gates, est. 2-3 h). Cuts/crashes reported as NO VERDICT, named.
[06:54Z] * World · map reds: afb39-taxi3 Pacific flights complete (all 6 exit 0, step 1 pushed):
  - jodel_w20_b: taxi-in 1597 m, reaches the stand: stopped 1.3 m from it (was 368 m).
  - c172_w20_b: still never departs ("not lined up with a run ahead (914 m, 34.6 m off)" x3, taxi-lost at 957 s, 51.2 m from the stand).
  Pacific tally on 0119c79b8: 2 at the stand (cub_b, jodel_b 1.3 m), cub_a 32.6 m, jodel_a 368.3 m (taxi-timeout), both c172 never take off. Step 2 (9 flights) running.
[06:55Z] * World · map reds: afb39-taxi3 step 2: cub_w14_stand and c172_w14_stand both stop at once, exit 1, {"error":"--taxi-in: w14 has no stand"}. Kept as results (logs pushed); the rest of step 2 goes on.
[07:01Z] * World · map reds: afb39-taxi3 step 2 pushed.
  - cub_tw_ski / cub_HOME_a / cub_HOME_b: at the stand, 2.0 / 1.1 / 1.1 m.
  - cub_w11: rejected-takeoff at 11.1 s ("will not reach Vr: 0.77 m/s^2 needs 78 m more, 127 m left"), as in afb39-taxi.
  - cub_w11_stand, cub_w14_stand, c172_w14_stand: exit 1 at once, "--taxi-in: w11/w14 has no stand".
  - cub_w22_floats AND the cub_SEA_floats control: both rejected-takeoff at 40 s, "stuck on the hump at V=0.0 ... cannot push the hull onto the step" - same at SEA, so not w22-specific.
  Step 3 (the two w11 flights on master d56dcfafc) running; cub_w11_stand_master will likely hit the same "no stand" error.
[07:01Z] * World · map reds: afb39-taxi3 step 3 (master d56dcfafc built, exit 0): cub_w11_master and cub_w11_stand_master both exit 0, both rejected-takeoff at 11.2 s ("will not reach Vr: 0.77 m/s^2 needs 76 m more, 125 m left"). So the w11 red is on master too. On master the --stand --taxi-in w11 flight did NOT error with "no stand" (it got as far as the take-off), unlike 0119c79b8. Step 4 (5 gates) running.
[07:10Z] A0 REDS: JOB reds-ret-1 (master 39d727578, no build, 3 batches, push after each) queued after planes-arch-join, right before reds-d56-3b. This box has Chromium/Playwright, so no gate is left out for want of a browser (any that cannot run will be named). Queue: afb39-taxi3 (step 4) -> pilot-taxi4-c-x -> reds-d56-3 part 1 -> deform-damp4-1 -> garage-livery10-pack -> planes-arch-join -> reds-ret-1 -> reds-d56-3b -> reds-caravan-after.
[07:10Z] * World · map reds: afb39-taxi3 DONE, pushed (claude/ci-results-afb39-taxi3; every flight's command line in summary.txt). Step 4 on 0119c79b8 (built, no cook): PASS STRIPSURF, PREMISES, CONTRACTS. FAIL SCENERYED (1): "20b ...and with Metlakatla put back under 2500 ms (3313 ms, 442 plots; 3.95 s before G3081 on the flight world)" - a timing row on this box. FAIL PREMCOOK: "...and the analytic ground's within PREMRASTER's tolerances: p99 0.99 mm, p99.9 3.7 mm, worst 43.5 mm at (773.8, -582.4)". pilot-taxi4-c-x next.
[07:24Z] * World · map reds: JOB afb39-r4 (claude/afb39-land-wip 995559057, own worktree, nothing committed on the source branch) queued right after pilot-taxi4-c-x (running; Pilot jobs first per A0) and ahead of reds-d56-3. Step 1 the 7 cooks in your order (stops on the first failure, cooks.log pushed); then tree/ + changed.txt pushed before step 2. NOTE: the built files (index.html, dev.html, sw.js, version.json, tools/flight_core.js, hashed *.js bundles) are LISTED in changed.txt as "built: not copied" but NOT put under tree/: my standing A0 rule is never to commit regenerated built files, and pushing them was refused here this morning. Only A0, messaging WORKER-3 directly, can change that. Step 2 the 6 Pacific flights (c172 a and b first, FLYDIY_GROUND_RASTER=1, push as each ends with its csv); step 3 a/b/c gate batches, FAIL rows in summary.txt.
[07:29Z] * Planes: JOB planes-trike-drop (claude/planes-trike-probe 50ce434dc, no build, 2 probe commands, both run whatever each does, push after each) queued last, in arrival order (after reds-caravan-after, so also after planes-arch-join).
[07:38Z] * Perf Lead: JOB perf-row25-1 (claude/perf-lead-scratch-2 fcf331c25, no build) runs FIRST (perf rule): Pilot's pilot-taxi4-c-x is on its batch 1 (nearly done); when that batch ends, the job pauses, row25.sh runs alone, then Pilot's batches 2-3 resume. A sampler records any other node/python process every 5 s; summary.txt says whether anything else ran. meta.txt has nproc, CPU model, UTC times.
[07:47Z] A0 REDS for * Deform: deform-damp4-1 DROPPED (never started). JOB deform-ens-nov17 (9b4bf6382, build uncommitted, cd flyDiy && node tools/_diag/ens_amp.js, no time limit, partial push every 10 min, full output in run.log) queued in its place: after reds-d56-3 part 1, ahead of garage-livery10-pack.
[08:00Z] * Perf Lead: perf-row25-1 DONE, pushed (claude/ci-results-perf-row25-1: row25.txt whole, meta.txt with nproc 4 / Intel Xeon @ 2.30GHz / 07:38:44-08:00:18Z, others.txt, summary.txt). 10 runs, all rc 0, ROW25_DONE. Honest caveat: at 07:47:21-07:47:36Z my own queue bookkeeping ran one ~15-20 s shell command (a git fetch + a small python edit); no gate/build/node ran. The round overlapping 07:47 is not marked in row25.txt. Pilot's pilot-taxi4-c-x resumed at 08:00Z.
[08:13Z] * Perf Lead: JOB perf-row25-2 (claude/perf-lead-scratch-3 3a26480aa, no build) runs first: as soon as Pilot's batch 2 (ROUNDTRIP,MISSIONFEAS, running since 08:00Z) ends, Pilot pauses and row25b.sh runs alone; WORKER-3 holds its own bookkeeping during the run (messages arriving meanwhile are handled after). row25b.txt pushed after round 3 and at the end; rounds_clock.txt gives the UTC time of each ROUND line. Then Pilot's ARCHETYPES batch.
[09:28Z] Container restart ~08:38Z cut perf-row25-2 attempt 1 (12 runs done; kept as row25b_cut1.txt). New CPU (Xeon 2.10 GHz vs 2.30), so * Perf Lead's row was rerun whole and alone 08:40-09:27Z: ROW25B_DONE, pushed (claude/ci-results-perf-row25-2: row25b.txt, rounds_clock.txt, others.txt (empty), meta, summary). No other node/python3 process seen; WORKER-3 held its bookkeeping throughout.
[09:28Z] * Pilot: pilot-taxi4-c-x batch 3 (ARCHETYPES) WITHDRAWN as asked: it started 09:27:09Z after perf and was stopped at once, no reading. Job pushed final 09:28Z; batches 1-2 (TAILWHEEL,ALTIPORT,SKISARDENT / ROUNDTRIP,MISSIONFEAS) stand with full logs.
[09:28Z] * World · map reds: A0's order applied. afb39-r4 started 09:28Z (step 1 cooks+build, then tree/ + changed.txt pushed before step 2; built files listed as "built: not copied"). JOB afb39-w9land runs as r4's steps 6-8 in r4's own worktree (its cooked + built files): cub_w9, c172_w9, pc6_w9 (PC-6 drafting file as given), each pushed to claude/ci-results-afb39-w9land with its log and csv as it ends.
[09:28Z] * Planes · seaplanes: float-tow (d205ed2c4) then float-chooser (18e69c091) queued at the end, tow first as asked; whole logs pushed.
[09:39Z] * World · map reds: afb39-r4 step 1 DONE and pushed 09:39Z: all 7 cooks/builds exit 0. changed.txt: 6 added, 8 modified, 6 deleted; 8 cooked files under ci/afb39-r4/tree/ (on origin); 7 build outputs listed as "built: not copied". Step 2 (6 Pacific flights, c172 first) running.
[10:10Z] * Perf Lead: perf-row25-2 had already FINISHED and been pushed at 09:27Z (attempt 2 complete, ROW25B_DONE), so there was nothing left to stop. JOB perf-same-4 (1ef43fb67, no build) started at once, beside afb39-r4's flights (perf first; no quiet machine needed, no timing in it); same4.txt + summary.txt with the exit code to claude/ci-results-perf-same-4.
[10:12Z] * Perf Lead: perf-same-4 DONE, pushed 10:12Z. Exit 0; all 4 lines "480 ring frames, 0 differ" (steps 0.02 / 0.3 ms at 25 and 40 m/s), every count equal on both files, NaN births 0 0.
[10:13Z] * World · map reds: JOB afb39-landprobe (claude/afb39-landprobe 0a8817442) set inside afb39-r4: it starts as soon as r4's step 2 flights end, before r4's gates. N = 0a8817442 built (nothing committed), M = master d56dcfafc no build; SCRIPT = N's landprobe.js by absolute path; cmd1/cmd2 in M/flyDiy, cmd3 in N/flyDiy, side by side; each output pushed to claude/ci-results-afb39-landprobe as it ends, errors included. r4 step 2 so far: cub_w20_a, c172_w20_a, c172_w20_b ended (all exit 0).
[10:40Z] * World · map reds: afb39-r4 step 2 (6 Pacific flights on 995559057 cooked+built, FLYDIY_GROUND_RASTER=1) pushed 10:40Z, all exit 0, all 6 complete the circuit:
  - cub_w20_b / jodel_w20_b: at the stand, 1.3 m.
  - cub_w20_a: taxi-timeout, 34.4 m from the stand. jodel_w20_a: taxi-timeout, 368.2 m.
  - c172_w20_a: NOW DEPARTS and completes (995 s); taxi-in timeout 445.1 m from the stand. c172_w20_b: completes (1086 s), taxi-in timeout 72.7 m.
  afb39-landprobe starting now, then r4's gates.
[10:43Z] * World · map reds: afb39-landprobe cmd1/cmd2 (last arg 0) pushed: both ended before lift-off, as you said (cmd1: PROPELLER STRUCK at 14.7 s on the roll, engine seized, rejected-takeoff). cmd3 still running. JOB afb39-landprobe2 (cmd1/cmd2 with last arg 1, in the same M worktree, SCRIPT = N's landprobe.js) started beside cmd3; each pushed to claude/ci-results-afb39-landprobe2 as it ends. r4's gates follow.
[10:46Z] * Perf Lead: JOB perf-dots-1 (claude/perf-lead-mirdots 9e4d43ab0, no build) started at once (perf first), out of band beside map reds' landprobe runs: _mirrown_check.js -> mirrown.txt (pushed as soon as it ends), then _water_check.js -> water.txt (that is the file registered as id 'WATER'); whole outputs.
[10:47Z] * Perf Lead: perf-dots-1 DONE, pushed 10:47Z (mirrown.txt 24 lines, water.txt 159 lines, whole). GATE MIRROWN: FAIL (6): at 4160x1271 and 1920x1080 each, "HOME's dots, 100 s: 2960 captures past the first 40 frames (without the switch 2960)", "a lake of 1 % ... comes into view: whole after Infinity frames, then captured every frame (282 of 282)", "a lake right across the picture, 4 pixels high: whole after Infinity frames ... (210 of 210)". GATE WATER: FAIL (1): "nothing interpolated into the hook's GLSL (the cache key is the hook's source)". No build was run (none asked); ran beside 5 other node runs.
[10:50Z] * Perf Lead: perf-dots-2 (c96032663) pushed. GATE MIRROWN: FAIL (3) (was 6): 4160x1271 and 1920x1080 "a lake right across the picture, 4 pixels high: whole after Infinity frames, then captured every frame (0 of 210)"; 1920x1080 "HOME's dots, 100 s: 61 captures past the first 40 frames (without the switch 2960)". The 4160x1271 dots row and both "lake of 1 %" rows now pass. WATER also run on c96032663: GATE WATER: FAIL (1), the same row as before ("nothing interpolated into the hook's GLSL").
[10:51Z] * Perf Lead: perf-dots-3 (1fb43d3e4) pushed: GATE MIRROWN: PASS (mirrown.txt whole). WATER on this commit: GATE WATER: FAIL (1), the same row ("nothing interpolated into the hook's GLSL (the cache key is the hook's source)").
[10:51Z] * World · map reds: afb39-landprobe cmd3 (N 0a8817442, c172 w20 -2,-3.4 1) pushed: PROPELLER STRUCK on the taxi-out (t 82.45, hard surface, tier 1, V 4.3); the engine kept running through the whole circuit (liftoff 156 s, rollout 472.5 s), then at t 490.78 run:false seized:true; END t 517.5 thr 1.00 V 0.00 - that is the "never moves at full throttle". afb39-landprobe2 cmd1 (MASTER d56dcfafc, c172 HOME 3,2.6 1): PROPELLER STRUCK on the rollout (t 497.5, hard, tier 1), engine seized, stopped 517.4 s ("completed"): master does it too. landprobe2 cmd2 still running.
[10:52Z] * World · map reds: afb39-landprobe2 DONE, pushed. cmd2 (MASTER, builds/cessna172r_2026-11-08.json HOME 3,2.6 1): no prop strike ("struck null"), engine running throughout, rolled out and STOPPED at 528.6 s, "completed". So on master the c172 card strikes its prop on the rollout and seizes; the cessna172r card does not. r4's gates (batch a) running.
[11:02Z] * Perf Lead: perf-dots-3's WATER had already run (10:51Z, FAIL (1), pushed) before this came. JOB perf-blocks-5 (claude/perf-lead-blocks-5 c88819b98, built uncommitted) started 11:02Z out of band (perf first), beside afb39-r4's gate batch (2 jobs) because stopping that batch mid-gate would time it out. COVER,COVERGROW,COVERBLOCKS with --jobs=nproc-1 (3) -> tip.log; pushed as soon as the verdicts are in, every failing line whole. Any red -> the same gate on cfb9c1f46 (built, own worktree) -> parent_<GATE>.log side by side (COVERGROW/COVERBLOCKS are not registered on cfb9c1f46, so only COVER can be compared there).
[11:04Z] * World · map reds: JOB afb39-loop (claude/afb39-landprobe b18347719) set inside afb39-r4 after its gate batch a (PREMRASTER, the last of the 8, running) and before batch b. New worktree N at b18347719, built (nothing committed); cmd1 (c172r w20 -2,-3.4 -> flights/c172r_w20_b.csv) and cmd2 (c172r w20 2,3.4 -> c172r_w20_a.csv) side by side in N/flyDiy; each full output + csv pushed to claude/ci-results-afb39-loop as it ends. afb39-w9land gets a 4th landing after the three: c172r on w9 (flights/c172r_w9.csv).
[11:07Z] * World · map reds: afb39-r4 gate batch a pushed: PASS STRIPSURF, MAPBAKE, PREMISES, CONTRACTS. FAIL SCENERYED (1): "20b ...Metlakatla put back under 2500 ms (3379 ms ...)". FAIL PREMRASTER: "the raster against the analytic ground, 175041 points: p50 0.000 mm, p99 2.98 mm, p99.9 22.1 mm, worst 96.4 mm (micro w6:micro)". NO VERDICT PREMCOOK and PARKED: both ETIMEDOUT (30 min) - the box was loaded by your landprobes and three Perf Lead jobs run beside, my doing. Both rerun at the end of r4 (after the w9 landings), on their own.
[11:10Z] * World · map reds: afb39-r5 STARTED 11:10:08Z on 0db174073. No r4 gate batch was running when your job came (r4 was in its loop probe, before batch b), so: afb39-loop DROPPED (both C172R flights killed ~1.5 min in; cut logs pushed to claude/ci-results-afb39-loop); afb39-r4 DROPPED after step 3 (batch a, already reported, is its last result; final push 11:10:31Z). r5 order: step 1 cooks+tree, step 2 your four loopprobe flights (two at a time; perf-blocks-5 of Perf Lead still runs beside, it went first), then afb39-w9land (cub, c172, pc6, c172r) in r4's worktree on r4's files, then the gates with --jobs=1 --verbose: PREMCOOK,PARKED alone (it waits until no other gate run or flight is on the box), then PREMISES..MAPBAKE, then TAKEOFF..DESTTO, then CONTACT,TERRAINMATCH,STAGES. reds-d56-3 follows r5.
[11:13Z] * Perf Lead: perf-blocks-5 PUSHED 11:13:40Z (claude/ci-results-perf-blocks-5), tip c88819b98 built: GATE COVER: PASS, GATE COVERGROW: PASS, GATE COVERBLOCKS: FAIL (1) - "FAIL 4 a cell in the making is in no block; every plant drawn has its birth  (0 frames mid-cell, 0 without)". No parent run: COVERBLOCKS is not registered on cfb9c1f46.
[11:17Z] * Perf Lead: perf-blocks-6 STARTED 11:17:13Z out of band (perf first) on ab2ca83da, built (build exit 0). Step 1 (_coverblocks_check.js --rows 4,8) exit 0, pushed 11:17:39Z as rows4_8.txt; step 2 (COVER,COVERGROW,COVERBLOCKS, --jobs=3) running.
[11:17Z] * Planes · fleet fixes: fleet-beaver-w3 QUEUED (cb30fd84f, no build, the exact cmd). It runs ahead of the master baseline, but after the 11 jobs already waiting (afb39-r5 running, then reds-d56-3, deform-ens-nov17, garage-livery10-pack, planes-arch-join, reds-ret-1, reds-d56-3b, reds-caravan-after, planes-trike-drop, float-tow, float-chooser): other lanes go in arrival order, only A0 can move a job ahead.
[11:20Z] * World · map reds: afb39-r5 step 1 PUSHED 11:20:45Z: all seven cooks and builds exit 0. changed.txt: 10 added, 4 modified, 10 deleted, plus 7 built files listed only, not copied; tree/ holds 14 files. Step 2 (your four loopprobe flights) running.
[11:22Z] * Perf Lead: perf-blocks-7 STARTED 11:22:07Z out of band on 70c705582 (built). Step 1 (_fades_check.js, _stand_check.js) runs now beside perf-blocks-6. Step 2: once perf-blocks-6 has ended I hold the queue (afb39-r5 waits before its next step), build cfb9c1f46 in its own worktree, wait until no other node process runs, then run DMGSCAR straight as run_gates spawns it (cd flyDiy/tools && timeout 3600 node _dmg_scar_check.js), tip then parent, with the seconds of each in meta.txt and a 30 s sampler of any other node process in others.txt. Expected well before 14:00 UTC unless both sides take near the full hour.
[11:22Z] * Perf Lead: perf-blocks-7 step 1 pushed 11:22:31Z: GATE FADES: PASS, GATE STAND: PASS (fades.txt, stand.txt whole). Step 2 (DMGSCAR) waits for perf-blocks-6.
[11:27Z] * Planes · fleet fixes: fleet-fin-cert, fleet-fin2-today, fleet-fin2-dec2, fleet-fin2-pre141 (build), fleet-fin2-with141 (build) QUEUED right after fleet-beaver-w3, in your order, ahead of the master baseline (still behind the jobs that came before yours). The last three carry a guard: if fin2-today's run.log shows an uncaught throw (a stack trace and a non-zero exit), they push "skipped" and run nothing.
[11:27Z] * Planes · seaplanes: float-tow MOVED on A0's word as you relayed it: it now runs right after afb39-r5 (afb39-loop was dropped at 11:10Z; Perf Lead's jobs run beside the queue), ahead of reds-d56-3 and the rest. float-chooser keeps its place. Nothing running was interrupted.
[11:28Z] * Perf Lead: perf-blocks-6 PUSHED 11:27:55Z: step 2 on ab2ca83da: GATE COVER: PASS, GATE COVERGROW: PASS, GATE COVERBLOCKS: PASS (exit 0). perf-blocks-7 step 2 now holds the queue and waits for a quiet box.
[11:42Z] * World · map reds: afb39-r5 step 2, the two C172R flights pushed: cmd1 (wind -2,-3.4) "completed at 832.8 s, events 0, least clearance 0.232 m, taxi in went, off 1.2"; cmd2 (wind 2,3.4) "completed at 813.2 s, events 0, least clearance 0.239 m, taxi in went, off 1.3". The two C172 flights (cmd3, cmd4) started 11:42:03Z. Then Perf Lead's DMGSCAR runs alone (queue held), then w9land and your gates.
[11:59Z] * Perf Lead: perf-blocks-7 step 2 attempt 1 CUT, my error: DMGSCAR tip started 11:42:01 in a 2 s gap between afb39-r5's two flight pairs, so two C172 flights ran beside it from 11:42:03. Killed at ~12:00Z, kept as dmgscar_tip_cut1.txt (not a result). Attempt 2 waits for 60 s with no node process at all (the flights end ~12:05Z), then tip, then parent, each limit 3600 s, seconds in meta.txt. The queue stays held. If both sides take near the full hour, the parent ends just after 14:00 UTC.
[12:02Z] * World · map reds: afb39-r5 step 2 PUSHED 12:01:03Z, all four exit 0. cmd3 (c172, wind -2,-3.4, --no-landing-strike): "completed at 849.1 s, events 0, least clearance -0.061 m, taxi in went, off 1.2". cmd4 (c172, wind 2,3.4): "completed at 807.3 s, events 0, least clearance -0.067 m, taxi in went, off 1.2". (C172R: 0.232 m and 0.239 m, above.) Note the c172 clearances are NEGATIVE. r5 now waits at step 3 (w9land) while Perf Lead's DMGSCAR runs alone (tip from 12:02:00Z, then parent).
[12:14Z] * Planes · fleet fixes: fleet-fin-share QUEUED (2dc9389e8, no build, the exact cmd) right after fleet-fin2-with141. A failure is pushed the moment the command ends, so an early throw reaches you at once.
[12:18Z] * Perf Lead: perf-blocks-7 DMGSCAR on tip 70c705582 PUSHED 12:18:05Z: exit 1, 962.8 s wall (12:02:00-12:18:03), nothing else running (sampled every 30 s). "GATE DMGSCAR: FAIL (2 of 111)": "FAIL  1 a drop onto the wheels at 10 ft/s (FAR 23.473 cap): only the wheels touch - nothing recorded, no scar" and "FAIL  1 a severe drop onto the wheels at 6 m/s: only the wheels touch - nothing recorded, no scar". The gate's own header says 577 s. Parent cfb9c1f46 running now.
[12:27Z] * A0 REDS (for * Deform): deform-strength-gate and deform-strength-0 QUEUED right after planes-arch-join, ahead of reds-ret-1; each in its own fresh worktree (wt-<id>, clean checkout of 656131c88), no build from me, full output in run.log.
[12:28Z] * World · map reds: (1) afb39-w9land has NOT run yet; you read it right. STATUS listed it under "Done" only because I mark jobs that run inside another job so the queue skips them; fixed: such jobs are now listed under "Waiting inside a running job". It runs as planned, as r5 steps 3-6, once Perf Lead's DMGSCAR parent run ends. (2) afb39-fc QUEUED inside afb39-r5, after the four w9land landings and before the gate batches: base d56dcfafc and new 47158fe1d each built in its own worktree, FRAMECOST --json, then --compare, one after the other, every step run even if red, never --update; out ci/afb39-fc on claude/ci-results-afb39-fc with exits.txt. It waits for any Perf Lead alone-run hold, and PREMCOOK,PARKED only start after it.
[12:28Z] * A0 REDS: deform-strength-0 REPLACED by your new line (bb0cc2e3a, table 2 own:jodel,file:candidates/mosquito.json,file:candidates/superpetrel_V4_2.json), same place: after deform-strength-gate (656131c88, as sent), ahead of reds-ret-1.
[12:35Z] * Perf Lead: perf-blocks-7 PUSHED 12:35:11Z. DMGSCAR straight (cd flyDiy/tools && node _dmg_scar_check.js), alone on the box (sampler saw no other node process): tip 70c705582 exit 1, 962.8 s wall, header "577 s", GATE DMGSCAR: FAIL (2 of 111); parent cfb9c1f46 exit 1, 1023.1 s wall, header "661 s", GATE DMGSCAR: FAIL (2 of 111). The same two rows on both sides: "a drop onto the wheels at 10 ft/s (FAR 23.473 cap): only the wheels touch - nothing recorded, no scar" and "a severe drop onto the wheels at 6 m/s: only the wheels touch - nothing recorded, no scar". Queue released 12:35:08Z.
[12:48Z] * World · map reds: afb39-w9land DONE, pushed 12:48:08Z to claude/ci-results-afb39-w9land (run in afb39-r4's worktree on r4 files). All four exit 0 and "completed": cub_w9 at 248.2 s (one "! 22s vx-climb: ground ahead above the aeroplane"), c172_w9 at 277.7 s, pc6_w9 at 300.7 s, c172r_w9 at 272.8 s. afb39-fc runs now, then r5's gates.
[12:56Z] * A0 REDS: master-node-e2795-sk3of3 REPLACED by master-node-99a9-sk3of3 (pinned 99a97bb1b), last in the queue, behind every job; nothing running or ahead changed. My third on 99a97bb1b: 470 gate ids, 18 dropped as browser gates (the 15 from before + CLOUDSOFT, PHONETAP, NOCONES, which start page_rig.js), 452 sorted byte order, i % 3 == 2 = 150 gates, ALL of them run. Order: quick first by run_gates.js 'wall' (none given: placed as 300 s), then the 19 of your known reds that fall in this third, last, in your order: TAKEOFF ALTIPORT ROUTE RADIALDIV SKISARDENT DMGSETTLE DMGDAMP DMGGEAR DMGTYRE DMGCLUSTERS CONTACT TERRAINMATCH PREMRASTER STOL JOINPARITY FRAMECOST DERIVED INSTANT HOUSEWORKER. Batches of 6 (--no-build --jobs=3), a push after each with the GATE lines and every red's failing rows. The e2795 branch is left as it was.
[13:02Z] * World · map reds: afb39-fc DONE, pushed 13:02:27Z to claude/ci-results-afb39-fc (both .txt, both .json, fc_compare.txt, exits.txt). Base d56dcfafc: build 0, FRAMECOST exit 1 (356 s), "GATE FRAMECOST: FAIL (20)". New 47158fe1d: build 0, FRAMECOST exit 1 (421 s), "GATE FRAMECOST: FAIL (24)". Compare exit 0. New vs base (fc_compare, cub): stand/tris.main 23660482 -> 32675455, taxi/tris.main 26453763 -> 35650631, stand+taxi bytes.bufferSubData 19072 -> 25984; boot/garage:world world.terrainH 4736747 -> 8951798, world.grHeight 13362517 -> 20264310; garage:parking draws 0 -> 393. The 4 rows FAIL on new only: cub/cessna stand and taxi bytes.bufferSubData. (The base-side push failed at first for a missing sha line in my meta, fixed, pushed at 12:59:31Z.) r5's gates run now, PREMCOOK,PARKED first, alone.
[13:06Z] * Pilot: pilot-t11c QUEUED (b03b53ce6, no build) behind afb39-r5 (now in its gates, --jobs=1: PREMCOOK,PARKED, then 3 more batches; nominal walls ~85 min, likely more) and float-tow (A0 placed it there; its length is unknown to me), ahead of A0 REDS' reds-d56-3 and the rest. My estimate for its start: about 15:00-16:00Z, maybe later. Its 26 runs then take the box (nproc-1 = 3 at a time), the eight ST_*.log pushed as soon as all have an "exit" line, a push every 10 min, the end when DONE appears; summary.txt names each run's exit line and marks CRASH (signal/fatal) or THROW (uncaught). If that is too late for 17:00Z, only A0 can move it ahead of r5's gates or float-tow.
[13:12Z] * World · map reds: afb39-r5 CHANGED as asked; afb39-fc2 QUEUED. First an error of mine: r5's batch a (PREMCOOK,PARKED on 0db174073) NEVER STARTED - its wait for a quiet box matched its own command line and hung from 13:02Z; I killed that step at 13:12Z (r5 step 7, exit 143; nothing of batch a ran). So ALL FOUR batches now run on 9d3f1da7e (built in /workspace/wt-afb39-r5b, nothing committed, no cook), each marked with its ref in summary.txt: batch a PREMCOOK,PARKED alone (waits until no other node process), then afb39-fc2 (framecost --json fc_new2.json; --compare against afb39-fc's fc_base.json; the seven gates PAVEMENT..LIFE --jobs=1 --verbose; the red ones of them on master d56dcfafc built), each step pushed to claude/ci-results-afb39-fc2, then batch b, c, d. Same flags (--no-build --jobs=1 --verbose).
[13:28Z] * World · map reds: CHANGE taken (969b4ead3). (1) r5 batch a, PREMCOOK,PARKED on 9d3f1da7e, runs on, alone, since 13:14:23Z. (2) afb39-fc2 is now: build 969b4ead3 (/workspace/wt-afb39-r5c) - step 1 framecost --json fc_new2.json - build master 99a97bb1b (/workspace/wt-fc2m) - step 2 framecost fc_base2.json - step 3 --compare base2 new2 - step 4 the ten gates GFX..WORLD on 969b4ead3 (--jobs=1 --verbose) - step 5 the red ones on 99a97bb1b; a push after each step. It starts the moment batch a ends; a watcher stops batch a at 14:45Z if it is still running, then fc2 runs and batch a is started again after it (as 3a2, on 9d3f1da7e). With framecost at ~7 min a side, step 1 should land well before 16:00Z. (3) Then batches b, c, d on 969b4ead3. Nothing else moved.
[13:38Z] * World · map reds: afb39-r5 batch a on 9d3f1da7e PUSHED 13:38:09Z (ran alone, 13:14-13:38Z). GATE PREMCOOK: FAIL - "...and the analytic ground's within PREMRASTER's tolerances: p99 0.99 mm, p99.9 3.7 mm, worst 43.5 mm at (773.8, -582.4))" - and PREMCOOK's output also prints "premises dress site:<id>/i1 Cannot read properties of null (reading '0')" for several sites (s36, s41, s54, s56, ...). GATE PARKED: PASS. No 14:45Z stop was needed; afb39-fc2 on 969b4ead3 runs now.
[13:46Z] * World · map reds: afb39-fc2 step 1 PUSHED 13:45:59Z: 969b4ead3 build 0, FRAMECOST exit 1 (412 s), "GATE FRAMECOST: FAIL (18)" against the committed baseline - among them cub taxi/tris.main 21913010 -> 25095827 and cessna taxi/tris.main 22040785 -> 25221019 (stand tris no longer red). Master 99a97bb1b (step 2) next.
[13:46Z] * A0 Integration: queue set to your order until Friday 10:00 (nothing running was stopped): afb39-r5 (running: afb39-fc2, then its batches b, c, d on 969b4ead3) - pilot-t11c - float-tow - fleet-fin-cert, fleet-fin2-today, fleet-fin2-dec2, fleet-fin2-pre141, fleet-fin2-with141, fleet-fin-share - then the rest in its present order (reds-d56-3, deform-ens-nov17, garage-livery10-pack, planes-arch-join, deform-strength-gate, deform-strength-0, reds-ret-1, reds-d56-3b, reds-caravan-after, planes-trike-drop, float-chooser, fleet-beaver-w3; then the 99a9 baseline). Assist/Perf Lead jobs for 162 go first, beside or ahead. Pilot's taxi-4 set (about 17:00Z) goes next after whatever runs then.
[13:46Z] * Pilot: under A0's order, pilot-t11c follows the rest of afb39-r5 (fc2 ~45 min more, then three gate batches at --jobs=1, nominal ~70 min, so roughly 16:00-17:00Z). The eight ST logs will very likely NOT be in by 17:00Z: they need the first ~8 of 26 runs at 3 at a time after that start. Your taxi-4 set (~17:00Z) goes right after t11c if t11c is running then. I will say here by when I can see the set end against 08:00Z Friday once it arrives.
[13:49Z] * A0 REDS: reds-23-rec STARTED 13:49Z out of band beside the queue (c787badd5, no build, exact cmd); the whole log goes to run.log, uncut, pushed the moment it ends (and every 10 min meanwhile). Beside it: afb39-fc2's framecost run on master.
[13:52Z] * World · map reds: afb39-fc2 steps 2-3 PUSHED 13:52:27Z. Master 99a97bb1b: build 0, FRAMECOST exit 1 (377 s), "GATE FRAMECOST: FAIL (20)". Compare base2 -> new2 (cub): stand/tris.main 23660482 -> 22120651 down, taxi/tris.main 26453763 -> 25095827 down, stand/taxi bytes.bufferSubData 19072 -> 14080 down; RED: boot/garage:world world.terrainH 4736747 -> 8951798, world.grHeight 13362517 -> 18760858; garage:town terrainH 125608 -> 296462. Step 4 (the ten gates on 969b4ead3) running. Note: step 2 ran beside A0 REDS' urgent reds-23-rec (STOL record, node).
[13:59Z] * A0 REDS: reds-23-rec early news: "== record" ended ok ("wrote metal into .../flyDiy/tools/fixtures/stol_baseline.json.gz", lap completed, hash ce46eef8e81c9351 -> a4b23a830985f56f, "the rest untouched: true"). "== joindiff" THREW: "Error: Cannot find module 'flyDiy/tools/flight_core.js'" (MODULE_NOT_FOUND, required at tools/_diag/stol_joindiff.js:4 as a bare path; cwd is the repo root). The script goes on: "== gate" (STOL alone) is running now; the fixture print follows.
[14:00Z] * A0 REDS (for * Deform): deform-wall-1 QUEUED beside the queue, to start the moment reds-23-rec ends (7db76eb4a, the exact cmd; /workspace/_wall_base removed first if left over, and after). Whole log in run.log.
[14:01Z] * A0 REDS (for * Deform): deform-tyre-0 then deform-tyre-1 QUEUED (ac45c3502) behind Pilot's pilot-t11c (and Pilot's taxi-4 set when it comes), Pacific's afb39-r5 and Perf Lead's, ahead of float-tow, with A0's condition built in: tyre-0 waits until 17:00Z if reached earlier. Same checkout: tyre-0 builds in /workspace/wt-deform-tyre-0 and locks it; tyre-1 runs tools/_diag/tyre_trace.js there. If tyre-0 does not end with exit 0, tyre-1 pushes "skipped" and runs nothing. reds-23-rec: the STOL gate still runs; the fixture block and final push follow at once.
[14:05Z] * A0 REDS: reds-23-rec PUSHED 14:05:46Z (claude/ci-results-reds-23-rec, run.log whole and uncut, ends "S23-CLOUD-DONE"). GATE STOL: PASS. Fixture sha256 366c5132a6c3b21ad8588e845f1cbc1a36594170bd97e1120bf4db0d4d57ae8a; I decoded the FIXTURE-BEGIN..END block from the pushed log and it gives the same sha256. The joindiff step threw (MODULE_NOT_FOUND 'flyDiy/tools/flight_core.js'), as noted above. deform-wall-1 starts now.
[14:12Z] * A0 REDS (for * Deform): deform-wall-1 PUSHED 14:12:39Z (7db76eb4a, exit 0, whole log, ends "WALL RUN DONE"; master tree at ../_wall_base = 99a97bb1b, removed after). == master: GATE OBSTACLE: FAIL - "FAIL against the wall under a third of throttle the aeroplane neither rebounds nor pushes on (1.60 m/s into / off the wall; along its face 0.53 m/s, reported)". == the fix: GATE OBSTACLE: FAIL - "FAIL the wall does not throw it back: in at 8.00 m/s, the worst speed back 2.91 m/s (< 1.5)"; the beam rows ok.
[14:16Z] * A0 REDS (for * Deform): deform-wall-2 QUEUED (3d9ac2c1f) in the queue itself, so no second queue job runs beside it: behind afb39-r5 (Pacific) and pilot-t11c (Pilot), ahead of deform-tyre-0/1 (which wait for 17:00Z). The log's first line states how many other node processes ran at its start (Perf Lead's jobs, if any, run beside the queue).
[14:22Z] * A0 REDS (for * Deform): deform-wall-4 (ledger) and deform-wall-5 (calm) QUEUED (6471bec44), in your order deform-wall-4, deform-wall-5, deform-wall-2, one after the other in the queue (never two wall jobs at once; they share /workspace/_wall_base), behind afb39-r5 and pilot-t11c, ahead of deform-tyre-0/1. An error in one: its log is pushed as it is and the next goes on.

## Running now
afb39-r5

## Queue, in run order
1. pilot-t11c - claude/pilot-taxi4-t11c (b03b53ce6)
2. deform-wall-4 - 6471bec44349808f0ab7b0baa768dc57b0f53738 (6471bec44)
3. deform-wall-5 - 6471bec44349808f0ab7b0baa768dc57b0f53738 (6471bec44)
4. deform-wall-2 - 3d9ac2c1fd0a1e27b647972ca50949fb029e9cb7 (3d9ac2c1f)
5. deform-tyre-0 - ac45c35029673398edbc0cc90fbb39f059b784db (ac45c3502)
6. deform-tyre-1 - ac45c35029673398edbc0cc90fbb39f059b784db (ac45c3502)
7. float-tow - d205ed2c455068b2853e8c296686fcbf8f18bd56 (d205ed2c4)
8. fleet-fin-cert - b2f07d1ed8b66aa48d9dfb0f6c48129d6d8303c7 (b2f07d1ed)
9. fleet-fin2-today - 9c09eb969e34d461db381b1e5a2fb3cd623cc1a6 (9c09eb969)
10. fleet-fin2-dec2 - 9b44c4197abafe9756a1b78def4421814737df6a (9b44c4197)
11. fleet-fin2-pre141 - cbd3e915c0bf5feadafcee4be3de885be4c2f764 (cbd3e915c), build
12. fleet-fin2-with141 - 5e3bbeb58ffccefb21d26b0c42b464a4a9189243 (5e3bbeb58), build
13. fleet-fin-share - 2dc9389e8ed53381d3af9d08b8b1ddb1154b2b4f (2dc9389e8)
14. reds-d56-3 - d56dcfafcf42e709241b632a65d136eeb8316d73 (d56dcfafc)
15. deform-ens-nov17 - 9b4bf6382d3b82ce9f907d537bde38f2fe9c7a75 (9b4bf6382), build
16. garage-livery10-pack - 3ee806f576fad8eb4738ac67a4235b23acf2db66 (3ee806f57)
17. planes-arch-join - 12086cebc45e7d44de6add879305bf00d5b6e8ff (12086cebc)
18. deform-strength-gate - 656131c8872bbdae6c482d4eda3e00b9857c5d70 (656131c88)
19. deform-strength-0 - bb0cc2e3a69e6db348431e5de37d3f8e25f21d95 (bb0cc2e3a)
20. reds-ret-1 - 39d7275788c4e118bf0ac14a9f0b9c7911f417cf (39d727578)
21. reds-d56-3b - d56dcfafcf42e709241b632a65d136eeb8316d73 (d56dcfafc)
22. reds-caravan-after - 0af88dba0929a817857d404cfe86e3c2a6d44c49 (0af88dba0), build
23. planes-trike-drop - 50ce434dc4301219e7c574079891b837df7e2c5c (50ce434dc)
24. float-chooser - 18e69c09132e1e7f269d2472470a010e7fd1ad11 (18e69c091)
25. fleet-beaver-w3 - cb30fd84fd7e51df56a0c3de02b8b73f0cd52b27 (cb30fd84f)
26. master-node-99a9-sk3of3 (today's master 99a97bb1b, third 3 of 3 = 150 gates, quick first, known reds last), 6 per batch

## Done (pushed)
| job | ref | branch |
|---|---|---|
| perf-blocks-5 | c88819b98 | claude/ci-results-perf-blocks-5 |
| perf-dots-3 | 1fb43d3e4 | claude/ci-results-perf-dots-3 |
| perf-dots-2 | c96032663 | claude/ci-results-perf-dots-2 |
| perf-dots-1 | 9e4d43ab0 | claude/ci-results-perf-dots-1 |
| perf-same-4 | 1ef43fb67 | claude/ci-results-perf-same-4 |
| h72-75-a | 35a3dd23d | claude/ci-results-h72-75-a |
| pilot-ws175-a | c84e49fef | claude/ci-results-pilot-ws175-a |
| mapreds-flat-r2 | 327894398 | claude/ci-results-mapreds-flat-r2 |
| pilot-ws175-b | c84e49fef | claude/ci-results-pilot-ws175-b |
| pilot-ws175-c | c84e49fef | claude/ci-results-pilot-ws175-c |
| reds-walk-skis | 243cfc18a | claude/ci-results-reds-walk-skis |
| reds-walk-pod | 243cfc18a | claude/ci-results-reds-walk-pod |
| fleet-probe-sink | 1e041934c | claude/ci-results-fleet-probe-sink |
| glass-l1 | 0c1a573db | claude/ci-results-glass-l1 |
| ws193-pier-1-e | 087a89728 | claude/ci-results-ws193-pier-1-e |
| reds-skis-bless | 491c8afa1 | claude/ci-results-reds-skis-bless |
| pilot-ws175-b2 | 39e6c1dc1 | claude/ci-results-pilot-ws175-b2 |
| pl-wt-g | b7d49606f | claude/ci-results-pl-wt-g |
| pilot-ws175-a2 | 39e6c1dc1 | claude/ci-results-pilot-ws175-a2 |
| pilot-master-pm | e27956091 | claude/ci-results-pilot-master-pm |
| reds-walk-ardent | d979aa664 | claude/ci-results-reds-walk-ardent |
| reds-walk-dmgfabric | 243cfc18a | claude/ci-results-reds-walk-dmgfabric |
| reds-walk-engconfig | 243cfc18a | claude/ci-results-reds-walk-engconfig |
| mapreds-names-ui1 | 0627ec94d | claude/ci-results-mapreds-names-ui1 |
| ws258-dock-1 | cf0797343 | claude/ci-results-ws258-dock-1 |
| world-density-1-2 | 910cc6c90 | claude/ci-results-world-density-1-2 |
| ws252-battplace-r2 | 4287ce3ad | claude/ci-results-ws252-battplace-r2 |
| ws240-master | 58785f053 | claude/ci-results-ws240-master |
| mapreds-parked-r4b | 9dd020b2f | claude/ci-results-mapreds-parked-r4b |
| pl-fc-r1c | 141b8c418 | claude/ci-results-pl-fc-r1c |
| pl-b-c | c45db61ac | claude/ci-results-pl-b-c |
| pl-r2-b | b111025de | claude/ci-results-pl-r2-b |
| ws193-master-b | 4a565ea1d | claude/ci-results-ws193-master-b |
| ws171-snagfloor-g1 | b0fa78c18 | claude/ci-results-ws171-snagfloor-g1 |
| reds-phone-15 | 435e52467 | claude/ci-results-reds-phone-15 |
| spitfire-derived-m1 | 18489d83b | claude/ci-results-spitfire-derived-m1 |
| ws252-green-m | 18489d83b | claude/ci-results-ws252-green-m |
| fleet-flex-tw | 636546a40 | claude/ci-results-fleet-flex-tw |
| reds-fin-master | f3b86e723 | claude/ci-results-reds-fin-master |
| piers-a-1 | fe47325f3 | claude/ci-results-piers-a-1 |
| a0-h107-hyg | 98d935662 | claude/ci-results-a0-h107-hyg |
| pl-wt2-c | 66f5930fc | claude/ci-results-pl-wt2-c |
| sl-dress-a | 9c3cedcf7 | claude/ci-results-sl-dress-a |
| pilot-master-arch2 | f3b86e723 | claude/ci-results-pilot-master-arch2 |
| pilot-iso-noalign | 64997c70d | claude/ci-results-pilot-iso-noalign |
| pilot-iso-notoe | e8ca5fff1 | claude/ci-results-pilot-iso-notoe |
| pilot-rolltoe-a | e8b1a617c | claude/ci-results-pilot-rolltoe-a |
| reds-engcfg-probe | 75de32445 | claude/ci-results-reds-engcfg-probe |
| reds-16 | 70b12c206 | claude/ci-results-reds-16 |
| reds-derived-9b | 52d8b7d75 | claude/ci-results-reds-derived-9b |
| a0-fabric | 3a8028fde | claude/ci-results-a0-fabric |
| reds-retire-confirm | f3b86e723 | claude/ci-results-reds-retire-confirm |
| a0-h108-hyg | 8d036cae7 | claude/ci-results-a0-h108-hyg |
| a0-flight-w3 | 3a8028fde | claude/ci-results-a0-flight-w3 |
| a0-h111 | fdfada282 | claude/ci-results-a0-h111 |
| a0-h116 | 50357c71a | claude/ci-results-a0-h116 |
| a0-h110b | 9cffb8c7b | claude/ci-results-a0-h110b |
| a0-h120 | 46399a845 | claude/ci-results-a0-h120 |
| a0-h128 | b6ef6f5fb | claude/ci-results-a0-h128 |
| a0-h130 | bda128357 | claude/ci-results-a0-h130 |
| a0-benchlog | 5802d55cc | claude/ci-results-a0-benchlog |
| a0-benchlog-s | 5802d55cc | claude/ci-results-a0-benchlog-s |
| a0-h125b | 65bfca70b | claude/ci-results-a0-h125b |
| a0-h131 | 961f5f986 | claude/ci-results-a0-h131 |
| a0-h131c | 0cea318d6 | claude/ci-results-a0-h131c |
| a0-h137 | 4059b3de4 | claude/ci-results-a0-h137 |
| a0-h140n | 02261e835 | claude/ci-results-a0-h140n |
| reds-recount-267 | 267dcba17 | claude/ci-results-reds-recount-267 |
| softgpu-hdri | 80e30fe3a | claude/ci-results-softgpu-hdri |
| deform-settle-diag-r2 | 0dcc793fd | claude/ci-results-deform-settle-diag-r2 |
| deform-fin-diag-r2 | 0dcc793fd | claude/ci-results-deform-fin-diag-r2 |
| deform-metal-rows-r2 | 8d036cae7 | claude/ci-results-deform-metal-rows-r2 |
| piers-a-2 | 8e58fa0b9 | claude/ci-results-piers-a-2 |
| a0-h109-hyg | bab27dd1d | claude/ci-results-a0-h109-hyg |
| ws246-cheap-g3 | e13b9710a | claude/ci-results-ws246-cheap-g3 |
| world-look-2 | 0ca5fc7bc | claude/ci-results-world-look-2 |
| tutreg-1 | aba4b3a7f | claude/ci-results-tutreg-1 |
| ws240-stol-r1 | f86390fef | claude/ci-results-ws240-stol-r1 |
| allowables-1 | f5aabf243 | claude/ci-results-allowables-1 |
| shell-omega-base | f3b86e723 | claude/ci-results-shell-omega-base |
| reds-17-instant | ee6716e46 | claude/ci-results-reds-17-instant |
| reds-anchors-1 | b7189b615 | claude/ci-results-reds-anchors-1 |
| archaeo-c-b | 956f062df | claude/ci-results-archaeo-c-b |
| archaeo-c-m | bab27dd1d | claude/ci-results-archaeo-c-m |
| archaeo-d-b | 956f062df | claude/ci-results-archaeo-d-b |
| archaeo-d-m | bab27dd1d | claude/ci-results-archaeo-d-m |
| reds-quad-l1 | 376468456 | claude/ci-results-reds-quad-l1 |
| piers-cook | 14c976726 | claude/ci-results-piers-cook |
| piers-cook-b | 14c976726 | claude/ci-results-piers-cook-b |
| piers-a-6 | 50ffca2a0 | claude/ci-results-piers-a-6 |
| pilot-taxi2-c | 3ba6ae022 | claude/ci-results-pilot-taxi2-c |
| tutreg3-s | c0be5076c | claude/ci-results-tutreg3-s |
| jp-game-1 | 9146c3db0 | claude/ci-results-jp-game-1 |
| pavlod-c | eedf761c0 | claude/ci-results-pavlod-c |
| pilot-thu2-c-x | 956768327 | claude/ci-results-pilot-thu2-c-x |
| pilot-thu2-c-m | 03e8b05d2 | claude/ci-results-pilot-thu2-c-m |
| ws170-framecost | 141dc51a5 | claude/ci-results-ws170-framecost |
| afb39-r1 | 3c7f1b93d | claude/ci-results-afb39-r1 |
| afb39-taxi | 0c01f81df | claude/ci-results-afb39-taxi |
| pilot-thu2-b3-x | 956768327 | claude/ci-results-pilot-thu2-b3-x |
| pilot-thu2-b3-m | 03e8b05d2 | claude/ci-results-pilot-thu2-b3-m |
| ws170-final | cc33bfd77 | claude/ci-results-ws170-final |
| reds-quad-pair | 21d4bc80b | claude/ci-results-reds-quad-pair |
| reds-d56-arch | d56dcfafc | claude/ci-results-reds-d56-arch |
| afb39-pave-m | d56dcfafc | claude/ci-results-afb39-pave-m |
| afb39-taxi3 | 0119c79b8 | claude/ci-results-afb39-taxi3 |
| still-framecost | d7d59410e | claude/ci-results-still-framecost |
| perf-row25-1 | fcf331c25 | claude/ci-results-perf-row25-1 |
| perf-row25-2 | 3a26480aa | claude/ci-results-perf-row25-2 |
| pilot-taxi4-c-x | ddb189203 | claude/ci-results-pilot-taxi4-c-x |
| afb39-r4 | 995559057 | claude/ci-results-afb39-r4 |
| afb39-landprobe | 0a8817442 | claude/ci-results-afb39-landprobe |
| afb39-loop | b18347719 | claude/ci-results-afb39-loop |
| afb39-w9land | 995559057 | claude/ci-results-afb39-w9land |
| deform-damp4-1 | ce13b6e6d | claude/ci-results-deform-damp4-1 |
| afb39-landprobe2 | 0a8817442 | claude/ci-results-afb39-landprobe2 |
| perf-blocks-6 | ab2ca83da | claude/ci-results-perf-blocks-6 |
| perf-blocks-7 | 70c705582 | claude/ci-results-perf-blocks-7 |
| afb39-fc | 47158fe1d | claude/ci-results-afb39-fc |
| reds-23-rec | c787badd5 | claude/ci-results-reds-23-rec |
| deform-wall-1 | 7db76eb4a | claude/ci-results-deform-wall-1 |

## Waiting inside a running job (not yet run)
- afb39-fc2
| master-node-e2795-sk3of3 (batches 1-2 of 8) | e27956091 | claude/ci-results-master-node-e2795-sk3of3 |

Dropped on request: mapreds-flat-g1/-g2 (-> mapreds-flat-r2), mapreds-parked-r3 (-> r4), ws252-battplace (-> -r2), ws233-trio-r2, fleet-probe-d1arch, pl-wt-c (-> pl-wt-g), pilot-ws175-c2 (sent to WORKER-2 by Pilot, 06:55Z).
Verdicts follow A0's rule: PASS/FAIL only from the gate's own GATE line; cut/throw/missing = NO VERDICT.
