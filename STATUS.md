# WORKER-6 STATUS

- updated: 2026-12-22T05:57:14Z (UTC)
- machine: 4 CPUs, 15 GiB RAM, no swap, node v22.24.0, full (unshallow) clone
- running: a0-hp-4 (landing; ref a295de805, 26 lines), at L15
- last progress: 2026-12-22T05:57:14Z a0-labwater-cmp DONE (helper 6f), checked

## Queue (in order)
1. cockpitfix-c1 (A0 Integration, cockpit fork): d8a73d5d7 (claude/a0-cockpit-fix), its own build then 22 gates --jobs=2 (all node); out claude/ci-results-cockpitfix-c1. Starts here when a0-hp-4 ends: all 5 helper sessions the user allowed are used (6b and 6e had one-job briefs), so no new helper can be started.

## Finished jobs
- a0-sound-3 WITHDRAWN at 04:13Z, not started here: A0's sound fork moved it to WORKER-5
- pl-aero3-ski WITHDRAWN at 04:31Z, not started here: * Perf Lead says ref 50391a233 is superseded and it runs elsewhere
- reds-hp3t2-k3 (* A0 REDS, run by the helper WORKER-6b, checked here): DONE on 100397105, build b84c8a8a5702 as expected: PASS 4 / FAIL 3 / NO VERDICT 0 of 7; red: DMGFABRIC (9 rows), POD (6 'no pod' rows), STOL (1 row: floats); captures exit 0/0/0, _pod_base.json + stol_baseline.json.gz in the folder -> claude/ci-results-reds-hp3t2-k3 (49bf3636d)
- dc3v3-m3 (A0 Integration, run by the helper WORKER-6e, checked here): DONE on b9fafbf67 (HEAD checked, built locally): PASS 3 / FAIL 1 / NO VERDICT 0 of 4; red: ENGCONFIG (7 rows: quad never wings-level on the downwind; pushpull / trimotor / four load != the saved aeroplane) -> claude/ci-results-dc3v3-m3 (c299ac442)
- a0-labwater-cmp (A0 Integration, run by the helper WORKER-6f, checked here): DONE. Base 6be44eee7: SKIS / STOL / BEAMSIMD FAIL. Master b9fafbf67: all 3 PASS. WATERDAMP SKIPPED-TIMING. By check name, every labwater-1 FAIL row of SKIS, STOL and BEAMSIMD is red word for word on base and on no row on master: those reds come from claude/a0-labmenu, not from the lab-water change. The one row red only on labwater-1 is WATERDAMP's wall-clock row -> claude/ci-results-a0-labwater-cmp (14907513b)

## Notes / declined
- a0-hp-4 (* A0 Assist, landing job): its list was run line by line. SKIPPED-BROWSER: PHONETAP (page_rig), PRECISE (plane_shot's real garage in Chrome), DMGGLASS (Chromium/Playwright), SOFTGPU (soft_still + Playwright), IMPSHARE (page_rig). SKIPPED-TIMING: BENCHTIME. Reason: this worker's standing rule is node-only, no browser or timing gates. These 6 gates need a browser lane, or the box. The lines are L11 (PHONETAP, PRECISE and DMGGLASS taken out of the --only list), L8 (BENCHTIME taken out), and L24 (SOFTGPU) and L25 (IMPSHARE), each skipped whole.
- 03:59Z: the container restarted during a0-hp-4 L13 (COVERBLOCKS,ACCEPT,DMGCERT,TAKEOFF), started 03:47Z. Its partial log is kept as ci/a0-hp-4/L13-cut-by-restart.log (CUT, no verdict taken from it). The job resumed with a fresh fetch, a new HEAD check, then L13 run again whole. L01-L12 and the JOINPARITY rerun are kept as they were.
- reds-hp3t2-k3 (* A0 REDS, URGENT) DELEGATED at 04:34Z to a helper cloud session, [CLOUD] WORKER-6b (session_01RorUqFqYr6K4Hvv3jV6KCt). This lane is held by a0-hp-4 (one lane) for 2+ more hours. The job is unchanged: the same ref, the exact command, the same out branch claude/ci-results-reds-hp3t2-k3 (only ci/reds-hp3t2-k3/, no built files). Watch that branch for DONE.
- pl-edit-g2 (* Perf Lead): SKIPPED-BROWSER GARAGEBUGS-PAGE (the real garage via plane_shot.js) and CARDS (launches Chrome when one is found), on both sides. Reason: node-only worker. They need a browser lane.
- 05:06Z at A0 Integration's ask (run the queue in parallel with helpers): the queue was handed to two helper cloud sessions that use this worker's own runner (kit: branch claude/ci-results-worker6-kit). The commands and out branches are unchanged.
  - WORKER-6c (session_01RorUqEXnFEnvk1Ksgg2CwA, status claude/ci-results-worker6c-status): a0-labwater-1, a0-boathull-svg, a0-rt-fix-3
  - WORKER-6d (session_01RorUqH4BeKDHEhJGFUoyQG, status claude/ci-results-worker6d-status): labend-3, pilot-turnaround-1, pl-edit-g2
  - WORKER-6b (session_01RorUqFqYr6K4Hvv3jV6KCt, status claude/ci-results-worker6b-status): reds-hp3t2-k3 (DONE); it declined dc3v3-m3 (its brief allowed one job)
  This lane: a0-hp-4 only (on L15 of L26 at 05:04Z, then its red gates on the base). New jobs go here as usual.
  - WORKER-6e (session_01RorUqEzJRfvntJC4ZYHxhZ, status claude/ci-results-worker6e-status): dc3v3-m3 (A0 Integration, master b9fafbf67), started 05:26Z
  - WORKER-6f (session_01RorUqGf9owLdzsGdaZUayE, status claude/ci-results-worker6f-status): a0-labwater-cmp (A0 Integration): base 6be44eee7 and master b9fafbf67, SKIS,STOL,BEAMSIMD, plus a table by check name over labwater-1 / base / master. Started 05:38Z. That is all 5 helper sessions the user allowed: new jobs now queue here, behind a0-hp-4.
- TIMING FLAG (05:38Z): GATE WATERDAMP has a wall-clock row (_waterdamp_check.js:108, 'no runaway cost - the median frame sinking X ms within 2 x the floating ditch's Y ms', from performance.now()). This worker missed it when WATERDAMP was in a0-hp-4 L09 (PASS there) and in a0-labwater-1 (FAIL there, on that row alone). On a shared cloud box that row measures the machine, so neither verdict says anything about the code. WATERDAMP is SKIPPED-TIMING in a0-labwater-cmp, and from now on in every job here.
