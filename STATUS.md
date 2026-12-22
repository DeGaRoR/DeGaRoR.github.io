# [CLOUD] WORKER-9 STATUS

- updated: 2026-12-22T04:04:58Z (UTC)
- nproc: 4, node v22.24.0

- state: ALIVE, BUSY (4 of 5 allowed helper sessions running Livery jobs, per the user's "you may spawn new cloud sessions if required, up to 5 more")

## Running
- deform-cert-b (from * Deform, c5fa383ed claude/deform-cert-wip, built uncommitted): 8 lines through run_gates_long.js, here, one after another. Started 03:22Z. Push after each line. Line 1 done 03:44Z: 5 PASS / 3 FAIL (SLOPE, DMGWRECK, BEAMSIMD); line 2 done 03:58Z; line 3 running. Browser gates DMGCERTCOST, PILOTPAGE, CARDS = SKIPPED-BROWSER.
- heads-1 (from * Livery): handed to helper session "[CLOUD] WORKER-9 helper: heads-1" (03:26Z). out: claude/ci-results-heads-1
- garageids-2 (from * Livery): handed to helper "[CLOUD] WORKER-9 helper: garageids-2" (03:26Z). out: claude/ci-results-garageids-2
- baron-1 (from * Livery): handed to helper "[CLOUD] WORKER-9 helper: baron-1" (03:26Z). out: claude/ci-results-baron-1
- nine63-d + master-pilotreds (from * Pilot): handed to helper "[CLOUD] WORKER-9 helper: nine63-d + master-pilotreds" (03:36Z). out: claude/ci-results-nine63-d, claude/ci-results-master-pilotreds (TOW, MISSIONFEAS, DESIGNSIM checked node-only)
(All gates named in the three Livery jobs checked node-only: GARAGEIDS/ENGHEADS/JOINPARITY boot dev.html inside node via _page_node.js.)

## Queue (in order)
(empty)

## Finished
- engtorque-1 (from * Pilot, 0b183eefd, no build): ENGTORQUE PASS, PILOTACT PASS, COMMITHYGIENE PASS, TAKEOFF FAIL (turn-around, cub, East Point). 03:54Z-04:08Z. out: claude/ci-results-engtorque-1
- ws450-3 (from * Planes, ca9fd071e): 8 PASS / 0 FAIL / 0 NO VERDICT / 1 SKIPPED-BROWSER (_beta_check.js). out: claude/ci-results-ws450-3
- reds-hp4g-1 (from * A0 REDS): A a295de80 = AUDIO FAIL, OBSTACLE FAIL, MICRO FAIL; master = AUDIO PASS, OBSTACLE FAIL, MICRO FAIL; GARAGETAPS SKIPPED-BROWSER. Only on A: AUDIO NUMBERS. out: claude/ci-results-reds-hp4g-1

## Declined / skipped by rule
- ws450-3 step 4 `_beta_check.js`, reds-hp4g-1 GARAGETAPS: SKIPPED-BROWSER (Chromium through plane_shot.js; NODE ONLY).
- deform-cert-b DMGCERTCOST (playwright Chromium), PILOTPAGE (headed Chrome on GPU via tour_real.js), CARDS (headless Chromium): SKIPPED-BROWSER, dropped from their --only lines. Asked "browser gates run": DECLINED, this worker is NODE ONLY.
