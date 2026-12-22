# WORKER-4 status
2026-12-22T15:34:28Z
RUNNING: agleg-1 since 14:16Z (master side: ARCHETYPES,DERIVED,JOINPARITY on 8dec759d6)
QUEUE PLACES: 1 cards-b3 (A0 Integration, for A0: DC-3 v3 + Skymaster merged with master 8dec759d6; 35d7e4823, build + 30 DMG gates; replaces cards-b2) / 2 cards-b3 (A0 Integration, for A0: DC-3 v3 + Skymaster merged with master 8dec759d6; 35d7e4823, build + 30 DMG gates; replaces cards-b2) / 3 cards-b3 (A0 Integration, for A0: DC-3 v3 + Skymaster merged with master 8dec759d6; 35d7e4823, build + 30 DMG gates; replaces cards-b2) / 4 cards-b3 (A0 Integration, for A0: DC-3 v3 + Skymaster merged with master 8dec759d6; 35d7e4823, build + 30 DMG gates; replaces cards-b2) / 5 cards-b3 (A0 Integration, for A0: DC-3 v3 + Skymaster merged with master 8dec759d6; 35d7e4823, build + 30 DMG gates; replaces cards-b2) / 6 cards-b3 (A0 Integration, for A0: DC-3 v3 + Skymaster merged with master 8dec759d6; 35d7e4823, build + 30 DMG gates; replaces cards-b2) / 7 planes-genfuel-3 (* Planes; 7d059d2eb, 14 gates) / 8 planes-reds-m (* Planes; master 6167a7873, 12 gates) / 9 planes-derived-3 (* Planes; 9d6fcd80b, 12 gates) / 10 planes-openorder-1 (* Planes; 9adc3de2f, 9 gates)
PROGRESS (refreshed every 20 min while a job runs): agleg-1 at 15:33Z: [run_gates] 8/23 jobs done · running DERIVED/4 535 s, DERIVED/5 462 s
LIGHT: closed while a heavy job runs (no light jobs queued)

Machine: 4 CPUs, 15 GiB RAM, no swap, node v22.23.5. Full (unshallow) clone.

## Finished jobs
- pilot-snap-1 DONE pilot-snap-1: PASS 24 / FAIL 3 / NO VERDICT 1 (1 of them ARCH: not a gate id, not run); red gates 3, their rows NOT word for word on th -> claude/ci-results-pilot-snap-1
- cut2-realband-1 DONE cut2-realband-1: PASS 1 / FAIL 0 / NO VERDICT 0 -> claude/ci-results-cut2-realband-1
- points36-3 DONE points36-3: branch PASS 7 / FAIL 3 / NO VERDICT 0 of 10; red on the branch: CONTACT,MICRO,FRAMECOST -> claude/ci-results-points36-3
- reds-tyre-hunt-1 DONE: 31 tries (3 PASS / 8 FAIL / 20 NO VERDICT, check crash), no single first bad commit: taxi turn 9 candidates (12-13 Oct), Cub roll-out 13 (G2640, 11-13 Oct) -> claude/ci-results-reds-tyre-hunt-1
- a0-cand5-3 a0-cand5-3 on 1f6d12a7f: PASS 8 / FAIL 0 / NO VERDICT 0 of 8 -> claude/ci-results-a0-cand5-3
- a0-cand6-1 DONE on 61b171d2d: PASS 5 / FAIL 2 / NO VERDICT 0 of 7; red: FRAMECOST,ROUNDTRIP; the two cessna onBeforeRender rows GONE; every red row word for word on cand3 -> claude/ci-results-a0-cand6-1
- a0-cand7-3 DONE on 28eb53644: PASS 5 / FAIL 1 / NO VERDICT 0 of 6; red: FRAMECOST; FRAMECOST 15 rows all same as cand6, 0 NOT on cand6 -> claude/ci-results-a0-cand7-3
- points36-on-1 DONE: branch 5854483da PASS 7 / FAIL 3 / NO VERDICT 0; parent 0214ef252 PASS 7 / FAIL 3 / NO VERDICT 0; red: CONTACT,MICRO,FRA; every red row on both sides word for word (0 only on either) -> claude/ci-results-points36-on-1
- planes-cabin-1-a planes-cabin-1-a on 3529231d6 (claude/planes-cabin-1): PASS 11 / FAIL 9 / NO VERDICT 0 of 20; red: JOINPARITY,DESIGNCHECK,REALBAND,STOL,TAKE -> claude/ci-results-planes-cabin-1-a (the -m comparison follows when -m has run)
- NOTE ~21:45Z (* A0 Assist's standing rule): every job now starts with git fetch origin master:refs/remotes/origin/master; its SHA goes to ci/<id>/origin_master.txt. Here origin/master was already 28eb53644 (21 Dec, = remote); only local master was old (c1d0e0def, 15 Dec), and COMMITHYGIENE uses that only if origin/master is missing. width-c7-1 has not run yet: it fetches first.
- ws450-1 DROPPED ~22:10Z at the owner's ask (moved to WORKER-1 as ws450-2); never started here
- engrows-2-ab (and engrows-2-bench) DROPPED ~22:15Z at * Engine Rows' ask via A0 Integration (moved to WORKER-5); never started here
- reds-wd-1 DROPPED ~22:40Z at * A0 Assist's ask (moved to WORKER-3); never started here
- planes-finkeel-a planes-finkeel-a on 72da83afc (claude/planes-finkeel-1): PASS 8 / FAIL 7 / NO VERDICT 0 of 15; red: REALBAND,TAKEOFF,STOL,DESIGNCHECK,JOINPA -> claude/ci-results-planes-finkeel-a
- width-c7-1 DROPPED ~22:50Z at * A0 Assist's ask (superseded by width-c7-2 on W5); never started here. NOTE: ws450-1 is NOT here: its owner (* Planes · fleet fixes) dropped it at ~22:10Z, moving it to WORKER-1 as ws450-2
- ws364-q-1 DONE ws364-q-1: branch 5357a73d7 PASS 8 / FAIL 2 / NO VERDICT 0; master 6167a7873 PASS 8 / FAIL 2 / NO VERDICT 0; red: ROUNDTRIP,FRAMECOST -> claude/ci-results-ws364-q-1
- pl-exp-g1 pl-exp-g1 on 6d7a61c15 (claude/perf-experience-1): PASS 7 / FAIL 1 / NO VERDICT 0 of 8; red: EXPERIENCE -> claude/ci-results-pl-exp-g1
- planes-finkeel-m planes-finkeel-m on 28eb53644 (master): PASS 6 / FAIL 6 / NO VERDICT 0 of 12; red: REALBAND,TAKEOFF,DESIGNCHECK,JOINPARITY,TAILWHEEL,ARCHETY -> claude/ci-results-planes-finkeel-m
- pl-exp-g2 pl-exp-g2 on f0aa3b092 (claude/perf-experience-1): PASS 7 / FAIL 0 / NO VERDICT 0 of 7 -> claude/ci-results-pl-exp-g2
- planes-finkeel-fly planes-finkeel-fly: 6 of 6 circuits run, 6 exit 0 (a_ = 72da83afc claude/planes-finkeel-1, m_ = 28eb53644 master; --world jolene). No GATE l -> claude/ci-results-planes-finkeel-fly
- pl-exp-g3 pl-exp-g3 on 2f2f8857d (claude/perf-experience-1): PASS 8 / FAIL 0 / NO VERDICT 0 of 8 -> claude/ci-results-pl-exp-g3
- a0-sound-1 SUPERSEDED ~02:45Z (A0's sound fork): not started; a0-sound-2 will take its place once its list and built commit are on the branches
- WITHDRAWN ~03:10Z (* A0 Assist for A0 Integration), none started here: a0-hp-4 -> WORKER-6; a0-sound-2, labmenu-phonetrip, dragsame-a, cc2-m -> WORKER-10 (full job texts, word for word: claude/ci-results-jobs-moved-to-w10, ci/jobs-moved-to-w10/jobs-moved-to-w10.md; this branch keeps one file, STATUS.md). Never received here: dragsame-b, labmenu2-tip, cc3-b; engrows-2-ab was dropped earlier (~22:15Z, to WORKER-5)
- NOT TAKEN ~03:20Z: a0-sound-2 (A0's sound fork via A0 Integration). It moved to WORKER-10 at 03:10Z (A0 Assist for A0 Integration). WORKER-4's rules also forbid its build commit and its push to claude/a0-sound-built (builds are never committed; pushes only to claude/ci-results-*). Its full text was added to claude/ci-results-jobs-moved-to-w10
- heads-1 DROPPED at * Livery's ask (moved to WORKER-9 at A0 Integration's word); never started here
- planes-cabin-1-a2 planes-cabin-1-a2 on 0c01992e5 (claude/planes-cabin-1, the newer tip): PASS 12 / FAIL 9 / NO VERDICT 0 of 21; red: JOINPARITY,DESIGNCHECK,RE -> claude/ci-results-planes-cabin-1-a2
- NOTE ~03:50Z: the container restarted ~03:49Z and stopped every driver. pl-exp-g4 was cut at 0/8 (no verdict) and runs again whole; the rest of the queue keeps its order (seq3). dragsame-a: A0 Integration's CANCEL arrived; it was already withdrawn here at 03:10Z (moved to WORKER-10) and never ran here
- pl-exp-g4 pl-exp-g4 on 2aabdcd61 (built here, not committed) (claude/perf-experience-1): PASS 8 / FAIL 0 / NO VERDICT 0 of 8 -> claude/ci-results-pl-exp-g4
- pl-aero3-g2 WITHDRAWN at * Perf Lead's ask (~04:30Z: ref 50391a233 superseded, runs elsewhere); never started here. pl-k13-b stays
- NOTE 05:05Z (to A0 Integration's 'you show idle'): NOT idle. planes-cabin-1-m has run since 03:57Z (9/45 parts at 05:04Z); the queue follows in order. Helpers in parallel: not done, WORKER-4's standing rule is never two heavy jobs at once
- NOTE ~05:25Z (A0 Integration): skis-b2 moved up, ahead of cards-b2 (after the a0- and pl- jobs, WORKER-4's rule). Helpers/sub-sessions NOT spawned: WORKER-4's rules allow one heavy job at a time on this machine, and starting new cloud sessions needs WORKER-4's user's own go-ahead, which a peer message cannot give; asked the user
- openfus-p2b DROPPED at * Garage's ask (~05:35Z: p2 came back from WORKER-3); never started here
- openfus1-gates CANCELLED at * Garage's ask (~06:00Z: runs on WORKER-3); never started here. openfus-p2b was already dropped (05:35Z)
- NOTE ~06:05Z (A0 Integration: 'you show idle'): NOT idle: planes-cabin-1-m runs (19/45 at 06:04Z; STATUS.md's pushes had stalled 05:29-06:05Z, now current). skis-b2 moves to 9cf992c46 as named; cards-b2 moved up with skis-b2 and agleg-1. Helpers: still not spawned, waiting for WORKER-4's user's word
- labback-1 REPLACED by labback-3 at * Pilot's ask (~08:05Z; 487066681, no build, 10 gates, same queue place); labback-1 never ran here
- newcards-4 DROPPED at * Livery's ask (~08:25Z: it went to a WORKER-9 helper); never started here
- planes-cabin-1-m planes-cabin-1-m on 6167a7873 (master; BOATLAB added at * Planes' ask): PASS 12 / FAIL 7 / NO VERDICT 0 of 19; red: JOINPARITY,DESIGNCHECK,R -> claude/ci-results-planes-cabin-1-m
- a0-rt-fix-2 DONE a0-rt-fix-2: A c4c17a7b0 (claude/a0-roundtrip) PASS 6 / FAIL 3 / NO VERDICT 1 of 10; B origin/master 8dec759d6 PASS 9 / FAIL 1 / NO VERDICT 0 of 10 -> claude/ci-results-a0-rt-fix-2
- a0-boathull-c2 DONE a0-boathull-c2 on 56c3c2720 (claude/a0-boathull): CARD side PASS 16 / FAIL 0 / NO VERDICT 0 of 16; MASTER-JOIN side (the same tree, master 28eb53644's tools/_cage_jo -> claude/ci-results-a0-boathull-c2
- pilotreds-5-all REPLACED by pilotreds-6-all at * Pilot's ask (~10:31Z; a31137fd6, one fix later); 5-all never started here
- pl-k13-b pl-k13-b on 0c5de9a36: K3 (default) PASS 1 / FAIL 4 / NO VERDICT 0; K1 (FLYDIY_AEROSTEP=1) PASS 3 / FAIL 2 / NO VERDICT 0 -> claude/ci-results-pl-k13-b
- reds-eng-bake-6 DROPPED at * A0 REDS' ask (~10:50Z: it moved to WORKER-9 as reds-eng-bake-6b); never started here
- skis-b2 skis-b2 on 9cf992c46 (claude/a0-skis): PASS 4 / FAIL 1 / NO VERDICT 0 of 5; red: SKISARDENT -> claude/ci-results-skis-b2
- MOVED to WORKER-4 helper sessions (~12:07Z, the user approved helpers); results still on claude/ci-results-<id>: pilotreds-6-all -> helper 1 (session_01RorUqHBzSwnokkpkwBeoXG); redsmap-1 then ws395-smoke -> helper 2 (session_01RorUqGXMFLor4H2EwhQSRL); labback-3 then nine63-c -> helper 3 (session_01RorUqFkqLBRbh7Mw34FfgS)
- pilotreds-6-all SPLIT at * Pilot's ask (A0's order, ~12:23Z) into 3 parts by expected time: part 1 -> helper 1 (session_01RorUqHBzSwnokkpkwBeoXG, its --all run stopped), part 2 -> helper 4 (session_01RorUqG3jL7BAkU4fr8cAJt), part 3 -> helper 5 (session_01RorUqEf2YrR59zCtQ7BFs6); results on claude/ci-results-pilotreds-6-all-1/-2/-3
- reds-full8d-4 (* A0 REDS, master 8dec759d6, 83 gates ~6.4 h) -> helper 6 (session_01RorUqEj4QDbAUJSvQupy16) at once, results on claude/ci-results-reds-full8d-4 (reds-eng-bake-6 was already dropped: W9 runs it)
- helpers at 12:53Z: all 6 running and pushing. pilotreds-6-all-1/-2/-3 RUNNING (0 gates done yet; the old --all branch marked STOPPED); redsmap-1 on its branch side (build + gates log pushed); labback-3 running (run.log pushed); reds-full8d-4 at line 5 of 19, 45 GATE lines so far, all PASS; ws395-smoke and nine63-c wait behind them
- ws519-bb (* Garage, 59d0ea895: build + 15 gates, then the 94675a5e9 cowl files swapped in + _bugbatch_check --only ws519) -> helper 7 (session_01RorUqJDcT3jQQjFfWmm2Ci) created ~13:18Z but its START WAS REFUSED for a session limit: it waits; WORKER-4 asks it to start again when another helper ends
- ws519-bb moved to helper 2 as its job 3, after ws395-smoke (~14:00Z: helper 7 never started for the session limit and was archived unrun). Helpers at 14:00Z: redsmap-1 pushed (branch 4 PASS / 4 FAIL, base the same four red); labback-3 pushed (5 FAIL / 5 PASS); nine63-c, pilotreds-6-all-1/-2/-3 and reds-full8d-4 running
- helper 2: redsmap-1 DONE (branch 4 PASS / 4 FAIL: CONTACT, TERRAINMATCH, PREMRASTER, PREMCOOK; base the same four; red rows 18 on both / 0 only branch / 6 only base); ws395-smoke DONE, NO VERDICT (rig exit 3: its own page_rig HARD CAP of 1500 s; TIMELINE FIRST CAPTURE not reached); ws519-bb started on helper 2 at 14:24Z
- ws519-bb DONE on helper 2 (claude/ci-results-ws519-bb): 59d0ea895 PASS 14 / FAIL 0 / NO VERDICT 1 (BUGBATCH: crash, TypeError: g.setAttribute is not a function at _cowl_gen.js:1098, after its 3 WS-519 rows all ok); master side (94675a5e9 cowl files): 2 of 3 WS-519 rows FAIL, then the same crash. Helper 2 archived (all 3 jobs pushed)
- * Deform's four jobs (~15:01Z) -> helper 8 (session_01RorUqEWY5c6ddDsHv5rfCe): deform-w4-settle (b718b8661) then deform-w4-wall (master 8dec759d6); helper 9 (session_01RorUqF8kRiy1idj5Jtqq91): deform-w4-nose (card + master side by side) then deform-w4-clusters (master). NOTE deform-w4-nose: the commit 38fdd3d5a named for the card side is NOT on the remote; claude/deform-noseleg-wip's only nose-leg commit and tip is 3519924c4 (on master 8dec759d6): it runs there, said on its summary
- ws519-bb2 (* Garage, 6f4bef69c: build + 15 gates + _bugbatch_check --only ws519,ws006) -> helper 10 (session_01RorUqEeRqRJmzK1mygyECN) at ~15:02Z
- a0-hp3-6 DROPPED at * A0 Assist's word (~15:05Z: WORKER-7 takes it); never started here
- cards-b2 REPLACED by cards-b3 at A0 Integration's word (~15:10Z; claude/a0-dc3-v3 35d7e4823, merged with master 8dec759d6); cards-b2 never ran
- ws519-bb2 DONE on helper 10 (claude/ci-results-ws519-bb2): 6f4bef69c PASS 15 / FAIL 0 / NO VERDICT 0; BUGBATCH now prints GATE BUGBATCH: PASS (no setAttribute crash); _bugbatch_check --only ws519,ws006 exit 0, every row ok. Helper 10 archived
- deform-w4-settle2 (* Deform follow-up, b718b8661, probe diagnostics on the cub piece #48 and the metal piece #12) -> helper 8 as its job 3 (~15:25Z)
- helper 8: deform-w4-settle DONE (GATE DMGSETTLE: FAIL, 2 rows: cub trunk-2.5 covering -26.5 cm; metal trunk-2.5 not still 0.080 m/s; the metal -45/-4 cm row was not red); deform-w4-wall DONE (GATE DMGWALL: FAIL, 2 rows: metal nosein 15.257 % past 1 mm); settle2 next on helper 8
