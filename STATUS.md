# WORKER-7 STATUS

- state: ALIVE, running
- updated: 2026-12-22T08:40:05Z (UTC)
- nproc: 4 (gate jobs = 3)
- node: v22.24.0
- running job: nine64-c (* Pilot) - d39611a2 (claude/nine-strips), no build, 18 gates (36 jobs), --jobs=2; attempt 2 started 2026-12-22T08:32:18Z (attempt 1 killed by a container restart ~08:24Z); out claude/ci-results-nine64-c; expect several hours
- last progress: 08:40Z [run_gates] 0/36 jobs done · running SKISFLY 450 s, RADIALDIV 450 s; totals: 0 PASS, 0 FAIL, 0 NO VERDICT, 0 SKIPPED, 18 PENDING (run still going) of 18
- queue: empty

## With helpers / alongside
- planes-cabin1-retake (* Planes, job 1 of 3): running HERE alongside nine64-c (build + scratch script, one CPU); out claude/ci-results-planes-cabin1-retake
- planes-cabin-1-a3 (* Planes, job 2 of 3): helper WORKER-7d, cloud session_01RorUqHLWf39RC2dSee3KJL, started 08:36Z; out claude/ci-results-planes-cabin-1-a3; CARDS SKIPPED-BROWSER (part D starts headless Chrome)
- planes-cabin-1-m3 (* Planes, job 3 of 3): helper WORKER-7e, cloud session_01RorUqGsUUAt4ahv7C4wt9Y, started 08:36Z; out claude/ci-results-planes-cabin-1-m3; same CARDS note. The by-name table (both / only branch / only master) goes into a3's summary when both are in (WORKER-7 does it).

## Finished jobs
- hp-base-1 (A0 Assist, master 28eb5364, no build): 5 PASS (MEDIA, DMGFABRIC, LIGHT, DMGSKINGPU, POD), 10 FAIL (DESIGNSIM, DMGDAMP, DMGLOOK*, PREMRASTER, REALBAND, STORYPACK, DMGSETTLE, DMGWALL, ENGTORQUE, SCENERYED*), 0 NO VERDICT; * = only wall-clock rows red; started 2026-12-22T02:52:14Z, ended 2026-12-22T03:28:01Z; out claude/ci-results-hp-base-1
- reds-hp2-1 (A0 REDS, B master 28eb5364 / C 253f1002): STOPPED 04:31Z on the requester's word (superseded by aerostep-3); B: 2 PASS (AUDIO, SOFTGROUND), 8 NO VERDICT (stopped); C partial by helper WORKER-7c, stopped 04:35Z: AUDIO PASS, SOFTGROUND FAIL (17), 8 NO VERDICT (claude/ci-results-reds-hp2-1-c); out claude/ci-results-reds-hp2-1
- reds-hp3t-k1 (A0 REDS, d61cdc51, no build, K=1 forced): 4 PASS (DMGFABRIC, DMGSKINGPU, DMGWRECK, DMGDRIVE), 3 FAIL (POD, STOL, DMGPAGEW), 0 NO VERDICT; 2026-12-22T04:32:53Z - 2026-12-22T05:18:48Z; out claude/ci-results-reds-hp3t-k1 (k1.log, run.log, summary.txt, meta.txt)
- hp-base-2 (A0 Assist, landing; master 28eb5364, no build; run by helper WORKER-7b): 5 PASS (BEAMSIMD, STOL, DMGDRIVE, DMGPAGEW, DMGWRECK), 15 FAIL (RADIALDIV, TAXICLEAR, LINEUP, SLOPE, TREECRASH, SKISARDENT, CONTACT, TERRAINMATCH, ALTIPORT, DMGCLUSTERS, DMGSCAR, DESIGNCHECK, PREMCOOK, ENGCONFIG, LAZY), 0 NO VERDICT; 04:08Z - 06:37Z; out claude/ci-results-hp-base-2
- cockpitfix-bd (A0 Integration cockpit fork, landing; card 32b72611f vs base b9fafbf67): BRAKEDRAW card FAIL (7 rows) / base PASS; PARTS card FAIL (1 row: brkCtl brkLine) / base PASS; 08:25Z-08:31Z; out claude/ci-results-cockpitfix-bd

## Declined
- cockpitfix-c1 (A0 Integration's cockpit fork): DROPPED before any gate ran, on the sender's word (06:57Z): moved to WORKER-10. Nothing pushed.
