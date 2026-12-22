# WORKER-6 STATUS

- updated: 2026-12-22T07:22:55Z (UTC)
- machine: 4 CPUs, 15 GiB RAM, no swap, node v22.24.0, full (unshallow) clone
- running: none
- last progress: 2026-12-22T07:22:55Z a0-boathull-diag finished

## Queue (in order)
1. dc3v3-pics (A0 Integration): a7ba2a271 [build]; PLANELISTS,MEDIA,PLANEFICHE (BETA SKIPPED-BROWSER); out claude/ci-results-dc3v3-pics. Starts after openfus1-gates-b.

## Finished jobs
- a0-sound-3 WITHDRAWN at 04:13Z, not started here: A0's sound fork moved it to WORKER-5
- pl-aero3-ski WITHDRAWN at 04:31Z, not started here: * Perf Lead says ref 50391a233 is superseded and it runs elsewhere
- reds-hp3t2-k3 (* A0 REDS, run by the helper WORKER-6b, checked here): DONE on 100397105, build b84c8a8a5702 as expected: PASS 4 / FAIL 3 / NO VERDICT 0 of 7; red: DMGFABRIC (9 rows), POD (6 'no pod' rows), STOL (1 row: floats); captures exit 0/0/0, _pod_base.json + stol_baseline.json.gz in the folder -> claude/ci-results-reds-hp3t2-k3 (49bf3636d)
- dc3v3-m3 (A0 Integration, run by the helper WORKER-6e, checked here): DONE on b9fafbf67 (HEAD checked, built locally): PASS 3 / FAIL 1 / NO VERDICT 0 of 4; red: ENGCONFIG (7 rows: quad never wings-level on the downwind; pushpull / trimotor / four load != the saved aeroplane) -> claude/ci-results-dc3v3-m3 (c299ac442)
- a0-labwater-cmp (A0 Integration, run by the helper WORKER-6f, checked here): DONE. Base 6be44eee7: SKIS / STOL / BEAMSIMD FAIL. Master b9fafbf67: all 3 PASS. WATERDAMP SKIPPED-TIMING. By check name, every labwater-1 FAIL row of SKIS, STOL and BEAMSIMD is red word for word on base and on no row on master: those reds come from claude/a0-labmenu, not from the lab-water change. The one row red only on labwater-1 is WATERDAMP's wall-clock row -> claude/ci-results-a0-labwater-cmp (14907513b)
- a0-hp-4 PARTIAL, DROPPED 06:47Z at A0's word (a0-hp-1..5 obsolete: hp-test-2 published, hp-test-3 replaces them). L01-L15 ran; L16 cut; L17-L26 and the base run not done. PASS 97 / FAIL 11 / NO VERDICT 1 / SKIPPED 6 / not run 11 of 126; red: FLIGHTQ,SKIS,BENCH,SOFTGROUND,DMGTYRE,JOINPARITY,TAKEOFF,WINGFLEX,TAILWHEEL,DMGGEAR,DESTTO,APSMOOTH -> claude/ci-results-a0-hp-4 (fab6e5c)
- cockpitfix-c1 WITHDRAWN at 06:55Z, not started here: A0's cockpit fork moved it to WORKER-7 (this queue is 10-15 h)
- a0-boathull-diag: DONE a0-boathull-diag on b320dd867: 1 commands run (exit codes below) -> claude/ci-results-a0-boathull-diag

## Notes / declined
- a0-hp-4 (* A0 Assist, landing job): its list was run line by line. SKIPPED-BROWSER: PHONETAP (page_rig), PRECISE (plane_shot's real garage in Chrome), DMGGLASS (Chromium/Playwright), SOFTGPU (soft_still + Playwright), IMPSHARE (page_rig). SKIPPED-TIMING: BENCHTIME. Reason: this worker's standing rule is node-only, no browser or timing gates. These 6 gates need a browser lane, or the box. The lines are L11 (PHONETAP, PRECISE and DMGGLASS taken out of the --only list), L8 (BENCHTIME taken out), and L24 (SOFTGPU) and L25 (IMPSHARE), each skipped whole.
- 03:59Z: the container restarted during a0-hp-4 L13 (COVERBLOCKS,ACCEPT,DMGCERT,TAKEOFF), started 03:47Z. Its partial log is kept as ci/a0-hp-4/L13-cut-by-restart.log (CUT, no verdict taken from it). The job resumed with a fresh fetch, a new HEAD check, then L13 run again whole. L01-L12 and the JOINPARITY rerun are kept as they were.
- reds-hp3t2-k3 (* A0 REDS, URGENT) DELEGATED at 04:34Z to a helper cloud session, [CLOUD] WORKER-6b (session_01RorUqFqYr6K4Hvv3jV6KCt). This lane is held by a0-hp-4 (one lane) for 2+ more hours. The job is unchanged: the same ref, the exact command, the same out branch claude/ci-results-reds-hp3t2-k3 (only ci/reds-hp3t2-k3/, no built files). Watch that branch for DONE.
- pl-edit-g2 (* Perf Lead): SKIPPED-BROWSER GARAGEBUGS-PAGE (the real garage via plane_shot.js) and CARDS (launches Chrome when one is found), on both sides. Reason: node-only worker. They need a browser lane.
- 05:06Z at A0 Integration's ask (run the queue in parallel with helpers): the queue was handed to two helper cloud sessions that use this worker's own runner (kit: branch claude/ci-results-worker6-kit). The commands and out branches are unchanged.
  - WORKER-6c (session_01RorUqEXnFEnvk1Ksgg2CwA, status claude/ci-results-worker6c-status): a0-labwater-1, a0-boathull-svg, a0-rt-fix-3
  - WORKER-6d (session_01RorUqH4BeKDHEhJGFUoyQG, status claude/ci-results-worker6d-status): labend-3 (DONE), pilot-turnaround-1, pl-edit-g2 (side A: * Perf Lead's update 2 = 440256c18, superseding 737f12009 and 857849f1e. NOT PUSHED YET at 06:42Z; 6d told to hold until a watcher here pins it in the kit)
  - WORKER-6b (session_01RorUqFqYr6K4Hvv3jV6KCt, status claude/ci-results-worker6b-status): reds-hp3t2-k3 (DONE); it declined dc3v3-m3 (its brief allowed one job)
  This lane: a0-hp-4 only (on L15 of L26 at 05:04Z, then its red gates on the base). New jobs go here as usual.
  - WORKER-6e (session_01RorUqEzJRfvntJC4ZYHxhZ, status claude/ci-results-worker6e-status): dc3v3-m3 (A0 Integration, master b9fafbf67), started 05:26Z
  - WORKER-6f (session_01RorUqGf9owLdzsGdaZUayE, status claude/ci-results-worker6f-status): a0-labwater-cmp (A0 Integration): base 6be44eee7 and master b9fafbf67, SKIS,STOL,BEAMSIMD, plus a table by check name over labwater-1 / base / master. Started 05:38Z. That is all 5 helper sessions the user allowed: new jobs now queue here, behind a0-hp-4.
- TIMING FLAG (05:38Z): GATE WATERDAMP has a wall-clock row (_waterdamp_check.js:108, 'no runaway cost - the median frame sinking X ms within 2 x the floating ditch's Y ms', from performance.now()). This worker missed it when WATERDAMP was in a0-hp-4 L09 (PASS there) and in a0-labwater-1 (FAIL there, on that row alone). On a shared cloud box that row measures the machine, so neither verdict says anything about the code. WATERDAMP is SKIPPED-TIMING in a0-labwater-cmp, and from now on in every job here.
- openfus1-gates-b (* Garage): the sent cmd was the whole core battery (no --only). Skipped here, node-only rule: SKIPPED-BROWSER CLOUDSOFT, PHONETAP, DMGCERTCOST, DMGGLASS, DMGDETERMINISM, CARDS, GARAGEBUGS-PAGE, BETA, PRECISE, GARAGETAPS, SHEETWORKER, NOCONES, TREESHEETS, IMPSHARE, PAGERIG, LAZY. SKIPPED-TIMING BENCHTIME, WATERDAMP, SOILWET, TESTFIELD, PREMISES, BIPLANE, TAKEOFF, DMGSCUFF, ROCKMAP, DUST, SNOWMUDFX (each has a verdict row on a measured time). They need the box. The timing list comes from a code scan for clock-measured verdicts; a timing row that is phrased differently could have been missed.
- TIMING FLAG on a0-hp-4: its list held SOILWET (L7), PREMISES (L9), WATERDAMP (L9), SNOWMUDFX (L6), ROCKMAP (L12) and TAKEOFF (L13), which have verdict rows on measured time. They ran there before this was seen. Their verdicts on this cloud box partly measure the machine. a0-hp-4's summary will say so at the end.
- 06:48Z A0: a0-hp-1..5 obsolete -> a0-hp-4 dropped (partial pushed). Queue in A0's order: openfus1-gates-b, cockpitfix-c1, dc3v3-pics. 'a0-slope / labwater leftovers': no such job has reached this worker (a0-labwater-1 and a0-labwater-cmp are DONE). Send the job text and it joins the queue.
