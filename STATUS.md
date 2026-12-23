# WORKER-7 STATUS

- state: ALIVE, running
- updated: 2026-12-23T03:08:49Z (UTC)
- nproc: 4 (gate jobs = 3)
- node: v22.24.0
- running job: a0-rt-reds-1 (A0 Assist, LANDING) HERE; next: nine64-c TOUR rerun (stopped at 00:54Z for a0-hp3b-bw3); helpers: a0-cut3-5 on 7c, a0-cut4-4 on 7e, gliders-p2 sent to 7b
- last progress: 03:08Z a0-rt-reds-1: 11/12 lines; 1/2 jobs done · running INSTANT 450 s
- queue: empty

## With helpers / alongside
- ninefl-t1: DROPPED 14:50Z (the requester withdrew it; WORKER-7c had not started it)
- a0-cut3-5 (A0 Assist, LANDING, cut 3, 1bcac9b09 built): L1-L9 run by WORKER-7d 16:32Z-17:13Z (then stopped by my DROP, sent before I saw it awake: my mistake); WORKER-7c had stopped at 16:37Z on the missing _linkframe_check.js; RESUME (rest of L9, L10-L15, base, DONE) sent to WORKER-7c 17:49Z; out claude/ci-results-a0-cut3-5
- a0-cut4-4 (A0 Assist, LANDING, cut 4, 4320f7a86 built; same list as a0-cut3-4): STARTED ~20:28Z on WORKER-7e (moved there 17:33Z; container refused until then) (cloud session_01RorUqGsUUAt4ahv7C4wt9Y, free after reds-full8d-6; WORKER-7b never woke, dropped there); out claude/ci-results-a0-cut4-4
- ws522-a (* Garage): CANCELLED 19:56Z by the requester (moved to WORKER-4 as ws522-ab); WORKER-7b told to drop it (it never got a container, so it never started)
- NOTE 19:09Z: helpers 7b, 7e, 7f cannot start - their containers are refused with "Too many tasks at once" (org_container_limit) since 17:33Z; a failed start does not retry by itself, so WORKER-7 re-pokes them every ~30 min (each poke: 'if the out branch exists and is not yours, do nothing'). Running now: a0-cut3-4 HERE, a0-cut3-5 on 7c, a0-cut4-5 on 7d. Waiting for a container: a0-cut4-4 (7e), ninefl-5 (7f) - WORKER-7 runs them HERE, landing first, after a0-cut3-4 if they still have not started.
- a0-rt-reds-1 (A0 Assist, LANDING, a97a80985 unbuilt, list 1ddd6a597): HERE, started 01:37Z; then the nine64-c TOUR rerun; out claude/ci-results-a0-rt-reds-1
- gliders-p2 (* Pilot, sides p 3bf7e4c27 / m 3c6b94661, built each, three glider_probe runs per side): sent to WORKER-7b 03:01Z; out claude/ci-results-gliders-p2

## Finished jobs
- hp-base-1 (A0 Assist, master 28eb5364, no build): 5 PASS (MEDIA, DMGFABRIC, LIGHT, DMGSKINGPU, POD), 10 FAIL (DESIGNSIM, DMGDAMP, DMGLOOK*, PREMRASTER, REALBAND, STORYPACK, DMGSETTLE, DMGWALL, ENGTORQUE, SCENERYED*), 0 NO VERDICT; * = only wall-clock rows red; started 2026-12-22T02:52:14Z, ended 2026-12-22T03:28:01Z; out claude/ci-results-hp-base-1
- reds-hp2-1 (A0 REDS, B master 28eb5364 / C 253f1002): STOPPED 04:31Z on the requester's word (superseded by aerostep-3); B: 2 PASS (AUDIO, SOFTGROUND), 8 NO VERDICT (stopped); C partial by helper WORKER-7c, stopped 04:35Z: AUDIO PASS, SOFTGROUND FAIL (17), 8 NO VERDICT (claude/ci-results-reds-hp2-1-c); out claude/ci-results-reds-hp2-1
- reds-hp3t-k1 (A0 REDS, d61cdc51, no build, K=1 forced): 4 PASS (DMGFABRIC, DMGSKINGPU, DMGWRECK, DMGDRIVE), 3 FAIL (POD, STOL, DMGPAGEW), 0 NO VERDICT; 2026-12-22T04:32:53Z - 2026-12-22T05:18:48Z; out claude/ci-results-reds-hp3t-k1 (k1.log, run.log, summary.txt, meta.txt)
- hp-base-2 (A0 Assist, landing; master 28eb5364, no build; run by helper WORKER-7b): 5 PASS (BEAMSIMD, STOL, DMGDRIVE, DMGPAGEW, DMGWRECK), 15 FAIL (RADIALDIV, TAXICLEAR, LINEUP, SLOPE, TREECRASH, SKISARDENT, CONTACT, TERRAINMATCH, ALTIPORT, DMGCLUSTERS, DMGSCAR, DESIGNCHECK, PREMCOOK, ENGCONFIG, LAZY), 0 NO VERDICT; 04:08Z - 06:37Z; out claude/ci-results-hp-base-2
- cockpitfix-bd (A0 Integration cockpit fork, landing; card 32b72611f vs base b9fafbf67): BRAKEDRAW card FAIL (7 rows) / base PASS; PARTS card FAIL (1 row: brkCtl brkLine) / base PASS; 08:25Z-08:31Z; out claude/ci-results-cockpitfix-bd
- planes-cabin1-retake (* Planes 1/3; 7fea8b8ab): exit 0, 8 rows re-taken (old core = recorded YES for all), stol_baseline.json.gz rewritten and copied; 2026-12-22T08:35:29Z - 2026-12-22T08:40:07Z; out claude/ci-results-planes-cabin1-retake
- dc3v3-pics (A0, a7ba2a271, built): PLANELISTS PASS, MEDIA FAIL (fiche_physics.js references media/fiches/list_56/physics.json, not on disk), PLANEFICHE PASS, BETA SKIPPED-BROWSER (it launched Chromium via plane_shot.js; stopped by the runner); out claude/ci-results-dc3v3-pics
- cockpitfix-pd (A0 cockpit fork, 32b72611f): debug copy of PARTS run; 4 DBG lines (brkCtl, brkLine x expert false/true: reach@brkHold1 false, shown false, whenVals false/true), PARTS FAIL as before; out claude/ci-results-cockpitfix-pd
- cockpitfix-c3 (A0 cockpit fork, 801909b7d, no build): BRAKEDRAW, PARTS, COCKPITCTL, COMMITHYGIENE all PASS (BATTERY PASS); new parking-brake row on 7 cards; out claude/ci-results-cockpitfix-c3
- planes-cabin-1-a3 (* Planes, 8ae3bf9a0; helper WORKER-7d): 10 PASS, 8 FAIL, 0 NO VERDICT, 1 SKIPPED-BROWSER (CARDS); out claude/ci-results-planes-cabin-1-a3; by-name table vs m3 added (only STOL differs: branch FAIL, 2 branch-only rows)
- planes-cabin-1-m3 (* Planes, master 8dec759d6; helper WORKER-7e): 11 PASS, 7 FAIL, 0 NO VERDICT, 1 SKIPPED-BROWSER (CARDS); out claude/ci-results-planes-cabin-1-m3
- openfus-touch-c2 (* Garage, landing card claude/garage-openfus-r1 94675a5e9, built): ENGUNITS PASS (1658 s), PARKED PASS on rerun (833 s; first try OOM-killed beside my INSTANTREL rerun); out claude/ci-results-openfus-touch-c2
- ninefl-3 (* Pilot, 7bc91b7f0 built; helper WORKER-7d): 3 PASS (SKISFLY, SNOWFLY, SKISEL), 2 FAIL (WS109 shard 1: c172 student rejected-takeoff, jodel w4 capsized; PILOT shard 2: the flare flies landing flap 0.26 of 1.00); out claude/ci-results-ninefl-3
- planes-cabin-1-b1 (* Planes, 42b87e25f built; helper WORKER-7d): 5 PASS (STOL, GEN 4/4, JOIN, SPECFIX, BOATLAB), 0 FAIL; built-file copy DECLINED, build id + sha256 in its summary; out claude/ci-results-planes-cabin-1-b1
- ninefl-m1 (* Pilot, master 8dec759d6 no build; helper WORKER-7b): PILOT PASS (3/3), WS109 PASS (4/4); ultralight trace exit 0 (completed 347.3 s, 0 go-arounds); out claude/ci-results-ninefl-m1
- ws109tr-m (* Pilot, master 8dec759d6 no build): final_probe exit 0 - c172:HOME:student completed 374 s, 0 GA; jodel:w4:expert completed 554 s, 0 GA (the branch side: rejected-takeoff and capsized); CSVs + probe.json + stdout pushed; out claude/ci-results-ws109tr-m
- ws109tr-b (* Pilot, 086f9be7e built): final_probe exit 0 - c172:HOME:student rejected-takeoff (153 s), jodel:w4:expert capsized (590 s); CSVs + probe.json + stdout pushed; out claude/ci-results-ws109tr-b
- a0-hp3-2 (A0 Assist, LANDING, 579fb232f built; helper WORKER-7f): DONE 104 PASS / 14 FAIL / 0 NO VERDICT / 5 SKIPPED-BROWSER / 0 SKIPPED-TIMING, with the base 8dec759d6 comparison; out claude/ci-results-a0-hp3-2
- openfus-touch-m (A0 via * Garage, master 8dec759d6 built): DONE after reruns: 44 PASS, 5 FAIL (ARCHETYPES, ENGCONFIG, JOINPARITY, INSTANT, DMGGEAR), 0 NO VERDICT, 1 SKIPPED-BROWSER (PRECISE) of 50; main run had 4 NO VERDICT (2 CUT, 2 OOM), all rerun alone; out claude/ci-results-openfus-touch-m
- reds-full8d-6 (A0 REDS, master 8dec759d6 full count; helper WORKER-7e): done 16:00Z - 79 PASS, 9 FAIL, 0 NO VERDICT, 3 SKIPPED-BROWSER, 0 SKIPPED-TIMING; out claude/ci-results-reds-full8d-6
- a0-hp3b-1 (A0 Assist, LANDING, 983b725fa; helper WORKER-7f): DONE 16:15Z - 10 PASS / 2 FAIL / 0 NO VERDICT / 0 SKIPPED; out claude/ci-results-a0-hp3b-1
- a0-cut3-4 (A0 Assist, LANDING, cut 3 1bcac9b09; HERE, 16:04Z-23:5xZ + base): DONE 106 PASS / 11 FAIL / 0 NO VERDICT / 5 SKIPPED-BROWSER / 1 SKIPPED-TIMING; 10 reds identical on the base 8dec759d6 (a0-hp3-4 B*.log), WINCH red only on a wall-clock PERF row (base PASS, run here); out claude/ci-results-a0-cut3-4
- a0-bisect-twin (A0 Assist, PRIORITY; HERE 23:57Z-00:13Z): DONE - twinBush PASS from 8dec759d6 through 7a4bed598, FIRST FAIL at 90a50484c (+ engrows-1), red to fc45f5987; FREIGHT PASS on 13096de6a and 612192425; out claude/ci-results-a0-bisect-twin
- a0-reds-1 (A0 Assist, LANDING, 7dae9881e; WORKER-7f 23:09Z-23:33Z): DONE 4 PASS / 0 FAIL (BUILT, COMMITHYGIENE, ENGCONFIG, INSTANT); out claude/ci-results-a0-reds-1
- a0-cut4-8 (A0 Assist, LANDING, 65ce3a232; WORKER-7b 21:47Z-22:51Z): DONE 6 PASS / 1 FAIL (FRAMECOST 15 rows, identical on 8dec759d6); out claude/ci-results-a0-cut4-8
- a0-cut4-5 (A0 Assist, LANDING, 4320f7a86; WORKER-7d): DONE 48 PASS / 2 FAIL / 3 NO VERDICT (no GATE line by the list's design: _mist_default_check exit 1, _linkframe_check MODULE_NOT_FOUND); red DERIVED Spitfire (WIP) only, same on the base 8dec759d6; out claude/ci-results-a0-cut4-5
- a0-hp3b-bw3 (A0 Assist, PRIORITY, 7187fb26c; HERE 00:54Z-01:37Z): DONE 6 PASS / 1 FAIL (BOOTLIFT 'hard timeout', master's word for word) + HWCOV selftest PASS; out claude/ci-results-a0-hp3b-bw3
- ninefl-5 (* Pilot, e7f7f0e1b built; WORKER-7f, done by 01:18Z): DONE probe exit 0 (c172:HOME:student completed 209 s, jodel:w4:expert completed 313 s, 0 GA); gates 1 PASS (PILOT) / 5 FAIL (WS109, NINESTRIPS, STOL, ALTIPORT, TAKEOFF) / 0 NO VERDICT; out claude/ci-results-ninefl-5
- gliders-p1 (* Pilot, sides p dbaec3276 / m 007ca32a1; WORKER-7b, done by 02:26Z): DONE 12 runs, all exit 0 (6 per side, each txt whole); per side: archae self w23/HOME crashed in CROSSWIND, archae cartow crashed in ROLL, ls4 winch/cartow and archae winch completed; out claude/ci-results-gliders-p1

## Declined
- cockpitfix-c1 (A0 Integration's cockpit fork): DROPPED before any gate ran, on the sender's word (06:57Z): moved to WORKER-10. Nothing pushed.
- reds-hp3r-2a (A0 REDS): DROPPED mid-run at 09:48Z on the requester's word (covered by a0-hp3-2); no verdicts
- planes-cabin-1-b1 (* Planes), PART DECLINED 12:20Z: copying the five built files (index.html, dev.html, sw.js, version.json, tools/flight_core.js) into the results branch - the runner never commits or pushes built files. The build and the five gates run as asked; summary gives the build id and each built file's sha256 instead.
- a0-hp3-6 and a0-hp3-7 (A0 Assist, 15:04Z; lists on claude/a0-hp3-jobs 04141125d, ref 579fb232f): DECLINED at once, as the lists ask of "a worker that refuses wall-clock limits". WORKER-7's standing rules (the user's) are NODE ONLY: no timing gates (any wall-clock limit) - and its helpers run under the same rules, so no helper takes them either. The lists also need "one lane: nothing beside it", which this shared container (and its helpers) cannot give. Please send them to a runner on the box. a0-hp3b-1 stays queued on WORKER-7f after a0-hp3-2.
- a0-cut3-6 and a0-cut3-7 (A0 Assist, 15:39Z; lists on claude/a0-cut3-jobs ee11a9443, the timing gates): DECLINED, as their own first line asks of a worker that refuses wall-clock limits. Same reason as a0-hp3-6/7: WORKER-7 and its helpers are NODE ONLY by the user's standing rules (no timing gates), and a shared cloud container is no measuring machine. Not spawning helpers for them either (helpers run under the same rules; and all 5 helper sessions I may have are in use or reused). Please send 6 and 7 (and hp3-6/7) to a runner on the box.
- spawning NEW helpers for a0-cut3: not possible - the user allowed up to 5 more sessions and all 5 exist; a0-cut3-4 and -5 went to two idle ones (7b, 7d) instead.
- a0-cut4-6 and a0-cut4-7 (A0 Assist, 17:08Z; lists on claude/a0-cut4-jobs fdbcb44fe, the timing gates): DECLINED, as their own first line asks of a worker that refuses wall-clock limits - same reason as a0-hp3-6/7 and a0-cut3-6/7 (NODE ONLY by the user's standing rules, for WORKER-7 and its helpers; and no new helper sessions: all 5 allowed exist). Please send them to a runner on the box.
