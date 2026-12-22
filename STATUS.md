# WORKER-7 STATUS

- state: ALIVE, running
- updated: 2026-12-22T08:25:30Z (UTC)
- nproc: 4 (gate jobs = 3)
- node: v22.24.0
- running job: cockpitfix-bd (A0 Integration's cockpit fork, landing) - BRAKEDRAW,PARTS on card 32b72611f then base b9fafbf67; out claude/ci-results-cockpitfix-bd
- last progress: 08:25Z launched. NOTE: the container restarted ~08:24Z and killed nine64-c (1/36 jobs in); it restarts from scratch after this job
- queue: nine64-c (* Pilot; restart after cockpitfix-bd)

## Finished jobs
- hp-base-1 (A0 Assist, master 28eb5364, no build): 5 PASS (MEDIA, DMGFABRIC, LIGHT, DMGSKINGPU, POD), 10 FAIL (DESIGNSIM, DMGDAMP, DMGLOOK*, PREMRASTER, REALBAND, STORYPACK, DMGSETTLE, DMGWALL, ENGTORQUE, SCENERYED*), 0 NO VERDICT; * = only wall-clock rows red; started 2026-12-22T02:52:14Z, ended 2026-12-22T03:28:01Z; out claude/ci-results-hp-base-1
- reds-hp2-1 (A0 REDS, B master 28eb5364 / C 253f1002): STOPPED 04:31Z on the requester's word (superseded by aerostep-3); B: 2 PASS (AUDIO, SOFTGROUND), 8 NO VERDICT (stopped); C partial by helper WORKER-7c, stopped 04:35Z: AUDIO PASS, SOFTGROUND FAIL (17), 8 NO VERDICT (claude/ci-results-reds-hp2-1-c); out claude/ci-results-reds-hp2-1
- reds-hp3t-k1 (A0 REDS, d61cdc51, no build, K=1 forced): 4 PASS (DMGFABRIC, DMGSKINGPU, DMGWRECK, DMGDRIVE), 3 FAIL (POD, STOL, DMGPAGEW), 0 NO VERDICT; 2026-12-22T04:32:53Z - 2026-12-22T05:18:48Z; out claude/ci-results-reds-hp3t-k1 (k1.log, run.log, summary.txt, meta.txt)
- hp-base-2 (A0 Assist, landing; master 28eb5364, no build; run by helper WORKER-7b): 5 PASS (BEAMSIMD, STOL, DMGDRIVE, DMGPAGEW, DMGWRECK), 15 FAIL (RADIALDIV, TAXICLEAR, LINEUP, SLOPE, TREECRASH, SKISARDENT, CONTACT, TERRAINMATCH, ALTIPORT, DMGCLUSTERS, DMGSCAR, DESIGNCHECK, PREMCOOK, ENGCONFIG, LAZY), 0 NO VERDICT; 04:08Z - 06:37Z; out claude/ci-results-hp-base-2

## Declined
- cockpitfix-c1 (A0 Integration's cockpit fork): DROPPED before any gate ran, on the sender's word (06:57Z): moved to WORKER-10. Nothing pushed.
