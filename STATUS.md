# WORKER-2 status, 2026-12-10 14:08Z

Written by a watcher at every job start and end (A0 REDS asked). The same file is at ci/worker2-status/STATUS.md. Results: branch claude/ci-results-<job>.

## Running now
- **plaintufts4**, started 11:02Z: BUILT PASS; COMMITHYGIENE PASS; COVER PASS; COVERBOOT PASS; COVERIDLE PASS; FADES PASS; GFX PASS; GREENGRASS PASS; LAWN PASS; SPLAT PASS; STAND PASS; SWAY PASS; WORLDRENDER PASS
- **fleet-page-1**, started 11:48Z
- **perf-blocks-4 steps 3-4**, started 11:48Z
- **pilot-t4rest**, started 12:34Z: partial, 2026-12-10T14:03:52Z:; CW_m: exit 0; CW_nn: exit 0; CW_p9: exit 0; GH_HOME_m: exit 0; GH_HOME_p9: exit 0; GH_w3_m: exit 0; GH_w3_p9: exit 0; J16_m: exit 0; J16_p9: exit 0; NEED_joined: exit 0; NEED_tile: exit 0; TF_nn_dc3: RUNNING; TF_nn_jodel: exit 0
- **reds-certkeys-fri**, started 13:45Z: PARTIAL at 2026-12-10T14:05:30Z (still running); KEYS lines: 0; MOVED lines: 0; lines with ERROR: 1
- **a0-163a**, started 14:08Z

## Waiting beside the queue (side worktrees)
- **perf-blocks-4 steps 3-4** (Perf Lead): PAVEMENT 3+3 and ROUNDTRIP 1+1 alone (--jobs=1), when my side jobs and the running queue job are done (no new queue job starts then), by 13:00Z at the latest.
- **plaintufts4 part 4** (World · rocks & ground): the cub/cessna FRAMECOST counts, one at a time, after perf-blocks-4, with no new queue job beside.
- **glloss6** (World; ready due 15:30Z): in /workspace/wt-freight right after perf-blocks-4's alone runs (by 13:30Z at the latest): GLLOSS first, then the build, then 12 gates.
- **pilot-t4rest** (Pilot): in /workspace/wt-b2 right after perf-blocks-4's last alone run (ROUNDTRIP on the parent, running now); built, no time limit; an early push when GH_HOME_p9 and GH_HOME_m end, then every 20 min.
- master-node-e2795-sk2of3: RETIRED (A0 REDS), replaced by master-node-99a9-sk2of3 (queued last, 10 batches, 161 gates; see its meta.txt)
- bench-sweep (Planes · seaplanes): side job in wt-m5, nice 19, waits for plaintufts4 part 4 AND Pilot's taxi-4 set (A0 Integration's order), then runs (hours); push every 40 min to claude/ci-results-bench-sweep
- a0-162 (A0 Assist, urgent 14:30Z): side job in wt-freight; built commit 848483c98 -> claude/ci-results-a0-162-built; 13 gates one at a time
- a0-162-fc (A0 Assist, urgent): FRAMECOST on 848483c98 as ws181b-3's mine, compared with ws181b-3's master.json; right after a0-162
- CORRECTION ws181b-3: my 13:01Z report quoted the wrong compare file (an old evidence file). The real framecost.compare.txt: no draw/mesh/material count moved on cub or cessna; the FAIL rows are the same 20 on both sides; only memory moved (heapUsed -0.5 MiB, rss +-20 MiB)
- reds-certkeys-fri (A0 REDS, before Friday's landing): beside the queue in /workspace/ck (flyDiy-only sparse clone at 0bbf58d32), starts right after a0-162-fc; push every 10 min + end
- reds-certkeys-7dec (A0 REDS): the same way, after reds-d56-2 is done (and after certkeys-fri)
- ORDER until Fri 10:00 (A0 Integration): 1 Assist landings + Perf Lead ROUNDTRIP/DMGSCAR (cover fix) 2 reds-certkeys-fri 3 Pilot's taxi-4 set (~17:00Z, next after the running job) 4 the rest as queued; bench-sweep and the baseline after taxi-4
- garage-cert-reload (A0 REDS for Garage): side job in wt-freight right after reds-certkeys-fri (pages up to 8 GB); push after 'first reload' and at the end; limit 90 min
- a0-ventral (A0 Assist): CANCELLED by its sender before it started; nothing run, nothing pushed. Keeping a slot free for tonight's landing job (~16:00Z)
- a0-163a (A0 Assist, tonight's landing, by 15:30Z): side job in wt-gis; built -> claude/ci-results-a0-163a-built; BUILT COMMITHYGIENE BUILD STOL + _arch_check --only=none; a red re-run on master 848483c98 in wt-m5

## The queue, in order (one job at a time in /workspace/wt)
| # | job | SHA |
|---|---|---|
| 1 | fleet-page-1b | 51e23fa36 |
| 2 | fleet-stand-2 | ecf7a210a |
| 3 | fleet-save-2 | 4e19983d5 |
| 4 | fleet-cards-4 | 6ad7e6c71 |
| 5 | fleet-glass-roles | d46fbea42 |
| 6 | reds-d56-2 | d56dcfafc |
| 7 | reds-bootlift | 6b41abfec |
| 8 | reds-jp-cap | d56dcfafc |
| 9 | reds-page-2 | 39d727578 |
| 10 | reds-21-derived | 1cdb76c15 |
| 11 | garage-instant-sit-4 | ea27cd0d2 |
| 12 | garage-open-order-red | ecbba5d08 |
| 13 | float-listed | 18e69c091 |
| 14 | refusals | 889575606 |
| 15 | petrel-load-7 | 9c809a485 |
| 16 | petrel-nominal | 2962a726d |
| 17 | master-node-99a9-sk2of3 | 99a97bb1b |

## Ended since 06:40Z, newest first
| job | ended | how | summary |
|---|---|---|---|
| a0-ventral 13:53:03 |  | dropped |  |
| fleet-dry-2 | 14:04 | end | _scratch_fly102.js exit 0 2026-12-10T14:04:37Z (a scratch script, no GATE line); complete: ENDED OK seen; files from ../../fleet-dry-2: 14 |
| fleet-dry retry |  | dropped |  |
| a0-162-fc | 13:45 | end | FRAMECOST mine (848483c98): GATE FRAMECOST: FAIL (20)  ===== EXIT 1 2026-12-10T13:45:10Z; FRAMECOST master (99a97bb1b, ws181b-3's run): GATE FRAMECOST: FAIL (20); FAIL rows: mine 20, master 20; --- FAIL rows diff (< master only, > mine only; numbers kept):; --- FAIL rows diff with numbers masked (< master only, > mine only):; --- every count that differs (framecost.compare.txt: table rows whose a and b differ, and every 'a -> b' line whose two sides differ):; --- full compare: framecost.compare.txt (49 lines) |
| a0-162 | 13:34 | end | BUILT PASS; COMMITHYGIENE PASS; GLLOSS PASS; STORY PASS; SAVE PASS; BENCH PASS; BENCHREPORT PASS; AIDS PASS; BUILD FAIL (1); UISMOKE PASS; CTXRESTORE PASS; UPDATE PASS; BACKGUARD PASS |
| fleet-dry | 13:32 | end | _scratch_fly102.js exit 1 2026-12-10T13:32:24Z (a scratch script, no GATE line); no 'ENDED OK' line (yet); files from ../../fleet-dry: 3 |
| ws181b-3 | 13:01 | end | build: 912120b3f (flyDiy/dev.html flyDiy/index.html flyDiy/sw.js flyDiy/version.json); DRYHULL PASS; BUILT PASS; COMMITHYGIENE PASS; WATER PASS; PROGRAMS PASS; WORLDRENDER PASS; HULL PASS; FRAMECOST built: GATE FRAMECOST: FAIL (20)===== EXIT 1 2026-12-10T12:50:49Z; FRAMECOST master: GATE FRAMECOST: FAIL (20)===== EXIT 1 2026-12-10T13:01:05Z; FRAMECOST compare: framecost.compare.txt (49 lines) |
| fleet-jet | 13:18 | end | step 1: exit 0 (a scratch script, no GATE line); 'done' seen; step 2: exit 0 (a scratch script, no GATE line); 'done' seen |
| glloss7 | 12:42 | end | GLLOSS PASS; BUILT PASS; COMMITHYGIENE PASS; STORY PASS; SAVE PASS; GFX PASS; FLIGHTREC PASS; CTXRESTORE PASS; BACKGUARD PASS; UPDATE PASS; UISMOKE PASS; STORAGE PASS; CARDS FAIL |
| glloss6 | 12:12 | dropped |  |
| fleet-hand | 11:50 | dropped |  |
| fleet-power-1 | 11:47 | dropped |  |
| fleet-stand-1 | 11:36 | dropped |  |
| fleet-power-node | 11:44 | end | _scratch_page_power.js --node exit 0 (a scratch script, no GATE line); complete: 'done' seen |
| bench-still-3 | 11:34 | end | _scratch_bench_still.js exit 0 2026-12-10T11:34:03Z (a scratch script, no GATE line); complete: JOB END benchstill seen; files written in ci/bench-still-3: 4 |
| fleet-fin-today, fleet-fin-pre141, fleet-fin-with141, fleet-fin-dec2 | 11:26 | dropped |  |
| glloss5 | 10:56 | end | GLLOSS PASS; BUILT PASS; COMMITHYGIENE PASS; GFX PASS; FLIGHTREC PASS; CTXRESTORE PASS; BACKGUARD PASS; UPDATE PASS; UISMOKE PASS; STORAGE PASS; CARDS FAIL |
| bench-still-2 | 11:26 | end | _scratch_bench_still.js exit 0 2026-12-10T11:26:15Z (a scratch script, no GATE line); complete: JOB END benchstill seen; files written in ci/bench-still-2: 7 |
| fleet-cards-3 step 2 | 10:24 | dropped |  |
| bench-still | 10:32 | end | _scratch_bench_still.js exit 0 2026-12-10T10:32:41Z (a scratch script, no GATE line); complete: JOB END benchstill seen; files written in ci/bench-still: 3 |
| fleet-beaver-power-2 | 11:27 | end | _scratch_beaver_power2.js exit 0 (a scratch script, no GATE line) |
| fleet-beaver-power | 10:17 | dropped |  |
| perf-blocks-4 | 12:34 | end | COMMITHYGIENE PASS; COVER PASS; COVERBLOCKS FAIL  FAIL 4 a cell in the making is in no block; every plant drawn has its birth  (0 frames mid-cell, 0 without); COVERBOOT PASS; COVERGROW PASS; COVERIDLE PASS; DMGSCAR NO VERDICT  ETIMEDOUT: [spawn error] ETIMEDOUT after 1800000 ms; FADES FAIL  FAIL 4 planted in the open: every block instance carries aBorn = its birth  (16 meshes); GFX PASS; GRASSSIDES PASS; GREENGRASS PASS; LAWN PASS; MEDIA PASS; ROCKMAP FAIL  FAIL 5 THE COST round mt_strip (2 km): the mean plan of a live cell <= 1.5 ms and the map's instances <= 80 000  [1630 live cells, mean 1. |
| coverblack3 | 10:17 | end | master (cd flyDiy && node --max-old-space-size=6144 --expose-gc tools/_framecost_check.js --census cub > cub.master.json): exit 0, 24316 bytes, ended 2026-12-10T10:08:39Z; ref (cd flyDiy && node --max-old-space-size=6144 --expose-gc tools/_framecost_check.js --census cub > cub.ref.json): exit 0, 24311 bytes, ended 2026-12-10T10:17:28Z |
| petrel-load | 10:02 | end | _scratch_petrel_load.js exit 0 (a scratch script, no GATE line); complete: JOB END petrelload seen |
| fleet-cards-3 step 1 | 10:17 | end |  |
| fleet-beaver-rest | 09:34 | end | _scratch_beaver_rest.js exit 0 (a scratch script, no GATE line) |
| pilot-t4p9 | 11:36 | end | STEP 1, the short strips (no verdict of their own; one line per take-off, as printed):; STEP 2, TDLINE per plane (from its own GATE line): |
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
| pilot-taxi4-b-x after batch 1 | 07:55 | stopped |  |
| perf-grow-2 | 08:15 | stopped | COVER PASS; COVERGROW PASS; COVERIDLE PASS; DMGSCAR FAIL  FAIL  1 a drop onto the wheels at 10 ft/s (FAR 23.473 cap): only the wheels touch - nothing recorded, no scar; FADES PASS; GRASSSIDES PASS; GREENGRASS PASS; LAWN PASS; MEDIA PASS; ROUNDTRIP NO VERDICT  no GATE line (0 of 1 shard verdicts); STAND PASS; NOTE: STOPPED at 08:15:37Z by Perf Lead (branch replaced by perf-lead-grow-3): step 4 was cut while running; steps 5-6 not run. Gates without a GATE line above were cut, not red. |
| ws181b-1 | 07:41 | end | BUILT PASS; COMMITHYGIENE PASS; DRYHULL PASS; HULL PASS; PROGRAMS PASS; WATER PASS; WORLDRENDER PASS |
| perf-pond-1 | 07:42 | end |  |
| pilot-taxi4-b-x | 07:55 | end |  |
| pilot-t4s2 | 06:53 | end |  |
