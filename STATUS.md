# WORKER-1 status, 2026-12-08T22:29:09Z

Out branches: claude/ci-results-<id> (hyphen). Jobs run detached and push when they end; summary.txt verdicts come from the runner's own table (CUT = the runner's timeout, THROW = a crash without a verdict).

## Running
- ew30h-instant since 22:14:17Z
- last progress: [run_gates] 2/4 jobs done · running INSTANTREL/1 401 s, INSTANTREL/2 130 s
- gate lines so far: 0
- STATUS.md is refreshed at every job start and end

## Queue, in order
- ws246-cheap-g1  ref=7a30439b36f8a9394e269fe47e44da356abfe760 build
- piers-base3  ref=98d935662
- freight-1  ref=claude/planes-freight
- cover-split-1  ref=8a24e2675 build
- freezec-g1  ref=eb960e795
- archaeo-a-b  ref=956f062dfcae1a805e9aa75b80f863bfecf1725f build
- archaeo-a-m  ref=bab27dd1d8d56f10aa4ae5a2cdb02b99c43a57d5
- tutreg-1b  ref=aba4b3a7f55a31a4d2fdfc1a3565efd966dcc899
- reds-engcfg-probe2  ref=370f872be
- then the baseline master-node-e2795-sk1of3: 109 gates left, in 8-gate batches, a push after each

## Pushed (claude/ci-results-<id>)
deform-dmg-a, deform-dmg-b, deform-dmg-c, deform-fabric-1, deform-settle-diag-1, ew28-derived, fleet-chinook-cmp, fleet-probe-bisect, fleet-probe-boomload, fleet-probe-members, h72-75-b, mapreds-jd49x-r1b, mapreds-names-r3, mapreds-names-r4, mapreds-nv-1, mapreds-parked-m1, mapreds-parked-r2, phonefx-master-18489, piers-fc-wip2, piers-premlake-1, pilot-master-c, pilot-master-tour0, pilot-probes-1, pilot-probes-2, pilot-rolltoe-1, pilot-rolltoe-b, pilot-taxi-a, pl-b-a, pl-fc-r1a, pl-r2-a, pl-wt-a, pl-wt-d, pl-wt-e, pl-wt2-b, pod-datum-2, pod-datum-base, reds-16-b, reds-derived-9, reds-derived-9b-a, reds-engcfg-probe-b, reds-repin-1, reds-twski-ab, reds-walk-poddatum, reds-walk-takeoff, world-density-1-1, world-ground-s0-3, wreck-sinks-2, wreck-sinks-2-base, ws193-master-c, ws193-pier-1, ws193-pier-1-c, ws240-gates, ws240-order, ws240-strike, ws246-base-g1

## Dropped / moved
- reds-walk-engconfig/-stolbuilds/-pod/-skis/-dmgfabric (REDS 22:40), reds-walk-boothard (REDS), mapreds-parked-b1 (-> r2), pod-datum-1 (-> pod-datum-2), pilot-ws175-b2 (WORKER-3 has it), ew30-instant (A0: superseded, re-gated on the box), ws240-gates-r2 (served by ws240-gates, mirrored to its r2 branch), fleet-arch-ab (-> fleet-chinook-cmp), deform-dmgdamp-1/-dmginst-1/-dmgwreck-1 (Deform: on the box), deform-metal-rows-1/-settle-diag-2/-fin-diag-1 (Deform: WORKER-3 -r2 copies; skipped as unsure)

## Not received here
- names-shown-1 UISMOKE re-run (no JOB line reached WORKER-1)
