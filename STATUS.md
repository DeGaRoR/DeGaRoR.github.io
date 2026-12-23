# WORKER-10 STATUS (cloud gate runner)

- State: ALIVE. Updated: 2026-12-23T04:38:32Z
- nproc: 4, node v22.24.0, 15 GiB RAM, load 4.32 2.48 2.02

## Running now (here)
- RESTART 03:02Z: the container restarted again (uptime 0) while I was inside a turn, polling. pl-rufus-2 had already finished (its logs were complete); summary written by hand. Lanes restarted 03:06Z: LD (pl-labdrag-g2) is running now, then PL2.
- RECLAIM 01:24Z (MY MISTAKE): I ended my turn at ~01:14Z with lanes running, and the container was reclaimed ~10 min later (uptime 0, every process gone, files kept). Lost: deform-settle-a's master side at 4/14 (the card side was complete and is saved). Restarted 01:27Z: laneT3m (the master side only, a re-run in the same worktree), then laneLD (pl-labdrag-g2), then lanePL2. From now on I stay in the turn and poll while anything runs.
- ws515-g2 (* Pilot, 01:30Z: g1 without NINESTRIPS, which exists only on the nine-strips branch) forwarded to the same helper in g1's place; out claude/ci-results-ws515-g2.
- deform-archmodes (Deform, 03:20Z) queued on helper session_01RorUqJJabyvFBURAMmjCsd after its reds-ws189-5b-1 re-run; out claude/ci-results-deform-archmodes.
- deform-underbuilt (Deform) queued on helper session_01RorUqJ2pa4ZE6sZbqs1P7u, after ws515-g1; out claude/ci-results-deform-underbuilt.
- QUEUE ORDER NOW (03:06Z): lane LD pl-labdrag-g2 (resumable steps. Part 1, the probes, done 04:37Z and pushed: LABMOUSE PASS + selftest PASS on the card; INSTANT FAIL with the same 4 rows on card and master in all 3 modes, so a master red. Part 2, the gates, running since 04:37Z) (* Perf Lead, RELEASE item Wed 12:00, so ahead of non-release work) -> lane PL2 openorder-2, genfuel-4 -> the join gates (monomain/tipfloat) . ws515-g1 (* Pilot) HANDED at 01:25Z to helper session_01RorUqJ2pa4ZE6sZbqs1P7u (its own container), out claude/ci-results-ws515-g1.
- pl-labdrag-g2 SCOPE, my call: the job says the node gates of the whole battery on 584b96ced and on master. The node part of the battery is 451 gates, and run_gates' own walls for 276 of them sum to 26 h serial. Two sides at jobs=2 cannot finish by 12:00. The diff is _cage_ui.js (the drag budget) + the new LABMOUSE gate, so I run the 38 node gates whose own file drives the editor drag/CAGE_UI (AUDIO,BOOMBOX,UISMOKE,CTXRESTORE,PHONEFX,PHONETRIP,PHONELAND,LABMOUSE,BATTPLACE,BACKGUARD,FRAMECOST,ROUNDTRIP,ROLLANIM,CARDDRAG,BUILD,SKINMAT,TAILSKIN,LIVERY,WEATHER,CABINLAMP,EDBUGS,INSTANT,INSTANTREL,DERIVED,NACLAG,WINGROWS,OPENORDER,CREWLOAD,FLOATKIT,SAVE,ENGUNITS,PARKED,STORAGE,STORY,TANKMOUNT,GPSFACE,HANDLE,FIT; about 3.6 h serial), on both sides. First the probes: labmouse, labmouse --selftest, instant lite/held/plain, each on both refs. SKIPPED-BROWSER in that set: PHONETAP, FLOATDUP, GARAGEBUGS, PRECISE, GARAGETAPS, SHEETWORKER. Say if the full battery is wanted after the release.
- reds-ws189-5m-1 (419e47b2d [build], 12 gates + V0 sweep) then reds-ws189-5b-1 (7187fb26c, 12 gates, + a 5m vs 5b table): HANDED at 00:18Z to my existing idle helper (deform-ws189-2 MASTER side helper; no new spawn), one after the other -> claude/ci-results-reds-ws189-5m-1, claude/ci-results-reds-ws189-5b-1
- lane T3: deform-settle-a (card b718b8661 vs master 8dec759d6) running since 23:50Z, alone; then PL2 (openorder-2, genfuel-4); then the join gates.
- ws534-cabin: the helper STOPPED it cleanly (the draft aborted: island_jolene.json does not round-trip; nothing pushed but claude/ci-results-ws534-cabin). ws534-cabin-b (ref 66cecc206) HANDED to the same helper at 23:41Z -> claude/ci-results-ws534-cabin-b; ws534-cabin-c (ref c5892079d, CORE_MATH fix) HANDED to it at 23:46Z -> claude/ci-results-ws534-cabin-c.
- (earlier) ws534-cabin (* Garage, ref 54c8672ed as updated): HANDED to my existing idle helper session (a0-sound-2 helper, no new spawn: all 5 are used) at 23:33Z, as A0 asked through * Garage; it pushes claude/garage-car-5-cooked and claude/ci-results-ws534-cabin.
- deform-monomain and deform-tipfloat (Deform): their probes are DONE and pushed (part 1 of each); their gates (CLIP, DMGWALL, DMGSKIN, CAGEFIT, JOIN, JOINPARITY, SNAPSHOTS: one master run serves both, same SHA 8dec759d6) wait in the queue below.
    SKIPPED-BROWSER both sides: BETA (boots the real garage through plane_shot.js = headless Chromium).

## OOM 23:32-23:34Z (MY MISTAKE, the second tonight)
- The kernel killed two OPENORDER shards of openorder-2 (~5 GB each) while my HITBOX re-run (5.5 GB) shared the box with lane PL: the lane's 8 GB check passed between shards. I STOPPED openorder-2 at 23:35Z (run 1 void, claude/ci-results-openorder-2 run1_stopped/) to save the HITBOX re-run, and re-queued openorder-2 then genfuel-4 from scratch.
- FROM NOW ON ONE HEAVY LANE AT A TIME, in this order: HB (HITBOX re-run) -> DV (bt1-five master 2 planes) -> T3 (deform-settle-a) -> PL2 (openorder-2, genfuel-4) -> the join gates (deform-monomain, deform-tipfloat, one master run). Only light node probes run beside them.

## OOM 22:44-22:46Z (MY MISTAKE)
- CONFIRMED VICTIM: reds-ws189-4m-1 HITBOX (killed 22:46:54Z, NO VERDICT). Re-run alone on its ref -> claude/ci-results-reds-ws189-4m-1-hitbox, in lane HB right after deform-bt1-five; lane T3 (settle-a) follows it.
- The kernel killed 2 node processes (4.5 and 5.5 GB) at 22:44:48Z and 22:46:54Z while deform-bt1-five master side ran DERIVED and 4m-1 ran TAXICLEAR; my deform-monomain card scan (loadBuild on every card, stopped) ran at the same time. The victims were most likely DERIVED/12 children on the master side of deform-bt1-five: its DERIVED rows will be read with that in mind (a killed child = NO VERDICT, not FAIL). My probes now run with a 1.5 GB cap and no cage join.

## MY MISTAKE 17:52Z: a stray branch claude/ci-results-deform-x
- A typo in a push command also pushed reds-ws189-d-a's result commit (d9ffe5292) to a NEW branch, claude/ci-results-deform-x. It is NOT a Deform job: it is the same commit as claude/ci-results-reds-ws189-d-a, nothing else. The git proxy refuses deletes here (HTTP 403), so it stays; anyone may ignore it or delete it.

## Dropped (as the requesters asked)
- reds-ws189-k2p2 STOPPED 20:22Z (running) and reds-ws189-k2p1n VOIDED (it had finished 20:18Z): the requester's ref 4132be18b had a probe bug; both branches say so at the top.
- deform-ws189-3 (CARD edcf26ae4 vs master; and its built-files branch, which I would have declined anyway): dropped before it started (Deform: OBSTACLE moved to REDS). Nothing pushed.
- deform-benchtorn-gates-card (7116863e5): stopped 09:57Z at 0/15, superseded -> its branch says so. deform-benchtorn-gates-card2 (d551ddf01): dropped before it started (Deform 10:1xZ: superseded; the card battery comes later as a new job); no branch.
- ninefl-1 (23073a516): replaced by ninefl-2 (* Pilot: its ref is out of date). Its branch holds only the stopped run 1.

## MY MISTAKE 21:12Z: CARDS ran its browser part
- I took CARDS for a node gate (a CSS scan); its part D spawns headless Chrome itself (/usr/bin/google-chrome = /opt/pw-browsers/chromium). It ran whole on cards-br and cards-brm, against my node-only rule. Both branches say so, carry the verdict as run, and add the gate's own --no-browser reading. My Chrome watcher (which had the wrong path pattern) now also matches /opt/pw-browsers/chromium and google-chrome.

## OOM 18:30Z
- deform-bt1-five run 1 (both sides at once: four DERIVED children of ~3.2 GB) ran the box out of memory; the kernel killed 2 of the card side's DERIVED children. Only that job was hit; it re-runs with its sides in sequence.

## Runner note 10:35Z: ORPHANS of cut gates
- When run_gates cuts a gate at 1800 s it kills the gate but not that gate's --part children; they keep running with parent pid 1 and eat CPU (load ~15 on 4 cores).
- Found: openfus DMGGEAR children (floats xw/circ, 24 min old) and benchtorn-gates-base DMGDRIVE children (petrel strike, floats mount). I stopped those 4 processes; they belonged to gates already cut (NO VERDICT for those gates, whatever happens after).
- Lane F and lane J are now ONE serial lane (S), so fewer gates run at once.

## Summarizer fix 12:55Z
- bin/summarize.js cut every gate section at the FIRST '──── summary ────' block, so a gate run in a SECOND run_gates call in the same log read 'missing GATE line'. Hit: openfus INSTANT (its GATE line said FAIL); corrected on its branch. No other pushed summary carried that miss (checked). Fixed: a section now ends at the next summary after it.

## RUNNER BUG found 08:58Z (WORKER-10's own): the gate list leaked into the gates' environment as ONLY=<list>
- My custom-command template passed ONLY=<gate list> as an environment variable (for my summarizer). _unify_check.js and _glide_check.js read process.env.ONLY as a ROW filter, so UNIFY ran only its TABLE rows.
- Hit: labend-6 and labend-2 (UNIFY: 4 shards TABLE only each). Both re-runs DONE: with the flight rows UNIFY FAILS on both (4/4 shards, the SAME 5 rows word for word: STRIP x4, TAIL x1, all HOME>tw_ski). Master not run here. No other job of mine ran UNIFY or GLIDE with that variable (all my out branches checked). No other gate reads ONLY.
- Fixed: the variable is now SUMONLY in the template and in every job still queued.

## INCIDENT ~07:25Z: disk full (98%, the session's disk allowance spent by finished worktrees)
- Lost to it: deform-buildtime-a (its worktree was never made, so the probe ran in the wrong folder; output lost), a0-boathull-keel2 and deform-buildtime-b (worktree add failed), skis-tr2 ("cd: flyDiy: No such file").
- Fixed: the finished worktrees are removed (34 GB free now); each job's worktree is now removed as soon as its results are pushed. All four are re-run (skis-tr2 as A0's skis-tr2b).

## Lanes (each job holds while an INSTANT runs)
- QUEUED after PL2, in order: the join gates for deform-monomain (card 930d13e9b) and deform-tipfloat (card c6e91e1d6) + one master run; then deform-tailfit (Deform, node probe: claude/deform-tailgust-wip c4a525f10 vs master: the Archaeopteryx tail fittings 535/536/581/582 case by case, the LS4 and sailPlane tail joints, destroy g, unconv; light, runs in the idle room after deform-hookcase); then ws515-g1 (* Pilot, b00e34dc3 [build]: _ws109_check --selftest + 10 gates WS109,PILOT,TOUR,ALTIPORT,NINESTRIPS,ONEWAYLAND,STOL,PILOTMATRIX,TAKEOFF,LINEUP).
- PL (* Planes · fleet fixes), after 4m-1, each step waiting for 8 GB free and no CABINFAR running: openorder-2 (25ba1db27) then genfuel-4 (d2924de53). Each: branch built here + its --only list; master 8dec759d6 (committed build) the same list; FAIL rows word for word, branch vs master. genfuel-4 adds the load-door fuel table (litres, tanks and place, fuel kg, take-off kg, CG % MAC) for pc6_skis and every plane-list card whose fuel moves, Beaver row 102 always shown. GENFUEL has no row on master (branch only).
    DECLINED in both: step 1, the commit of the built files and its push to claude/planes-openorder-2 / claude/planes-genfuel-4 (this worker never commits or pushes built files; no new SHA or build id from here - the build id of the uncommitted build is in the log).
- HB (after bt1-five, waits for 8 GB free): reds-ws189-4m-1-hitbox, then it starts T3.
- T3 (after HB): deform-settle-a, from scratch (run 1 STOPPED 18:45Z at 4/14 on its card side so the landing job gets the memory: CABINFAR children ~5.3 GB each): (Deform) CARD b718b8661 vs MASTER 8dec759d6 [build each], 12 gates --jobs=2 + _dmg_settle_check --out settle_<side>.json -> claude/ci-results-deform-settle-a
    settle-a SKIPPED-BROWSER both sides: DMGGLASS, DMGDETERMINISM (each launches Chromium via playwright when installed, and it is installed here). DMGLOOK runs, its wall-clock rows flagged.


## Not run (already landed elsewhere)
- dc3v3-pics (A0): WORKER-7 pushed complete results on the SAME SHA a7ba2a271 at 08:48Z (claude/ci-results-dc3v3-pics: PLANELISTS PASS, MEDIA FAIL, PLANEFICHE PASS, BETA SKIPPED-BROWSER). "Whichever lands first": not re-run here, no -pics2. Say so if a second run is wanted (BETA would be SKIPPED-BROWSER here too).

## Helper cloud sessions (spawned by WORKER-10: 5 of the 5 allowed; no more will be spawned)
- all 5 are done: roster-base P1 and P2 (merged into claude/ci-results-roster-base), CARD, labend-base, cert-c. Every new 'helper' job is run here by WORKER-10 itself.

## Still waiting for their text
- labmenu2-tip, dragsame-a/b, cc2-m/cc3-b, engrows-2-ab: jobs-moved-to-w10.md is still NOT on claude/ci-results-worker4-status nor worker5-status (checked 06:50Z). a0-sound-2 came by message and is done.

## Finished jobs
- pl-rufus-2 (* Perf Lead, release) -> claude/ci-results-pl-rufus-2, 03:05Z. 122ef0d6f vs its parent 5a71de4a3: IDENTICAL, 8 PASS / 1 FAIL (ENGCONFIG, the same 8 rows word for word on both sides; first: "quad level: never wings-level on the downwind"). BENCHTIME SKIPPED-TIMING. The Rufus re-stamp changes no gate in this set.
- deform-settle-a (Deform) -> claude/ci-results-deform-settle-a, 02:38Z. Card b718b8661 vs master 8dec759d6, 12 gates + the settle probe. Verdicts are IDENTICAL on both sides: 9 PASS / 5 FAIL (TREECRASH/1, TREECRASH/2, DMGSETTLE, DMGWALL, DMGLOOK). The card CLEARS master's DMGSETTLE "metal trunk-0 covering ON the ground (-45.0, -4.0 cm)" and adds no non-timing red. DMGLOOK's one-side rows are wall-clock rows (flagged). Settle probe: card 2 of 51 failed, master 3 of 51. DMGGLASS, DMGDETERMINISM SKIPPED-BROWSER. The master side was re-run after the 01:24Z reclaim.
- deform-tailfit (Deform; run by helper session_01RorUqJ2pa4ZE6sZbqs1P7u, 01:12-01:24Z) -> claude/ci-results-deform-tailfit. DONE deform-tailfit: archaeopteryx 535/536/581/582 cap 1.26 -> 1.26 kN, set by no case. The members are HTL-S6TL, HTL-S6BL, HTR-S6TR and HTR-S6BR: tail fittings, joint rule 1.5 F_t m uFit. The envelope drops from 12.4-13.2 kN (rudRA, master) to 1.9-2.0 kN (flown; c elevUpD, card), so the stamp drops from 19.5-20.7 to 3.0-3.2 kN. Both are above the physics ceiling, so certStamp clips them to fu 1.26 / fc0 1.31 kN. The sim's FY/FC equal the material's own with or without the cert (KAP 0.5). Destroy, card vs master: Archaeopteryx 5.70 vs 6.21 g (first kink 3.42 vs 6.02 g, beam 118 WF-WR); LS4 3.37 vs 3.32; sailPlane 6.01 vs 6.02. Unconverged: none in all 6 certificates. The master LS4 tail joints have runaway envelopes (up to 3638 kN, elevUpDuL); the card reads 2-16 kN.
- ws534-cabin-b (helper, 66cecc206): STOPPED at the draft: cabin_lot.js threw "ReferenceError: CORE_MATH is not defined" at 27_premises.js:2837 (rectPoly). 0 gates; nothing cooked; claude/garage-car-5-cooked NOT pushed. -> claude/ci-results-ws534-cabin-b
- ws534-cabin-c (helper, c5892079d): STOPPED at the draft, on the script's own check: "ABORT: the lot is not clear". The planned lot (centre 2190.39, -16691.21, 18x12 m) lies inside a34, an unnamed gravel flatten pad that also holds s42 (the trapper cabin) and s43 (the pilot hut, 5.9 m away). GARAGE MUST DECIDE WHERE THE LOT GOES. 0 gates; claude/garage-car-5-cooked NOT pushed. -> claude/ci-results-ws534-cabin-c
- deform-hookcase (Deform), probes 00:40-01:08Z -> claude/ci-results-deform-hookcase: cert v7 -> v8, limit 3.8 g both, unconv none; 11 members now set by hook cases (beam 46 c 0.61k -> 0.78k, winch75). The car tow is IDENTICAL on both sides: beam 46 kinks at 49.4 s, because that sim path attaches no certificate (fc0 349 N from the material). genFicheDestroy 6.07 g (card) vs 6.08 g (base). Hook-area peak shares NOT MEASURED (see summary). (A direct reply to Deform was refused by the session service: cloud -> PC messages are not allowed for this session; the branch is the reply.)
- ws515-cd (* Pilot): MF b39d49def flapless GAVE UP (2 go-arounds, no landing); BF 0917a884c flapless completed, landed (V 19.3, VoverVs 1.28, run 75 m); B 0917a884c completed, landed (sink 0.46, run 32 m) -> claude/ci-results-ws515-cd
- ws515-ab (* Pilot): M c87407f6f completed, 0 go-arounds, landed (sink 0.46, run 32 m); B e511b7e56 CAPSIZED, 1 go-around, no landing; B2 ffd5b071f byte-identical to B (txt and csv) -> claude/ci-results-ws515-ab
- deform-bt1-five (Deform, landing, CUT 5) card 011e7bda9 vs master 8dec759d6, run 2: PLANEFICHE, FLOWNBAKE, CERTGATES, MEDIA, PHYSPAGES PASS on both; DERIVED FAIL on both, the SAME row on both ("FAIL list:106 Spitfire (WIP)", s1X -> 0 DIFFER 3), card-only reds NONE; master re-run of the two planes without a verdict (list:97 killed by the OOM, list:38 cut) 23:38-23:49Z: both ok, GATE DERIVED PASS. BETA SKIPPED-BROWSER. Run 1 void -> claude/ci-results-deform-bt1-five
- reds-ws189-4m-1 (* A0 REDS) 24c3b4f7b: 4 PASS (OBSTACLE, DMGLOOK, COMMITHYGIENE, HITBOX on its re-run 23:38Z -> claude/ci-results-reds-ws189-4m-1-hitbox), 8 FAIL (DMGTYRE, DMGSCAR, DMGGEAR, DMGCLUSTERS, DMGDAMP, DMGSETTLE, DMGWALL, TAXICLEAR 3 of 4 shards); DMGLOOK wall-clock rows flagged (printed only); V0 sweep D1.0-2.0 all PASS, wall 1.47 m/s -> claude/ci-results-reds-ws189-4m-1
- reds-ws189-pd8 (* A0 REDS) 2c5f3a96a, V9 D0.08 P3: all 9 runs PASS (d/ D1.0-2.0, wall 1.48 m/s; w/ throttle 0.30-0.45: wall 1.27/1.48/1.29/1.10 m/s, worst speed back 2.22 to 3.54 m/s) -> claude/ci-results-reds-ws189-pd8
- deform-tipfloat PART 1 (Deform) c6e91e1d6 vs master: the Petrel's floats move from cf2ead3 (cageCfg(0), 0 bound) to cf2ead3P2 (cageCfg(1)): 21240 of 27768 bound; upper wing 10832 bound on both sides, the lower skin's 11844 unchanged; mats keys IDENTICAL on the Stearman, the C172 floats and the C172; the Petrel differs only by the float key cd8d2c2 -> cd8d2c2P2. Gates to come -> claude/ci-results-deform-tipfloat
- deform-monomain PART 1 (Deform) 930d13e9b vs master: the monowheel cards are the LS4 (n=97) and the Archaeopteryx (n=85); on the card both bind 100 % at every station (master: LS4 0/71/100/100 %, Archaeopteryx 0 %); the drawn aeroplane is on its lattice (main 0.05 m / 0.13 m; master 0.45 m / 1.92 m off); the C172, Cub and sailPlane are identical line for line. Gates to come -> claude/ci-results-deform-monomain
- deform-petrel (Deform) master 8dec759d6, probe: (1) lowest elastic mode 1.77 Hz = the empennage twisting on four tail fittings k 3.23e5, no wire (Cub 3.17 Hz: 4 fittings k 4.75e5 + 4 wires); (2) floats and tanks static merge, rigid in the body frame (the floats share the upper wing group -> cageCfg(0), 0 bound; 21240 would bind under cageCfg(1)); the lower wing skin (mats plane 2) flexes on cageCfg(1), 11844/14262 bound; (3) retraction: contact plane lifts and drag comes off, NO mass/CG move (option A by design) -> claude/ci-results-deform-petrel
- reds-ws189-pd3 (* A0 REDS) 2c5f3a96a: d/ V9 D0.03 P3: FAIL at D1.0 (beam lower wing 0.28 m) and D1.5 (beam climb 0.06 m), PASS at 1.25/1.75/2.0; w/ the wall row passes at every throttle, each run FAILs the beam climb row (stock drift 1.5) -> claude/ci-results-reds-ws189-pd3
- deform-ls4skin (Deform) master: xMin leaves the LS4's front half rigid BECAUSE the snapshot calibration throws on a single main (_cage_join.js:2541 reads mains[1]; LS4 refs.mains=[105]) so off stays [0,0] and the drawn wing sits ~0.49 m forward of the box; probe-only check: with one main counted twice, off [0.492,0.012] and the skin binds 100% at every station. The Archaeopteryx (same throw) binds nothing of its wing; the sailPlane (two mains) binds fully -> claude/ci-results-deform-ls4skin
- reds-ws189-k25p3 (* A0 REDS) 0ee10e915: V7 P3 K2.5: GATE OBSTACLE PASS at every drift 1.0-2.0, no FAIL row; wall 1.47 m/s -> claude/ci-results-reds-ws189-k25p3
- cards-br (claude/a0-dc3-v3 123b8cd79) and cards-brm (master 8dec759d6) (A0 Integration): CARDS PASS on both (56 ok); its node-only part (--no-browser) PASS on both (10 ok). DMGDETERMINISM, DMGGLASS SKIPPED-BROWSER; DMGCERTCOST SKIPPED-TIMING: NOT RUN, they need a Playwright-Chromium runner -> claude/ci-results-cards-br, -brm
- reds-ws189-k225p (* A0 REDS) 41edf5728: V7 P1 K2.25: GATE OBSTACLE PASS at every drift 1.0-2.0, no FAIL row; wall 1.46 m/s -> claude/ci-results-reds-ws189-k225p
- reds-ws189-k2p1b (* A0 REDS) 41edf5728: V7 P1 K2.0: PASS at D1.25-2.0; FAIL at D1.0 (beam lower wing 0.28 m, < 0.25); wall 1.46 m/s -> claude/ci-results-reds-ws189-k2p1b
- reds-ws189-ctl2 (* A0 REDS) 41edf5728: v0 (V0 K1 D1.5) FAIL, the same beam climb row 0.06 m; k2 (V7 K2.0 D1.0) PASS, no throw -> claude/ci-results-reds-ws189-ctl2
- reds-ws189-big-v0 (* A0 REDS) 47c052ec5: V0 K1: the same rows as reds-ws189-base word for word (FAIL only at D1.5, beam climb 0.06 m); no throw -> claude/ci-results-reds-ws189-big-v0
- reds-ws189-big-k2 (* A0 REDS) 47c052ec5: NO VERDICT - the probe THREW (ReferenceError: T is not defined, 30_solver.js: the new `if (_pen[3] > 0.5) { T.big ...` clause stands outside the block that declares T); cause in the summary -> claude/ci-results-reds-ws189-big-k2
- reds-ws189-k200 (* A0 REDS) 090c14161: V7 K2.0: GATE OBSTACLE PASS at every drift 1.0-2.0, no FAIL row; wall 1.46 m/s; trace.txt pushed -> claude/ci-results-reds-ws189-k200
- reds-ws189-k175c15 (* A0 REDS) 090c14161: V8 K1.75 C1.5: PASS at D1.25/1.75/2.0; FAIL at D1.0 (beam lower wing 0.28 m) and D1.5 (beam climb 0.09 m); wall 1.46 m/s -> claude/ci-results-reds-ws189-k175c15
- reds-ws189-base (* A0 REDS) 090c14161: V0 K1: PASS at D1.0/1.25/1.75/2.0, FAIL at D1.5 (beam climb 0.06 m); wall 1.49 m/s -> claude/ci-results-reds-ws189-base
- reds-ws189-k125 (* A0 REDS) e766b0703: K1.25 under V7: GATE OBSTACLE PASS at every drift 1.0-2.0, no FAIL row; the wall row 1.46 m/s on all; trace.txt pushed -> claude/ci-results-reds-ws189-k125
- ws498-1 (* Planes) 34c7780b5 [build]: 9 PASS, 0 FAIL -> claude/ci-results-ws498-1
- thrplate-1 (* Planes) f789f2718 [build]: 22 PASS, 2 FAIL (CREWSKIN, CREWLOAD), table vs master 8dec759d6 in its summary -> claude/ci-results-thrplate-1
- deform-benchworker-gates (Deform, WS-513) 6c3f08a63 [build]: 15 PASS, 1 FAIL (ENGCONFIG, the same 7 rows as on master word for word); DMGDRIVE PASS (cut on master); SHEETWORKER PASS; _benchtorn_check --selftest PASS; SKIPPED-TIMING BENCHTIME, DMGCERTCOST; built-files branch DECLINED -> claude/ci-results-deform-benchworker-gates
- reds-ws189-w-2 (* A0 REDS) aa41126d8: V2 PASSES OBSTACLE at wall throttle 0.30/0.35/0.40/0.45; at 0.25 two rows FAIL (no-wall roll-through 70.9 m; the wall row 1.67 m/s) -> claude/ci-results-reds-ws189-w-2
- reds-ws189-d-a (* A0 REDS) f7709d8b3: V0 FAIL only at D1.5 (beam climb 0.06 m); V1 and V5 PASS at D1.25-1.75, FAIL at D1.0 (beam lower wing 0.29 m) and D2.0 (beam climb 0.01 m) -> claude/ci-results-reds-ws189-d-a
- roster-base (merged) 801e13aac: P1 30 PASS/6 FAIL/2 NO VERDICT, P2 31 PASS/7 FAIL, P3 27 PASS/9 FAIL, P4 18 shards 16 PASS/1 FAIL/1 cut; each part's files under ci/roster-base/<part>/ -> claude/ci-results-roster-base
- reds-ws189-d-b (* A0 REDS; NO HELPER, run by WORKER-10 itself) f7709d8b3: V2 PASS at every drift 1.0-2.0; V4 PASS except D1.0 (the beam lower-wing row: 0.26 m over the footprint, < 0.25) -> claude/ci-results-reds-ws189-d-b
- reds-ws189-v-1 (* A0 REDS) b557e7b12: OBSTACLE PASS under V1, V2, V4, V5; FAIL under V0, V3, V6 (the beam row, 0.06 m); trace.txt n=0 on every line -> claude/ci-results-reds-ws189-v-1
- ninefl-2 (* Pilot) 7bc91b7f0 [build], run 2: NINESTRIPS PASS (10/10 shards), ONEWAYLAND PASS; FAIL: ALTIPORT (8 rows), SKISARDENT (1), SLOPE (3), STOL (1), UNIFY (5; flight rows ran on all 4 shards); APSIMTIME split: its own line 'GATE APSIMTIME PASS:' (exit 0) but run_gates scores FAIL (the line lacks the colon after the ID) -> claude/ci-results-ninefl-2
- reds-ws189-walk-b (* A0 REDS; NO HELPER: run by WORKER-10 itself) 903e53373: WS-189's beam row is ok through 7a4bed598 and goes RED at 90a50484c (hp-test-3: merge engrows-1, 9aaa36142, WS-425/426), red again at 45573ee66; the wall row ok on all. Every patch applied cleanly -> claude/ci-results-reds-ws189-walk-b
- reds-ws189-walk-a (* A0 REDS) 903e53373: all 5 commits 8dec759d6..1fc21c4e9 GATE OBSTACLE PASS (beam ok) -> claude/ci-results-reds-ws189-walk-a
- deform-noseleg-p2  38fdd3d5a [build]: probes exit 0; GATE DMGSCAR: FAIL (2 of 111), the same 2 rows as on 3519924c4 (the 6 m/s drop onto the wheels records nothing; 4L the live trail, 240 strokes); scar_full.log pushed -> claude/ci-results-deform-noseleg-p2
- reds-ws189-k-1 (* A0 REDS) 2d8c8e22e [build]: _obstacle_check with AEROK 1/2/3: GATE OBSTACLE FAIL on all three, the same one row (beam: a hull node 0.06 m over the deck); the three logs are identical but for one timing line -> claude/ci-results-reds-ws189-k-1
- reds-ws189-3ab (* A0 REDS) 2d8c8e22e: A (cut 579fb232f) vs B (WS-189 on the cut): the SAME verdict on all 10 gates (10 FAIL each, TAXICLEAR shards FAIL/FAIL/FAIL/PASS both); same FAIL rows on 8 gates; OBSTACLE differs (A: the wall rebound row; B: the beam row); DMGLOOK's 2 rows differ but are wall-clock rows (flagged) -> claude/ci-results-reds-ws189-3ab
- reds-rb3b-1 (* A0 REDS) 86206e6c4 [build]: REALBAND FAIL, 2 rows (pa18f, petrel42 moved: the core changed 3fce4451 -> 0db1318a). NO HELPER: all 5 spawns used; WORKER-10 ran it itself -> claude/ci-results-reds-rb3b-1
- deform-noseleg-p  3519924c4 [build]: scardrop/scardrop2 probes exit 0; GATE DMGSCAR: FAIL (2 of 111); the scar check re-run whole (scar_full.log): the 2 FAIL rows are '1 a severe drop onto the wheels at 6 m/s: only the wheels touch - nothing recorded, no scar' and '4L the live trail: strokes on the page from 1.267 s, the seal at 1.383 s ...' (word for word in the summary) -> claude/ci-results-deform-noseleg-p
- deform-scardrop2  8dec759d6 [build]: scardrop2.js metal 3.048 + metal 6, exit 0, whole output in run.log -> claude/ci-results-deform-scardrop2
- openfus-touch-c (A0 via * Garage) 94675a5e9 [build] GATES_CORE=1: 42 PASS, 4 FAIL (ARCHETYPES 4 rows, ENGCONFIG 7, JOINPARITY 3, INSTANT 4 cub rows DIFFER), 3 NO VERDICT (ENGUNITS, DMGGEAR, PARKED cut at 1800 s), SKIPPED-BROWSER PRECISE; SHEETWORKER PASS (run after) -> claude/ci-results-openfus-touch-c
- deform-scardrop  8dec759d6 [build]: scardrop.js metal + jodel, exit 0, whole output in run.log -> claude/ci-results-deform-scardrop
- deform-benchtorn-gates-base  master 8dec759d6 [build]: 12 PASS, 1 FAIL (ENGCONFIG 7 rows: quad never wings-level on the downwind; pushpull/trimotor/four cards DIFFER from the saved file), 1 NO VERDICT (DMGDRIVE cut at 1800 s, only ok rows before the cut); SKIPPED-TIMING DMGCERTCOST -> claude/ci-results-deform-benchtorn-gates-base
- agleg-dmg (A0, WS-482) 165b22a63 vs master 28eb53644: Super Petrel xw/circ/ops/bracket/rows, 10 runs exit 0; branch and master results BYTE-IDENTICAL on all 5 parts (no GATE line: raw parts). The gate's petrel key is the fixture superpetrel_V4_1.json (the branch changes V4_2) -> claude/ci-results-agleg-dmg
- dc3v3-rb (A0) a7ba2a271 [build]: real_check dc3r --quick x2, both exit 0; same figures, NOT byte-identical: beyond clock fields, shape.drawn.points 132457 vs 132456 -> claude/ci-results-dc3v3-rb
- deform-sheetworker-pair: SHEETWORKER PASS + --selftest PASS (6 planted faults caught) on master 8dec759d6 AND on benchworker-wip 6c3f08a63 (4 PASS) -> claude/ci-results-deform-sheetworker-pair
- dc3v3-phys (A0) a7ba2a271 [build]: bake 2 of 2 (list_56 HELD 6.02 g; dc3 HELD over yield 13.58 g); MEDIA PASS, REALBAND FAIL (3 rows: dc3r, archaeo, c172v2 moved, build files changed); out/ pushed -> claude/ci-results-dc3v3-phys
- deform-benchtime-baron  d4cf498fc: probe exit 0; the Baron fix ~1.2-1.4 s vs base ~0.26-0.33 s median, BROKE UP 5.6 g (fix) vs 2.2 g (base); busy machine (load ~8.5) -> claude/ci-results-deform-benchtime-baron
- labend-2 UNIFY re-run (0f09fefae): UNIFY FAIL, the same 5 rows as labend-6. labend-2 corrected: 4 PASS, 8 FAIL, 1 NO VERDICT -> claude/ci-results-labend-2 (unify_rerun.log)
- deform-benchtime-a  d551ddf01: probe exit 0, fix vs base x 2 rounds (busy machine: load 7.9 -> 11.7 on 4 cores) -> claude/ci-results-deform-benchtime-a
- cc-gb (A0, claude/ready/card-contract-1) e91248dec [build]: GARAGEBUGS PASS (its --only=node half, as run_gates runs it; the plane_shot page half not run - same scope as cc-m's master run) -> claude/ci-results-cc-gb
- skis-tr4 (A0-SKIS) f4acb3d52 [build]: exit 0; both land legs end at t 1500 on DOWNWIND after 2 go-arounds (packed: 'no brakes on skis' 128/114 m left; powder: 'floating on the short field' 138/126 m left), no damage; flyDiy/ci/skis-tr4/ pushed whole -> claude/ci-results-skis-tr4
- deform-baron-after-b  ec688973c: probe exit 0, whole output in its summary -> claude/ci-results-deform-baron-after-b
- deform-fichebake-a  8eed46b8c: 44 of 44 baked, fichediff '44 fiches, 0 verdicts changed', 43 physics.json changed (fiches_out/ + index.json pushed) -> claude/ci-results-deform-fichebake-a
- deform-benchtorn-b  7116863e5: GATE BENCHTORN: PASS; bt.log + b22.log -> claude/ci-results-deform-benchtorn-b
- labend-6 FINAL (UNIFY re-run 09:23Z with its flight rows): 5 PASS (TESTFIELD, LABEND, ONEWAYLAND, BUILT, COMMITHYGIENE), 3 FAIL (LINEUP 6 rows, TAKEOFF 1 row, UNIFY 5 rows: STRIP x4 + TAIL x1, HOME>tw_ski 'asked short' flown normal / judged NO), 0 NO VERDICT -> claude/ci-results-labend-6 (unify.log)
- skis-tr3 (A0-SKIS) 58211289f [build]: exit 0; skis_powder and skis_packed land legs both end at t 1500 on DOWNWIND after 2 go-arounds (powder: 'floating on the short field', 137/120 m left; packed: 'no brakes on skis'), no damage; flyDiy/ci/skis-tr3/ pushed whole -> claude/ci-results-skis-tr3
- deform-bench22-a  master 8dec759d6: probe exit 0, the 'before' table in its summary -> claude/ci-results-deform-bench22-a
- deform-benchtorn-a  fa393af8a: GATE BENCHTORN: PASS; bt.log + b22.log -> claude/ci-results-deform-benchtorn-a
- deform-baron-after-a  2a38a6641: probe exit 0, whole output in its summary -> claude/ci-results-deform-baron-after-a
- deform-fichebench-a  8eed46b8c: FICHEBENCH FAIL (4 rows: cub/jodel/floats/twinFloats PAGE (phone) does not lead with "Held 5.7 g with nothing bent"), PHYSPAGES PASS, MEDIA PASS -> claude/ci-results-deform-fichebench-a
- deform-fichebench-b  2e60f9617: GATE FICHEBENCH: PASS -> claude/ci-results-deform-fichebench-b
- deform-mount310-a, deform-capped310-a  74af347f0: probes, exit 0, whole output in each summary -> claude/ci-results-deform-mount310-a, claude/ci-results-deform-capped310-a
- cc-m ROUNDTRIP re-run alone: GATE ROUNDTRIP: FAIL (5 rows: roll-outs 1 and 3 run a step / link; 23 MB uploaded in the first 40 frames, under 16 wanted) -> claude/ci-results-cc-m (rerun/summary.txt, with the INSTANT re-run: FAIL, 4 rows DIFFER). cc-m final: 27 PASS + 4 FAIL (DESIGNCHECK, JOINPARITY, INSTANT, ROUNDTRIP), 0 NO VERDICT left, BETA SKIPPED-BROWSER.
- deform-twocert-a  74af347f0 [build] twocert probe on the Baron: probe exit 0 -> claude/ci-results-deform-twocert-a
- deform-buildtime-b  c5fa383ed: exit 0, the four tailStrength lines x 2 rounds with the load beside them -> claude/ci-results-deform-buildtime-b
- skis-tr2b (A0-SKIS) ecd0b6e00: exit 0; skis_packed and skis_powder land legs both end at t 1500 on DOWNWIND after 2 go-arounds ('no brakes on skis'), no damage; says/landing/damage/phase in its summary; flyDiy/ci/skis-tr2b/ pushed whole -> claude/ci-results-skis-tr2b
- cockpitfix-c1 (A0) 32b72611f, no build: 18 PASS, 4 FAIL (BRAKEDRAW 190 rows, PARTS, TOW [1/3 shards], TAILWHEEL), 0 NO VERDICT; runner table + last 40 lines of each FAIL in its summary -> claude/ci-results-cockpitfix-c1
- a0-boathull-keel2 (A0-BOAT) e178fef6f: 1 PASS (HULL), 1 FAIL (BOATLAB: the same single row, seawind B4 +6.0 cm, within 3 cm); FIX seawind KEEL med 0.0599 / pylonTractor med 0.0028; all B4 rows in its summary -> claude/ci-results-a0-boathull-keel2
- skis-tr1 (A0-SKIS) 1f60f66dd [build]: _skis_ardent exit 0, stdout + 4 trace/*.tsv -> claude/ci-results-skis-tr1
- skis-tr2: NO VERDICT, superseded by skis-tr2b (disk full, then stopped when skis-tr2b came) -> claude/ci-results-skis-tr2
- deform-tailcap-d  f574db370 [build]: GATE TAILCAP: PASS (petrel ok, pinned 4 at <= 1.2) -> claude/ci-results-deform-tailcap-d
- deform-tailcap-c  TAILCAP per ref: 1e8fe97cc PASS, b4a37fa35 PASS, 055c11621 FAIL, 6f02cc384 FAIL, b5f499ef8 FAIL (the same petrel row on the three FAILs) -> claude/ci-results-deform-tailcap-c
- deform-ws189-2  CARD b77161fad (WS-189 count 7) | MASTER 28eb53644 (count 0), 23 gates: CARD 13 PASS 10 FAIL, MASTER 12 PASS 11 FAIL; the only verdict that differs: OBSTACLE (CARD PASS, MASTER FAIL); DMGLOOK FAIL both, rows differ (timing rows); table + every FAIL row -> claude/ci-results-deform-ws189-2
- labend-base (helper)  a295de805: 5 PASS, 13 FAIL, 1 CUT of 19 -> claude/ci-results-labend-base
- roster-base P4 (helper) DERIVED: 16 shards PASS, shard 17 FAIL, shard 6 NO VERDICT (cut at 1800 s) -> claude/ci-results-roster-base-p4
- a0-boathull-keel (A0-BOAT) febc821d4: BOATLAB FAIL (1 row: seawind B4 keel +6.0 cm, within 3 cm); all 40 FIX/MASTER keel lines in its summary -> claude/ci-results-a0-boathull-keel
- cc-m (A0, master side of card-contract) 28eb53644 + build 4d970a251712: 27 PASS, 2 FAIL (DESIGNCHECK, JOINPARITY), 2 NO VERDICT (INSTANT killed by the 05:19Z OOM; ROUNDTRIP cut at 1800 s), BETA SKIPPED-BROWSER -> claude/ci-results-cc-m (re-runs of the two NO VERDICTs running, see above)
- labend-2  0f09fefae [build]: 5 PASS, 7 FAIL (TAKEOFF, SLOPE, TAILWHEEL, FLIGHTQ, ROUTE [2/3 shards], STOL, PILOTMATRIX), 1 NO VERDICT (DESTTO shard 1/3 cut at 1800 s) -> claude/ci-results-labend-2
- deform-tailcap-b  TAILCAP: b5f499ef8 FAIL (petrel row), c5fa383ed FAIL (same petrel row), a295de805 NO VERDICT (THROW: _tailcap_check.js not in that tree); BIPLANE SKIPPED-TIMING on all three -> claude/ci-results-deform-tailcap-b
- dmgpagew-hp3 (A0 URGENT)  BASE 033cb4e55 [build]: GATE DMGPAGEW: PASS; CARD cb95d0f8af67 (claude/deform-wreckfps-hp3) [build]: GATE DMGPAGEW: PASS (card/); card green so no master run -> claude/ci-results-dmgpagew-hp3
- deform-cert-p  c5fa383ed [build, uncommitted]: TAIL new + TAIL base whole; BOTH FLEET runs CUT by the job's own timeout 3600 before TOTAL, so NO fleet_new.json / fleet_base.json (written only at the end); 78 / 96 build lines printed before the cuts -> claude/ci-results-deform-cert-p
- labend-1  0f09fefae [build]: 2 PASS, 5 FAIL, 0 NO VERDICT (LABEND PASS, ONEWAYLAND PASS; TESTFIELD, LINEUP, TAXICLEAR [3/4 shards], TOUR [3/4], ALTIPORT [3/4] FAIL) + the BEFORE table (exit 0) -> claude/ci-results-labend-1
- a0-sound-2 (helper)  5eb726c69 + UNCOMMITTED build e28cbb998c3d: 16 PASS, 1 FAIL (AUDIO), 1 NO VERDICT (PROGID: not a gate id) -> claude/ci-results-a0-sound-2
    AUDIO: NUMBERS + 10 SELF-TEST rows inherited from a295de805 (green on master); NEW here: SELF-TEST "the engine emits no start": the anchor is found 0 times in src/viewer/audio/src_engine.js (want 1) - green on a295de805 and master. Table by check name in its summary.txt.
    No claude/a0-sound-built was made (declined, see below).
- reds-hp3-1 (URGENT, run first)  run.sh exit 0, 04:03-04:30Z -> claude/ci-results-reds-hp3-1
    K=default: DMGFABRIC FAIL, POD FAIL, DMGSKINGPU FAIL (0 PASS 3 FAIL)
    K=1:       DMGFABRIC PASS, POD FAIL, DMGSKINGPU PASS (2 PASS 1 FAIL)
    K=2:       DMGSKINGPU FAIL
- deform-turn-c   turn.js PC-6, exit 0 (HEAD 3aec9af11, no build) -> claude/ci-results-deform-turn-c  (ran on the spare core beside deform-cert-p: cert-c already on a helper)
- deform-wall-p   wall.js MASTER core + WS189 core, exit 0 -> claude/ci-results-deform-wall-p
- deform-broke-a  broke.js beaver + pc6, exit 0 -> claude/ci-results-deform-broke-a
- deform-pc6-a  probes, exit 0, all six sections (CERT tree/aero/bundle/h177, TURN tree/aero) -> claude/ci-results-deform-pc6-a
- reds-jp3-1   jp3.js exit 0 (no gates) -> claude/ci-results-reds-jp3-1
- labmenu-phonetrip       PHONETRIP PASS (1 PASS 0 FAIL 0 NV)  -> claude/ci-results-labmenu-phonetrip
- labmenu-base-phonetrip  PHONETRIP PASS (1 PASS 0 FAIL 0 NV)  -> claude/ci-results-labmenu-base-phonetrip
- labmenu-beta       BETA SKIPPED-BROWSER -> claude/ci-results-labmenu-beta
- labmenu-base-beta  BETA SKIPPED-BROWSER -> claude/ci-results-labmenu-base-beta

## Declined
- deform-monobuild (Deform, A0's order), ~00:58Z: DECLINED (then CANCELLED by Deform at ~01:05Z: built locally). It asks for commits of the BUILT files (index.html, dev.html, sw.js, version.json, tools/flight_core.js) pushed to claude/scratch-deform-mono-card and claude/scratch-deform-mono-master; my standing rule from the user: never commit or push built files. Nothing built or pushed for it. (Built outputs exist only inside my worktrees, for the gates.)
- pl-rufus-1 (* Perf Lead, release job, A0 asked it be run next), 00:13Z: DECLINED whole. (A) the re-stamp runs restamp.js in headless Chrome (SwiftShader): browser, refused by my node-only rules; the rest of (A) (compose, the new build file, SHIPPED_CERTS, the commit/push of claude/perf-rufus-1, the six gates) depends on it. (B) BENCHTIME: a timing gate, refused. Nothing run, no branch created. Offer: send the re-stamped tip's SHA once a browser-capable runner makes it and its node gates (BENCH, NACELLE, ULTRALIGHT, LIVERY, SKINMAT, COMMITHYGIENE) run here next, as the release job -> claude/ci-results-pl-rufus-1w10
- deform-benchworker-gates-base2: BENCHTIME refused (timing). SHEETWORKER: my 'browser' refusal was WRONG (corrected on its branch); Deform replaced it with deform-sheetworker-pair (running).
- deform-bwshot (a timing probe in headless Chromium, playwright): browser + timing - nothing run; its branch says so. Run on the box.
- deform-benchworker-gates, its built-files commit + push of claude/deform-benchworker-built (the gates themselves run, see above).
- deform-tailcap-b, its BIPLANE runs: test_biplane.js is timed ("a biplane builds in under 3x the stock", PERF) - a wall-clock check: SKIPPED-TIMING.
- BETA (both labmenu BETA jobs): GATE BETA spawns tools/plane_shot.js -> headless Chromium + tools/_serve.js: a browser gate, refused on this node-only worker; run it on the box.
- a0-sound-2, its build-commit step: "commit ONLY the built files as one SOUND (built) commit and push claude/a0-sound-built" - DECLINED: WORKER-10's standing rules forbid committing or pushing built files. The gates run instead on 5eb726c69 + an uncommitted build (BUILT / COMMITHYGIENE then read HEAD's committed copies: noted in its summary). Someone allowed to commit built files must make claude/a0-sound-built.
- a0-sound-2, line 7 names PROGID, which is not a gate id at 5eb726c69 nor on master: run_gates rejects the whole line. Run word for word anyway (no gates run), plus ONE extra line labelled "EXTRA (WORKER-10)": the same list without PROGID.
