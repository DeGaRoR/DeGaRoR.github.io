# WORKER-1 status, 2026-12-13T21:49:01Z

Out branches: claude/ci-results-<id> (hyphen). Jobs run detached and push when they end; summary.txt verdicts come from the runner's own table (CUT = the runner's timeout, THROW = a crash without a verdict).

## Running
- a0-173 since (laneZ
- last progress: 
- gate lines so far: 0
- STATUS.md is refreshed at every job start and end

## Queue, in order
- reds-d56-1  ref=4a43929842ac09348ec73ac257f7c6b7a547ca5f  PAUSED (A0 Integration, credits until Sat 18:00Z)
- pavlod-a  ref=eedf761c00a6f671f214e1d76d838d5c8a1c2688 build  PAUSED (A0 Integration, credits until Sat 18:00Z)
- reds-21  ref=6c1bd077b4367aea2f3fa074c8fc9a0879a09edf  PAUSED (A0 Integration, credits until Sat 18:00Z)
- reds-caravan-before  ref=6d1588e1047c1581b12e877b356d1357e6fc7feb build  PAUSED (A0 Integration, credits until Sat 18:00Z)
- float-rows  ref=18e69c09132e1e7f269d2472470a010e7fd1ad11  PAUSED (A0 Integration, credits until Sat 18:00Z)
- petrel-book  ref=b7c418944263f898bd1f1b19aa0b7d7852e207b1  PAUSED (A0 Integration, credits until Sat 18:00Z)
- tail-env  ref=72fb68f7be43d0d5a7ab9013f64347955bd5fff8  PAUSED (A0 Integration, credits until Sat 18:00Z)
- pilot-needk-7  ref=488501b374e30cafd1ced39cef9b81f00e978639 build
- deform-tw2-fix  ref=6c0519ecf6553cba6b515a5248f35a02175e69f6  PAUSED (A0 Integration, credits until Sat 18:00Z)
- mist3  ref=0a72a51bedd3e1d8bc913e112e7c2998d56f48a1  PAUSED (A0 Integration, credits until Sat 18:00Z)
- garage-pusher-master  ref=37dd63efe96692bd189d68e2703d9680c03cead2  PAUSED (A0 Integration, credits until Sat 18:00Z)
- planes-alt-tow-1  ref=dd1305dd783ab2fb62e0e8696ad1531e4621f4c4  PAUSED (A0 Integration, credits until Sat 18:00Z)
- r39fix-m  ref=35a52146dd4aae16ca43bee663dbec2a07fba2a9 build  PAUSED (A0 Integration, credits until Sat 18:00Z)
- (the old baseline master-node-e2795-sk1of3 is replaced by master-node-99a9-sk1of3, the last job above; its partial pushes stand)

## Pushed (claude/ci-results-<id>)
a0-167c-b, a0-167c-fc, a0-167c-oo, a0-169, a0-170b, a0-172, a0-h124t, a0-h126n, a0-h127, a0-h133a, afb39-r3, archaeo-a-b, archaeo-a-b2, archaeo-a-m, boxfold-1, chinook-dash-1, chinook-preset-ws109, chinook-still-after, chinook-still-before, cover-split-1, deform-dmg-a, deform-dmg-b, deform-dmg-c, deform-fabric-1, deform-settle-diag-1, deform-settle-up-2, ew28-derived, ew30h-instant, ew30h-instant-r1, fleet-chinook-cmp, fleet-probe-bisect, fleet-probe-boomload, fleet-probe-members, freezec-g1, freight-1, garage-open-order-2, garage-tip-row-3, h72-75-b, mapreds-jd49x-r1b, mapreds-names-r3, mapreds-names-r4, mapreds-nv-1, mapreds-parked-m1, mapreds-parked-r2, master-node-37dd-sk1of3, perf-fc-3, perf-fc-4, perf-mirown-1, perf-mirown-2, phonefx-master-18489, piers-a-4, piers-base3, piers-fc-wip2, piers-premlake-1, pilot-flare-a, pilot-master-c, pilot-master-tour0, pilot-needk-4, pilot-probes-1, pilot-probes-2, pilot-rolltoe-1, pilot-rolltoe-b, pilot-t11-a, pilot-t11-td, pilot-t4census, pilot-t4strips, pilot-taxi-a, pilot-taxi-b2, pilot-taxi2-a, pilot-thu-a-m, pilot-thu-a-x, pilot-thu-d-m, pilot-thu-d-x, pilot-thu-f-x, pilot-thu2-a-m, pilot-thu2-a-x, pl-b-a, pl-fc-r1a, pl-r2-a, pl-wt-a, pl-wt-d, pl-wt-e, pl-wt2-b, planes-tail-sweep-1, pod-datum-2, pod-datum-base, postomega-1, reds-16-b, reds-derived-9, reds-derived-9b-a, reds-e04-1, reds-engcfg-probe-b, reds-engcfg-probe2, reds-engcfg-probe2-r1, reds-quad-l1-w1, reds-recount-c1ca, reds-repin-1, reds-twski-ab, reds-walk-poddatum, reds-walk-takeoff, shell-omega-base-w1, softgpu-hdri, softgpu-master, tutreg-1b, world-density-1-1, world-ground-s0-3, wreck-sinks-2, wreck-sinks-2-base, ws193-master-c, ws193-pier-1, ws193-pier-1-c, ws240-gates, ws240-order, ws240-strike, ws246-base-g1, ws246-cheap-g1

## Dropped / moved
- reds-walk-engconfig/-stolbuilds/-pod/-skis/-dmgfabric (REDS 22:40), reds-walk-boothard (REDS), mapreds-parked-b1 (-> r2), pod-datum-1 (-> pod-datum-2), pilot-ws175-b2 (WORKER-3 has it), ew30-instant (A0: superseded, re-gated on the box), ws240-gates-r2 (served by ws240-gates, mirrored to its r2 branch), fleet-arch-ab (-> fleet-chinook-cmp), deform-dmgdamp-1/-dmginst-1/-dmgwreck-1 (Deform: on the box), deform-metal-rows-1/-settle-diag-2/-fin-diag-1 (Deform: WORKER-3 -r2 copies; skipped as unsure), freight-base (fleet fixes: FREIGHT proven on the box), chinook-preset-1/-base (-> chinook-preset-ws109; passed on the box), deform-dmgdamp2-slice (Deform: covered by a0-h130 on WORKER-3), allowables-1-w1 (fleet fixes: WORKER-2 delivers it), allowables-2-base (fleet fixes: answered by the old master base; cut mid-run, partial pushes stand), pilot-thu-e-m (Pilot: replaced by pilot-thu2-a-x/-m; stopped at 41 min of TOUR shard 0, nothing pushed), a0-h139c (A0 Assist: out of date; stopped in its first batch, nothing pushed), a0-h140b (A0 Assist: out of date; never started), ws170-gates (World: landed on master d56dcfafc, gates ran elsewhere; never started), afb39-r2 (map reds: replaced by afb39-r3; never started), garage-phone-4-base (Garage: withdrawn; never started), deform-settle-up-1 (REDS for Deform: replaced by deform-settle-up-2; never started), afb39-m1 (map reds: no longer needed; never started), deform-twist3-1 (REDS for Deform: answered on the box; never started), pilot-taxi4-a-x (Pilot: withdrawn, that version will not land; never started), coverblack1 (World: cancelled, WORKER-2 runs coverblack2; never started), prop-advice (Planes: dropped, on an older master, run on the box; never started), perf-blocks-8 (Perf Lead: withdrawn, run on the box on a newer commit; never started), petrel-variants (Planes: dropped, runs on the box; never started), archaeo-b-b2/-c-b2/-d-b2 (Planes: dropped to save credits; never started), master-node-99a9-sk1of3 (A0 REDS: replaced by master-node-37dd-sk1of3; never started), garage-open-order-fix (Garage: replaced by garage-open-order-2; never started)

## Changes to queued jobs
- reds-21 (A0 REDS, 10 Dec): ref changed from 1cdb76c15 to 6c1bd077b (adds tools/_flown_bake_check.js), no build. cmd1 now runs SCENERYLIGHTS, CLOUDGHOST, FLOWNBAKE and COMMITHYGIENE. The mutants and the DERIVED shard 5/10 are unchanged. It keeps its place and its out branch; cmd1 to cmd3 still run nested inside reds-d56-1, now on the new ref.

- perf-mirown-1 (Perf Lead, 10 Dec): queued right after afb39-r3 (map reds jobs go first), ahead of deform-settle-up-2 and the REDS jobs. The 09:10Z deadline depends on when afb39-r3 ends. Step 2 (commit the built files and push claude/perf-lead-mirseen-built) is NOT done: WORKER-1 never commits built files. Steps 3 to 6 run on the uncommitted built tree; see the note in its summary.txt.

- deform-ens-d56 (A0 REDS for Deform, 10 Dec): ea7d9ce84 with a build (not committed), node tools/_diag/ens_amp.js with no time limit, a partial push about every 20 min. Queued in reds-d56-1's old place after archaeo-d-b2; reds-d56-1 now runs right after it.

- perf-fc-3 (Perf Lead, 10 Dec, needed by 11:00Z): FRAMECOST on base 312bc25e0, own 49eeeb937, grow3 1c9a63682, then base again, each built uncommitted, then the three compares. Queued right after deform-settle-up-2.

- reds-d56-1 and reds-21 (A0 REDS, 10 Dec, places unchanged): reds-d56-1 is now ENGCONFIG only on master 4a4392984, no build; reds-21 is now only the DERIVED shard 5/10 on 6c1bd077b (the SCENERYLIGHTS, CLOUDGHOST, FLOWNBAKE and COMMITHYGIENE steps and their mutants are out: hotfix 157). reds-21 no longer runs nested inside reds-d56-1.

- pilot-t4census (Pilot, 10 Dec): 53c3649b7, no build; queued NEXT after deform-settle-up-2, ahead of perf-fc-3 and coverblack1 (Pilot jobs go first).

- deform-taxi-0 (A0 REDS for Deform, 10 Dec): 3de9f0a94 (changed before start from c18e44bfd; HEAD~3 = d56dcfafc checked), with a build, nothing committed; queued right before deform-ens-d56. It stops if /tmp/core_today.js and /tmp/core_fix.js are identical.

- float-rows (Planes seaplanes, 10 Dec): 18e69c091, no build, read-only probes; queued at the end of the lane queue (before the master baseline), a partial push about every 20 min.

- perf-fc-3 changed (Perf Lead): grow3 dropped before it ran; base, own, base2 and their two compares stay. perf-fc-4 (Perf Lead, by 14:30Z): FRAMECOST on black c1f012ff0 and blocks4 cf9810f1d, built uncommitted, the compare and the reds side by side; queued right after perf-fc-3.

- pilot-t4strips (Pilot, 10 Dec): 53c3649b7, no build, 18 processes 4 at a time, no time limit; queued NEXT after perf-fc-3 (running), ahead of perf-fc-4.

- tail-env (Planes seaplanes, 10 Dec, no hurry): 72fb68f7b; queued after petrel-variants; reds re-run on master 4a4392984.

- petrel-book (Planes seaplanes, 10 Dec): b7c418944 (changed before start from 1d7869b38), no build; queued after petrel-variants, before tail-env.

- pilot-t11-td (Pilot, 10 Dec): 276b2d919, no build, 11 TDLINE runs 3 at a time, no time limit; queued NEXT after archaeo-a-b2 (running), ahead of float-rows and the rest.

- master-node-99a9-sk1of3 (A0 REDS with A0 OK, 10 Dec): replaces master-node-e2795-sk1of3, last in the queue. The same 149 gates of third 1, all re-run on 99a97bb1b (pinned), quick first, the known reds last, 19 batches of 8 with a push after each. 14 gate ids new since e27956091 are in no third yet: BATTPLACE BENCHREPORT BRAKEDRAW BUGPILL CLOUDSOFT DEPOSITCOST GLLOSS LEAVES NOCONES PHONEBENCH PHONETAP SCENES SKISEL SWAY.

## Credits until Sat 18:00Z (A0 Integration, 10 Dec, replaces the order of 14:45)
- run only: (1) Assist and Perf Lead jobs for landings, (2) Pilot: pilot-t11-td and its taxi-4 set on 276b2d919, (3) Garage and rocks & ground jobs for Fridays landing. Every other job stays in the queue, PAUSED, not started. archaeo-a-b2 was already running (5 of 6 commands done) and is let finish. A Pilot set that cannot finish by 08:00Z Friday is flagged here.

- pilot-t11-a (Pilot, 10 Dec, final, needed by Fri 08:00Z): 276b2d919, no build, the commands of pilot-thu2-a-m; queued NEXT, ahead of pilot-t11-td. Expected to finish well before 08:00Z Friday; a line here if not.

- garage-open-order-2 (Garage, for A0, due Fri 10:00 CET): 538637143, no build, no code change; 12 gates, the mutant, the 4 OPENORDER parts one at a time (8 GB each), then the step-1 reds on master 848483c98. Queued after pilot-t11-td.

- 12 Dec, credits reset: a0-167c-oo (A0 Assist; replaces a0-167-oo and a0-167b-oo, neither started): OPENORDER on claude/a0-cand-167c-built ('hotfix 167 (built)' on 227d1c8e2, pushed from the box; I wait for it and do not build), out claude/ci-results-a0-167c-oo, its 4 shards one at a time (first run 19:33-20:03Z used --jobs=1, which shards nothing in this tree: all 36 rows in one process, cut at 1800 s after 32 rows, no verdict; kept in cut_jobs1/; re-running from 20:05Z as the gate file with --shard=i/4, master-node-37dd paused 90 s into batch 1 to let it go first), every FAIL row listed and flagged against the expected list; queued as soon as that branch appears (checked every minute until about 20:51Z). Then master-node-37dd-sk1of3 (A0 REDS for A0): 37dd63efe, no build, 154 gates of third 1 (460 node gates, 12 SKIPPED-BROWSER), 8 batches of 20, a push after each. Other REDS / deform / Planes jobs stay PAUSED.

- 12 Dec 21:2xZ, A0 REDS for Deform (twist fix): deform-twist-tc (TREECRASH --jobs=2) and deform-twist-scarself (_dmg_scar_check.js --selftest) on ecd7c12d8 (WS-292 twist fix (built)), no build, whole logs; queued right after master-node-37dd-sk1of3, ahead of mist1 and plaintufts6. Dropped at REDS word: deform-taxi-0 and deform-ens-d56 (never started); other deform-* jobs stay paused.

- 12 Dec ~22:15Z: a0-167c-b (A0 Assist): JOIN SPECFIX GEOPARITY NACLAG COOL DESIGN BENCH ENGCONFIG JOINPARITY CARDS one at a time on claude/a0-cand-167c-built 747576a50 (no build); a red gate runs again on master 37dd63efe built uncommitted in a side worktree, with the FAIL rows by check name; summary pushed after each gate; out claude/ci-results-a0-167c-b. It goes next: master-node-37dd-sk1of3 pauses at the end of batch 1 (pushed) and resumes at batch 2 after it. mist2 (World, replaces mist1, which is withdrawn and never ran): claude/mist-edges 4dc085b17 (built, no build), CLOUD CLOUDGHOST CLOUDSOFT GFX BUILT COMMITHYGIENE FRAMECOST one at a time, then FRAMECOST on master 37dd63efe, out claude/ci-results-mist2; queued after the two deform-twist jobs, ahead of plaintufts6.

- 12 Dec ~22:40Z: garage-pusher-master (Garage): master 37dd63efe with _tiprow_proof.js taken from 85376df97 (uncommitted), plane 21 then reload, plane 18 then reload, one at a time, out claude/ci-results-garage-pusher-master. queued at the end. WITHDRAWN by World · rocks & ground (never started, nothing pushed): plaintufts6 (served by plaintufts7 on WORKER-2) and rockstrips2 (duplicates rockstrips1 on WORKER-3).

- 13 Dec 00:2xZ: a0-167c-fc (A0 Assist; tonight landing waits on it): on 747576a50, no build, EACH STEP STRICTLY ALONE (master-node-37dd STOPPED, not frozen: its batch 2 runs again from its start later; this status page stays quiet until the job ends; 20 s with no node or chrome before each run): 1) FRAMECOST on the branch plus both censuses, 2) FRAMECOST on master 37dd63efe (the side worktree built for a0-167c-c, build id 3c47239a923d) plus censuses, --compare per plane and FAIL rows by check name, 3) ROUNDTRIP, master too if red; OOM = run again alone; push after each step; out claude/ci-results-a0-167c-fc.

- 13 Dec 01:2xZ: planes-fold-dmgglass-1 (Planes, PLANE-FOLD A): claude/planes-fold-shadow 92d8f2d6c (built), run_gates --only=DMGGLASS --jobs=1 as given (no --no-build in the command, so the runner may build in the working tree; nothing is committed but the results), out claude/ci-results-planes-fold-dmgglass-1; queued at the end. a0-167c-fc is DONE (19c381f83); master-node-37dd resumed at 01:22Z (batch 2 runs again from its start).

- 13 Dec 02:00Z: a0-169 (A0 Assist, tonight third landing): waiting for the box to push claude/a0-cand-169-built (hotfix 169 (built) on 463acf49a; checked every minute until about 04:30Z; no build). Then 21 gates one at a time (BUILD JOIN BENCH CERTGATES PROCURE TIPROW WINGROWS MEDIA SKINMAT SKIN STRIPWORKER WETFX-PAGE IMPHOLD CARDS ULTRALIGHT PLANELISTS PLANEFICHE DRIVE-TRIP TRAILER WINCH BETA) start at once beside master-node-37dd (each gate logs alone / beside), a red one on live master 628b13aad (built, no build) with FAIL rows by check name (TIPROW: not on master, red there by construction); then master-node-37dd pauses at its batch end and TOW runs strictly alone (ALTIPORT expected red, CIRCUIT must be green, PERF and PAGE rows printed); push after each gate; out claude/ci-results-a0-169.

- 13 Dec 02:2xZ: mist2 WITHDRAWN by World (never started; its master side 37dd63efe no longer accepted after hotfix 168). mist3 (World) in its place: claude/mist-edges-2 0a72a51be (WS-304 on master 628b13aad, built, no build), CLOUD CLOUDGHOST CLOUDSOFT GFX BUILT COMMITHYGIENE FRAMECOST one at a time with whole logs, then FRAMECOST on master 628b13aad (built), FRAMECOST reds by check name on both / branch only / master only; one run; out claude/ci-results-mist3.

- 13 Dec 02:3xZ: planes-fold-dmgglass-2 (Planes) REPLACES planes-fold-dmgglass-1 (dropped, never started): e861f4bd9 (on master 628b13aad), run_gates --only=DMGGLASS --jobs=1 as given, out claude/ci-results-planes-fold-dmgglass-2; at the end of the queue. a0-169 started 02:28Z on f1af65518 (hotfix 169 (built) on 463acf49a).

- 13 Dec 04:44Z: a0-169 DONE (e88a4c848): 19 of 22 PASS; DRIVE-TRIP and BETA red with the same row on master 628b13aad; TOW (alone) red on ALTIPORT only, both CIRCUIT rows green, PERF and PAGE ok; master TOW red on CIRCUIT archaeopteryx and cut at 1800 s on ALTIPORT (second try stopped: a timer, not memory). master-node-37dd resumed at batch 3.

- 13 Dec 05:xxZ: deform-twist-tc and deform-twist-scarself WITHDRAWN by A0 REDS (never started; superseded by Deform merge onto master). In their place: deform-tw2-fix (A0 REDS for Deform, WS-292 twist fix on master 628b13aad): 6c0519ecf, no build, 30 gates (--jobs=2 --verbose, five calls of six, a push after each) then _dmg_scar_check.js --selftest, whole logs and every FAIL row; out claude/ci-results-deform-tw2-fix; right after master-node-37dd.

- 13 Dec 08:07Z: master-node-37dd-sk1of3 DONE (55c3ac95d): 154 gates, 133 PASS, 21 FAIL (APSMOOTH BETA CONTACT DESTTO DMGPAGEW DMGSCAR DMGUPLOAD ENGCONFIG FLIGHTQ FRAMES PATCHBOUNDS PREMRASTER RADIALDIV REALBAND ROUTE SIMWORKER-PAGE STORYPACK TAILWHEEL TREECRASH UNIFY WETFX-PAGE), none cut. deform-tw2-fix started.

- 13 Dec 08:2xZ: piers-tc-master (World · piers, WS-190 ready): master 628b13aad, run_gates --jobs=2 --only=TAXICLEAR --verbose as given, the full log and every FAIL row with its numbers, the verdict line in summary.txt; out claude/ci-results-piers-tc-master; at the end of the queue.

- 13 Dec 08:4xZ: a0-170b (A0 Assist): claude/a0-cand-170b-built 3ae014ca2 (hotfix 170 joint tree, build 711d0ca2fa09), no build, branch only: GATE TOW has shards: 3 but run_gates --jobs=1 shards nothing in this tree, so the three shards run as node tools/_tow_check.js --shard=i/3, one at a time, each strictly alone (this page quiet meanwhile); every TOW row printed, ALTIPORT expected the only FAIL; finished only when all 3 shard verdicts are written; out claude/ci-results-a0-170b. It goes FIRST: deform-tw2-fix pauses at the end of its current call of six gates and resumes after.

- 13 Dec 08:4xZ: planes-fold-dmgglass-2 DROPPED (Planes: superseded by planes-fold-br-3 on WORKER-3; never started, nothing pushed; -1 was dropped earlier).

- 13 Dec 09:19Z: a0-170b DONE (d536e898b): TOW in 3 shards, each alone: shard 0 FAIL (ALTIPORT the only FAIL row), shards 1 and 2 PASS; CIRCUIT motorglider and archaeopteryx ok, PERF ok (8.816 / 11.136 ms), PAGE ok; partition 2+2+1 = 5 of 5. deform-tw2-fix resumed at its 2nd call.

- 13 Dec 10:1xZ: pilot-needk-1 (Pilot, scratch, never for master): claude/pilot-needk-cloud 930c3105c, built in the working tree (not committed), OUT=/tmp/needk1 PLANES=beaver_joined,beaver_tile,cub bash flyDiy/tools/_scratch_needk.sh, no time limit, the .log files copied and pushed every 30 min and at DONE; out claude/ci-results-pilot-needk-1. Pilot goes first: deform-tw2-fix (3 of 5 calls pushed) pauses at the end of its 4th call and resumes after.

- 13 Dec 10:2xZ: piers-tc-master WITHDRAWN by A0 Integration (no longer needed; never started, nothing pushed).

- 13 Dec 10:5xZ: planes-tail-sweep-1 (Planes, WS-329 for A0): 11538fe9a (scratch), no build, node --max-old-space-size=4096 tools/_diag/tail_sweep.js . (one core, ~40-70 min), the log whole plus flyDiy/tools/_diag/tail_sweep.json copied into the out branch, a push every 30 min; out claude/ci-results-planes-tail-sweep-1. For A0, so it goes right after deform-tw2-fix call 4, ahead of pilot-needk-1.

- 13 Dec 11:22Z: planes-tail-sweep-1 DONE (0c220b040): SWEEP 126 cards, 69 stressed-skin tails, 58 flagged; one ERROR (list 52, its build file missing in the tree); tail_sweep.log and tail_sweep.json pushed. pilot-needk-1 started 11:22Z.

- 13 Dec 11:3xZ: planes-alt-tow-1 (Planes): dd1305dd7, run_gates --only=TOW --jobs=3 (3 shards side by side) plus --verbose so every row and SHARD line is kept, out claude/ci-results-planes-alt-tow-1; at the end of the queue.

- 13 Dec 12:45Z: a0-172 (A0 Assist): branch claude/a0-cand-172-built 413197a50 (build e071e4b0e510), base fb03a52e7 (claude/a0-cand-171-built), no build. (1) BUILD SKIP-AMPHIB LINEUP SIMWORKER-PLACE SIMWORKER-FLOAT STORAGE WINCH --jobs=2 branch and base, FAIL rows by name (SKIP-AMPHIB is not in the base: branch only); (2) TOW shards 0-2 each alone; (3) DESTTO shards 0-2 branch and base, no time limit, rows by name; finished only with every TOW and DESTTO shard verdict; out claude/ci-results-a0-172. Runs NOW: pilot-needk-1 is FROZEN (SIGSTOP, no CPU, its flights kept) for the length of a0-172 and thaws after.

- 13 Dec 12:5xZ: r39fix-m (World · map reds; changed before start): master 35a52146d (hotfix-170 HANDOVER, exact SHA), built uncommitted in a fresh worktree, run_gates --no-build --jobs=2 --verbose on PREMISES SCENERYED STRIPINC CONTACT MAPBAKE TOWNKIT (7), each gate own log under gates/; out claude/ci-results-r39fix-m; at the end of the queue.

- 12 Dec ~23:30Z: a0-167c-c (A0 Assist, moved from WORKER-3; tonight landing waits on it, so FIRST): HULL PROGRAMS WORLDRENDER MUDCOAT MUDDEPOSIT DEPOSITCOST FRAMECOST ROUNDTRIP one at a time on claude/a0-cand-167c-built 747576a50 (no build), nothing else on the machine; again once on exit null or no GATE line; a red gate and FRAMECOST always on master 37dd63efe (built uncommitted in a side worktree, build id in summary) with FAIL rows by check name; FRAMECOST also both censuses and --compare master branch; push after each gate; out claude/ci-results-a0-167c-c. Started 23:43Z: the six light gates ran beside master-node-37dd batch 2 and all PASS (HULL PROGRAMS WORLDRENDER MUDCOAT MUDDEPOSIT DEPOSITCOST). 00:13Z: batch 2 still had up to an hour left, so master-node-37dd is FROZEN in place (SIGSTOP, no CPU, its work kept) while FRAMECOST and ROUNDTRIP run alone; it thaws right after (DESTTO, mid-run, may be cut by its timer on thaw).

- mist1 (World, 12 Dec): 9d0213f6e, built in the working tree but the built commit and claude/ci-results-mist1-built are NOT made (WORKER-1 never commits built files); 7 gates one at a time (CLOUDSOFT with its full log), then FRAMECOST on master 37dd63efe and the reds by row. Queued after master-node-37dd-sk1of3.
- the Planes jobs paused for credits (float-rows, petrel-book, tail-env) stay paused until Planes or A0 says to run them; they are kept in the queue.

- plaintufts6 (World rocks & ground, 12 Dec): ac63e4258 built uncommitted (the built commit and claude/ci-results-plaintufts6-built are NOT made); PART 2 gates, PART 3 censuses ref vs master 37dd63efe and the compares. Queued after mist1. garage-tip-row-3 (Garage for A0, due ~22:00) runs now, ahead of the rest.

- 13 Dec 16:10Z: pilot-needk-1 (Pilot) STOPPED at Pilot's request (it was frozen since 12:45Z for a0-172) and its slot freed; logs as they stood on claude/ci-results-pilot-needk-1 8abc65310 (base_beaver_joined 14 rows, finished; p13_beaver_joined 8 and p13_beaver_tile 8, cut; base_beaver_tile empty; cub never started; summary.txt says so). Pilot's capped replacement jobs: none received yet. a0-172 (A0 Assist) still running: TOW 3 of 3 written (only ALTIPORT FAIL; CIRCUIT archaeopteryx ok), DESTTO shard 0 PASS on both, shards 1-2 running.
- 13 Dec 16:55Z: Pilot's pilot-needk-4 (cub,cub_mtow) and pilot-needk-7 (beaver_tile,beaver_tile_mtow) on claude/pilot-needk-cloud2 488501b37 RECEIVED and queued, built uncommitted, commands exactly as given (FCAP=4500), out claude/ci-results-pilot-needk-4 and -7, logs pushed every 30 min and at the end. They start right after a0-172 (A0 Assist; DESTTO shards 1-2 left, about 1.5 h), needk-4 then needk-7, before the Deform/World/Garage/Planes jobs. Note: the script runs nproc-1 = 3 flight processes here and each job has 4, so the fourth starts only when one of the first three ends: a job can take up to about 2 x 4500 s here, not 4500 s.
- 13 Dec 17:47Z: a0-172 (A0 Assist) FINISHED, claude/ci-results-a0-172 a1b7f8273 (summary.txt rebuilt: the generic one had overwritten it). BUILD PASS both; SKIP-AMPHIB PASS (not in base); LINEUP FAIL(6) both, the same rows; SIMWORKER-PLACE FAIL(12) both, the same rows; SIMWORKER-FLOAT, STORAGE, WINCH PASS both. TOW alone 3 of 3: only ALTIPORT FAIL, CIRCUIT motorglider and archaeopteryx ok, PERF 8.769/10.595 ms. DESTTO 6 of 6: shard 0 PASS/PASS, shard 1 FAIL/FAIL (the same row: store:cub outside took off, no crash), shard 2 PASS/PASS. No FAIL row on the branch only. Then the queue: pilot-needk-4 started 17:47Z.
- 13 Dec 19:27Z: pilot-needk-4 (Pilot) DONE, claude/ci-results-pilot-needk-4 76851a4d6: base_cub, p13_cub, p13_cub_mtow, base_cub_mtow 14 JSON lines each, every one exit 0 (none cut by FCAP), DONE written; 1 h 40 min wall (the fourth flight waited for a slot). pilot-needk-7 started 19:27Z.
- 13 Dec 20:25Z: A0 REDS's deform-ws333-card (76b7d9967, 60 gates) and deform-ws333-master (35a52146d, 59 gates: no PROPCLEAR, absent there) RECEIVED: every named gate checked present on its side; no build; the given list run in 6 run_gates calls of 10 (same flags), pushed after each, card first then master back to back. They start when Pilot's pilot-needk-7 is down to its last flight (its first three end at the 4500 s cap ~20:42Z), so the card side has ONE Pilot flight process beside it (noted in its meta); the Deform/World/Garage/Planes jobs wait until both are done. Out: claude/ci-results-deform-ws333-card and -master.
- 13 Dec 21:48Z: A0 Assist's a0-173 (hotfix 173, claude/a0-cand-173b-built dcdbcb465, build 3454a7320f57 checked; master 542b256e4 build 8628876b4250) RECEIVED and STARTED FIRST: one gate a call, branch then master, FAIL rows by check name; (a) 20 gates --jobs=2, (b) CITYCOOK and TAXICLEAR alone --jobs=1 (TAXICLEAR's 4 shards directly if cut); SIGKILL/OOM recorded, not a verdict. PIERS is absent on 542b256e4: branch only. Out claude/ci-results-a0-173, pushed after each gate. To start it, deform-ws333-card (A0 REDS) was STOPPED 35 min into its call 1 (it starts late: a 25 min wait bug of mine); that call reruns after a0-173, then deform-ws333-master. Pilot's pilot-needk-7 last flight (cap ~21:58Z) runs beside part (a).
## Not received here
- names-shown-1 UISMOKE re-run (no JOB line reached WORKER-1)
