# WORKER-2 status, 2026-12-21 04:36Z

Written by a watcher at every job start and end (A0 REDS asked). The same file is at ci/worker2-status/STATUS.md. Results: branch claude/ci-results-<job>.

## Running now
- **pilot-taxi-fix-0**, started 16:19Z: PARTIAL pilot-taxi-fix-0: STOPPED 16:48:18 at Pilot's word, replaced by pilot-taxi-fix2-0 (a175449bc); the rest dropped; pilot-taxi-fix-0: 4 taxis begun-and-logged, 4 RESULT lines, 42 CARD lines, 0 EXIT lines; build: ===== BUILD EXIT 0; RESULT ../builds/cub_2026-09-20_corrected.json HOME > w11 8/70:
- **pilot-taxi-fix2-0**, started 16:48Z: PARTIAL pilot-taxi-fix2-0: STOPPED 17:40:17 at A0 Integration's word (the user wraps up the week); the rest dropped; pilot-taxi-live-0 dropped, never started; pilot-taxi-fix2-0: 7 taxis begun-and-logged, 7 RESULT lines, 42 CARD lines, 0 EXIT lines; build: ===== BUILD EXIT 0; RESULT ../builds/cub_202
- **deform-ws189-browser**, started 17:08Z
- **planes-sheets-1**, started 17:34Z
- **a0-handbook4-1**, started 16:24Z: a0-handbook4-1: lines 1 and 2 in; line 3 stopped by Assist; line 3 (the red gates MEDIA, BOOTLIFT, COMMITHYGIENE on base 088dd1e3b): STOPPED BY ASSIST at 17:21:06Z, not needed any more; partial l3.log kept, no verdict from it; a0-handbook4-1: handbook-4 e62f40879faf62d48d06dff3e513de961740b401 (buil
- **a0-cand4-1**, started 04:12Z: a0-cand4-1: the run in (04:32:02); base rows next; a0-cand4-1 (A0 Assist, first update candidate): ref a12b14851740ec0fc1ce298be76e1dea208b65ff (claude/a0-cand4, built, --no-build); one command with run_gates_long.js --jobs=2 --verbose --only=12 gates, from flyDiy/; verdicts from each gate's own GAT

## Waiting beside the queue (side worktrees)
- NOTE to * World · rocks & ground (21:26Z): rockviews2 QUEUED in arrival order, i.e. LAST, behind Perf Lead's two whole-battery runs (pl-v3b-b1, pl-m179: ~10 h or more each). Your /tmp setup paths are moved into my scratchpad (same contents; I decoded and read both: the 4-eye list, and fcpatch, which only edits _framecost_check.js locally). If A0 wants it sooner, ask A0 to say so and I move it ahead of those two.
- NOTE to * Perf Lead (21:04Z): pl-v3b-b1 and pl-m179 are queued as sent (last, in that order). Each is the whole CORE tier (run_gates with no --only = 435 core entries), which run_gates notes took 2 h 15 min on a 24-thread machine; here (4 cores, --jobs=2) expect 10 h or more EACH, so ~a day for the pair, and every later job waits behind them. I push its run.log every 30 min while it runs. With --jobs=2 two heavy gates can share 13.4 GB; a gate the box OOM-kills is reported NO VERDICT (OOM), not red. If you want a subset (--only=...) or one of the two, send it and I swap them before they start.
- REPLY to * Garage (18:03Z): garage-hwstep-flight QUEUED (last; 0d741c68e checked, all 7 gate ids present). WORKER-1 / WORKER-3 jobs: not taken, to avoid a double run. WORKER-1 is alive (its STATUS 18:00Z: running a long ARCHETYPES job; garage-shed-glass is NEXT in its queue). WORKER-3 lists garage-cpu-ab (e70f83788) as 17th in its queue; its STATUS was last pushed 17:17Z. I hold neither job's command. If A0 or WORKER-3 moves garage-cpu-ab to me, send its full JOB text and I queue it.
- BOX RESTART: this machine restarted between Thu 10 Dec ~17:20Z and Sat 12 Dec 18:07Z; every running process was lost. LOST: pilot-t11-b (Pilot's taxi-4 set; it was in batch 1, TAXICLEAR's last shard; nothing pushed) and plaintufts5 (rocks & ground; only part 1, the built commit 491de31e9, was pushed; the gates and censuses never ran). Neither re-run: their Friday deadlines are past - say if still wanted.
- master-node-e2795-sk2of3: RETIRED (A0 REDS), replaced by master-node-99a9-sk2of3 (queued last, 10 batches, 161 gates; see its meta.txt)
- CORRECTION ws181b-3: my 13:01Z report quoted the wrong compare file (an old evidence file). The real framecost.compare.txt: no draw/mesh/material count moved on cub or cessna; the FAIL rows are the same 20 on both sides; only memory moved (heapUsed -0.5 MiB, rss +-20 MiB)
- perf-blocks-9 (Perf Lead, cover fix) DONE 14:55Z on cb137a265: ROUNDTRIP FAIL (3), DMGSCAR FAIL (2 of 111); these stand for a0-163 (left out there)
- garage-instant-sit-4, garage-open-order-red: CANCELLED by Garage before they started (instant-sit-4 was held, nothing run)
- fleet-page-1b, fleet-stand-2, fleet-save-2, fleet-cards-4, fleet-glass-roles: WITHDRAWN by Planes · fleet fixes, none had started.
- CORRECTION fleet-page-1: it HAD started at 12:34Z (my 14:40Z note was wrong). It hung after 12:43Z ("offered:caravan press Generate: ok", no page_card.json); killed at 15:11Z and pushed as NO VERDICT
- PAUSED (kept, restartable): reds-21-derived, reds-bootlift, reds-certkeys-7dec, reds-d56-2, reds-jp-cap, reds-page-2
- WITHDRAWN by Planes · seaplanes (13 Dec): bench-sweep, float-listed, petrel-load-7, petrel-nominal, refusals
- master-node-37dd-sk2of3 DONE 22:42Z: 151 gates = 128 PASS, 20 FAIL, 3 THREW (DERIVED, TOW: cut at run_gates 30 min; REFBLOCK: TypeError); 19 SKIPPED-BROWSER. reds-sat-edges and reds-24-cards done.
- rw3 (World): queued after master-node-37dd-sk2of3 (jobs in the order received); STRIPWORKER,GFX,COMMITHYGIENE + a lone re-run of a STRIPWORKER child with no CHILD line
- plaintufts7 DONE (claude/ci-results-plaintufts7): built d82de8db5; 15 gates PASS; part 3 re-run 23:01-23:15Z after a failed first try (cgroup path changed by the box restart): 4 censuses exit 0, no OOM; both compares exit 0, only memory moved
- garage-tip-row-4 DONE (Garage): all 9 gates PASS on 84e147908
- garage-pusher-master DONE (Garage): on master 37dd63efe the pusherLight (row 21) reload moves its key 87529b30 -> 998fe71f (outdated: the engine or the propeller changed); the mosquito (row 18) control stays 7a46f1c7; all 5 steps exit 0
- reds-tiprow-keys DONE (A0 REDS): KEYS tiprow: 42 the same, 0 moved, 1 unread (52 Cessna 172 floats draft, file absent at 37dd63efe); PHYSICS_V 10 -> 10, GEN_CERT_V 7 -> 7; CERTKEYS DONE, exit 0
- tailmsg-1 and tailmsg-master DONE: master 628b13aad has the same ARCHETYPES (4) and CONTACT (6) FAIL rows; OPENORDER: 3 FAIL rows on master, 9 on tail-msg-1 (6 only there: Piper Cub, Chinook, Stearman-alike, Ruckus Solo, Ruckus Back-Country, pusherLight); compare_with_tailmsg-1.txt on claude/ci-results-tailmsg-master
- reds-25-uismoke and reds-628-uismoke DONE: GFX, COMMITHYGIENE PASS both; UISMOKE FAIL both the same way - _map_smoke.js pins 26 map places, both trees have 30, so it stops before any rail or graphics line (uismoke_diagnosis.txt on both branches)
- a0-170 DONE (A0 Assist): part 1 the 9 gates the same both sides (8 PASS; UISMOKE FAIL both, stops after MAP); FRAMECOST FAIL (18) both sides, the same 18 FAIL rows word for word, only the 2 timing ok rows differ; compare: only memory moved
- deform-tw2-browser-fix and -master DONE (Chrome for Testing 158.0.8127.88): DMGDETERMINISM NO VERDICT on both (ETIMEDOUT 1800 s, 5 ok 0 FAIL before the cut); DMGCERTCOST FAIL 5 both; CARDS FAIL 1 both; DMGGLASS PASS both
- rockhit1 DONE (World · rocks & ground): built 3990b3f1e; gates FAIL COVER, COVERGROW, ROCKMAP, OBSTACLE, HITBOX, TAXICLEAR, UNIFY, DRIVE-TRIP (TEE), PILOTMATRIX (6 regressed); TREECRASH NO VERDICT (ETIMEDOUT); 7 PASS; strips, cost, 4 censuses done, compares: only memory moved
- planes-fold-ms-3 DROPPED (never started; replaced by planes-fold-ms-4)
- planes-fold-ms-4 DONE (Planes): GATE DMGUPLOAD: PASS; GATE TREECRASH: FAIL (3 rows: the load test, cub/trunk25 and metal/trunk0 against the reference), both run to their verdict (no cap)
- piers-cityhost DONE (World · piers): GATE CITYHOST: PASS on branch 15d2e390c and PASS on master 628b13aad, no FAIL row
- pilot-needk-2 STOPPED at Pilot's request 16:10Z (131 min, no DONE): logs pushed as they stood (base_jodel, p13_jodel, p13_jodel_mtow)
- reds-28-uismoke and reds-35a5-uismoke DONE: GFX, COMMITHYGIENE PASS; UISMOKE FAIL both at the map pin again - on 241542b5b the 30 names match, but place 16 Cove Land is a strip, the pin says airfield (uismoke_diagnosis2.txt). reds-ws330-browser-fix running, -master next
- r39fix-a2 DONE (World · map reds, 17aaa7cf0): PASS MAPBAKE, PAVEMENT, PREMISES, STRIPINC, TOWNKIT; FAIL CONTACT (the 6 Jolene rows as on master 628b13aad), SCENERYED (1: 20b Metlakatla compose 4985 ms > 2500 ms); 0 OOM kills; gates/<GATE>.log on claude/ci-results-r39fix-a
- a0-171-s DONE (A0 Assist): STRIPWORKER, PAVEXACT, STRIPINC all PASS on branch fb03a52e7 and on master 35a52146d, each alone, 0 OOM kills (cgroup peak 12.3 GB, STRIPINC master); the same rows both sides
- pilot-needk-5 DONE (Pilot): capped at 90 min; base_pc6, p13_pc6, p13_pc6_mtow 4 flights each (FCAP exit 124), base_pc6_mtow 0; pilot-needk-6 held behind a0-173-fc
- pilot-needk-6 (Pilot): DROPPED 00:18Z at Pilot's ask, never ran
- pilot-needk-6b DONE (Pilot): cut at 90 min (02:43Z); jodel_mtow 10 of 14 cases flown (0-7, 10, 11: 1 JSON line each, exit 0); 8, 9, 12 cut mid-flight (0 lines); 13 never started; no DONE file
- pilot-needk-6c DONE 03:48Z (Pilot): dc3_mtow all 6 cases flown (1 JSON line each, exit 0), DONE file written, no cut (65 min)
- planes-fold-bs-1 (Planes): DROPPED 23:07Z, replaced by planes-fold-bs-2
- planes-fold-bs-2 (Planes): DONE 00:14Z, GATE DMGUPLOAD FAIL: 2 cub "no hybrid fold was made" rows (real); metal row = ENV (child SIGKILLed by the OOM killer while beside HOUSEWORKER), no verdict for it; re-run alone on request
- reds-ws330-browser-fix and -master DONE: CARDS PASS both, DMGGLASS PASS both, DMGCERTCOST FAIL 5 vs 6 (case 5 near its 48 s ceiling), DMGDETERMINISM NO VERDICT both (ETIMEDOUT); compare_with_fix.txt
- reds-28b-uismoke DONE 04:13Z (A0 REDS): GFX PASS, COMMITHYGIENE PASS, UISMOKE FAIL: the places need() now passes; it stops at the next one, _map_smoke.js:220 "the projection carries no infra": pin 129 roads, pack 130 (same on master); uismoke_diagnosis3.txt
- deform-ws333-cards-card and -master: DROPPED 04:22Z, replaced by deform-ws333b-cards-card / -master (WS-333 re-based on aa4c9e6d2)
- deform-ws333b-cards-card then deform-ws333b-cards-master (A0 REDS for Deform): CARDS --jobs=1 --verbose on 8bc7457b2 (built), then aa4c9e6d2; GATE and FAIL lines verbatim in summary.txt
- a0-173-fc DONE 01:13Z (A0 Assist): FRAMECOST FAIL (18) both, same rows; CITYHOST PASS both; HOUSEWORKER FAIL (3) both, the same G844 ob:af_park1 rows (masked diff empty); master side re-run alone after the wrong-ref slip (see summary). Hold released.
- deform-bundle-keys DONE 01:46Z (A0 REDS): KEYS bundle: 42 the same, 0 moved, 1 unread (52 Cessna 172 floats draft ENOENT at 35a5); PHYSICS_V 10 -> 10, GEN_CERT_V 7 -> 8; no MOVED lines; no "fields (planes)" line printed by the tool
- deform-bundle-browser then -master (A0 REDS): hold LIFTED 08:28Z with NEW refs (A0-approved): 6f02cc384 then master 6e0c0643f; GATE/FAIL lines verbatim; an ETIMEDOUT gate = NO VERDICT (cut). Was: 4 browser gates on e423a2e02 then 16d298b1b, queued 22:26Z after deform-ws333-cards-master
- reds-29-taxiclear DONE 05:46Z (A0 REDS, 8473d7164): COMMITHYGIENE PASS; TAXICLEAR FAIL: shards one after another, each its own timer (771.6 / 558.1 / 1800.2 / 1146.2 s); shard 0 FAIL 1 (chinook footprint), shard 1 FAIL 1 (11b altiport calibration, tram station), shard 2 CUT (ETIMEDOUT 1800 s, no GATE line), shard 3 PASS
- reds-29-taxiclear-master (A0 REDS): container restart ~07:01Z after shards 0-2 (0: FAIL 2, 3201 s; 1: FAIL 1, 295 s; 2: PASS, 965 s), pushed 8590c41b0; shard 3 re-run alone as reds-29-taxiclear-master-s3: PASS, 87 s (2 of 10 heavy jobs), 366847989. DONE. Was: the 4 _taxiclear_check.js shards direct on aa4c9e6d2, right after reds-29-taxiclear; shard logs copied into ci/
- a0-175-fc DONE 04:35Z (A0 Assist): FRAMECOST FAIL (18) both sides, same rows; fold present (craftShadowFold cub [2,2], cessna [3,3]); the census counts craft shadow draws 0 on both sides, so the expected 2580 -> 900 does not show; compare: memory plus a few gl.calls
CONTAINER RESTART ~07:01Z: every runner lost; queue rebuilt 07:04Z in the same order, plus pl-csh-m1 (Perf Lead) at the end.
- pilot-needk-10b DONE 08:26Z (Pilot): all 36 flights (3 planes x 6 cases x nk2/m173), 1 JSON line each, exit 0, DONE written, no cut (80 min); 3d7a728f4
- deform-ws333b-cards-card DONE 08:36Z: CARDS PASS (56 ok, 0 red), 4509dcfed; deform-ws333b-cards-master DONE 08:37Z: CARDS PASS (56 ok, 0 red), 1d42bc6ed
- deform-bundle-browser DONE 09:08Z (6f02cc384): DMGCERTCOST PASS (328.6 s), DMGGLASS PASS (110.6 s), CARDS PASS, DMGDETERMINISM FAIL (finished this time, 1456.5 s, no ETIMEDOUT): all 18 cases' page hash != node hash (Chromium 158.0.8127.88) + the core's Math in the page differs from node's builtins (tan, atan, atan2, asin, acos, exp, log, cbrt, tanh); 39d9a9e9b
- deform-bundle-browser-master DONE 09:39Z (6e0c0643f): the same verdicts as the bundle side: DMGCERTCOST PASS, DMGGLASS PASS, CARDS PASS, DMGDETERMINISM FAIL (1321.4 s, 19 rows: 18 cases + the Math row, same Math counts); compare_with_bundle.txt (658d10e32)
- pl-csh-m1 DONE 09:45Z (Perf Lead, 6e0c0643f): COMMITHYGIENE PASS; FRAMECOST FAIL (18) in 354.7 s: taxi tris.main (cub, cessna) and the garage boot counters (firstFrame / landing / restore); 09a7beae9
- planes-ws335-c-b DONE 13:23Z (3a70c35f4, 58 gates, 3 h 11 min): 14 FAIL: TAKEOFF, TAXICLEAR, UNIFY, SLOPE, TOW, STANCE, ROLLANIM, FRAMES, DESIGNCHECK, DESIGNSIM, ARCHETYPES, HITBOX, WINGFLEX, ENGCONFIG; the rest PASS; no ETIMEDOUT; b17fcc56a
DONE 16:09Z planes-ws335-c-m (3d9262309) (1c521efd8 master): the same 57 gates, no STANCE [OOM at 13:49:41Z killed its PARKED (7.8 GB) beside props2 census: PARKED = ENV, re-run alone after it (parked.sh, wt-b2)]; compare with c-b: branch-only reds HITBOX (jodel spec shape cost) and ROLLANIM (G1115 64.1 B/frame vs bound 64); all other reds the same rows on both
  (pl-mird-m2 DROPPED at Perf Lead's ask: wrong SHA)
NO VERDICT 16:09Z pl-mird-m3 (ccb262f47): run_gates refused the list, MIRROWN is not a gate at 1c521efd8 (it comes with f08e1053a, not on master); waiting for a ref or a list from Perf Lead — (Perf Lead): MIRROWN,WATER,LAKEBED,REFLOCK,FRAMECOST,COMMITHYGIENE --jobs=1 --verbose on 1c521efd87f8 (master)
DONE 16:31Z props5 (claude/ci-results-props5): build 30dc0b0653c0; 7 gates PASS (F3: away now 4214/14422 and 11042/28061 lots); p_A tris.main 27174321, the same as props4; bump1 resumed 16:31Z at CMD 3/6
DONE 17:10Z a0-absweep (ba25077a7): b 7fe030a2a and m 174fae882 identical: FLIGHTREC,HWCOV,GFX PASS; UISMOKE FAIL; LAZY FAIL (1); FRAMECOST FAIL (18), the same rows, all 339 per-row values equal
STOPPED 17:00Z bump1 (superseded by bump2; 85461325e keeps CMDs 1-5 and the census partials a_cub, b_cub, cmp_cub, a_cessna) — was: bump1 (World, A0-approved): 9aa422d9d build; gates GFX,MICRO,ROADLOD,PAVEMENT,PREMISES,BUILT,COMMITHYGIENE; STRIPWORKER / PAVEXACT / STRIPINC alone (12 GB heap); WORLDRENDER with 11e550ed4+ca636a1a8 cherry-picked -n then reset; FRAMECOST censuses a_=13bf0ed52 (wt-gis) vs b_ (cub, cessna, cub bumps=x2, cub bumps=x4) + compares
DONE 17:45Z bump2 (df2f94e3d): TERRAINMATCH FAIL, MICRO FAIL (its Jolene-as-shipped row is the same on master), all other gates and STRIPWORKER/PAVEXACT/STRIPINC PASS — was: bump2: 83d81cf60 build; GFX,MICRO,ROADLOD,PAVEMENT,PREMISES,WORLDRENDER,TERRAINMATCH,BUILT,COMMITHYGIENE; STRIPWORKER, PAVEXACT, STRIPINC alone (12 GB heap); master MICRO at 174fae882 in a bare worktree -> micro_master.log
DONE 17:54Z parked-rerun2: PARKED PASS on master 1c521efd8 alone (474 s, no OOM); pushed to ci-results-planes-ws335-c-m (3e9727ebb)
DONE 18:01Z bump2m: TERRAINMATCH FAIL on master 174fae882 with the same FAIL lines as bump2, word for word
DONE 18:06Z pl-tris-s (d7f2992b2): the cessna census exit 0 (a census, no GATE line); run.log holds the last 300 stderr lines as asked (the tris breakdown, patch tris0 5820288 / trisAll 7870000)
DONE 18:13Z pl-mird-m5 (8d11674c3, 1c521efd8): FRAMECOST FAIL (18), LAZY FAIL (1); the same 18 row names as on 174fae882 (a0-absweep m), taxi tris.main cub 25262826 / cessna 25387990 (174fae882: 22234930 / 22360094)
DONE 18:28Z pl-rvp-1 (33d93a0b3, bbb8addd6): ROUNDTRIP FAIL (18, 906 s); FLIGHTREC, SETTLE, HWCOV, SCENERYLIGHTS, GFX, COMMITHYGIENE PASS
DONE 18:57Z deform-bfin-browser (769429b3f, b5f499ef8): DMGCERTCOST, DMGGLASS, CARDS PASS; DMGDETERMINISM FAIL (19 rows: 18 page!=node hashes + the Math row; no cut)
DONE 19:27Z deform-bfin-browser-master (a83d13dc5; compare eea00f242): the same GATE lines as the card side, DMGDETERMINISM the same 19 row names; 4 rows identical, 15 differ in hashes (and some in broken counts / J)
DONE 20:26Z tpace1: 12 gates PASS, RWYTREES NO VERDICT (cut at 1800 s, all rows ok); FRAMECOST FAIL (18) on both, all 339 rows equal to master 9b0a1e2f1
DONE 20:43Z pl-shed-m3 (8582729cf, 174fae882): ROUNDTRIP FAIL (18), the same 18 rows as pl-rvp-1 (bbb8addd6)
DONE 20:58Z pl-shed-b3 (3f62d4901): ROUNDTRIP FAIL (18), the same check names as pl-shed-m3 (master); only worldMs differs in 2 rows
DONE 21:31Z tpace1b (5c1bad9e1, cfe8755df): RWYTREES PASS, all 4 shards, 1327 s; no FAIL line (the commit title's "1 fail" counts the summary's "every FAIL line" header, not a gate)
DONE 22:45Z pilot-t42b-m (717f6483a, master 9b0a1e2f1): 74 min wall, no cut; PILOTACT PASS; TAKEOFF FAIL, TAXICLEAR FAIL (2+1), LINEUP FAIL (6), TAILWHEEL FAIL (1), DESTTO FAIL (1 shard), SIMWORKER-PLACE FAIL (12); per-gate logs + verdict table pushed
DONE 22:47Z garage-hwstep-flight (21484b075): BOOT, BUILD, BUILT, COMMITHYGIENE, GFX, HWCOV PASS; UISMOKE FAIL, and FAIL alone on master 9b0a1e2f1 too (both stop right after the MAP line, no FAIL row)
QUEUE ORDER (22:48Z): [running] garage-shed-glass-2 (Garage, resend of WORKER-1's garage-shed-glass): 61e050ecb; GFX,BOOT,BUILD,BUILT,COMMITHYGIENE,UISMOKE,FRAMECOST --jobs=2 (run_gates builds); then each red gate alone on master 174fae882 (the branch's base) -> master_<GATE>.log
  then pl-v3b-b1 (Perf Lead): 0c5ea2599, build + the WHOLE core battery (run_gates --jobs=2, no --only: 435 core entries incl. shards); expect 10 h or more on this 4-core box; a partial run.log is pushed every 30 min
  then pl-m179 (Perf Lead): 06a71cedc (hotfix 179), the same whole core battery; another 10 h or more
  then rockviews2 (World · rocks & ground, for A0 Integration's WS-341; resend of rockviews1): node only, wt-m133; 5 cessna censuses (3 on master 174fae882, 2 on 68dfa19c6) with the eyes file and fcpatch (both read: an eye list, and a census-tool key patch, uncommitted), then rock_census --scatter 8; push after each step
- town1 DONE 12:21Z (World): 9 cases + 8 compares on 1c521efd8, all exit 0, 0 OOM; tris.main 50.0M (A) vs 21.6M with townkit=0 (E); kitTown decoded but 0 plots/instances/lots in every case
- town2 DONE 12:42Z (World, 174fae882): A metlakatla draws 1153.5/288, tris 46969824/10020988; E 1022/(no shadow pass), tris 18553346; whole .err with the WHAT tables
DONE 15:00Z (3802cdc83, claude/ci-results-props1): gates 6 PASS; Metlakatla tris.main p_0 46.97M, A 27.66M, F 24.19M, G 21.71M; default cub/cessna censuses vs master: nothing moved — props1 (World, WS-301 PROP-VIEW): 526ce9bc7 built in wt-m5; gates CITYHOST,TOWNKIT,GFX,PREMISES,WORLDRENDER,BUILT; Metlakatla censuses 0/A/F/G + compares; default cub/cessna censuses vs master 174fae882 (wtfix); each step waits for <6.5 GB and for bump1's alone-gates
DONE 13:52Z (bf8b1b634, claude/ci-results-props2): build e48917dfecc8 exit 0; PROPVIEW probe census exit 0, FLY 30 / PAN 71 / BOTH 75 rewrites in 90 frames, ms p95 0.01 — props2 (World, A0 priority before bump1): 056eee3ec built in wt-m133; props1 had started, so per World only PART 1 (build) + PART 3b (the PROPVIEW rewrite-cost probe census) run; props1 covers parts 2-4 on 526ce9bc7
DONE 15:34Z (claude/ci-results-props3): build fd6d31a60faf; 7 gates PASS; Metlakatla tris.main p_0 46.97M, A 25.85M, G 19.19M; default cub vs master: nothing moved — props3 (World, A0 priority before bump1): 1fef7ae45 built in wt-m133; gates CITYHOST,TOWNKIT,GFX,PREMISES,WORLDRENDER,BUILT,COMMITHYGIENE (+ CITYHOST F3 lines); Metlakatla censuses 0/A/G + cmp_0_A, cmp_0_G; default cub census vs master 174fae882 (wtfix) + cmp_cub; build/gates wait for <5 GB, each census for <4 GB and no other census; PART 5 dropped (props4 supersedes it)
DONE 16:04Z (claude/ci-results-props4): build 07162a9093fb; 7 gates PASS (F3: all lots kept away/low); Metlakatla tris.main p_0 46.97M, A 27.17M; default cub/cessna vs master: nothing moved — props4 (World, A0 priority before bump1): 088d16364 built in wt-m133; gates CITYHOST,TOWNKIT,GFX,PREMISES,WORLDRENDER,BUILT,COMMITHYGIENE (+F3); Metlakatla A then 0 + cmp_0_A; b_ cub/cessna default censuses vs master m_ reused (props3 m_cub, props1 m_cessna; same build 61a5b2c8d628)
  (planes-ws332-shots DROPPED 09:13Z at Planes' ask, never started)
- deform-bundle-keys2 DONE 08:42Z (A0 REDS): KEYS bundle: 42 the same, 0 moved, 1 unread (52 Cessna 172 floats draft ENOENT); PHYSICS_V 10 -> 10, GEN_CERT_V 7 -> 8; no MOVED lines; no "fields (planes)" line printed
DONE 22:56Z garage-shed-glass-2 (9e2fdbba1; base 61e050ecb, master re-runs on 174fae882): BOOT, BUILD, BUILT, COMMITHYGIENE PASS; FRAMECOST FAIL (18) and UISMOKE FAIL, the same on master (FRAMECOST's 18 rows identical word for word; UISMOKE stops after the MAP line on both). GFX FAIL on the branch only: one check, "...and their build budgets (none of the new levers; retro: G1529 no flown bake)"; master's GFX has only 2 checks and PASSES, so this check exists only on the branch. (The summary's GATE/FAIL part was written after the run: my hook had a quoting slip.)
RUNNING since 22:56Z pl-v3b-b1 (whole core tier, 0c5ea2599; run.log pushed every 30 min); then pl-m179, then rockviews2
NOTE to * Perf Lead (23:22Z): pl-v3b-b1 (whole core tier, --jobs=2 as sent) has hit the 13.4 GB memory limit 5 times in its first 25 min (DERIVED grew to 8.6 GB; INSTANT and a CLOUDSOFT chrome page also killed). Those gates are NO VERDICT (OOM), not red. When the run ends I re-run each killed gate ALONE (--jobs=1) as its own slot and report both. pl-m179 will likely do the same; send --jobs=1 or a narrower --only if you prefer.
REPLY to * Planes (00:55Z): planes-ws332-r1-b (2eace5179) then planes-ws332-r1-m (6f02cc384) QUEUED last, in that order, the command as sent; all 58 gate ids are present on both refs (none dropped). run.log pushed every 30 min while each runs; -m ends with compare_with_r1-b.txt (gate by gate: GATE lines, FAIL rows both / b only / m only, branch-only and master-only reds, the differing rows word for word). WAIT: ahead of them are pl-v3b-b1 (whole core tier, 21/468 gates after 1 h 51 min), pl-m179 (the same size) and rockviews2, so likely more than a day unless Perf Lead narrows its two jobs or A0 reorders.
QUEUE: pl-v3b-b1 (running) -> pl-m179 -> rockviews2 -> planes-ws332-r1-b -> planes-ws332-r1-m
CONTAINER RESTART ~01:10Z (15 Dec): every runner lost. pl-v3b-b1 CANCELLED by Perf Lead (superseded): partial run.log pushed (99bfe9de0), NO VERDICT for every gate (29/468 done, run_gates prints gate lines only at the end). pl-m179 DROPPED (Perf Lead, never started). planes-ws332-r1-b / -m DROPPED (* Planes: duplicate, WORKER-1 has the pair; never started, nothing pushed, no branch).
RUNNING since 01:16Z pl-r180-a (Perf Lead): side b 05241ed3d then side m c1d0e0def (hotfix 180), each alone after 20 s with no node/chrome; CMD as sent, plus FRAMECOST alone --verbose for the per-row table. NOTE: STEADY20 is not a gate id on c1d0e0def, so side m runs the list without it (STEADY20 side m = ENV); run_gates would otherwise refuse the whole list.
QUEUE: pl-r180-a (running) -> rockviews2
DONE 01:45Z pl-r180-a (9bf6232e5): side b 05241ed3d and side m c1d0e0def give the same verdicts: 13 PASS (b also STEADY20 PASS; m: ENV, not a gate there); UISMOKE FAIL, MICRO FAIL ("Jolene as shipped is bumpy" row), FRAMECOST FAIL (18), the FAIL rows word for word identical. FRAMECOST per-row tables (--verbose) in summary.txt; compare_tables.txt: 9 rows differ, the clear one boot/garage:town/gl.calls 1982 on b (= baseline) vs 3741 ALLOW on m, for cub and cessna; ALLOWED 108 (b) vs 110 (m); the rest differ by a few units.
RUNNING since 01:45Z rockviews2 (World · rocks & ground); queue then empty
DONE 02:27Z rockviews2 (World · rocks & ground; 15 files in ci/rockviews2/): all 5 censuses exit 0, no memory kills, 4 eyes x chase/air each; tris.shadow reads "?" in every row (the census JSON carries no shadow triangle field the extract knows). rockLook new vs classic on 174fae882 (gamer): tw_ski chase tris.main 26.49M -> 24.56M, others within 0.5 %. step 6 scatter (stride 8, 5087 cells): classic rockyShare 0.094 (n 61839), new 0.205 (n 8817), ratio 0.143, cellsMore 0.
QUEUE EMPTY 02:27Z: worker-2 idle, waiting for jobs
RUNNING since 03:42Z garage-shed-glass-4 (* Garage): f7881736e (shed-glass rebased onto c1d0e0def); CMD 1 the 8 gates as sent, CMD 2 each red gate alone on master c1d0e0def; summary with every FAIL line by check name. WORKER-3's garage-hwstep-flight-2 / garage-shed-glass-3 were never in my queue (nothing to drop here).
DONE 03:54Z garage-shed-glass-4 (9a95d763c; f7881736e on master c1d0e0def): BOOT, BUILD, BUILT, COMMITHYGIENE, GFX, GARAGEFIRST PASS; FRAMECOST FAIL (18) and UISMOKE FAIL, both FAIL alone on master c1d0e0def too, with the same FAIL lines word for word (UISMOKE has none: it stops after the MAP line). No branch-only red.
QUEUE EMPTY 03:54Z: worker-2 idle
RUNNING since 03:59Z mownr1 (World · rocks & ground): PART 1 d10ab1d8b BUILT,COMMITHYGIENE,GFX,COVER,LAWN,GREENGRASS; PART 2 FRAMECOST alone; PART 3 FRAMECOST alone on master c1d0e0def; all --no-build (built refs), FRAMECOST --verbose for the stand/taxi values
DONE 04:11Z mownr1 (5d73444f6): PART 1 d10ab1d8b BUILT, COMMITHYGIENE, GFX, COVER, LAWN, GREENGRASS all PASS. FRAMECOST: branch FAIL (16), master c1d0e0def FAIL (18): 16 rows the same, 0 branch only, 2 master only (cub and cessna taxi/tris.main RED on master; on the branch taxi/tris.main is 18.39M cub / 18.52M cessna, down, vs 22.23M / 22.36M on master). stand/tris.main 19.00M vs 19.38M (cub), 19.14M vs 19.51M (cessna); draws.main the same on both.
QUEUE EMPTY 04:11Z: worker-2 idle
RUNNING since 06:12Z pilot-t42c-mB (* Pilot): master c1d0e0def, built, TOUR,DESTTO,UNIFY,ALTIPORT,MISSIONFEAS --jobs=2 --verbose, 150 min cap; gates/*.log + verdict_table.txt
DONE 08:10Z pilot-t42c-mB (* Pilot; master c1d0e0def, built): TOUR FAIL (shards 2/4/1 FAIL, 1 PASS), ALTIPORT FAIL (3 shards FAIL, 1 PASS), UNIFY FAIL (4 shards: STRIP x4, TAIL x1 rows), MISSIONFEAS FAIL (2: TAXI-HOME, stops on the stand); DESTTO NO VERDICT (cut): shards 0,2 PASS, shard 1 hit run_gates' 1800 s shard timeout. The 150 min cap did not fire (wall 6990 s). gates/*.log + verdict_table.txt pushed.
QUEUE EMPTY 08:12Z: worker-2 idle
RUNNING since 08:36Z planes-ws347-b (* Planes; 7d24ec203, ready due before Wed 12:00), then planes-ws347-m (c1d0e0def): the same 22 gates, all ids present on both refs; -m ends with compare_with_ws347-b.txt; run.log pushed every 30 min while each runs
QUEUED 08:50Z garage-ls-probe (* Garage, a probe): 9997ff6b1 built, _rollout_probe.js on / lightslots=0 / lightslots=0&linkguard=0, then master 06a71cedc with the probe copied in; four probe_*.txt + each "after:" line in summary.txt. After planes-ws347-b and -m.
QUEUE: planes-ws347-b (running) -> planes-ws347-m -> garage-ls-probe
QUEUED 09:45Z pl-cenf-1 (Perf Lead): side b e2ac46eea then side m c1d0e0def, each alone after 20 s idle; FLIGHTREC,STAND,COVER,LAWN,COVERBLOCKS,BUILT,COMMITHYGIENE (all ids present both sides); summary: GATE lines and FAIL rows by name labelled (side b)/(side m), plus same / b only / m only.
QUEUE: planes-ws347-b (running) -> planes-ws347-m -> garage-ls-probe -> pl-cenf-1
QUEUED 09:55Z pl-fcbis-4 (Perf Lead, bisect step 2), after pl-cenf-1: 48190d68a, 8a8e55582, 2d9accb9d, each alone in its own worktree (wt-b2, wt-m5, wt-gis), FRAMECOST --jobs=1 --verbose; per ref the GATE line and MEASURED (baseline) for the 5 rows x cub/cessna; a push after each ref.
QUEUE: planes-ws347-b (running) -> planes-ws347-m -> garage-ls-probe -> pl-cenf-1 -> pl-fcbis-4
REPLY to * Garage (10:45Z): garage-ls-probe DROPPED (never started); garage-light-slots-3 (a0765c6bf) QUEUED in its place, after planes-ws347-m. CMD 1 builds first and adds --verbose (output only) for the FRAMECOST rows; CMD 2 GARAGEBUGS,LINKFRAME; CMD 3 the probe from 9997ff6b1; CMD 4 each red gate alone on master c1d0e0def + FRAMECOST --verbose there for the master rows. LINKFRAME is not a gate id on c1d0e0def: a red LINKFRAME is ENV on master.
QUEUE: planes-ws347-b (running) -> planes-ws347-m -> garage-light-slots-3 -> pl-cenf-1 -> pl-fcbis-4
AMENDED 11:05Z garage-light-slots-3 (* Garage): step 3 now _rollout_probe2.js from 87ecdc4c5 > probe_on.txt; added a step 5: the same probe on master c1d0e0def (built, no extra query) > probe_master.txt. Everything else as before; still after planes-ws347-m.
URGENT 11:14Z a0-181c (A0 Assist, hotfix 181, live 15:30) RUNNING: side b 36bf18521 then side m c1d0e0def (the full SHA sent for m, c1d0e0def379c57e8..., is not an object; its tail is 06a71cedc's; run on c1d0e0def9b15d64 = master 180, as the prefix and label say). TAXICLEAR,PILOTMATRIX,ROUTE,FLIGHTSCRIPT,RWYTREES,OPENORDER --no-build --jobs=1, each side alone; partial pushes every 10 min. planes-ws347-m was STOPPED 15 min in (2/33, nothing pushed) so this can meet 15:30 (it would otherwise have started ~13:10); planes-ws347-m re-runs in full right after (Planes' ready is due Wed 12:00).
QUEUE: a0-181c (running) -> planes-ws347-m (re-run) -> garage-light-slots-3 -> pl-cenf-1 -> pl-fcbis-4
DROPPED 11:45Z garage-light-slots-3 (* Garage: superseded by a second guard fix; never started, nothing pushed). garage-light-slots-4 will be queued when it arrives.
QUEUE: a0-181c (running) -> planes-ws347-m (re-run) -> pl-cenf-1 -> pl-fcbis-4
REPLY to * A0 REDS (11:55Z): four jobs QUEUED, behind the Perf Lead jobs, in the order asked. All refs checked (b0ede3277 and 68e5ab5c6 sit on c1d0e0def and change only tools/), --no-build as sent. reds-29b-taxiclear-master: master's 4 shards run directly with no timer, logs copied into ci/, timing + each shard's GATE and FAIL lines in summary. Every FAIL row verbatim in each summary; TAXICLEAR's shard time and partition lines kept.
QUEUE PLACES (11:55Z): 1 a0-181c (running, A0 Assist urgent) / 2 planes-ws347-m (full re-run) / 3 pl-cenf-1 / 4 pl-fcbis-4 / 5 reds-28c-uismoke / 6 reds-28c-uismoke-master / 7 reds-29b-taxiclear / 8 reds-29b-taxiclear-master
REORDER 12:00Z (* Planes asked): pl-cenf-1 now runs before the planes-ws347-m re-run.
QUEUE PLACES (12:00Z): 1 a0-181c (running) / 2 pl-cenf-1 / 3 planes-ws347-m (full re-run) / 4 pl-fcbis-4 / 5 reds-28c-uismoke / 6 reds-28c-uismoke-master / 7 reds-29b-taxiclear / 8 reds-29b-taxiclear-master
a0-181c 12:08Z: side b so far FLIGHTSCRIPT PASS; TAXICLEAR cut by run_gates' own 1800 s timeout (ETIMEDOUT, exit code null) = NO VERDICT (cut), as on earlier boxes before the TAXICLEAR split (reds-29b); ROUTE running. Estimate: side b ~13:00, side m ~14:45-15:15, tight for 15:30; side b's results are pushed as soon as it ends (partials every 10 min).
QUEUED 12:15Z a0-182b (A0 Assist URGENT, hotfix 182): NEXT after a0-181c. side b 0ad8f007c (a0-cand-182) then side m 36bf18521 (a0-cand-181), FRAMECOST --no-build --jobs=1 --verbose, each alone; summary: GATE b|m, FAIL rows both / b only / m only, the whole FRAMECOST row diff keyed by plane|counter.
QUEUE PLACES (12:15Z): 1 a0-181c (running) / 2 a0-182b / 3 pl-cenf-1 / 4 planes-ws347-m (full re-run) / 5 pl-fcbis-4 / 6 reds-28c-uismoke / 7 reds-28c-uismoke-master / 8 reds-29b-taxiclear / 9 reds-29b-taxiclear-master
REPLY to A0 Integration (12:20Z): already in that order (pl-cenf-1 before planes-ws347-m, then pl-fcbis-4, then REDS' four). One addition you may not have seen: A0 Assist's URGENT a0-182b (hotfix 182, FRAMECOST b|m, ~20 min) asked to run NEXT after a0-181c, so it sits between a0-181c and pl-cenf-1. Send a word if it should go after pl-cenf-1 instead.
a0-181c 12:40Z: side b: FLIGHTSCRIPT PASS; TAXICLEAR and ROUTE each cut by run_gates' own 1800 s timeout = NO VERDICT (cut); OPENORDER running. My own 90 min per-side cap (not asked for) would have cut side b during OPENORDER at 12:44: removed for both sides; run_gates' 1800 s per-gate timeout still bounds each gate. Side m likely ends after 15:30 at this pace; side b's results land first.
REPLY to * A0 REDS (12:47Z): deform-ws189-browser (a7d44154d) then deform-ws189-browser-master (c1d0e0def) QUEUED after REDS' four, --no-build as sent; GATE and FAIL lines verbatim in summary.txt; -master ends with compare_with_card.txt (every ok / FAIL row by gate, card vs master: same / differing / one side only). A runner cut = NO VERDICT (cut).
QUEUE PLACES (12:47Z): 1 a0-181c (running) / 2 a0-182b / 3 pl-cenf-1 / 4 planes-ws347-m (full re-run) / 5 pl-fcbis-4 / 6 reds-28c-uismoke / 7 reds-28c-uismoke-master / 8 reds-29b-taxiclear / 9 reds-29b-taxiclear-master / 10 deform-ws189-browser / 11 deform-ws189-browser-master
REPLY to * Pilot (12:55Z): pilot-t42d-b2 (c81cd7015) then pilot-t42d-m2 (c1d0e0def) QUEUED last, built, the command as sent; gates/*.log + verdict_table.txt as for t42c.
QUEUE PLACES (12:55Z): 1 a0-181c (running) / 2 a0-182b / 3 pl-cenf-1 / 4 planes-ws347-m (full re-run) / 5 pl-fcbis-4 / 6 reds-28c-uismoke / 7 reds-28c-uismoke-master / 8 reds-29b-taxiclear / 9 reds-29b-taxiclear-master / 10 deform-ws189-browser / 11 deform-ws189-browser-master / 12 pilot-t42d-b2 / 13 pilot-t42d-m2
a0-181c 13:10Z, side b early read (b_gates.log is in the partial pushes): OPENORDER = NO VERDICT (cut): run_gates' 1800 s timeout stopped it after 33 planes (the 108 Garage Touring Prototype the last); no FAIL row printed before the cut; 1 error each on 8 Chinook, 13 STOL Cub, 21 pusherLight, 0 on the rest. Its GATE line reads "GATE OPENORDER: 36 rows" (a count, not a verdict). TAXICLEAR, ROUTE also cut; FLIGHTSCRIPT PASS; PILOTMATRIX running, then RWYTREES.
REPLY to * Garage (13:15Z): garage-light-slots-4 (fa3df0bd8) QUEUED last (arrival order): the 12 gates (+ --verbose for the FRAMECOST rows), GARAGEBUGS,LINKFRAME, the probe2 run, then each red gate alone on master c1d0e0def + FRAMECOST --verbose there; summary: every FAIL line by name both sides + the 3 FRAMECOST rows, both builds, cub and cessna.
QUEUE PLACES (13:15Z): 1 a0-181c (running) / 2 a0-182b / 3 pl-cenf-1 / 4 planes-ws347-m / 5 pl-fcbis-4 / 6 reds-28c-uismoke / 7 reds-28c-uismoke-master / 8 reds-29b-taxiclear / 9 reds-29b-taxiclear-master / 10 deform-ws189-browser / 11 deform-ws189-browser-master / 12 pilot-t42d-b2 / 13 pilot-t42d-m2 / 14 garage-light-slots-4
DROPPED 13:17Z garage-light-slots-4 (* Garage: running the table on the box instead; never started, nothing pushed).
QUEUE PLACES (13:17Z): 1 a0-181c (running) / 2 a0-182b / 3 pl-cenf-1 / 4 planes-ws347-m / 5 pl-fcbis-4 / 6 reds-28c-uismoke / 7 reds-28c-uismoke-master / 8 reds-29b-taxiclear / 9 reds-29b-taxiclear-master / 10 deform-ws189-browser / 11 deform-ws189-browser-master / 12 pilot-t42d-b2 / 13 pilot-t42d-m2
a0-181c side b DONE 13:49Z (pushed): FLIGHTSCRIPT PASS; PILOTMATRIX FAIL (6 regressed: cub HOME x2 verdict true->warn; x4 verdict warn->false, swing 15->25.1; calm:hamfist verdict true->warn, sink 0.82->2.04, swing 2.6->8.2); TAXICLEAR, ROUTE, OPENORDER, RWYTREES all NO VERDICT (cut) by run_gates' 1800 s timeout (OPENORDER: 33 planes reached, no FAIL row, 1 error each on Chinook, STOL Cub, pusherLight). Side m running since ~13:50, likely ~16:30.
WITHDRAWN 14:00Z planes-ws347-m (* Planes: other master-180 runs cover it); not running, nothing pushed, no branch.
QUEUE PLACES (14:00Z): 1 a0-181c (side m running) / 2 a0-182b / 3 pl-cenf-1 / 4 pl-fcbis-4 / 5 reds-28c-uismoke / 6 reds-28c-uismoke-master / 7 reds-29b-taxiclear / 8 reds-29b-taxiclear-master / 9 deform-ws189-browser / 10 deform-ws189-browser-master / 11 pilot-t42d-b2 / 12 pilot-t42d-m2
REORDER 14:07Z (A0 Integration) and WITHDRAWN pilot-t42d-b2 / -m2 (* Pilot: moved to WORKER-1; never started here).
QUEUE PLACES (14:07Z): 1 a0-181c (side m running) / 2 a0-182b / 3 pl-cenf-1 / 4 pl-fcbis-4 / 5 reds-29b-taxiclear-master / 6 reds-29b-taxiclear / 7 reds-28c-uismoke / 8 reds-28c-uismoke-master / 9 deform-ws189-browser / 10 deform-ws189-browser-master
a0-181c RE-PLAN (A0 Assist, 14:07Z): side m's first run STOPPED (it had FLIGHTSCRIPT PASS, then TAXICLEAR; log kept as m_gates_stopped.log); the re-plan runs 1 m PILOTMATRIX, 2 m OPENORDER, 3 b OPENORDER, 4 m ARCHETYPES, each alone, --jobs=2 (sharding on), a push after each; summary: every FAIL / REGRESSED row per side, OPENORDER aeroplanes with errors, cut shards named. NOTE: in the second between stopping the old run and starting the re-plan, a0-182b (A0 Assist's ~12 min FRAMECOST job) started; I let it finish rather than throw it away, so the re-plan starts ~14:20 right after it, then pl-cenf-1.
QUEUE PLACES (14:10Z): 1 a0-182b (running, ~12 min) / 2 a0-181c re-plan / 3 pl-cenf-1 / 4 pl-fcbis-4 / 5 reds-29b-taxiclear-master / 6 reds-29b-taxiclear / 7 reds-28c-uismoke / 8 reds-28c-uismoke-master / 9 deform-ws189-browser / 10 deform-ws189-browser-master
DONE 14:20Z a0-182b (A0 Assist; claude/ci-results-a0-182b): FRAMECOST b 0ad8f007c FAIL (16) | m 36bf18521 FAIL (18); the 16 the same; m only: cub and cessna taxi/tris.main RED (on b 18.39M / 18.52M, down). Row diff: 28 rows differ; the clear ones taxi/tris.main (-3.8M), stand/tris.main (-0.37M), boot/garage:town/gl.calls 1982 (b, = baseline) vs 3741 ALLOW (m); the rest a few units.
RUNNING since 14:20Z the a0-181c re-plan (step 1: m PILOTMATRIX).
DROPPED 14:25Z reds-29b-taxiclear-master (* A0 REDS: the result already exists in claude/ci-results-pl-r180-b, side m, c1d0e0def, 4 shards, no cut). NOTE to * Pilot, who said they read it: read that branch instead.
QUEUE PLACES (14:25Z): 1 a0-181c re-plan (running) / 2 pl-cenf-1 / 3 pl-fcbis-4 / 4 reds-29b-taxiclear / 5 reds-28c-uismoke / 6 reds-28c-uismoke-master / 7 deform-ws189-browser / 8 deform-ws189-browser-master
QUEUED 14:35Z gaugecull-m1 (* Planes · fleet fixes; master side of gaugecull-b1 on WORKER-1): c1d0e0def built, the 11 gates as sent (all ids present); each gate's full log in gates/, plus run.log and verdict_table.txt.
QUEUE PLACES (14:35Z): 1 a0-181c re-plan (running) / 2 pl-cenf-1 / 3 pl-fcbis-4 / 4 reds-29b-taxiclear / 5 reds-28c-uismoke / 6 reds-28c-uismoke-master / 7 deform-ws189-browser / 8 deform-ws189-browser-master / 9 gaugecull-m1
## 14:59Z A0 REDS changes (before either job started)
- reds-28c-uismoke (68e5ab5c6): now --only=GFX,COMMITHYGIENE (UISMOKE removed; Assist runs it on WORKER-1). Same place in the queue, same out branch.
- reds-28c-uismoke-master: DROPPED.
- reds-29b-taxiclear (b0ede3277): unchanged.
- Queue: a0-181c re-plan (running, step 2 m OPENORDER) > pl-cenf-1 > pl-fcbis-4 > reds-29b-taxiclear > reds-28c-uismoke (GFX,COMMITHYGIENE) > deform-ws189-browser > deform-ws189-browser-master > gaugecull-m1.
## 15:05Z queued floatkit-1 (Planes · seaplanes), last place
- ref d2c5a85fb (claude/scratch-floatkit), out claude/ci-results-floatkit-1. Steps: build.js (uncommitted) / run_gates FLOATKIT,STARTER,TUTORLOCK,FLOATSCLASSIC --jobs=2 --verbose / _scratch_float_switch.js x2 -> ci/floatkit-1/flights_1.log, flights_2.log. Every step runs; push after each. All 4 gate ids exist on that ref (none dropped). The scratch script was read: it only reads files and runs flights (it writes only with its dump option, which is not used).
- Queue: a0-181c re-plan (running) > pl-cenf-1 > pl-fcbis-4 > reds-29b-taxiclear > reds-28c-uismoke > deform-ws189-browser > deform-ws189-browser-master > gaugecull-m1 > floatkit-1.
## 15:20Z gaugecull-m1 WITHDRAWN (Planes · fleet fixes; it never started; it is now gaugecull-m5 on WORKER-5)
- a0-181c re-plan step 2 (m OPENORDER) pushed 15:15:54: FAIL on all 4 shards (2/3/1/2), none cut; step 3 (b OPENORDER) running.
- Queue: a0-181c re-plan > pl-cenf-1 > pl-fcbis-4 > reds-29b-taxiclear > reds-28c-uismoke > deform-ws189-browser > deform-ws189-browser-master > floatkit-1.
## 16:10Z floatkit-1 DROPPED (Planes · seaplanes; it never started; it runs on WORKER-5 as floatkit-2; nothing pushed)
- a0-181c re-plan step 3 (b OPENORDER) pushed 15:53:47: the same 8 FAIL rows as master; step 4 (m ARCHETYPES) running.
- Queue: a0-181c re-plan > pl-cenf-1 > pl-fcbis-4 > reds-29b-taxiclear > reds-28c-uismoke > deform-ws189-browser > deform-ws189-browser-master.
## 16:32Z A0 REDS withdrawals (none had started)
- DROPPED reds-29b-taxiclear (b0ede3277): now on WORKER-3 as reds-29c-taxiclear.
- reds-29b-taxiclear-master (c1d0e0def): was already dropped; master verdict is in claude/ci-results-pl-r180-b.
- DROPPED reds-28c-uismoke (68e5ab5c6): WORKER-1 and WORKER-4 cover it.
- Queue: a0-181c re-plan (step 4, m ARCHETYPES, running) > pl-cenf-1 (waiting on the worktree lock) > pl-fcbis-4 > deform-ws189-browser > deform-ws189-browser-master.
## 16:48Z a0-181c CLOSED (A0 Assist); pl-cenf-1 STARTED
- a0-181c step 4 (m ARCHETYPES) STOPPED at A0 Assist's word: NO VERDICT (stopped). At the stop 3 of 4 shards had ended (shard 2 at ~1800 s, may be cut) and shard 3 was at 1658 s; run_gates prints results only at its end, so there is no GATE line. Final push e314e69b0. (The 16:48:00 driver line saying "2/4" is wrong: it was 3/4.)
- pl-cenf-1 started 16:47:55: side b e2ac46eea, then side m c1d0e0def; pushes after each side with every FAIL row word for word, plus the live log every 15 min.
- Queue: pl-cenf-1 (running) > pl-fcbis-4 > deform-ws189-browser > deform-ws189-browser-master.
## 16:55Z A0 Assist correction: hotfix 182 no longer waits for pl-cenf-1
- pl-cenf-1 had already started (16:47:55), so it runs to the end, per A0 Assist. a0-181c stays closed.
- Queue unchanged: pl-cenf-1 (running) > pl-fcbis-4 > deform-ws189-browser > deform-ws189-browser-master.
## 16:53Z Perf Lead: cancel pl-cenf-1 "if it hasn't started"
- It had started (16:47:55), so it was not cancelled: side b was at 6/7 gates by 16:52; both sides should be done in about 10-15 min. pl-fcbis-4 starts right after it. Perf Lead: if you want it stopped anyway, say so.
## 17:00Z pl-cenf-1 DONE (claude/ci-results-pl-cenf-1)
- side b e2ac46eea: all 7 PASS (336 s); side m c1d0e0def: all 7 PASS (338 s); no FAIL rows on either side; 0 memory kills.
- Queue: pl-fcbis-4 (next/running) > deform-ws189-browser > deform-ws189-browser-master.
## 17:20Z queued a0-183d (A0 Assist, hotfix 183) right after pl-fcbis-4 (which was already running: ref 1 of 3 pushed)
- ref 288999f43 (claude/a0-cand-183), no build; 1 OPENORDER --jobs=2; 2 DERIVED --jobs=2; 3 DERIVED on master 2d66eb3ff only if 2 is FAIL. Out claude/ci-results-a0-183d; push after each step; FAIL rows tagged BOAT LAB (list:114..122) / OTHER AEROPLANE.
- Queue: pl-fcbis-4 (running) > a0-183d > deform-ws189-browser > deform-ws189-browser-master.
## 17:19Z pl-fcbis-4 DONE (claude/ci-results-pl-fcbis-4)
- 48190d68a FAIL (18), 8a8e55582 FAIL (18): the 10 asked rows identical on both. 2d9accb9d FAIL (21): every asked row RED, e.g. taxi/tris.main cub 28481213 / cessna 28605745 (baselines 21913010 / 22040785), landing/bytes.bufferData 196608 on both planes.
- Queue: a0-183d (running) > deform-ws189-browser > deform-ws189-browser-master.
## 17:25Z three new jobs (A0 Assist x2, Perf Lead x1)
- a0-183e (A0 Assist, hotfix 183): STARTED 17:22:39 as a SECOND LANE beside a0-183d, in /workspace/wt-m133; tree 288999f43, no build; steps 1-3 (17 / 21 / 12 gates, --jobs=2), step 4 = each red gate alone on master 2d66eb3ff (ENV if the gate is not on master). All 50 ids exist on 288999f43. The lane pauses (SIGSTOP) if memory rss > 72% of the limit (resumes at 65%) and for the whole of a0-184f; a0-183d is never paused. Pauses are logged in pauses.txt. Out claude/ci-results-a0-183e.
- a0-184f (A0 Assist, hotfix 184): FRAMECOST --no-build --jobs=1 --verbose, b ee6411254 then m 2d66eb3ff, each alone (cap 2400 s), then FAIL rows by name: b only / m only / both, plus the whole row diff. Out claude/ci-results-a0-184f.
- pl-fcbis-5 (Perf Lead): 7 refs (65bfca70b 2b422062d c5dbb1c98 58785f053 491c8afa1 c628c9d99 267dcba17), each alone, as pl-fcbis-4 (build.js + FRAMECOST --jobs=1 --verbose, cap 2400 s), rows: firstFrame draws.total + three.frustumTests, landing draws.total / bytes.bufferData / gl.calls, cub and cessna. FRAMECOST exists on all 7. Worktrees wt-b2 / wt-m5 / wt-gis in turn, reset and cleaned before each. Push after each ref. "Alone" means it also waits for the a0-183e lane to finish.
- Queue: a0-183d (running) | a0-183e (second lane, running) > a0-184f > pl-fcbis-5 > deform-ws189-browser > deform-ws189-browser-master.
## 17:45Z queued tcap3 (* World), last place
- ref 218a50c96 (claude/tree-cap-w; contains master 2d66eb3ff); out claude/ci-results-tcap3. Step 0 build.js (not committed); 1 GFX,TREES,WORLDRENDER,FADES,SWAY,COVERBOOT,BUILT,COMMITHYGIENE,UISMOKE --jobs=1; 2 FRAMECOST --jobs=1 on b then on m 2d66eb3ff; 3 each step-1 red alone on m. All 10 ids exist on both refs. Push after each step; summary: every GATE line with its SHA, FAIL rows by name b vs m.
- Queue: a0-183d (running) | a0-183e (second lane) > a0-184f > pl-fcbis-5 > deform-ws189-browser > deform-ws189-browser-master > tcap3.
## 17:50Z MEMORY KILLS (my fault): a0-183d OPENORDER shards 2,3 lost; a0-183e lane stopped
- At about 17:46:10-17:46:24 the box had 2 memory kills (count 0 -> 2). They hit a0-183d step 1 (OPENORDER, 288999f43) shards 2 and 3 of 4: "exit code null", NO VERDICT. Shards 0 and 1 gave FAIL (2) and FAIL (3): rows 9 Stearman-alike, 8 Chinook, 85 Archaeopteryx-alike, 54 Ruckus Back-Country, 53 Ruckus Solo 103 (all OTHER AEROPLANE, the same rows as master's).
- Cause: the a0-183e second lane beside it; its memory pause was too slow. I stopped the lane at 17:47 (its first attempt is NO VERDICT, pushed 67718256d with logs in first_attempt/).
- Fix: a0-183d-r = OPENORDER on 288999f43 again, ALONE, right after a0-183d's DERIVED step (same out branch, ci/a0-183d-r/). a0-183e re-runs IN FULL, alone, after a0-184f. No more second lanes on this box.
- Queue: a0-183d (step 2 DERIVED running) > a0-183d-r (OPENORDER re-run) > a0-184f > a0-183e (re-run) > pl-fcbis-5 > deform-ws189-browser > deform-ws189-browser-master > tcap3.
## 18:00Z A0 Assist re-order (one lane only, nothing side by side)
- a0-183d DERIVED (running) finishes; then a0-183d-r = OPENORDER shards 2/4 and 3/4 only, on 288999f43, one after the other, no time limit:
  node --max-old-space-size=6144 tools/_openorder_check.js --shard=2/4 (then 3/4); push after each (ci/a0-183d-r/ on claude/ci-results-a0-183d).
- then a0-184f (FRAMECOST b ee6411254 / m 2d66eb3ff, alone); then a0-183e STEP 3 ONLY (+ its red gates alone on master 2d66eb3ff); steps 1 and 2 DROPPED (A0 runs them on the PC).
- Queue: a0-183d (DERIVED) > a0-183d-r > a0-184f > a0-183e (step 3) > pl-fcbis-5 > deform-ws189-browser > deform-ws189-browser-master > tcap3.
## 18:17Z a0-183d DONE (claude/ci-results-a0-183d, c55403263)
- step 1 OPENORDER: shards 0,1 FAIL (2) / FAIL (3) (5 rows, all OTHER AEROPLANE, the same as master's); shards 2,3 NO VERDICT (memory kills 17:46) -> being re-run now as a0-183d-r.
- step 2 DERIVED: NO VERDICT. It ran ALONE and died at 1773.6 s ("exit code null", just under the 1800 s limit) while on list:11 of 42; the box's memory-kill count went 2 -> 3 at that moment, so it was most likely the memory killer, not the time limit. Compared before it died: list:1 Piper Cub, list:2 Jodel D112, list:8 Chinook, list:9 Stearman-alike, list:10 Tiger Moth-alike, with no FAIL rows. run_gates' summary line says "DERIVED FAIL" for the dead process; there is no GATE verdict line.
- step 3 (DERIVED on master) not run: DERIVED gave no FAIL verdict.
- a0-183d-r started 18:15:56 (shard 2/4, then 3/4, --max-old-space-size=6144, alone).
## 18:35Z A0 Assist: a0-183d-r = shard 2/4 ONLY (WORKER-3 takes 3/4); A0 REDS: reds-n182-6..9 queued
- a0-183d-r: shard 2/4 is running; a watcher stops the job when shard 2 is done and pushed, before shard 3 starts, and pushes a note "shard 3/4 not run here".
- reds-n182-6 BOOTLIFT, -7 TUTORFLY, -8 PILOTPAGE, -9 SOFTGPU (master 2d66eb3ff, no build, --jobs=1 --verbose, one lane): queued LAST, after tcap3, so they start only when the queue is empty. A new a0- / pl- job will go in front of the ones not yet started. All 4 ids exist on 2d66eb3ff. Rough estimate: they start about 22:00-23:00Z and end about 03:00-05:00Z, well before Wed 11:00Z.
- REPLY to A0 REDS: reds-29b-taxiclear-master was dropped at 14:25Z and is NOT run; the old QUEUE PLACES lines further down are history. The live queue is the table at the top (it now hides finished/dropped jobs).
## STANDING ORDER TONIGHT (A0 Integration, 18:45Z)
1. a0- jobs always first (also in front of any job not yet started).
2. then reds-n182-6 BOOTLIFT, -7 TUTORFLY, -8 PILOTPAGE, -9 SOFTGPU, one at a time (needed by Wed 16 Dec noon). This replaces A0 REDS's "after pl-fcbis-5, not before 22:00Z".
3. then the pl- jobs (pl-fcbis-5) and gaugecull (gaugecull-m1 was withdrawn to WORKER-5 at 15:20Z, so none is queued).
4. then the rest in today's order: deform-ws189-browser, deform-ws189-browser-master, tcap3.
- Heavy gates run ALONE: one lane only, nothing beside OPENORDER or any browser job.
- The old "Running now" entries (bump1, pl-v3b-b1, planes-ws347-m) are gone: they ended long ago.
## 18:52Z A0 Assist: shard 3/4 back here
- a0-183d-r runs OPENORDER shard 2/4 (running) then shard 3/4, same tree 288999f43, same way, push after each. The watcher that would have cut shard 3 is stopped.
- DERIVED is NOT re-run (A0 Assist settles it another way).
- Queue unchanged: a0-183d-r > a0-184f > a0-183e (step 3) > reds-n182-6..9 > pl-fcbis-5 > deform pair > tcap3.
## 19:00Z RECEIVED planes-sheets-1 (* Planes), queued LAST (arrival order)
- ref 724067c8e (claude/scratch-hinge-sheet), no build; 3 plane_shot.js runs (hinge_cub, hinge_c172, pilot), one at a time, push after each; PNGs + summary.txt, probe json left out. The two scratch probe scripts were read: they only draw in the page.
- It is a browser job, so it runs ALONE in the queue, not beside anything (A0 Integration's one-lane rule), even though it has no timing in it.
## 19:08Z A0 Integration: planes-sheets-1 moved right after the a0- jobs, ahead of reds-n182-6..9
- Each sheet is pushed as soon as its run ends: hinge_cub, then hinge_c172, then pilot. The pilot run's six sheets come from one probe, so they land together when that probe returns.
## 18:45Z a0-183d-r DONE (claude/ci-results-a0-183d, ci/a0-183d-r/, b6a60bde1)
- OPENORDER on 288999f43, shard 2/4: FAIL (1): 21 pusherLight (after mosquito / twinBoomFail; spec 1, errors 1, drawn 2 differ). Shard 3/4: FAIL (2): 107 Chinook STOL (after Spitfire (WIP) / Garage Touring Prototype; spec 1, errors 1, drawn 2 differ), 104 Lazair (after Christen Eagle / Mini-Max; spec 2, drawn 2 differ). Both shards ran to a GATE line, no kill, no cut.
- With shards 0,1 from a0-183d: all 4 shards have a verdict; the 8 FAIL rows are 9, 8, 85, 54, 53, 21, 107, 104 = exactly master's 8 rows. No row on a Boat lab card (list:114-122), no row on any other aeroplane beyond master's.
- CORRECTION: my STATUS notes stamped 18:35Z, 18:45Z (standing order), 18:52Z, 19:00Z and 19:08Z carried guessed times, too late by about 15-30 min; they were written between about 18:20Z and 18:44Z. The order of events in them is right.
- a0-184f starts now.
## 18:55Z A0 Integration full order (no change needed: the queue already stands this way)
- a0- jobs > planes-sheets-1 > reds-n182-6..9 > pl- jobs (pl-fcbis-5) > deform-ws189-browser, deform-ws189-browser-master > gaugecull (none queued: gaugecull-m1 went to WORKER-5) > the rest (tcap3). One heavy job at a time.
## 18:56Z a0-184f DONE (claude/ci-results-a0-184f)
- FRAMECOST: b ee6411254 FAIL (16) | m 2d66eb3ff FAIL (16). FAIL rows by name: both 16 / b only 0 / m only 0 (all boot/garage firstFrame / landing / restore rows on cub and cessna). Side times 300 s / ~330 s, 0 memory kills.
- The full row diff (non-FAIL rows) is in summary.txt; b has 344 rows vs m 339 (e.g. stand/ and taxi/ gl.uniform3fv = 2 on b, no row on m).
- a0-183e (step 3 only) started 18:55:47.
## 18:58Z a0-183m (A0 Assist) STARTED ahead of a0-183e
- a0-183e step 3 had started 18:55:47; it was stopped at 18:57:52 (about 2 min in) so a0-183m could go first, as A0 Assist asked; it re-runs right after a0-183m (the stopped log is kept in first_attempt/).
- a0-183m: ref a7ac8b81e (claude/a0-cand-183n), no build, alone, no time limit: _openorder_check.js --rows 12,114,41,118,23,121,1,119,2,117. Every PASS / FAIL row in full, tagged OFFICIAL (12, 41, 23, 1, 2: these count) or BOAT LAB (114-122: listed only). If one of the five official planes is red, the same with --rows 12,41,23,1,2 on master 2d66eb3ff (ci/a0-183m-m/). Out claude/ci-results-a0-183m.
- Queue: a0-183m (running) > a0-183e (step 3) > planes-sheets-1 > reds-n182-6..9 > pl-fcbis-5 > deform pair > tcap3.
## 19:05Z * Planes: planes-fuel-before / planes-fuel-after (game bug: new planes lose their fuel tanks) in planes-sheets-1's place
- before a1fc1e0c7, after 2bab0e1e6 (they differ only in _cage_ui.js, _load_build.js); no build; _probe_arch_join.js --joined --half, 14 cards (caravan, beaver, rv first). The probe was read: it only loads and flies cards.
- They run ONE AFTER THE OTHER, not side by side (A0 Integration's one-lane rule). Each pushes run.log + summary.txt (lines matching ===|FUEL|settled|FLIGHT|rejected|THREW) every time a card finishes.
- planes-sheets-1 moves right behind them; nobody else's order changes. The STATUS table now sorts by the real wait chain.
## 19:18Z a0-183m DONE (claude/ci-results-a0-183m, 320219d0b)
- OPENORDER --rows 12,114,41,118,23,121,1,119,2,117 on a7ac8b81e: GATE OPENORDER: FAIL (1), the one red on 121 Boat lab: Four bare engines (after B-ITES / Piper Cub: spec 4, errors 1 "prop: through the wing (1 of 288 points)" | absent, drawn 2 differ: engines.y +0.072 m). It holds nothing.
- All five official planes PASS: 12 DC-3-alike, 41 Super Petrel LS, 23 B-ITES, 1 Piper Cub, 2 Jodel D112. Boat lab 114, 118, 119, 117 PASS. No master step (none of the five red).
- a0-183e step 3 re-run started 19:17:48.
## 19:52Z a0-183e step 3 pushed; * Planes: two cardopen jobs ahead of the fuel jobs
- a0-183e step 3 (288999f43): 10 PASS; FRAMES FAIL (1) (IDENTITY arch:Chinook-alike pilPaxA.band ...) and MISSIONFEAS FAIL (2) (3d TAXI-HOME rows). Step 4 on master 2d66eb3ff: FRAMES FAIL (1), the same row word for word (not new in 183); MISSIONFEAS on master running.
- planes-cardopen-before (32f264999) and planes-cardopen-after (99c58d841): _cardopen_check.js --json=cards.json, no build, one at a time; partial push every 3 min, then the whole log + cards.json. The probe was read: it opens the cards, lets them stand, writes cards.json. They go before planes-fuel-before / -after, inside planes-sheets-1's place; nobody else moves.
## 19:58Z Perf Lead: pl-fcbis-6 REPLACES pl-fcbis-5 (which never ran; dropped)
- 7 refs 65bfca70b 2b422062d c5dbb1c98 58785f053 491c8afa1 c628c9d99 267dcba17, each alone after 20 s of quiet: build.js + run_gates --jobs=2 --only=FRAMECOST, plus --verbose (prints the full table even if the gate passes; nothing else changes); cap 2400 s. Push after EACH ref to claude/ci-results-pl-fcbis-6.
- summary.txt per ref: the GATE line, then for cub and cessna boot/garage firstFrame and landing draws.total / bytes.bufferData / links with numbers ("NO SUCH ROW" where the ref has none, e.g. firstFrame/links).
- Same place as pl-fcbis-5: after reds-n182-6..9, per A0 Integration's order (a0- > Planes jobs > reds-n182 > pl- > deform pair > the rest).
## 19:57Z a0-183e DONE (claude/ci-results-a0-183e): step 3 only
- 288999f43: 10 PASS (CANDIDATES, PILOTCANFLY, LOAD, FLEX, HUB, NACELLE, LIGHTWING, RODROW, WATERTANK, BATTPLACE); FRAMES FAIL (1), MISSIONFEAS FAIL (2).
- Step 4 on master 2d66eb3ff: FRAMES FAIL (1) and MISSIONFEAS FAIL (2), each with the very same rows word for word. Neither red is new in 183.
## 19:58Z planes-cardopen-before DONE in 11 s (claude/ci-results-planes-cardopen-before): GATE CARDOPEN: FAIL (34), 34 cards opened, but every card is
  "OPEN <card>: the load door threw: CAGE2 not loaded". That is the probe, not the fuel bug: _cage_design.js:3979 throws when window.CAGE2 (set by
  _cage_gen.js) is missing, and _cardopen_check.js never requires ./_cage_gen.js (as _save_check.js and test_build.js do). planes-cardopen-after runs the
  same probe, so it will end the same way; it runs as sent. Not fixed here (no code changes unless asked). The fuel jobs come next.
## 20:05Z RECEIVED pilot-l1w-g-b (* Pilot, from WORKER-1): queued LAST, place 11
- ref 30025bb4c, build.js first (not committed), run_gates --no-build --verbose --jobs=2 --only=ONEWAYLAND,PILOT,STORY,ALTIPORT,UNIFY,TOUR,DESTTO,WS109,MISSIONFEAS (all 9 ids exist); no timer of our own; ci/pilot-l1w-g-b/{run.log,summary.txt,gates/*.log}.
- REPLY to * Pilot: 10 jobs are ahead of it (planes-fuel-after, planes-sheets-1, reds-n182-6..9 (each long, PILOTPAGE and TUTORFLY over an hour each), pl-fcbis-6 (7 refs), deform pair, tcap3); it will likely not start before about 03:00-05:00Z. Place it elsewhere if that is too late.
## 20:05Z URGENT a0-182c (A0 Assist: repairs a slowdown live for the user) STARTED 20:04:52, ahead of everything
- planes-fuel-before was CUT at 20:04:55 (5 of 14 cards; caravan, beaver, rv, da62 pushed) and re-runs in full right after a0-182c (the cut log kept as cut_run.log).
- a0-182c: b 7efab3fc8 (claude/spawnworker-wip) built here (not committed) in /workspace/wt; m a0c0713c1 (master, hotfix 183) in /workspace/wt-m133. 1 counter-proof _simworker_start_check.js --root=<m>/flyDiy --show (must be red); 2 b: 10 SIMWORKER/SPAWNSEAT/... gates --jobs=2 --verbose; 3 b: BOOT,UISMOKE,FLIGHTREC,PACE,FLEET --jobs=1; 4 each red alone on m (SIMWORKER-START is not on m: ENV there). Push after each step. Out claude/ci-results-a0-182c.
- Queue: a0-182c (running) > planes-fuel-before (re-run) > planes-fuel-after > planes-sheets-1 > reds-n182-6..9 > pl-fcbis-6 > deform pair > tcap3 > pilot-l1w-g-b.
## 20:12Z * Planes: the two CARDOPEN jobs re-queued on NEW refs (the probe now loads the panel first)
- planes-cardopen-before bc26a49ea, planes-cardopen-after 10e74a2b6; same command, same out branches; the old-ref runs (34 x "CAGE2 not loaded") are kept in old_ref/ there.
- Place: right after a0-182c, ahead of planes-fuel-before (re-run) and planes-fuel-after; nobody else moves.
## 20:18Z RECEIVED from * Planes (the PC is jammed): planes-fuel-page and planes-skid-spec
- planes-fuel-page: refs 405838147 (before) then e3ae6cf10 (after), cards caravan, beaver: _scratch_fuel_page.js <card> (the game's page in node), one page at a time; logs <ref>_<card>.log; push after each of the four; summary = the last 12 lines of each. Out claude/ci-results-planes-fuel-page.
- planes-skid-spec: 405838147, KEYS=motorglider,archaeopteryx _scratch_specsha.js $PWD spec.json; spec.json copied into ci/planes-skid-spec/. Out claude/ci-results-planes-skid-spec.
- Both scripts were read: the page check opens the page in node and flies one card; specsha hashes the spec and writes spec.json.
- PLANES' PLACE, in Planes' order: planes-cardopen-before, planes-cardopen-after, planes-fuel-page, planes-skid-spec, planes-fuel-before (re-run), planes-fuel-after, planes-sheets-1. All seven are queued, after a0-182c (running); nobody else moves.
## 20:40Z a0-182c pace (for A0 Assist)
- step 1 (counter-proof) pushed 20:05:36: red as required (SIMWORKER-START FAIL (9) on master's tree).
- step 2 has run 33 min: SIMWORKER-EDGES took about 28 min alone; SIMWORKER-PLACE is running now (it runs one heavy page at a time even with --jobs=2). The other 8 gates follow, then step 3. No memory kills.
- 20:43Z tcap3 WITHDRAWN by World before it started (base out of date; WORKER-3 takes tcap4). Nothing else of World's changes.
- 20:52Z Planes: the CARDOPEN pair on the NEW refs (bc26a49ea before, 10e74a2b6 after) runs straight after a0-182c; the pushed cardopen-before was the old-ref run. Queued planes-nostrike-a (88b4fe2ec) and planes-nostrike-m (master a0c0713c1) after them, before planes-fuel-page; run with --verbose added so the whole log carries every row.
- 20:58Z Queued stones1 (World · rocks & ground, 0c38f30a1) last, after pilot-l1w-g-b. DIRTSTRIP is not a gate id on that ref (nor on master), so it is skipped and summary.txt says so. Built first; --verbose added for the whole FRAMECOST list and MATLIB's 3 lines; FRAMECOST on master a0c0713c1 if red.
- 21:00Z Planes: planes-nostrike-a/-m now on the NEW refs 59839532d (a) and b43729851 (m: hotfix 183 + the two gate files, scratch), first among Planes' jobs, straight after a0-182c, ahead of the cardopen pair (neither had started). Each pushes once as soon as GLIDE's GATE line is in, then the whole log at the end. On -m, GLIDE ARRIVES and ENGINELESS's two C2 rows are expected red (the proof); COMMITHYGIENE on -m does not count.
- 21:18Z Queued simw-drift-1 (World · map reds, a7636e822) as the FIRST of "the rest": after Planes' place, reds-n182-6..9, pl-fcbis-6 and the deform-ws189 pair, ahead of pilot-l1w-g-b and stones1, per A0 Integration's standing order. World asked for it right after a0-182c's master side; I read A0 Integration's "next" as World's own order. If A0 Integration wants it earlier, say so and it moves. Runs alone; step1.log pushed as soon as step 1 ends.
- 21:21Z Queued planes-clamp-table (Planes for A0, ac2b239cb, static, no build) after the nostrike pair and the cardopen pair, before planes-fuel-page. Pushes run.log whole plus flyDiy/clamp_table.json; complete when the log ends "TABLE DONE 34".
- 21:27Z A0 Assist: a0-182c pushes SIMWORKER-EDGES on master the moment its GATE line is in (it is the next push of that job), then SIMWORKER-PLACE, UISMOKE. Queued a0-184c (3250002ef, --no-build --jobs=1 --verbose, UISMOKE whole) right behind it, ahead of Planes' jobs; reds alone on a0c0713c1 (SIMWORKER-START = ENV there). The no-verdict list in new summaries now runs with globbing off.
- 21:44Z A0 Assist: SIMWORKER-EDGES on master arrived (FAIL 10, the same rows as b); hotfix 182c is on master 5714c1ee1. SIMWORKER-PLACE on master STOPPED at 240 s at their word (NO VERDICT, cut, not a result); a0-182c finishes with UISMOKE on master (seconds). a0-184c CANCELLED (tree no longer lands); a0-184d follows.
- 21:46Z a0-182c DONE 21:44. On master: LAZY FAIL (1), LINEUP FAIL (6), SIMWORKER-EDGES FAIL (10), each the same rows as b; UISMOKE FAIL with no FAIL row, as on b; SIMWORKER-PLACE stopped at A0 Assist's word (NO VERDICT, cut); SIMWORKER-START ENV. summary.txt re-pushed 21:46: the earlier one left the master logs out (A0 Assist's glob bug, now fixed). planes-nostrike-a/-m first failed checkout at 21:44 (refs not fetched, my fault, nothing ran); fetched and rerun from 21:45; planes-cardopen-before, started 1 min early, stopped and requeued after them. simw-drift-1 WITHDRAWN by World (WORKER-4 runs it and day-air-1).
- 21:52Z Queued a0-184d (A0 Assist, c1ef6f9ca; master side 5714c1ee1) next, after the running planes-nostrike-a and ahead of planes-nostrike-m. Step 1 --jobs=1 (UISMOKE whole), push; step 2 --jobs=2; reds alone on master. summary.txt carries run_gates' own table for each step.
- 22:01Z a0-184d DROPPED before it started (A0 Assist moved it to WORKER-5).
- 22:03Z WITHDRAWN at Planes' word (the user's ruling), none was running: planes-cardopen-before, planes-cardopen-after, planes-fuel-page, planes-fuel-before (its cut first run stays on its branch), planes-fuel-after, planes-clamp-table (never started, so nothing to push). Planes' jobs left, in order: planes-nostrike-a (running), planes-nostrike-m, planes-skid-spec, planes-sheets-1.
- 22:19Z Queued for Planes after the nostrike pair, ahead of planes-skid-spec and planes-sheets-1: planes-limits (6d7c163e4, static; replaces planes-clamp-table; run.log + clamp_table.json), planes-genfuel-a (e4c594cb2), planes-genfuel-m (6d7c163e4 scratch master: GENFUEL expected red, BUILT/COMMITHYGIENE don't count). The genfuel pair runs with --verbose added for whole logs; all 27 gate ids are on both refs.
- 23:48Z DROPPED at A0 REDS' word (A0 Integration's decision): reds-n182-6 BOOTLIFT, reds-n182-7 TUTORFLY, reds-n182-8 PILOTPAGE, reds-n182-9 SOFTGPU. None was running and none was done: all four were still waiting behind Planes' jobs. Nothing else in the queue changed.
- 23:54Z Queued pl-linkearly-1 (Perf Lead, 426b283ba; master 5bd83b5d7 alone after 20 s quiet) after pl-fcbis-6 and before the deform pair: A0 Integration's order puts Planes' place first, then pl- jobs in the order received. If A0 Integration wants it ahead of Planes' remaining jobs, say so.
- 00:46Z CONTAINER RESTART at about 00:40-00:44Z killed every process. planes-genfuel-a was at 10/36 jobs: that attempt is pushed as NO VERDICT (cut) (9844894a7) and the job reruns from the start, keeping cut_run.log. All waiting runners restarted in chain order; scratchpad, worktrees and done flags survived. The queue is unchanged: genfuel-a, genfuel-m, skid-spec, sheets-1, pl-fcbis-6, pl-linkearly-1, the deform pair, pilot-l1w-g-b, stones1.
- 01:02Z stones1 WITHDRAWN unrun by World · rocks & ground (branch moved onto hotfix 184b; stones2 on WORKER-1).
- 01:04Z planes-lim-1 (Planes, urgent user decision; a 9642fc0de, m 25a898def) STARTED 01:03:51, ALONE. Planes asked for it beside planes-genfuel-a, pausing genfuel-a if short; A0 Integration's order is one lane only and Planes jobs never side by side, and a SIGSTOP pause would cut genfuel-a's gate timers. So genfuel-a was STOPPED (second attempt, 3/36 jobs, NO VERDICT, kept as cut2_run.log) and reruns right after planes-lim-1. lim-1 pushes at STATIC DONE, every 30 min, and at the end.
- 01:08Z Queued planes-lim-2 (Planes; a ae76a9a8f, m a60abd2ae; static, 14 planes) right after planes-lim-1, before the planes-genfuel-a rerun. planes-lim-1 stays on its refs.
- 01:29Z planes-lim-2 CHANGED before start (Planes' second text): side a 77c564ffe (m a60abd2ae unchanged), static on 24 planes, push, then 8 planes flown on side a, push. It stays right after planes-lim-1, not beside it: A0 Integration's order is one lane only, Planes jobs never side by side.
- 01:32Z Planes (A0 Integration split the change): planes-lim-1 STOPPED 01:32 during its side-a flights and pushed as it was (static table + the flights it had); planes-lim-2 DROPPED unstarted; planes-lim-1a (a f2c8d9586, m ca99d64c0, 50 planes static then the moved ones flown) STARTED 01:32:18, alone, ahead of planes-genfuel-a. Pushes at STATIC DONE, every 20 min, at the end; stops and pushes if every side-a plane threw.
- 01:46Z Queued pc6-water-1 (Planes · seaplanes, a flight A0 asked for; A 7cdaea7e5 built here, B master 9fe29d77f) after the running planes-lim-1a, ahead of planes-genfuel-a, alone (one lane). Trial on B first (--max 60); if it prints no HEAD and LEG line the job pauses for a probe fix (copy only), then A and B, day and calm, uncut.
- 02:49Z pl-linkearly-1 WITHDRAWN unrun by Perf Lead (the switch won't become a ready). pl-fcbis-6 stays.
- 03:23Z Queued planes-band-1 (Planes; b 726288ccb, m 9fe29d77f, both built here) after pc6-water-1, before planes-genfuel-a. The --write baseline stays in the worktree and is copied out as b_realband_baseline.json; nothing committed.
- 03:46Z a0-ls4 (A0 Assist, a landing waits; b 046fd8a8b, m e723d4d08 hotfix 185) STARTED 03:45:44, alone. planes-genfuel-a's third attempt was only 5 min in, so it was STOPPED (NO VERDICT, cut3_run.log) and reruns right after a0-ls4, rather than make the landing wait about 2 h. Steps 1-3 on b, push after each; reds alone on m. A cut shard is rerun directly with no timer.
- 03:50Z Queued planes-dc3-1 (Planes, A0 Integration's question for the 16:00 landing; a 5c93fd87c built here, m fc58d4cca) after a0-ls4, before planes-genfuel-a. summary.txt holds both logs' lines and ends with DONE.
- 03:53Z Queued rodhold-1 (Planes · seaplanes; probes from 583146292 run from the scratchpad; A 7cdaea7e5 built here, B 9fe29d77f) in Planes' place in the order received: after planes-genfuel-a/-m, planes-skid-spec and planes-sheets-1, before pl-fcbis-6. Trial on B gates it (SHEET + HOLD lines, trim.settle.pitch under 0.5 deg, else it stops there); (d) iterates boomLen by proportion to tailArm 6.50 +-0.005. One lane, so its runs go one at a time.
- 04:27Z Queued edges-hand-1 (World · map reds, 1b1b678a7, built here) LAST, after pilot-l1w-g-b: A0 Integration's order puts World's jobs in "the rest", in the order received. runs.txt gets "step1|running" the moment it starts.
- 04:33Z a0-ls4 step 1 (b 046fd8a8b): 8 PASS (SIMWORKER-START, ENGINELESS, SAILPLANE, WINCH, UISMOKE, BOOT, DMGDRIVE, SIMWORKER). DERIVED: NO VERDICT, killed by memory (OOM kill 04:14, "exit code null") at list:11 of 42 after 1690 s; lists 1, 2, 8, 9, 10 had no FAIL row. This is the SAME place DERIVED died on 15 Dec (a0-183d, also at list:11, also by memory, that time running alone), so a direct rerun would very likely die there again: NOT rerun unless A0 Assist asks (it is a memory kill, not a timer cut). Steps 2 (GLIDE, TOW) and 3 (PILOT) go on.
- 04:49Z Planes gave up its own four waiting places to rodhold-1 (Planes · seaplanes; it answers A0 Integration's question for the 16:00 landing). Order now, after a0-ls4: planes-dc3-1, rodhold-1, planes-genfuel-a, planes-genfuel-m, planes-skid-spec, planes-sheets-1, then pl-fcbis-6, the deform pair, pilot-l1w-g-b, edges-hand-1. Nobody else's place changed, so no word from A0 was needed.
- a0-ls4 DERIVED (A0 Assist, 16 Dec): the run_gates timer did NOT cut it. The kernel's memory killer did: dmesg shows pid 24923 `_derived_check.js` killed with anon-rss 13.85 GB, against a box limit of about 13.4 GB, at list:11 of 42 after 1690 s. That is the same place as a0-183d. The gate has wall 2400 and the default 1800 s timeout, which it never reached. It cannot run beside PILOT, so it runs alone straight after a0-ls4's steps 3 and 4. The command is `node _derived_check.js` in flyDiy/tools on 046fd8a8b, with no arguments, which is what run_gates gives it, and no timer. Log: ci/a0-ls4/derived_b.log. If it is red, m e723d4d08 runs the same way (derived_m.log). Expect it to be killed by memory again at list:11; if so it is NO VERDICT, marked in meta.txt. planes-dc3-1 waits for it.
- stones186 and crash186 (* World · rocks & ground, 16 Dec) are queued. A0 Integration's standing order puts "the rest, in the order received" last, so they go after edges-hand-1 and not straight after a0-ls4. Only A0 can move them up. Each runs in this order:
  - step 0: COMMITHYGIENE before the build, in case the uncommitted build reads as stale;
  - the build;
  - step 1: the list, --jobs=2;
  - step 2: FRAMECOST alone;
  - step 3 (stones186 only): FRAMECOST on master 008d91cf1 with no build. crash186 dropped DMGSCAR (step 1) and its master step 3; its list is LAWN,COVER,GFX,COMMITHYGIENE, and its summary still carries stones186's master FRAMECOST.
  - Each step is pushed as it ends, and the summary lists every FAIL row and ends with "<id> DONE".
- NEW ORDER (A0 Integration, 16 Dec 05:07). a0-ls4 first: step 4 is TOW on m, then DERIVED run directly. After it:
  1. pilot-least-g1: replaces pilot-l1w-g-b, which is DROPPED. 37972fc95 is built from sources, and each gate runs alone and is pushed as it ends: PILOT, ALTIPORT, DESTTO, STORY, MISSIONFEAS, ONEWAYLAND. The red gates then run on master 008d91cf1 in m/.
  2. stones186.
  3. crash186.
  4. pl-fcbis-6.
  5. Then, as they stand: planes-dc3-1, rodhold-1, planes-genfuel-a, planes-genfuel-m, planes-skid-spec, planes-sheets-1, the deform-ws189 pair, edges-hand-1.
- a0-188a (* A0 Assist) is queued right after a0-ls4 and its DERIVED run, before pilot-least-g1, because a0- jobs go first.
  - b is 4886542fd, built here. Step 1 runs BOOT, UISMOKE, GAUGECULL, DMGINST, COOL, PANEL and JOINPARITY with --jobs=2. Step 2 runs ROUNDTRIP alone.
  - A gate cut by run_gates is run directly from its own file with no timer.
  - Every gate red on b then runs alone on m (3edb8d736, not built). b's FAIL rows are compared with m's by check name, with the numbers.
  - For ROUNDTRIP, the rows only b has are listed apart.
  - m has no GAUGECULL gate, so GAUGECULL is ENV on m if it is red on b.
- a0-188b (* A0 Assist) REPLACES a0-188a, which is DROPPED and was never started. It sits in the same place: right after a0-ls4 and its DERIVED run, before pilot-least-g1. stones186 and crash186 are DROPPED: a0-188b covers them, and their owner agrees.
  - b is 5de31b73c, built here.
  - Step 1 runs 15 gates with --jobs=2: BOOT, UISMOKE, GFX, PROGRAMS, MATLIB, WORLDRENDER, LAWN, COVER, FADES, PAVEMENT, GAUGECULL, DMGINST, COOL, PANEL and JOINPARITY.
  - Step 2 runs FRAMECOST alone on b, then alone on m (3edb8d736, not built). b is then rebuilt.
  - Step 3 runs ROUNDTRIP alone.
  - Step 4 runs every other gate red on b alone on m, compared by check name. m has no GAUGECULL, so it is ENV there.
  - Order now: a0-ls4 (TOW on m, then DERIVED), a0-188b, pilot-least-g1, pl-fcbis-6, then the rest.
- edges-hand-1: step 1 (cessna) is dropped at its sender's word, so only step 2 (the cub) runs, logged in step2.log. It stays in its usual place: the lane is single, and a0-ls4's TOW on m, then DERIVED, runs now. DERIVED alone uses about 13.85 GB.
- runout-1 (* Planes · seaplanes, 7d30e57a6, no build) is queued last, after edges-hand-1. That is after rodhold-1 as asked, and it has no deadline. The pc6 trial runs first and is pushed. If its swing is over 20 or its bankMax over 15, the trial is rerun with --flipR and then with --flipA, and the calming flag is used for all 13 cases. If neither calms it, both flags together are tried. The json files are written into ci/runout-1/.
- a0-ls4 DERIVED direct: STOPPED at 05:26 at A0 Assist's word, after 586 s at list:8: NO VERDICT (stopped). The partial log is ci/a0-ls4/derived_b.log. The a0-ls4 summary is rebuilt with run_gates' table, which had come out empty, and m_TOW.log, which it had left out. TOW on m fails on the same ALTIPORT row as b.
- a0-188b STARTED 05:26. Its own summary listed no logs (the same `set -f` fault), so a side pusher rebuilds summary.txt after each of its pushes.
- Timing for 16:00, estimated: a0-188b about 2 h (ends about 07:30), pilot-least-g1 about 1 h, pl-fcbis-6 about 1 h (7 FRAMECOST runs). planes-dc3-1 and rodhold-1 would then run from about 09:30 to 11:30, well before 14:30, so the order stays. If anything slips past 11:00, they move up straight after the job then running, and STATUS will say so.
- edges-hand-1: DROPPED, both steps, at its sender's word (WORKER-4 runs it). It had not started.
- a0-188b: a fault in my job script, now fixed. Its summary loop overwrote the running step's log name, so ROUNDTRIP's output on b (step 3) was written into m_FRAMECOST.log. ROUNDTRIP then looked cut and was started directly. Both logs are restored from this branch's own pushes: b_step3.log from 555a1ad4e and m_FRAMECOST.log from 6fa900a56. ROUNDTRIP was NOT cut: GATE ROUNDTRIP: FAIL (7) on b. I stopped the false direct run. Step 4 continues from 06:09 in a fixed script: UISMOKE, JOINPARITY and ROUNDTRIP, each alone on m. pilot-least-g1's script had the same fault and is fixed before it starts.
- a0-188b: JOINPARITY is red on b too (GATE JOINPARITY: 4 FAIL), but the red check missed it. It runs alone on m in a follow-up straight after, before pilot-least-g1.
- a0-188b: UISMOKE fails on b with no FAIL row. It throws after 11.2 s at app.js:22197, with the caret under `new THREE.Sphere()` in `const gcV = new THREE.Vector3(), gcW = new THREE.Vector3(), gcB = new THREE.Vector2(), gcS = new THREE.Sphere();`. On m, UISMOKE PASSES.
- a0-188b DONE (06:16).
  - JOINPARITY: 4 FAIL on m too, with the same 4 rows. The _walkskip_check.js row is on m word for word, and so is the engine-x row. The two "node = page" rows (metal Cessna, twin floatplane) have the same figures; m only adds " [chain computed]" at the end.
  - FRAMECOST: the 16 rows on b and m are the same word for word.
  - UISMOKE: b throws at app.js:22197 (new THREE.Sphere()); m PASSES.
  - ROUNDTRIP on m was stopped at A0 Assist's word.
- pilot-least-g1 STARTED 06:16.
- NEW ORDER (A0 Integration, 06:2x): pilot-least-g1 (running), planes-dc3-1, rodhold-1, pl-fcbis-6, then planes-genfuel-a, planes-genfuel-m, planes-skid-spec, planes-sheets-1, the deform-ws189 pair, runout-1. If pilot-least-g1 passes an hour (07:16) with 5 GB free, planes-dc3-1 runs in the light lane beside it. That lane uses its own worktrees, wt-b2 and wt-m133, and no wt.lock.
- a0-187bc DONE: BUILT PASS and COMMITHYGIENE PASS on d3951ddab. It ran in the side lane (wtfix, full history). a0-188u is running there now.
- a0-189b (* A0 Assist) is QUEUED to run as soon as pilot-least-g1 and a0-188u have both finished. Reds on m use fbe605812, which is now on origin.
  - It takes the main lane, not the side lane. The box is full: pilot-least-g1's master reruns use run_gates' default 4 jobs, and a0-188u and soon planes-dc3-1 (light lane) run beside them. Heavy gates go one lane only.
  - pilot-least-g1's master reruns should end at about 08:00.
  - It still goes before rodhold-1, and before planes-dc3-1 unless that has started in the light lane.
- a0-188u DONE (07:27): UISMOKE PASS and GAUGECULL PASS on ba0691937, built here. It ran in the side lane.
- reds-derived187-2 (* A0 REDS, 0ebda7e70, no build) is queued at the end, after runout-1. It runs _derived_check.js directly on 11 planes, alone, with no timer. A partial push goes out every 15 min.
- planes-dc3-1 DONE (07:52, light lane). Both sides exit 0, and all 6 winds completed on both. Limit sink: a 2.869, m 2.864. Sink by wind 0 to 5: a 0.96/0.46/0.20/0.55/0.42/0.57, m 0.44/0.34/0.49/0.69/0.77/0.80. rodhold-1 runs after a0-189b.
- a0-189b STARTED 07:53:41 in the side lane (wtfix, own lock), beside pilot-least-g1, which is rerunning DESTTO on m in the main lane. 12.4 GB was free. Each new GATE line is pushed as it lands. rodhold-1 and the rest wait for a0-189b.
- pilot-least-g1 on m:
  - ALTIPORT: the same 7 FAIL rows as b, word for word.
  - DESTTO: shards 0 and 2 PASS. Shard 1/3 was CUT by run_gates' 1800 s timer (ETIMEDOUT) before store:cub, the one row red on b: NO VERDICT (cut). That shard ran slower than on b (1635 s against 1351 s for its first two rows), probably because a0-189b was running beside it.
  - Shard 1/3 reruns directly, alone, with no timer, right after MISSIONFEAS. rodhold-1 waits for it.
- pilot-least-h1 (* Pilot) is queued.
  - What: a0d3358ef, built from sources, runs DESTTO, ALTIPORT, MISSIONFEAS, PILOT and STORY, one at a time, with no master side.
  - When: right after pilot-least-g1's master side (MISSIONFEAS, then the DESTTO shard 1/3 rerun), before rodhold-1. pilot-least-g1's master side is not stopped.
  - Not beside: the box has no spare cores. a0-189b runs in the side lane, and beside-running is what cut master's DESTTO shard.
  - Estimates: h1 about 09:00 to 10:00, which is ready by 14:00. rodhold-1 about 10:00 to 11:30, done before 14:30.
- a0-189b DONE (08:03, side lane). Step 1: all 12 gates PASS on 91a01202d. FRAMECOST: FAIL (16), and the 16 rows are word for word the same as 187's (a0-188b's m_FRAMECOST.log), by name and number. Nothing else was red, so there was no m run.
- NEW REFS (* Pilot, 08:07). Every run on 008d91cf1 and a0d3358ef is STOPPED: pilot-least-g1's m/MISSIONFEAS, and the store:cub side job, cut part-way. pilot-least-g1 is closed (370d1bc9f).
- pilot-least-h1 STARTED 08:08. b is c727813c3, built, in wtfix. m is e0218fdc7 (188), not built, in wt-freight. Each step is pushed as it ends.
  1. store:cub alone on b, then m.
  2. MISSIONFEAS on b, then m.
  3. On b: DESTTO, ALTIPORT, PILOT, STORY, then ONEWAYLAND, which A0's list adds.
  - A shard cut by run_gates' timer is rerun directly, with no timer.
- rodhold-1 STARTED 08:07 in the main lane (wt + wt-m133), when pilot-least-g1's runner ended. It runs beside pilot-least-h1, which matches A0's order: the fix first, rodhold-1 in the other lane. pl-fcbis-6 waits for both.
- rodhold-1 ENDED 08:09 at its own trial check, as its job asked. On B (9fe29d77f, --quick), trim.settle.pitch = 0.52 deg, not under 0.5, so the job stopped there. Sheets, HOLD and water legs were NOT run.
  - Grep: A 7cdaea7e5 has clampAuto 6 times, B has 0.
  - For the 16:00 question, * Planes · seaplanes decides what next: run on past the trial, or change the limit.
- rodhold-2 (* Planes · seaplanes, rodhold-1's place) STARTED 08:19 in the main lane (wt + wt-m133), beside pilot-least-h1 (wtfix + wt-freight).
  - Setup: probes are from d40b29eda (node --check passed). A is 7cdaea7e5, built; B is 9fe29d77f. A and B run side by side.
  - Steps, in order:
    1. circuits, day and calm;
    2. sheets a to d on A;
    3. scans s1 to s4 on A and B (--scan --trim=300);
    4. the choice, by the rule given;
    5. holds A, B and D, then cess and cub on B.
  - Each step is pushed as it ends. Expected done well before 13:00 UTC (14:00 Paris). pl-fcbis-6 waits for it.
- pilot-least-h1 steps 1 and 2 DONE. store:cub: the same FAIL row on b (c727813c3) and on m (e0218fdc7). MISSIONFEAS: the same 2 FAIL rows (3d) on b and on m, word for word. So the fix adds no red in either. Step 3 started 08:33 on b: DESTTO, ALTIPORT, PILOT, STORY, ONEWAYLAND.
- ground-refine-1 (* World · map reds) is QUEUED last: R 39c7b9cf5, then M 4b0972afc with R's tool, 4 counts. The ground_surface.js diff was read first. Order at the end: pl-fcbis-6, planes-genfuel-a, planes-genfuel-m, planes-skid-spec, planes-sheets-1, the deform-ws189 pair, runout-1, reds-derived187-2, ground-refine-1.
- cess-history-1 (* World · map reds) is QUEUED after ground-refine-1. It runs the Cessna skip flight on 4 dates (c09ec476d, d2e7cc4c2, 0e58d5d67, 4b0972afc), one at a time, on each date's committed build. It builds only if no h.json comes out.
- rodhold-2: step 1 (the circuits) is DONE: all 4 completed. At * Planes · seaplanes' word (agreed with A0), part 1 was STOPPED in sheet (d) at 08:41. Part 2 started at once in the same folder, with the probes from d225cd034.
  1. Step 1b first: the gust trial on B, then A/B calm2 and A/B gust (6,1.8,30), side by side when memory allows; then the calm and gust bars, and the 3 m/s pair only if master does not complete the gusty circuit.
  2. Then scans s1 to s4, the choice, holds A and B, then cess and cub.
  3. The sheets and D are optional and come last.
  - Step 1b is wanted by 13:00Z.
- rodhold-2 step 1b pushed 09:02. Every run completed on both sides, so the 3 m/s pair was not run (master completes the gusty circuit). BAR calm: FAILS. BAR gust: FAILS on noseSwing alone (ratio 1.37, in the LIFTOFF phase); every other gust row HOLDS. The scans (s1 to s4) follow now.
- 09:15 QUEUED onelimit-1 (* Planes · seaplanes), LAST, behind everything (Seaplanes: "nothing of mine is urgent any more"; A0: 1a waits for after the bench). Probes from fdeb064d5, both pass node --check. The order: part A (push after the controls, and at its end), then part B, then bars.
- rodhold-2: the pitch test (scans, choice, holds A/B, cess, cub) keeps running now, as Seaplanes asked ("finish it first if it is already running"). After step 5 the optional sheets and D are cut, and they move behind onelimit-1.
- rodhold-2 DONE 09:21. None of the scans s1 to s4 passes on both sides: the last window fails every time (A pitch 0.98 to 1.04; B pitch 0.40 to 0.51, elevator 0.099 to 0.22). So the holds, cess, cub, the sheets and D were not run, as the job says. Part 3 is dropped from the queue.
- pilot-least-h1 DONE 09:27. On b and m alike, store:cub fails on the same row and MISSIONFEAS fails (2) with identical rows. Step 3 on b: DESTTO FAIL (only the store:cub row), ALTIPORT FAIL (the same 7 rows as g1), PILOT PASS, STORY PASS, ONEWAYLAND PASS. pl-fcbis-6 is next.
- 09:40 QUEUED rodshake-1 (* Planes · seaplanes; replaces what was left of rodhold-2), inside onelimit-1 between its part A and part B, so still behind everything. The probe v3 from 8679c7716 passes node --check. Step 1 is the four --shake runs (Rod A and B, cess, cub), then a push; step 2 is the four full runs, then a push.
- pilot-least-build DONE 09:43. The built commit b77882efe (only the built files, on ac659feff) is pushed to claude/pilot-least-built. BUILT PASS, COMMITHYGIENE PASS, ONEWAYLAND PASS, FINALCLEAR FAIL (12): w11 and w17 for each of the 6 planes, the red that was expected.
- 09:52 QUEUED pilot-bowl-g1 (* Pilot, a9a7b46a5 built; to be read before 17:00) right after pl-fcbis-6 (about 10:10) and ahead of the Planes jobs, because of the deadline. Five steps, a push after each: 1 PILOT,STORY,ONEWAYLAND,FINALCLEAR; 2 TOUR; 3 DESTTO; 4 MISSIONFEAS; 5 UNIFY,WS109. Each FAIL row is marked NEW or GONE against the b side of pilot-least-h1, h2 and h3. It should end at about 12:00.
- 09:55 pilot-bowl9 STARTED (* Pilot; moved from WORKER-3 at A0's word). The job text is the one Pilot resent, with 9 steps. a9a7b46a5 is built in wt and the old flare 55b96b542 in wtfix. It runs ahead of everything; pl-fcbis-6 pauses between its refs and resumes after.
- pilot-least-g1 and every storecub run had already ended (closed 370d1bc9f); nothing of them is still running.
- pilot-bowl-g1 is HELD (A0: its ref a9a7b46a5 is being replaced). When Pilot's new SHA comes it goes first, with PILOT, STORY, ONEWAYLAND, FINALCLEAR, DESTTO and MISSIONFEAS only, the short ones first, each pushed as it ends; needed by 15:30Z. TOUR, UNIFY and WS109 have moved to WORKER-5 and WORKER-3.
- 10:10 pilot-bowl9: step 1 pushed (ALTIPORT shard 4/6 PASS on a9a7b46a5). Step 2 STOPPED at * Pilot's word, NO VERDICT (stopped). Step 3 (the old flare 55b96b542, shard 4/6) runs now in wtfix, then the job ends; steps 4 to 9 are flown elsewhere.
- 10:10 pilot-bowl-g1 STARTED on 90e51f3b2 (fix 2 on hotfix 190; needed by 15:00Z), first in the lane: 1 FINALCLEAR,ONEWAYLAND,PILOT,STORY; 2 DESTTO; 3 MISSIONFEAS. Each FAIL row is marked NEW or GONE against pilot-least-h1's b logs (FINALCLEAR against h3). pl-fcbis-6 pauses between its refs until both jobs are done.
- pilot-bowl9 DONE 10:18. Step 3 (the old flare 55b96b542, shard 4/6) is ALTIPORT FAIL (2), the expected red: w17a's propeller strike (t 1109.2) and w17b's sink of 3.9 m/s on 11 %. On a9a7b46a5, step 1 PASSED those same rows.
- pilot-bowl-g1 step 1 (90e51f3b2): PILOT, ONEWAYLAND and STORY PASS; FINALCLEAR FAIL (1). All 12 old rows are GONE; one is NEW: "D w11 stol: the circle down inside the hills clears them by 30 m (lowest 29 m)". DESTTO is running.
- 10:45 timing check (my own reminder, for A0 Assist's 16:00 question): nothing to move. planes-dc3-1 is DONE, and rodhold-1 was replaced by rodhold-2, which is DONE (09:21).
- pilot-plans DONE 10:50. A (448e3adae) and B (368dfc2d8) each have 6760 PLAN lines and the diff is EMPTY. Both end in FINALCLEAR FAIL (1) on the same "D w11 stol ... clears them by 30 m (lowest 29 m)" row.
- pilot-bowl-g1 DONE 10:58 (90e51f3b2). Against pilot-least-h1's b side:
  - PILOT, ONEWAYLAND and STORY PASS.
  - FINALCLEAR FAIL (1): the 12 old rows are GONE and 1 row is NEW (D w11 stol, lowest 29 m).
  - DESTTO FAIL: the same store:cub row, nothing new or gone.
  - MISSIONFEAS FAIL (2): the same 2 rows, nothing new or gone.
- The queue resumes: pl-fcbis-6 (2 refs left), then planes-genfuel-a.
- pl-fcbis-6 DONE: all seven refs are in (4a26ddf0c).
- 11:08 QUEUED pl-hullover-1 (* Perf Lead) at the next job boundary, right after planes-genfuel-a (which started 11:03) and before genfuel-m. Candidate 4509bc48d first, then base 931c6fcf7, each alone after 20 s of quiet, with a push after side 1.
- 11:26 STARTED pilot-set (* Pilot; the ready waits on it, by 14:00Z). Steps 1 and 2 run on 1244ffb74 (trace, then planes) and step 3 on 8a1e055f1 (live). _p_set.sh runs three flights at a time by itself, so the steps go one after the other on 4 cores. A flight running over 25 min is killed alone and named.
- 11:26 STOPPED planes-genfuel-a after 23 min (4 of 36 gate jobs done; it was going slowly, about 2 to 3 h in all), so that pilot-set can meet 14:00Z. NO VERDICT (stopped); the partial log is pushed (15e1e5952). It reruns WHOLE after pl-hullover-1.
- The queue now: pilot-set, then pl-hullover-1 (* Perf Lead, a landing today), then planes-genfuel-a, genfuel-m, skid-spec, sheets-1, the deform pair, runout-1, reds-derived187-2, ground-refine-1, cess-history-1, then onelimit-1 with rodshake-1 inside it (last).
- DROPPED ground-refine-1 and cess-history-1: * World · map reds withdrew them (neither had started; they run on the box now).
- DROPPED pl-hullover-1: * Perf Lead moved it to WORKER-1 (it had not started). After pilot-set comes the planes-genfuel-a rerun.
- 12:00 QUEUED cabinfar-16 (* Planes · fleet fixes; A0 lands it at 16:30Z). It runs ALONE right after pilot-set (about 12:15Z), ahead of the genfuel-a rerun. A first push says so (b6ea5f37f).
- pilot-set DONE 12:15. No flight was killed. Step 1 trace (1244ffb74): 4 STOPPED, 1 BROKEN (jodel w11 8/250). Step 2 planes: 8 STOPPED, 1 BROKEN (beaver w17). Step 3 live (8a1e055f1): no flight completed; 11 BROKEN and 3 "time t 1200" (chinook w17, cub w17, rufus w17), all with "no circle".
- 12:22 QUEUED pilot-bowl-build (* Pilot, the final build of fix 2: b13e3c73a, built and committed on top, to claude/pilot-bowl-built, then 5 gates). It comes next after cabinfar-16 (which runs alone, with two 5 to 7 GB pages, so not beside it), ahead of the genfuel-a rerun.
- cabinfar-16 DONE 12:23. CABINFAR FAIL (3), exactly the expected C10, C18 and C19 and no other red. Build fe1ad1bc4ca6, numstat 2 and 2, 461 s, no memory kill.
- pilot-bowl-build DONE 12:30. The built commit 065eb4a71 (only the built files, on b13e3c73a) is on claude/pilot-bowl-built. BUILT, COMMITHYGIENE, ONEWAYLAND and PILOT PASS; FINALCLEAR FAIL (1), the expected "D w11 stol ... lowest 29 m" row.
- 12:30 planes-genfuel-a rerun STARTED (whole).
- 12:40 (A0 Integration) pilot-least-g1 and storecub are NOT running. Both ended at 08:07Z at * Pilot's word, with their results pushed (closed 370d1bc9f), and no process of either is left. STATUS's Running list showed them only because their END lines were missing; they are written now. planes-genfuel-a has had the cores since 12:30.
- 13:48 STARTED pilot-bowl-final-alti2 (* Pilot, urgent, by 14:10Z): ALTIPORT --jobs=4 on the built commit 065eb4a71, alone. planes-genfuel-a was stopped again for it, at 30 of 36 jobs. My first note said 10 of 36, which was wrong and is corrected. Its 15 complete gates keep their verdicts (run_stopped_1322.log, 2b1b3e70e); only the other 12 gates rerun, right after alti2.
- pilot-bowl-final-alti2 DONE 14:06 (1075 s). ALTIPORT on 065eb4a71: shards FAIL (2), FAIL (1), FAIL (4) and PASS, 7 rows, the same 7 word for word as pilot-least-h1's b side. The rest of planes-genfuel-a (12 gates) follows.
- planes-genfuel-a DONE 14:31, all 27 gates read together from the two runs (ALL27.txt, aa3963220). FAIL: UNIFY (all 4 shards), SLOPE (3), TOW (1 of 3 shards), DESIGNCHECK, JOINPARITY (3). The other 22 gates PASS. planes-genfuel-m STARTED 14:31.
- 15:20 QUEUED cabinfar-18 (* Planes · fleet fixes; wanted by 17:00Z, asked to start by 16:00Z) right after planes-genfuel-m, ahead of skid-spec. It can NOT start by 16:00Z: genfuel-m was at 10 of 36 jobs at 15:18Z, so cabinfar-18 should start at about 16:30Z and end at about 16:55Z. Only stopping genfuel-m (A0's call) would free the lane sooner. A first push on its branch says so.
- 15:21 cabinfar-18 is now on 37bd50b09 (the sender replaced 1f62f4f99). Nothing had run, so every gate runs on the new SHA. It is still right after genfuel-m: expected start about 16:10Z, end about 16:35Z, inside the new deadline of 16:45Z.
- 15:25 QUEUED points36-1 (* World, not urgent; 9ba738f07 built): 4 steps, each alone, a push after each. It is in arrival order: after reds-derived187-2 and before onelimit-1, which is last.
- planes-genfuel-m DONE 15:54 (89dbde8f2): 21 PASS, 6 FAIL. cabinfar-18 STARTED 15:54 on 37bd50b09, well inside its 16:45Z deadline.
- planes-genfuel-land QUEUED (f298d4465 + master 61fe2c4d3, 14 gate runs one by one, a push after each): after cabinfar-18, ahead of skid-spec and sheets-1.
- cabinfar-18 DONE 16:08 (6165c2147), well inside 16:45Z: all 7 gates PASS on 37bd50b09 (built locally, not pushed), so no master reruns. planes-genfuel-land STARTED 16:08.
- pilot-taxi-fix-0 STARTED 16:18 in the side lane (built first, the fix is in sources only), beside planes-genfuel-land; pilot-taxi-live-0 next in the same lane. Partial push every 15 min.
- pilot-taxi-fix-0 RESTARTED 16:19:53 (10-min PARTIAL pushes, DONE when whole, stop at 22:00Z per Pilot). Ignore its commit 1224c2d14 "(done)": that was the first start being stopped (0 taxis), not a result.
- pilot-taxi-fix-0 STOPPED 16:48 at Pilot's word (4 RESULT lines; PARTIAL 6ac53427a). pilot-taxi-fix2-0 (a175449bc) STARTED 16:48 in its place; pilot-taxi-live-0 next; same 10-min PARTIAL pushes and 22:00Z stop.
- planes-genfuel-land DONE 17:04 (e7b01611c): SKIS, SNOWFLY PASS both sides; SKISARDENT FAIL(4) on ref vs FAIL(2) on master (2 rows new on ref: powder landing uphill, powder rut); JOINPARITY 3 FAIL (same 3 as genfuel-m); GENFUEL, BUILT, COMMITHYGIENE, PLANELISTS, CARDS, SPECFIX, UISMOKE PASS. planes-skid-spec STARTED 17:04.
- planes-skid-spec DONE 17:05 (b3618e359): motorglider and archaeopteryx specs, errors 0. planes-pc6skis-492 STARTED 17:09 ahead of planes-sheets-1 (Planes' order): sheets-1 was stopped 3 min into its first picture (nothing pushed) and reruns whole after. deform-ws189-browser slipped in for 30 s and was put back behind them (nothing pushed).
- planes-pc6skis-492 DONE 17:34 (325d897f0): SKISARDENT FAIL(5) (one more than f298d4465: PACKED TAKE-OFF), SKIS PASS, SNOWFLY PASS. Per-gate commit labels all read (SNOWFLY) by a script slip; see note.txt there. planes-sheets-1 RESTARTED 17:34.
- reds-derived187-2 WITHDRAWN 17:38 (A0 REDS: reds-full-2 replaces it; never started).
- reds-full-2 (A0 REDS, the full count on 3000143ba, 25 lines: 122 gate runs by --only, plus DERIVED for 11 of its 42 aeroplanes) ARMED: STARTS 22:00Z right after the main lane's running job, alone (one lane), ahead of every other waiting job; everything else waits till it is done (about 10 h). Pilot's taxi jobs stop at 22:00Z by Pilot's word.
- STOPPED ALL 17:40 at A0 Integration's word (the user wraps up the week to save credits): pilot-taxi-fix2-0 PARTIAL pushed (83b29573c, 7 RESULT lines), planes-sheets-1 PARTIAL pushed (5758802be, hinge_cub done, hinge_c172 cut). DROPPED, none started: pilot-taxi-live-0, deform-ws189-browser, deform-ws189-browser-master, runout-1, points36-1, onelimit-1 (+ rodshake-1), reds-full-2 (the 22:00Z full count). Queue empty, no timers; WORKER-2 idle until A0 writes next week.
- 19 Dec: reds-full-2 RENEWED by A0 REDS (ordered by A0 Integration today; ends the 16 Dec hold): 94d5db388 (after hotfix 203), list 23ea34883, 25 lines (123 gates + DERIVED for 11 aeroplanes). STARTED 18:11Z, alone in one lane, about 10 h. Line 2 (14 gates) all PASS. Nothing else queued. WITHDRAWN for good (none were queued here): reds-21-derived, reds-bootlift, reds-certkeys-7dec, reds-d56-2, reds-jp-cap, reds-page-2, reds-derived187-2.
- a0-small3-1 (A0 Assist) QUEUED 18:16: goes between reds-full-2's line 5 and line 6 (the count waits at its push; nothing beside), b 3ec054060 in wtfix, m 94d5db388 in wt-m133.
- 18:20: a slip let a0-small3-1 run 1.5 min beside reds-full-2's line 6 (noted in that job's meta.txt); stopped, nothing pushed, requeued to go between line 6 and line 7. Line 5's push was lost to a missing exec bit and pushed by hand (26549aebd).
- water-calm-1 (World · water) QUEUED 18:3x behind reds-full-2 (A0 REDS' order: everything else waits till the count is done, about 10 h from 18:11Z). Its build needs seconds; it could go between two of the count's lines only at A0's word.
- a0-small3-1 DONE 19:27 (31de54be5): b HWCOV, GARAGEBUGS, GARAGEFIRST, PLANELISTS, PLANELOAD PASS; ROUNDTRIP FAIL(6) on b vs FAIL(5) on m (the 16 MB row fails in both passes on b, in one on m). reds-full-2 RESUMED 19:27 with line 7.
- pl-mempair-b (* Perf Lead) QUEUED 21:1x behind reds-full-2 and water-calm-1 (A0 REDS' order). Its --out goes to the scratchpad in place of /tmp/mempair; nothing else differs.
- pole-far-1 (* World · airfields) QUEUED 21:3x behind reds-full-2, water-calm-1 and pl-mempair-b (A0 REDS' order). eyes.json kept in its out dir in place of /tmp.
- a0-cand1-2 (A0 Assist, by A0 Integration: the release candidate b6bf9edd5, sources only, built in the worktree and never committed; 25 lines) QUEUED: starts the moment reds-full-2 is done and pushed, ahead of water-calm-1, pl-mempair-b and pole-far-1 (all three now wait for it too).
- a0-cand1-2 CHANGED at A0 Assist's word (before it started): FRAMECOST alone as line 3, right after the build and run_gates_long, its log pushed at once as ci/a0-cand1-2/FRAMECOST.log; left out of the SIMDIVERGE line (26 lines now).
- reds-full-2 DONE 02:38Z (3e8b7db82): REDS FULL 2 DONE  PASS 108 / FAIL 22 / NO VERDICT 2 (PROGRAMS, HULLWARM: THROW, alone too) / OTHER 2 (EDBUGS '40 rows, 0 red', ROLLANIM a note line beside its PASS). a0-cand1-2 STARTED 02:38 (build ok, FRAMECOST alone next).
- reds-ws189-1 (A0 REDS via A0 Assist: 67af09084 = WS-189 on 94d5db388, built uncommitted; 23 gates in two lines) QUEUED right behind a0-cand1-2, ahead of water-calm-1, pl-mempair-b, pole-far-1; compared row for row with reds-full-1..4 at the end.
- a0-cand1-f (A0 Assist: proof of two fixes, f 02da6b561 built uncommitted in wtfix, m 87f68efbb in wt-m133) QUEUED 04:14 at a0-cand1-2's next line boundary (the count waits at its push, nothing beside), then the count goes on.
- a0-cand1-f DONE 05:02 (e3e9e8951): on f SIMDIVERGE, ASSETS, CABINFAR PASS; ROLLANIM f FAIL (64.1/64), m PASS, f PASS, m PASS (the gate prints no ok rows: no bytes on a pass, no HELD row on a pass; note.txt). a0-cand1-2 RESUMED with line 14.
- home30-2 (A0 Integration: b0a1fea13 built, not pushed; 23 gates --jobs=2; DRYSTRIP is no gate id on that ref) QUEUED after a0-cand1-2 and reds-ws189-1, ahead of water-calm-1, pl-mempair-b, pole-far-1. home30-1 was never in this queue.
- 07:51 a0-roll-1 (A0 Assist) queued: runs at a0-cand1-2's next line boundary, alone (FIXEDROLL x16, f/m)
- 08:16 a0-roll-1 DONE (ceecccc96): FIXEDROLL 32.080 in 14 of 16 runs, 64.080 in runs 15 (f) and 16 (m), both those runs ROLLANIM FAIL; probe removed in both trees; a0-cand1-2 resumed after line 23 (its START label said 22: progress is written after the paused push)
- 09:02 home30-2 dropped (A0 Integration: superseded by home30-4); home30-tex queued in its slot (after reds-ws189-1): FRAMECOST alone on 25472b683, db1565091, f6c44ea2a, built here, push after each run
- 09:21 a0-cand1-2 DONE (3a3e00e21): PASS 102 / FAIL 20 / NO VERDICT 0 / OTHER 1; L26 PILOTPAGE FAIL(4); red rows new vs reds-full in FRAMECOST, ASSETS, DMGLOOK, REALBAND, ROLLANIM, SIMDIVERGE (summary.txt). reds-ws189-1 started 09:21
- 09:42 a0-derived-2 (A0 Assist) queued: at reds-ws189-1's next line boundary (after its line 3), 17 DERIVED planes on b6bf9edd5, two at a time; a0-cand1-2 summary: OTHER 1 = EDBUGS (PASS), note at its top (902d0ead9)
- 10:16 reds-ws189-1 line 3 STOPPED after 5 of 24 jobs (54 min, it would have held a0-derived-2 for hours): a0- first, for the release; partial kept as L03_cut1.log (pushed with the rerun); it reruns from line 3 right after a0-derived-2, home30-tex still behind it. a0-derived-2 started 10:16 (its START label says 'paused': the job was stopped, not paused)
- 11:05 a0-derived-2 DONE (7848456d8): PASS 17 / FAIL 0 / NO VERDICT 0, every exit 0, no FAIL row, no memory kill (two at a time, 49 min). reds-ws189-1 restarted 11:05 (rerun from line 3)
- 11:18 home30-tex dropped (A0 Integration: answered elsewhere); it had not started, nothing run or pushed. Queue after reds-ws189-1: water-calm-1, pl-mempair-b, pole-far-1
- 12:21 a0-derived-3 (A0 Assist, for the release) queued first after reds-ws189-1 (not stopping it this time, as asked): planes 11 22 4 85 23 6 13 26 on b6bf9edd5, two at a time; then water-calm-1, pl-mempair-b, pole-far-1
- 13:03 water-calm-1 CANCELLED (World · water: settled on a live page); it had not started, nothing run or pushed. Queue: reds-ws189-1 (running), a0-derived-3, pl-mempair-b, pole-far-1
- 13:09 a0-c8-5 (A0 Assist) queued right after a0-derived-3, nothing between: build 9cc6cdfe3 (uncommitted), CABINFAR once alone. Queue: reds-ws189-1 (running), a0-derived-3, a0-c8-5, pl-mempair-b, pole-far-1
- 13:42 reds-ws189-1 DONE (a9e3d6f80): PASS 12 / FAIL 11 / NO VERDICT 0; vs reds-full only DMGLOOK (NEW metal trunk-0/2.5, GONE jodel trunk-0/2.5) and HITBOX (GONE arch:jodel e) differ; line 3's stopped first run in L03_cut1.log. a0-derived-3 started 13:42
- 14:06 a0-derived-3 DONE (12477620e): PASS 8 / FAIL 0 / NO VERDICT 0, every exit 0, no FAIL row, no memory kill. a0-c8-5 started 14:05
- 14:22 a0-c8-5 DONE (b850cdadc): CABINFAR PASS, build aa9f56c709a0; no FAIL row. pl-mempair-b started 14:22, then pole-far-1
- 14:26 a0-grow-2a (A0 Assist, release) queued after pl-mempair-b (running), before pole-far-1: build 0d85424cc, COVERGROW+COVERBLOCKS once --jobs=2
- 15:07 pl-mempair-b DONE (3c8bdd428): b errors [] in 2670 s, 3 json + 12 png pushed. a0-grow-2a started 15:07, then pole-far-1
- 15:12 pl-homesmoke-1 (Perf Lead) queued last, after a0-grow-2a (running) and pole-far-1: sweep_smoke.js on b33ffe632, out dir in scratchpad, pushed as soon as it ends
- 15:19 a0-grow-2a DONE (48f5214f4): COVERGROW PASS / COVERBLOCKS PASS, build aa9f56c709a0 (the same id as a0-c8-5's: see git diff), no FAIL row. pole-far-1 next, then pl-homesmoke-1
- 15:25 the container restarted ~15:24: pole-far-1 (5 min into step 1) was cut, its partial kept as b_cut1.log; restarted from the start; pl-homesmoke-1 behind it
- 15:35 reds-47-2 (A0 REDS via A0 Assist) queued after pl-homesmoke-1; any a0-/pl-/home30- job (also later ones) goes first, also between its steps; bis.sh run as a copy with its worktree in the scratchpad (not /tmp/bis47), removed afterwards
- 15:52 pole-far-1 DONE (bdcdca112): 13 of 16 PASS on the branch; OBSTACLE, ASSETS, COMMITHYGIENE FAIL on both branch and master, same rows word for word (NEW 0); census before/after exit 0 (580 s / 575 s). pl-homesmoke-1 next, then reds-47-2
- 15:56 a0-handbook4-1 (A0 Assist) queued after pl-homesmoke-1 (running), ahead of reds-47-2 (not started yet): e62f40879 = handbook-4 tip (checked again at start), base 088dd1e3b = home30-8 tip
- 16:24 pl-homesmoke-1 DONE (ada46b8aa): exit 0, the sweep ended 'done' (ladder) in 1606 s, page errors [], log.flightlog.json + full console pushed. a0-handbook4-1 next, then reds-47-2
- 16:33 a0-wreckrest-1 (A0 Integration, tonight's cut) queued next after a0-handbook4-1 (running), ahead of reds-47-2: build 0338e8606, (1) DMGPAGEW, (2) its --selftest, (3) DMGSKINGPU,DMGWALL,SKINMAT
- 16:55 a0-next1-3 (A0 Assist) queued after a0-wreckrest-1 (A0 Integration asked for 'next' first, tonight's cut), ahead of reds-47-2: build bf6a1bb64; FRAMECOST also on base 6167a7873 (no earlier log of it here). a0-handbook4-1 line 2: UISMOKE, UISMOKE-PHONE PASS
- 17:02 a0-wreckrest-1 DROPPED before it ran (A0 Integration: its fix was in the wrong place); a0-wreckrest-2 (59b585425, same three runs) in its slot, next after a0-handbook4-1, ahead of a0-next1-3 (agreed with A0 Assist, 20:00 cut); its waiter keeps the old file name q_227_a0-wreckrest-1.sh so the jobs behind keep waiting
- 17:17 RULE (A0 Assist, from now on): after checkout, git rev-parse HEAD must equal the job's ref before line 1 (also after restarts, also base worktrees), written to meta.txt as "HEAD <sha>, checked"; else stop and say so. Added to every queued job (hchk.sh).
- 17:17 reds-ws189-1 is VOID: ws189.sh fetched 67af09084 but never checked it out, so both of its starts ran on b6bf9edd5 (the tree a0-cand1-2 left); its meta.txt shows it. My error. reds-ws189-2 queued at the END (behind a0-wreckrest-2, a0-next1-3, a0-cand2-2 when it comes, reds-47-2): the 4 lines whole, fresh, with checkout + HEAD check.
- 17:21 a0-handbook4-1 STOPPED by Assist in line 3 (base run); lines 1-2 pushed, line 3 marked stopped (8623489b7). a0-wreckrest-2 started 17:21, HEAD checked; step 3 split to one gate a run, push after every gate
- 17:40 a0-row7-1 (A0 Assist, NOW) started 17:40 in /workspace/wt-m133 (4fbab45ec, built; HEAD checked), beside the last light gates of a0-wreckrest-2; (1) selftest then (2) DMGPAGEW, not side by side (7.6 GB a page). a0-next1-3 now waits for it. a0-wreckrest-2 (2) SELFTEST FAIL: fault 3 (LOOSEASK) did not turn row 7 red
- 17:44 pl-once-p1 (Perf Lead) queued after a0-wreckrest-2, a0-row7-1, a0-next1-3; ahead of reds-47-2 and reds-ws189-2: build 8c756900d, strip_pair.js (soft), partial pushes every 10 min
- 17:45 afb-stones-1 (World · airfields, for A0 Integration) queued after reds-47-2, ahead of reds-ws189-2 (still last): census b,a,a,b on dce45b6dc / eb3025a5b, then 5 gates on After
- 17:48 a0-wreckrest-2 DONE (311bb73cf): DMGPAGEW PASS / SELFTEST FAIL (fault 3, LOOSEASK, did not turn row 7 red) / DMGSKINGPU PASS / DMGWALL FAIL (metal nosein 15.257 %) / SKINMAT PASS, build 003b722bdf59. a0-row7-1 running (selftest)
- 17:59 a0-row7-1 DONE (fde949267): SELFTEST PASS (all three faults red; fault 3 now red: looseOpen 1) / DMGPAGEW PASS (loose 1, looseHeld 1, looseOpen 0). a0-next1-3 started 17:59
- 18:02 a0-next1-3 DROPPED (A0 Assist: a0-cand2-2 covers it): stopped in line 1, partials pushed (582828d3e on claude/ci-results-a0-next1-3), nothing counted.
- 18:02-18:03 pl-once-p1 and reds-47-2 each began in the gap after next1-3 stopped; I stopped both within a minute (nothing pushed), requeued.
- 18:03 a0-cand2-2 RUNNING (A0 Assist, release candidate a0-cand2, ref 9e1e85e75, built, no build): 25 lines of a0-cand2-2.txt (dd32318f6), alone (both worktree locks), HEAD checked, push after every line to claude/ci-results-a0-cand2-2; at the end the red gates once on base 6167a7873 (HEAD checked), grouped as in their own line.
- queue after it (chained on done markers; a0- jobs first): reds-47-2, reds-ws189-2, pl-once-p1, afb-stones-1, pole-far-2 (* World · airfields, branch 035073de0, master 6167a7873; runner ready).
- pole-far-2: new pair from * World · airfields before it began: branch 8879e005c, master side 9e1e85e75 (claude/a0-prep-next1); afb-stones-1 unchanged. Still queued after afb-stones-1.
- pl-once-p1 DROPPED by * Perf Lead (pictures taken on the graphics card instead); it never ran (only the minute at 18:02, nothing pushed). afb-stones-1 now follows reds-ws189-2.
- pole-far-2: branch side now 01a88abc8 (its sender; master side 9e1e85e75 unchanged); it had not begun, so no census on 8879e005c exists: both census runs will run. afb-stones-1: queued, not started, nothing done; a QUEUED note pushed on claude/ci-results-afb-stones-1 (8fb007104).
- pl-closeup-1 (* Perf Lead, d09c5ae7e, mem_pair.js --close, software browser) queued after pole-far-2.
- a0-cand3-2 (A0 Assist; ref fcc24a5eb claude/a0-cand3, built; base 9e1e85e75) queued NEXT after a0-cand2-2, ahead of reds-*, the poles and the rest. Its list has no run_gates_long.js line and the file is not committed: made before line 2 with a0-cand2's line 2, exactly (noted in meta and summary).
- 00:19 a0-cand2-2 DONE (9aed1ef05): PASS 106 / FAIL 17 / NO VERDICT 0 on 9e1e85e75; every red gate also red on base 6167a7873. Rows not word for word on the base: DMGLOOK 1 (metal trunk-2.5), FRAMECOST 4 (cub/cessna boot/garage:landing bytes.uniforms and gl.calls rose), PILOTPAGE 4 (browser "no page target" / "no report read" at ~24 s, base FAIL (4) on other rows). The other 14 red gates: all rows on the base.
- 00:19 a0-cand3-2 RUNNING (fcc24a5eb, HEAD checked, run_gates_long.js made as noted); then reds-47-2, reds-ws189-2, afb-stones-1, pole-far-2, pl-closeup-1.
- 02:18 a0-cand3-2 DONE (fc3662786): PASS 36 / FAIL 5 / NO VERDICT 0 on fcc24a5eb; the 5 red gates (DESIGNSIM, MICRO, FRAMECOST, TERRAINMATCH, DMGSCAR) red on base 9e1e85e75 with every row word for word (a0-cand2-2's logs on the same base agree). 02:18 reds-47-2 RUNNING; then reds-ws189-2, afb-stones-1, pole-far-2, pl-closeup-1.
- 02:20 the disk allowance was full (3.3 GB left): reds-47-2's step 2 could not check out its bisect worktree, so its BIS lines are void; I stopped reds-ws189-2 seconds into line 3. Removed six old CI worktrees of mine (nothing unpushed; 26 GB free). Both rerun now: reds-47-2 from step 1 (restart_note.txt), then reds-ws189-2.
- a0-cand4-1 (A0 Assist; a12b14851 claude/a0-cand4, built; 12 gates in one command; red rows against fcc24a5eb: a0-cand3-* logs where they exist, else once here) queued after reds-ws189-2, ahead of afb-stones-1, pole-far-2, pl-closeup-1.
- pl-fly-smoke1 (* Perf Lead, fly_pair.js dry run on fac2e4898) queued last: fac2e4898 is NOT on origin yet (git and the GitHub API: no such commit); looked for every 10 min; it runs once found and the script is read; still missing at its turn: a REF MISSING note on claude/ci-results-pl-fly-smoke1.
- 04:11 reds-ws189-2 DONE: PASS 13 / FAIL 10 / NO VERDICT 0 on 67af09084 (reds-ws189-1's void run replaced). 04:12 a0-cand4-1 RUNNING (HEAD a12b14851 checked); its base logs were first copied from the wrong fetch, put right by hand at 04:13 (meta).
- pl-fly-smoke1: fac2e4898 reached origin 04:36 (full fac2e48987728be907470210d6ba3b4e4bb40864); fly_pair.js read (66 lines, page_rig page, writes fly_<side>.json only); still last in the queue.

## The queue, in order (one job at a time in /workspace/wt)
| # | job | SHA |
|---|---|---|
| 1 | pl-closeup-1 |  |

## Ended since 06:40Z, newest first
| job | ended | how | summary |
|---|---|---|---|
| reds-ws189-2 | 04:11 | end | DONE reds-ws189-2  PASS 13 / FAIL 10 / NO VERDICT 0; reds-ws189-2 (A0 REDS, sent by A0 Assist): ref 67af0908416e66860229f0e143597a3d350435a5 (WS-189 on 94d5db388; line 1 builds, the build stays uncommitted); list ws189_list.txt (the four lines of the order), every line from flyDiy/ in order; verdicts from each gate's own GATE lines only; no GATE line = NO VERDICT (reason); a gate with no GATE line, or killed for memory, ran once more alone --jobs=1 (both shown); line 01 (node tools/build.js): ===== EXIT 0 2026-12-21T02:28:06Z; line 02 (node -e "const f=require('fs');const a=f.readFileSync('too |
| a0-cand3-2 | 02:18 | end | DONE a0-cand3-2  PASS 36 / FAIL 5 / NO VERDICT 0; a0-cand3-2 (A0 Assist, ordered by A0 Integration): release candidate a0-cand3 (the first cut with PLANT-CALM off by default), ref fcc24a5eba02551db751006e5fe9c8779f066276 (claude/a0-cand3, BUILT: no build); list a0-cand3-2.txt from claude/a0-cand3-jobs 084225b01, every line from flyDiy/ in order, alone on the box; tools/run_gates_long.js is not in the list nor committed: made before line 2 (and on the base) with a0-cand2's line 2, exactly; never committed; verdicts from each gate's own GATE lines only; no GATE line = NO VERDICT (reason); a gate |
| a0-cand2-2 | 00:19 | end | DONE a0-cand2-2  PASS 106 / FAIL 17 / NO VERDICT 0; a0-cand2-2 (A0 Assist, ordered by A0 Integration): release candidate a0-cand2 (first cut of hotfix 209), ref 9e1e85e75e8f72c11dd86366d66e185f70fd410f (claude/a0-prep-next1, BUILT: no build); list a0-cand2-2.txt from dd32318f6, every line from flyDiy/ in order, alone on the box; verdicts from each gate's own GATE lines only; no GATE line = NO VERDICT (reason); a gate with no GATE line, or killed for memory, ran once more alone --jobs=1 (both shown); line 01 (test "$(git rev-parse HEAD)" = "9e1e85e75e8f72c11dd86366d66e185f70fd41): HEAD checked  |
| reds-47-2 | 02:27 | end | DONE reds-47-2 (a search: VAL/BIS/MOVED below); reds-47-2: ref 641beed08be751c1defa0ef1e20cfec3905acc56; a search, no verdict; every VAL, BIS and MOVED line word for word (empty and ERR values kept); full logs step1.log, step2.log; step 1 (jp.js): ===== EXIT 0 2026-12-21T02:23:56Z; step 2 (bis47.sh): ===== EXIT 0 2026-12-21T02:27:41Z |
| pl-once-p1 | 18:03 | end |  |
| a0-next1-3 | 18:02 | end | DROPPED a0-next1-3: A0 Assist's order (a0-cand2-2, the full set of tonight's release, covers it); stopped during line 1, nothing counted; partial: l1.log (line 1 cut at 18:02:30), build.log |
| a0-row7-1 | 17:59 | end | DONE a0-row7-1  SELFTEST PASS / DMGPAGEW PASS; a0-row7-1: ref 4fbab45ec1b8026928eaf41eed6a6454a7e0b796 (built), from the repo's top folder; verdicts from GATE lines only; every line below whole, word for word |
| a0-wreckrest-2 | 17:47 | end | DONE a0-wreckrest-2  DMGPAGEW PASS / SELFTEST FAIL / DMGSKINGPU PASS / DMGWALL FAIL / SKINMAT PASS  (build 003b722bdf59); a0-wreckrest-2: ref 59b585425928fff5c1300e456aa4d439d565e5db built here (build 003b722bdf59, exit 0), uncommitted, never pushed; verdicts from GATE lines only; no GATE line = NO VERDICT; the "the wreck lying" lines whole, word for word: |
| pl-homesmoke-1 | 16:23 | end | DONE pl-homesmoke-1: ===== EXIT 0 2026-12-20T16:23:53Z / DONE ladder; files: 1 json (copied from /tmp/claude-0/s/227682572163/scratchpad/homesmoke); last lines of console.log: |
| pole-far-1 | 15:52 | end | DONE pole-far-1; pole-far-1: branch 27249c139221a8e4090496612f7c839f9a666f03, master 87f68efbb54adaedd3d813ac33e9a415eb08c020; gates with --no-build --jobs=2 (--verbose for the rows); verdicts from GATE lines only, no GATE line = NO VERDICT; gate           branch 27249c139         master 87f68efbb; ASSETBUDGET    1 PASS                   -; PROPS          1 PASS                   -; HOUSE          1 PASS                   -; GEO            1 PASS                   -; MEDIA          1 PASS                   -; LODS           1 842 rows over 142 buildings; roof >= 0.9, leak <= 0.03, gain >= 0.5  |
| a0-grow-2a | 15:19 | end | DONE a0-grow-2a  COVERGROW PASS / COVERBLOCKS PASS  (build aa9f56c709a0); a0-grow-2a (A0 Assist): ref 0d85424cc6bb746c969509fb9f9070ae9d3b3045 built here (build aa9f56c709a0, exit 0), uncommitted, never pushed; one run --jobs=2 --verbose (run.log, whole); verdicts from the GATE lines only; every row below copied as printed, no figure rounded; GATE lines, word for word:; COVERGROW: every ok/FAIL row, word for word (with any lines indented under a row):; COVERBLOCKS row 7: every ok/FAIL row, word for word (with any lines indented under a row):; every FAIL row of both, word for word:; run.log: == |
| pl-mempair-b | 15:07 | end | DONE pl-mempair-b; files: 3 json, 12 png (copied from /tmp/claude-0/s/227682572163/scratchpad/mempair); b errors [] 2670 s |
| a0-c8-5 | 14:22 | end | DONE a0-c8-5  CABINFAR PASS  (build aa9f56c709a0); a0-c8-5 (A0 Assist): ref 9cc6cdfe3c2093bd7d3b53283956ac67f0020c4d built here (build aa9f56c709a0, exit 0), uncommitted, never pushed; CABINFAR once alone --jobs=1 --verbose (run.log, whole); verdict from the GATE line only; GATE line(s), word for word:; C8 rows, word for word:; "the switch before each window" lines, word for word:; FAIL rows, word for word:; run.log: ===== 2026-12-20T14:06:01Z: cd flyDiy && node tools/run_gates.js --no-build --only=CABINFAR --jobs=1 --verbose -> ===== EXIT 0 2026-12-20T14:22:41Z |
| a0-derived-3 | 14:05 | end | DONE a0-derived-3  PASS 8 / FAIL 0 / NO VERDICT 0; a0-derived-3 (A0 Assist): ref b6bf9edd50b1bfafb62394be4d17a49adddcfe3c (claude/a0-cand-204), built here, uncommitted, never pushed; from flyDiy/: node --max-old-space-size=6144 tools/_derived_check.js --planes list:<n> (cap 2400 s), two at a time; a plane with no GATE line (or killed for memory) ran once more alone; verdicts from the GATE DERIVED lines only; per number: GATE line(s), exit code; FAIL rows: none; logs: list<n>.log (and list<n>_alone.log), build.log, meta.txt |
| a0-derived-2 | 11:05 | end | DONE a0-derived-2  PASS 17 / FAIL 0 / NO VERDICT 0; a0-derived-2 (A0 Assist): ref b6bf9edd50b1bfafb62394be4d17a49adddcfe3c (claude/a0-cand-204), built here, uncommitted, never pushed; from flyDiy/: node --max-old-space-size=6144 tools/_derived_check.js --planes list:<n> (cap 2400 s), two at a time; a plane with no GATE line (or killed for memory) ran once more alone; verdicts from the GATE DERIVED lines only; per number: GATE line(s), exit code; FAIL rows: none; logs: list<n>.log (and list<n>_alone.log), build.log, meta.txt |
| reds-ws189-1 | 13:41 | end | DONE reds-ws189-1  PASS 12 / FAIL 11 / NO VERDICT 0; reds-ws189-1 (A0 REDS, sent by A0 Assist): ref 67af0908416e66860229f0e143597a3d350435a5 (WS-189 on 94d5db388; line 1 builds, the build stays uncommitted); list ws189_list.txt (the four lines of the order), every line from flyDiy/ in order; verdicts from each gate's own GATE lines only; no GATE line = NO VERDICT (reason); a gate with no GATE line, or killed for memory, ran once more alone --jobs=1 (both shown); line 01 (node tools/build.js): ===== EXIT 0 2026-12-20T11:05:48Z; line 02 (node -e "const f=require('fs');const a=f.readFileSync('too |
| a0-roll-1 | 08:16 | end | DONE a0-roll-1  f: lowest 32.080, median 32.080, highest 64.080 (n=8, over 64: 1)  /  m: lowest 32.080, median 32.080, highest 64.080 (n=8, over 64: 1); a0-roll-1 (A0 Assist): FIXEDROLL = per (bytes/frame, the least of the five windows of THE FIXED ROLL), limit 64 (the check is per < 64); f 02da6b561 built, m 87f68efbb master built; alternating f, m, 8 each; node tools/_rollanim_check.js run directly; the 16 numbers in order:; f: lowest 32.080, median 32.080, highest 64.080 (n=8, over 64: 1); m: lowest 32.080, median 32.080, highest 64.080 (n=8, over 64: 1); each run: FIXEDROLL and GATE line ( |
| a0-cand1-f | 05:02 | end | DONE a0-cand1-f; a0-cand1-f (A0 Assist): f 02da6b56152af0a06f67f48c10c4642ba14f1f96 (built here, uncommitted; build exit 0), m 87f68efbb54adaedd3d813ac33e9a415eb08c020 (master, built); every run --no-build --jobs=1 --verbose; verdicts from GATE lines only; step 1, on f:; step 2, ROLLANIM alone four times (f, m, f, m):; SIMDIVERGE's row "HELD: the last sound pose" (whatever its verdict), word for word:; ROLLANIM's row "no allocation a frame, THE FIXED ROLL" in every run, word for word: |
| a0-cand1-2 | 09:21 | end | DONE a0-cand1-2  PASS 102 / FAIL 20 / NO VERDICT 0 / OTHER 1; OTHER 1 = EDBUGS (line 5): it printed two GATE lines and this summary counts a gate PASS only when every GATE line starts with PASS; its whole section of L05.log, word for word (it prints no ok rows):; a0-cand1-2 (A0 Assist, ordered by A0 Integration): ref b6bf9edd50b1bfafb62394be4d17a49adddcfe3c (claude/a0-cand-204, sources only: line 1 builds, the build stays uncommitted); list a0-cand1-2.txt from claude/a0-cand-jobs e2003a90f, every line from flyDiy/ in order; verdicts from each gate's own GATE lines only; no GATE line = NO VERDI |
| a0-small3-1 | 19:27 | end | DONE a0-small3-1; a0-small3-1 (A0 Assist): b 3ec0540608f79a847e8d3323285e9c8562b27dfe (claude/a0-prep-small3), m 94d5db388f0903444d27ce38606f0e5b553de885 (master); no build; --verbose added to the run_gates batches for the rows; verdicts from GATE lines only; a cut or a crash = NO VERDICT; gate         b 3ec054060                m 94d5db388; HWCOV        1 PASS                     -; GARAGEBUGS   1 PASS                     -; GARAGEFIRST  1 PASS                     -; PLANELISTS   1 PASS                     -; PLANELOAD    1 PASS                     (not asked); ROUNDTRIP    1 FAIL (6)         |
| reds-full-2 | 02:38 | end | DONE reds-full-2; reds-full-2 (A0 REDS, ordered by A0 Integration): ref 94d5db388f0903444d27ce38606f0e5b553de885 (after hotfix 203, built, no build); list reds-full-2.txt from claude/reds-full-jobs 23ea34883, every line from flyDiy/ in order; verdicts from each gate's own GATE lines only; no GATE line = NO VERDICT (reason); a gate with no GATE line, or killed for memory, ran once more alone --jobs=1 (both shown); line 01 (makes tools/run_gates_long.js): ===== EXIT 0 2026-12-19T18:11:16Z; L02 PACKINPUTS       PASS; L02 COOKWAIT         PASS; L02 CUTFOLD          PASS; L02 STAND            PASS; |
| reds-derived187-2 | 17:38 | dropped |  |
| planes-pc6skis-492 | 17:34 | end | planes-pc6skis-492: all three in; planes-pc6skis-492 (* Planes): ref b1b71fe5e73516f2b968cc43e9298361dffb2dcc (claude/scratch-pc6skis-492 = f298d4465 + one number in tools/fixtures/test_copies/pc6_skis.json; BUILT); each gate alone: cd flyDiy && node tools/run_gates.js --no-build --jobs=2 --verbose --only=<GATE>; one log per gate: r_<GATE>.log (raw, the JSON lines kept); verdicts from GATE lines only; no GATE line = NO VERDICT; SKISARDENT   1 FAIL (5); SKIS         1 PASS; SNOWFLY      1 PASS; DONE |
| planes-skid-spec | 17:05 | end |  |
| planes-genfuel-land | 17:04 | end | DONE planes-genfuel-land; planes-genfuel-land (* Planes): ref f298d4465ebf4cf1eda777f8f14f4c610c878e94 (claude/planes-genfuel-land, BUILT), master 61fe2c4d315781259adf6f724c1fc7f65725619c (hotfix 196, BUILT); each gate alone: cd flyDiy && node tools/run_gates.js --no-build --jobs=2 --verbose --only=<GATE> (no rebuild: both refs carry their built files); one log per gate: <side>_<GATE>.log; verdicts from GATE lines only (a sharded gate by all its shards); no GATE line = NO VERDICT; gate          ref f298d4465                master 61fe2c4d3; SKIS          1 PASS                       1 PASS; SN |
| cabinfar-18 | 16:08 | end | DONE cabinfar-18; cabinfar-18 (* Planes · fleet fixes): ref 37bd50b098e39b7451614eb67373aa2a87d4f9ce (claude/planes-cabinfar-195src), node flyDiy/tools/build.js: exit 0, build id df35b2168619 (build_id.txt); the built files committed LOCALLY apart, never pushed: 01d0c91f9accb4ef765aee0fc2293ba35b573508 (commit exit 0; git show --stat in built_commit.txt); gates: node flyDiy/tools/run_gates.js --no-build --jobs=2 --only=GFX,GAUGECULL,HULLOVER,BOOT,UISMOKE,BUILT,COMMITHYGIENE (with --verbose for the rows); a red gate again on plain master 1a8bb5e859f9a641ca908bbd62062ccc42a54c41 (not rebuilt); v |
| planes-genfuel-m | 15:53 | end |  |
| pilot-bowl-final-alti2 | 14:06 | end | pilot-bowl-final-alti2 (* Pilot): ref 065eb4a71b8d8b9605f41af503248f68cd8b7524 (the built commit, NOT rebuilt), in /workspace/wtfix, run ALONE (planes-genfuel-a stopped for it); cmd (from the repo root): node flyDiy/tools/run_gates.js --no-build --verbose --jobs=4 --only=ALTIPORT   [1075 s, ===== EXIT 1 2026-12-16T14:06:32Z]; FAIL rows, word for word:; the whole log is altiport.log; DONE pilot-bowl-final-alti2 |
| pilot-bowl-build | 12:30 | end | pilot-bowl-build: ref b13e3c73a6abe907b49b21c539bfa5a9634ddebd, in a worktree of its own (/workspace/wtfix), start 2026-12-16T12:23:22Z; node v22.23.5; clean checkout: git status --short before the build: 0 line(s); build (from flyDiy/: node tools/build.js): exit 0 (log in build.log); git status --short after the adds:; built commit: 065eb4a71b8d8b9605f41af503248f68cd8b7524; push to claude/pilot-bowl-built: ok; gates on 065eb4a71b8d8b9605f41af503248f68cd8b7524 (run_gates --no-build --verbose --only=BUILT,COMMITHYGIENE,ONEWAYLAND,FINALCLEAR,PILOT): ===== EXIT 1; FAIL rows, word for word:; FAIL  |
| cabinfar-16 | 12:23 | end | DONE cabinfar-16: GATE CABINFAR: FAIL (3)   [461 s, ===== EXIT 1 2026-12-16T12:23:14Z, memory kills during the run: 0]; ref 16a265a6863868ce7d7a3f51063399ff90f6ae77 (claude/planes-cabinfar-probe5), in /workspace/wt; the sed as sent on flyDiy/src/viewer/cabin_far.js (nothing committed): git diff --numstat = "2	2	flyDiy/src/viewer/cabin_far.js" (the diff is cabin_far.diff); node tools/build.js: exit 0, build fe1ad1bc4ca6; the check: from flyDiy/, node --max-old-space-size=6144 tools/_cabinfar_check.js --build builds/cessna172r_2026-11-08.json, run alone (20 s with no node or chrome first), cap 3 |
| pilot-set | 12:14 | end | pilot-set (* Pilot): done; 1244ffb74 = 1244ffb74db146a62cc8869ce15a74d84c1f6b40 (fix 2 on 191), built in /workspace/wtfix (node tools/build.js from flyDiy/: exit 0), never committed: steps 1 (trace) and 2 (planes); 8a1e055f1 = 8a1e055f112916a1332dc87b85d0d7289ea4e66a (live 190), built in /workspace/wt-freight (exit 0), never committed: step 3 (live); each: from flyDiy/, bash tools/_p_set.sh <what> (three flights at a time by itself; one log a flight in pset_<what>/, and its ALL.txt); the steps one after the other; no gate: a BROKEN line is a result, not a failure. A flight running over 25 min  |
| pilot-plans | 10:49 | end | pilot-plans (* Pilot); A = 448e3adaedcb73c2179a67a1907998f0c41142f9 (448e3adae, "every plan, 10 % only"), built in /workspace/wtfix (node tools/build.js from flyDiy/: exit 0), never committed; B = 368dfc2d8a319e887ac1bf8e63387b94b8df8a58 (368dfc2d8, "every plan, 12 % where needed"), built in /workspace/wt-freight (exit 0), never committed; each from flyDiy/: node --max-old-space-size=4096 tools/_p_plans.js > plans_X.log   (A: exit 1, 129 s; B: exit 1, 142 s; stderr in plans_X.err, 0 and 0 line(s)); then: diff <(grep '^PLAN' plans_a.log) <(grep '^PLAN' plans_b.log) > plans.diff   (diff exit 0); |
| pilot-bowl-g1 | 10:58 | end | pilot-bowl-g1 (* Pilot): done; ref 90e51f3b2d9ffc8a178901fda7dd9f7b50e9ce69, built here (node flyDiy/tools/build.js: exit 0), never committed; no master side, as asked; the reference for NEW/GONE: the b side of pilot-least-h1 (mine; FINALCLEAR from pilot-least-h3), all on c727813c3424f54ce4b9fddcb19b20e003317c57; rows compared word for word, a gate at a time; verdicts from GATE lines only (a sharded gate by all its shards); no GATE line = NO VERDICT; ## step 1 gates: FINALCLEAR ONEWAYLAND PILOT STORY; ## step 1: 434 s, ===== EXIT 1 2026-12-16T10:17:13Z; ## step 2 gates: DESTTO; ## step 2: 1662 |
| pilot-bowl9 | 10:17 | end | pilot-bowl9 (* Pilot): step 3; stopped there; ref a9a7b46a5a6c4aff8417ae78817a2580896fb6c7 (a9a7b46a5), built in /workspace/wt (node tools/build.js from flyDiy/: exit 0 (syntax OK, see build.log)), never committed; step 3 only: 55b96b5420492c85bc7ec3d7b2daeaa0ae1387c7 (55b96b542, the old flare), its own checkout in /workspace/wtfix, built there (exit 0 (syntax OK, see build_old.log)), never committed; every step from flyDiy/ with node --max-old-space-size=4096, one at a time, cap 3600 s; --shard=4/6 and 5/6 as written; the full logs are stepN.log; verdicts from GATE lines only; a missing GATE  |
| pilot-least-build | 09:43 | end | pilot-least-build: ref ac659feff60590e0c6b4394274797a00f9900163, in a worktree of its own (/workspace/wtfix), start 2026-12-16T09:40:44Z; node v22.23.5; clean checkout: git status --short before the build: 0 line(s); build: exit 0 (log in build.log); git status --short after the adds:; built commit: b77882efe7b0f3802d71c22a9e60dcd7b64333cf; push to claude/pilot-least-built: ok; gates on b77882efe7b0f3802d71c22a9e60dcd7b64333cf (run_gates --no-build --verbose --only=BUILT,COMMITHYGIENE,ONEWAYLAND,FINALCLEAR): ===== EXIT 1; FAIL rows, word for word:; (12 rows; the first was missed by the first l |
| rodhold-2 | 09:21 | end | rodhold-2: step 4: no scan passes: hold not run (sheets/D optional, not run); A = 7cdaea7e5de5436d026df920882087fe7c1beecb (built here, never committed): grep -c clampAuto flyDiy/tools/flight_core.js = 6; B = 9fe29d77f722665ce5fd046e2ed2193626b8a3dc (master, built): grep -c clampAuto = 0; probes: d40b29eda (claude/scratch-pitch-hold), run from the scratchpad; ROD = each side's own <side>/flyDiy/builds/boatlab/rodBoat.json (full path); probe _scratch_pitch_hold.js: unchanged; probe _scratch_water_leg.js: unchanged; probe _scratch_gust_leg.js: unchanged; probe _scratch_gust_bar.js: unchanged; NO |
| pilot-least-h1 | 09:27 | end | pilot-least-h1: b c727813c3 (fix 1 on hotfix 188) built here, never committed, in /workspace/wtfix; m e0218fdc7 (188) committed built, not built, in /workspace/wt-freight; logs of m in m/. done; build b/0/c727813c3/node tools/build.js (in flyDiy); b store:cub/exit 1/c727813c3/node --max-old-space-size=4096 flyDiy/tools/_destto_check.js --only store:cub; m store:cub/exit 1/e0218fdc7/node --max-old-space-size=4096 flyDiy/tools/_destto_check.js --only store:cub; b MISSIONFEAS/exit 1/c727813c3/node flyDiy/tools/run_gates.js --verbose --only=MISSIONFEAS; m MISSIONFEAS/exit 1/e0218fdc7/node flyDiy/t |
| rodhold-1 | 08:09 | end | rodhold-1: IN PROGRESS (STOPPED: trim does not settle); A = 7cdaea7e5de5436d026df920882087fe7c1beecb (built here, never committed): grep -c clampAuto tools/flight_core.js = 6; B = 9fe29d77f722665ce5fd046e2ed2193626b8a3dc (master, built): grep -c clampAuto = 0; NOTE: trial: trim.settle.pitch = 0.52 deg; NOTE: trial: the trim does NOT settle (pitch 0.52 deg, not under 0.5): STOPPED there as asked; its pulses are not reported; SHEET {"build":"rodBoat.json","mass":754.1,"Vs":22.18,"VsFlap":19.04,"ldg":0.7,"tailArm":6.5,"set":null,"hX":6.355,"cabinH":1.45,"margin":0.0086,"cgX":1.2321,"cBar":1.68,"k |
| storecub | 12:53 | end |  |
| a0-189b | 08:03 | end | a0-189b: b 91a01202d (claude/a0-cand-189src2) built here, never committed; m fbe605812 committed built, not built. done; lane/-/-/side lane: /workspace/wtfix, beside pilot-least-g1 (main lane, /workspace/wt), at A0 Integration's word; started 07:53:41, free memory 12392 MB; build b/0/91a01202d/node tools/build.js (in flyDiy); b step1/0/91a01202d/node tools/run_gates.js --no-build --jobs=2 --verbose --only=UISMOKE,BOOT,GFX,MIRROWN,WATER,REFLOCK,LAKEBED,ASSETS,PROGRAMS,MATLIB,WORLDRENDER,FLIGHTREC; b step2/1/91a01202d/node tools/run_gates.js --no-build --jobs=1 --verbose --only=FRAMECOST; FRAMEC |
| planes-dc3-1 | 07:52 | end | planes-dc3-1: side a 5c93fd87c (built here), side m fc58d4cca. done; DONE |
| a0-188u | 07:27 | end | a0-188u: ba0691937 in /workspace/wtfix (a worktree of the full-history repo, not shallow: false), built here from sources, never committed; run beside the queue's job (A0 Assist: at once). done; build/0/ba0691937/node flyDiy/tools/build.js; run/0/ba0691937/cd flyDiy && node tools/run_gates.js --no-build --jobs=1 --verbose --only=UISMOKE,GAUGECULL; a0-188u DONE |
| a0-187bc | 07:09 | end | a0-187bc: d3951ddab in /workspace/wtfix (a worktree of the full-history repo, not shallow: false), built files committed, not built; run beside the queue's job (A0 Assist: at once). done; run/0/d3951ddab/cd flyDiy && node tools/run_gates.js --no-build --jobs=1 --verbose --only=BUILT,COMMITHYGIENE; a0-187bc DONE |
| pilot-least-g1 | 12:53 | end | pilot-least-g1: 37972fc95 (claude/approach-least merged on 186) built here from sources, never committed; red gates again on master 008d91cf1 (committed built files, no build) in m/. m/MISSIONFEAS running; build/0/37972fc95b41772f64416248bcedbd83b89070e5/node tools/build.js (in flyDiy); PILOT/0/37972fc95/node flyDiy/tools/run_gates.js --verbose --only=PILOT; ALTIPORT/1/37972fc95/node flyDiy/tools/run_gates.js --verbose --only=ALTIPORT; DESTTO/1/37972fc95/node flyDiy/tools/run_gates.js --verbose --only=DESTTO; STORY/0/37972fc95/node flyDiy/tools/run_gates.js --verbose --only=STORY; MISSIONFEAS/ |
| a0-188b | 06:16 | end | a0-188b: b 5de31b73c (claude/a0-cand-188src) built here, never committed; m 3edb8d736 (claude/a0-cand-187) committed built files, not built. done; build b/0/5de31b73c/node tools/build.js (in flyDiy); b step1/1/5de31b73c/node tools/run_gates.js --no-build --jobs=2 --verbose --only=BOOT,UISMOKE,GFX,PROGRAMS,MATLIB,WORLDRENDER,LAWN,COVER,FADES,PAVEMENT,GAUGECULL,DMGINST,COOL,PANEL,JOINPARITY; b step2/1/5de31b73c/node tools/run_gates.js --no-build --jobs=1 --verbose --only=FRAMECOST; m FRAMECOST/1/3edb8d736/node tools/run_gates.js --no-build --jobs=1 --verbose --only=FRAMECOST; build b again (afte |
| a0-ls4-derived | 05:26 | end |  |
| a0-ls4 | 05:16 | end | a0-ls4: b 046fd8a8b (claude/ready/planes-nostrike-1) / m e723d4d08 (master, hotfix 185) |
| planes-band-1 | 03:40 | end | planes-band-1: b 726288ccb (claude/planes-limits-1a) / m 9fe29d77f (master); both built here. done; b_realband_baseline.json: copied from b's tools/realband_baseline.json after (2) (never committed) |
| pc6-water-1 | 03:29 | end | DONE pc6-water-1; A = 7cdaea7e5de5436d026df920882087fe7c1beecb (claude/planes-limits-1a, built here, never committed): grep -c clampAuto tools/flight_core.js = 6; B = 9fe29d77f722665ce5fd046e2ed2193626b8a3dc (master, built): grep -c clampAuto tools/flight_core.js = 0; HEAD {"build":"pc6_floats_2026-11-13.json","order":"SEA,SEA","day":"game","mass":2101,"fuelL":492,"Vs":26.46,"VsFlap":26.46,"Vref":null,"margin":null,"tailArm":6.5,"cabinH":1.45,"flaps":{"to":0.25,"ldg":0,"rate":0.2,"dCl0":1.6,"dCd0":0.07,"dAStall":0.02,"dCm0":-0.4},"retract":true}; LEG {"build":"pc6_floats_2026-11-13.json","orde |
| pl-linkearly-1 | 02:49 | dropped |  |
| planes-lim-1a | 02:57 | end | planes-lim-1a: side a f2c8d9586, side m ca99d64c0. done; progress.txt:; moved.txt: |
| planes-lim-2 | 01:32 | dropped |  |
| planes-lim-1 | 01:32 | end | planes-lim-1: side a 9642fc0de, side m 25a898def. done; progress.txt:; moved.txt: |
| stones1 | 01:02 | dropped |  |
| planes-genfuel-a | 14:31 | end |  |
| planes-limits | 00:05 | end |  |
| a0-184d | 22:01 | dropped |  |
| simw-drift-1 | 21:45 | dropped |  |
| planes-nostrike-m | 23:58 | end |  |
| planes-nostrike-a | 22:50 | end |  |
| a0-184c | 21:43 | dropped |  |
| tcap3 | 20:43 | dropped |  |
| a0-182c | 21:44 | end |  |
| planes-fuel-before | 20:04 | stopped |  |
| planes-cardopen-after | 19:57 | end |  |
| planes-cardopen-before | 21:45 | stopped |  |
| pl-fcbis-5 | 19:50 | dropped |  |
| a0-183m | 19:17 | end |  |
| a0-184f | 18:55 | end |  |
| a0-183d-r | 18:44 | end |  |
| a0-183e | 19:56 | end |  |
| a0-183d | 18:15 | end |  |
| pl-fcbis-4 | 17:18 | end |  |
| pl-cenf-1 | 17:00 | end |  |
| floatkit-1 | 16:11 | dropped |  |
| gaugecull-m1 | 15:20 | dropped |  |
| reds-28c-uismoke-master | 14:59 | dropped |  |
| reds-29b-taxiclear-master | 14:31 | dropped |  |
| a0-182b | 14:19 | end |  |
| pilot-t42d-m2 | 14:05 | dropped |  |
| pilot-t42d-b2 | 14:05 | dropped |  |
| garage-light-slots-4 | 13:35 | dropped |  |
| garage-light-slots-3 | 11:44 | dropped |  |
| a0-181c | 16:48 | end |  |
| planes-ws347-m | 00:00 | stopped |  |
| garage-ls-probe | 10:47 | dropped |  |
| planes-ws347-b | 10:52 | end |  |
| pilot-t42c-mB | 08:10 | end |  |
| mownr1 | 04:11 | end |  |
| garage-shed-glass-4 | 03:53 | end |  |
| rockviews2 | 02:26 | end | rockviews2 summary (worker-2); mv_gamer.json (cessna on 174fae882): exit 0, 484 s, OOM kills 0; mv_current.json (cessna, FRAMECOST_GFX={"preset":"current"} on 174fae882): exit 0, 408 s, OOM kills 0; mv_gamer_rocksnew.json (cessna, FRAMECOST_GFX={"rockLook":"new"} on 174fae882): exit 0, 430 s, OOM kills 0; sv_gamer_new.json (cessna, FRAMECOST_GFX={"rockLook":"new"} on 68dfa19c6): exit 0, 439 s, OOM kills 0; sv_current_new.json (cessna, FRAMECOST_GFX={"preset":"current","rockLook":"new"} on 68dfa19c6): exit 0, 420 s, OOM kills 0; step 6 rock_census --scatter 8 (on 68dfa19c6, _framecost_check.js  |
| pl-r180-a | 01:44 | end |  |
| planes-ws332-r1-m | 01:14 | dropped |  |
| planes-ws332-r1-b | 01:14 | dropped |  |
| pl-m179 | 01:14 | dropped |  |
| pl-v3b-b1 | 00:00 | stopped |  |
| garage-shed-glass-2 | 22:55 | end |  |
| garage-hwstep-flight | 22:47 | end |  |
| pilot-t42b-m | 22:45 | end |  |
| tpace1b | 21:31 | end |  |
| pl-shed-b3 | 20:58 | end |  |
| pl-shed-m3 | 20:43 | end |  |
| tpace1 | 20:26 | end |  |
| deform-bfin-browser-master | 19:27 | end |  |
| deform-bfin-browser | 18:57 | end |  |
| pl-rvp-1 | 18:28 | end |  |
| pl-mird-m5 | 18:13 | end |  |
| bump2m | 18:01 | end | bump2m summary (worker-2): TERRAINMATCH on master 174fae882, 447 s, ===== EXIT 1, OOM kills 0; every FAIL line:; worker-2 note: every TERRAINMATCH FAIL line here is word for word the same as in bump2 (83d81cf60) — the sorted FAIL lines diff empty (diff_vs_bump2.txt, 0 lines). So bump2's TERRAINMATCH red is master's. |
| parked-rerun2 | 17:53 | end |  |
| bump2 | 17:45 | end |  |
| pl-tris-s | 18:06 | end |  |
| a0-absweep | 17:10 | end |  |
| props5 | 16:31 | end | props5 summary (worker-2); PART 1 BUILD (node flyDiy/tools/build.js in /workspace/wt-m133, uncommitted):; PART 2 gates (run_gates --no-build --jobs=1 --verbose, one at a time; gates.log whole; OOM kills during it: 0):; PART 3 the one Metlakatla census on b_ (cub, FRAMECOST_WHAT=1 FRAMECOST_METLAKATLA=1); compared against props4's p_0.json (088d16364):; census p_A (cub, FRAMECOST_WHAT=1 FRAMECOST_METLAKATLA=1, FRAMECOST_QUERY='town=1'): exit 0, 310 s, OOM kills during it: 0; FINISHED 2026-12-14T16:31:37Z |
| bump1 | 00:00 | stopped |  |
| parked-rerun | 16:17 | end |  |
| pl-mird-m3 | 16:09 | end |  |
| props4 | 16:04 | end | props4 summary (worker-2); PART 1 BUILD (node flyDiy/tools/build.js in /workspace/wt-m133, uncommitted):; PART 2 gates (run_gates --no-build --jobs=1 --verbose, one at a time; gates.log whole; OOM kills during it: 0):; PART 3 Metlakatla censuses on b_ (cub, FRAMECOST_WHAT=1 FRAMECOST_METLAKATLA=1, one at a time; A first, as asked):; census p_A (cub, FRAMECOST_WHAT=1 FRAMECOST_METLAKATLA=1, FRAMECOST_QUERY='town=1'): exit 0, 362 s, OOM kills during it: 0; census p_0 (cub, FRAMECOST_WHAT=1 FRAMECOST_METLAKATLA=1, FRAMECOST_QUERY='town=1&propview=0'): exit 0, 373 s, OOM kills during it: 0; PART 4 |
| props3-part5 | 15:08 | dropped |  |
| props3 | 15:34 | end | props3 summary (worker-2); PART 1 BUILD (node flyDiy/tools/build.js in /workspace/wt-m133, uncommitted):; PART 2 gates (run_gates --no-build --jobs=1 --verbose, one at a time; gates.log whole; OOM kills during it: 0):; PART 3 Metlakatla censuses on b_ (cub, FRAMECOST_WHAT=1 FRAMECOST_METLAKATLA=1, one at a time):; census p_0 (cub, FRAMECOST_WHAT=1 FRAMECOST_METLAKATLA=1, FRAMECOST_QUERY='town=1&propview=0'): exit 0, 409 s, OOM kills during it: 0; census p_A (cub, FRAMECOST_WHAT=1 FRAMECOST_METLAKATLA=1, FRAMECOST_QUERY='town=1'): exit 0, 414 s, OOM kills during it: 0; census p_G (cub, FRAMECOS |
| planes-ws335-c-m | 16:09 | end |  |
| props2 | 13:52 | end | NOTE: props1 (526ce9bc7) had started when props2 arrived; per World's message props2's parts 2-4 are skipped. Run here: PART 1 (build) and PART 3b (the rewrite-cost probe, new in 056eee3ec).; PART 1 BUILD (node flyDiy/tools/build.js in /workspace/wt-m133, uncommitted):; PART 3b the rewrite cost: FRAMECOST_QUERY='town=1' FRAMECOST_PROBE=tools/_propview_probe.js census cub --frames 4: exit 0, 445 s, OOM kills during it: 1 |
| props1 | 15:00 | end | PART 1 BUILD (node flyDiy/tools/build.js in /workspace/wt-m5, uncommitted):; PART 2 gates (run_gates --no-build --jobs=1 --verbose, one at a time; gates.log whole; OOM kills during it: 0):; PART 3 Metlakatla censuses on b_ (cub):; census p_0 (cub, FRAMECOST_WHAT=1 FRAMECOST_METLAKATLA=1, FRAMECOST_QUERY='town=1&propview=0'): exit 0, 410 s, OOM kills during it: 0; census p_A (cub, FRAMECOST_WHAT=1 FRAMECOST_METLAKATLA=1, FRAMECOST_QUERY='town=1'): exit 0, 403 s, OOM kills during it: 0; census p_F (cub, FRAMECOST_WHAT=1 FRAMECOST_METLAKATLA=1, FRAMECOST_QUERY='town=1', FRAMECOST_GFX='{"scenery": |
| town2 | 12:42 | end | case A: FRAMECOST_QUERY='town=1': exit 0, 377 s (cgroup at start 2967 MiB; OOM kills during it: 0); case E: FRAMECOST_QUERY='town=1&townkit=0': exit 0, 486 s (cgroup at start 2179 MiB; OOM kills during it: 0); NOTE (WORKER-2): in case E the metlakatla view has NO draws.shadow / tris.shadow key at all (shadows are "full" in both runs; the taxi view of E does have a shadow pass: 105 draws, 8182432.5 tris). So in this run E's Metlakatla frames drew no shadow pass. In town1 on 1c521efd8, the same case E had draws.shadow 249.5. The stand view has no shadow key in either case.; All views (draws.main |
| town1 | 12:21 | end | case A: FRAMECOST_QUERY='town=1': exit 0, 440 s (cgroup at start 1842 MiB; OOM kills during it: 0); case B: FRAMECOST_QUERY='town=1&lotnear=0': exit 0, 402 s (cgroup at start 2082 MiB; OOM kills during it: 0); case C: FRAMECOST_QUERY='town=1&lotnear=1': exit 0, 381 s (cgroup at start 2298 MiB; OOM kills during it: 0); case D: FRAMECOST_QUERY='town=1&kitshadow=0': exit 0, 379 s (cgroup at start 2365 MiB; OOM kills during it: 0); case E: FRAMECOST_QUERY='town=1&townkit=0': exit 0, 439 s (cgroup at start 2590 MiB; OOM kills during it: 0); case F: FRAMECOST_QUERY='town=1' FRAMECOST_GFX='{"scenery" |
| pl-mird-m2 | 11:08 | dropped |  |
| planes-ws335-c-b | 13:23 | end |  |
| pl-csh-m1 | 09:45 | end |  |
| planes-ws332-shots | 09:13 | dropped |  |
| deform-ws333b-cards-master | 08:37 | end |  |
| deform-bundle-keys2 | 08:42 | end | complete: CERTKEYS DONE seen ===== EXIT 0; KEYS lines: 1; MOVED lines: 0; lines with ERROR: 1; CERTKEYS DONE; THE LINES ASKED FOR, in full:; KEYS line(s):; MOVED lines (0):; 'fields (planes)' line(s):; ERROR lines:; NOTE (WORKER-2): run.log has no line with "field" in it (grep -i field: 0 hits), so the tool printed no "fields (planes)" line on this pair; with 0 moved, nothing listed fields. The whole run exited 0 and printed CERTKEYS DONE. |
| deform-ws333b-cards-card | 08:36 | end |  |
| deform-bundle-browser-master | 09:39 | end | CARDS PASS; DMGCERTCOST PASS; DMGDETERMINISM FAIL  FAIL  cub/taxi/on: Chromium 158.0.8127.88 b171533dffd2cd28 (0 broken, 0.0 J) - node 01a9cb4758acf062 (0); DMGGLASS PASS; Chromium for these gates: Google Chrome for Testing 158.0.8127.88  - /usr/bin/google-chrome is a wrapper that runs /opt/pw-browsers/chromium-1243/chrome-linux64/chrome (with --no-sandbox as root); GATE and FAIL lines, verbatim:; GATE DMGCERTCOST (G1890-G1892): the certificate's cost, its envelope against the uncut one, the store; GATE DMGCERTCOST: PASS; GATE DMGGLASS (G3623 + CANOPY-CRACKS): the impact mark on the glazing, r |
| deform-bundle-browser | 09:08 | end |  |
| pilot-needk-10b | 08:26 | end |  |
| reds-29-taxiclear-master-s3 | 07:06 | end |  |
| reds-29-taxiclear-master | 07:01 | aborted | reds-29-taxiclear-master on aa4c9e6d2: shards run directly, no timer; timing lines:; TAXICLEAR master shard 0/4: exit 1 3201 s; TAXICLEAR master shard 1/4: exit 1 295 s; TAXICLEAR master shard 2/4: exit 0 965 s; TAXICLEAR master shard 3/4: NOT FINISHED - the cloud container restarted at ~07:01Z, 15 s into shard 3 (partial log kept as taxiclear_master_shard3.PARTIAL-restart.log, no verdict); GATE and FAIL lines of the finished shard logs:; shard 3/4 is re-run alone next in the queue (job reds-29-taxiclear-master-s3, pushed to this branch under ci/reds-29-taxiclear-master-s3/). |
| deform-ws333-cards-master | 04:22 | dropped |  |
| deform-ws333-cards-card | 04:22 | dropped |  |
| reds-29-taxiclear | 05:46 | end |  |
| a0-175-fc | 04:35 | end | FRAMECOST:; FINISHED: both sides and the compare written 2026-12-14T04:35:10Z; NOTE (WORKER-2), read from the two --json censuses (framecost.master.json, framecost.branch.json): |
| reds-28b-uismoke | 04:13 | end | COMMITHYGIENE PASS; GFX PASS; UISMOKE FAIL  GATE UISMOKE: FAIL; Chromium for these gates: Google Chrome for Testing 158.0.8127.88  - /usr/bin/google-chrome is a wrapper that runs /opt/pw-browsers/chromium-1243/chrome-linux64/chrome (with --no-sandbox as root); NOTE (WORKER-2): the line UISMOKE stops at, "MAP: the projection carries no infra (roads, zones, the tram)", is the need() at _map_smoke.js:220-221: the pin wants 129 roads, the committed pack has 130 (zones 16, links 1 fine). Same pack on master. See uismoke_diagnosis3.txt. |
| pilot-needk-6c | 03:48 | end |  |
| pilot-needk-6b | 02:43 | end |  |
| deform-bundle-keys | 01:46 | end | complete: CERTKEYS DONE seen ===== EXIT 0; KEYS lines: 1; MOVED lines: 0; lines with ERROR: 1; CERTKEYS DONE; THE LINES ASKED FOR, in full:; KEYS line(s):; MOVED lines (0):; 'fields (planes)' line(s):; ERROR lines:; NOTE (WORKER-2): run.log has no line with "field" in it at all (grep -i field: 0 hits), so the tool printed no "fields (planes)" line on this pair; with 0 moved, nothing listed fields. The whole run exited 0 and printed CERTKEYS DONE. |
| planes-fold-bs-2 | 00:14 | end | DMGUPLOAD FAIL; NOTE (WORKER-2): the "metal: child exit null SIGKILL" row is ENV, not a verdict on the code. The first metal child (the flown-bake staging, started 23:08Z) was killed by the box's out-of-memory killer. This box's only OOM kill (oom_kill 1) came while this job ran beside a0-173-fc's HOUSEWORKER (each wanted 6-8 GB; the 13.7 GB cgroup hit its limit before 23:19Z). So the metal bake-on staging has NO VERDICT here; its default-path rows (lines 12-15 of dmgupload.log) did run.; The two "cub: no hybrid fold was made" FAIL rows are the gate's own rows (no kill involved).; Time 3963 s  |
| planes-fold-bs-1 | 23:07 | dropped |  |
| pilot-needk-6 | 00:18 | dropped |  |
| a0-173-fc | 01:13 | end | FRAMECOST:; CITYHOST:; HOUSEWORKER:; FINISHED: all six sides written 2026-12-14T01:13:08Z |
| pilot-needk-5 | 22:00 | end |  |
| r39fix-a2 | 20:30 | end |  |
| reds-ws330-browser-master | 20:13 | end |  |
| reds-ws330-browser-fix | 19:25 | end |  |
| reds-35a5-uismoke | 18:37 | end |  |
| reds-28-uismoke | 18:36 | end |  |
| a0-171-s | 18:36 | end | STRIPWORKER:; PAVEXACT:; STRIPINC:; FINISHED 2026-12-13T18:36:29Z; ADDED after the run: PAVEXACT and STRIPINC print a table / check lines, not ok/FAIL rows, so 'rows: 0' above means nothing was captured, not that nothing printed. Their whole output, both sides, and the diff (< master 35a52146d, > branch fb03a52e7): |
| pilot-needk-2 | 16:10 | end |  |
| planes-fold-ms-4 | 16:56 | end |  |
| piers-cityhost | 13:58 | end |  |
| r39fix-a | 13:14 | dropped |  |
| planes-fold-ms-3 | 12:45 | dropped |  |
| rockhit1 | 13:56 | end | PART 1 build: built commit 3990b3f1e (parent 617abad9a), files: flyDiy/dev.html flyDiy/index.html flyDiy/sw.js flyDiy/version.json; pushed as claude/ci-results-rockhit1-built (tip 3990b3f1e); PARTS 2-4: queued on the built commit behind the jobs received before this one |
| deform-tw2-browser-master | 09:16 | end |  |
| deform-tw2-browser-fix | 08:30 | end |  |
| reds-628-uismoke | 07:43 | end |  |
| reds-25-uismoke | 07:43 | end |  |
| rockhit1-part1 | 06:26 | end |  |
| a0-170 | 07:43 | end | PART 1 branch dbd9cc3d6 (EXIT 1):; PART 1 master ec985f9ae (EXIT 1):; PART 1 FAIL rows by check name, numbers masked (< master only, > branch only; 'same' = the same FAIL rows both sides):; PART 2 FRAMECOST alone: waiting for the queue's running job to end (the queue is held) 2026-12-13T05:33:25Z; PART 2 rows diff (rows.diff.txt; < master ec985f9ae, > branch dbd9cc3d6; every row with its numbers):; PART 2 rows diff with numbers masked (rows that change pass/fail or wording):; PART 2 --compare (framecost.compare.txt, a = master, b = branch; EXIT 0): every count that differs:; FINISHED: both FRA |
| tailmsg-master | 07:22 | end |  |
| tailmsg-1 | 03:41 | end |  |
| reds-tiprow-keys | 01:38 | end | complete: CERTKEYS DONE seen ===== EXIT 0; KEYS lines: 1; MOVED lines: 0; lines with ERROR: 1; CERTKEYS DONE |
| garage-pusher-master | 01:26 | end |  |
| garage-tip-row-4 | 01:09 | end |  |
| plaintufts7-p3 | 23:14 | end |  |
| rw3 | 22:51 | end |  |
| plaintufts7 | 22:59 | end | PART 1 build: d82de8db5 (flyDiy/dev.html flyDiy/index.html flyDiy/sw.js flyDiy/version.json); PART 2 gates on d82de8db5 (--jobs=2, as given):; PART 3 (re-run 2026-12-12T23:01:17Z): the first attempt at 22:59Z failed instantly - the box restart changed the memory cgroup path, so the script's memory-report line hit an arithmetic error and aborted each census call before it ran; nothing was measured. Re-run alone with the right path.; PART 3 censuses (each alone, nothing beside; from the repo root: node flyDiy/tools/_framecost_check.js --census <plane> > <name>.json):; PART 3 compares (node flyDi |
| master-node-37dd-sk2of3 | 22:42 | end |  |
| reds-24-cards | 18:31 | end |  |
| reds-sat-edges | 18:31 | end |  |
| master-node-99a9-sk2of3 | 18:09 | dropped |  |
| plaintufts5 | 18:09 | stopped | PART 1 build: 491de31e9 (flyDiy/dev.html flyDiy/index.html flyDiy/sw.js flyDiy/version.json) |
| pilot-t11-b | 18:09 | stopped |  |
| a0-163-rt | 15:33 | end | ROUNDTRIP FAIL (4)  (EXIT 1); exit null lines: 0 |
| a0-163-fc2 | 15:15 | end | FRAMECOST FAIL (20)  (EXIT 1) |
| a0-163 | 15:10 | end | BUILT PASS; COMMITHYGIENE PASS; BUILD PASS; FRAMECOST FAIL (3)  (EXIT 1); COVER PASS; COVERGROW PASS; COVERBLOCKS PASS; FADES PASS; STAND PASS; GREENGRASS PASS; PROGRAMS PASS; WORLDRENDER PASS; STOL PASS |
| fleet-glass-roles | 14:40 | dropped |  |
| fleet-cards-4 | 14:40 | dropped |  |
| fleet-save-2 | 14:40 | dropped |  |
| fleet-stand-2 | 14:40 | dropped |  |
| fleet-page-1b | 14:40 | dropped |  |
| garage-open-order-red | 14:40 | dropped |  |
| garage-instant-sit-4 | 14:41 | stopped |  |
| perf-blocks-9 | 14:55 | end | ROUNDTRIP: GATE ROUNDTRIP: FAIL (3)  ===== EXIT 1 2026-12-10T14:53:38Z; DMGSCAR: GATE DMGSCAR: FAIL (2 of 111)  ===== EXIT 1 2026-12-10T14:55:26Z |
| garage-cert-reload | 14:57 | end |  |
| a0-163a | 14:22 | end | BUILT PASS; COMMITHYGIENE PASS; BUILD PASS; STOL PASS; _arch_check --only=none (FLYDIY_STALE_OK=1): EXIT 0 |
| a0-ventral | 13:53 | dropped |  |
| reds-certkeys-fri | 14:28 | end | complete: CERTKEYS DONE seen ===== EXIT 0; KEYS lines: 3; MOVED lines: 0; lines with ERROR: 1; CERTKEYS DONE |
| fleet-dry-2 | 14:04 | end | _scratch_fly102.js exit 0 2026-12-10T14:04:37Z (a scratch script, no GATE line); complete: ENDED OK seen; files from ../../fleet-dry-2: 14 |
| a0-162-fc | 13:45 | end | FRAMECOST mine (848483c98): GATE FRAMECOST: FAIL (20)  ===== EXIT 1 2026-12-10T13:45:10Z; FRAMECOST master (99a97bb1b, ws181b-3's run): GATE FRAMECOST: FAIL (20); FAIL rows: mine 20, master 20; --- FAIL rows diff (< master only, > mine only; numbers kept):; --- FAIL rows diff with numbers masked (< master only, > mine only):; --- every count that differs (framecost.compare.txt: table rows whose a and b differ, and every 'a -> b' line whose two sides differ):; --- full compare: framecost.compare.txt (49 lines) |
| a0-162 | 13:34 | end | BUILT PASS; COMMITHYGIENE PASS; GLLOSS PASS; STORY PASS; SAVE PASS; BENCH PASS; BENCHREPORT PASS; AIDS PASS; BUILD FAIL (1); UISMOKE PASS; CTXRESTORE PASS; UPDATE PASS; BACKGUARD PASS |
| fleet-dry | 13:32 | end | _scratch_fly102.js exit 1 2026-12-10T13:32:24Z (a scratch script, no GATE line); no 'ENDED OK' line (yet); files from ../../fleet-dry: 3 |
| ws181b-3 | 13:01 | end | build: 912120b3f (flyDiy/dev.html flyDiy/index.html flyDiy/sw.js flyDiy/version.json); DRYHULL PASS; BUILT PASS; COMMITHYGIENE PASS; WATER PASS; PROGRAMS PASS; WORLDRENDER PASS; HULL PASS; FRAMECOST built: GATE FRAMECOST: FAIL (20)===== EXIT 1 2026-12-10T12:50:49Z; FRAMECOST master: GATE FRAMECOST: FAIL (20)===== EXIT 1 2026-12-10T13:01:05Z; FRAMECOST compare: framecost.compare.txt (49 lines) |
| fleet-jet | 13:18 | end | step 1: exit 0 (a scratch script, no GATE line); 'done' seen; step 2: exit 0 (a scratch script, no GATE line); 'done' seen |
| pilot-t4rest | 14:22 | end | final, 2026-12-10T14:21:59Z:; CW_m: exit 0; CW_nn: exit 0; CW_p9: exit 0; GH_HOME_m: exit 0; GH_HOME_p9: exit 0; GH_w3_m: exit 0; GH_w3_p9: exit 0; J16_m: exit 0; J16_p9: exit 0; NEED_joined: exit 0; NEED_tile: exit 0; PC6_p9_7_245: exit 0; PC6_p9_9_255: exit 0 |
| glloss7 | 12:42 | end | GLLOSS PASS; BUILT PASS; COMMITHYGIENE PASS; STORY PASS; SAVE PASS; GFX PASS; FLIGHTREC PASS; CTXRESTORE PASS; BACKGUARD PASS; UPDATE PASS; UISMOKE PASS; STORAGE PASS; CARDS FAIL |
| glloss6 | 12:12 | dropped |  |
| fleet-hand | 11:50 | dropped |  |
| fleet-page-1 | 14:41 | stopped |  |
| fleet-power-1 | 11:47 | dropped |  |
| fleet-stand-1 | 11:36 | dropped |  |
| fleet-power-node | 11:44 | end | _scratch_page_power.js --node exit 0 (a scratch script, no GATE line); complete: 'done' seen |
| bench-still-3 | 11:34 | end | _scratch_bench_still.js exit 0 2026-12-10T11:34:03Z (a scratch script, no GATE line); complete: JOB END benchstill seen; files written in ci/bench-still-3: 4 |
| plaintufts4 | 17:16 | stopped | BUILT PASS; COMMITHYGIENE PASS; COVER PASS; COVERBOOT PASS; COVERIDLE PASS; FADES PASS; GFX PASS; GREENGRASS PASS; LAWN PASS; SPLAT PASS; STAND PASS; SWAY PASS; WORLDRENDER PASS |
| glloss5 | 10:56 | end | GLLOSS PASS; BUILT PASS; COMMITHYGIENE PASS; GFX PASS; FLIGHTREC PASS; CTXRESTORE PASS; BACKGUARD PASS; UPDATE PASS; UISMOKE PASS; STORAGE PASS; CARDS FAIL |
| bench-still-2 | 11:26 | end | _scratch_bench_still.js exit 0 2026-12-10T11:26:15Z (a scratch script, no GATE line); complete: JOB END benchstill seen; files written in ci/bench-still-2: 7 |
| bench-still | 10:32 | end | _scratch_bench_still.js exit 0 2026-12-10T10:32:41Z (a scratch script, no GATE line); complete: JOB END benchstill seen; files written in ci/bench-still: 3 |
| fleet-beaver-power-2 | 11:27 | end | _scratch_beaver_power2.js exit 0 (a scratch script, no GATE line) |
| fleet-beaver-power | 10:17 | dropped |  |
| perf-blocks-4 | 12:34 | end | COMMITHYGIENE PASS; COVER PASS; COVERBLOCKS FAIL  FAIL 4 a cell in the making is in no block; every plant drawn has its birth  (0 frames mid-cell, 0 without); COVERBOOT PASS; COVERGROW PASS; COVERIDLE PASS; DMGSCAR NO VERDICT  ETIMEDOUT: [spawn error] ETIMEDOUT after 1800000 ms; FADES FAIL  FAIL 4 planted in the open: every block instance carries aBorn = its birth  (16 meshes); GFX PASS; GRASSSIDES PASS; GREENGRASS PASS; LAWN PASS; MEDIA PASS; ROCKMAP FAIL  FAIL 5 THE COST round mt_strip (2 km): the mean plan of a live cell <= 1.5 ms and the map's instances <= 80 000  [1630 live cells, mean 1. |
| coverblack3 | 10:17 | end | master (cd flyDiy && node --max-old-space-size=6144 --expose-gc tools/_framecost_check.js --census cub > cub.master.json): exit 0, 24316 bytes, ended 2026-12-10T10:08:39Z; ref (cd flyDiy && node --max-old-space-size=6144 --expose-gc tools/_framecost_check.js --census cub > cub.ref.json): exit 0, 24311 bytes, ended 2026-12-10T10:17:28Z |
| petrel-load | 10:02 | end | _scratch_petrel_load.js exit 0 (a scratch script, no GATE line); complete: JOB END petrelload seen |
| fleet-beaver-rest | 09:34 | end | _scratch_beaver_rest.js exit 0 (a scratch script, no GATE line) |
| pilot-t4p9 | 11:36 | end |  |
| ws181b-2 | 09:28 | end | build: a5107cf75 (flyDiy/dev.html flyDiy/index.html flyDiy/sw.js flyDiy/version.json); DRYHULL PASS; BUILT PASS; COMMITHYGIENE PASS; WATER PASS; PROGRAMS PASS; WORLDRENDER PASS; HULL PASS; FRAMECOST SKIPPED  (World · water: to be asked for on the final tree) |
| glloss4 | 10:14 | end | GLLOSS FAIL (1); BUILT PASS; COMMITHYGIENE PASS; PAGERIG PASS; GFX PASS; FLIGHTREC PASS; CTXRESTORE PASS; BACKGUARD PASS; UPDATE PASS; CARDS FAIL; BETA FAIL; UISMOKE PASS; STORAGE PASS |
| coverblack2 | 09:55 | end | BUILT PASS; COMMITHYGIENE PASS; COVER PASS; COVERBOOT PASS; COVERIDLE PASS; FADES PASS; GFX PASS; STAND PASS; COVER: FAIL (11); COVER: PASS; FRAMECOST FAIL  FAIL cub: the page booted, rolled out and rendered its views  (exit null: ); FRAMECOST FAIL  FAIL cub stand/tris.main rose 22692000 -> 23660482 (tolerance 1 % / 2; admit with an ALLOW entry: reason + G-number) |
| plaintufts3 | 09:15 | end | BUILT PASS; COMMITHYGIENE PASS; GFX PASS; GREENGRASS PASS; FRAMECOST, both sides (full logs: framecost.ref.log, framecost.master.log):; ref (a1bfef9ff):; master (39d727578): |
| rigloss | 08:40 | end | PAGERIG PASS; COMMITHYGIENE PASS; BUILT PASS |
| glloss3 | 09:20 | end | GLLOSS PASS; BUILT PASS; COMMITHYGIENE PASS; PAGERIG PASS; GFX PASS; CTXRESTORE PASS; BACKGUARD PASS; UPDATE PASS; CARDS FAIL; BETA FAIL; UISMOKE PASS; STORAGE PASS |
| float-switch-1 | 08:29 | dropped |  |
| glloss1 | 08:36 | end | BUILT PASS; COMMITHYGIENE PASS; GLLOSS PASS; FLIGHTREC PASS; CTXRESTORE PASS; UISMOKE PASS; STORAGE PASS |
| perf-grow-3 | 10:10 | stopped | STOPPED 2026-12-10T10:10:37Z at Perf Lead's word (perf-blocks-4 replaces the rest, the 11:00 repeats included); what was running then is cut, with no verdict |
| perf-mem-3 | 08:19 | end | mem3.sh exit 0 (180 s; a reader, no GATE line); mem3.txt: 9 lines, last line: MEM3_DONE |
| fleet-cards-1 | 09:28 | end |  |
| perf-grow-2 | 08:15 | stopped | COVER PASS; COVERGROW PASS; COVERIDLE PASS; DMGSCAR FAIL  FAIL  1 a drop onto the wheels at 10 ft/s (FAR 23.473 cap): only the wheels touch - nothing recorded, no scar; FADES PASS; GRASSSIDES PASS; GREENGRASS PASS; LAWN PASS; MEDIA PASS; ROUNDTRIP NO VERDICT  no GATE line (0 of 1 shard verdicts); STAND PASS; NOTE: STOPPED at 08:15:37Z by Perf Lead (branch replaced by perf-lead-grow-3): step 4 was cut while running; steps 5-6 not run. Gates without a GATE line above were cut, not red. |
| ws181b-1 | 07:41 | end | BUILT PASS; COMMITHYGIENE PASS; DRYHULL PASS; HULL PASS; PROGRAMS PASS; WATER PASS; WORLDRENDER PASS |
| perf-pond-1 | 07:42 | end |  |
| pilot-taxi4-b-x | 07:55 | end |  |
| pilot-t4s2 | 06:53 | end |  |
