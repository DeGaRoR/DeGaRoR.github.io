# WORKER-4 status
2026-12-25T00:23:30Z
RUNNING: reds-fullb2-3b since 22:02Z (* A0 REDS, URGENT, A0's go)
QUEUE PLACES: 1 WORKER-4: reds-fullb2-3b (* A0 REDS, URGENT, A0's go: 13 lines on brutus-2 3d854a84c, ~2.5 h, alone) since 22:02Z / 2 WORKER-4 next: t2-joint-2 base side again (fd1af7502; aborted at 3/36 for the urgent REDS job; branch side done) / 3 helper 9: deform-sz2core F (9b2a3586f, core tier = 481 gates, 532 jobs, incl. page gates, est ~13.6 h; 10 of 532 at 21:52Z helper clock) / 4 helper 19: deform-sizedgates F side (A pins + full core on f47ab8bb0), since ~08:10Z / 5 helper 20: b3trio-1 RUNNING since 22:05Z (Pilot: A 2ae6f0be1, C 670f59780, B 3fc6b50ed, P side only) then slaunch-1 (Pilot: TOW,GLIDE,SAILPLANE, P 627c9b134 (was 98dc35570, 5327d6050, 6c250cbde) vs B ba48bc7c0) / 6 helper 26: b3-cook-1 (A0 Assist: cook fleet spots + jolene premises on brutus-3 c8461963d, patch only) RUNNING since 00:19Z / 7 helper 27 (start pending: the account is at its container limit; if it never starts, WORKER-4 runs M after its short jobs; Deform agreed it waits till morning): deform-sz2core M (4d0145d13 full core --jobs=2, built) / 8 WORKER-4 then: ws365-b-1 (* World: A 0685269677 vs B 88761dc5a, 7 gates --jobs=1 + HWCOV --selftest on A) / 9 WORKER-4 then: sceditopen-1 (* World: A e42dd6d2d (was 997a8d1db, 4d7479d49) vs B 88761dc5a, 6 gates --jobs=2, due 26 Dec) / 10 WORKER-4 then: sceditopen-b-1 (* World: A 1aa29c724 vs B e42dd6d2d, 4 gates --jobs=2)
PROGRESS (refreshed every 20 min while a job runs): pl-edit-d0 at 01:54Z: 
LIGHT: closed while a heavy job runs (no light jobs queued)

Machine: 4 CPUs, 15 GiB RAM, no swap, node v22.23.5. Full (unshallow) clone.

## Finished jobs
- gliders-tow0b, gliders-ul2 (* Game ~17:20Z, ed9c9c1c8) -> helpers 20 and 9 in parallel (WORKER-4 keeps skichain-1 z's last legs running)
- gliders-tow0b DONE (helper 20, 4985a82f6): ed9c9c1c8 GATE TOW: FAIL, only ALTIPORT red (landed OFF Glider Field 327 m in, -132 m left); WEAK ok (broke 1.2 kN at 31.6 s, 27.3 m up, then flies on); TAKEUP and PERF ok now
- skichain-1 DONE (WORKER-4, Pilot): x/y/z all 8 Ardent legs; SKISARDENT x FAIL (2), y FAIL (1), z FAIL (2): z same 2 packed rows as x. Legs: skis_packed land x ROLLOUT 16 breaks, y STOPPED run 138, z ROLLOUT 16 breaks; skis_packed to x LINEUP 33 breaks, y LINEUP 0, z STOP 18; the other 6 legs identical on all three
- labw-gates-2 (* A0 Assist ~17:20Z; list claude/a0-hp3-jobs @ 370a5647c): 18 gates, branch claude/ready/lab-workers-2 cbb9f096a vs base lab-workers-1 92415437b, built, --jobs=2; results under flyDiy/ci/labw-gates-2; WORKER-4 since 17:21Z
- gliders-ul2 DONE (helper 9, 6af5045ea): ed9c9c1c8 GATE ULTRALIGHT: PASS, 18 ok, 0 FAIL
- flr-b2 (* Pilot ~17:55Z, 'right after backgrade-1'): BASE 3456d75df (pinned; brutus-1 now 88761dc5a) vs F 77c44c164, 10 gates + APSMOOTH -> helper 20 now (free; backgrade-1 still on helper 23)
- rg2-fc-1 (A0 Integration for * Perf Lead ~18:35Z): 34d8b8f0e, A as is, B app.js:18771 'return 0' -> 'return 150' uncommitted; FRAMECOST,ROUNDTRIP --jobs=2 -> helper 9
- backgrade-1 DONE (helper 23, 07ddc9886): L1 fc78afa8c 2/5/0 vs L0 9dd3c0c0c 2/5/0 of 7; GATE lines identical, ok/FAIL rows byte-identical (checked); no 'backtrack' line in either log
- rg2-fc-1 DONE (helper 9, 73a4684d9): 34d8b8f0e A and B (ringgrant default 150, uncommitted) both FRAMECOST FAIL (9), ROUNDTRIP PASS; the 9 rows identical by name and value
- labw-gates-2 DONE (WORKER-4): branch cbb9f096a 15/3/0 vs base 92415437b 14/4/0 of 18; LINEUP (6), TAXICLEAR (3 shards), LAZY (1) red on both with identical rows; BENCHTIME FAIL only on base (cessna bench 6265 ms > 6000, wing loading 9601 ms > 8000: timing)
- 19:43Z helper 25's open question ('push the label and summary changes to reds-pre-1?') decided NO: reds-pre-1 is already complete on its branch (a8a4000b6, line 1 DONE, END 1, 1/5/14), the no-build DERIVED rerun is superseded (DERIVED ran built in reds-pre-1-built and fullbr-6) and A0 REDS dropped its chain. Helper 25 had no work and no unpushed work: archived
- t2-joint-2 (* Garage with * World ~19:45Z): branch claude/garage-t2-joint-2 187143573 vs base fd1af7502 (T1); 29 gates --jobs=2 (literal, no --no-build) + UISMOKE --jobs=1; WORKER-4 since 19:47Z
- deform-sz2core (* Deform ~19:55Z): full core tier --jobs=2 --verbose, F 9b2a3586f (deform-sizing-2) vs M 4d0145d13 (gliders-wip), built; F -> helper 9, M -> helper 23 in parallel, same branch; joint summary by WORKER-4. Named gates: BENCH/BENCHTORN/BENCHTIME/BENCHREPORT, STOL, REALBAND, SIZING, SIZECORE on F (SIZINGRULE not on F; SIZING/SIZECORE/SIZINGRULE not on M)
- 20:36Z deform-sz2core F claimed by helper 9 (4315a4115, 20:35Z), running; M not claimed by helper 23 (session disconnected, never took the 19:55Z brief): interrupted and re-sent at 20:37Z
- phys-stabtie-1 (* A0 Assist ~20:44Z; job file claude/a0-hp3-jobs @ b24f1e2df phys-stabtie-1.txt): 15 node gates, a0-physics-1 ba48bc7c0 vs master 88761dc5a, results under flyDiy/ci/phys-stabtie-1 -> new helper 26 (session_01RorUqGEHq5T4ysk8Bsgayc); idle helper 8 archived (no unpushed work) to free its slot
- 20:59Z helper 26 still PENDING (start refused for the session limit) and helper 23 idle, deform-sz2core M unclaimed: likely the same running-session limit blocking both wakes; retry later, fallback: run M / phys-stabtie-1 on WORKER-4 after t2-joint-2
- gliders-mw1 (* Game ~21:05Z): b66be60a2 MONOWHEEL,TAILWHEEL --jobs=2 (with run_gates' own build); queued on WORKER-4 after t2-joint-2
- flr-b2 PART 1 DONE (helper 20, 8710f4de6, checked): F 77c44c164 5/5/0 vs BASE 3456d75df 5/5/0; same verdicts; PILOTMATRIX F 'FAIL (3 regressed)' vs BASE 'FAIL (6 regressed)'; APSMOOTH part 2 running
- 21:21Z neither claimed (sz2core M; phys-stabtie-1); both asked again. Fallback after t2-joint-2: M, then phys-stabtie-1, then gliders-mw1 on WORKER-4. F partial pushed f848ea94e
- deform-sz2core F: the core tier with no --only is 481 gates / 532 jobs, INCLUDING page gates (Deform's note said node-only; the literal command wins, noted), est ~13.6 h per side; 2 OOM kills so far (node 9.6 GB, chrome renderer 5.4 GB) -> uncapped reruns at the end
- b3trio-1 (* Pilot ~21:30Z): P side only, A 2ae6f0be1 (7 gates), C 670f59780 (10), B 3fc6b50ed (7 + _ws109_check.js --selftest); queued on helper 20 after flr-b2
- ws365-b-1 (* World ~21:35Z): A world/ws365-b 068526967 vs B 88761dc5a, HWCOV,ROUNDTRIP,FLIGHTREC,SCENERYLIGHTS,BOOT,UISMOKE,COMMITHYGIENE --jobs=1 (ROUNDTRIP alone) + HWCOV --selftest on A; queued (no free helper)
- phys-stabtie-1 CLAIMED by helper 26 (534fb832d, 21:39Z, checked); dropped from WORKER-4's fallback
- t2-joint-2 branch gates done 21:45Z (exit 1): 22 PASS / 6 FAIL (HITBOX, LINEUP 6, MEDIA, PLANELISTS, TAXICLEAR 3 shards red) / RWYTREES shard 1 ETIMEDOUT 1800 s (others PASS) = NO VERDICT so far -> one uncapped rerun alone at the end (both sides if needed)
- heatfix-wd (* Engines heat ~22:00Z): WATERDAMP --jobs=1 alone, B 3f14612bb / M 30bc6dbc9 x4 alternating, both built; queued on WORKER-4 (timing job: machine must be otherwise idle)
- b3-cook-1 (* A0 Assist ~22:05Z; job file a0-hp3-jobs @ 01e630310 b3-cook-1.txt): build brutus-3 a3f58d5c2, fleet_spots --cook + premises_cook --island jolene, commit only the binary patch + logs under flyDiy/ci/b3-cook-1 -> queued on helper 26 after phys-stabtie-1
- 22:00Z helper 23 archived (idle, never took the M brief, no unpushed work); deform-sz2core M given to NEW helper 27 (session_01RorUqEGtntUGX4rek2gs1f), start refused for the limit, pending. regroup-1 (* Garage, 'on A0's order', ~22:00Z): 54 gates (all exist both sides; BETA/GARAGEIDS/PHONETAP/UISMOKE --jobs=1 own run), 03166b1fa vs 88761dc5a; queued on WORKER-4
- 22:03Z reds-fullb2-3b (* A0 REDS, URGENT with A0's go, ~2.5 h alone): t2-joint-2's base side ABORTED at 3/36 (branch side pushed 15e87b28b, pause noted at 745975693), reds-fullb2-3b started alone on WORKER-4 22:02Z (build exit 0, run_gates_long made); t2-joint-2 base reruns right after
- flr-b2 DONE (helper 20, b160af71a, checked): F 77c44c164 5/5/0 vs BASE 3456d75df 5/5/0; PILOTMATRIX F FAIL (3 regressed) vs BASE FAIL (6 regressed); APSMOOTH FAIL on both, same 4 rows (cub/jodel/c172/mosquito level), only jodel touch 1.06 vs 1.07 Vs differs; helper 20 -> b3trio-1
- 22:04Z A0 REDS (Deform agrees): 'pause deform-sz2core after its line, run reds-fullb2-3b first in your own container, one lane'. Already so: reds-fullb2-3b runs alone in WORKER-4's container since 22:02Z (RUNNING line pushed); deform-sz2core isn't on WORKER-4 (F on helper 9's own machine, M on helper 27, pending), so it shares nothing with it and was not paused
- b3trio-1 CLAIMED by helper 20 (1ae166ec0, 22:05Z, checked); no page gate in the lists, one --jobs=2 run per ref
- sceditopen-1 (* World ~22:07Z, due 26 Dec): A world/sceditopen 4d7479d49 vs B 88761dc5a, SCENERYED,STRIPINC,UISMOKE,BOOT,COMMITHYGIENE,WORLDRENDER --jobs=2; queued right after ws365-b-1 as asked
- 22:16Z regroup-1 WITHDRAWN by its owner * Garage (on A0's order: runs on the owner's box); never started, nothing pushed. t2-joint-2 kept
- 22:22Z b3-cook-1: A0 Assist asked for a line; pushed QUEUED.txt to claude/ci-results-b3-cook-1 (2505bf2a0); helper 26 told the branch is its own (add claim on top)
- gliders-tab1 (* Game ~22:15Z, moved from WORKER-5): fleet_scan --full on f0397c55d + base physics-1 ba48bc7c0 with the new fleet_scan.js, --diff --md; queued on WORKER-4 after gliders-mw1 (Game: run in WORKER-4's own container, helpers never start)
- 22:25Z sceditopen-1: World switched A to 997a8d1db (fixes a regression in 4d7479d); not started yet, so nothing to stop
- 22:40Z gliders-mw1 and gliders-tab1 DROPPED by their owner * Game (moved to WORKER-3); neither started, nothing pushed
- 22:42Z heatfix-wd CANCELLED by its owner * Engines heat (moved to another worker as heat5-wd); never started, nothing pushed
- 22:45Z sceditopen-1: A switched again to e42dd6d2d (re-pins SCENERYED row 41), not started; NEW sceditopen-b-1 (* World): A world/sceditopen-b 1aa29c724 vs B e42dd6d2d, SCENERYED,STRIPINC,UISMOKE,COMMITHYGIENE --jobs=2, queued after sceditopen-1
- 22:57Z b3-cook-1 RE-POINTED by A0 Assist to brutus-3 f205b49a8 (job file a0-hp3-jobs @ 27b1689f6); helper 26 told. phys-stabtie-1 on helper 26: branch side 6 of 21 jobs (running, connected)
- slaunch-1 (* Pilot ~23:10Z): TOW,GLIDE,SAILPLANE --jobs=2, P 6c250cbde (selflaunch-ph) vs B ba48bc7c0 (a0-physics-1), both built; queued on helper 20 after b3trio-1
- 23:10Z slaunch-1 AMENDED by * Pilot: P = 5327d6050 (selflaunch-ph tip, on B); helper 20 told
- 23:40Z slaunch-1 AMENDED again by * Pilot: P = 98dc35570; helper 20 told
- b3trio-1 REF A DONE (helper 20, b0f425db6, checked): 2ae6f0be1 3/4/0 of 7; FAIL ARCHETYPES (1 shard), TAKEOFF, PILOTMATRIX (6 regressed), UNIFY x4; C started 23:45Z
- 00:00Z b3-cook-1 RE-POINTED again to brutus-3 c8461963d; helper 26 told; QUEUED.txt updated with ETA ~00:30Z start (phys-stabtie-1 base at 5/21 at 23:29Z)
- phys-stabtie-1 DONE (helper 26, a44742d7b, checked): a0-physics-1 ba48bc7c0 12/3/0 vs master 88761dc5a 12/3/0 of 15; same GATE lines, FAIL rows identical (ARCHETYPES s2, CARDS, DESIGNCHECK = on master); only differing rows: PARTS 1785 vs 1784 rows (stTieK row), COMMITHYGIENE 1 vs 0 commits; no card/hash/flight row moves. Helper 26 -> b3-cook-1
- b3-cook-1 CLAIMED by helper 26 (155cbd014, 00:19Z, checked), cooking brutus-3 c8461963d (job file at a0-hp3-jobs 3caa0fb1b still names it)
- 00:23Z slaunch-1 AMENDED again by * Pilot: P = 627c9b134; not started yet; helper 20 told
