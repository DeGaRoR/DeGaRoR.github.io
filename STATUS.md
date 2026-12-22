# WORKER-7 STATUS

- state: ALIVE, running
- updated: 2026-12-22T12:27:45Z (UTC)
- nproc: 4 (gate jobs = 3)
- node: v22.24.0
- running job: nine64-c attempt 4 (* Pilot) + openfus-touch-m attempt 2 (A0 via * Garage), both here, 2 jobs each
- last progress: 12:27Z nine64-c: 9/36 jobs done · running TOUR/3 764 s, UNIFY/0 255 s;  openfus-touch-m: 52/54 jobs done · running CLOUD 969 s; 
- queue: ninefl-3|* Pilot|received 11:48Z;planes-cabin-1-b1|* Planes|received 12:20Z

## With helpers / alongside
- a0-hp3-2 (A0 Assist, LANDING, third cut; 579fb232f, built): its own lane on helper WORKER-7f, cloud session_01RorUqFjAsdcDqrL3Qw17i4, started 09:37Z; out claude/ci-results-a0-hp3-2. SKIPPED-BROWSER (node-only runner, withheld): BETA, LIVERYFRAME (plane_shot.js -> headless Chromium), CLOUDSOFT, TREESHEETS (page_rig.js); more may follow after the helper reads each gate header (page gates -> SKIPPED-BROWSER, fps / wall-clock gates -> SKIPPED-TIMING), named in its summary.txt. All 5 helper sessions are now in use.
- openfus-touch-m (A0 via * Garage): attempt 2 running HERE beside nine64-c (attempt 1 cut ~09:33Z when the idle container was reclaimed) - master 8dec759d6 built, 49 gates (PRECISE SKIPPED-BROWSER), --jobs=2; out claude/ci-results-openfus-touch-m
- planes-cabin-1-a3 (* Planes, job 2 of 3): helper WORKER-7d, cloud session_01RorUqHLWf39RC2dSee3KJL, started 08:36Z; out claude/ci-results-planes-cabin-1-a3; CARDS SKIPPED-BROWSER (part D starts headless Chrome)
- planes-cabin-1-m3 (* Planes, job 3 of 3): helper WORKER-7e, cloud session_01RorUqGsUUAt4ahv7C4wt9Y, started 08:36Z; out claude/ci-results-planes-cabin-1-m3; same CARDS note. The by-name table (both / only branch / only master) goes into a3's summary when both are in (WORKER-7 does it).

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

## Declined
- cockpitfix-c1 (A0 Integration's cockpit fork): DROPPED before any gate ran, on the sender's word (06:57Z): moved to WORKER-10. Nothing pushed.
- reds-hp3r-2a (A0 REDS): DROPPED mid-run at 09:48Z on the requester's word (covered by a0-hp3-2); no verdicts
- planes-cabin-1-b1 (* Planes), PART DECLINED 12:20Z: copying the five built files (index.html, dev.html, sw.js, version.json, tools/flight_core.js) into the results branch - the runner never commits or pushes built files. The build and the five gates run as asked; summary gives the build id and each built file's sha256 instead.
